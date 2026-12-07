# Demo and viva guide

## 5-minute demo
1. Landing page: state the problem (phishing and message fraud). Show the FAQ and the new feature grid.
2. Register a user.
3. URL Scanner: "Official site", then "'@' trick". Point out the two separate panels (ML vs rules).
4. Bulk Link Checker: paste several links at once. Show the summary counters (safe vs needs attention).
5. Message Scanner: "Genuine OTP alert" versus "OTP scam". Same keyword, different result.
6. Dashboard: totals, charts, CSV export, redacted history.
7. Security Tools: type a weak password (score, crack time), then generate a strong one. Stress: runs 100% in the browser, nothing is sent.
8. Cyber Awareness: open one guide, answer one quiz question live.
9. Assistant: ask a question, then paste a link.
10. About page: model comparison, synthetic-data warning, limitations.

## Architecture

React UI → Flask REST API → detection engine (rules + scikit-learn) → SQLite
Client-only tools (password checker/generator, quizzes) run entirely in the browser with the Web Crypto API; no network calls.

## New features (for the "what did you add" question)

- **Bulk Link Checker**: up to 20 URLs in one request queue, per-link risk levels and summary counters.
- **Password Strength Checker**: 7 client-side checks, entropy-based score 0–100, estimated offline crack time.
- **Secure Password Generator**: crypto.getRandomValues, configurable length and character sets, ambiguous-character filter.
- **Cyber Awareness module**: 4 topic guides with instant-feedback quizzes, plus Indian helpline references (1930, cybercrime.gov.in).
- **UX/professional polish**: grouped navigation with dropdowns, richer footer, FAQ on the landing page, per-page tab titles, improved 404.

## Likely questions

**Why TF-IDF?** It weights words that are distinctive for a message over words common everywhere. It is fast and explainable.

**Why compare Logistic Regression and Random Forest?** The data decides. Training picks the higher safe-versus-malicious F1.

**Why combine ML with rules?** ML generalises from examples; rules catch known tricks reliably and are easy to explain.

**What is grouped cross-validation?** All rows from one template or domain stay in the same fold, so the model is tested on unseen patterns. A random split would give misleadingly high scores.

**Precision versus recall?** Precision: of the items flagged, how many were bad. Recall: of the bad items, how many were flagged. Missing a scam (false negative) is usually costlier.

**Is 99% URL accuracy real?** No. It is measured on synthetic data and shows only that the pipeline works.

**How are explanations produced?** Each word is removed (or each URL feature reset to a typical safe value) and the change in the prediction is measured. It shows influence, not cause.

**How are passwords stored?** As salted, deliberately slow hashes.

**Do you visit the scanned site?** No. Only the text is analysed.

**Why is the password tool client-side only?** Security and privacy: a password should never travel over the network, even to our own server. Web Crypto (crypto.getRandomValues) gives cryptographic-strength randomness locally.

**How does the bulk checker stay within rate limits?** Links are sent one at a time, respecting the same 60-scans-per-minute limit as the single scanner.

**How is the crack time estimated?** From Shannon-style entropy (length × log2 of unique charset) divided by an assumed 10^11 offline guesses per second. It is an order-of-magnitude estimate, not a guarantee.
