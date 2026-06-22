import re
from datetime import datetime
from decimal import Decimal
from app.categorizer import categorize_transaction

CC_PAYMENT_PATTERNS = re.compile(
    r"CITI AUTOPAY|AMEX EPAYMENT|CHASE CREDIT C|CARDMEMBER SER|CREDIT CARD.*PMT|AUTOPAY",
    re.I,
)

DEPOSITS_HEADER = re.compile(r"^Deposits\s*$", re.I)
WITHDRAWALS_HEADER = re.compile(r"^Withdrawals\s*$", re.I)
SECTION_END = re.compile(r"^Total (Deposits|Withdrawals)", re.I)
TRANS_LINE = re.compile(
    r"(\d{2}/\d{2})\s+\S+\s+(.+?)\s+\-?\$?([\d,]+\.\d{2})\s*$"
)
AMOUNT_LINE = re.compile(r"^\s+\-?\$?([\d,]+\.\d{2})\s*$")


def parse_fidelity_checking_pdf(text: str, account_source: str, filename: str, statement_year: int | None = None) -> list[dict]:
    if statement_year is None:
        year_match = re.search(r"(\w+\s+\d+,\s+(\d{4}))\s*-", text)
        if year_match:
            statement_year = int(year_match.group(2))
        else:
            statement_year = datetime.now().year

    lines = text.split("\n")
    section = None
    transactions = []

    for line in lines:
        stripped = line.strip()

        if DEPOSITS_HEADER.match(stripped):
            section = "deposits"
            continue
        if WITHDRAWALS_HEADER.match(stripped):
            section = "withdrawals"
            continue
        if SECTION_END.match(stripped):
            section = None
            continue
        if stripped.startswith("Core Fund Activity"):
            section = None
            continue

        if section is None:
            continue

        match = TRANS_LINE.match(stripped)
        if not match:
            continue

        date_str, description, amount_str = match.groups()
        description = description.strip()
        raw_amount = float(Decimal(amount_str.replace(",", "")))

        if section == "withdrawals":
            if CC_PAYMENT_PATTERNS.search(description):
                continue
            amount = raw_amount
        else:
            amount = -raw_amount

        month, day = date_str.split("/")
        date = datetime(statement_year, int(month), int(day)).date()

        if section == "deposits":
            category = "Income"
        else:
            category = categorize_transaction(description)

        transactions.append({
            "date": date,
            "description": description,
            "amount": amount,
            "category": category,
            "account_source": account_source,
            "import_filename": filename,
        })

    return transactions
