"""Create the SYNTHETIC sample datasets used for training and testing.

All rows are generated from hand-written templates. They are good enough to
demonstrate the full ML pipeline, but they are NOT real-world threat data.
To train on your own data, see:  python ml/train.py --help

Run:  python ml/generate_dataset.py
"""
import csv
import random
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
SEED = 42

# --------------------------------------------------------------------- URLs
REAL_SITES = """google.com youtube.com wikipedia.org github.com stackoverflow.com python.org
microsoft.com apple.com amazon.in amazon.com flipkart.com myntra.com paytm.com phonepe.com
sbi.co.in hdfcbank.com icicibank.com axisbank.com irctc.co.in uidai.gov.in incometax.gov.in
india.gov.in cybercrime.gov.in nptel.ac.in swayam.gov.in linkedin.com instagram.com
facebook.com whatsapp.com netflix.com paypal.com zomato.com swiggy.com makemytrip.com
bbc.com ndtv.com thehindu.com coursera.org udemy.com kaggle.com scikit-learn.org
mozilla.org cloudflare.com dropbox.com zoom.us adobe.com spotify.com reddit.com
medium.com geeksforgeeks.org w3schools.com leetcode.com hackerrank.com internshala.com
naukri.com indiapost.gov.in""".split()

WORDS = """green leaf blue river sun city star cloud tech home craft book smart pixel
urban nova bright maple stone ocean silver garden swift prime delta orbit lotus""".split()
BIZ = "bakery studio labs travels clinic school mart works foods media solutions tutors".split()
LEGIT_TLDS = ["com", "in", "co.in", "org", "net", "io", "edu", "ac.in"]

LEGIT_PATHS = [
    "", "/", "/about", "/contact", "/products", "/blog/how-to-learn-python",
    "/login", "/signin", "/account/settings", "/help/security", "/courses/machine-learning",
    "/search?q=laptop+under+50000", "/news/2026/technology", "/docs/getting-started.html",
    "/category/books?page=2&sort=price", "/user/profile", "/support/reset-password",
    "/watch?v=a8Kd92LmQx", "/orders/track?id=40519", "/in/en/offers",
    "/wiki/Computer_security", "/repos/open-source/project/issues/142",
]

BRANDS = """paypal sbi hdfc icici axisbank paytm phonepe amazon flipkart netflix apple
microsoft google facebook instagram whatsapp irctc indiapost kyc netbanking""".split()
BAIT = """login verify secure update account confirm kyc reward free gift bonus unlock
suspended support signin wallet refund claim alert""".split()
BAD_TLDS = ["xyz", "top", "tk", "ml", "ga", "cf", "gq", "click", "buzz", "icu", "cam", "rest", "info", "online", "site", "live"]
ANY_TLDS = BAD_TLDS + ["com", "net", "org", "in", "co"]
FREE_HOSTS = ["web.app", "github.io", "000webhostapp.com", "weebly.com", "blogspot.com", "vercel.app"]


def _rand(rng, n):
    return "".join(rng.choice("abcdefghijklmnopqrstuvwxyz0123456789") for _ in range(n))


def legit_url(rng):
    scheme = "https" if rng.random() < 0.92 else "http"
    if rng.random() < 0.5:
        domain = rng.choice(REAL_SITES)
    else:
        joiner = "-" if rng.random() < 0.2 else ""
        domain = f"{rng.choice(WORDS)}{joiner}{rng.choice(BIZ)}.{rng.choice(LEGIT_TLDS)}"
    sub = rng.choice(["", "", "www.", "www.", "docs.", "blog.", "shop.", "accounts.", "support."])
    path = rng.choice(LEGIT_PATHS)
    if rng.random() < 0.06:
        path = f"/share/{_rand(rng, 24)}"
    return f"{scheme}://{sub}{domain}{path}", domain


