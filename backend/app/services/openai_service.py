import json
import os

import httpx
from dotenv import load_dotenv

load_dotenv()

BASE_URL = "https://api.kie.ai/codex/v1"
MODEL = "gpt-6-astra"
TIMEOUT = httpx.Timeout(60.0, read=120.0)


class AskAiError(RuntimeError):
    """Raised when the upstream AI gateway fails to return an answer."""


def _iter_sse_events(response: httpx.Response):
    """Yield (event, data) pairs from a text/event-stream response.

    The kie.ai gateway emits keepalive comment lines and occasionally
    duplicate ``event:`` lines, so this parser stays lenient instead of
    relying on the OpenAI SDK's stricter decoder.
    """
    event = None
    data_lines: list[str] = []

    for raw_line in response.iter_lines():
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


def ask_ai(message: str) -> str:
    payload = {
        "model": MODEL,
        "stream": True,
        "input": [
            {
                "role": "user",
                "content": [{"type": "input_text", "text": message}],
            }
        ],
    }
    headers = {
        "Authorization": f"Bearer {os.environ['OPENAI_API_KEY']}",
        "Content-Type": "application/json",
        "Accept": "text/event-stream",
    }

    final_text: str | None = None

    try:
        with httpx.Client(timeout=TIMEOUT) as client:
            with client.stream(
                "POST", f"{BASE_URL}/responses", json=payload, headers=headers
            ) as response:
                if response.status_code >= 400:
                    body = response.read().decode("utf-8", "replace")
                    raise AskAiError(
                        f"kie.ai returned HTTP {response.status_code}: {body[:500]}"
                    )

                for event, data in _iter_sse_events(response):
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


def _extract_text(response: dict) -> str:
    parts: list[str] = []
    for item in response.get("output", []) or []:
        for chunk in item.get("content", []) or []:
            text = chunk.get("text")
            if text:
                parts.append(text)
    return "".join(parts)
