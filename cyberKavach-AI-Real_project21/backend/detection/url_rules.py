"""Hand-written (NOT machine learning) checks for URLs."""
from .url_features import BAIT_WORDS, BRAND_WORDS, SUSPICIOUS_TLDS
from .url_utils import FREE_HOSTING, entropy

TRUSTED_DOMAINS = {
    "google.com", "google.co.in", "youtube.com", "wikipedia.org", "github.com", "python.org",
    "stackoverflow.com", "microsoft.com", "apple.com", "amazon.com", "amazon.in", "flipkart.com",
    "paytm.com", "phonepe.com", "paypal.com", "netflix.com", "facebook.com", "instagram.com",
    "whatsapp.com", "linkedin.com", "sbi.co.in", "sbi.bank.in", "hdfcbank.com", "hdfc.bank.in",
    "icicibank.com", "icici.bank.in", "axisbank.com", "axis.bank.in", "irctc.co.in",
}
TRUSTED_SUFFIXES = {"gov.in", "nic.in", "bank.in"}   # restricted registration
SHORTENERS = {"bit.ly", "tinyurl.com", "t.co", "goo.gl", "is.gd", "ow.ly", "cutt.ly", "rb.gy", "tiny.cc"}


def is_trusted(parts):
    return parts["domain"] in TRUSTED_DOMAINS or parts["suffix"] in TRUSTED_SUFFIXES


def edit_distance(a, b):
    row = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        prev, row[0] = row[0], i
        for j, cb in enumerate(b, 1):
            prev, row[j] = row[j], min(row[j] + 1, row[j - 1] + 1, prev + (ca != cb))
    return row[-1]


def look_alike_brand(name):
    """Detect spellings such as paypa1, g00gle or amazom."""
    plain = name.translate(str.maketrans("01345", "oleas"))
    for brand in BRAND_WORDS:
        if len(brand) < 5 or name == brand:
            continue
        if plain == brand or (len(brand) >= 6 and edit_distance(name, brand) == 1):
            return brand
    return None


def run_url_rules(parts):
    """Return a list of findings. 'weight' adds to the rule score, 'floor' sets a minimum."""
    findings = []

    def add(rule_id, title, detail, weight, floor=0):
        findings.append({"id": rule_id, "title": title, "detail": detail,
                         "weight": weight, "floor": floor})

    host, url = parts["host"], parts["url"].lower()
    trusted = is_trusted(parts)
    name = parts["domain"].split(".")[0]

    if parts["ip_kind"] == "obfuscated":
        add("obfuscated_ip", "Disguised numeric address",
            "The host is written as unusual numbers, which hides where the link really goes.", 55, 70)
    elif parts["ip_kind"]:
        add("ip_host", "IP address instead of a website name",
            "Legitimate services almost always use a domain name.", 40, 50)
    if parts["has_userinfo"]:
        add("at_symbol", "'@' trick in the address",
            f"Everything before '@' is ignored by the browser. The real destination is '{host}'.", 45, 70)
    if "xn--" in host or not host.isascii():
        add("punycode", "Look-alike international characters",
            "The name uses non-English characters that can imitate familiar letters.", 40, 50)
    if parts["scheme"] == "http" and parts["had_scheme"]:
        add("no_https", "No HTTPS encryption",
            "Data sent to this page is not encrypted. (HTTPS alone does not prove a site is safe.)", 15)
    if parts["suffix"] in SUSPICIOUS_TLDS:
        add("risky_tld", f"Frequently abused ending '.{parts['suffix']}'",
            "This domain ending is often seen in scam campaigns, though many sites using it are fine.", 20)
    if parts["domain"] in SHORTENERS:
        add("shortener", "Shortened link",
            "The final destination is hidden. This tool does not open the link to expand it.", 30)
    if parts["suffix"] in FREE_HOSTING:
        add("free_hosting", "Page on a free hosting platform",
            f"Anyone can create a page under '{parts['suffix']}'.", 15)

    if not trusted and not parts["ip_kind"]:
        tokens = set(host.replace("-", ".").split("."))
        brands = [b for b in BRAND_WORDS if (b in tokens if len(b) <= 4 else b in host)]
        if brands:
            add("brand_misuse", f"Brand name '{brands[0]}' on an unrecognised domain",
                f"The registered domain is '{parts['domain']}', which is not on our list of official "
                "domains for well-known brands.", 35)
        fake = look_alike_brand(name)
        if fake:
            add("typosquat", f"Spelling imitates '{fake}'",
                f"'{name}' differs only slightly from the brand name.", 45, 55)

    if not trusted:
        words = [w for w in BAIT_WORDS if w in url]
        if words:
            add("bait_words", "Pressure or credential words",
                "Found: " + ", ".join(words[:5]) + ".", min(8 * len(words), 25))
    if len([s for s in parts["subdomains"] if s != "www"]) >= 3:
        add("many_subdomains", "Unusually many subdomains",
            "Long chains of subdomains can push the real domain out of view.", 20)
    fake_tld = [s for s in parts["subdomains"] if s in ("com", "net", "org")]
    if fake_tld:
        add("embedded_domain", "A domain ending hidden inside the name",
            f"'.{fake_tld[0]}' appears early, but the real domain is '{parts['domain']}'.", 35, 55)
    if host.count("-") >= 3:
        add("many_hyphens", "Many hyphens in the name", "Common in imitation domains.", 12)
    if len(name) >= 12 and entropy(name) > 3.5 and not trusted:
        add("random_name", "Random-looking domain name", "The name looks machine generated.", 18)
    if parts["port"] not in (None, 80, 443):
        add("odd_port", f"Unusual port {parts['port']}", "Public websites rarely need a custom port.", 15)
    if len(url) > 100:
        add("long_url", "Very long URL", "Long addresses can hide the important part.", 8)
    if parts["path"].lower().endswith((".exe", ".apk", ".scr", ".bat", ".msi", ".vbs")):
        add("executable", "Direct download of a program file",
            "Installing files from unknown links is a common way to get malware.", 40, 55)
    return findings
