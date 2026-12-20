import time
from collections import defaultdict, deque
from typing import Deque, Dict, Tuple

from fastapi import Request
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

# Route-specific limits: (path_prefix, max_requests, window_seconds)
RATE_RULES: list[Tuple[str, int, int]] = [
    ("/api/auth/login", 10, 60),
    ("/api/auth/register", 6, 300),
    ("/api/ai/ask", 20, 60),
    ("/api/documents/upload", 12, 60),
    ("/api/", 120, 60),
]


class RateLimitMiddleware(BaseHTTPMiddleware):
    """Sliding-window rate limiter to mitigate brute-force and API abuse."""

    def __init__(self, app):
        super().__init__(app)
        self._buckets: Dict[str, Deque[float]] = defaultdict(deque)

    async def dispatch(self, request: Request, call_next):
        if request.method == "OPTIONS":
            return await call_next(request)

        path = request.url.path
        matched_rule = next((r for r in RATE_RULES if path.startswith(r[0])), None)
        if not matched_rule:
            return await call_next(request)

        prefix, max_requests, window = matched_rule
        client_ip = request.headers.get("x-forwarded-for", "").split(",")[0].strip() or (
            request.client.host if request.client else "unknown"
        )
        key = f"{client_ip}:{prefix}"
        now = time.monotonic()
        bucket = self._buckets[key]

        while bucket and now - bucket[0] > window:
            bucket.popleft()

        if len(bucket) >= max_requests:
            retry_after = int(window - (now - bucket[0])) + 1
            return JSONResponse(
                status_code=429,
                content={"detail": f"Rate limit exceeded. Please retry in {retry_after} seconds."},
                headers={"Retry-After": str(retry_after)},
            )

        bucket.append(now)
        return await call_next(request)
