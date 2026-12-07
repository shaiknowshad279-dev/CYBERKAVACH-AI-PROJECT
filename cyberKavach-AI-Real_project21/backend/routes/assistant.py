"""Chat, contact form and public information endpoints."""
import os

from flask import Blueprint, jsonify

from ..assistant import chatbot
from ..database import get_db
from ..detection.models import model_info
from ..security import json_body, rate_limit, text_field
from .auth import read_email

bp = Blueprint("public", __name__, url_prefix="/api")


@bp.post("/assistant")
@rate_limit("assistant", 30, 60)
def assistant():
    data = json_body()
    question = text_field(data, "question", "Question", 1, 1000)
    raw = data.get("history") if isinstance(data.get("history"), list) else []
    history = [{"role": m["role"], "text": m["text"][:1000]} for m in raw[-6:]
               if isinstance(m, dict) and m.get("role") in ("user", "assistant")
               and isinstance(m.get("text"), str)]
    return jsonify(chatbot.reply(question, history))


@bp.get("/assistant/info")
def assistant_info():
    external = bool(os.environ.get("LLM_API_URL") and os.environ.get("LLM_MODEL"))
    return jsonify({"external_llm": external, "suggestions": chatbot.suggestions()})


@bp.post("/contact")
@rate_limit("contact", 5, 60)
def contact():
    data = json_body()
    name = text_field(data, "name", "Name", 2, 60)
    email = read_email(data)
    message = text_field(data, "message", "Message", 10, 2000)
    db = get_db()
    db.execute("INSERT INTO contact_messages (name, email, message) VALUES (?, ?, ?)", (name, email, message))
    db.commit()
    return jsonify({"ok": True}), 201


@bp.get("/model-info")
def info():
    return jsonify(model_info())


@bp.get("/health")
def health():
    return jsonify({"status": "ok",
                    "external_reputation": bool(os.environ.get("GOOGLE_SAFE_BROWSING_API_KEY"))})
