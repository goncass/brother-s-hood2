"""Initial migration: create appointments, slot_locks, users tables.

Revision ID: 0001
Revises:
Create Date: 2026-12-13
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import ENUM, JSONB

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    appointment_status = ENUM(
        "confirmed", "cancelled", name="appointment_status", create_type=True
    )
    appointment_status.create(op.get_bind(), checkfirst=True)

    op.create_table(
        "appointments",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("code", sa.String(16), nullable=False, unique=True),
        sa.Column("service_id", sa.String(32), nullable=False),
        sa.Column("service_name", sa.String(64), nullable=False),
        sa.Column("duration", sa.Integer, nullable=False),
        sa.Column("barber_id", sa.String(32), nullable=False),
        sa.Column("barber_name", sa.String(64), nullable=False),
        sa.Column("date", sa.String(10), nullable=False),
        sa.Column("time", sa.String(5), nullable=False),
        sa.Column("end_time", sa.String(5), nullable=False),
        sa.Column("name", sa.String(80), nullable=False),
        sa.Column("phone", sa.String(20), nullable=False),
        sa.Column("email", sa.String(255), nullable=False),
        sa.Column("status", appointment_status, nullable=False, server_default="confirmed"),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column("cancelled_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_appointments_date_time", "appointments", ["date", "time"])
    op.create_index("ix_appointments_barber_date", "appointments", ["barber_id", "date"])

    op.create_table(
        "slot_locks",
        sa.Column("id", sa.Integer, primary_key=True, autoincrement=True),
        sa.Column("barber_id", sa.String(32), nullable=False),
        sa.Column("date", sa.String(10), nullable=False),
        sa.Column("time", sa.String(5), nullable=False),
        sa.Column("appointment_id", sa.String(36), nullable=False),
    )
    op.create_unique_constraint(
        "uq_barber_date_time", "slot_locks", ["barber_id", "date", "time"]
    )
    op.create_index("ix_slot_locks_appointment_id", "slot_locks", ["appointment_id"])

    op.create_table(
        "users",
        sa.Column("user_id", sa.String(64), primary_key=True),
        sa.Column("emails", JSONB, nullable=False, server_default="[]"),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            onupdate=sa.func.now(),
            nullable=False,
        ),
    )


def downgrade() -> None:
    op.drop_table("users")
    op.drop_index("ix_slot_locks_appointment_id", table_name="slot_locks")
    op.drop_constraint("uq_barber_date_time", "slot_locks", type_="unique")
    op.drop_table("slot_locks")
    op.drop_index("ix_appointments_barber_date", table_name="appointments")
    op.drop_index("ix_appointments_date_time", table_name="appointments")
    op.drop_table("appointments")

    appointment_status = ENUM(
        "confirmed", "cancelled", name="appointment_status", create_type=False
    )
    appointment_status.drop(op.get_bind(), checkfirst=True)