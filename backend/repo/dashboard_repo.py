from sqlalchemy.orm import Session
from sqlalchemy import func
from datetime import date, timedelta, datetime
from typing import Optional
from database.models import RevenueSummary, Order, OrderItem, Product, Customer


def _revenue_query(db: Session, since: date, until: Optional[date]):
    q = db.query(RevenueSummary).filter(RevenueSummary.date >= since)
    if until:
        q = q.filter(RevenueSummary.date < until)
    return q


def get_revenue_kpi(db: Session, since: date, until: Optional[date] = None) -> dict:
    rows = _revenue_query(db, since, until).all()
    if not rows:
        return {"value": "$0", "trend": "0%", "data": []}

    total = sum(r.gross_revenue for r in rows)

    # Compare with previous same-length period
    period_days = ((until or date.today()) - since).days or 1
    prev_since = since - timedelta(days=period_days)
    prev_rows = db.query(RevenueSummary).filter(
        RevenueSummary.date >= prev_since,
        RevenueSummary.date < since,
    ).all()
    prev_total = sum(r.gross_revenue for r in prev_rows) if prev_rows else total

    pct = ((total - prev_total) / prev_total * 100) if prev_total else 0
    trend = f"+{pct:.1f}%" if pct >= 0 else f"{pct:.1f}%"

    chart_data = [{"value": round(r.gross_revenue)} for r in rows[-14:]]
    formatted = f"${total / 1_000_000:.2f}M" if total >= 1_000_000 else f"${total / 1_000:.1f}K"
    return {"value": formatted, "trend": trend, "data": chart_data}


def get_trend_kpi(db: Session, since: date, until: Optional[date] = None) -> dict:
    q = (
        db.query(RevenueSummary.date, RevenueSummary.gross_revenue)
        .filter(RevenueSummary.date >= since)
    )
    if until:
        q = q.filter(RevenueSummary.date < until)
    rows = q.order_by(RevenueSummary.date).all()

    if not rows:
        return {"status": "No Data", "description": "No trend data available", "data": []}

    values = [r.gross_revenue for r in rows]

    # Single-day view: compare against previous day instead of splitting
    if len(values) == 1:
        period_days = ((until or date.today()) - since).days or 1
        prev_since = since - timedelta(days=period_days)
        prev_rows = db.query(RevenueSummary.gross_revenue).filter(
            RevenueSummary.date >= prev_since,
            RevenueSummary.date < since,
        ).all()
        prev_avg = sum(r.gross_revenue for r in prev_rows) / len(prev_rows) if prev_rows else values[0]
        avg_first, avg_second = prev_avg, values[0]
    else:
        half = len(values) // 2
        avg_first  = sum(values[:half])       / max(half, 1)
        avg_second = sum(values[half:])       / max(len(values) - half, 1)

    if avg_second > avg_first * 1.03:
        status, description = "Bullish", "Revenue trending upward — strong growth momentum"
    elif avg_second < avg_first * 0.97:
        status, description = "Bearish", "Revenue declining — review pricing and promotions"
    else:
        status, description = "Stable", "Revenue holding steady across the period"

    chart_data = [{"value": round(v)} for v in values[-14:]]
    return {"status": status, "description": description, "data": chart_data}


def get_orders_kpi(db: Session, since: date, until: Optional[date] = None) -> dict:
    from database.models import OrderStatus

    since_dt = datetime.combine(since, datetime.min.time())
    until_dt = datetime.combine(until, datetime.min.time()) if until else None

    q = (
        db.query(
            func.date(Order.created_at).label("day"),
            func.count(Order.id).label("count"),
        )
        .filter(Order.created_at >= since_dt, Order.status == OrderStatus.completed)
    )
    if until_dt:
        q = q.filter(Order.created_at < until_dt)
    rows = q.group_by(func.date(Order.created_at)).order_by(func.date(Order.created_at)).all()

    total_orders = sum(r.count for r in rows)

    # Compare with previous same-length period
    period_days = ((until or date.today()) - since).days or 1
    prev_since_dt = datetime.combine(since - timedelta(days=period_days), datetime.min.time())
    prev_rows = (
        db.query(func.count(Order.id))
        .filter(
            Order.created_at >= prev_since_dt,
            Order.created_at < since_dt,
            Order.status == OrderStatus.completed,
        )
        .scalar() or 0
    )
    pct = ((total_orders - prev_rows) / prev_rows * 100) if prev_rows else 0
    trend = f"+{pct:.1f}%" if pct >= 0 else f"{pct:.1f}%"

    # Pending for the selected window
    pq = db.query(func.count(Order.id)).filter(
        Order.created_at >= since_dt,
        Order.status == OrderStatus.pending,
    )
    if until_dt:
        pq = pq.filter(Order.created_at < until_dt)
    pending = pq.scalar() or 0

    chart_data = [{"day": str(r.day), "value": r.count} for r in rows[-14:]]
    return {"total": total_orders, "pending": pending, "trend": trend, "data": chart_data}
