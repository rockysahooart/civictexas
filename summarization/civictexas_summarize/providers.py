"""Model providers.

`SummaryProvider.generate` returns the model's raw JSON text; everything else
in the pipeline is provider-agnostic. Keys live only in server-side
environment variables (SUMMARY_API_KEY) and are never logged.

Cost control: every provider reports `last_usage` (tokens and US dollars) after
each call, and `worst_case_cost` before one, so the pipeline can refuse a call
that could exceed the authorized budget.
"""
import json
import os
from dataclasses import dataclass
from typing import Dict, Optional, Protocol

from .prompt import Prompt


@dataclass
class Usage:
    model: str
    input_tokens: int
    output_tokens: int
    cost_usd: float
    stop_reason: str = ""

    def to_json(self) -> Dict[str, object]:
        return {"model": self.model, "input_tokens": self.input_tokens, "output_tokens": self.output_tokens,
                "cost_usd": round(self.cost_usd, 6), "stop_reason": self.stop_reason}


class SummaryProvider(Protocol):
    name: str
    model_id: str
    last_usage: Optional[Usage]

    def generate(self, prompt: Prompt) -> str:
        """Return the model's raw JSON response."""

    def worst_case_cost(self, prompt: Prompt) -> float:
        """Upper bound on what one generate() call for this prompt can cost, in US dollars."""


class NotConfiguredError(RuntimeError):
    pass


class StaticProvider:
    """Returns prepared outputs. Used by tests and the evaluation harness only."""

    name = "static"

    def __init__(self, outputs: Dict[str, object], model_id: str = "static-fixture"):
        self.outputs = outputs
        self.model_id = model_id
        self.calls = 0
        self.last_usage: Optional[Usage] = None

    def generate(self, prompt: Prompt) -> str:
        self.calls += 1
        self.last_usage = Usage(self.model_id, 0, 0, 0.0, "end_turn")
        for key, output in self.outputs.items():
            if key in prompt.user:
                return output if isinstance(output, str) else json.dumps(output)
        raise KeyError("no prepared output matches this prompt")

    def worst_case_cost(self, prompt: Prompt) -> float:
        return 0.0


# US dollars per million tokens (Anthropic first-party API, checked 2026-12-04).
PRICES_PER_MTOK = {
    "claude-opus-5-5": (4.00, 20.00),
    "claude-sonnet-5-5": (2.00, 10.00),
    "claude-haiku-5-5": (0.10, 0.50),
}
# Used for any model not in the table (for example a refusal fallback), so cost is never under-counted.
CEILING_PRICE_PER_MTOK = (10.00, 50.00)
DEFAULT_MODEL = "claude-opus-5-5"
MAX_OUTPUT_TOKENS = 16000


def price(model: str, input_tokens: int, output_tokens: int) -> float:
    rate_in, rate_out = PRICES_PER_MTOK.get(model, CEILING_PRICE_PER_MTOK)
    return (input_tokens * rate_in + output_tokens * rate_out) / 1_000_000


class AnthropicProvider:
    """Claude through the Anthropic Messages API, with structured JSON output."""

    name = "anthropic"

    def __init__(self, api_key: str, model_id: str = DEFAULT_MODEL, effort: str = "high",
                 base_url: Optional[str] = None):
        import anthropic  # imported here so tests and evaluation don't need the SDK

        self.model_id = model_id
        self.effort = effort
        # An explicit base URL, so a proxy configured for other tools (ANTHROPIC_BASE_URL) is never used.
        self.client = anthropic.Anthropic(api_key=api_key, base_url=base_url or "https://api.anthropic.com",
                                          max_retries=2, timeout=600)
        self.last_usage: Optional[Usage] = None

    def _request(self, prompt: Prompt) -> dict:
        return dict(
            model=self.model_id,
            system=prompt.system,
            messages=[{"role": "user", "content": prompt.user}],
            output_config={"effort": self.effort, "format": {"type": "json_schema", "schema": prompt.json_schema}},
        )

    def count_input_tokens(self, prompt: Prompt) -> int:
        return self.client.messages.count_tokens(**self._request(prompt)).input_tokens

    def worst_case_cost(self, prompt: Prompt) -> float:
        # Counting tokens is free. Assume every output token is used, at the ceiling price.
        tokens = self.count_input_tokens(prompt)
        rate_in, rate_out = CEILING_PRICE_PER_MTOK
        return (tokens * rate_in + MAX_OUTPUT_TOKENS * rate_out) / 1_000_000

    def generate(self, prompt: Prompt) -> str:
        self.last_usage = None
        with self.client.beta.messages.stream(
            max_tokens=MAX_OUTPUT_TOKENS,
            thinking={"type": "adaptive"},
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",
            **self._request(prompt),
        ) as stream:
            message = stream.get_final_message()
        usage = message.usage
        input_tokens = (usage.input_tokens or 0) + (usage.cache_creation_input_tokens or 0) + (
            usage.cache_read_input_tokens or 0)
        self.last_usage = Usage(message.model, input_tokens, usage.output_tokens or 0,
                                price(message.model, input_tokens, usage.output_tokens or 0),
                                message.stop_reason or "")
        if message.stop_reason != "end_turn":
            # Refusal or truncation: return nothing usable, so the summary is rejected and recorded.
            return ""
        return "".join(block.text for block in message.content if block.type == "text")


def get_provider(name: Optional[str] = None) -> SummaryProvider:
    name = name or os.environ.get("SUMMARY_PROVIDER", "")
    if not name:
        raise NotConfiguredError(
            "No summary provider is configured. Set SUMMARY_PROVIDER=anthropic and SUMMARY_API_KEY "
            "(and optionally SUMMARY_MODEL).")
    if name == "anthropic":
        key = os.environ.get("SUMMARY_API_KEY", "")
        if not key:
            raise NotConfiguredError("SUMMARY_API_KEY is not set")
        return AnthropicProvider(key, os.environ.get("SUMMARY_MODEL") or DEFAULT_MODEL,
                                 os.environ.get("SUMMARY_EFFORT") or "high", os.environ.get("SUMMARY_BASE_URL"))
    raise NotConfiguredError(f"Unknown summary provider {name!r}")
