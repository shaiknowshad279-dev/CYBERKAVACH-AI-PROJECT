"""Start CyberKavach AI:  python run.py"""
import os

from backend.app import create_app
from backend.config import ROOT, load_env_file
from backend.detection.models import models_ready


def prepare_models():
    if models_ready():
        return
    print("Training models for the first run (under a minute)...")
    if not (ROOT / "data" / "urls.csv").exists():
        from ml.generate_dataset import main as generate
        generate()
    from ml.train import train
    train()


if __name__ == "__main__":
    load_env_file()
    prepare_models()
    port = int(os.environ.get("PORT", 5000))
    print(f"\nCyberKavach AI is running at  http://127.0.0.1:{port}\n")
    create_app().run(host="127.0.0.1", port=port, debug=False)
