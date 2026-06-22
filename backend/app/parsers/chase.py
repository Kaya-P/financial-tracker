import csv
import io
from datetime import datetime
from decimal import Decimal
from app.categorizer import categorize_transaction


def parse_chase_csv(file_content: str, account_source: str, filename: str) -> list[dict]:
    reader = csv.DictReader(io.StringIO(file_content))
    transactions = []

    for row in reader:
        if row.get("Type", "").strip() == "Payment":
            continue

        description = row.get("Description", "").strip()
        raw_amount = Decimal(row.get("Amount", "0").strip())
        # Chase: negative = charge, positive = payment/refund
        # Flip sign: we want positive = expense
        amount = -raw_amount

        date = datetime.strptime(row["Transaction Date"].strip(), "%m/%d/%Y").date()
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
