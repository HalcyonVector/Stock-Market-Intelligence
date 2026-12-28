"""AI provider implementations (Anthropic / OpenAI / Groq / Ollama). When one fails, the text says so."""

from __future__ import annotations

import re
import time

from app.adapters.base import AIProvider
from app.adapters.mock import MockAIProvider
from app.core.config import settings
from app.core.logging import get_logger

log = get_logger("adapters.ai")

# Shown in place of the write-up. The sample paragraph used to stand in here, and
# read like a real market report that no model had written from the day's data.
AI_UNAVAILABLE = (
    "The AI write-up is unavailable right now, most often because today's AI request limit "
    "has been reached. It comes back on its own. The figures on this page do not depend on it."
)


class AnthropicAIProvider(AIProvider):
    name = "anthropic"

    async def explain(self, system: str, prompt: str) -> str:
        try:
            from anthropic import AsyncAnthropic

            client = AsyncAnthropic(api_key=settings.ANTHROPIC_API_KEY)
            resp = await client.messages.create(
                model=settings.AI_MODEL,
                max_tokens=600,
                system=system,
                messages=[{"role": "user", "content": prompt}],
            )
            return "".join(b.text for b in resp.content if b.type == "text")
        except Exception as e:  # noqa: BLE001
            log.warning("anthropic.fallback", error=str(e))
            return AI_UNAVAILABLE


class OpenAIAIProvider(AIProvider):
    name = "openai"

    async def explain(self, system: str, prompt: str) -> str:
        try:
            from openai import AsyncOpenAI

            client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)
            resp = await client.chat.completions.create(
                model=settings.AI_MODEL,
                max_tokens=600,
                messages=[
                    {"role": "system", "content": system},
                    {"role": "user", "content": prompt},
                ],
            )
            return resp.choices[0].message.content or ""
        except Exception as e:  # noqa: BLE001
            log.warning("openai.fallback", error=str(e))
            return AI_UNAVAILABLE


class OllamaAIProvider(AIProvider):
    """Use a local Ollama model via its OpenAI-compatible API."""

    name = "ollama"

    async def explain(self, system: str, prompt: str) -> str:
        try:
            from openai import AsyncOpenAI

            client = AsyncOpenAI(
                base_url=settings.OLLAMA_BASE_URL,
                api_key="ollama",
                timeout=85.0,
            )
            resp = await client.chat.completions.create(
                model=settings.OLLAMA_MODEL,
                max_tokens=900,
                messages=[
                    {"role": "system", "content": system},
                    {"role": "user", "content": prompt},
                ],
            )
            return resp.choices[0].message.content or ""
        except Exception as e:  # noqa: BLE001
            log.warning("ollama.fallback", error=str(e))
            return AI_UNAVAILABLE


# Live status of the AI layer, surfaced on /health so a failing
# provider is visible without digging through logs.
ai_status: dict = {"model": None, "degraded": False, "last_error": None}

# Groq retires models from the free tier periodically (llama-3.3-70b-versatile
# went away on 2026-08-16, after which every call 404'd and the app quietly
# served mock text for months). Each model also has its own daily request and
# token limit. So these are tried in order after GROQ_MODEL, skipping any that
# are gone or have reached their limit.
GROQ_PREFERRED_MODELS = [
    "openai/gpt-oss-120b",
    "qwen/qwen3.6-27b",
    "openai/gpt-oss-20b",
]

_THINK_RE = re.compile(r"<think>.*?</think>", re.DOTALL | re.IGNORECASE)
# Pictographs, flags, dingbats, variation selectors and joiners. Models
# sometimes decorate headings and bullets with them; the UI uses line icons.
# Each emoji run takes one following space with it, so "📈 Markets" becomes
# "Markets" and "rose 🚀 today" becomes "rose today".
_EMOJI_RE = re.compile("[\U0001f000-\U0001faff☀-➿⬀-⯿⌀-⏿️‍⃣]+[ \t]?")
_TRAILING_RE = re.compile(r"[ \t]+$", re.MULTILINE)


