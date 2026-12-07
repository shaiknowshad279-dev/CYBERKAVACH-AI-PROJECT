"""URL and message scanning, plus the user's own history."""
import json

from flask import Blueprint, jsonify

from ..database import get_db
from ..detection.engine import analyze_message, analyze_url
from ..detection.text_utils import redact, redact_deep
from ..security import current_user, error, json_body, login_required, rate_limit

bp = Blueprint("scans", __name__, url_prefix="/api")


def save_scan(user_id, result):
    """Store a REDACTED copy: no OTPs, card numbers, emails or URL parameters."""
    safe = redact_deep({k: v for k, v in result.items() if k != "input"})
    preview = redact(" ".join(result["input"].split()))[:160]
    safe["input"] = preview
    db = get_db()
    cursor = db.execute(
        "INSERT INTO scans (user_id, scan_type, preview, risk_score, risk_level, classification, details)"
        " VALUES (?, ?, ?, ?, ?, ?, ?)",
        (user_id, result["type"], preview, result["risk_score"], result["risk_level"],
         result["classification"], json.dumps(safe)))
    db.commit()
    return cursor.lastrowid


def run_scan(analyzer, field):
    result = analyzer(json_body().get(field))
    user = current_user()
    result["saved"] = bool(user)
    if user:
        result["scan_id"] = save_scan(user["id"], result)
    return jsonify(result)


@bp.post("/scan/url")
@rate_limit("scan", 60, 60)
def scan_url():
    return run_scan(analyze_url, "url")


@bp.post("/scan/message")
@rate_limit("scan", 60, 60)
def scan_message():
    return run_scan(analyze_message, "message")


@bp.get("/scans/<int:scan_id>")
@login_required
def get_scan(scan_id):
    row = get_db().execute("SELECT details, created_at FROM scans WHERE id = ? AND user_id = ?",
                           (scan_id, current_user()["id"])).fetchone()
    if not row:
        return error("Scan not found.", 404)
    return jsonify({**json.loads(row["details"]), "created_at": row["created_at"], "scan_id": scan_id})


@bp.delete("/scans/<int:scan_id>")
@login_required
def delete_scan(scan_id):
    db = get_db()
    cursor = db.execute("DELETE FROM scans WHERE id = ? AND user_id = ?", (scan_id, current_user()["id"]))
    db.commit()
    if not cursor.rowcount:
        return error("Scan not found.", 404)
    return jsonify({"ok": True})


@bp.delete("/scans")
@login_required
def clear_scans():
    db = get_db()
    cursor = db.execute("DELETE FROM scans WHERE user_id = ?", (current_user()["id"],))
    db.commit()
    return jsonify({"deleted": cursor.rowcount})
