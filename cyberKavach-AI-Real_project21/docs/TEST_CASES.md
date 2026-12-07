# Sample test cases

Automated: `python -m pytest -q` (59 tests). Sample inputs are in `data/test_urls.csv` and `data/test_messages.csv`.
All "bad" addresses below use reserved example names or documentation IP ranges.

## Detection

| ID | Input | Expected |
|---|---|---|
| U01 | `https://www.wikipedia.org/wiki/Computer_security` | Low |
| U02 | `http://sbi-kyc-verify.example.xyz/login.php` | High or Critical |
| U03 | `http://192.0.2.45/paypal/secure-login` | Critical |
| U04 | `https://www.amazon.in@203.0.113.9/claim-reward` | Critical, '@' trick explained |
| U05 | `javascript:alert(1)` | Rejected with a message |
| M01 | `Hi Priya, are we still meeting for the project discussion at 5 pm?` | Low |
| M02 | `482913 is your OTP for login. Do not share it with anyone.` | Low |
| M03 | `Share the OTP you just received immediately to stop the transaction.` | High or Critical, OTP scam |
| M04 | `Congratulations! You have won the lucky draw. Pay the processing fee to claim.` | High or Critical, prize scam |
| M05 | `You are under digital arrest. CBI will file a case. Transfer money now.` | Critical, impersonation |

## Application

| ID | Steps | Expected |
|---|---|---|
| A01 | Register with password `abc` | Validation error |
| A02 | Register, then register the same email again | "already exists" |
| A03 | Log in with a wrong password | "Incorrect email or password" |
| A04 | Open Dashboard while logged out | Login form |
| A05 | Scan as guest | Result shown, not saved |
| A06 | Scan while logged in, open Dashboard | Counts increase; numbers are redacted |
| A07 | View, Delete, Export CSV, Clear history | Each works; clear asks for confirmation |
| A08 | Assistant: "I lost money to online fraud" | Advice including 1930 |
| A09 | Assistant: "What is the capital of France?" | Says it has no reliable answer |
| A10 | Contact form with a 3-character message | Browser asks for a longer message |
| A11 | Resize to phone width | Menu button appears; layout fits |
| A12 | Delete account from Dashboard | Account and history removed |

## Known mistakes to demonstrate honestly

Try your own wording. A politely worded scam with no link may score too low (false negative), and an ordinary message about codes or payments may score too high (false positive). Record what you find in your report.
