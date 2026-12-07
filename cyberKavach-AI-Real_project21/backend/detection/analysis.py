"""Extra analysers built only on the Python standard library:
- Email header / spoof inspection
- Credential & API key leak detection (secrets are NEVER returned in full)
- IOC (Indicator of Compromise) extraction
"""
import re
from email import policy
from email.parser import BytesParser
from email.utils import parseaddr
from urllib.parse import urlsplit

from .text_utils import extract_urls

MAX_EMAIL_LENGTH = 20000
MAX_TEXT_LENGTH = 20000

DISCLAIMER = ("Automated detection can be wrong. Verify through official channels before acting.")

# ---------------------------------------------------------------- email ----

BRAND_WORDS = ("sbi", "hdfc", "icici", "axis", "paytm", "phonepe", "amazon", "flipkart",
               "netflix", "google", "microsoft", "apple", "whatsapp", "irctc", "airtel", "jio")
OFFICIAL_DOMAINS = {
    "sbi.co.in", "sbi.bank.in", "hdfcbank.com", "icicibank.com", "axisbank.com",
    "paytm.com", "phonepe.com", "amazon.in", "flipkart.com", "netflix.com",
    "google.com", "microsoft.com", "apple.com", "irctc.co.in",
}


def _domain_of(address):
    if not address or "@" not in address:
        return ""
    return address.rsplit("@", 1)[1].strip().lower()


def _brand_in(display, domain):
    text = (display or "").lower()
    for brand in BRAND_WORDS:
        if brand in text and not any(domain == d or domain.endswith("." + d) for d in OFFICIAL_DOMAINS
                                     if brand in d):
            if brand in domain:
                continue
            return brand
    return None


def analyze_email(raw):
    """Inspect raw email headers (and body links) WITHOUT any network access."""
    if not isinstance(raw, str) or not raw.strip():
        raise ValueError("Please paste a raw email (with headers).")
    raw = raw.strip()
    if len(raw) > MAX_EMAIL_LENGTH:
        raise ValueError(f"Email is too long (maximum {MAX_EMAIL_LENGTH} characters).")

    try:
        message = BytesParser(policy=policy.default).parsebytes(raw.encode("utf-8", "replace"))
    except Exception:
        raise ValueError("Could not parse this text as an email.")

    if not message.get("From") and not message.get("Subject") and "@" not in raw.splitlines()[0]:
        raise ValueError("No email headers found. Paste the full raw email including 'From:' and 'Subject:' lines.")

    findings = []

    def add(rule_id, title, detail, weight):
        findings.append({"id": rule_id, "title": title, "detail": detail, "weight": weight})

    from_header = (message.get("From") or "")
    display, from_addr = parseaddr(str(from_header))
    reply_to = str(message.get("Reply-To") or "")
    return_path = str(message.get("Return-Path") or "")
    subject = str(message.get("Subject") or "")
    auth_results = str(message.get("Authentication-Results") or "")
    received_spf = str(message.get("Received-SPF") or "")

    from_domain = _domain_of(from_addr)
    reply_domain = _domain_of(parseaddr(reply_to)[1])
    return_domain = _domain_of(parseaddr(return_path.replace("<", "").replace(">", ""))[1]) if return_path else ""

    if from_domain and reply_domain and reply_domain != from_domain:
        add("reply_mismatch", "Reply-To goes to a different domain",
            f"Replies would go to '{reply_domain}', not the sender's '{from_domain}'.", 35)
    if from_domain and return_domain and return_domain != from_domain:
        add("returnpath_mismatch", "Return-Path does not match the sender",
            f"The envelope sender is '{return_domain}' but the visible sender is '{from_domain}'.", 25)

    spf_text = (received_spf + " " + auth_results).lower()
    if "spf=fail" in spf_text or "spf=softfail" in spf_text:
        add("spf_fail", "SPF check failed",
            "The sending server is not authorised to send for this domain.", 45)
    if "dkim=none" in auth_results.lower() or (auth_results and "dkim" not in auth_results.lower()
                                               and from_domain in OFFICIAL_DOMAINS):
        add("dkim_missing", "No valid DKIM signature",
            "The message is not cryptographically signed by the sending domain.", 20)
    if "dmarc=fail" in (auth_results or "").lower():
        add("dmarc_fail", "DMARC check failed", "The domain's policy says this mail should not be trusted.", 40)

    brand = _brand_in(display, from_domain)
    if brand and from_domain:
        add("brand_impersonation", f"Brand name '{brand}' on an unrelated domain",
            f"The display name mentions '{brand}' but the real address is '{from_addr}'.", 40)

    urgency = [w for w in ("urgent", "immediately", "suspended", "blocked", "verify now",
                           "final warning", "within 24 hours", "action required") if w in subject.lower()]
    if urgency:
        add("pressure_subject", "Pressure language in the subject",
            "Found: " + ", ".join(urgency[:3]) + ".", 15)

    attachments = []
    for part in message.walk():
        name = str(part.get_filename() or "")
        if name:
            attachments.append(name)
            if name.lower().endswith((".exe", ".apk", ".scr", ".bat", ".msi", ".vbs", ".js")):
                add("dangerous_attachment", f"Executable attachment '{name}'",
                    "Programs sent by email are a common malware channel.", 45)

    body = message.get_body(preferencelist=("plain", "html"))
    body_text = body.get_content() if body else ""

    links = []
    for url in extract_urls(body_text)[:10]:
        try:
            host = urlsplit(url).hostname or ""
        except ValueError:
            host = ""
        same = bool(from_domain) and host.endswith(from_domain)
        links.append({"url": url, "sender_domain": from_domain, "same_domain": same})
        if from_domain and not same and host:
            # Only flag when the link domain differs from the sender domain.
            findings.append({"id": "offdomain_link", "title": "Link goes outside the sender's domain",
                             "detail": f"The email claims to be from '{from_domain}' but the link goes to '{host}'.",
                             "weight": 25})

    score = min(100, sum(f["weight"] for f in findings))
    level = ("Critical" if score >= 75 else "High" if score >= 50 else
             "Medium" if score >= 25 else "Low")
    return {
        "type": "email",
        "from": from_addr or "(none)",
        "from_display": display or "",
        "reply_to": reply_to or "(none)",
        "subject": subject or "(no subject)",
        "attachments": attachments,
        "findings": findings,
        "links": links,
        "risk_score": score,
        "risk_level": level,
        "summary": (f"{len(findings)} warning(s). Main concern: "
                    f"{max(findings, key=lambda f: f['weight'])['title']}." if findings
                    else "No spoofing indicators found in the headers."),
        "disclaimer": DISCLAIMER,
        "note": "Only the pasted text was parsed. No network request was made.",
    }