def phishing_url(rng):
    scheme = "https" if rng.random() < 0.45 else "http"
    brand, bait, bait2 = rng.choice(BRANDS), rng.choice(BAIT), rng.choice(BAIT)
    kind = rng.randrange(9)
    if kind == 0:   # raw IP address
        host = ".".join(str(rng.randint(1, 254)) for _ in range(4))
        url = f"{scheme}://{host}/{brand}/{bait}.php"
    elif kind == 1:  # brand-bait.badtld
        host = f"{brand}-{bait}-{bait2}.{rng.choice(BAD_TLDS)}"
        url = f"{scheme}://{host}/{rng.choice(['', 'index.html', 'login.php', bait])}"
    elif kind == 2:  # real-looking domain used as a subdomain
        host = f"{brand}.com.{bait}-{_rand(rng, 5)}.{rng.choice(ANY_TLDS)}"
        url = f"{scheme}://{host}/{bait2}?session={_rand(rng, 20)}"
    elif kind == 3:  # @ trick
        host = f"{_rand(rng, 8)}.{rng.choice(BAD_TLDS)}"
        url = f"{scheme}://www.{brand}.com@{host}/{bait}"
    elif kind == 4:  # random looking domain
        host = f"{_rand(rng, rng.randint(10, 18))}.{rng.choice(BAD_TLDS)}"
        url = f"{scheme}://{host}/{bait}/{_rand(rng, 12)}.php?id={rng.randint(1000, 999999)}"
    elif kind == 5:  # deep subdomains
        host = f"{bait}.{brand}.{bait2}.{_rand(rng, 6)}.{rng.choice(ANY_TLDS)}"
        url = f"{scheme}://{host}/"
    elif kind == 6:  # free hosting
        host = f"{brand}-{bait}{rng.randint(1, 999)}.{rng.choice(FREE_HOSTS)}"
        url = f"https://{host}/{rng.choice(['', bait2, 'secure/login.html'])}"
    elif kind == 7:  # look-alike spelling
        fake = brand.replace("l", "1").replace("o", "0") if any(c in brand for c in "lo") else brand + brand[-1]
        host = f"{fake}.{rng.choice(['com', 'net', 'co', 'in', 'online'])}"
        url = f"{scheme}://{host}/{bait}"
    else:           # subtle: tidy .com with a bait word (hard to detect)
        host = f"{rng.choice(WORDS)}{bait}.{rng.choice(['com', 'net', 'in'])}"
        url = f"{scheme}://{host}/{brand}/{bait2}"
    return url, host


