import re
import uuid
from datetime import datetime, timezone
from typing import Literal

from pydantic import BaseModel, EmailStr, Field, field_validator


class Service(BaseModel):
    id: str
    name: str
    duration: int


class Barber(BaseModel):
    id: str
    name: str


class ShopConfig(BaseModel):
    services: list[Service]
    barbers: list[Barber]
    today: str
    max_date: str
    open_now: bool
    timezone: str


class Slot(BaseModel):
    time: str
    available: bool


class Availability(BaseModel):
    date: str
    barber_id: str
    service_id: str
    closed: bool
    slots: list[Slot]


class AppointmentCreate(BaseModel):
    service_id: str
    barber_id: str
    date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    time: str = Field(pattern=r"^\d{2}:\d{2}$")
    name: str = Field(min_length=2, max_length=80)
    phone: str = Field(min_length=9, max_length=20)
    email: EmailStr

    @field_validator("name")
    @classmethod
    def _name(cls, v: str) -> str:
        v = " ".join(v.split())
        if len(v) < 2:
            raise ValueError("Nome inválido")
        return v

    @field_validator("phone")
    @classmethod
    def _phone(cls, v: str) -> str:
        v = v.strip()
        if not re.fullmatch(r"\+?[0-9 ]{9,20}", v) or not (
            9 <= len(re.sub(r"\D", "", v)) <= 15
        ):
            raise ValueError("Telefone inválido")
        return v


def _code() -> str:
    return "BH-" + uuid.uuid4().hex[:6].upper()


class Appointment(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    code: str = Field(default_factory=_code)
    service_id: str
    service_name: str
    duration: int
    barber_id: str
    barber_name: str
    date: str
    time: str
    end_time: str
    name: str
    phone: str
    email: str
    status: Literal["confirmed", "cancelled"] = "confirmed"
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    cancelled_at: datetime | None = None


class Me(BaseModel):
    user_id: str
    role: str
