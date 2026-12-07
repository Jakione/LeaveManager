"""add must_change_password and session_version to users

Revision ID: c4e8a91b2d05
Revises: 9b81a1662e03
Create Date: 2026-12-07 10:43:00.000000

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = 'c4e8a91b2d05'
down_revision = '9b81a1662e03'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('users', schema=None) as batch_op:
        batch_op.add_column(
            sa.Column(
                'must_change_password',
                sa.Boolean(),
                server_default=sa.text('false'),
                nullable=False,
            )
        )
        batch_op.add_column(
            sa.Column(
                'session_version',
                sa.Integer(),
                server_default='1',
                nullable=False,
            )
        )


def downgrade():
    with op.batch_alter_table('users', schema=None) as batch_op:
        batch_op.drop_column('session_version')
        batch_op.drop_column('must_change_password')
