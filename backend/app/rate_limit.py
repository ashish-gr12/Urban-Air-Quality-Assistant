"""In-process, per-IP rate limiting for expensive endpoints."""

from __future__ import annotations

import asyncio
import math
import time
from collections import deque
from collections.abc import Callable
from dataclasses import dataclass, field

from fastapi import HTTPException, Request, status


@dataclass
class SlidingWindowRateLimiter:
    """Allow up to ``limit`` requests per client in a sliding time window."""

    limit: int
    window_seconds: float
    clock: Callable[[], float] = time.monotonic
    _events: dict[str, deque[float]] = field(default_factory=dict, init=False)
    _lock: asyncio.Lock = field(default_factory=asyncio.Lock, init=False)

    def __post_init__(self) -> None:
        """Validate the configured limits."""
        if self.limit < 1:
            raise ValueError("limit must be at least 1")
        if self.window_seconds <= 0:
            raise ValueError("window_seconds must be positive")

    async def __call__(self, request: Request) -> None:
        """Record a request or reject it with HTTP 429 when the limit is reached."""
        client = request.client.host if request.client else "unknown"
        now = self.clock()

        async with self._lock:
            bucket = self._events.setdefault(client, deque())
            cutoff = now - self.window_seconds
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()

            if len(bucket) >= self.limit:
                retry_after = max(1, math.ceil(bucket[0] + self.window_seconds - now))
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Too many analysis requests. Please try again shortly.",
                    headers={"Retry-After": str(retry_after)},
                )

            bucket.append(now)
            self._prune_stale(now)

    def _prune_stale(self, now: float) -> None:
        if len(self._events) <= 1024:
            return
        cutoff = now - self.window_seconds
        stale = [key for key, bucket in self._events.items() if not bucket or bucket[-1] <= cutoff]
        for key in stale:
            del self._events[key]

    def reset(self) -> None:
        """Clear all recorded request timestamps."""
        self._events.clear()


async def enforce_analyze_rate_limit(request: Request) -> None:
    """Apply the configured limiter to the current request."""
    limiter = getattr(request.app.state, "analyze_rate_limiter", None)
    if limiter is not None:
        await limiter(request)
