"""initial schema with pgvector

Revision ID: 001_initial
Revises:
Create Date: 2026-04-14
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID, JSONB
from pgvector.sqlalchemy import Vector

revision = "001_initial"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("CREATE EXTENSION IF NOT EXISTS vector")

    op.create_table(
        "customers",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("email", sa.String(255), unique=True, nullable=True),
        sa.Column("phone", sa.String(50), unique=True, nullable=True),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now()),
    )

    op.create_table(
        "room_types",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("description", sa.Text, nullable=True),
        sa.Column("property_name", sa.String(255), nullable=True),
        sa.Column("property_address", sa.Text, nullable=True),
        sa.Column("category", sa.String(100), nullable=True),
        sa.Column("monthly_rent", sa.Numeric(10, 2), nullable=False),
        sa.Column("security_deposit", sa.Numeric(10, 2), nullable=True),
        sa.Column("capacity", sa.Integer, nullable=True),
        sa.Column("amenities", JSONB, nullable=True),
        sa.Column("furnishing_type", sa.String(50), nullable=True),
        sa.Column("floor_area_sqft", sa.Integer, nullable=True),
        sa.Column("available_from", sa.Date, nullable=True),
        sa.Column("image_url", sa.Text, nullable=True),
        sa.Column("available", sa.Boolean, server_default="true"),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now()),
    )

    op.create_table(
        "bookings",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("booking_number", sa.String(20), unique=True, nullable=False),
        sa.Column(
            "customer_id",
            UUID(as_uuid=True),
            sa.ForeignKey("customers.id"),
            nullable=False,
        ),
        sa.Column(
            "room_type_id",
            UUID(as_uuid=True),
            sa.ForeignKey("room_types.id"),
            nullable=False,
        ),
        sa.Column("status", sa.String(20), server_default="confirmed"),
        sa.Column("monthly_rent", sa.Numeric(10, 2), nullable=False),
        sa.Column("security_deposit", sa.Numeric(10, 2), nullable=True),
        sa.Column("total", sa.Numeric(10, 2), nullable=False),
        sa.Column("check_in_date", sa.Date, nullable=True),
        sa.Column("check_out_date", sa.Date, nullable=True),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now()),
    )

    op.create_table(
        "chat_sessions",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "customer_id",
            UUID(as_uuid=True),
            sa.ForeignKey("customers.id"),
            nullable=True,
        ),
        sa.Column("channel", sa.String(20), server_default="web"),
        sa.Column("status", sa.String(20), server_default="active"),
        sa.Column("current_agent", sa.String(50), nullable=True),
        sa.Column("is_ai_handled", sa.Boolean, server_default="true"),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(), server_default=sa.func.now()),
    )
    op.create_index("idx_session_customer", "chat_sessions", ["customer_id"])

    op.create_table(
        "messages",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "session_id",
            UUID(as_uuid=True),
            sa.ForeignKey("chat_sessions.id"),
            nullable=False,
        ),
        sa.Column("sender_type", sa.String(20), nullable=False),
        sa.Column("sender_name", sa.String(255), nullable=True),
        sa.Column("content", sa.Text, nullable=False),
        sa.Column("content_type", sa.String(20), server_default="text"),
        sa.Column("attachments", JSONB, nullable=True),
        sa.Column("ai_metadata", JSONB, nullable=True),
        sa.Column("is_internal", sa.Boolean, server_default="false"),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now()),
    )
    op.create_index("idx_message_session", "messages", ["session_id"])
    op.create_index("idx_message_created", "messages", ["session_id", "created_at"])

    op.create_table(
        "tickets",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "session_id",
            UUID(as_uuid=True),
            sa.ForeignKey("chat_sessions.id"),
            nullable=False,
        ),
        sa.Column(
            "customer_id",
            UUID(as_uuid=True),
            sa.ForeignKey("customers.id"),
            nullable=False,
        ),
        sa.Column(
            "booking_id", UUID(as_uuid=True), sa.ForeignKey("bookings.id"), nullable=True
        ),
        sa.Column("subject", sa.String(500), nullable=False),
        sa.Column("description", sa.Text, nullable=True),
        sa.Column("priority", sa.String(10), server_default="normal"),
        sa.Column("category", sa.String(100), nullable=True),
        sa.Column("status", sa.String(20), server_default="open"),
        sa.Column("resolution", sa.Text, nullable=True),
        sa.Column("ai_summary", sa.Text, nullable=True),
        sa.Column("suggested_resolution", sa.Text, nullable=True),
        sa.Column("owner_notes", sa.Text, nullable=True),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(), server_default=sa.func.now()),
    )
    op.create_index("idx_ticket_customer", "tickets", ["customer_id"])
    op.create_index("idx_ticket_status", "tickets", ["status"])
    op.create_index("idx_ticket_priority", "tickets", ["priority"])

    op.create_table(
        "knowledge_base",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("category", sa.String(100), nullable=False),
        sa.Column("title", sa.String(500), nullable=False),
        sa.Column("content", sa.Text, nullable=False),
        sa.Column("metadata", JSONB, nullable=True),
        sa.Column("embedding", Vector(1536), nullable=True),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now()),
    )


def downgrade() -> None:
    op.drop_table("knowledge_base")
    op.drop_table("tickets")
    op.drop_table("messages")
    op.drop_table("chat_sessions")
    op.drop_table("bookings")
    op.drop_table("room_types")
    op.drop_table("customers")
    op.execute("DROP EXTENSION IF EXISTS vector")
