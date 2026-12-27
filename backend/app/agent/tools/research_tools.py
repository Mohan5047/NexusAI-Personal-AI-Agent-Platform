"""Research Agent tools: outline, modular live search, and report persistence."""

from langchain_core.tools import StructuredTool
from pydantic import BaseModel, Field

from app.agent.safety import wrap_untrusted_content
from app.agent.search_provider import get_search_provider
from app.agent.tools.context import ToolRuntimeContext
from app.database.base import utc_now
from app.models.research_report import ResearchReport
from app.services.activity_service import log_user_activity
from app.utils.id import generate_id


class OutlineResearchInput(BaseModel):
    topic: str = Field(..., min_length=2, max_length=300)
    outline_sections: list[str] = Field(..., min_length=1, max_length=10)
    research_questions: list[str] = Field(..., min_length=1, max_length=10)


class WebSearchInput(BaseModel):
    query: str = Field(..., min_length=2, max_length=300)
    max_results: int = Field(default=5, ge=1, le=8)


class SourceItem(BaseModel):
    title: str
    url: str
    snippet: str = ""
    source: str = "web"


class SaveResearchReportInput(BaseModel):
    topic: str = Field(..., min_length=2, max_length=300)
    summary: str = Field(..., min_length=10, max_length=6000)
    outline: list[str] = Field(default_factory=list)
    questions: list[str] = Field(default_factory=list)
    key_findings: list[str] = Field(default_factory=list)
    sources: list[SourceItem] = Field(default_factory=list)
    search_used: bool = False


def build_research_tools(ctx: ToolRuntimeContext) -> list[StructuredTool]:
    def outline_research(
        topic: str,
        outline_sections: list[str],
        research_questions: list[str],
    ) -> dict:
        if err := ctx.ensure_allowed("outline_research"):
            return {"status": "error", "error": err}
        return {
            "status": "ok",
            "topic": topic.strip(),
            "outline": outline_sections,
            "research_questions": research_questions,
        }

    def web_search(query: str, max_results: int = 5) -> dict:
        if err := ctx.ensure_allowed("web_search"):
            return {"status": "error", "error": err}
        provider = get_search_provider()
        result = provider.search(query=query, max_results=max_results)
        if not result.available:
            return {
                "status": "unavailable",
                "provider": result.provider,
                "message": result.message,
                "results": [],
            }
        safe_hits = [
            {
                "title": hit.title,
                "url": hit.url,
                "snippet": wrap_untrusted_content("web_search", hit.snippet),
                "source": hit.source,
            }
            for hit in result.results
        ]
        ctx.record_action("web_search", f"Searched '{query}' ({len(safe_hits)} sources)")
        return {
            "status": "ok",
            "provider": result.provider,
            "message": result.message,
            "results": safe_hits,
        }

    def save_research_report(
        topic: str,
        summary: str,
        outline: list[str] | None = None,
        questions: list[str] | None = None,
        key_findings: list[str] | None = None,
        sources: list[SourceItem] | None = None,
        search_used: bool = False,
    ) -> dict:
        if err := ctx.ensure_allowed("save_research_report"):
            return {"status": "error", "error": err}
        serialized_sources = [
            s.model_dump() if isinstance(s, SourceItem) else dict(s)
            for s in (sources or [])
        ]
        report = ResearchReport(
            id=generate_id("res"),
            user_id=ctx.user.id,
            topic=topic.strip(),
            summary=summary.strip(),
            outline=outline or [],
            questions=questions or [],
            key_findings=key_findings or [],
            sources=serialized_sources,
            search_used=search_used,
            saved=True,
            created_at=utc_now(),
        )
        ctx.db.add(report)
        log_user_activity(
            ctx.db,
            user_id=ctx.user.id,
            activity_type="research_session",
            description=f"Saved research report: {report.topic}",
            metadata={
                "title": f"Saved research report: {report.topic}",
                "report_id": report.id,
                "route": "/research",
            },
        )
        ctx.db.commit()
        ctx.db.refresh(report)
        ctx.record_action("research_saved", f"Saved report: {report.topic}", report.id)
        return {"status": "ok", "report_id": report.id, "topic": report.topic}

    tools = [
        StructuredTool.from_function(
            func=outline_research,
            name="outline_research",
            description="Create a structured research outline and key research questions for a topic.",
            args_schema=OutlineResearchInput,
        ),
        StructuredTool.from_function(
            func=web_search,
            name="web_search",
            description="Search the web using the configured search provider. Reports honestly if unconfigured.",
            args_schema=WebSearchInput,
        ),
        StructuredTool.from_function(
            func=save_research_report,
            name="save_research_report",
            description="Persist a summarized research report with verified sources (never fabricate URLs).",
            args_schema=SaveResearchReportInput,
        ),
    ]
    return [t for t in tools if t.name in ctx.allowed_tools]
