# CyberKavach AI

AI-assisted detection of phishing links and scam messages, with a security dashboard and a cyber safety assistant. Built with React, Tailwind CSS, Flask, scikit-learn and SQLite.

> Automated detection can produce **false positives and false negatives**. The bundled models are trained on **synthetic sample data**. This is an educational project, not a security product.

## 1. Quick start

You need **Python 3.10 or newer**. Node.js is *not* needed to run the app, because the built frontend is included.

```bash
cd cyberkavach-ai

python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS / Linux:
source .venv/bin/activate

pip install -r requirements.txt
python run.py
```

Open **http://127.0.0.1:5000**. The first start trains the models. There is no default account: click **Log in → Create an account**.

## 2. Features

| Feature | How it works |
|---|---|
| URL scanner | 18 lexical features → ML model, plus rule checks. The link is never opened or resolved. |
| Message scanner | TF-IDF → ML model, plus rules. Links inside the message are analysed too. |
| Threat analyzer | Risk score 0–100, level, threat type, ML influences, rule reasons, advice. |
| Dashboard | Totals, risk levels, threat types, 14-day activity, history, filter, CSV export, delete. |
| Assistant | Offline TF-IDF retrieval from a local knowledge base; optional external AI model. |
| Accounts | Register, log in, log out, delete account. |

Guests can scan, but only logged-in users get saved history.

## 3. ML and rules are kept separate

- **ML score**: the model's probability that the input is malicious. Shown in the purple panel.
- **Rule score**: sum of the weights of hand-written warning signs (maximum 100). Shown in the cyan panel.
- **Final score** = `0.55 × ML + 0.45 × rules`, then:
  - raised to a minimum value when a strong sign is found (for example the `@` trick);
  - raised to at least 75 when the rule score is 90 or more;
  - capped at 20 for built-in well-known official domains with few warnings (this is a rule, and the result says so);
  - raised to at least 90 if the optional Safe Browsing check lists the URL.
- **Levels**: Low 0–24, Medium 25–49, High 50–74, Critical 75–100.
- The **threat type** comes from the matched rules first, otherwise from the ML class.
- The weights and thresholds were chosen by hand. The score is not a calibrated probability.

## 4. Machine learning

```bash
python ml/generate_dataset.py   # rebuild data/urls.csv and data/messages.csv
python ml/train.py              # compare algorithms, save the best, write metrics
```

Results on the included synthetic data (5-fold **grouped** cross-validation: a template or domain never appears in both train and test):

| Task | Selected model | Accuracy | Precision | Recall | F1 |
|---|---|---|---|---|---|
| URL: safe vs phishing | Random Forest | 99.0% | 98.6% | 99.5% | 99.0% |
| Message: safe vs scam | Logistic Regression | 74.7% | 85.4% | 72.6% | 78.5% |

The exact scam type (7 classes) is right only **56.7%** of the time.

How to read this honestly:
- The URL score is high because generated URLs follow clear patterns. Expect much lower accuracy on real traffic.
- The message score is lower because the test folds contain sentence templates the model never saw. This is why rule checks are combined with ML.

The About page shows the live numbers from `ml/models/metrics.json`.

### Using real datasets

Public sources you could try (check each licence): the *SMS Spam Collection* (UCI), phishing URL lists from PhishTank or OpenPhish, and top-site lists for safe URLs.

```bash
python ml/train.py --urls path/to/urls.csv --messages path/to/messages.csv
```

- URLs: columns `url,label[,group]` (0 safe, 1 phishing).
- Messages: columns `text,label[,group]`. A `legitimate` class is required. A two-class file such as `legitimate` / `prize_scam` works; map your labels to the names listed in `ml/train.py`.
- Add a `group` column (domain or campaign) to avoid leakage between train and test.
- `run.py` retrains from the synthetic files if the scikit-learn version changes, so rerun your command after upgrading.

## 5. Optional external APIs

The app is fully functional without these. Copy `.env.example` to `.env`, edit it and restart.

**Google Safe Browsing (URL reputation)**
1. In Google Cloud Console, create a project and enable the *Safe Browsing API*.
2. Create an API key and restrict it to that API.
3. Set `GOOGLE_SAFE_BROWSING_API_KEY=...`

This uses the v4 Lookup API. Google also publishes a newer v5 and documents migration to it. Check the current terms (the API is meant for non-commercial use). When enabled, scanned URLs (including any parameters) are sent to Google. **This path has not been tested with a real key.**

