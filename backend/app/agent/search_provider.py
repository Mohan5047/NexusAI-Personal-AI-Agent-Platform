"""Modular search provider interface for the Research Agent.

Never fabricates sources. When no provider API key is configured, returns an explicit
`available=False` result explaining the limitation clearly.
"""

from dataclasses import dataclass, field
from typing import Protocol

import httpx

from app.core.config import get_settings


@dataclass
class SearchHit:
    title: str
    url: str
    snippet: str
    source: str


@dataclass
class SearchResult:
    available: bool
    query: str
    provider: str
    results: list[SearchHit] = field(default_factory=list)
    message: str = ""


class SearchProvider(Protocol):
    name: str

    def search(self, query: str, max_results: int = 5) -> SearchResult: ...


class UnconfiguredSearchProvider:
    name = "none"

    def search(self, query: str, max_results: int = 5) -> SearchResult:  # noqa: ARG002
        return SearchResult(
            available=False,
            query=query,
            provider=self.name,
            results=[],
            message=(
                "No web search provider is configured. Set SEARCH_PROVIDER=tavily and "
                "SEARCH_API_KEY in backend/.env to enable live web search. Do not fabricate sources."
            ),
        )


class TavilySearchProvider:
    name = "tavily"

    def __init__(self, api_key: str, timeout_seconds: float = 15.0) -> None:
        self._api_key = api_key
        self._timeout = timeout_seconds

    def search(self, query: str, max_results: int = 5) -> SearchResult:
        try:
            with httpx.Client(timeout=self._timeout) as client:
                response = client.post(
                    "https://api.tavily.com/search",
                    json={
                        "api_key": self._api_key,
                        "query": query,
                        "max_results": max(1, min(max_results, 10)),
                        "include_answer": False,
                    },
                )
                response.raise_for_status()
                data = response.json()
        except Exception as exc:
            return SearchResult(
                available=False,
                query=query,
                provider=self.name,
                results=[],
                message=f"Live search failed ({exc.__class__.__name__}). No results were retrieved.",
            )

        hits = [
            SearchHit(
                title=str(item.get("title") or "Untitled"),
                url=str(item.get("url") or ""),
                snippet=str(item.get("content") or "")[:400],
                source="tavily",
            )
            for item in data.get("results", [])
            if item.get("url")
        ]
        return SearchResult(
            available=True,
            query=query,
            provider=self.name,
            results=hits,
            message=f"Retrieved {len(hits)} live source(s) via Tavily.",
        )


def get_search_provider() -> SearchProvider:
    settings = get_settings()
    provider = settings.search_provider.strip().lower()
    api_key = settings.search_api_key.strip()
    if provider == "tavily" and api_key:
        return TavilySearchProvider(api_key=api_key, timeout_seconds=settings.search_timeout_seconds)
    return UnconfiguredSearchProvider()
