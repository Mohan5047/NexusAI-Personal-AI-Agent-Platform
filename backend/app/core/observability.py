"""Structured logging, Sentry initialization, response-time middleware, and safe error handling."""

import json
import logging
import time
from datetime import datetime, timezone

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

from app.core.config import get_settings


class JsonFormatter(logging.Formatter):
    """Compact structured JSON log formatter for cloud log aggregation."""

    def format(self, record: logging.LogRecord) -> str:
        payload = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
        }
        if record.exc_info:
            payload["exception"] = self.formatException(record.exc_info)
        return json.dumps(payload, default=str)


def configure_observability(app: FastAPI) -> None:
    """Enable structured logging, optional Sentry reporting, and safe error handlers."""
    settings = get_settings()

    root_logger = logging.getLogger()
    if not root_logger.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(JsonFormatter())
        root_logger.addHandler(handler)
    root_logger.setLevel(logging.INFO if settings.is_production else logging.DEBUG)

    if settings.sentry_dsn.strip():
        try:
            import sentry_sdk  # type: ignore[import-not-found]

            sentry_sdk.init(
                dsn=settings.sentry_dsn.strip(),
                environment=settings.environment,
                release=f"nexusai-api@{settings.app_version}",
                traces_sample_rate=0.1,
                send_default_pii=False,
            )
            logging.getLogger(__name__).info("Sentry error tracking initialized.")
        except ImportError:
            logging.getLogger(__name__).warning(
                "SENTRY_DSN is set but sentry-sdk is not installed."
            )

    @app.exception_handler(Exception)
    async def safe_unhandled_exception_handler(_request: Request, exc: Exception) -> JSONResponse:
        logging.getLogger("nexusai.error").exception("Unhandled exception: %s", exc)
        detail = (
            "An internal server error occurred."
            if settings.is_production
            else f"{exc.__class__.__name__}: {exc}"
        )
        return JSONResponse(status_code=500, content={"detail": detail})


class SecurityAndTimingMiddleware(BaseHTTPMiddleware):
    """Attach security headers and measure API response latency."""

    async def dispatch(self, request: Request, call_next):
        start = time.perf_counter()
        response = await call_next(request)
        elapsed_ms = (time.perf_counter() - start) * 1000.0
        response.headers["X-Response-Time-Ms"] = f"{elapsed_ms:.2f}"
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        return response
