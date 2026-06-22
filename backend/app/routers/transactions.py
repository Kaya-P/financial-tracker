from datetime import date
from fastapi import APIRouter, Depends, Query
from sqlalchemy import select, func, and_, cast, String
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import get_db
from app.models.transaction import Transaction
from pydantic import BaseModel

router = APIRouter(prefix="/api/transactions", tags=["transactions"])


class TransactionOut(BaseModel):
    id: int
    date: date
    description: str
    amount: float
    category: str
    category_override: bool
    account_source: str
    import_filename: str

    model_config = {"from_attributes": True}


class TransactionUpdate(BaseModel):
    category: str


class BulkCategoryUpdate(BaseModel):
    ids: list[int]
    category: str


class PaginatedResponse(BaseModel):
    items: list[TransactionOut]
    total: int
    page: int
    page_size: int


@router.get("", response_model=PaginatedResponse)
async def get_transactions(
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=100),
    account_sources: str | None = Query(None),
    categories: str | None = Query(None),
    date_from: date | None = Query(None),
    date_to: date | None = Query(None),
    amount_min: float | None = Query(None),
    amount_max: float | None = Query(None),
    search: str | None = Query(None),
    sort_by: str = Query("date"),
    sort_order: str = Query("desc"),
    db: AsyncSession = Depends(get_db),
):
    query = select(Transaction)
    count_query = select(func.count(Transaction.id))

    filters = []
    if account_sources:
        sources = [s.strip() for s in account_sources.split(",")]
        filters.append(Transaction.account_source.in_(sources))
    if categories:
        cats = [c.strip() for c in categories.split(",")]
        filters.append(Transaction.category.in_(cats))
    if date_from:
        filters.append(Transaction.date >= date_from)
    if date_to:
        filters.append(Transaction.date <= date_to)
    if amount_min is not None:
        filters.append(Transaction.amount >= amount_min)
    if amount_max is not None:
        filters.append(Transaction.amount <= amount_max)
    if search:
        filters.append(Transaction.description.ilike(f"%{search}%"))

    if filters:
        condition = and_(*filters)
        query = query.where(condition)
        count_query = count_query.where(condition)

    sort_column = getattr(Transaction, sort_by, Transaction.date)
    if sort_order == "asc":
        query = query.order_by(sort_column.asc())
    else:
        query = query.order_by(sort_column.desc())

    total_result = await db.execute(count_query)
    total = total_result.scalar() or 0

    query = query.offset((page - 1) * page_size).limit(page_size)
    result = await db.execute(query)
    items = result.scalars().all()

    return PaginatedResponse(
        items=[TransactionOut.model_validate(t) for t in items],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.patch("/{transaction_id}", response_model=TransactionOut)
async def update_transaction_category(
    transaction_id: int,
    update: TransactionUpdate,
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Transaction).where(Transaction.id == transaction_id))
    txn = result.scalar_one()
    txn.category = update.category
    txn.category_override = True
    await db.commit()
    await db.refresh(txn)
    return TransactionOut.model_validate(txn)


@router.patch("/bulk/category", response_model=list[TransactionOut])
async def bulk_update_category(
    update: BulkCategoryUpdate,
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Transaction).where(Transaction.id.in_(update.ids)))
    txns = result.scalars().all()
    for txn in txns:
        txn.category = update.category
        txn.category_override = True
    await db.commit()
    return [TransactionOut.model_validate(t) for t in txns]


@router.get("/sources", response_model=list[str])
async def get_account_sources(db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Transaction.account_source).distinct().order_by(Transaction.account_source)
    )
    return [row[0] for row in result.all()]