# ----------------------------------------------------------------- Messages
# {amt}=money {num}=number {name}=person {bank}=bank {link}=bad link {phone}=phone
MESSAGES = {
    "legitimate": [
        "{num} is your OTP for logging in to {bank}. Do not share it with anyone.",
        "Your OTP is {num}. It is valid for 10 minutes. {bank} never asks for your OTP.",
        "Rs {amt} debited from your account ending {num} on 12-03. If not done by you, call the number on your card.",
        "INR {amt} credited to your {bank} account. Available balance is shown in the official app.",
        "Your order has been shipped and will arrive by Friday. Track it in the app.",
        "Your parcel was delivered today. Thank you for shopping with us.",
        "Hi {name}, are we still meeting for the project discussion at 5 pm?",
        "Mom, I will reach home late today. Please keep dinner for me.",
        "Reminder: your electricity bill of Rs {amt} is due on the 20th. Pay at the usual counter or official app.",
        "Dear student, the semester exam timetable has been uploaded on the college portal.",
        "{name}, your interview is scheduled for Monday at 11 am. Please bring a copy of your resume.",
        "Thanks for your payment of Rs {amt}. Your receipt is attached to this email.",
        "Your appointment with the dentist is confirmed for tomorrow morning.",
        "Happy birthday {name}! Hope you have a wonderful year ahead.",
        "Can you send me the notes from today's machine learning lecture?",
        "We have updated our privacy policy. You can read it in the settings section of the app.",
        "Your monthly statement from {bank} is ready. Log in through the official app to view it.",
        "The team won the match and everyone is celebrating with a prize distribution at college.",
        "Please verify the attendance sheet before you submit it to the HOD.",
        "Your cab is arriving in 4 minutes. Share the ride PIN with the driver only after boarding.",
        "Congratulations on clearing the exam {name}, we are all proud of you.",
        "Urgent: tomorrow's class is moved to room {num}. Please inform others.",
        "Your recharge of Rs {amt} was successful. Enjoy your data pack.",
        "I have transferred Rs {amt} for the trip. Check when you are free.",
    ],
    "otp_scam": [
        "I sent an OTP to your number by mistake. Please share it with me urgently.",
        "Sir I am calling from {bank}. Tell me the OTP you just received to stop the transaction.",
        "Your SIM will be deactivated today. Share the {num} digit verification code to continue service.",
        "Hi, my code went to your phone accidentally, can you forward the six digit code?",
        "To receive your refund of Rs {amt}, reply with the OTP sent to your mobile.",
        "Your WhatsApp account verification: send us the code you received now or the account will be removed.",
        "Dear customer, forward the OTP to {phone} to block the unauthorised payment of Rs {amt}.",
        "We are upgrading your card. Please provide your OTP and CVV to activate the new chip.",
        "Kindly tell the one time password to our executive to complete your KYC.",
        "{name} I need help, send me that code which just came on your mobile, it is mine.",
        "Share OTP now to reverse the wrong debit of Rs {amt} from your account.",
        "Your reward points expire tonight. Enter your OTP at {link} to redeem.",
    ],
    "prize_scam": [
        "Congratulations! You have won Rs {amt} in the lucky draw. Claim now at {link}",
        "Your number has been selected for a KBC lottery of Rs {amt}. Call {phone} to claim your prize.",
        "WINNER! You are the lucky winner of a free iPhone. Pay a small delivery fee at {link}",
        "Dear user you have won a car in our anniversary contest. Send processing charge of Rs {amt}.",
        "Scratch card unlocked! Get Rs {amt} cashback instantly. Click {link} and enter your UPI PIN.",
        "You have been chosen to receive a free gift voucher worth Rs {amt}. Offer expires today: {link}",
        "Final notice: unclaimed prize of ${amt} is waiting. Reply with your bank details.",
        "Jio anniversary offer: free recharge for 3 months. Forward to 10 groups and click {link}",
        "Your email won the international promotion of ${amt}. Contact our claims agent today.",
        "Spin the wheel and win guaranteed rewards! Limited slots, register at {link}",
        "Congratulations {name}, you are today's lucky customer. Claim your reward before midnight {link}",
        "Government is giving free laptops to all students. Apply now at {link}",
    ],
    "banking_fraud": [
        "Dear customer your {bank} account will be blocked today. Update your KYC immediately at {link}",
        "Your net banking has been suspended. Click {link} to verify your PAN card.",
        "ALERT: unusual activity on your {bank} account. Login at {link} to secure it.",
        "Your debit card is blocked. Call {phone} and share card number and expiry to reactivate.",
        "{bank}: KYC expired. Your account will be frozen within 24 hours. Verify here {link}",
        "We noticed a login from a new device. Confirm your password at {link} or lose access.",
        "Your credit card reward of Rs {amt} is pending. Enter card details at {link} to redeem.",
        "Income tax refund of Rs {amt} approved. Submit your bank account and password at {link}",
        "Your UPI is on hold. Accept the collect request and enter your PIN to unblock.",
        "Install this support app {link} so our bank officer can fix your account.",
        "Dear user, link your Aadhaar with {bank} now to avoid penalty of Rs {amt}: {link}",
        "Your email storage is full. Re-enter your password at {link} to keep receiving mail.",
    ],
    "job_investment_scam": [
        "Part time job offer! Earn Rs {amt} daily by liking YouTube videos. Message us on Telegram.",
        "Work from home and earn Rs {amt} per day. No experience needed. WhatsApp {phone}",
        "Invest Rs {amt} in our crypto plan and get double returns in 7 days. Guaranteed profit.",
        "Join our VIP stock tips group. 300% guaranteed returns, limited seats: {link}",
        "You are shortlisted for a data entry job. Pay registration fee of Rs {amt} to confirm.",
        "Complete simple tasks, rate hotels and receive instant commission to your account. Reply YES.",
        "Hello dear, I am HR from a global company. Daily salary Rs {amt}, only 30 minutes work.",
        "Pre-approved instant loan of Rs {amt} without documents. Pay processing fee now.",
        "Your task earnings are locked. Deposit Rs {amt} to upgrade your level and withdraw.",
        "Secret trading signal: turn Rs {amt} into lakhs this month. Join before it closes {link}",
        "Selected for overseas job with high salary. Send passport copy and visa fee of Rs {amt}.",
        "Earn passive income with our AI trading bot, risk free and guaranteed. Register {link}",
    ],
    "delivery_scam": [
        "Your parcel is held due to incomplete address. Update within 12 hours at {link}",
        "India Post: package delivery failed. Pay Rs {num} redelivery fee at {link}",
        "Customs has seized your package. Pay clearance charge of Rs {amt} to release it.",
        "Courier waiting at warehouse. Confirm your address and card details {link}",
        "Your shipment will be returned today unless you pay the pending fee: {link}",
        "Delivery attempt unsuccessful. Reschedule by entering your details at {link}",
        "A gift parcel from abroad is stuck at the airport. Transfer Rs {amt} tax to receive it.",
        "FedEx notice: your consignment needs verification. Click {link} immediately.",
    ],
    "impersonation_threat": [
        "This is the cyber crime police. A case is registered on your Aadhaar. Join a video call now or face arrest.",
        "You are under digital arrest. Do not disconnect or tell your family. Transfer Rs {amt} for verification.",
        "Your parcel contained illegal drugs. CBI officer will arrest you unless you pay a security deposit.",
        "Electricity will be disconnected tonight at 9.30 pm. Call our officer {phone} immediately.",
        "Hi it's your boss. I am in a meeting, buy gift cards worth Rs {amt} urgently and send me the codes.",
        "Mom this is my new number, I am in trouble, please send Rs {amt} quickly and don't call.",
        "I have recorded you through your webcam. Pay in bitcoin within 48 hours or I send it to your contacts.",
        "Court summons issued against you. Pay the fine of Rs {amt} immediately to avoid a warrant.",
        "TRAI notice: your mobile number is used for illegal activity and will be blocked. Press 9 to talk to police.",
        "Your computer is infected with virus. Call Microsoft support {phone} now before your data is deleted.",
    ],
}

