from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from typing import Optional
from database.connection import get_db
from service.dashboard_service import get_dashboard_data
from repo.ai_usage_repo import get_total_usage, get_daily_usage, get_monthly_usage

router = APIRouter()


@router.get("/dashboard")
def dashboard(
    time: str = Query("month"),
    start: Optional[str] = Query(None),
    end: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    return get_dashboard_data(db, time_filter=time, start=start, end=end)


@router.get("/ai-cost")
def ai_cost(db: Session = Depends(get_db)):
    return get_total_usage(db)


@router.get("/ai-cost/daily")
def ai_cost_daily(days: int = Query(30), db: Session = Depends(get_db)):
    return get_daily_usage(db, days=days)


@router.get("/ai-cost/monthly")
def ai_cost_monthly(months: int = Query(12), db: Session = Depends(get_db)):
    return get_monthly_usage(db, months=months)
