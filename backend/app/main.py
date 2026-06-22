from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.database import engine, Base
from app.models.transaction import Transaction, Category
from app.categorizer import DEFAULT_CATEGORIES
from app.routers import transactions, categories, imports, analytics
from sqlalchemy import select

app = FastAPI(title="Financial Tracker API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(transactions.router)
app.include_router(categories.router)
app.include_router(imports.router)
app.include_router(analytics.router)


@app.on_event("startup")
async def startup():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    from app.database import async_session
    async with async_session() as session:
        for name in DEFAULT_CATEGORIES:
            result = await session.execute(select(Category).where(Category.name == name))
            if not result.scalar_one_or_none():
                session.add(Category(name=name, is_default=True))
        await session.commit()


@app.get("/api/health")
async def health():
    return {"status": "ok"}
