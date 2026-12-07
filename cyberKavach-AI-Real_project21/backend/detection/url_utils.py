"""Safe URL parsing. Nothing in this file (or project) ever opens a scanned URL.

We only look at the TEXT of the address: no HTTP request, no DNS lookup.
"""
import ipaddress
import math
import re
from collections import Counter
from urllib.parse import urlsplit

MAX_URL_LENGTH = 2048

# Endings where the "real" domain is the label before them.
MULTI_SUFFIXES = {
    "co.in", "gov.in", "ac.in", "org.in", "net.in", "nic.in", "edu.in", "res.in", "bank.in",
    "co.uk", "org.uk", "ac.uk", "gov.uk", "com.au", "co.jp", "com.br", "co.za", "com.sg",
    # free hosting: anyone can create a sub-site
    "github.io", "web.app", "firebaseapp.com", "000webhostapp.com", "weebly.com",
    "blogspot.com", "vercel.app", "netlify.app", "pages.dev",
}
FREE_HOSTING = {
    "github.io", "web.app", "firebaseapp.com", "000webhostapp.com", "weebly.com",
    "blogspot.com", "vercel.app", "netlify.app", "pages.dev",
}


class InvalidInput(ValueError):
    """Raised when user input cannot be analysed. The message is safe to show."""


def parse_url(raw):
    """Validate a user supplied URL and split it into parts."""
    if not isinstance(raw, str):
        raise InvalidInput("URL must be text.")
    url = raw.strip()
    if not url:
        raise InvalidInput("Please enter a URL.")
    if len(url) > MAX_URL_LENGTH:
        raise InvalidInput(f"URL is too long (maximum {MAX_URL_LENGTH} characters).")
    if any(ch.isspace() or ord(ch) < 32 for ch in url):
        raise InvalidInput("A URL cannot contain spaces or control characters.")

    has_scheme = "://" in url
    if not has_scheme:
        if re.match(r"^(javascript|data|file|vbscript|mailto|tel):", url, re.I):
            raise InvalidInput("Only web links (http or https) can be scanned.")
        url = "https://" + url
    try:
        parts = urlsplit(url)
        host = (parts.hostname or "").rstrip(".")
        port = parts.port
    except ValueError:
        raise InvalidInput("This does not look like a valid URL.")
    if parts.scheme.lower() not in ("http", "https"):
        raise InvalidInput("Only web links (http or https) can be scanned.")
    if not host or "\\" in parts.netloc:
        raise InvalidInput("This does not look like a valid URL.")

    ip_kind = detect_ip(host)
    if not ip_kind:
        labels = host.split(".")
        if len(labels) < 2 or any(not label for label in labels):
            raise InvalidInput("Enter a full address such as example.com.")
        if not all(ch.isalnum() or ch in "-._" for ch in host):
            raise InvalidInput("The website name contains characters that are not allowed.")

    suffix, domain, subdomains = split_host(host, ip_kind)
    return {
        "url": url, "scheme": parts.scheme.lower(), "had_scheme": has_scheme,
        "host": host, "port": port, "path": parts.path, "query": parts.query,
        "has_userinfo": "@" in parts.netloc, "ip_kind": ip_kind,
        "suffix": suffix, "domain": domain, "subdomains": subdomains,
    }


def detect_ip(host):
    """Return 'ip', 'obfuscated' (e.g. http://3232235777/) or None."""
    try:
        ipaddress.ip_address(host)
        return "ip"
    except ValueError:
        pass
    labels = host.split(".")
    if all(re.fullmatch(r"0x[0-9a-f]+|\d+", label) for label in labels):
        return "obfuscated"
    return None


def split_host(host, ip_kind):
    """example: login.shop.example.co.in -> ('co.in', 'example.co.in', ['login','shop'])"""
    if ip_kind:
        return "", host, []
    labels = host.split(".")
    size = 1
    if len(labels) >= 3 and ".".join(labels[-2:]) in MULTI_SUFFIXES:
        size = 2
    suffix = ".".join(labels[-size:])
    domain = ".".join(labels[-size - 1:])
    return suffix, domain, labels[: -size - 1]


def entropy(text):
    """Higher value = more random-looking text."""
    if not text:
        return 0.0
    total = len(text)
    return -sum((n / total) * math.log2(n / total) for n in Counter(text).values())
