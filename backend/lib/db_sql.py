"""PostgreSQL database layer for Supabase — replaces lib/db.py."""

import logging
import os
from contextlib import asynccontextmanager
from pathlib import Path

from dotenv import load_dotenv
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)

from lib.models_sql import Base

# Load .env for local dev; in production (Render) vars come from dashboard
load_dotenv(Path(__file__).parent.parent / ".env", override=False)

logger = logging.getLogger(__name__)

_engine: AsyncEngine | None = None
_session_factory: async_sessionmaker[AsyncSession] | None = None


def _get_database_url() -> str:
    """Build async PostgreSQL URL from environment."""
    url = os.environ["DATABASE_URL"]
    if url.startswith("postgresql://"):
        url = url.replace("postgresql://", "postgresql+asyncpg://", 1)
    elif url.startswith("postgres://"):
        url = url.replace("postgres://", "postgresql+asyncpg://", 1)
    return url


def get_engine() -> AsyncEngine:
    global _engine
    if _engine is None:
        _engine = create_async_engine(
            _get_database_url(),
            echo=False,
            pool_pre_ping=True,
            pool_size=5,
            max_overflow=10,
        )
    return _engine


def get_session_factory() -> async_sessionmaker[AsyncSession]:
    global _session_factory
    if _session_factory is None:
        _session_factory = async_sessionmaker(
            get_engine(), class_=AsyncSession, expire_on_commit=False
        )
    return _session_factory


@asynccontextmanager
async def get_session() -> AsyncSession:
    factory = get_session_factory()
    async with factory() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise


async def init_db() -> None:
    engine = get_engine()
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    logger.info("Database tables verified/created")


async def close_db() -> None:
    global _engine, _session_factory
    if _engine:
        await _engine.dispose()
        _engine = None
        _session_factory = None


class _MongoLikeCollection:
    def __init__(self, model_class, session_factory):
        self._model = model_class
        self._factory = session_factory

    async def find_one(self, filter_dict: dict, projection: dict | None = None):
        async with self._factory() as session:
            from sqlalchemy import select
            stmt = select(self._model)
            for key, value in filter_dict.items():
                if isinstance(value, dict):
                    for op, op_value in value.items():
                        if op == "$gte":
                            stmt = stmt.where(getattr(self._model, key) >= op_value)
                        elif op == "$lt":
                            stmt = stmt.where(getattr(self._model, key) < op_value)
                        elif op == "$eq":
                            stmt = stmt.where(getattr(self._model, key) == op_value)
                else:
                    stmt = stmt.where(getattr(self._model, key) == value)
            result = await session.execute(stmt)
            obj = result.scalars().first()
            if obj is None:
                return None
            return self._to_dict(obj, projection)

    async def find(self, filter_dict: dict, projection: dict | None = None):
        return _MongoLikeCursor(self._model, self._factory, filter_dict, projection)

    async def insert_one(self, doc: dict):
        async with self._factory() as session:
            obj = self._model(**doc)
            session.add(obj)
            await session.commit()
            await session.refresh(obj)
            return type("_Result", (), {"inserted_id": obj.id})()

    async def insert_many(self, docs: list[dict], ordered: bool = True):
        async with self._factory() as session:
            objects = [self._model(**doc) for doc in docs]
            session.add_all(objects)
            await session.commit()
            return type("_Result", (), {"inserted_ids": [obj.id for obj in objects]})()

    async def delete_many(self, filter_dict: dict):
        async with self._factory() as session:
            from sqlalchemy import delete
            stmt = delete(self._model)
            for key, value in filter_dict.items():
                stmt = stmt.where(getattr(self._model, key) == value)
            result = await session.execute(stmt)
            await session.commit()
            return type("_Result", (), {"deleted_count": result.rowcount})()

    async def find_one_and_update(
        self, filter_dict: dict, update_dict: dict, projection: dict | None = None, return_document: bool = False
    ):
        async with self._factory() as session:
            from sqlalchemy import select
            stmt = select(self._model)
            for key, value in filter_dict.items():
                stmt = stmt.where(getattr(self._model, key) == value)
            result = await session.execute(stmt)
            obj = result.scalars().first()
            if obj is None:
                return None
            set_data = update_dict.get("$set", {})
            for key, value in set_data.items():
                setattr(obj, key, value)
            await session.commit()
            await session.refresh(obj)
            return self._to_dict(obj, projection)

    def _to_dict(self, obj, projection: dict | None):
        data = {c.name: getattr(obj, c.name) for c in obj.__table__.columns}
        if projection and "_id" in projection and projection["_id"] == 0:
            data.pop("id", None)
        return data


class _MongoLikeCursor:
    def __init__(self, model_class, session_factory, filter_dict: dict, projection: dict | None):
        self._model = model_class
        self._factory = session_factory
        self._filter = filter_dict
        self._projection = projection
        self._sort = None
        self._limit = None

    def sort(self, sort_spec):
        self._sort = sort_spec
        return self

    def limit(self, n: int):
        self._limit = n
        return self

    async def to_list(self, length: int | None = None):
        async with self._factory() as session:
            from sqlalchemy import select
            stmt = select(self._model)
            for key, value in self._filter.items():
                if isinstance(value, dict):
                    for op, op_value in value.items():
                        if op == "$gte":
                            stmt = stmt.where(getattr(self._model, key) >= op_value)
                        elif op == "$lt":
                            stmt = stmt.where(getattr(self._model, key) < op_value)
                        elif op == "$eq":
                            stmt = stmt.where(getattr(self._model, key) == op_value)
                else:
                    stmt = stmt.where(getattr(self._model, key) == value)

            if self._sort:
                for field, direction in self._sort:
                    col = getattr(self._model, field)
                    if direction == -1:
                        stmt = stmt.order_by(col.desc())
                    else:
                        stmt = stmt.order_by(col.asc())

            if self._limit:
                stmt = stmt.limit(self._limit)
            elif length:
                stmt = stmt.limit(length)

            result = await session.execute(stmt)
            objects = result.scalars().all()

            return [
                {c.name: getattr(obj, c.name) for c in obj.__table__.columns}
                for obj in objects
            ]


class _LazyDB:
    def __init__(self):
        self._collections = {}

    def __getattr__(self, name: str):
        if name not in self._collections:
            from lib.models_sql import Appointment, SlotLock, User

            model_map = {
                "appointments": Appointment,
                "slot_locks": SlotLock,
                "users": User,
            }
            if name not in model_map:
                raise AttributeError(f"Collection '{name}' not found")
            self._collections[name] = _MongoLikeCollection(model_map[name], get_session_factory)
        return self._collections[name]

    def __getitem__(self, name: str):
        return getattr(self, name)


class _LazyClient:
    def close(self):
        import asyncio
        asyncio.create_task(close_db())


_db_instance: _LazyDB | None = None
_client_instance: _LazyClient | None = None


def get_db() -> _LazyDB:
    global _db_instance
    if _db_instance is None:
        _db_instance = _LazyDB()
    return _db_instance


def get_client() -> _LazyClient:
    global _client_instance
    if _client_instance is None:
        _client_instance = _LazyClient()
    return _client_instance


client = get_client()
db = get_db()