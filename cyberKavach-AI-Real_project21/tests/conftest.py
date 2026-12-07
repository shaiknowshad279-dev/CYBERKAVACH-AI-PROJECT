import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from backend.app import create_app  # noqa: E402
from backend.detection.models import models_ready  # noqa: E402


@pytest.fixture(scope="session", autouse=True)
def trained_models():
    if not models_ready():
        from ml.train import train
        train()


@pytest.fixture(autouse=True)
def no_external_services(monkeypatch):
    """Tests must not depend on keys that happen to be set on this machine."""
    for name in ("GOOGLE_SAFE_BROWSING_API_KEY", "LLM_API_URL", "LLM_MODEL", "LLM_API_KEY"):
        monkeypatch.setenv(name, "")


@pytest.fixture
def app(tmp_path):
    return create_app({"DATABASE": str(tmp_path / "test.db"), "SECRET_KEY": "test",
                       "TESTING": True, "RATE_LIMITS": False})


class Client:
    def __init__(self, app):
        self.raw = app.test_client()
        self.headers = {"X-CyberKavach": "1"}

    def get(self, path):
        return self.raw.get(path)

    def post(self, path, body=None):
        return self.raw.post(path, json=body, headers=self.headers)

    def delete(self, path, body=None):
        return self.raw.delete(path, json=body, headers=self.headers)

    def register(self, email="asha@example.com", password="Passw0rd123"):
        return self.post("/api/auth/register", {"name": "Asha", "email": email, "password": password})


@pytest.fixture
def client(app):
    return Client(app)


@pytest.fixture
def make_client(app):
    return lambda: Client(app)
