"""Settings. Values can be changed with environment variables or a .env file."""
import os
import secrets
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def load_env_file(path=ROOT / ".env"):
    """Minimal .env reader (KEY=value per line)."""
    if not path.exists():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            key, value = line.split("=", 1)
            os.environ.setdefault(key.strip(), value.strip().strip("\"'"))


def secret_key(instance_dir):
    """Use SECRET_KEY if set, otherwise create a random one and keep it locally."""
    if os.environ.get("SECRET_KEY"):
        return os.environ["SECRET_KEY"]
    path = instance_dir / "secret.key"
    if not path.exists():
        path.write_text(secrets.token_hex(32))
        try:
            path.chmod(0o600)
        except OSError:
            pass
    return path.read_text().strip()
