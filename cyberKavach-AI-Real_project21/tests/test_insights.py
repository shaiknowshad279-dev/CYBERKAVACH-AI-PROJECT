"""Tests for the email, leak and IOC analysers."""
SPOOF_EMAIL = (
    "From: SBI Support <support@sbi-secure-verify.xyz>\n"
    "Reply-To: fraud@evil-mail.top\n"
    "Subject: URGENT verify now\n"
    "Authentication-Results: mx; spf=fail; dkim=none; dmarc=fail\n"
    "\n"
    "Click http://sbi-kyc-verify.example.xyz/login\n"
    "Call +91 9876543210. upi://pay?pa=fraud@ybl\n"
)


def test_email_spoof_detected(client):
    response = client.post("/api/analyze/email", {"email": SPOOF_EMAIL})
    assert response.status_code == 200
    data = response.get_json()
    assert data["risk_level"] in ("High", "Critical")
    titles = [f["title"] for f in data["findings"]]
    assert any("SPF" in t for t in titles)
    assert any("Reply-To" in t for t in titles)


def test_email_rejects_garbage(client):
    response = client.post("/api/analyze/email", {"email": "not an email at all"})
    assert response.status_code == 400


def test_leak_scan_masks_secret(client):
    response = client.post("/api/analyze/leaks", {"text": "key = AKIAIOSFODNN7EXAMPLE done"})
    assert response.status_code == 200
    data = response.get_json()
    assert data["leaked"] is True
    assert "AKIAIOSFODNN7EXAMPLE" not in str(data)  # full secret never returned
    assert data["matches"][0]["kind"] == "AWS access key ID"


def test_leak_scan_clean_text(client):
    response = client.post("/api/analyze/leaks", {"text": "just a normal sentence"})
    assert response.status_code == 200
    assert response.get_json()["leaked"] is False


def test_ioc_extraction(client):
    response = client.post("/api/analyze/ioc", {"text": SPOOF_EMAIL})
    assert response.status_code == 200
    iocs = response.get_json()["iocs"]
    assert "9876543210" in "".join(iocs["phone_numbers"])
    assert any("sbi-kyc-verify" in u for u in iocs["urls"])
    assert any("ybl" in u for u in iocs["upi_links"])
