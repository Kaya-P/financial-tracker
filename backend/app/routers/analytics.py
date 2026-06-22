from datetime import date
from fastapi import APIRouter, Depends, Query
from sqlalchemy import select, func, extract, and_, case
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import get_db
from app.models.transaction import Transaction
from pydantic import BaseModel

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


class CategorySpend(BaseModel):
    category: str
    total: float


class MonthlyCategory(BaseModel):
    month: str
    category: str
    total: float


class MonthlyCard(BaseModel):
    month: str
    account_source: str
    total: float


class CashFlow(BaseModel):
    month: str
    income: float
    spending: float


@router.get("/spending-by-category", response_model=list[CategorySpend])
async def spending_by_category(
    date_from: date = Query(...),
    date_to: date = Query(...),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(
            Transaction.category,
            func.sum(Transaction.amount).label("total"),
        )
        .where(and_(
            Transaction.date >= date_from,
            Transaction.date <= date_to,
            Transaction.amount > 0,
            Transaction.category != "Credit Card Payment",
        ))
        .group_by(Transaction.category)
        .order_by(func.sum(Transaction.amount).desc())
    )
    return [CategorySpend(category=row[0], total=float(row[1])) for row in result.all()]


@router.get("/monthly-by-category", response_model=list[MonthlyCategory])
async def monthly_by_category(
    date_from: date = Query(...),
    date_to: date = Query(...),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(
            func.to_char(Transaction.date, 'YYYY-MM').label("month"),
            Transaction.category,
            func.sum(Transaction.amount).label("total"),
        )
        .where(and_(
            Transaction.date >= date_from,
            Transaction.date <= date_to,
            Transaction.amount > 0,
            Transaction.category != "Credit Card Payment",
        ))
        .group_by("month", Transaction.category)
        .order_by("month", Transaction.category)
    )
    return [MonthlyCategory(month=row[0], category=row[1], total=float(row[2])) for row in result.all()]


@router.get("/monthly-by-card", response_model=list[MonthlyCard])
async def monthly_by_card(
    date_from: date = Query(...),
    date_to: date = Query(...),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(
            func.to_char(Transaction.date, 'YYYY-MM').label("month"),
            Transaction.account_source,
            func.sum(Transaction.amount).label("total"),
        )
        .where(and_(
            Transaction.date >= date_from,
            Transaction.date <= date_to,
            Transaction.amount > 0,
            Transaction.category != "Credit Card Payment",
        ))
        .group_by("month", Transaction.account_source)
        .order_by("month", Transaction.account_source)
    )
    return [MonthlyCard(month=row[0], account_source=row[1], total=float(row[2])) for row in result.all()]


@router.get("/cash-flow", response_model=list[CashFlow])
async def cash_flow(
    date_from: date = Query(...),
    date_to: date = Query(...),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(
            func.to_char(Transaction.date, 'YYYY-MM').label("month"),
            func.sum(case(
                (Transaction.amount < 0, func.abs(Transaction.amount)),
                else_=0,
            )).label("income"),
            func.sum(case(
                (Transaction.amount > 0, Transaction.amount),
                else_=0,
            )).label("spending"),
        )
        .where(and_(
            Transaction.date >= date_from,
            Transaction.date <= date_to,
            Transaction.account_source == "Fidelity Checking Account",
        ))
        .group_by("month")
        .order_by("month")
    )
    return [CashFlow(month=row[0], income=float(row[1]), spending=float(row[2])) for row in result.all()]


@router.get("/dashboard-summary")
async def dashboard_summary(db: AsyncSession = Depends(get_db)):
    today = date.today()
    month_start = today.replace(day=1)

    spend_result = await db.execute(
        select(func.sum(Transaction.amount))
        .where(and_(
            Transaction.date >= month_start,
            Transaction.date <= today,
            Transaction.amount > 0,
            Transaction.category != "Credit Card Payment",
        ))
    )
    total_spend = float(spend_result.scalar() or 0)

    income_result = await db.execute(
        select(func.sum(func.abs(Transaction.amount)))
        .where(and_(
            Transaction.date >= month_start,
            Transaction.date <= today,
            Transaction.amount < 0,
        ))
    )
    total_income = float(income_result.scalar() or 0)

    top_cats_result = await db.execute(
        select(
            Transaction.category,
            func.sum(Transaction.amount).label("total"),
        )
        .where(and_(
            Transaction.date >= month_start,
            Transaction.date <= today,
            Transaction.amount > 0,
            Transaction.category != "Credit Card Payment",
        ))
        .group_by(Transaction.category)
        .order_by(func.sum(Transaction.amount).desc())
        .limit(5)
    )
    top_categories = [{"category": row[0], "total": float(row[1])} for row in top_cats_result.all()]

    recent_result = await db.execute(
        select(Transaction)
        .order_by(Transaction.date.desc())
        .limit(10)
    )
    recent = recent_result.scalars().all()

    return {
        "total_spend": total_spend,
        "total_income": total_income,
        "net_cash_flow": total_income - total_spend,
        "top_categories": top_categories,
        "recent_transactions": [
            {
                "id": t.id,
                "date": t.date.isoformat(),
                "description": t.description,
                "amount": float(t.amount),
                "category": t.category,
                "account_source": t.account_source,
            }
            for t in recent
        ],
    }
