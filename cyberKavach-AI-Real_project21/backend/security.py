"""Shared helpers: input reading, login checks, rate limiting."""
import time
from collections import defaultdict, deque
from functools import wraps

from flask import current_app, g, jsonify, request, session

from .database import get_db
from .detection.url_utils import InvalidInput


def error(message, status=400):
    return jsonify({"error": message}), status


def json_body():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise InvalidInput("Send a JSON object.")
    return data


def text_field(data, key, label, minimum=1, maximum=200):
    value = data.get(key, "")
    if not isinstance(value, str):
        raise InvalidInput(f"{label} must be text.")
    value = value.strip()
    if len(value) < minimum:
        raise InvalidInput(f"{label} is required." if minimum == 1
                           else f"{label} must be at least {minimum} characters.")
    if len(value) > maximum:
        raise InvalidInput(f"{label} must be at most {maximum} characters.")
    return value


def current_user():
    if "user" not in g:
        g.user = None
        if "user_id" in session:
            g.user = get_db().execute(
                "SELECT id, name, email, created_at FROM users WHERE id = ?",
                (session["user_id"],)).fetchone()
    return g.user


def login_required(view):
    @wraps(view)
    def wrapped(*args, **kwargs):
        if current_user() is None:
            return error("Please log in to continue.", 401)
        return view(*args, **kwargs)
    return wrapped


def rate_limit(name, limit, seconds):
    """Simple in-memory limit per client IP (enough for a single local server)."""
    def decorator(view):
        @wraps(view)
        def wrapped(*args, **kwargs):
            if current_app.config.get("RATE_LIMITS", True):
                store = current_app.extensions.setdefault("rate", defaultdict(deque))
                hits = store[(name, request.remote_addr)]
                now = time.monotonic()
                while hits and now - hits[0] > seconds:
                    hits.popleft()
                if len(hits) >= limit:
                    return error("Too many requests. Please wait a minute and try again.", 429)
                hits.append(now)
            return view(*args, **kwargs)
        return wrapped
    return decorator
