"""Email header analysis, secret-leak scanning and IOC extraction."""
from flask import Blueprint, jsonify

from ..detection.analysis import analyze_email, extract_iocs, scan_leaks
from ..detection.url_utils import InvalidInput
from ..security import json_body, rate_limit

bp = Blueprint("insights", __name__, url_prefix="/api")


def _run(fn, key, label):
    data = json_body().get(key)
    try:
        return jsonify(fn(data))
    except ValueError as problem:
        raise InvalidInput(str(problem) or f"{label} is invalid.")


@bp.post("/analyze/email")
@rate_limit("email", 30, 60)
def email_headers():
    return _run(analyze_email, "email", "Email")


@bp.post("/analyze/leaks")
@rate_limit("leaks", 30, 60)
def leaks():
    return _run(scan_leaks, "text", "Text")


@bp.post("/analyze/ioc")
@rate_limit("ioc", 30, 60)
def ioc():
    return _run(extract_iocs, "text", "Text")
