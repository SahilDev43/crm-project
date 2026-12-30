import time
from collections import defaultdict, deque

from fastapi import APIRouter, Depends, Request
from fastapi.responses import HTMLResponse, Response
from pydantic import BaseModel, Field

from app.common.exceptions import FormSubmissionError
from app.modules.forms.embed import build_embed_script, build_page
from app.modules.forms.router import get_form_service
from app.modules.forms.service import FormService
from app.modules.leads.dependencies import get_lead_service
from app.modules.leads.service import LeadService

router = APIRouter(prefix="/public/forms", tags=["Public Forms"])

# At most this many submissions per visitor per form in the window.
RATE_LIMIT = 8
RATE_WINDOW_SECONDS = 60
_recent: dict[str, deque] = defaultdict(deque)


def _visitor_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")

    if forwarded:
        return forwarded.split(",")[0].strip()[:45]

    return request.client.host if request.client else ""


def _too_many(key: str) -> bool:
    now = time.monotonic()
    hits = _recent[key]

    while hits and now - hits[0] > RATE_WINDOW_SECONDS:
        hits.popleft()

    if len(hits) >= RATE_LIMIT:
        return True

    hits.append(now)

    # Keep the table from growing without bound.
    if len(_recent) > 5000:
        for stale in [k for k, v in _recent.items() if not v][:2500]:
            _recent.pop(stale, None)

    return False


class FormSubmission(BaseModel):
    answers: dict[str, str | None] = Field(default_factory=dict)
    # Honeypot: real visitors never see or fill this.
    hp: str | None = None
    page_url: str | None = None
    referrer: str | None = None
    utm_source: str | None = None
    utm_medium: str | None = None
    utm_campaign: str | None = None
    utm_term: str | None = None


def _base(request: Request, public_key: str) -> str:
    return str(request.base_url).rstrip("/") + request.scope.get(
        "root_path", ""
    ) + request.url.path.rsplit(f"/{public_key}", 1)[0] + f"/{public_key}"


@router.get("/{public_key}/embed.js")
async def embed_script(
    public_key: str,
    request: Request,
    service: FormService = Depends(get_form_service),
):
    form = await service.get_public_form(public_key)

    return Response(
        content=build_embed_script(form, _base(request, public_key)),
        media_type="application/javascript; charset=utf-8",
        # Short cache: edits made in the CRM show up on websites quickly.
        headers={"Cache-Control": "public, max-age=60"},
    )


@router.get("/{public_key}/page", response_class=HTMLResponse)
async def form_page(
    public_key: str,
    request: Request,
    service: FormService = Depends(get_form_service),
):
    form = await service.get_public_form(public_key)

    return HTMLResponse(
        build_page(form, _base(request, public_key) + "/embed.js")
    )


@router.post("/{public_key}/submit")
async def submit_form(
    public_key: str,
    data: FormSubmission,
    request: Request,
    service: FormService = Depends(get_form_service),
    lead_service: LeadService = Depends(get_lead_service),
):
    form = await service.get_public_form(public_key)

    reply = {
        "message": form.success_message,
        "redirect_url": form.redirect_url,
    }

    # A bot that filled the hidden field is told all went well.
    if data.hp:
        return reply

    ip = _visitor_ip(request)

    if _too_many(f"{form.id}:{ip}"):
        raise FormSubmissionError(
            "Too many submissions. Please try again in a minute."
        )

    lead = service.build_lead(
        form,
        data.answers,
        {
            "page_url": data.page_url,
            "referrer": data.referrer,
            "utm_source": data.utm_source,
            "utm_medium": data.utm_medium,
            "utm_campaign": data.utm_campaign,
            "utm_term": data.utm_term,
            "ip": ip,
        },
    )

    await lead_service.create_public_lead(
        company_id=form.company_id,
        data=lead,
        form_id=form.id,
    )

    return reply
