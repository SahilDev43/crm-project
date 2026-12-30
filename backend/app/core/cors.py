from fastapi.middleware.cors import CORSMiddleware
from starlette.types import ASGIApp, Receive, Scope, Send


class PathAwareCORSMiddleware:
    """Apply an open CORS policy to public paths and a strict one elsewhere.

    The public lead endpoint is called from forms on other websites, so it
    must accept any origin. It authenticates with an X-API-Key header, not
    cookies, so it never allows credentials. Every other route keeps the
    strict policy that only trusts the CRM frontend.
    """

    def __init__(
        self,
        app: ASGIApp,
        public_prefix: str,
        private_origins: list[str],
    ) -> None:

        self.public_prefix = public_prefix

        self.private = CORSMiddleware(
            app,
            allow_origins=private_origins,
            allow_credentials=True,
            allow_methods=["*"],
            allow_headers=["*"],
        )

        self.public = CORSMiddleware(
            app,
            allow_origins=["*"],
            allow_credentials=False,
            allow_methods=["POST"],
            allow_headers=["X-API-Key", "Content-Type"],
        )

    def _is_public(self, path: str) -> bool:
        return (
            path == self.public_prefix
            or path.startswith(self.public_prefix + "/")
        )

    async def __call__(
        self,
        scope: Scope,
        receive: Receive,
        send: Send,
    ) -> None:

        if scope["type"] == "http" and self._is_public(scope["path"]):
            await self.public(scope, receive, send)
            return

        await self.private(scope, receive, send)
