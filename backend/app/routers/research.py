"""Research workspace report generation and history endpoints."""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models import ResearchReportModel, utc_now
from app.routers.serializers import serialize_research
from app.schemas import ResearchCreateRequest, ResearchReportOut
from app.services.activity import generate_id, record_activity
from app.services.research_service import synthesize_research_report

router = APIRouter(prefix="/research", tags=["Research"])


@router.get("", response_model=list[ResearchReportOut])
def list_reports(
    saved_only: bool = Query(default=False, alias="savedOnly"),
    db: Session = Depends(get_db),
) -> list[ResearchReportOut]:
    query = db.query(ResearchReportModel)
    if saved_only:
        query = query.filter(ResearchReportModel.saved.is_(True))
    rows = query.order_by(ResearchReportModel.created_at.desc()).all()
    return [serialize_research(row) for row in rows]


@router.get("/{report_id}", response_model=ResearchReportOut)
def get_report(report_id: str, db: Session = Depends(get_db)) -> ResearchReportOut:
    report = db.get(ResearchReportModel, report_id)
    if not report:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Research report not found")
    return serialize_research(report)


@router.post("", response_model=ResearchReportOut, status_code=status.HTTP_201_CREATED)
def run_research(
    payload: ResearchCreateRequest, db: Session = Depends(get_db)
) -> ResearchReportOut:
    generated = synthesize_research_report(payload.topic)
    report = ResearchReportModel(
        id=generate_id("res"),
        topic=generated["topic"],
        summary=generated["summary"],
        key_findings=generated["key_findings"],
        recommendations=generated["recommendations"],
        sources=generated["sources"],
        saved=False,
        is_simulated=True,
        created_at=utc_now(),
    )
    db.add(report)
    record_activity(
        db,
        event_type="research_session",
        title="Generated simulated research brief",
        description=report.topic,
        route="/research",
    )
    db.commit()
    db.refresh(report)
    return serialize_research(report)


@router.patch("/{report_id}/save", response_model=ResearchReportOut)
def toggle_save_report(report_id: str, db: Session = Depends(get_db)) -> ResearchReportOut:
    report = db.get(ResearchReportModel, report_id)
    if not report:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Research report not found")
    report.saved = not report.saved
    db.commit()
    db.refresh(report)
    return serialize_research(report)


@router.delete("/{report_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_report(report_id: str, db: Session = Depends(get_db)) -> None:
    report = db.get(ResearchReportModel, report_id)
    if not report:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Research report not found")
    db.delete(report)
    db.commit()
