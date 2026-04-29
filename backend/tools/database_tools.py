"""
Tool definitions passed to Claude + handler functions that execute DB queries.
Each tool maps 1-to-1: definition (sent to Claude) + handler (executes the query).
"""
from sqlalchemy.orm import Session
from sqlalchemy import func, desc
from datetime import date, timedelta
from database import models


# ─── Tool Definitions (sent to Claude API) ────────────────────────────────────

TOOL_DEFINITIONS = [
    {
        "name": "get_revenue_summary",
        "description": "Get revenue, profit, and sales summary for a given time period. Use for questions about total sales, revenue, profit, income. Use 'yesterday' when the user asks about yesterday's data.",
        "input_schema": {
            "type": "object",
            "properties": {
                "period": {
                    "type": "string",
                    "enum": ["yesterday", "today", "week", "month", "quarter", "year"],
                    "description": "Time period to summarize. Use 'yesterday' for previous day queries.",
                }
            },
            "required": ["period"],
        },
    },
    {
        "name": "get_top_products",
        "description": "Get best-selling or top revenue-generating products. Use for questions about popular products, top sellers, product performance.",
        "input_schema": {
            "type": "object",
            "properties": {
                "limit": {"type": "integer", "description": "Number of top products to return", "default": 5},
                "metric": {
                    "type": "string",
                    "enum": ["revenue", "quantity"],
                    "description": "Rank by revenue or quantity sold",
                },
            },
            "required": ["metric"],
        },
    },
    {
        "name": "get_inventory_status",
        "description": "Get current inventory levels. Use for questions about stock, inventory, low stock, out of stock.",
        "input_schema": {
            "type": "object",
            "properties": {
                "filter": {
                    "type": "string",
                    "enum": ["all", "low_stock", "out_of_stock"],
                    "description": "Filter inventory results",
                }
            },
            "required": ["filter"],
        },
    },
    {
        "name": "get_employee_summary",
        "description": "Get employee count, attendance, payroll, or department breakdown. Use for questions about staff, employees, workforce, attendance, payroll.",
        "input_schema": {
            "type": "object",
            "properties": {
                "info_type": {
                    "type": "string",
                    "enum": ["overview", "attendance", "payroll", "by_department"],
                    "description": "What employee information to retrieve",
                }
            },
            "required": ["info_type"],
        },
    },
    {
        "name": "get_customer_insights",
        "description": "Get customer count, segments, and order statistics. Use for questions about customers, buyers, consumer segments.",
        "input_schema": {
            "type": "object",
            "properties": {
                "breakdown": {
                    "type": "string",
                    "enum": ["overview", "by_segment", "top_customers"],
                    "description": "Type of customer data to retrieve",
                }
            },
            "required": ["breakdown"],
        },
    },
    {
        "name": "get_expense_breakdown",
        "description": "Get operational expenses by category. Use for questions about costs, expenses, spending, overheads.",
        "input_schema": {
            "type": "object",
            "properties": {
                "period": {
                    "type": "string",
                    "enum": ["month", "quarter", "year"],
                    "description": "Time period for expenses",
                }
            },
            "required": ["period"],
        },
    },
    {
        "name": "get_supplier_info",
        "description": "Get supplier list and purchase order history. Use for questions about suppliers, vendors, procurement.",
        "input_schema": {
            "type": "object",
            "properties": {},
            "required": [],
        },
    },
    {
        "name": "get_refund_summary",
        "description": "Get refund and return statistics. Use for questions about refunds, returns, customer complaints.",
        "input_schema": {
            "type": "object",
            "properties": {},
            "required": [],
        },
    },
]


# ─── Tool Handlers (execute queries and return dict results) ──────────────────

def handle_get_revenue_summary(db: Session, period: str) -> dict:
    today = date.today()
    yesterday = today - timedelta(days=1)

    period_map = {
        "yesterday": yesterday,
        "today":   today,
        "week":    today - timedelta(days=7),
        "month":   today - timedelta(days=30),
        "quarter": today - timedelta(days=90),
        "year":    today - timedelta(days=365),
    }
    since = period_map.get(period, today - timedelta(days=30))

    # For single-day periods (yesterday / today) use an exact date match
    if period in ("yesterday", "today"):
        rows = db.query(models.RevenueSummary).filter(models.RevenueSummary.date == since).all()
    else:
        rows = db.query(models.RevenueSummary).filter(models.RevenueSummary.date >= since).all()

    if not rows:
        return {"period": period, "message": "No revenue data found for this period"}

    total_gross = sum(r.gross_revenue for r in rows)
    total_net = sum(r.net_revenue for r in rows)
    total_profit = sum(r.gross_profit for r in rows)
    total_orders = sum(r.total_orders for r in rows)
    total_refunds = sum(r.total_refunds for r in rows)

    return {
        "period": period,
        "days_covered": len(rows),
        "gross_revenue": round(total_gross, 2),
        "net_revenue": round(total_net, 2),
        "gross_profit": round(total_profit, 2),
        "profit_margin_pct": round((total_profit / total_gross * 100) if total_gross else 0, 1),
        "total_orders": total_orders,
        "total_refunds": round(total_refunds, 2),
        "avg_order_value": round(total_gross / total_orders if total_orders else 0, 2),
    }


