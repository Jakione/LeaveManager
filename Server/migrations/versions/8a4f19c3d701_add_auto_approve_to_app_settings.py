"""Add auto_approve fields to app_settings

Revision ID: 8a4f19c3d701
Revises: e72ad922db96
Create Date: 2026-11-28 15:58:00.000000

"""
from alembic import op
import sqlalchemy as sa


revision = '8a4f19c3d701'
down_revision = 'e72ad922db96'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('app_settings', schema=None) as batch_op:
        batch_op.add_column(
            sa.Column(
                'auto_approve_enabled',
                sa.Boolean(),
                server_default=sa.text('false'),
                nullable=False,
            )
        )
        batch_op.add_column(
            sa.Column(
                'auto_approve_days',
                sa.Integer(),
                server_default='3',
                nullable=False,
            )
        )


def downgrade():
    with op.batch_alter_table('app_settings', schema=None) as batch_op:
        batch_op.drop_column('auto_approve_days')
        batch_op.drop_column('auto_approve_enabled')
