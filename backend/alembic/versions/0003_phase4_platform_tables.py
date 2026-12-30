"""Phase 4 tables & columns: background_jobs, integration_connections, expiration timestamps.

Revision ID: 0003_phase4_platform_tables
Revises: 0002_phase3_agent_tables
Create Date: 2026-12-30
"""

from collections.abc import Sequence

from alembic import op
import sqlalchemy as sa

revision: str = "0003_phase4_platform_tables"
down_revision: str | None = "0002_phase3_agent_tables"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    with op.batch_alter_table("pending_approvals") as batch:
        batch.add_column(sa.Column("expires_at", sa.DateTime(timezone=True), nullable=True))

    with op.batch_alter_table("memories") as batch:
        batch.add_column(sa.Column("expires_at", sa.DateTime(timezone=True), nullable=True))

    op.create_table(
        "background_jobs",
        sa.Column("id", sa.String(length=64), primary_key=True),
        sa.Column(
            "user_id",
            sa.String(length=64),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("celery_task_id", sa.String(length=120), nullable=True),
        sa.Column("job_type", sa.String(length=48), nullable=False),
        sa.Column("title", sa.String(length=240), nullable=False),
        sa.Column("payload", sa.JSON(), nullable=False),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="pending"),
        sa.Column("progress", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("result", sa.JSON(), nullable=True),
        sa.Column("error_details", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_background_jobs_user_id", "background_jobs", ["user_id"])
    op.create_index("ix_background_jobs_celery_task_id", "background_jobs", ["celery_task_id"])
    op.create_index(
        "ix_background_jobs_user_created", "background_jobs", ["user_id", "created_at"]
    )
    op.create_index("ix_background_jobs_status", "background_jobs", ["status"])

    op.create_table(
        "integration_connections",
        sa.Column("id", sa.String(length=64), primary_key=True),
        sa.Column(
            "user_id",
            sa.String(length=64),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("provider", sa.String(length=48), nullable=False),
        sa.Column("status", sa.String(length=24), nullable=False, server_default="disconnected"),
        sa.Column("scopes", sa.JSON(), nullable=False),
        sa.Column("encrypted_token_ref", sa.Text(), nullable=True),
        sa.Column("account_label", sa.String(length=200), nullable=True),
        sa.Column("connected_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_integration_connections_user_id", "integration_connections", ["user_id"])
    op.create_index(
        "ix_integrations_user_provider",
        "integration_connections",
        ["user_id", "provider"],
        unique=True,
    )


def downgrade() -> None:
    op.drop_table("integration_connections")
    op.drop_table("background_jobs")
    with op.batch_alter_table("memories") as batch:
        batch.drop_column("expires_at")
    with op.batch_alter_table("pending_approvals") as batch:
        batch.drop_column("expires_at")