def handle_get_top_products(db: Session, metric: str, limit: int = 5) -> dict:
    if metric == "revenue":
        results = (
            db.query(
                models.Product.name,
                models.Product.sku,
                func.sum(models.OrderItem.quantity * models.OrderItem.unit_price).label("total_revenue"),
                func.sum(models.OrderItem.quantity).label("units_sold"),
            )
            .join(models.OrderItem, models.Product.id == models.OrderItem.product_id)
            .group_by(models.Product.id)
            .order_by(desc("total_revenue"))
            .limit(limit)
            .all()
        )
        return {
            "metric": "revenue",
            "top_products": [
                {"rank": i + 1, "name": r.name, "sku": r.sku, "total_revenue": round(r.total_revenue, 2), "units_sold": r.units_sold}
                for i, r in enumerate(results)
            ],
        }
    else:
        results = (
            db.query(
                models.Product.name,
                models.Product.sku,
                func.sum(models.OrderItem.quantity).label("units_sold"),
            )
            .join(models.OrderItem, models.Product.id == models.OrderItem.product_id)
            .group_by(models.Product.id)
            .order_by(desc("units_sold"))
            .limit(limit)
            .all()
        )
        return {
            "metric": "quantity",
            "top_products": [
                {"rank": i + 1, "name": r.name, "sku": r.sku, "units_sold": r.units_sold}
                for i, r in enumerate(results)
            ],
        }


def handle_get_inventory_status(db: Session, filter: str) -> dict:
    query = (
        db.query(
            models.Product.name,
            models.Product.sku,
            models.Inventory.quantity,
            models.Inventory.reorder_level,
        )
        .join(models.Inventory, models.Product.id == models.Inventory.product_id)
    )

    if filter == "low_stock":
        query = query.filter(models.Inventory.quantity <= models.Inventory.reorder_level, models.Inventory.quantity > 0)
    elif filter == "out_of_stock":
        query = query.filter(models.Inventory.quantity == 0)

    rows = query.all()
    items = [
        {
            "name": r.name,
            "sku": r.sku,
            "quantity": r.quantity,
            "reorder_level": r.reorder_level,
            "status": "out_of_stock" if r.quantity == 0 else ("low" if r.quantity <= r.reorder_level else "ok"),
        }
        for r in rows
    ]
    return {
        "filter": filter,
        "total_items": len(items),
        "items": items[:20],
    }


def handle_get_employee_summary(db: Session, info_type: str) -> dict:
    if info_type == "overview":
        total = db.query(models.Employee).filter(models.Employee.is_active == True).count()
        by_dept = (
            db.query(models.Department.name, func.count(models.Employee.id).label("count"))
            .join(models.Employee, models.Department.id == models.Employee.department_id)
            .group_by(models.Department.name)
            .all()
        )
        return {
            "total_active_employees": total,
            "by_department": [{"department": r.name, "count": r.count} for r in by_dept],
        }

    elif info_type == "attendance":
        today = date.today()
        week_ago = today - timedelta(days=7)
        stats = (
            db.query(models.Attendance.status, func.count(models.Attendance.id).label("count"))
            .filter(models.Attendance.date >= week_ago)
            .group_by(models.Attendance.status)
            .all()
        )
        return {
            "period": "last_7_days",
            "attendance": [{"status": r.status, "count": r.count} for r in stats],
        }

    elif info_type == "payroll":
        latest_month = db.query(func.max(models.Payroll.month)).scalar()
        rows = (
            db.query(
                models.Employee.name,
                models.Payroll.base_salary,
                models.Payroll.bonus,
                models.Payroll.deductions,
                models.Payroll.net_pay,
            )
            .join(models.Payroll, models.Employee.id == models.Payroll.employee_id)
            .filter(models.Payroll.month == latest_month)
            .all()
        )
        total_payroll = sum(r.net_pay for r in rows)
        return {
            "month": latest_month,
            "total_payroll": round(total_payroll, 2),
            "employees": [
                {"name": r.name, "base": r.base_salary, "bonus": r.bonus, "deductions": r.deductions, "net": r.net_pay}
                for r in rows
            ],
        }

    elif info_type == "by_department":
        rows = (
            db.query(models.Department.name, func.count(models.Employee.id).label("count"), func.avg(models.Employee.salary).label("avg_salary"))
            .join(models.Employee, models.Department.id == models.Employee.department_id)
            .group_by(models.Department.name)
            .all()
        )
        return {
            "departments": [
                {"name": r.name, "headcount": r.count, "avg_salary": round(r.avg_salary or 0, 2)}
                for r in rows
            ]
        }

    return {}


