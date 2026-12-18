
from datetime import date, datetime
from decimal import Decimal
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field


class InvoiceItemCreate(BaseModel):
    description: str = Field(min_length=1, max_length=500)
    quantity: Decimal = Field(gt=0)
    unit_price: Decimal = Field(ge=0)
    amount: Decimal = Field(ge=0)


class InvoiceItemResponse(InvoiceItemCreate):
    id: int

    model_config = ConfigDict(from_attributes=True)


class VerificationLogResponse(BaseModel):
    id: int
    check_type: str
    status: str
    message: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class InvoiceCreate(BaseModel):
    vendor_name: Optional[str] = None
    invoice_number: Optional[str] = None

    invoice_date: Optional[date] = None
    due_date: Optional[date] = None

    subtotal: Optional[Decimal] = Field(default=None, ge=0)
    tax_amount: Optional[Decimal] = Field(default=None, ge=0)
    total_amount: Optional[Decimal] = Field(default=None, ge=0)

    currency: str = "INR"

    items: list[InvoiceItemCreate] = Field(default_factory=list)


class InvoiceResponse(BaseModel):
    id: int

    vendor_name: Optional[str]
    invoice_number: Optional[str]

    invoice_date: Optional[date]
    due_date: Optional[date]

    subtotal: Optional[Decimal]
    tax_amount: Optional[Decimal]
    total_amount: Optional[Decimal]

    currency: str
    extraction_status: str
    verification_status: str

    original_filename: Optional[str]
    created_at: datetime
    
    extracted_text: Optional[str] = None
    
    items: list[InvoiceItemResponse] = Field(default_factory=list)
    verification_logs: list[VerificationLogResponse] = Field(
        default_factory=list
    )

    model_config = ConfigDict(from_attributes=True)


class InvoiceApprovalRequest(BaseModel):
    reviewer_name: str = Field(min_length=2, max_length=120)
    note: Optional[str] = Field(default=None, max_length=1000)
    acknowledge_risks: bool = False


class InvoiceUpdate(BaseModel):
    vendor_name: Optional[str] = None
    invoice_number: Optional[str] = None
    invoice_date: Optional[date] = None
    due_date: Optional[date] = None
    subtotal: Optional[Decimal] = Field(default=None, ge=0)
    tax_amount: Optional[Decimal] = Field(default=None, ge=0)
    total_amount: Optional[Decimal] = Field(default=None, ge=0)
    currency: str = "INR"
