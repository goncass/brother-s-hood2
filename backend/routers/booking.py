from datetime import datetime, time, timedelta

from fastapi import APIRouter, HTTPException, Query
from pymongo.errors import BulkWriteError, DuplicateKeyError

from lib.db import db
from lib import schedule as sch
from models.booking import (
    Appointment,
    AppointmentCreate,
    Availability,
    ShopConfig,
    Slot,
)

router = APIRouter()

ANY = "any"  # "Sem preferência": the first barber free for the whole service gets the booking


@router.get("/config", response_model=ShopConfig)
async def get_config():
    now = sch.now_lisbon()
    return ShopConfig(
        services=sch.SERVICES,
        barbers=sch.BARBERS,
        today=now.date().isoformat(),
        max_date=(now.date() + timedelta(days=sch.MAX_DAYS_AHEAD)).isoformat(),
        open_now=sch.is_open_now(now),
        timezone="Europe/Lisbon",
    )


def _validate_refs(service_id: str, barber_id: str) -> tuple[dict, list[dict]]:
    """Returns the service and the barbers to consider (one, or all for 'any')."""
    service = sch.SERVICES_BY_ID.get(service_id)
    if not service:
        raise HTTPException(status_code=422, detail="Serviço inválido")
    if barber_id == ANY:
        return service, list(sch.BARBERS)
    barber = sch.BARBERS_BY_ID.get(barber_id)
    if not barber:
        raise HTTPException(status_code=422, detail="Barbeiro inválido")
    return service, [barber]


def _parse_day(value: str):
    try:
        return sch.parse_date(value)
    except ValueError:
        raise HTTPException(status_code=422, detail="Data inválida")


async def _taken_blocks(barber_id: str, day: str) -> set[str]:
    locks = await db.slot_locks.find(
        {"barber_id": barber_id, "date": day}, {"_id": 0, "time": 1}
    ).to_list(200)
    return {lock["time"] for lock in locks}


@router.get("/availability", response_model=Availability)
async def get_availability(
    service_id: str = Query(...), barber_id: str = Query(...), date: str = Query(...)
):
    service, barbers = _validate_refs(service_id, barber_id)
    day = _parse_day(date)
    now = sch.now_lisbon()
    if not sch.is_bookable_day(day, now):
        return Availability(
            date=date, barber_id=barber_id, service_id=service_id, closed=True, slots=[]
        )
    taken = {b["id"]: await _taken_blocks(b["id"], date) for b in barbers}
    slots = []
    for start in sch.candidate_starts(day, service["duration"]):
        blocks = set(sch.blocks_for(start, service["duration"]))
        free = sch.is_future(day, start, now) and any(
            not (blocks & taken[b["id"]]) for b in barbers
        )
        slots.append(Slot(time=sch.fmt(start), available=free))
    return Availability(
        date=date, barber_id=barber_id, service_id=service_id, closed=False, slots=slots
    )


async def _reserve(appt_id: str, barber_id: str, day: str, blocks: list[str]) -> bool:
    """Atomic reservation: a unique index on (barber_id, date, time) makes concurrent overlapping
    bookings fail at the database level. Partial inserts are rolled back on conflict."""
    locks = [
        {"barber_id": barber_id, "date": day, "time": b, "appointment_id": appt_id}
        for b in blocks
    ]
    try:
        await db.slot_locks.insert_many(locks, ordered=True)
        return True
    except (BulkWriteError, DuplicateKeyError):
        await db.slot_locks.delete_many(
            {"appointment_id": appt_id, "barber_id": barber_id}
        )
        return False


@router.post("/appointments", response_model=Appointment, status_code=201)
async def create_appointment(body: AppointmentCreate):
    service, barbers = _validate_refs(body.service_id, body.barber_id)
    day = _parse_day(body.date)
    try:
        start = time.fromisoformat(body.time)
    except ValueError:
        raise HTTPException(status_code=422, detail="Hora inválida")
    now = sch.now_lisbon()
    if not sch.is_bookable_day(day, now):
        raise HTTPException(
            status_code=422, detail="A barbearia não aceita marcações nesta data"
        )
    if start not in sch.candidate_starts(day, service["duration"]):
        raise HTTPException(
            status_code=422, detail="Horário fora do período de funcionamento"
        )
    if not sch.is_future(day, start, now):
        raise HTTPException(
            status_code=422, detail="Não é possível marcar para um horário passado"
        )

    blocks = sch.blocks_for(start, service["duration"])
    end_time = sch.fmt(
        (datetime.combine(day, start) + timedelta(minutes=service["duration"])).time()
    )
    if len(barbers) > 1:
        # spread "sem preferência" bookings: the barber with fewer bookings that day goes first
        counts = {
            b["id"]: len(await _taken_blocks(b["id"], body.date)) for b in barbers
        }
        barbers = sorted(barbers, key=lambda b: counts[b["id"]])

    draft = Appointment(
        service_id=service["id"],
        service_name=service["name"],
        duration=service["duration"],
        barber_id=barbers[0]["id"],
        barber_name=barbers[0]["name"],
        date=body.date,
        time=body.time,
        end_time=end_time,
        name=body.name,
        phone=body.phone,
        email=str(body.email),
    )
    for barber in barbers:
        if await _reserve(draft.id, barber["id"], body.date, blocks):
            appt = draft.model_copy(
                update={"barber_id": barber["id"], "barber_name": barber["name"]}
            )
            try:
                await db.appointments.insert_one(appt.model_dump())
            except Exception:
                await db.slot_locks.delete_many({"appointment_id": appt.id})
                raise
            return appt
    raise HTTPException(
        status_code=409,
        detail="Este horário acabou de ficar indisponível. Escolha outro.",
    )
