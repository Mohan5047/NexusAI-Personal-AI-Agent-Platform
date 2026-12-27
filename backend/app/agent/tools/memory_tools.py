"""LangChain-compatible memory tools with user isolation and approval gating on deletion."""

from typing import Literal

from langchain_core.tools import StructuredTool
from pydantic import BaseModel, Field

from app.agent.memory_retrieval import retrieve_relevant_memories
from app.agent.tools.context import ToolRuntimeContext
from app.schemas.memory import MemoryCreate
from app.services.memory_service import create_user_memory, get_user_memory, list_user_memories

MemoryCategory = Literal[
    "Personal Preferences",
    "Learning Goals",
    "Projects",
    "Work Habits",
]


class SearchMemoriesInput(BaseModel):
    query: str = Field(..., min_length=1, max_length=300, description="Keywords to search memories.")
    category: MemoryCategory | None = Field(default=None, description="Optional category filter.")
    limit: int = Field(default=5, ge=1, le=15)


class GetMemoriesInput(BaseModel):
    category: MemoryCategory | None = Field(default=None, description="Optional category filter.")


class AddMemoryInput(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    content: str = Field(..., min_length=1, max_length=2000)
    category: MemoryCategory = "Personal Preferences"
    tags: list[str] = Field(default_factory=list)


class DeleteMemoryInput(BaseModel):
    memory_id: str = Field(..., min_length=1, description="Exact ID of the memory to delete.")
    reason: str = Field(default="User requested memory deletion.")


def _serialize_memory(mem) -> dict:
    return {
        "id": mem.id,
        "title": mem.title,
        "content": mem.content,
        "category": mem.category,
        "tags": list(mem.tags or []),
    }


def build_memory_tools(ctx: ToolRuntimeContext) -> list[StructuredTool]:
    def search_memories(
        query: str,
        category: MemoryCategory | None = None,
        limit: int = 5,
    ) -> dict:
        if err := ctx.ensure_allowed("search_memories"):
            return {"status": "error", "error": err}
        rows = retrieve_relevant_memories(
            ctx.db,
            user_id=ctx.user.id,
            query=query,
            category=category,
            limit=limit,
        )
        return {"status": "ok", "count": len(rows), "memories": [_serialize_memory(m) for m in rows]}

    def get_memories(category: MemoryCategory | None = None) -> dict:
        if err := ctx.ensure_allowed("get_memories"):
            return {"status": "error", "error": err}
        rows = list_user_memories(ctx.db, user_id=ctx.user.id, category=category)
        return {
            "status": "ok",
            "count": len(rows),
            "memories": [_serialize_memory(m) for m in rows[:20]],
        }

    def add_memory(
        title: str,
        content: str,
        category: MemoryCategory = "Personal Preferences",
        tags: list[str] | None = None,
    ) -> dict:
        if err := ctx.ensure_allowed("add_memory"):
            return {"status": "error", "error": err}
        try:
            mem = create_user_memory(
                ctx.db,
                user_id=ctx.user.id,
                payload=MemoryCreate(
                    title=title,
                    content=content,
                    category=category,
                    tags=tags or [],
                ),
            )
            ctx.record_action("memory_created", f"Saved memory: {mem.title}", mem.id)
            return {"status": "ok", "memory": _serialize_memory(mem)}
        except Exception as exc:
            return {"status": "error", "error": str(exc)}

    def delete_memory(memory_id: str, reason: str = "User requested memory deletion.") -> dict:
        """HIGH IMPACT: Requires human approval before deleting a memory record."""
        if err := ctx.ensure_allowed("delete_memory"):
            return {"status": "error", "error": err}
        try:
            mem = get_user_memory(ctx.db, user_id=ctx.user.id, memory_id=memory_id)
        except Exception as exc:
            return {"status": "error", "error": getattr(exc, "detail", str(exc))}

        approval = ctx.queue_approval(
            action_name="delete_memory",
            target_resource=f"Memory: {mem.title}",
            target_id=mem.id,
            details={
                "memory_id": mem.id,
                "title": mem.title,
                "category": mem.category,
                "content_preview": mem.content[:180],
            },
            reason=reason,
        )
        return {
            "status": "awaiting_approval",
            "message": f"Deletion of memory '{mem.title}' requires your explicit confirmation.",
            "approval": approval,
        }

    tools = [
        StructuredTool.from_function(
            func=search_memories,
            name="search_memories",
            description="Search the authenticated user's saved memories by keyword and optional category.",
            args_schema=SearchMemoriesInput,
        ),
        StructuredTool.from_function(
            func=get_memories,
            name="get_memories",
            description="List saved memories for the user, optionally filtered by category.",
            args_schema=GetMemoriesInput,
        ),
        StructuredTool.from_function(
            func=add_memory,
            name="add_memory",
            description="Save a non-sensitive user preference, goal, project note, or work habit when requested.",
            args_schema=AddMemoryInput,
        ),
        StructuredTool.from_function(
            func=delete_memory,
            name="delete_memory",
            description="Request deletion of a memory record by memory_id. Requires explicit user approval.",
            args_schema=DeleteMemoryInput,
        ),
    ]
    return [t for t in tools if t.name in ctx.allowed_tools]
