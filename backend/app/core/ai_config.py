"""Centralized AI provider factory, token/cost estimation, and error types."""

from dataclasses import dataclass
from typing import Any

from langchain_openai import ChatOpenAI

from app.core.config import get_settings


class AIConfigurationError(RuntimeError):
    """Raised when required server-side LLM configuration is missing."""


class AIProviderError(RuntimeError):
    """Raised when an upstream LLM API call fails or times out."""


# Approximate USD per 1M tokens for optional cost estimation (overrideable per model family)
MODEL_PRICING_PER_1M: dict[str, tuple[float, float]] = {
    "gpt-4o-mini": (0.15, 0.60),
    "gpt-4o": (2.50, 10.00),
    "gpt-4.1-mini": (0.40, 1.60),
    "gpt-4.1": (2.00, 8.00),
}


@dataclass
class TokenUsage:
    input_tokens: int = 0
    output_tokens: int = 0
    total_tokens: int = 0
    estimated_cost_usd: float | None = None

    def add(self, input_tokens: int, output_tokens: int, model: str) -> None:
        self.input_tokens += max(0, int(input_tokens))
        self.output_tokens += max(0, int(output_tokens))
        self.total_tokens = self.input_tokens + self.output_tokens
        cost = estimate_cost_usd(model, self.input_tokens, self.output_tokens)
        if cost is not None:
            self.estimated_cost_usd = round(cost, 6)

    def to_dict(self) -> dict[str, Any]:
        return {
            "input_tokens": self.input_tokens,
            "output_tokens": self.output_tokens,
            "total_tokens": self.total_tokens,
            "estimated_cost_usd": self.estimated_cost_usd,
        }


def estimate_cost_usd(model: str, input_tokens: int, output_tokens: int) -> float | None:
    """Estimate cost when model pricing is known; return None otherwise."""
    lowered = model.lower()
    for prefix, (in_price, out_price) in MODEL_PRICING_PER_1M.items():
        if lowered.startswith(prefix):
            return (input_tokens * in_price + output_tokens * out_price) / 1_000_000
    return None


def extract_token_usage(ai_message: Any) -> tuple[int, int]:
    """Extract (input_tokens, output_tokens) from a LangChain AIMessage if provided."""
    meta = getattr(ai_message, "usage_metadata", None)
    if isinstance(meta, dict):
        return int(meta.get("input_tokens") or 0), int(meta.get("output_tokens") or 0)
    resp_meta = getattr(ai_message, "response_metadata", None)
    if isinstance(resp_meta, dict):
        usage = resp_meta.get("token_usage") or resp_meta.get("usage")
        if isinstance(usage, dict):
            return (
                int(usage.get("prompt_tokens") or usage.get("input_tokens") or 0),
                int(usage.get("completion_tokens") or usage.get("output_tokens") or 0),
            )
    return 0, 0


def estimate_tokens(text: str) -> int:
    """Fast conservative character-based token estimate (~4 chars/token)."""
    return max(1, (len(text) + 3) // 4) if text else 0


def build_chat_model(*, tools: list[Any] | None = None) -> Any:
    """Create a configured OpenAI-compatible LangChain chat model instance.

    Never reads keys from frontend requests; relies strictly on server environment config.
    """
    settings = get_settings()
    api_key = settings.effective_ai_api_key
    model_name = settings.effective_ai_model

    if not api_key or not model_name:
        raise AIConfigurationError(
            "AI provider is not configured. Set AI_API_KEY and AI_MODEL in backend/.env "
            "to enable live LangGraph agent responses."
        )

    kwargs: dict[str, Any] = {
        "model": model_name,
        "api_key": api_key,
        "temperature": settings.ai_temperature,
        "timeout": settings.ai_timeout_seconds,
        "max_retries": settings.ai_max_retries,
    }
    if settings.ai_base_url.strip():
        kwargs["base_url"] = settings.ai_base_url.strip()

    llm = ChatOpenAI(**kwargs)
    if tools:
        return llm.bind_tools(tools)
    return llm
