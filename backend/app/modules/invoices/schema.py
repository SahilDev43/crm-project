from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, model_validator


# ---------------------------------------------------------
# Invoice Item
# ---------------------------------------------------------

class InvoiceItemCreate(BaseModel):
    description: str = Field(min_length=1)

    quantity: Decimal = Field(
        default=1,
        gt=0,
        max_digits=15,
        decimal_places=3,
    )

    unit_price: Decimal = Field(
        ge=0,
        max_digits=15,
        decimal_places=2,
    )

    discount: Decimal = Field(
        default=0,
        ge=0,
        max_digits=15,
        decimal_places=2,
    )

    gst_rate: Decimal = Field(
        default=0,
        ge=0,
        le=100,
        max_digits=5,
        decimal_places=2,
    )


class InvoiceItemUpdate(BaseModel):
    description: str | None = None

    quantity: Decimal | None = Field(
        default=None,
        gt=0,
        max_digits=15,
        decimal_places=3,
    )

    unit_price: Decimal | None = Field(
        default=None,
        ge=0,
        max_digits=15,
        decimal_places=2,
    )

    discount: Decimal | None = Field(
        default=None,
        ge=0,
        max_digits=15,
        decimal_places=2,
    )

    gst_rate: Decimal | None = Field(
        default=None,
        ge=0,
        le=100,
        max_digits=5,
        decimal_places=2,
    )


class InvoiceItemMutation(InvoiceItemCreate):
    id: int | None = Field(default=None, gt=0)


class InvoiceItemResponse(BaseModel):
    id: int
    invoice_id: int

    description: str
    quantity: Decimal
    unit_price: Decimal
    discount: Decimal

    taxable_amount: Decimal

    gst_rate: Decimal

    cgst_rate: Decimal
    cgst_amount: Decimal

    sgst_rate: Decimal
    sgst_amount: Decimal

    igst_rate: Decimal
    igst_amount: Decimal

    total: Decimal

    model_config = ConfigDict(
        from_attributes=True
    )


# ---------------------------------------------------------
# Invoice
# ---------------------------------------------------------

class InvoiceCreate(BaseModel):
    deal_id: int

    invoice_date: date
    due_date: date | None = None

    customer_name: str = Field(min_length=1, max_length=255)
    customer_company: str | None = Field(default=None, max_length=255)
    customer_email: str | None = Field(default=None, max_length=255)
    customer_phone: str | None = Field(default=None, max_length=255)
    customer_address: str | None = None

    customer_state: str | None = Field(default=None, max_length=100)
    customer_state_code: str | None = Field(default=None, max_length=10)
    customer_gstin: str | None = Field(default=None, max_length=20)

    notes: str | None = None

    items: list[InvoiceItemCreate] = Field(
        min_length=1
    )

    @model_validator(mode="after")
    def due_date_not_before_invoice_date(self):
        if self.due_date and self.due_date < self.invoice_date:
            raise ValueError("Due date cannot be before the invoice date")

        return self


class InvoiceUpdate(BaseModel):
    due_date: date | None = None

    customer_name: str | None = Field(
        default=None,
        min_length=1,
        max_length=255,
    )
    customer_company: str | None = Field(default=None, max_length=255)
    customer_email: str | None = Field(default=None, max_length=255)
    customer_phone: str | None = Field(default=None, max_length=255)
    customer_address: str | None = None

    customer_state: str | None = Field(default=None, max_length=100)
    customer_state_code: str | None = Field(default=None, max_length=10)
    customer_gstin: str | None = Field(default=None, max_length=20)

    notes: str | None = None

    items: list[InvoiceItemMutation] | None = Field(
        default=None,
        min_length=1,
    )


class InvoiceResponse(BaseModel):
    id: int

    company_id: int
    deal_id: int

    invoice_number: str

    invoice_date: date
    due_date: date | None

    company_name: str
    company_address: str | None
    company_state: str | None
    company_state_code: str | None
    company_gstin: str | None

    customer_name: str
    customer_company: str | None
    customer_email: str | None
    customer_phone: str | None
    customer_address: str | None

    customer_state: str | None
    customer_state_code: str | None
    customer_gstin: str | None

    subtotal: Decimal
    discount: Decimal
    taxable_amount: Decimal

    cgst_amount: Decimal
    sgst_amount: Decimal
    igst_amount: Decimal
    total_tax: Decimal

    grand_total: Decimal

    status: int
    notes: str | None

    created_at: datetime
    updated_at: datetime

    items: list[InvoiceItemResponse] = []

    model_config = ConfigDict(
        from_attributes=True
    )


class InvoiceListResponse(BaseModel):
    items: list[InvoiceResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


# ---------------------------------------------------------
# Payment
# ---------------------------------------------------------

class InvoicePaymentCreate(BaseModel):
    payment_date: date

    amount: Decimal = Field(
        gt=0,
        max_digits=15,
        decimal_places=2,
    )

    payment_method: str = Field(min_length=1, max_length=50)

    transaction_reference: str | None = Field(default=None, max_length=255)
    remarks: str | None = None


class InvoicePaymentResponse(BaseModel):
    id: int
    invoice_id: int

    payment_date: date
    amount: Decimal

    payment_method: str
    transaction_reference: str | None
    remarks: str | None

    model_config = ConfigDict(
        from_attributes=True
    )

class InvoicePaymentSummary(BaseModel):
    invoice_id: int
    grand_total: Decimal
    total_paid: Decimal
    remaining_amount: Decimal
