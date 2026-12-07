"""Text cleaning shared by model training and live prediction, plus redaction."""
import re

URL_RE = re.compile(
    r"(?:https?://|www\.)[^\s<>\"']+"
    r"|\b(?:[a-z0-9-]+\.)+(?:com|in|net|org|xyz|top|tk|ml|ga|cf|gq|click|info|online|site|live|co|io|ly|icu|buzz|me|app)\b(?:/[^\s<>\"']*)?",
    re.I,
)
EMAIL_RE = re.compile(r"\b[\w.+-]+@[\w-]+\.[\w.-]+\b")
MONEY_RE = re.compile(r"(?:₹|\$|\brs\.?|\binr\b)\s?[\d,]+(?:\.\d+)?", re.I)
NUMBER_RE = re.compile(r"\d[\d,]*")


def normalize_message(text):
    """Replace changing details with placeholders so the model learns patterns."""
    text = EMAIL_RE.sub(" emailtoken ", text)
    text = URL_RE.sub(" linktoken ", text)
    text = MONEY_RE.sub(" moneytoken ", text)
    text = NUMBER_RE.sub(" numbertoken ", text)
    return text.lower()


def extract_urls(text, limit=5):
    without_emails = EMAIL_RE.sub(" ", text)
    found = []
    for match in URL_RE.finditer(without_emails):
        url = match.group(0).rstrip(".,;:!?)]}'\"")
        if url not in found:
            found.append(url)
    return found[:limit]


def redact(text):
    """Hide private details before anything is saved or sent elsewhere."""
    text = re.sub(r"(https?://)[^\s/?#]+@", r"\1[hidden]@", text)
    text = re.sub(r"([?#])[^\s'\"]+(?=\s|$|['\"])", lambda m: m.group(1) + "[hidden]"
                  if "=" in m.group(0) else m.group(0), text)
    text = EMAIL_RE.sub("[email]", text)
    text = re.sub(r"\b(?:\d[ -]?){9,18}\d\b", "[number]", text)  # cards, phones, accounts
    text = re.sub(r"\b\d{4,8}\b", "[digits]", text)              # OTPs, PINs
    return text


def redact_deep(value):
    if isinstance(value, str):
        return redact(value)
    if isinstance(value, list):
        return [redact_deep(item) for item in value]
    if isinstance(value, dict):
        return {key: redact_deep(item) for key, item in value.items()}
    return value
