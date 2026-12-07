"""Statistics calculated from the logged-in user's real scan records."""
from datetime import datetime, timedelta, timezone

from flask import Blueprint, jsonify

from ..database import get_db
from ..security import current_user, login_required

bp = Blueprint("dashboard", __name__, url_prefix="/api")


@bp.get("/dashboard")
@login_required
def dashboard():
    db, uid = get_db(), current_user()["id"]

    def counts(column):  # column names are fixed below, never user input
        rows = db.execute(f"SELECT {column} AS k, COUNT(*) AS n FROM scans WHERE user_id = ? GROUP BY k",
                          (uid,)).fetchall()
        return {row["k"]: row["n"] for row in rows}

    levels = {level: 0 for level in ("Low", "Medium", "High", "Critical")}
    levels.update(counts("risk_level"))
    days = counts("date(created_at)")
    today = datetime.now(timezone.utc).date()
    activity = [{"date": str(day), "count": days.get(str(day), 0)}
                for day in (today - timedelta(days=i) for i in range(13, -1, -1))]
    categories = db.execute(
        "SELECT classification AS name, COUNT(*) AS count FROM scans "
        "WHERE user_id = ? AND risk_level != 'Low' GROUP BY name ORDER BY count DESC LIMIT 8",
        (uid,)).fetchall()
    recent = db.execute(
        "SELECT id, scan_type, preview, risk_score, risk_level, classification, created_at "
        "FROM scans WHERE user_id = ? ORDER BY id DESC LIMIT 50", (uid,)).fetchall()
    return jsonify({
        "totals": {"total": sum(levels.values()), "safe": levels["Low"],
                   "suspicious": levels["Medium"], "high_risk": levels["High"] + levels["Critical"]},
        "levels": levels,
        "types": {"url": 0, "message": 0, **counts("scan_type")},
        "categories": [dict(row) for row in categories],
        "activity": activity,
        "recent": [dict(row) for row in recent],
    })
