"""
Backfill script: generates realistic data from Jan 1 2025 → Apr 29 2026.
Clears existing revenue_summary, orders, order_items, payments, expenses,
attendance, payroll then inserts fresh comprehensive data.
Run from the backend directory:
    python backfill_data.py
"""

import sys, os
sys.path.insert(0, os.path.dirname(__file__))

from datetime import date, datetime, timedelta
import random
from database.connection import SessionLocal, engine
from database import models

random.seed(42)

def date_range(start: date, end: date):
    d = start
    while d <= end:
        yield d
        d += timedelta(days=1)

# Seasonal multiplier — higher in summer and holiday months
SEASONAL = {
    1:  0.85,  # Jan — post-holiday dip
    2:  0.88,
    3:  0.93,
    4:  0.95,
    5:  1.00,
    6:  1.05,
    7:  1.10,  # Summer peak
    8:  1.08,
    9:  1.00,
    10: 1.02,
    11: 1.12,  # Pre-holiday
    12: 1.20,  # Holiday peak
}

def seasonal_revenue(d: date, base_min=4000, base_max=9000):
    mult = SEASONAL[d.month]
    # Slight weekly pattern: weekends are busier
    if d.weekday() >= 5:
        mult *= 1.15
    return round(random.uniform(base_min * mult, base_max * mult), 2)

def run():
    db = SessionLocal()
    try:
        START = date(2025, 1, 1)
        END   = date(2026, 4, 29)

        # ── Load existing reference data ──────────────────────────────────────
        branch = db.query(models.Branch).first()
        if not branch:
            print("❌  No branches found — run the main seed first.")
            return

        products  = db.query(models.Product).all()
        customers = db.query(models.Customer).all()
        employees = db.query(models.Employee).all()
        if not products or not customers or not employees:
            print("❌  Products / customers / employees missing — run the main seed first.")
            return

        cashiers = [e for e in employees if e.role in ("Cashier", "Sales Supervisor")] or employees[:3]

        # ── Wipe existing time-series data ────────────────────────────────────
        print("🗑  Clearing existing time-series data …")
        for tbl in [
            models.Payroll, models.Attendance,
            models.Payment, models.OrderItem, models.Order,
            models.Expense, models.RevenueSummary,
        ]:
            db.query(tbl).delete()
        db.flush()
        print("   Done.")

        # ── Revenue Summary ───────────────────────────────────────────────────
        print("📊  Generating revenue_summary …")
        for d in date_range(START, END):
            gross = seasonal_revenue(d)
            net   = round(gross * random.uniform(0.90, 0.94), 2)
            cogs  = round(gross * random.uniform(0.52, 0.58), 2)
            db.add(models.RevenueSummary(
                date=d,
                branch_id=branch.id,
                gross_revenue=gross,
                net_revenue=net,
                total_orders=random.randint(25, 80),
                total_refunds=round(gross * random.uniform(0.01, 0.03), 2),
                cogs=cogs,
                gross_profit=round(gross - cogs, 2),
            ))
        db.flush()
        print("   Done.")

        # ── Orders + OrderItems + Payments ────────────────────────────────────
        print("🛒  Generating orders …")
        total_orders = 0
        for d in date_range(START, END):
            n_orders = random.randint(8, 25) if d.weekday() < 5 else random.randint(15, 35)
            for _ in range(n_orders):
                cust = random.choice(customers)
                emp  = random.choice(cashiers)
                hour = random.randint(8, 21)
                minute = random.randint(0, 59)
                created = datetime(d.year, d.month, d.day, hour, minute)

                order = models.Order(
                    customer_id=cust.id,
                    employee_id=emp.id,
                    branch_id=branch.id,
                    status=models.OrderStatus.completed,
                    created_at=created,
                )
                db.add(order)
                db.flush()

                total = 0.0
                for prod in random.sample(products, random.randint(1, 6)):
                    qty   = random.randint(1, 8)
                    price = prod.unit_price
                    db.add(models.OrderItem(
                        order_id=order.id,
                        product_id=prod.id,
                        quantity=qty,
                        unit_price=price,
                    ))
                    total += qty * price

                order.total_amount  = round(total, 2)
                order.tax_amount    = round(total * 0.08, 2)

                db.add(models.Payment(
                    order_id=order.id,
                    method=random.choice(list(models.PaymentMethod)),
                    amount=round(total * 1.08, 2),
                    status="success",
                    paid_at=created,
                ))
                total_orders += 1

        db.flush()
        print(f"   {total_orders} orders created.")

        # ── Expenses (monthly) ────────────────────────────────────────────────
        print("💸  Generating expenses …")
        exp_cats = {
            "rent":        (4500, 5000),
            "utilities":   (1800, 3000),
            "marketing":   (1500, 4000),
            "maintenance": (800,  2500),
            "salaries":    (28000, 35000),
        }
        m = START.replace(day=1)
        while m <= END:
            for cat, (lo, hi) in exp_cats.items():
                db.add(models.Expense(
                    branch_id=branch.id,
                    category=cat,
                    amount=round(random.uniform(lo, hi), 2),
                    description=f"{cat.capitalize()} — {m.strftime('%b %Y')}",
                    expense_date=m,
                ))
            m = (m.replace(day=28) + timedelta(days=4)).replace(day=1)
        db.flush()
        print("   Done.")

        # ── Attendance (all employees, every weekday) ─────────────────────────
        print("📅  Generating attendance …")
        for emp in employees:
            for d in date_range(START, END):
                if d.weekday() >= 5:
                    continue
                status = random.choices(
                    ["present", "absent", "late", "half_day"],
                    weights=[80, 5, 10, 5]
                )[0]
                db.add(models.Attendance(
                    employee_id=emp.id,
                    date=d,
                    status=status,
                ))
        db.flush()
        print("   Done.")

        # ── Payroll (monthly, all employees) ──────────────────────────────────
        print("💰  Generating payroll …")
        m = START.replace(day=1)
        while m <= END:
            for emp in employees:
                bonus    = round(random.uniform(0, 600), 2)
                deduct   = round(random.uniform(0, 250), 2)
                net      = round(emp.salary + bonus - deduct, 2)
                paid_at  = datetime(m.year, m.month, 28, 10, 0)
                db.add(models.Payroll(
                    employee_id=emp.id,
                    month=m.strftime("%Y-%m"),
                    base_salary=emp.salary,
                    bonus=bonus,
                    deductions=deduct,
                    net_pay=net,
                    paid_at=paid_at,
                ))
            m = (m.replace(day=28) + timedelta(days=4)).replace(day=1)
        db.flush()
        print("   Done.")

        db.commit()
        print("\n✅  Backfill complete!")
        print(f"   Revenue rows : {(END - START).days + 1}")
        print(f"   Order rows   : {total_orders}")

    except Exception as e:
        db.rollback()
        import traceback; traceback.print_exc()
        print(f"\n❌  Backfill failed: {e}")
    finally:
        db.close()

if __name__ == "__main__":
    run()
