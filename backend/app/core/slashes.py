"""Treat `/path` and `/path/` as the same address.

Without this the API answers the "wrong" spelling with a 307 redirect.
Many clients (Postman, PHP/cURL, some browsers on cross-site requests) do
not send the `Authorization` header again when they follow that redirect,
so a logged-in call such as `GET /auth/me/` came back as "Not
authenticated".  Here the request is sent straight to the matching route
instead, with nothing for the client to follow.
"""

from starlette.routing import Match
from starlette.types import ASGIApp, Receive, Scope, Send


class SlashTolerantMiddleware:

    def __init__(self, app: ASGIApp, router) -> None:
        self.app = app
        self.router = router

    def _matches(self, scope: Scope) -> bool:
        return any(
            route.matches(scope)[0] != Match.NONE
            for route in self.router.routes
        )

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:

        if scope["type"] == "http":
            path: str = scope["path"]

            if path != "/" and not self._matches(scope):
                other = path[:-1] if path.endswith("/") else path + "/"
                candidate = {**scope, "path": other}

                if self._matches(candidate):
                    scope = {
                        **scope,
                        "path": other,
                        "raw_path": other.encode("utf-8"),
                    }

        await self.app(scope, receive, send)
