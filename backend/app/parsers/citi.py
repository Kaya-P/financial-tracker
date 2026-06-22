import csv
import io
from datetime import datetime
from decimal import Decimal
from app.categorizer import categorize_transaction

AUTOPAY_PATTERN = "AUTOPAY"


def parse_citi_csv(file_content: str, account_source: str, filename: str) -> list[dict]:
    reader = csv.DictReader(io.StringIO(file_content))
    transactions = []

    for row in reader:
        description = row.get("Description", "").strip()
        debit = row.get("Debit", "").strip()
        credit = row.get("Credit", "").strip()

        # Skip autopay credit card payments
        if credit and AUTOPAY_PATTERN in description.upper():
            continue

        if debit:
            amount = float(Decimal(debit))
        elif credit:
            amount = -float(Decimal(credit))
        else:
            continue

        date = datetime.strptime(row["Date"].strip(), "%m/%d/%Y").date()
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
