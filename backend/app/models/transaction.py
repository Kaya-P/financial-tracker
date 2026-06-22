from sqlalchemy import Column, Integer, String, Date, Numeric, Boolean, DateTime, func
from app.database import Base


class Transaction(Base):
    __tablename__ = "transactions"

    id = Column(Integer, primary_key=True, autoincrement=True)
    date = Column(Date, nullable=False)
    description = Column(String, nullable=False)
    amount = Column(Numeric(12, 2), nullable=False)
    category = Column(String(100), nullable=False, default="Unknown")
    category_override = Column(Boolean, default=False)
    account_source = Column(String(100), nullable=False)
    import_filename = Column(String(500), nullable=False)
    imported_at = Column(DateTime(timezone=True), server_default=func.now())


class Category(Base):
    __tablename__ = "categories"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(100), unique=True, nullable=False)
    is_default = Column(Boolean, default=False)
