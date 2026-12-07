from flask import Flask, jsonify
from flask_limiter.errors import RateLimitExceeded


class ServiceError(Exception):
    status_code = 400

    def __init__(self, message: str, status_code: int | None = None):
        super().__init__(message)
        self.message = message
        if status_code is not None:
            self.status_code = status_code


class ValidationError(ServiceError):
    status_code = 400


class UnauthorizedError(ServiceError):
    status_code = 401


class ForbiddenError(ServiceError):
    status_code = 403


class NotFoundError(ServiceError):
    status_code = 404


class ConflictError(ServiceError):
    status_code = 409


def register_error_handlers(app: Flask) -> None:
    @app.errorhandler(ServiceError)
    def handle_service_error(err: ServiceError):
        return jsonify({"error": err.message}), err.status_code

    @app.errorhandler(RateLimitExceeded)
    def handle_rate_limit_exceeded(err: RateLimitExceeded):
        return (
            jsonify(
                {
                    "error": "Troppe richieste ravvicinate. Attendi qualche istante e riprova.",
                    "limit": err.description,
                }
            ),
            429,
        )

