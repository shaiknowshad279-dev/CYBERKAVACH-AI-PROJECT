import json
import sqlite3
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer


def test_password_is_hashed(client, app):
    assert client.register().status_code == 201
    row = sqlite3.connect(app.config["DATABASE"]).execute("SELECT password_hash FROM users").fetchone()
    assert "Passw0rd123" not in row[0] and row[0].startswith(("scrypt:", "pbkdf2:"))


def test_registration_validation(client):
    assert client.register(email="bad").status_code == 400
    assert client.register(password="short1").status_code == 400
    assert client.register(password="lettersonly").status_code == 400
    assert client.register().status_code == 201
    assert client.register().status_code == 409


def test_login_logout(client):
    client.register()
    client.post("/api/auth/logout")
    assert client.get("/api/dashboard").status_code == 401
    wrong = client.post("/api/auth/login", {"email": "asha@example.com", "password": "nope"})
    unknown = client.post("/api/auth/login", {"email": "x@example.com", "password": "nope"})
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json == unknown.json
    ok = client.post("/api/auth/login", {"email": "ASHA@example.com", "password": "Passw0rd123"})
    assert ok.status_code == 200 and "password_hash" not in ok.json["user"]
    assert client.get("/api/dashboard").status_code == 200


def test_csrf_header_required(client):
    assert client.raw.post("/api/auth/logout").status_code == 403


def test_guest_scan_is_not_saved(client, app):
    result = client.post("/api/scan/url", {"url": "https://example.com"}).json
    assert result["saved"] is False
    assert sqlite3.connect(app.config["DATABASE"]).execute("SELECT COUNT(*) FROM scans").fetchone()[0] == 0


def test_history_is_redacted_and_counted(client, app):
    client.register()
    secret = "Share OTP 482913 to 9876543210 or mail me@test.com immediately"
    scan = client.post("/api/scan/message", {"message": secret}).json
    client.post("/api/scan/url", {"url": "https://www.wikipedia.org/?token=SECRETVALUE"})
    stored = " ".join(str(r) for r in sqlite3.connect(app.config["DATABASE"]).execute("SELECT * FROM scans"))
    for private in ("482913", "9876543210", "me@test.com", "SECRETVALUE"):
        assert private not in stored
    dash = client.get("/api/dashboard").json
    assert dash["totals"]["total"] == 2 and dash["totals"]["safe"] == 1 and dash["totals"]["high_risk"] == 1
    assert client.get(f"/api/scans/{scan['scan_id']}").status_code == 200


def test_users_cannot_see_each_other(make_client):
    first, second = make_client(), make_client()
    first.register("one@example.com")
    second.register("two@example.com")
    scan_id = first.post("/api/scan/url", {"url": "https://example.com"}).json["scan_id"]
    assert second.get(f"/api/scans/{scan_id}").status_code == 404
    assert second.delete(f"/api/scans/{scan_id}").status_code == 404
    second.delete("/api/scans")
    assert first.get("/api/dashboard").json["totals"]["total"] == 1
    assert first.delete(f"/api/scans/{scan_id}").status_code == 200


def test_delete_account(client):
    client.register()
    client.post("/api/scan/url", {"url": "https://example.com"})
    assert client.delete("/api/auth/account", {"password": "wrong"}).status_code == 403
    assert client.delete("/api/auth/account", {"password": "Passw0rd123"}).status_code == 200
    assert client.get("/api/auth/me").json["user"] is None


def test_bad_requests(client):
    assert client.post("/api/scan/url", {}).status_code == 400
    assert client.post("/api/scan/url", ["list"]).status_code == 400
    assert client.post("/api/scan/message", {"message": "x" * 70000}).status_code == 413
    assert client.get("/api/unknown").status_code == 404
    assert client.get("/../../etc/passwd").status_code == 404


def test_contact(client):
    good = {"name": "Ravi", "email": "ravi@example.com", "message": "Great project, thank you."}
    assert client.post("/api/contact", good).status_code == 201
    assert client.post("/api/contact", {**good, "message": "short"}).status_code == 400


def test_login_rate_limit(client, app):
    app.config["RATE_LIMITS"] = True
    codes = [client.post("/api/auth/login", {"email": "a@b.com", "password": "x"}).status_code for _ in range(11)]
    assert codes[-1] == 429


def test_assistant(client):
    ask = lambda q: client.post("/api/assistant", {"question": q}).json
    assert ask("How do I spot a phishing website?")["topic"] == "Phishing"
    assert ask("hello")["source"] == "built-in"
    assert ask("what is the capital of France")["source"] == "no-match"
    assert ask("is http://192.0.2.5/sbi/login safe?")["source"] == "scanner"


def test_external_llm_receives_redacted_text(client, monkeypatch):
    """A tiny local server stands in for an OpenAI-compatible API."""
    received = []

    class Fake(BaseHTTPRequestHandler):
        def do_POST(self):
            received.append(self.rfile.read(int(self.headers["Content-Length"])).decode())
            body = json.dumps({"choices": [{"message": {"content": "stub answer"}}]}).encode()
            self.send_response(200)
            self.end_headers()
            self.wfile.write(body)

        def log_message(self, *args):
            pass

    server = HTTPServer(("127.0.0.1", 0), Fake)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    monkeypatch.setenv("no_proxy", "127.0.0.1")
    monkeypatch.setenv("LLM_API_URL", f"http://127.0.0.1:{server.server_port}/v1/chat/completions")
    monkeypatch.setenv("LLM_MODEL", "stub")
    reply = client.post("/api/assistant", {"question": "My OTP 553311 was asked, help"}).json
    server.shutdown()
    assert reply == {"answer": "stub answer", "source": "external-llm"}
    assert "553311" not in received[0]
