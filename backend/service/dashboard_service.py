from datetime import date, timedelta
from sqlalchemy.orm import Session
from repo.dashboard_repo import get_revenue_kpi, get_trend_kpi, get_orders_kpi


def get_dashboard_data(db: Session, time_filter: str, start: str = None, end: str = None) -> dict:
    today = date.today()
    yesterday = today - timedelta(days=1)

    period_map = {
        "week": timedelta(days=7),
        "15-days": timedelta(days=15),
        "month": timedelta(days=30),
        "year": timedelta(days=365),
    }

    if time_filter == "custom" and start and end:
        since = date.fromisoformat(start)
        until = date.fromisoformat(end) + timedelta(days=1)   # inclusive end
    elif time_filter == "day":
        # Show exactly yesterday — the last complete day
        since = yesterday
        until = today   # exclusive upper bound (date < today)
    else:
        delta = period_map.get(time_filter, timedelta(days=30))
        since = today - delta
        until = None    # no upper bound — up to and including today

    return {
        "revenue": get_revenue_kpi(db, since, until),
        "trend": get_trend_kpi(db, since, until),
        "orders": get_orders_kpi(db, since, until),
    }
