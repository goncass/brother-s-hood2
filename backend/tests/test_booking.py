"""Booking engine tests: pure schedule rules + live API (conflicts, validation, concurrency)."""

import asyncio
from datetime import date, datetime, time, timedelta

import httpx
import pytest

from lib import schedule as sch

BASE = "http://localhost:8001/api"


# ---------- pure rules ----------
def test_weekday_slots_respect_lunch_and_closing():
    monday = date(2030, 1, 7)
    starts = [sch.fmt(t) for t in sch.candidate_starts(monday, 60)]
    assert starts[0] == "09:00" and "12:00" in starts
    assert "12:30" not in starts  # would run into lunch
    assert not any("13:00" <= s < "15:00" for s in starts)
    assert starts[-1] == "19:00" and "19:30" not in starts  # would pass closing


def test_30_min_service_fills_to_close():
    monday = date(2030, 1, 7)
    starts = [sch.fmt(t) for t in sch.candidate_starts(monday, 30)]
    assert "12:30" in starts and "19:30" in starts and "13:00" not in starts


def test_saturday_and_sunday():
    assert [sch.fmt(t) for t in sch.candidate_starts(date(2030, 1, 5), 60)][
        -1
    ] == "15:00"
    assert sch.candidate_starts(date(2030, 1, 6), 30) == []


def test_blocks():
    assert sch.blocks_for(time(9, 0), 60) == ["09:00", "09:30"]
    assert sch.blocks_for(time(9, 0), 30) == ["09:00"]


# ---------- live API ----------
def _next_open_day(min_days=3) -> str:
    d = sch.now_lisbon().date() + timedelta(days=min_days)
    while d.weekday() >= 5:  # Mon–Fri only, keeps times simple
        d += timedelta(days=1)
    return d.isoformat()


def _body(**kw):
    b = {
        "service_id": "cabelo",
        "barber_id": "pedro",
        "date": _next_open_day(),
        "time": "10:00",
        "name": "TEST_Cliente",
        "phone": "+351 912 345 678",
        "email": "test@example.com",
    }
    b.update(kw)
    return b


@pytest.fixture
def day():
    # unique-ish weekday per test run to avoid collisions with other tests
    import random

    d = sch.now_lisbon().date() + timedelta(days=random.randint(5, 55))
    while d.weekday() >= 5:
        d += timedelta(days=1)
    return d.isoformat()


def test_overlap_rejected_and_other_barber_independent(day):
    with httpx.Client(base_url=BASE) as c:
        r = c.post("/appointments", json=_body(date=day, time="16:00"))
        if r.status_code == 409:
            pytest.skip("slot already used by an earlier run")
        assert r.status_code == 201, r.text
        # 30-min barba at 16:30 overlaps the 60-min cabelo 16:00–17:00
        assert (
            c.post(
                "/appointments", json=_body(date=day, time="16:30", service_id="barba")
            ).status_code
            == 409
        )
        # Ruben is independent
        r2 = c.post(
            "/appointments",
            json=_body(date=day, time="16:30", service_id="barba", barber_id="ruben"),
        )
        assert r2.status_code == 201
        av = c.get(
            "/availability",
            params={"service_id": "barba", "barber_id": "pedro", "date": day},
        ).json()
        taken = {s["time"]: s["available"] for s in av["slots"]}
        assert (
            taken["16:00"] is False
            and taken["16:30"] is False
            and taken["17:00"] is True
        )


def test_validation_errors(day):
    with httpx.Client(base_url=BASE) as c:
        assert (
            c.post(
                "/appointments", json=_body(date=day, time="13:30", service_id="barba")
            ).status_code
            == 422
        )  # lunch
        assert (
            c.post("/appointments", json=_body(date=day, time="19:30")).status_code
            == 422
        )  # past closing
        assert (
            c.post("/appointments", json=_body(date=day, time="10:15")).status_code
            == 422
        )  # not on 30-min grid
        past = (sch.now_lisbon().date() - timedelta(days=1)).isoformat()
        assert c.post("/appointments", json=_body(date=past)).status_code == 422
        assert (
            c.post("/appointments", json=_body(date=day, email="bad")).status_code
            == 422
        )
        assert (
            c.post("/appointments", json=_body(date=day, phone="12")).status_code == 422
        )
        assert (
            c.post("/appointments", json=_body(date=day, barber_id="joao")).status_code
            == 422
        )


async def test_concurrent_requests_only_one_wins(day):
    async with httpx.AsyncClient(base_url=BASE) as c:
        rs = await asyncio.gather(
            *[
                c.post(
                    "/appointments",
                    json=_body(date=day, time="18:00", barber_id="ruben"),
                )
                for _ in range(8)
            ]
        )
    codes = sorted(r.status_code for r in rs)
    assert codes.count(201) <= 1 and all(code in (201, 409) for code in codes)


def test_any_barber_falls_through_to_free_one(day):
    with httpx.Client(base_url=BASE) as c:
        a = c.post("/appointments", json=_body(date=day, time="11:00", barber_id="any"))
        b = c.post("/appointments", json=_body(date=day, time="11:00", barber_id="any"))
        if a.status_code == 409:
            pytest.skip("slot already used by an earlier run")
        assert a.status_code == 201 and b.status_code == 201
        assert {a.json()["barber_id"], b.json()["barber_id"]} == {"pedro", "ruben"}
        assert (
            c.post(
                "/appointments", json=_body(date=day, time="11:00", barber_id="any")
            ).status_code
            == 409
        )
        av = c.get(
            "/availability",
            params={"service_id": "cabelo", "barber_id": "any", "date": day},
        ).json()
        assert {s["time"]: s["available"] for s in av["slots"]}["11:00"] is False


def test_admin_requires_auth():
    with httpx.Client(base_url=BASE) as c:
        assert c.get("/admin/appointments").status_code == 401