**External AI model for the assistant**
Set `LLM_API_URL`, `LLM_MODEL` and, if required, `LLM_API_KEY` for any OpenAI-compatible chat endpoint. Emails and long numbers are hidden before sending, but names and other text are not. If the call fails, the offline answer is used. Tested against a local stand-in server, not a real provider.

## 6. Security measures

| Requirement | Implementation |
|---|---|
| No plain-text passwords | Salted hashes via Werkzeug |
| Input validation | Type, length and format checks; 64 KB request limit |
| Never execute scanned URLs | Text parsing only; a test blocks network calls during scanning |
| Protect private data | History is redacted (emails, long numbers, URL parameters, `user@` parts); users see only their own records |
| SQL injection | Parameterised queries |
| XSS | React escapes output; Content-Security-Policy header |
| CSRF | Custom request header plus SameSite cookies |
| Brute force | In-memory rate limits |

Limits: redaction is pattern based and does not hide names or addresses. Contact messages are stored as typed. The server is for **local demonstration**: public deployment would need HTTPS, secure cookies, a production WSGI server, persistent rate limiting, server-side session revocation, email verification and password reset.

## 7. Folder structure

```
cyberkavach-ai/
├── run.py                     start the app
├── requirements.txt
├── .env.example
├── backend/
│   ├── app.py                 Flask app, security headers, serves frontend
│   ├── config.py              settings and secret key
│   ├── database.py            SQLite schema and connection
│   ├── security.py            validation, login check, rate limit
│   ├── routes/                auth.py, scans.py, dashboard.py, assistant.py
│   ├── detection/
│   │   ├── engine.py          combines ML + rules
│   │   ├── models.py          loads models, explains predictions
│   │   ├── url_utils.py       safe URL parsing
│   │   ├── url_features.py    ML features
│   │   ├── url_rules.py       URL rule checks
│   │   ├── message_rules.py   message rule checks
│   │   ├── text_utils.py      cleaning and redaction
│   │   └── external.py        optional Safe Browsing
│   └── assistant/             chatbot.py, knowledge_base.json
├── ml/
│   ├── generate_dataset.py
│   ├── train.py
│   └── models/                created by training
├── data/                      datasets and sample test inputs
├── frontend/
│   ├── index.html, favicon.svg, build.mjs, package.json
│   ├── src/                   main.jsx, App.jsx, api.js, styles.css, components/, pages/
│   └── dist/                  built files served by Flask
├── tests/                     conftest.py, test_detection.py, test_api.py
├── docs/                      TEST_CASES.md, PRESENTATION.md
└── instance/                  database and secret key (created on first run)
```

## 8. Changing the frontend

Needs Node.js 18 or newer and internet access for the first install.

```bash
cd frontend
npm install
npm run build      # or: npm run watch
```

Restart is not needed; refresh the browser.

## 9. Tests

```bash
python -m pytest -q
```

See `docs/TEST_CASES.md` for manual cases.

## 10. API summary

POST and DELETE requests need the header `X-CyberKavach: 1`.

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/auth/register`, `/api/auth/login`, `/api/auth/logout` | accounts |
| GET | `/api/auth/me` | current user |
| DELETE | `/api/auth/account` | delete account |
| POST | `/api/scan/url` `{url}` | scan a URL |
| POST | `/api/scan/message` `{message}` | scan a message |
| GET / DELETE | `/api/scans/<id>` | view / delete one result |
| DELETE | `/api/scans` | clear history |
| GET | `/api/dashboard` | statistics |
| POST | `/api/assistant` `{question, history}` | chat |
| POST | `/api/contact` | contact form |
| GET | `/api/model-info`, `/api/health`, `/api/assistant/info` | information |

## 11. Troubleshooting

| Problem | Fix |
|---|---|
| `python` not found | Try `python3`, or `py` on Windows |
| PowerShell blocks activation | `Set-ExecutionPolicy -Scope Process RemoteSigned` |
| Port 5000 busy (common on macOS) | Set `PORT=5050` in `.env` |
| Models error after upgrading packages | `python ml/train.py` |
| Reset all data | Stop the app and delete the `instance/` folder |

## 12. Limitations and future work

English only; no page content, domain age or certificate checks; small trusted-domain and brand lists; synthetic training data. Future ideas: real labelled datasets, Hindi and regional languages, a browser extension, screenshot (OCR) scanning, and user feedback for retraining.
