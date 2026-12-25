"""Lightweight thread-safe in-memory rate limiter for auth endpoints."""

import threading
import time
from collections import defaultdict, deque

from fastapi import HTTPException, Request, status

from app.core.config import get_settings


class SlidingWindowRateLimiter:
    """Simple per-key sliding window rate limiter suitable for single-instance deploys.

    For multi-worker production scaling, back this with Redis.
    """

    def __init__(self) -> None:
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def check(self, key: str, max_requests: int, window_seconds: int) -> None:
        now = time.monotonic()
        cutoff = now - window_seconds
        with self._lock:
            bucket = self._hits[key]
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()
            if len(bucket) >= max_requests:
                retry_after = max(1, int(window_seconds - (now - bucket[0])))
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Too many authentication attempts. Please try again shortly.",
                    headers={"Retry-After": str(retry_after)},
                )
            bucket.append(now)

    def reset(self) -> None:
        """Clear recorded windows (useful in isolated tests)."""
        with self._lock:
            self._hits.clear()


auth_rate_limiter = SlidingWindowRateLimiter()


def enforce_auth_rate_limit(request: Request) -> None:
    """FastAPI dependency enforcing rate limiting on auth endpoints by client IP."""
    settings = get_settings()
    client_ip = request.client.host if request.client else "unknown"
    forwarded_for = request.headers.get("x-forwarded-for")
    if forwarded_for:
        client_ip = forwarded_for.split(",")[0].strip() or client_ip
    key = f"auth:{request.url.path}:{client_ip}"
    auth_rate_limiter.check(
        key=key,
        max_requests=settings.auth_rate_limit_requests,
        window_seconds=settings.auth_rate_limit_window_seconds,
    )
