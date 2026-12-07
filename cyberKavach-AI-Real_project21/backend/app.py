"""Flask application: serves the JSON API and the built React frontend."""
from datetime import timedelta
from pathlib import Path

from flask import Flask, request, send_from_directory
from werkzeug.exceptions import HTTPException

from .config import ROOT, load_env_file, secret_key
from .database import close_db, init_db
from .detection.url_utils import InvalidInput
from .routes import assistant, auth, dashboard, insights, scans
from .security import error

DIST = ROOT / "frontend" / "dist"


def create_app(overrides=None):
    load_env_file()
    instance = ROOT / "instance"
    instance.mkdir(exist_ok=True)
    app = Flask(__name__, static_folder=None)
    app.config.update(
        DATABASE=str(instance / "cyberkavach.db"),
        MAX_CONTENT_LENGTH=64 * 1024,
        SESSION_COOKIE_HTTPONLY=True,
        SESSION_COOKIE_SAMESITE="Lax",
        PERMANENT_SESSION_LIFETIME=timedelta(hours=8),
    )
    app.config.update(overrides or {})
    app.config.setdefault("SECRET_KEY", None)
    app.config["SECRET_KEY"] = app.config["SECRET_KEY"] or secret_key(Path(instance))
    init_db(app.config["DATABASE"])
    app.teardown_appcontext(close_db)
    for module in (auth, scans, dashboard, assistant, insights):
        app.register_blueprint(module.bp)

    @app.before_request
    def csrf_guard():
        # Other websites cannot add this custom header without our permission (CORS).
        if request.path.startswith("/api/") and request.method not in ("GET", "HEAD", "OPTIONS"):
            if request.headers.get("X-CyberKavach") != "1":
                return error("Request blocked: missing security header.", 403)

    @app.after_request
    def security_headers(response):
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "no-referrer"
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; style-src 'self'; img-src 'self' data:; "
            "frame-ancestors 'none'; base-uri 'self'; form-action 'self'")
        if request.path.startswith("/api/"):
            response.headers["Cache-Control"] = "no-store"
        return response

    @app.errorhandler(InvalidInput)
    def invalid(exc):
        return error(str(exc), 400)

    @app.errorhandler(HTTPException)
    def http_error(exc):
        messages = {404: "Not found.", 405: "Method not allowed.", 413: "The request is too large."}
        return error(messages.get(exc.code, "Request failed."), exc.code)

    @app.errorhandler(Exception)
    def unexpected(exc):
        # Log only the error type so user content never lands in logs.
        app.logger.error("Unhandled error: %s", type(exc).__name__)
        return error("Something went wrong on the server.", 500)

    @app.get("/")
    @app.get("/<path:filename>")
    def frontend(filename="index.html"):
        if filename.startswith("api/"):
            return error("Not found.", 404)
        if not (DIST / "index.html").exists():
            return "Frontend not built. Run: cd frontend && npm install && npm run build", 503
        return send_from_directory(DIST, filename)

    return app
