"""Registration, login and logout. Only salted password HASHES are stored."""
import re
import sqlite3

from flask import Blueprint, jsonify, session
from werkzeug.security import check_password_hash, generate_password_hash

from ..database import get_db
from ..detection.url_utils import InvalidInput
from ..security import current_user, error, json_body, login_required, rate_limit, text_field

bp = Blueprint("auth", __name__, url_prefix="/api/auth")
EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
# Used when the email does not exist, so both cases take similar time.
DUMMY_HASH = generate_password_hash("not-a-real-password")


def read_password(data):
    password = data.get("password")
    if not isinstance(password, str) or not password:
        raise InvalidInput("Password is required.")
    if len(password) > 128:
        raise InvalidInput("Password must be at most 128 characters.")
    return password


def read_email(data):
    email = text_field(data, "email", "Email", maximum=254).lower()
    if not EMAIL.match(email):
        raise InvalidInput("Enter a valid email address.")
    return email


def public(user):
    return {"id": user["id"], "name": user["name"], "email": user["email"]}


def start_session(user_id):
    session.clear()
    session.permanent = True
    session["user_id"] = user_id


@bp.post("/register")
@rate_limit("register", 10, 60)
def register():
    data = json_body()
    name = text_field(data, "name", "Name", 2, 60)
    email = read_email(data)
    password = read_password(data)
    if len(password) < 8 or not re.search(r"[A-Za-z]", password) or not re.search(r"\d", password):
        raise InvalidInput("Password needs at least 8 characters with a letter and a number.")
    db = get_db()
    try:
        cursor = db.execute("INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)",
                            (name, email, generate_password_hash(password)))
        db.commit()
    except sqlite3.IntegrityError:
        return error("An account with this email already exists.", 409)
    start_session(cursor.lastrowid)
    return jsonify({"user": {"id": cursor.lastrowid, "name": name, "email": email}}), 201


@bp.post("/login")
@rate_limit("login", 10, 60)
def login():
    data = json_body()
    email = read_email(data)
    password = read_password(data)
    user = get_db().execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
    valid = check_password_hash(user["password_hash"] if user else DUMMY_HASH, password)
    if not user or not valid:
        return error("Incorrect email or password.", 401)
    start_session(user["id"])
    return jsonify({"user": public(user)})


@bp.post("/logout")
def logout():
    session.clear()
    return jsonify({"ok": True})


@bp.get("/me")
def me():
    user = current_user()
    return jsonify({"user": public(user) if user else None})


@bp.delete("/account")
@login_required
@rate_limit("delete-account", 5, 60)
def delete_account():
    password = read_password(json_body())
    db = get_db()
    row = db.execute("SELECT password_hash FROM users WHERE id = ?", (current_user()["id"],)).fetchone()
    if not check_password_hash(row["password_hash"], password):
        return error("Incorrect password.", 403)
    db.execute("DELETE FROM users WHERE id = ?", (current_user()["id"],))
    db.commit()
    session.clear()
    return jsonify({"ok": True})
