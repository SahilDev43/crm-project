import json
import logging
import os

import httpx
from dotenv import load_dotenv

from app.services.crm_context import (
    format_snapshot,
    gather_stats,
    try_direct_answer,
)

load_dotenv()

logger = logging.getLogger(__name__)

BASE_URL = "https://api.kie.ai/codex/v1"
MODEL = "gpt-6-astra"
TIMEOUT = httpx.Timeout(60.0, read=120.0)

SYSTEM_PROMPT = (
    "You are the built-in assistant for a CRM web application used by a "
    "sales and operations team. Answer questions concisely.\n"
    "The CRM data snapshot below is your source of truth. It has a Summary "
    "section with exact totals, followed by sections listing individual "
    "employees and their salaries, users, companies, deals, leads and "
    "invoices. Use it to answer questions about specific records too (for "
    "example an employee's salary, a deal's status, an invoice's amount). "
    "Quote exact numbers and names from it. A list marked '(showing N of M)' "
    "is truncated - say so if the answer might be in the unseen rows. If the "
    "snapshot genuinely does not contain the answer, say so briefly, then "
    "answer generally.\n\n"
)


class AskAiError(RuntimeError):
    """Raised when the upstream AI gateway fails to return an answer."""


async def _aiter_sse_events(response: httpx.Response):
    """Yield (event, data) pairs from a text/event-stream response.

    The kie.ai gateway emits keepalive comment lines and occasionally
    duplicate ``event:`` lines, so this parser stays lenient instead of
    relying on the OpenAI SDK's stricter decoder.
    """
    event = None
    data_lines: list[str] = []

    async for raw_line in response.aiter_lines():
        line = raw_line.rstrip("\r")

        if line == "":
            if data_lines:
                yield event, "\n".join(data_lines)
            event = None
            data_lines = []
            continue

        if line.startswith(":"):  # comment / keepalive
            continue

        field, _, value = line.partition(":")
        value = value[1:] if value.startswith(" ") else value

        if field == "event":
            event = value
        elif field == "data":
            data_lines.append(value)

    if data_lines:
        yield event, "\n".join(data_lines)


async def ask_ai(message: str, instructions: str | None = None) -> str:
    """Send a single question to the kie.ai gateway and return its answer."""

    payload: dict = {
        "model": MODEL,
        "stream": True,
        "input": [
            {
                "role": "user",
                "content": [{"type": "input_text", "text": message}],
            }
        ],
    }
    if instructions:
        payload["instructions"] = instructions

    headers = {
        "Authorization": f"Bearer {os.environ['OPENAI_API_KEY']}",
        "Content-Type": "application/json",
        "Accept": "text/event-stream",
    }

    final_text: str | None = None

    try:
        async with httpx.AsyncClient(timeout=TIMEOUT) as client:
            async with client.stream(
                "POST", f"{BASE_URL}/responses", json=payload, headers=headers
            ) as response:
                if response.status_code >= 400:
                    body = (await response.aread()).decode("utf-8", "replace")
                    raise AskAiError(
                        f"kie.ai returned HTTP {response.status_code}: {body[:500]}"
                    )

                async for event, data in _aiter_sse_events(response):
                    if not data:
                        continue

                    try:
                        parsed = json.loads(data)
                    except json.JSONDecodeError:
                        continue

                    if event == "error" or parsed.get("type") == "error":
                        raise AskAiError(
                            "kie.ai gateway error: "
                            + str(parsed.get("message") or parsed)
                        )

                    if parsed.get("type") == "response.completed":
                        resp = parsed.get("response", {})
                        final_text = resp.get("output_text") or _extract_text(resp)
                    elif parsed.get("type") == "response.output_text.done":
                        final_text = parsed.get("text") or final_text
    except httpx.HTTPError as exc:
        raise AskAiError(f"kie.ai request failed: {exc}") from exc

    if not final_text:
        raise AskAiError("kie.ai returned no answer")

    return final_text


async def answer_question(question: str) -> tuple[str, str]:
    """Answer a chatbot question, preferring live CRM data.

    Returns ``(answer, source)`` where ``source`` is ``"crm"`` when the reply
    came straight from the database and ``"ai"`` when the model produced it.
    """

    stats: dict | None = None
    try:
        stats = await gather_stats()
    except Exception:  # pragma: no cover - defensive, keeps chat working
        logger.exception("Failed to gather CRM stats for the assistant")

    if stats is not None:
        direct = try_direct_answer(question, stats)
        if direct is not None:
            return direct, "crm"

    instructions = SYSTEM_PROMPT + format_snapshot(stats) if stats else None

    try:
        answer = await ask_ai(question, instructions)
        return answer, "ai"
    except AskAiError:
        if stats is not None:
            return (
                "The AI service is unavailable right now, but here is the "
                "current CRM data:\n\n" + format_snapshot(stats)
            ), "crm"
        raise


def _extract_text(response: dict) -> str:
    parts: list[str] = []
    for item in response.get("output", []) or []:
        for chunk in item.get("content", []) or []:
            text = chunk.get("text")
            if text:
                parts.append(text)
    return "".join(parts)
