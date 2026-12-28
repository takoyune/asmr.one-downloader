import logging
from typing import Any

from fastapi import FastAPI, HTTPException, Request
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

logger = logging.getLogger(__name__)

_STATUS_CODE_MAP = {
    400: "bad_request",
    401: "unauthorized",
    403: "forbidden",
    404: "not_found",
    405: "method_not_allowed",
    409: "conflict",
    422: "validation_error",
}


def build_error_envelope(code: str, message: str, details: Any = None) -> dict:
    """Return the canonical JSON error envelope."""
    return {
        "error": {
            "code": code,
            "message": message,
            "details": details,
        }
    }


class AppAPIError(HTTPException):
    """Base structured API exception carrying a machine-readable error code."""

    def __init__(
        self,
        status_code: int,
        code: str,
        message: str,
        details: Any = None,
    ) -> None:
        self.code = code
        self.message = message
        self.details = details
        super().__init__(status_code=status_code, detail=message)


class NotFoundError(AppAPIError):
    """HTTP 404 error with code 'not_found'."""

    def __init__(self, message: str, details: Any = None) -> None:
        super().__init__(status_code=404, code="not_found", message=message, details=details)


class BadRequestError(AppAPIError):
    """HTTP 400 error with code 'bad_request'."""

    def __init__(self, message: str, details: Any = None) -> None:
        super().__init__(status_code=400, code="bad_request", message=message, details=details)


class ForbiddenError(AppAPIError):
    """HTTP 403 error with code 'forbidden'."""

    def __init__(self, message: str, details: Any = None) -> None:
        super().__init__(status_code=403, code="forbidden", message=message, details=details)


class ConflictError(AppAPIError):
    """HTTP 409 error with code 'conflict'."""

    def __init__(self, message: str, details: Any = None) -> None:
        super().__init__(status_code=409, code="conflict", message=message, details=details)


def register_exception_handlers(app: FastAPI) -> None:
    """Register unified JSON error-envelope handlers on the FastAPI app."""

    @app.exception_handler(AppAPIError)
    async def app_api_error_handler(request: Request, exc: AppAPIError) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content=build_error_envelope(exc.code, exc.message, jsonable_encoder(exc.details)),
        )

    @app.exception_handler(StarletteHTTPException)
    async def http_exception_handler(request: Request, exc: StarletteHTTPException) -> JSONResponse:
        code = _STATUS_CODE_MAP.get(exc.status_code, f"http_{exc.status_code}")
        message = exc.detail if isinstance(exc.detail, str) else "HTTP error"
        details = None if isinstance(exc.detail, str) else jsonable_encoder(exc.detail)
        return JSONResponse(
            status_code=exc.status_code,
            content=build_error_envelope(code, message, details),
        )

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
        return JSONResponse(
            status_code=422,
            content=build_error_envelope(
                "validation_error",
                "Request validation failed",
                jsonable_encoder(exc.errors()),
            ),
        )

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
        logger.exception("Unhandled exception on %s %s", request.method, request.url.path)
        return JSONResponse(
            status_code=500,
            content=build_error_envelope("internal_error", "An internal server error occurred.", None),
        )
