from datetime import datetime, timezone
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query

from lib.authz import current_member, require_admin
from lib.db_sql import db
from lib import schedule as sch
from models.booking import Appointment, Me

router = APIRouter()


def _norm(doc: dict) -> dict:
    for key in ("created_at", "cancelled_at"):
        if isinstance(doc.get(key), datetime) and doc[key].tzinfo is None:
            doc[key] = doc[key].replace(tzinfo=timezone.utc)
    return doc


@router.get("/me", response_model=Me)
async def me(member: dict = Depends(current_member)):
    return Me(user_id=member["user_id"], role=member["role"])


@router.get("/admin/appointments", response_model=list[Appointment])
async def list_appointments(
    when: Literal["upcoming", "past", "all"] = Query("upcoming"),
    barber_id: str | None = Query(None),
    status: Literal["confirmed", "cancelled"] | None = Query(None),
    _: dict = Depends(require_admin),
):
    q: dict = {}
    today = sch.now_lisbon().date().isoformat()
    if when == "upcoming":
        q["date"] = {"$gte": today}
    elif when == "past":
        q["date"] = {"$lt": today}
    if barber_id:
        q["barber_id"] = barber_id
    if status:
        q["status"] = status
    order = -1 if when == "past" else 1
    docs = (
        await db.appointments.find(q, {"_id": 0})
        .sort([("date", order), ("time", order)])
        .to_list(2000)
    )
    return [Appointment(**_norm(d)) for d in docs]


@router.post("/admin/appointments/{appointment_id}/cancel", response_model=Appointment)
async def cancel_appointment(appointment_id: str, _: dict = Depends(require_admin)):
    doc = await db.appointments.find_one_and_update(
        {"id": appointment_id, "status": "confirmed"},
        {"$set": {"status": "cancelled", "cancelled_at": datetime.now(timezone.utc)}},
        projection={"_id": 0},
        return_document=True,
    )
    if doc is None:
        exists = await db.appointments.find_one(
            {"id": appointment_id}, {"_id": 0, "id": 1}
        )
        raise HTTPException(
            status_code=409 if exists else 404,
            detail="Marcação já cancelada" if exists else "Marcação não encontrada",
        )
    await db.slot_locks.delete_many(
        {"appointment_id": appointment_id}
    )  # frees the slot
    return Appointment(**_norm(doc))
