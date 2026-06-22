import pdfplumber
import io
from fastapi import APIRouter, Depends, UploadFile, File, Form, HTTPException
from sqlalchemy import select, and_, func
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import get_db
from app.models.transaction import Transaction
from app.parsers.amex import parse_amex_csv
from app.parsers.chase import parse_chase_csv
from app.parsers.citi import parse_citi_csv
from app.parsers.fidelity_cc import parse_fidelity_cc_pdf
from app.parsers.fidelity_checking import parse_fidelity_checking_pdf
from pydantic import BaseModel
from datetime import date

router = APIRouter(prefix="/api/import", tags=["import"])

ACCOUNT_PARSERS = {
    "Amex Gold": ("csv", "amex"),
    "Amex Platinum": ("csv", "amex"),
    "Fidelity Credit Card": ("pdf", "fidelity_cc"),
    "Fidelity Checking Account": ("pdf", "fidelity_checking"),
    "Citi Costco": ("csv", "citi"),
    "Chase Sapphire Reserved": ("csv", "chase"),
    "Amazon Visa": ("csv", "chase"),
    "Chase Freedom Unlimited": ("csv", "chase"),
}


class PreviewTransaction(BaseModel):
    date: date
    description: str
    amount: float
    category: str
    account_source: str
    import_filename: str


class PreviewResponse(BaseModel):
    transactions: list[PreviewTransaction]
    total: int


class CommitRequest(BaseModel):
    transactions: list[PreviewTransaction]


class CommitResponse(BaseModel):
    imported: int
    duplicates_skipped: int


@router.get("/account-sources", response_model=list[str])
async def get_account_sources():
    return list(ACCOUNT_PARSERS.keys())


@router.post("/preview", response_model=PreviewResponse)
async def preview_import(
    file: UploadFile = File(...),
    account_source: str = Form(...),
):
    if account_source not in ACCOUNT_PARSERS:
        raise HTTPException(status_code=400, detail=f"Unknown account source: {account_source}")

    file_type, parser_name = ACCOUNT_PARSERS[account_source]
    content = await file.read()
    filename = file.filename or "unknown"

    if file_type == "csv":
        text = content.decode("utf-8")
        if parser_name == "amex":
            transactions = parse_amex_csv(text, account_source, filename)
        elif parser_name == "chase":
            transactions = parse_chase_csv(text, account_source, filename)
        elif parser_name == "citi":
            transactions = parse_citi_csv(text, account_source, filename)
        else:
            raise HTTPException(status_code=500, detail="Parser not found")
    elif file_type == "pdf":
        pdf = pdfplumber.open(io.BytesIO(content))
        full_text = "\n".join(page.extract_text() or "" for page in pdf.pages)
        pdf.close()
        if parser_name == "fidelity_cc":
            transactions = parse_fidelity_cc_pdf(full_text, account_source, filename)
        elif parser_name == "fidelity_checking":
            transactions = parse_fidelity_checking_pdf(full_text, account_source, filename)
        else:
            raise HTTPException(status_code=500, detail="Parser not found")
    else:
        raise HTTPException(status_code=500, detail="Unknown file type")

    return PreviewResponse(transactions=transactions, total=len(transactions))


@router.post("/commit", response_model=CommitResponse)
async def commit_import(
    body: CommitRequest,
    db: AsyncSession = Depends(get_db),
):
    imported = 0
    duplicates = 0

    from collections import Counter
    import_counts = Counter()
    for txn in body.transactions:
        key = (str(txn.date), txn.description, float(txn.amount), txn.account_source)
        import_counts[key] += 1

    inserted_counts = Counter()
    for txn in body.transactions:
        key = (str(txn.date), txn.description, float(txn.amount), txn.account_source)

        existing_result = await db.execute(
            select(func.count(Transaction.id)).where(
                and_(
                    Transaction.date == txn.date,
                    Transaction.description == txn.description,
                    Transaction.amount == txn.amount,
                    Transaction.account_source == txn.account_source,
                )
            )
        )
        existing_count = existing_result.scalar() or 0
        already_inserted = inserted_counts[key]

        if existing_count + already_inserted >= import_counts[key]:
            duplicates += 1
            continue

        db.add(Transaction(
            date=txn.date,
            description=txn.description,
            amount=txn.amount,
            category=txn.category,
            account_source=txn.account_source,
            import_filename=txn.import_filename,
        ))
        inserted_counts[key] += 1
        imported += 1

    await db.commit()
    return CommitResponse(imported=imported, duplicates_skipped=duplicates)
