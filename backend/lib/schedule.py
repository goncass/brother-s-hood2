"""Business rules for the shop: services, barbers, opening hours and slot generation.
All times are Europe/Lisbon wall-clock times."""

from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo

TZ = ZoneInfo("Europe/Lisbon")
SLOT_MINUTES = 30
MAX_DAYS_AHEAD = 60

SERVICES = [
    {"id": "cabelo", "name": "Cabelo", "duration": 60},
    {"id": "barba", "name": "Barba", "duration": 30},
    {"id": "barba-cabelo", "name": "Barba + Cabelo", "duration": 60},
]
BARBERS = [
    {"id": "pedro", "name": "Pedro"},
    {"id": "ruben", "name": "Ruben"},
]
SERVICES_BY_ID = {s["id"]: s for s in SERVICES}
BARBERS_BY_ID = {b["id"]: b for b in BARBERS}

# weekday() -> list of (open, close) windows. Monday=0 … Sunday=6.
_WEEKDAY = [(time(9, 0), time(13, 0)), (time(15, 0), time(20, 0))]
OPENING_HOURS: dict[int, list[tuple[time, time]]] = {
    0: _WEEKDAY,
    1: _WEEKDAY,
    2: _WEEKDAY,
    3: _WEEKDAY,
    4: _WEEKDAY,
    5: [(time(9, 0), time(16, 0))],
    6: [],
}


def now_lisbon() -> datetime:
    return datetime.now(TZ)


def parse_date(value: str) -> date:
    return date.fromisoformat(value)


def fmt(t: time) -> str:
    return t.strftime("%H:%M")


def candidate_starts(day: date, duration: int) -> list[time]:
    """Every 30-min start whose full service fits inside a single opening window."""
    starts: list[time] = []
    for open_t, close_t in OPENING_HOURS[day.weekday()]:
        cur = datetime.combine(day, open_t)
        end = datetime.combine(day, close_t)
        while cur + timedelta(minutes=duration) <= end:
            starts.append(cur.time())
            cur += timedelta(minutes=SLOT_MINUTES)
    return starts


def blocks_for(start: time, duration: int) -> list[str]:
    """The 30-min blocks ("HH:MM") an appointment occupies."""
    base = datetime.combine(date(2000, 1, 1), start)
    return [
        fmt((base + timedelta(minutes=i * SLOT_MINUTES)).time())
        for i in range(duration // SLOT_MINUTES)
    ]


def is_bookable_day(day: date, now: datetime | None = None) -> bool:
    now = now or now_lisbon()
    today = now.date()
    return today <= day <= today + timedelta(days=MAX_DAYS_AHEAD) and bool(
        OPENING_HOURS[day.weekday()]
    )


def is_future(day: date, start: time, now: datetime | None = None) -> bool:
    now = now or now_lisbon()
    return datetime.combine(day, start, tzinfo=TZ) > now


def is_open_now(now: datetime | None = None) -> bool:
    now = now or now_lisbon()
    t = now.time()
    return any(o <= t < c for o, c in OPENING_HOURS[now.weekday()])
