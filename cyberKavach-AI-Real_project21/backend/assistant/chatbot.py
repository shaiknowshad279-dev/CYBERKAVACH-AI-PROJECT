"""Cyber safety assistant.

Default mode: retrieval. TF-IDF similarity picks the best answer from a local,
hand-written knowledge base (works offline, no API key).

Optional mode: if LLM_API_URL and LLM_MODEL are set, an OpenAI-compatible chat
API writes the answer. Private numbers and emails are redacted first.
"""
import json
import os
import re
import urllib.request
from functools import lru_cache
from pathlib import Path

from sklearn.feature_extraction.text import ENGLISH_STOP_WORDS, TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from sklearn.pipeline import make_union

from ..detection.engine import analyze_url
from ..detection.text_utils import extract_urls, redact
from ..detection.url_utils import InvalidInput

KB_PATH = Path(__file__).with_name("knowledge_base.json")
THRESHOLD = 0.22
SYSTEM_PROMPT = (
    "You are the CyberKavach AI safety assistant. Answer only cybersecurity and online safety "
    "questions, briefly and in plain language. Never ask for passwords, OTPs or card numbers. "
    "Do not help attack or access systems without permission. For fraud in India mention helpline "
    "1930 and cybercrime.gov.in.")


FILLER = ENGLISH_STOP_WORDS | {"tell", "best", "does", "did", "want", "need", "know"}


def keywords(text):
    """Drop filler words so 'what is ...' alone cannot cause a match."""
    return " ".join(w for w in re.findall(r"[a-z0-9]+", text.lower()) if w not in FILLER)


@lru_cache(maxsize=1)
def _index():
    entries = json.loads(KB_PATH.read_text(encoding="utf-8"))
    documents, owners = [], []
    for number, entry in enumerate(entries):
        for question in [entry["topic"], *entry["questions"]]:
            documents.append(keywords(question))
            owners.append(number)
    vectorizer = make_union(
        TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True),
        TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), sublinear_tf=True))
    matrix = vectorizer.fit_transform(documents)
    return entries, owners, vectorizer, matrix


def retrieve(question):
    entries, owners, vectorizer, matrix = _index()
    scores = cosine_similarity(vectorizer.transform([keywords(question)]), matrix)[0]
    best = int(scores.argmax())
    return entries[owners[best]], float(scores[best])


def suggestions():
    return ["How do I spot a phishing website?", "Someone asked for my OTP. What should I do?",
            "I lost money to online fraud", "How do I create a strong password?"]


def ask_llm(question, history):
    url, model = os.environ.get("LLM_API_URL", ""), os.environ.get("LLM_MODEL", "")
    if not url or not model:
        return None
    messages = [{"role": "system", "content": SYSTEM_PROMPT}]
    messages += [{"role": m["role"], "content": redact(m["text"])} for m in history]
    messages.append({"role": "user", "content": redact(question)})
    headers = {"Content-Type": "application/json"}
    if os.environ.get("LLM_API_KEY"):
        headers["Authorization"] = f"Bearer {os.environ['LLM_API_KEY']}"
    body = json.dumps({"model": model, "messages": messages, "max_tokens": 500}).encode()
    try:
        with urllib.request.urlopen(urllib.request.Request(url, data=body, headers=headers), timeout=30) as response:
            return json.load(response)["choices"][0]["message"]["content"].strip() or None
    except Exception:  # fall back to the offline answer
        return None


def reply(question, history=()):
    if re.fullmatch(r"\W*(hi|hello|hey|namaste|good (morning|evening))\W*", question, re.I):
        return {"answer": "Hello! Ask me about phishing, OTP scams, passwords, UPI safety or what to do "
                          "after a fraud. You can also paste a link and I will check it.",
                "source": "built-in"}

    links = extract_urls(question, limit=1)
    if links:
        try:
            result = analyze_url(links[0], use_external=False)
            reasons = "\n".join(f"- {f['title']}" for f in result["rules"][:4]) or "- No rule warnings"
            return {"answer": f"I analysed the text of that link without opening it.\n\n"
                              f"Risk: {result['risk_score']}/100 ({result['risk_level']})\n"
                              f"ML model score: {result['scoring']['ml_score']}, rule score: "
                              f"{result['scoring']['rule_score']}\n{reasons}\n\n{result['disclaimer']}",
                    "source": "scanner"}
        except InvalidInput:
            pass

    generated = ask_llm(question, history)
    if generated:
        return {"answer": generated, "source": "external-llm"}

    entry, score = retrieve(question)
    if score < THRESHOLD:
        return {"answer": "I don't have a reliable answer for that in my offline knowledge base. "
                          "Try asking about phishing, OTPs, passwords, UPI, malware, job scams or "
                          "reporting fraud.", "source": "no-match"}
    return {"answer": entry["answer"], "topic": entry["topic"],
            "confidence": round(score, 2), "source": "knowledge-base"}
