import click
from flask import Flask
from flask.cli import with_appcontext
from services import auth_service
from utils.errors import ServiceError


def register_cli_commands(app: Flask) -> None:
    @app.cli.command("create-admin")
    @click.option("--name", prompt="Nome completo", help="Nome completo del responsabile.")
    @click.option("--email", prompt="Email", help="Indirizzo email del responsabile.")
    @click.option(
        "--password",
        prompt="Password",
        hide_input=True,
        confirmation_prompt=True,
        help="Password iniziale (minimo 8 caratteri).",
    )
    @click.option(
        "--must-change-password",
        is_flag=True,
        default=False,
        help="Obbliga il responsabile a cambiare la password al primo accesso.",
    )
    @with_appcontext
    def create_admin_command(
        name: str,
        email: str,
        password: str,
        must_change_password: bool,
    ) -> None:
        """Crea un account Responsabile da riga di comando."""
        try:
            user = auth_service.create_admin_user(
                name=name,
                email=email,
                password=password,
                must_change_password=must_change_password,
            )
        except ServiceError as exc:
            raise click.ClickException(exc.message) from exc

        click.echo(
            f"Responsabile creato: {user['name']} ({user['email']}, id={user['userId']})."
        )
