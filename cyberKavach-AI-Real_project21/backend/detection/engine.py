"""Combine the ML prediction and the rule checks into one explained result."""
from . import external, models
from .message_rules import CATEGORY_NAMES, run_message_rules
from .text_utils import extract_urls
from .url_rules import is_trusted, run_url_rules
from .url_utils import InvalidInput, parse_url

MAX_MESSAGE_LENGTH = 5000
ML_SHARE, RULE_SHARE = 0.55, 0.45

DISCLAIMER = ("Automated detection can be wrong. A safe result is not a guarantee (false negatives), "
              "and a harmless item can be flagged (false positives). Verify through official channels.")


def risk_level(score):
    if score >= 75:
        return "Critical"
    if score >= 50:
        return "High"
    if score >= 25:
        return "Medium"
    return "Low"


def combine(ml_probability, findings):
    ml_score = round(ml_probability * 100)
    rule_score = min(100, sum(f["weight"] for f in findings))
    blended = round(ML_SHARE * ml_score + RULE_SHARE * rule_score)
    floor = max([f["floor"] for f in findings], default=0)
    if rule_score >= 90:
        floor = max(floor, 75)
    adjustments = []
    if floor > blended:
        adjustments.append(f"Raised to {floor} because a strong warning sign was found.")
    return {"ml_score": ml_score, "rule_score": rule_score, "blended": blended,
            "final": max(blended, floor), "adjustments": adjustments,
            "formula": f"{ML_SHARE} x ML ({ml_score}) + {RULE_SHARE} x rules ({rule_score}) = {blended}"}


def recommendations(level, kind, category):
    tips = {
        "url": {
            "Low": ["Still check the address bar carefully before typing any password."],
            "Medium": ["Do not enter passwords or payment details until you have verified the site.",
                       "Type the official address yourself or use the official app."],
            "High": ["Do not open this link.", "Delete the message that contained it and block the sender."],
        },
        "message": {
            "Low": ["Stay alert: never share OTPs, PINs or passwords with anyone."],
            "Medium": ["Do not reply, click links or pay until you confirm with the organisation directly."],
            "High": ["Do not reply, click, pay or share any code.", "Block the sender and keep a screenshot."],
        },
    }[kind]
    result = list(tips["High" if level in ("High", "Critical") else level])
    extra = {
        "otp_scam": "An OTP is like a key. No genuine bank or company needs you to read it out.",
        "prize_scam": "You cannot win a contest you never entered, and real prizes do not need a fee.",
        "banking_fraud": "Contact your bank using the number printed on your card.",
        "job_investment_scam": "Be wary of any job that asks you to pay, or any 'guaranteed' return.",
        "delivery_scam": "Check the order status in the official courier or shopping app.",
        "impersonation_threat": "Police do not arrest anyone over video call. Hang up and talk to family.",
    }.get(category)
    if extra and level != "Low":
        result.append(extra)
    if level in ("High", "Critical"):
        result.append("In India, report cyber fraud at cybercrime.gov.in or call 1930. "
                      "If money or details were shared, contact your bank immediately.")
    return result


def analyze_url(raw_url, use_external=True):
    parts = parse_url(raw_url)
    findings = run_url_rules(parts)
    ml = models.predict_url(raw_url.strip())
    score = combine(ml["probability"], findings)

    if is_trusted(parts) and score["rule_score"] < 25 and score["final"] > 20:
        score["final"] = 20
        score["adjustments"].append(
            f"Capped at 20: '{parts['domain']}' is on the built-in list of well-known official domains.")

    reputation = external.safe_browsing(parts["url"]) if use_external else external.disabled()
    if reputation.get("listed"):
        score["final"] = max(score["final"], 90)
        score["adjustments"].append("Raised to at least 90: listed by Google Safe Browsing.")

    level = risk_level(score["final"])
    classification = {"Low": "No strong phishing indicators", "Medium": "Suspicious link",
                      "High": "Likely malicious link", "Critical": "Highly dangerous link"}[level]
    if findings:
        summary = f"{len(findings)} rule warning(s). Main concern: {max(findings, key=lambda f: f['weight'])['title']}."
    elif score["ml_score"] >= 50:
        summary = "No rule fired, but the ML model finds the address pattern similar to phishing examples."
    else:
        summary = "No rule fired and the ML model finds the address pattern close to safe examples."

    return {
        "type": "url", "input": parts["url"], "domain": parts["domain"],
        "risk_score": score["final"], "risk_level": level, "classification": classification,
        "summary": summary, "scoring": score, "ml": ml, "rules": findings,
        "external": reputation,
        "recommendations": recommendations(level, "url", None),
        "disclaimer": DISCLAIMER,
        "note": "The link was NOT opened or visited. Only the text of the address was analysed.",
    }


def analyze_message(text):
    if not isinstance(text, str) or not text.strip():
        raise InvalidInput("Please paste a message to analyse.")
    text = text.strip()
    if len(text) < 8:
        raise InvalidInput("The message is too short to analyse.")
    if len(text) > MAX_MESSAGE_LENGTH:
        raise InvalidInput(f"Message is too long (maximum {MAX_MESSAGE_LENGTH} characters).")

    findings = run_message_rules(text)
    links = []
    for url in extract_urls(text):
        try:
            result = analyze_url(url, use_external=False)
        except InvalidInput:
            continue
        links.append({"url": url, "risk_score": result["risk_score"], "risk_level": result["risk_level"],
                      "reasons": [f["title"] for f in result["rules"]]})
    worst = max((link["risk_score"] for link in links), default=0)
    if worst >= 50:
        findings.append({"id": "risky_link", "category": "suspicious_link", "title": "Contains a risky link",
                         "detail": f"A link in this message scored {worst}/100.",
                         "weight": 35, "floor": 50 if worst >= 75 else 0})

    ml = models.predict_message(text)
    score = combine(ml["probability"], findings)
    level = risk_level(score["final"])

    rule_totals = {}
    for f in findings:
        if f["category"] not in ("suspicious",):
            rule_totals[f["category"]] = rule_totals.get(f["category"], 0) + f["weight"]
    rule_category = max(rule_totals, key=rule_totals.get) if rule_totals else None
    if level == "Low":
        category = "legitimate"
    elif rule_category and rule_category != "suspicious_link":
        category = rule_category
    elif ml["category"] != "legitimate":
        category = ml["category"]
    else:
        category = rule_category or "suspicious"

    warnings = []
    letters = [c for c in text if c.isalpha()]
    if letters and sum(not c.isascii() for c in letters) / len(letters) > 0.3:
        warnings.append("This tool is trained on English text only, so this result is unreliable.")
    if ml["known_terms"] < 3:
        warnings.append("Very few words are known to the ML model, so its prediction is weak.")

    if findings:
        summary = f"{len(findings)} rule warning(s). Main concern: {max(findings, key=lambda f: f['weight'])['title']}."
    elif score["ml_score"] >= 50:
        summary = "No rule fired, but the ML model finds the wording similar to scam examples."
    else:
        summary = "No rule fired and the ML model finds the wording close to normal messages."

    return {
        "type": "message", "input": text,
        "risk_score": score["final"], "risk_level": level,
        "classification": CATEGORY_NAMES[category], "category": category,
        "summary": summary, "scoring": score,
        "ml": {**ml, "category_name": CATEGORY_NAMES.get(ml["category"], ml["category"])},
        "rules": findings, "links": links, "warnings": warnings,
        "recommendations": recommendations(level, "message", category),
        "disclaimer": DISCLAIMER,
    }