# ------------------------------------------------------------- leak scan ----

SECRET_PATTERNS = [
    ("AWS access key ID", re.compile(r"\bAKIA[0-9A-Z]{16}\b")),
    ("OpenAI-style API key", re.compile(r"\bsk-[A-Za-z0-9_-]{20,}\b")),
    ("Google API key", re.compile(r"\bAIza[0-9A-Za-z_-]{35}\b")),
    ("JSON Web Token (JWT)", re.compile(r"\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{5,}\b")),
    ("Private key block", re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----")),
    ("Bearer token", re.compile(r"\bBearer\s+[A-Za-z0-9._-]{16,}")),
    ("Slack token", re.compile(r"\bxox[baprs]-[A-Za-z0-9-]{10,}\b")),
    ("GitHub token", re.compile(r"\bgh[pousr]_[A-Za-z0-9]{20,}\b")),
    ("Database URL with password", re.compile(r"\b(?:postgres|mysql|mongodb(?:\+srv)?|redis)://[^\s:@/]+:[^\s@/]+@")),
    ("URL with embedded password", re.compile(r"https?://[^\s:@/]+:[^\s@/]+@[^\s]+")),
    ("Generic secret assignment", re.compile(r"\b(?:api[_-]?key|secret|token|passwd|password)\b[\"'\\]?\s*[:=]\s*['\"][^\s'\"]{8,}['\"]", re.I)),
    ("MFA / seed phrase words", re.compile(r"\b(?:mnemonic|seed phrase|recovery phrase)\b.*", re.I)),
]


def _mask(sample):
    sample = sample.strip()
    if len(sample) <= 8:
        return "****"
    return sample[:4] + "…" + sample[-2:]


def scan_leaks(text):
    """Find exposed credentials. Secrets are masked before being returned."""
    if not isinstance(text, str) or not text.strip():
        raise ValueError("Please paste the code or text to check.")
    text = text.strip()
    if len(text) > MAX_TEXT_LENGTH:
        raise ValueError(f"Text is too long (maximum {MAX_TEXT_LENGTH} characters).")

    matches = []
    for kind, pattern in SECRET_PATTERNS:
        found = pattern.findall(text)
        if found:
            sample = found[0] if isinstance(found[0], str) else found[0][0]
            matches.append({
                "kind": kind,
                "count": len(found),
                "masked_sample": _mask(sample),
            })
    return {
        "type": "leaks",
        "leaked": bool(matches),
        "matches": matches,
        "checked_chars": len(text),
        "summary": (f"{len(matches)} kind(s) of exposed secret found — treat the text as compromised."
                    if matches else "No common credential or key patterns found."),
        "advice": (["Rotate (revoke and regenerate) every key found here, starting with the most powerful.",
                    "Never paste real secrets into chats, screenshots, tickets or public code.",
                    "If this text was shared anywhere, assume it is public and rotate anyway."]
                   if matches else
                   ["Still avoid sharing secrets; this checker only knows common formats."]),
        "disclaimer": DISCLAIMER,
        "note": "Checked in memory. The text was not stored, logged or sent anywhere.",
    }


# ------------------------------------------------------------ IOC extract ----

_RE_IPV4 = re.compile(r"\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b")
_RE_DOMAIN = re.compile(r"\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:com|net|org|in|io|co|top|xyz|info|biz|site|online|shop|app|dev|me|ru|cn|uk|bank|money)\b", re.I)
_RE_SHA256 = re.compile(r"\b[0-9a-f]{64}\b", re.I)
_RE_SHA1 = re.compile(r"\b[0-9a-f]{40}\b", re.I)
_RE_MD5 = re.compile(r"\b[0-9a-f]{32}\b", re.I)
_RE_EMAIL = re.compile(r"\b[\w.+-]+@[\w-]+\.[\w.-]+\b")
_RE_PHONE = re.compile(r"(?:\+91[\s-]?)?[6-9]\d{9}\b|\b0\d{2,4}[-\s]?\d{6,8}\b")
_RE_UPI = re.compile(r"\bupi://pay\?[^\s\"']+")

_PRIVATE_NETS = ("10.", "192.168.", "127.", "169.254.", "172.16.", "172.17.", "172.18.",
                 "172.19.", "172.2", "172.30.", "172.31.")


def extract_iocs(text):
    if not isinstance(text, str) or not text.strip():
        raise ValueError("Please paste the message or log text.")
    text = text.strip()
    if len(text) > MAX_TEXT_LENGTH:
        raise ValueError(f"Text is too long (maximum {MAX_TEXT_LENGTH} characters).")

    urls = extract_urls(text)
    url_hosts = set()
    for u in urls:
        try:
            url_hosts.add((urlsplit(u).hostname or "").lower())
        except ValueError:
            pass

    ips = [ip for ip in _RE_IPV4.findall(text) if not ip.startswith(_PRIVATE_NETS)]
    domains = [d for d in dict.fromkeys(m.group(0).lower() for m in _RE_DOMAIN.finditer(text))
               if d not in url_hosts]
    phones = list(dict.fromkeys(p for p in (m.group(0) for m in _RE_PHONE.finditer(text))))
    iocs = {
        "urls": list(dict.fromkeys(urls))[:20],
        "domains": domains[:20],
        "ip_addresses": list(dict.fromkeys(ips))[:20],
        "sha256_hashes": list(dict.fromkeys(h.lower() for h in _RE_SHA256.findall(text)))[:10],
        "sha1_or_md5": list(dict.fromkeys((m.group(0).lower() for m in _RE_SHA1.finditer(text))))[:10],
        "emails": list(dict.fromkeys(e.lower() for e in _RE_EMAIL.findall(text)))[:15],
        "phone_numbers": phones[:15],
        "upi_links": list(dict.fromkeys(_RE_UPI.findall(text)))[:10],
    }
    iocs = {k: v for k, v in iocs.items() if v}
    total = sum(len(v) for v in iocs.values())
    return {
        "type": "iocs",
        "iocs": iocs,
        "total": total,
        "summary": f"{total} indicator(s) extracted." if total else "No indicators found in this text.",
        "disclaimer": DISCLAIMER,
        "note": "Use these when reporting to cybercrime.gov.in, your bank, or a security team.",
    }
