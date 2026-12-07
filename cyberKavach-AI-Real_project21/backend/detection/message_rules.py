"""Hand-written (NOT machine learning) checks for SMS / WhatsApp / email text."""
import re

CATEGORY_NAMES = {
    "legitimate": "No strong scam pattern",
    "otp_scam": "OTP / verification code scam",
    "prize_scam": "Fake prize / lottery scam",
    "banking_fraud": "Banking / KYC / phishing fraud",
    "job_investment_scam": "Job, loan or investment scam",
    "delivery_scam": "Parcel / delivery scam",
    "impersonation_threat": "Impersonation or threat scam",
    "suspicious_link": "Suspicious link",
    "suspicious": "Suspicious message",
}

# (id, category, title, regex, weight, floor)
PATTERNS = [
    ("otp_request", "otp_scam", "Asks you to share a one-time code",
     r"\b(share|send|tell|forward|give|provide|reply with|read out|enter)\b[^.!?\n]{0,50}\b(otp|one[- ]time password|verification code|(six|6)[- ]digit (code|number)|that code|the code (you )?(just )?(received|got)|cvv)\b", 55, 65),
    ("pin_request", "banking_fraud", "Asks for a PIN, password or card details",
     r"\b(share|send|enter|confirm|submit|provide|re-?enter|give)\b[^.!?\n]{0,50}\b(upi pin|atm pin|\bpin\b|password|cvv|card (number|details)|bank (details|account))", 45, 55),
    ("account_threat", "banking_fraud", "Threatens to block or suspend an account",
     r"\b(account|card|sim|net ?banking|upi|wallet|kyc)\b[^.!?\n]{0,40}\b(block|blocked|suspend|suspended|frozen|freeze|deactivat|expired|on hold)", 30, 0),
    ("kyc_update", "banking_fraud", "Pushes an urgent KYC / PAN / Aadhaar update",
     r"\b(update|verify|complete|link)\b[^.!?\n]{0,30}\b(kyc|pan( card)?|aadhaa?r)\b", 30, 0),
    ("prize", "prize_scam", "Claims you won a prize or reward",
     r"\b(you(('ve)| have| are)?)\s+(won|a winner|the (lucky )?winner|been (selected|chosen))\b|\blucky (draw|winner|customer)\b|\blottery\b|\bclaim (your|the|now)\b|\bfree (iphone|laptop|gift|recharge)\b|\bunclaimed prize\b", 40, 0),
    ("advance_fee", "prize_scam", "Asks for a fee before you receive something",
     r"\b(pay|send|transfer|deposit)\b[^.!?\n]{0,50}\b(processing|registration|delivery|redelivery|clearance|visa|security)\b[^.!?\n]{0,20}\b(fee|charge|deposit|tax)|\b(pay|send)\b[^.!?\n]{0,30}\b(processing (fee|charge)|clearance charge)", 40, 55),
    ("job", "job_investment_scam", "Offers easy money for little work",
     r"\b(part[- ]?time job|work from home|earn\b[^.!?\n]{0,30}\b(daily|per day|a day)|daily (salary|income)|like (youtube )?videos|simple tasks)", 35, 0),
    ("investment", "job_investment_scam", "Promises guaranteed or unrealistic returns",
     r"\b(guaranteed (returns?|profit)|double (your )?(money|returns)|risk[- ]free|\d{3}% |trading (signal|bot)|stock tips|instant loan)", 40, 0),
    ("delivery", "delivery_scam", "Claims a parcel problem that needs action",
     r"\b(parcel|package|shipment|courier|consignment)\b[^.!?\n]{0,60}\b(held|failed|seized|stuck|returned|pending|waiting|verification)", 30, 0),
    ("digital_arrest", "impersonation_threat", "'Digital arrest' or police/court threat",
     r"\bdigital arrest\b|\b(police|cbi|customs|court|narcotics|trai)\b[^.\n]{0,100}\b(arrest|warrant|summons|case|illegal|fine)|\b(arrest|warrant)\b[^.\n]{0,60}\b(pay|transfer)", 50, 65),
    ("blackmail", "impersonation_threat", "Blackmail or extortion",
     r"\b(recorded you|your webcam|pay in bitcoin|send it to your contacts)\b", 55, 70),
    ("utility_cut", "impersonation_threat", "Threatens to cut a service tonight",
     r"\b(electricity|power|gas|water)\b[^.!?\n]{0,40}\b(disconnect|cut)[^.!?\n]{0,40}\b(tonight|today|immediately)", 35, 50),
    ("new_number", "impersonation_threat", "Someone you know asking for money or gift cards",
     r"\b(new number|your boss|gift cards?)\b[\s\S]{0,120}\b(send|buy|transfer|urgent)", 35, 0),
    ("remote_app", "banking_fraud", "Asks you to install a support / remote-access app",
     r"\b(install|download)\b[^.!?\n]{0,40}\b(anydesk|teamviewer|quicksupport|support app|apk)", 45, 60),
    ("secrecy", "impersonation_threat", "Asks you to keep it secret or stay on the line",
     r"\b(do not|don't) (tell|inform|disconnect|call)\b", 20, 0),
    ("urgency", "suspicious", "Creates urgency or pressure",
     r"\b(urgent(ly)?|immediately|within \d+ ?(hours?|hrs?|minutes?)|expires? (today|tonight)|before midnight|act now|final notice|last chance|today only|now or)\b", 15, 0),
    ("click", "suspicious", "Pushes you to click a link",
     r"\b(click|tap|visit|login at|verify here|apply now at)\b", 10, 0),
]
COMPILED = [(i, c, t, re.compile(p, re.I), w, f) for i, c, t, p, w, f in PATTERNS]

# "Never share your OTP" is a safety warning, not a request.
SAFE_WARNING = re.compile(
    r"\b(do not|don't|never|will never|not to)\b[^.!?\n]{0,30}\b(share|send|tell|forward|give|disclose|provide)\b[^.!?\n]{0,60}"
    r"|\bnever asks?\b[^.!?\n]{0,60}", re.I)


def run_message_rules(text):
    cleaned = SAFE_WARNING.sub(" ", text)
    findings = []
    for rule_id, category, title, regex, weight, floor in COMPILED:
        match = regex.search(cleaned)
        if match:
            end = match.end()
            while end < len(cleaned) and cleaned[end].isalpha():  # finish the word
                end += 1
            phrase = " ".join(cleaned[match.start():end].split())[:100]
            findings.append({"id": rule_id, "category": category, "title": title,
                             "detail": f'Matched text: "{phrase}"', "match": phrase,
                             "weight": weight, "floor": floor})
    return findings