def strip_emoji(text: str) -> str:
    """Remove emoji and the trailing spaces they leave behind; indentation
    (nested lists) is left alone."""
    return _TRAILING_RE.sub("", _EMOJI_RE.sub("", text))


def _is_model_gone(err: Exception) -> bool:
    msg = str(err).lower()
    return "model_not_found" in msg or "decommissioned" in msg or "does not exist" in msg


def _is_rate_limited(err: Exception) -> bool:
    return getattr(err, "status_code", None) == 429


def _limit_wait_seconds(err: Exception) -> float:
    """How long Groq asks us to leave a model alone after a 429."""
    headers = getattr(getattr(err, "response", None), "headers", None) or {}
    try:
        return max(float(headers.get("retry-after")), 1.0)
    except (TypeError, ValueError):
        return 60.0


class GroqAIProvider(AIProvider):
    """Use Groq's LPU inference via its OpenAI-compatible API (free tier)."""

    name = "groq"
    # Process-wide, so one request's failure spares the next one the same call.
    _retired: set[str] = set()
    _limited_until: dict[str, float] = {}

    def _client(self):
        from openai import AsyncOpenAI

        # The library's own retries wait and ask the same model again. Asking the
        # next model instead is faster, and works when the limit is a daily one.
        return AsyncOpenAI(base_url=settings.GROQ_BASE_URL, api_key=settings.GROQ_API_KEY, timeout=30.0, max_retries=0)

    @staticmethod
    def _extra_body(model: str) -> dict:
        # Reasoning models spend completion tokens "thinking" before answering.
        # Keep that short so the answer fits in max_tokens, and hide the
        # reasoning text so it never leaks into the UI.
        if model.startswith("openai/gpt-oss"):
            return {"reasoning_effort": "low"}
        if model.startswith("qwen/"):
            return {"reasoning_format": "hidden"}
        return {}

    def _usable_models(self) -> list[str]:
        """The configured model, then the preferred ones, without those known to be gone or limited."""
        now = time.monotonic()
        models = dict.fromkeys([settings.GROQ_MODEL, *GROQ_PREFERRED_MODELS])
        return [m for m in models if m not in self._retired and self._limited_until.get(m, 0) <= now]

    async def _complete(self, client, model: str, system: str, prompt: str) -> str:
        resp = await client.chat.completions.create(
            model=model,
            max_tokens=1500,
            messages=[
                {"role": "system", "content": system},
                {"role": "user", "content": prompt},
            ],
            extra_body=self._extra_body(model) or None,
        )
        text = strip_emoji(_THINK_RE.sub("", resp.choices[0].message.content or "")).strip()
        if not text:
            raise RuntimeError(f"empty completion from {model}")
        return text

    def _note_failure(self, model: str, err: Exception) -> None:
        if _is_model_gone(err):
            self._retired.add(model)
        elif _is_rate_limited(err):
            self._limited_until[model] = time.monotonic() + _limit_wait_seconds(err)
        log.warning("groq.model_failed", model=model, error=str(err))

    async def explain(self, system: str, prompt: str) -> str:
        last_error = "every model is at its limit or retired"
        try:
            client = self._client()
            for model in self._usable_models():
                try:
                    text = await self._complete(client, model, system, prompt)
                except Exception as e:  # noqa: BLE001
                    self._note_failure(model, e)
                    last_error = str(e)
                    continue
                ai_status.update(model=model, degraded=False, last_error=None)
                return text
        except Exception as e:  # noqa: BLE001
            last_error = str(e)
        log.warning("groq.fallback", error=last_error)
        ai_status.update(degraded=True, last_error=last_error[:300])
        return AI_UNAVAILABLE


def ai_cache_ttl(normal: int) -> int:
    """TTL for cached AI output: short while the AI layer is degraded.

    Without this a failed briefing was cached for 24 h, so even after
    the AI was fixed the site kept showing the placeholder text for a day.
    """
    from app.adapters.registry import providers

    degraded = ai_status["degraded"] or isinstance(providers.ai, MockAIProvider)
    return min(normal, 300) if degraded and settings.AI_PROVIDER != "mock" else normal
