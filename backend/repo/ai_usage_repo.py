from sqlalchemy.orm import Session
from sqlalchemy import func, text
from database.models import AIUsage

# claude-sonnet-4-6 pricing (per million tokens)
INPUT_COST_PER_M = 3.00
OUTPUT_COST_PER_M = 15.00


def _calc_cost(input_tokens: int, output_tokens: int) -> float:
    return (input_tokens / 1_000_000) * INPUT_COST_PER_M + \
           (output_tokens / 1_000_000) * OUTPUT_COST_PER_M


def save_usage(db: Session, input_tokens: int, output_tokens: int) -> AIUsage:
    record = AIUsage(input_tokens=input_tokens, output_tokens=output_tokens)
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


def get_total_usage(db: Session) -> dict:
    row = db.query(
        func.coalesce(func.sum(AIUsage.input_tokens), 0).label("total_input"),
        func.coalesce(func.sum(AIUsage.output_tokens), 0).label("total_output"),
        func.count(AIUsage.id).label("total_calls"),
    ).one()

    total_input = int(row.total_input)
    total_output = int(row.total_output)
    total_tokens = total_input + total_output
    total_cost = _calc_cost(total_input, total_output)

    return {
        "total_tokens": total_tokens,
        "input_tokens": total_input,
        "output_tokens": total_output,
        "total_calls": int(row.total_calls),
        "total_cost_usd": round(total_cost, 6),
        "model": "claude-sonnet-4-6",
    }


def get_monthly_usage(db: Session, months: int = 12) -> list[dict]:
    """Returns per-month usage for the last `months` months, newest first."""
    rows = db.execute(
        text("""
            SELECT
                strftime('%Y-%m', created_at)   AS month,
                SUM(input_tokens)               AS input_tokens,
                SUM(output_tokens)              AS output_tokens,
                COUNT(*)                        AS calls
            FROM ai_usage
            WHERE created_at >= date('now', :offset)
            GROUP BY month
            ORDER BY month DESC
        """),
        {"offset": f"-{months} months"},
    ).fetchall()

    result = []
    for row in rows:
        inp = int(row.input_tokens or 0)
        out = int(row.output_tokens or 0)
        cost = _calc_cost(inp, out)
        result.append({
            "month": row.month,
            "input_tokens": inp,
            "output_tokens": out,
            "total_tokens": inp + out,
            "calls": int(row.calls),
            "cost_usd": round(cost, 6),
            "input_cost_usd": round((inp / 1_000_000) * INPUT_COST_PER_M, 6),
            "output_cost_usd": round((out / 1_000_000) * OUTPUT_COST_PER_M, 6),
        })
    return result


def get_daily_usage(db: Session, days: int = 30) -> list[dict]:
    """Returns per-day usage for the last `days` days, newest first."""
    rows = db.execute(
        text("""
            SELECT
                strftime('%Y-%m-%d', created_at) AS day,
                SUM(input_tokens)               AS input_tokens,
                SUM(output_tokens)              AS output_tokens,
                COUNT(*)                        AS calls
            FROM ai_usage
            WHERE created_at >= date('now', :offset)
            GROUP BY day
            ORDER BY day DESC
        """),
        {"offset": f"-{days} days"},
    ).fetchall()

    result = []
    for row in rows:
        inp = int(row.input_tokens or 0)
        out = int(row.output_tokens or 0)
        cost = _calc_cost(inp, out)
        result.append({
            "date": row.day,
            "input_tokens": inp,
            "output_tokens": out,
            "total_tokens": inp + out,
            "calls": int(row.calls),
            "cost_usd": round(cost, 6),
            "input_cost_usd": round((inp / 1_000_000) * INPUT_COST_PER_M, 6),
            "output_cost_usd": round((out / 1_000_000) * OUTPUT_COST_PER_M, 6),
        })
    return result
