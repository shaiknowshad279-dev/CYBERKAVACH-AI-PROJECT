"""OPTIONAL external reputation check (Google Safe Browsing Lookup API v4).

Disabled unless GOOGLE_SAFE_BROWSING_API_KEY is set. When enabled, the URL text
is sent to Google's API. The scanned website itself is still never visited.
"""
import json
import os
import urllib.request

ENDPOINT = "https://safebrowsing.googleapis.com/v4/threatMatches:find"


def disabled():
    return {"enabled": False, "message": "External reputation check is not configured."}


def safe_browsing(url):
    key = os.environ.get("GOOGLE_SAFE_BROWSING_API_KEY", "").strip()
    if not key:
        return disabled()
    body = {
        "client": {"clientId": "cyberkavach-ai", "clientVersion": "1.0"},
        "threatInfo": {
            "threatTypes": ["MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE"],
            "platformTypes": ["ANY_PLATFORM"],
            "threatEntryTypes": ["URL"],
            "threatEntries": [{"url": url}],
        },
    }
    request = urllib.request.Request(
        ENDPOINT, data=json.dumps(body).encode(),
        headers={"Content-Type": "application/json", "X-goog-api-key": key})
    try:
        with urllib.request.urlopen(request, timeout=6) as response:
            matches = json.load(response).get("matches", [])
    except Exception:  # never show error details: they could include the key
        return {"enabled": True, "error": True,
                "message": "Google Safe Browsing could not be reached. Result excludes it."}
    if matches:
        types = ", ".join(sorted({m.get("threatType", "THREAT") for m in matches}))
        return {"enabled": True, "listed": True, "message": f"Listed by Google Safe Browsing: {types}."}
    return {"enabled": True, "listed": False,
            "message": "Not currently listed by Google Safe Browsing (this does not prove it is safe)."}