NAMES = ["Rahul", "Priya", "Ananya", "Arjun", "Sneha", "Vikram", "Isha", "Karan"]
BANKS = ["SBI", "HDFC Bank", "ICICI Bank", "Axis Bank", "PNB"]
PREFIX = ["", "", "", "Hello, ", "Dear customer, ", "FYI: ", "Important: "]
SUFFIX = ["", "", "", " Thank you.", " Regards.", " Please note.", " -Team"]


def fill(template, rng):
    text = template.format(
        amt=rng.choice(["500", "1,999", "5000", "25,000", "10,00,000", "49", "750"]),
        num=rng.randint(100000, 999999),
        name=rng.choice(NAMES),
        bank=rng.choice(BANKS),
        link=f"http://{rng.choice(BRANDS)}-{rng.choice(BAIT)}.{rng.choice(BAD_TLDS)}/{_rand(rng, 4)}",
        phone=f"9{rng.randint(100000000, 999999999)}",
    )
    return rng.choice(PREFIX) + text + rng.choice(SUFFIX)


def build_urls(rng, per_class=1500):
    rows, seen = [], set()
    for label, maker in ((0, legit_url), (1, phishing_url)):
        count = 0
        while count < per_class:
            url, group = maker(rng)
            if url not in seen:
                seen.add(url)
                rows.append({"url": url, "label": label, "group": group})
                count += 1
    rng.shuffle(rows)
    return rows


def build_messages(rng):
    rows, seen = [], set()
    for label, templates in MESSAGES.items():
        variants = 22 if label == "legitimate" else 12
        for i, template in enumerate(templates):
            for _ in range(variants):
                text = fill(template, rng)
                if text not in seen:
                    seen.add(text)
                    rows.append({"text": text, "label": label, "group": f"{label}-{i}"})
    rng.shuffle(rows)
    return rows


def write_csv(path, rows):
    with open(path, "w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=list(rows[0].keys()))
        writer.writeheader()
        writer.writerows(rows)
    print(f"Wrote {len(rows)} rows -> {path}")


def main():
    rng = random.Random(SEED)
    DATA_DIR.mkdir(exist_ok=True)
    write_csv(DATA_DIR / "urls.csv", build_urls(rng))
    write_csv(DATA_DIR / "messages.csv", build_messages(rng))


if __name__ == "__main__":
    main()
