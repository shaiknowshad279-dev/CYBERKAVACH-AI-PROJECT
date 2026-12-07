"""Numeric features that the URL machine-learning model is trained on."""
from .url_utils import entropy, parse_url

SUSPICIOUS_TLDS = {"xyz", "top", "tk", "ml", "ga", "cf", "gq", "click", "buzz", "icu", "cam", "rest", "zip", "mov"}
BAIT_WORDS = ("login", "signin", "verify", "secure", "update", "account", "confirm", "kyc",
              "reward", "free", "gift", "bonus", "unlock", "suspend", "wallet", "refund", "claim")
BRAND_WORDS = ("paypal", "sbi", "hdfc", "icici", "axisbank", "paytm", "phonepe", "amazon",
               "flipkart", "netflix", "apple", "microsoft", "google", "facebook", "instagram",
               "whatsapp", "irctc", "indiapost")

# feature name -> human readable description (used in explanations)
FEATURES = {
    "url_length": "overall length of the URL",
    "host_length": "length of the website name",
    "dots_in_host": "number of dots in the website name",
    "hyphens_in_host": "number of hyphens in the website name",
    "digit_ratio_host": "share of digits in the website name",
    "host_entropy": "randomness of the website name",
    "subdomain_count": "number of subdomains",
    "is_ip": "an IP address is used instead of a name",
    "has_at": "an '@' symbol in the address",
    "is_https": "whether HTTPS is used",
    "suspicious_tld": "a frequently abused domain ending",
    "bait_words": "bait words such as login/verify/free",
    "brand_outside_domain": "a brand name placed in an unusual part of the address",
    "path_depth": "number of folders in the path",
    "path_length": "length of the path",
    "query_length": "length of the query string",
    "special_chars": "count of unusual symbols",
    "has_punycode": "internationalised (punycode) characters",
}


def extract_features(parts):
    host, url = parts["host"], parts["url"].lower()
    domain_name = parts["domain"].split(".")[0]
    brand_outside = any(brand in url and brand != domain_name for brand in BRAND_WORDS)
    return {
        "url_length": len(url) if parts["had_scheme"] else len(url) - 8,
        "host_length": len(host),
        "dots_in_host": host.count("."),
        "hyphens_in_host": host.count("-"),
        "digit_ratio_host": sum(c.isdigit() for c in host) / len(host),
        "host_entropy": entropy(host.replace("www.", "")),
        "subdomain_count": len([s for s in parts["subdomains"] if s != "www"]),
        "is_ip": int(bool(parts["ip_kind"])),
        "has_at": int(parts["has_userinfo"]),
        "is_https": int(parts["scheme"] == "https"),
        "suspicious_tld": int(parts["suffix"] in SUSPICIOUS_TLDS),
        "bait_words": sum(word in url for word in BAIT_WORDS),
        "brand_outside_domain": int(brand_outside),
        "path_depth": len([p for p in parts["path"].split("/") if p]),
        "path_length": len(parts["path"]),
        "query_length": len(parts["query"]),
        "special_chars": sum(url.count(c) for c in "%@=&~$!*"),
        "has_punycode": int("xn--" in host or not host.isascii()),
    }


def feature_vector(url):
    features = extract_features(parse_url(url))
    return [features[name] for name in FEATURES]
