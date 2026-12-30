import asyncio
import json
import logging
import os

import httpx
from dotenv import load_dotenv

from app.services.crm_context import (
    format_summary,
    gather_stats,
    try_direct_answer,
)
from app.services.crm_tools import TOOL_SPECS, execute_tool

load_dotenv()

logger = logging.getLogger(__name__)

BASE_URL = "https://api.kie.ai/codex/v1"
MODEL = "gpt-6-astra"
TIMEOUT = httpx.Timeout(20.0, read=75.0)

# Agent loop / gateway resilience
MAX_TOOL_ROUNDS = 5
GATEWAY_RETRIES = 2
# Hard ceiling on one /ask-ai request so the chat widget never hangs; past
# this we fall back to CRM data.
AGENT_DEADLINE_SECONDS = 120
_RETRYABLE = ("being maintained", "upstream_error", "try again", "timed out")
_TOOL_OUTPUT_CAP = 8000

SYSTEM_PROMPT = (
    "You are the built-in assistant for a CRM web application used by a "
    "sales and operations team. Keep answers short and factual.\n"
    "You have tools that query the live CRM database: a totals summary, plus "
    "filtered lookups for deals, leads, invoices, employees/salaries and the "
    "team. Call a tool whenever the question touches CRM data - never guess "
    "numbers or record details. You may call several tools, and call one "
    "again with narrower filters if a result comes back marked "
    "\"truncated\": true. Once you have what you need, answer in plain prose "
    "and quote the exact figures and names. If the tools genuinely cannot "
    "answer, say so briefly.\n\n"
    "Current totals for quick reference:\n"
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


def _headers() -> dict:
    return {
        "Authorization": f"Bearer {os.environ['OPENAI_API_KEY']}",
        "Content-Type": "application/json",
        "Accept": "text/event-stream",
    }


async def _stream_once(payload: dict) -> tuple[list[dict], str | None]:
    """Run one streamed Responses call.

    Returns ``(output_items, final_text)`` - ``output_items`` is the model's
    ``output`` array (message and/or function_call items), ``final_text`` the
    assistant's text answer if it produced one.
    """
    done_items: list[dict] = []
    output_items: list[dict] = []
    final_text: str | None = None

    try:
        async with httpx.AsyncClient(timeout=TIMEOUT) as client:
            async with client.stream(
                "POST", f"{BASE_URL}/responses", json=payload, headers=_headers()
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

                    ptype = parsed.get("type")

                    if event == "error" or ptype == "error":
                        raise AskAiError(
                            "kie.ai gateway error: "
                            + str(parsed.get("message") or parsed)
                        )

                    if ptype == "response.output_item.done":
                        item = parsed.get("item")
                        if item:
                            done_items.append(item)
                    elif ptype == "response.output_text.done":
                        final_text = parsed.get("text") or final_text
                    elif ptype == "response.completed":
                        resp = parsed.get("response", {})
                        output_items = resp.get("output") or done_items
                        final_text = (
                            final_text
                            or resp.get("output_text")
                            or _extract_text(resp)
                        )
    except httpx.HTTPError as exc:
        raise AskAiError(f"kie.ai request failed: {exc}") from exc

    return (output_items or done_items), final_text


async def _stream_with_retry(payload: dict) -> tuple[list[dict], str | None]:
    """``_stream_once`` with a few retries while the gateway is flapping."""

    last: AskAiError | None = None
    for attempt in range(GATEWAY_RETRIES):
        try:
            return await _stream_once(payload)
        except AskAiError as exc:
            last = exc
            retryable = any(k in str(exc).lower() for k in _RETRYABLE)
            if retryable and attempt < GATEWAY_RETRIES - 1:
                await asyncio.sleep(2 * (attempt + 1))
                continue
            raise
    assert last is not None
    raise last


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

    _, final_text = await _stream_with_retry(payload)

    if not final_text:
        raise AskAiError("kie.ai returned no answer")

    return final_text


async def run_agent(question: str, instructions: str) -> str:
    """Let the model answer by calling CRM tools in a loop."""

    conversation: list[dict] = [
        {"role": "user", "content": [{"type": "input_text", "text": question}]}
    ]

    for _ in range(MAX_TOOL_ROUNDS):
        output_items, text = await _stream_with_retry(
            {
                "model": MODEL,
                "stream": True,
                "instructions": instructions,
                "input": conversation,
                "tools": TOOL_SPECS,
                "tool_choice": "auto",
            }
        )

        calls = [
            it
            for it in output_items
            if it.get("type") == "function_call" and it.get("call_id")
        ]
        if not calls:
            if text:
                return text
            raise AskAiError("kie.ai returned no answer")

        # Echo every function_call the model made, then every result, keeping
        # call_id pairing (the shape the gateway accepts).
        outputs: list[dict] = []
        for call in calls:
            raw_args = call.get("arguments") or "{}"
            try:
                args = json.loads(raw_args)
            except json.JSONDecodeError:
                args = {}

            result = await execute_tool(call.get("name", ""), args)

            conversation.append(
                {
                    "type": "function_call",
                    "call_id": call["call_id"],
                    "name": call.get("name", ""),
                    "arguments": raw_args,
                }
            )
            outputs.append(
                {
                    "type": "function_call_output",
                    "call_id": call["call_id"],
                    "output": json.dumps(result, default=str)[:_TOOL_OUTPUT_CAP],
                }
            )

        conversation.extend(outputs)

    # Ran out of tool rounds - ask for a final answer without tools.
    _, text = await _stream_with_retry(
        {
            "model": MODEL,
            "stream": True,
            "instructions": instructions
            + "\n\nStop calling tools now and answer with what you have.",
            "input": conversation,
        }
    )
    if text:
        return text
    raise AskAiError("kie.ai returned no answer")


async def answer_question(question: str) -> tuple[str, str]:
    """Answer a chatbot question, preferring live CRM data.

    Returns ``(answer, source)`` where ``source`` is ``"crm"`` when the reply
    came straight from the database and ``"ai"`` when the model produced it
    (including model answers built from tool-call results).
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

    instructions = SYSTEM_PROMPT + (
        format_summary(stats) if stats else "(unavailable)"
    )

    try:
        answer = await asyncio.wait_for(
            run_agent(question, instructions), timeout=AGENT_DEADLINE_SECONDS
        )
        return answer, "ai"
    except (AskAiError, asyncio.TimeoutError):
        if stats is not None:
            return (
                "The assistant is temporarily unavailable, so here are the "
                "current totals. Ask again in a moment for record-level "
                "detail.\n\n" + format_summary(stats)
            ), "crm"
        raise AskAiError("The assistant is temporarily unavailable.")


def _extract_text(response: dict) -> str:
    parts: list[str] = []
    for item in response.get("output", []) or []:
        if item.get("type") not in (None, "message"):
            continue
        for chunk in item.get("content", []) or []:
            text = chunk.get("text")
            if text:
                parts.append(text)
    return "".join(parts)