def handle_get_customer_insights(db: Session, breakdown: str) -> dict:
    if breakdown == "overview":
        total = db.query(models.Customer).count()
        total_orders = db.query(models.Order).filter(models.Order.status == models.OrderStatus.completed).count()
        total_revenue = db.query(func.sum(models.Order.total_amount)).filter(models.Order.status == models.OrderStatus.completed).scalar() or 0
        return {
            "total_customers": total,
            "total_completed_orders": total_orders,
            "total_revenue_from_orders": round(total_revenue, 2),
            "avg_order_value": round(total_revenue / total_orders if total_orders else 0, 2),
        }

    elif breakdown == "by_segment":
        rows = (
            db.query(models.Customer.segment, func.count(models.Customer.id).label("count"))
            .group_by(models.Customer.segment)
            .all()
        )
        return {"segments": [{"segment": r.segment, "count": r.count} for r in rows]}

    elif breakdown == "top_customers":
        rows = (
            db.query(
                models.Customer.name,
                models.Customer.segment,
                func.count(models.Order.id).label("order_count"),
                func.sum(models.Order.total_amount).label("total_spent"),
            )
            .join(models.Order, models.Customer.id == models.Order.customer_id)
            .filter(models.Order.status == models.OrderStatus.completed)
            .group_by(models.Customer.id)
            .order_by(desc("total_spent"))
            .limit(5)
            .all()
        )
        return {
            "top_customers": [
                {"name": r.name, "segment": r.segment, "orders": r.order_count, "total_spent": round(r.total_spent, 2)}
                for r in rows
            ]
        }

    return {}


def handle_get_expense_breakdown(db: Session, period: str) -> dict:
    today = date.today()
    period_map = {"month": 30, "quarter": 90, "year": 365}
    since = today - timedelta(days=period_map.get(period, 30))

    rows = (
        db.query(models.Expense.category, func.sum(models.Expense.amount).label("total"))
        .filter(models.Expense.expense_date >= since)
        .group_by(models.Expense.category)
        .all()
    )
    total = sum(r.total for r in rows)
    return {
        "period": period,
        "total_expenses": round(total, 2),
        "by_category": [{"category": r.category, "amount": round(r.total, 2)} for r in rows],
    }


def handle_get_supplier_info(db: Session) -> dict:
    suppliers = db.query(models.Supplier).all()
    po_count = (
        db.query(models.PurchaseOrder.supplier_id, func.count(models.PurchaseOrder.id).label("po_count"), func.sum(models.PurchaseOrder.total_amount).label("total_spent"))
        .group_by(models.PurchaseOrder.supplier_id)
        .all()
    )
    po_map = {r.supplier_id: {"po_count": r.po_count, "total_spent": round(r.total_spent or 0, 2)} for r in po_count}
    return {
        "suppliers": [
            {
                "name": s.name,
                "contact": s.contact_person,
                "rating": s.rating,
                **po_map.get(s.id, {"po_count": 0, "total_spent": 0.0}),
            }
            for s in suppliers
        ]
    }


def handle_get_refund_summary(db: Session) -> dict:
    total_refunds = db.query(models.Refund).count()
    total_amount = db.query(func.sum(models.Refund.amount)).scalar() or 0
    return_items = db.query(models.ReturnItem).all()
    conditions = {}
    for item in return_items:
        conditions[item.condition.value] = conditions.get(item.condition.value, 0) + 1
    return {
        "total_refunds": total_refunds,
        "total_refund_amount": round(total_amount, 2),
        "return_conditions": conditions,
    }


# ─── Dispatcher: routes tool name → handler ───────────────────────────────────

def execute_tool(tool_name: str, tool_input: dict, db: Session) -> dict:
    handlers = {
        "get_revenue_summary": lambda: handle_get_revenue_summary(db, **tool_input),
        "get_top_products": lambda: handle_get_top_products(db, **tool_input),
        "get_inventory_status": lambda: handle_get_inventory_status(db, **tool_input),
        "get_employee_summary": lambda: handle_get_employee_summary(db, **tool_input),
        "get_customer_insights": lambda: handle_get_customer_insights(db, **tool_input),
        "get_expense_breakdown": lambda: handle_get_expense_breakdown(db, **tool_input),
        "get_supplier_info": lambda: handle_get_supplier_info(db),
        "get_refund_summary": lambda: handle_get_refund_summary(db),
    }
    handler = handlers.get(tool_name)
    if not handler:
        return {"error": f"Unknown tool: {tool_name}"}
    return handler()
