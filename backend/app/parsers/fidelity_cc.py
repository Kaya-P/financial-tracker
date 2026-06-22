import re
from datetime import datetime
from decimal import Decimal
from app.categorizer import categorize_transaction

PURCHASES_HEADER = re.compile(r"Purchases and Other Debits", re.I)
SECTION_END = re.compile(r"TOTAL THIS PERIOD|Fees|Payments and Other Credits", re.I)
TRANS_LINE = re.compile(
    r"(\d{2}/\d{2})\s+(\d{2}/\d{2})\s+\d+\s+(.+?)\s+\$?([\d,]+\.\d{2})\s*$"
)
CONTINUED_LINE = re.compile(r"^\s+\S")


def parse_fidelity_cc_pdf(text: str, account_source: str, filename: str, statement_year: int | None = None) -> list[dict]:
    if statement_year is None:
        year_match = re.search(r"(\d{4})\s+Statement", text)
        if year_match:
            statement_year = int(year_match.group(1))
        else:
            statement_year = datetime.now().year

    lines = text.split("\n")
    in_purchases = False
    transactions = []
    current_desc_parts = []
    current_date = None
    current_amount = None

    for line in lines:
        if PURCHASES_HEADER.search(line):
            in_purchases = True
            continue

        if in_purchases and SECTION_END.search(line):
            in_purchases = False
            if current_date and current_amount is not None:
                _flush_transaction(transactions, current_date, current_desc_parts, current_amount, account_source, filename, statement_year)
                current_date = None
                current_amount = None
                current_desc_parts = []
            continue

        if not in_purchases:
            continue

        match = TRANS_LINE.match(line.strip())
        if match:
            if current_date and current_amount is not None:
                _flush_transaction(transactions, current_date, current_desc_parts, current_amount, account_source, filename, statement_year)

            post_date, trans_date_str, desc, amount_str = match.groups()
            month, day = trans_date_str.split("/")
            current_date = f"{month}/{day}"
            current_desc_parts = [desc.strip()]
            current_amount = float(Decimal(amount_str.replace(",", "")))
        elif CONTINUED_LINE.match(line) and current_date:
            current_desc_parts.append(line.strip())

    if current_date and current_amount is not None:
        _flush_transaction(transactions, current_date, current_desc_parts, current_amount, account_source, filename, statement_year)

    return transactions


def _flush_transaction(transactions, date_str, desc_parts, amount, account_source, filename, year):
    month, day = date_str.split("/")
    date = datetime(year, int(month), int(day)).date()
    description = " ".join(desc_parts)
    category = categorize_transaction(description)

    transactions.append({
        "date": date,
        "description": description,
        "amount": amount,
        "category": category,
        "account_source": account_source,
        "import_filename": filename,
    })
