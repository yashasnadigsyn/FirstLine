from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from uuid import UUID

from app.database import get_db
from app.models import Customer
from app.schemas import CustomerCreate, CustomerResponse, CustomerLogin

router = APIRouter(prefix="/api/customers", tags=["customers"])


@router.post("", response_model=CustomerResponse)
async def create_customer(customer: CustomerCreate, db: AsyncSession = Depends(get_db)):
    if customer.email:
        existing = await db.execute(
            select(Customer).where(Customer.email == customer.email)
        )
        if existing.scalar_one_or_none():
            raise HTTPException(
                status_code=409,
                detail="A customer with this email already exists. Please login instead.",
            )
    if customer.phone:
        existing = await db.execute(
            select(Customer).where(Customer.phone == customer.phone)
        )
        if existing.scalar_one_or_none():
            raise HTTPException(
                status_code=409,
                detail="A customer with this phone number already exists. Please login instead.",
            )
    db_customer = Customer(
        name=customer.name,
        email=customer.email,
        phone=customer.phone,
    )
    db.add(db_customer)
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(
            status_code=409,
            detail="A customer with this email or phone already exists. Please login instead.",
        )
    await db.refresh(db_customer)
    return db_customer


@router.post("/login", response_model=CustomerResponse)
async def login_customer(customer: CustomerLogin, db: AsyncSession = Depends(get_db)):
    if customer.email:
        result = await db.execute(
            select(Customer).where(Customer.email == customer.email)
        )
        found = result.scalar_one_or_none()
        if found:
            return found
    if customer.phone:
        result = await db.execute(
            select(Customer).where(Customer.phone == customer.phone)
        )
        found = result.scalar_one_or_none()
        if found:
            return found
    raise HTTPException(
        status_code=404,
        detail="No account found with this email or phone. Please register first.",
    )


@router.get("/{customer_id}", response_model=CustomerResponse)
async def get_customer(customer_id: UUID, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Customer).where(Customer.id == customer_id))
    customer = result.scalar_one_or_none()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")
    return customer


@router.get("", response_model=list[CustomerResponse])
async def list_customers(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Customer))
    customers = result.scalars().all()
    return customers
