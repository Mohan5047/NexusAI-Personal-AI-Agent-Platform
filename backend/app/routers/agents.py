"""Specialized AI agent profile endpoints."""

from fastapi import APIRouter, HTTPException, status

from app.db.seed import DEMO_AGENTS
from app.schemas import AgentProfile

router = APIRouter(prefix="/agents", tags=["AI Agents"])


@router.get("", response_model=list[AgentProfile])
def list_agents() -> list[AgentProfile]:
    return [AgentProfile(**agent) for agent in DEMO_AGENTS]


@router.get("/{agent_id}", response_model=AgentProfile)
def get_agent(agent_id: str) -> AgentProfile:
    for agent in DEMO_AGENTS:
        if agent["id"] == agent_id or agent["slug"] == agent_id:
            return AgentProfile(**agent)
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Agent not found")
