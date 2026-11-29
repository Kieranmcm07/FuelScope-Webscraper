from datetime import datetime, timezone
from typing import Literal

from pydantic import BaseModel, Field, field_validator

Fuel = Literal["E10", "E5", "B7_STANDARD"]


def utcnow():
    return datetime.now(timezone.utc).isoformat()


class Price(BaseModel):
    fuel: Fuel
    price: float = Field(gt=0, lt=1000, allow_inf_nan=False)
    updated_at: str
    effective_at: str | None = None
    retrieved_at: str | None = None

    @field_validator('updated_at', 'effective_at', 'retrieved_at', mode='before')
    @classmethod
    def timestamp(cls, value):
        if value is None:
            return value
        if isinstance(value, datetime):
            value = value.isoformat()
        parsed = datetime.fromisoformat(value.replace('Z', '+00:00'))
        if parsed.tzinfo is None:
            raise ValueError('Price timestamps must include a timezone')
        return value  # Preserve the original timestamp text, including its offset/precision.


class Station(BaseModel):
    id: str = Field(min_length=1)
    name: str = Field(min_length=1)
    brand: str
    address: str
    postcode: str
    city: str
    latitude: float = Field(ge=49, le=61, allow_inf_nan=False)
    longitude: float = Field(ge=-9, le=3, allow_inf_nan=False)
    closed: bool = False
    temporary_closure: bool = False
    permanent_closure: bool = False
    permanent_closure_date: str | None = None
    metadata_retrieved_at: str | None = None
    amenities: list[str] = []
    opening_times: dict = {}
    prices: list[Price] = []
