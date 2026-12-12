"""Shared Mongo handle — import `client`/`db` from here (server.py, routers, seed.py)."""

import logging
import os
from pathlib import Path

from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase
from pymongo import ASCENDING, DESCENDING, IndexModel

# Load .env for local dev; in production (Render) vars come from dashboard
load_dotenv(Path(__file__).parent.parent / ".env", override=False)

logger = logging.getLogger(__name__)

# Lazy initialization — actual connection happens on first access
_client: AsyncIOMotorClient | None = None
_db: AsyncIOMotorDatabase | None = None


def _get_client() -> AsyncIOMotorClient:
    global _client
    if _client is None:
        mongo_url = os.environ["MONGO_URL"]
        _client = AsyncIOMotorClient(mongo_url)
    return _client


def _get_db() -> AsyncIOMotorDatabase:
    global _db
    if _db is None:
        _db = _get_client()[os.environ["DB_NAME"]]
    return _db


# Backwards-compatible accessors
def get_client() -> AsyncIOMotorClient:
    return _get_client()


def get_db() -> AsyncIOMotorDatabase:
    return _get_db()


# Lazy proxy objects that behave like the real client/db
class _LazyClient:
    def __getattr__(self, name):
        return getattr(_get_client(), name)

    def close(self):
        if _client is not None:
            _client.close()


class _LazyDB:
    def __getattr__(self, name):
        return getattr(_get_db(), name)

    def __getitem__(self, name):
        return _get_db()[name]


# For existing imports: `from lib.db import client, db`
client = _LazyClient()  # type: ignore[assignment]
db = _LazyDB()  # type: ignore[assignment]


# One entry per collection: every field a route filters, sorts, or dedupes on. Applied by ensure_indexes() at startup.
INDEXES: dict[str, list[IndexModel]] = {
    "appointments": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("date", ASCENDING), ("time", ASCENDING)], name="date_time"),
    ],
    # One doc per occupied 30-min block; the unique key makes double-booking impossible.
    "slot_locks": [
        IndexModel(
            [("barber_id", ASCENDING), ("date", ASCENDING), ("time", ASCENDING)],
            name="barber_date_time",
            unique=True,
        ),
        IndexModel([("appointment_id", ASCENDING)], name="appointment_id"),
    ],
    "users": [IndexModel([("user_id", ASCENDING)], name="user_id", unique=True)],
}


async def ensure_indexes() -> None:
    database = _get_db()
    for collection, models in INDEXES.items():
        for model in models:  # one at a time so a bad spec skips only itself
            try:
                await database[collection].create_indexes([model])
            except Exception as exc:  # never block boot on an index; the log line names what to fix
                logger.error(
                    "ensure_indexes(%s.%s): %s", collection, model.document["name"], exc
                )