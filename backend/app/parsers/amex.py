import csv
import io
from datetime import datetime
from decimal import Decimal
from app.categorizer import categorize_transaction

AUTOPAY_PATTERN = "AUTOPAY PAYMENT"


def parse_amex_csv(file_content: str, account_source: str, filename: str) -> list[dict]:
    reader = csv.DictReader(io.StringIO(file_content))
    transactions = []

    for row in reader:
        description = row.get("Description", "").strip()
        if AUTOPAY_PATTERN in description.upper():
            continue

        raw_amount = Decimal(row.get("Amount", "0").strip())
        # Amex: positive = charge (expense), negative = credit/refund
        # Our convention: positive = expense, negative = income/credit
        amount = raw_amount

        date = datetime.strptime(row["Date"].strip(), "%m/%d/%Y").date()
        category = categorize_transaction(description)

        transactions.append({
            "date": date,
            "description": description,
            "amount": float(amount),
            "category": category,
            "account_source": account_source,
            "import_filename": filename,
        })

    return transactions
