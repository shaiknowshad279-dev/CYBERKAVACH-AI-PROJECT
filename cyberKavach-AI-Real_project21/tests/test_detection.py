import csv
import socket
from pathlib import Path

import pytest

from backend.detection.engine import analyze_message, analyze_url, risk_level
from backend.detection.url_utils import InvalidInput

CASES = Path(__file__).resolve().parent.parent / "data"


def rows(name):
    with open(CASES / name, encoding="utf-8") as handle:
        return list(csv.DictReader(handle))


@pytest.mark.parametrize("case", rows("test_urls.csv"), ids=lambda c: c["id"])
def test_sample_urls(case):
    result = analyze_url(case["url"])
    assert result["risk_level"] in case["expected_levels"].split("|"), result["scoring"]


@pytest.mark.parametrize("case", rows("test_messages.csv"), ids=lambda c: c["id"])
def test_sample_messages(case):
    result = analyze_message(case["text"])
    assert result["risk_level"] in case["expected_levels"].split("|"), result["scoring"]
    if case["expected_category"]:
        assert result["category"] == case["expected_category"]


@pytest.mark.parametrize("bad", ["", "   ", "hello", "javascript:alert(1)", "ftp://example.com",
                                 "http://exa mple.com", "http://[bad", "http://example.com:99999",
                                 "http://" + "a" * 3000 + ".com", None, 123])
def test_invalid_urls_are_rejected(bad):
    with pytest.raises(InvalidInput):
        analyze_url(bad)


@pytest.mark.parametrize("bad", ["", "hi", "x" * 5001, None, ["a"]])
def test_invalid_messages_are_rejected(bad):
    with pytest.raises(InvalidInput):
        analyze_message(bad)


def test_scanning_never_touches_the_network(monkeypatch):
    def blocked(*args, **kwargs):
        raise AssertionError("network was used")

    for name in ("getaddrinfo", "create_connection", "gethostbyname"):
        monkeypatch.setattr(socket, name, blocked)
    monkeypatch.setattr(socket.socket, "connect", blocked)
    analyze_url("http://192.0.2.1/login")
    analyze_message("Click http://prize.example.xyz/win now to claim your reward")


@pytest.mark.parametrize("score,level", [(0, "Low"), (24, "Low"), (25, "Medium"), (49, "Medium"),
                                         (50, "High"), (74, "High"), (75, "Critical"), (100, "Critical")])
def test_level_boundaries(score, level):
    assert risk_level(score) == level


def test_ml_and_rules_are_reported_separately():
    result = analyze_url("http://paypal-login.example.xyz/verify")
    assert 0 <= result["scoring"]["ml_score"] <= 100
    assert 0 <= result["scoring"]["rule_score"] <= 100
    assert result["ml"]["algorithm"] in ("Random Forest", "Logistic Regression")
    assert result["rules"]
