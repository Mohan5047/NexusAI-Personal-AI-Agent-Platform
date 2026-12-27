"""Structured planning tool (never creates tasks without explicit user request)."""

from langchain_core.tools import StructuredTool
from pydantic import BaseModel, Field

from app.agent.tools.context import ToolRuntimeContext
from app.database.base import utc_now
from app.utils.id import generate_id


class PlanStepInput(BaseModel):
    title: str = Field(..., min_length=1, max_length=160)
    description: str = Field(..., min_length=1, max_length=600)


class CreatePlanInput(BaseModel):
    objective: str = Field(..., min_length=2, max_length=300, description="Goal to decompose.")
    steps: list[PlanStepInput] = Field(
        ..., min_length=1, max_length=12, description="Ordered actionable steps."
    )


def build_planning_tools(ctx: ToolRuntimeContext) -> list[StructuredTool]:
    def create_structured_plan(objective: str, steps: list[PlanStepInput]) -> dict:
        if err := ctx.ensure_allowed("create_structured_plan"):
            return {"status": "error", "error": err}

        normalized_steps = []
        for idx, step in enumerate(steps, start=1):
            title = step.title if isinstance(step, PlanStepInput) else str(step["title"])
            description = (
                step.description if isinstance(step, PlanStepInput) else str(step["description"])
            )
            normalized_steps.append(
                {
                    "step_number": idx,
                    "title": title,
                    "description": description,
                    "status": "pending",
                    "result": None,
                }
            )

        plan = {
            "plan_id": generate_id("plan"),
            "objective": objective.strip(),
            "steps": normalized_steps,
            "status": "proposed",
            "created_at": utc_now().isoformat(),
        }
        ctx.record_action("plan_created", f"Created plan: {plan['objective']}", plan["plan_id"])
        return {"status": "ok", "plan": plan}

    tools = [
        StructuredTool.from_function(
            func=create_structured_plan,
            name="create_structured_plan",
            description=(
                "Create a structured multi-step plan (plan_id, objective, steps, status, created_at). "
                "Does NOT automatically create tasks; propose tasks to the user first."
            ),
            args_schema=CreatePlanInput,
        ),
    ]
    return [t for t in tools if t.name in ctx.allowed_tools]
