from datetime import date, datetime, timedelta
import random
from database.connection import SessionLocal
from database import models


def seed_database():
    db = SessionLocal()
    try:
        if db.query(models.Department).count() > 0:
            return  # Already seeded

        # ── Departments ──────────────────────────────────────────────────────
        depts = [
            models.Department(name="Management", description="Store management and admin"),
            models.Department(name="Sales", description="Cashiers and sales staff"),
            models.Department(name="Warehouse", description="Stock and logistics"),
            models.Department(name="Finance", description="Accounts and finance"),
            models.Department(name="HR", description="Human resources"),
        ]
        db.add_all(depts)
        db.flush()

        # ── Employees (no branch yet — added after branches) ──────────────
        employees = [
            models.Employee(name="Alice Johnson", email="alice@quikwink.com", role="Store Manager", department_id=depts[0].id, salary=6500, hire_date=date(2020, 3, 1)),
            models.Employee(name="Bob Smith", email="bob@quikwink.com", role="Cashier", department_id=depts[1].id, salary=3200, hire_date=date(2021, 6, 15)),
            models.Employee(name="Carol White", email="carol@quikwink.com", role="Warehouse Lead", department_id=depts[2].id, salary=4000, hire_date=date(2021, 1, 10)),
            models.Employee(name="David Lee", email="david@quikwink.com", role="Finance Officer", department_id=depts[3].id, salary=5000, hire_date=date(2019, 9, 5)),
            models.Employee(name="Emma Brown", email="emma@quikwink.com", role="HR Manager", department_id=depts[4].id, salary=5200, hire_date=date(2020, 7, 20)),
            models.Employee(name="Frank Miller", email="frank@quikwink.com", role="Cashier", department_id=depts[1].id, salary=3100, hire_date=date(2022, 2, 14)),
            models.Employee(name="Grace Kim", email="grace@quikwink.com", role="Stock Associate", department_id=depts[2].id, salary=3300, hire_date=date(2022, 5, 1)),
            models.Employee(name="Henry Davis", email="henry@quikwink.com", role="Sales Supervisor", department_id=depts[1].id, salary=4200, hire_date=date(2021, 11, 8)),
        ]
        db.add_all(employees)
        db.flush()

        # Set managers
        for emp in employees[1:]:
            emp.manager_id = employees[0].id

        # ── Branches ─────────────────────────────────────────────────────────
        branches = [
            models.Branch(name="Main Street Branch", location="123 Main St, Downtown", manager_id=employees[0].id, phone="555-0101"),
            models.Branch(name="Westside Branch", location="456 West Ave, Westside", manager_id=employees[0].id, phone="555-0202"),
        ]
        db.add_all(branches)
        db.flush()

        for emp in employees:
            emp.branch_id = branches[0].id

        # ── Warehouses ───────────────────────────────────────────────────────
        warehouses = [
            models.Warehouse(name="Main Warehouse", location="100 Industrial Rd", capacity=5000, branch_id=branches[0].id),
            models.Warehouse(name="West Warehouse", location="200 West Blvd", capacity=3000, branch_id=branches[1].id),
        ]
        db.add_all(warehouses)
        db.flush()

        # ── Categories ───────────────────────────────────────────────────────
        categories = [
            models.Category(name="Dairy & Eggs", description="Milk, cheese, eggs, butter"),
            models.Category(name="Bakery", description="Bread, pastries, cakes"),
            models.Category(name="Meat & Seafood", description="Fresh and frozen meats"),
            models.Category(name="Produce", description="Fresh fruits and vegetables"),
            models.Category(name="Beverages", description="Juices, sodas, coffee, tea"),
            models.Category(name="Dry Goods", description="Rice, pasta, cereals"),
            models.Category(name="Frozen Foods", description="Frozen meals and desserts"),
        ]
        db.add_all(categories)
        db.flush()

        # ── Products ─────────────────────────────────────────────────────────
        product_data = [
            ("Whole Milk 1L", "SKU-001", categories[0].id, 1.99, 1.20),
            ("Cheddar Cheese 250g", "SKU-002", categories[0].id, 4.49, 2.80),
            ("Free-Range Eggs 12pk", "SKU-003", categories[0].id, 3.99, 2.50),
            ("Butter 250g", "SKU-004", categories[0].id, 2.99, 1.80),
            ("White Bread", "SKU-005", categories[1].id, 2.49, 1.40),
            ("Sourdough Loaf", "SKU-006", categories[1].id, 4.99, 2.90),
            ("Chicken Breast 500g", "SKU-007", categories[2].id, 5.99, 3.80),
            ("Beef Mince 500g", "SKU-008", categories[2].id, 6.99, 4.50),
            ("Salmon Fillet 300g", "SKU-009", categories[2].id, 8.99, 5.80),
            ("Apples 1kg", "SKU-010", categories[3].id, 2.99, 1.60),
            ("Bananas 1kg", "SKU-011", categories[3].id, 1.49, 0.80),
            ("Tomatoes 500g", "SKU-012", categories[3].id, 1.99, 1.10),
            ("Potatoes 2kg", "SKU-013", categories[3].id, 2.49, 1.30),
            ("Orange Juice 1L", "SKU-014", categories[4].id, 3.49, 2.00),
            ("Coffee Beans 500g", "SKU-015", categories[4].id, 8.99, 5.50),
            ("Green Tea 50pk", "SKU-016", categories[4].id, 4.49, 2.60),
            ("Basmati Rice 2kg", "SKU-017", categories[5].id, 4.99, 2.90),
            ("Pasta Penne 500g", "SKU-018", categories[5].id, 1.79, 0.90),
            ("Frozen Pizza", "SKU-019", categories[6].id, 5.49, 3.20),
            ("Ice Cream 500ml", "SKU-020", categories[6].id, 3.99, 2.20),
        ]
        products = []
        for name, sku, cat_id, price, cost in product_data:
            p = models.Product(name=name, sku=sku, category_id=cat_id, unit_price=price, cost_price=cost)
            products.append(p)
        db.add_all(products)
        db.flush()

        # ── Inventory ────────────────────────────────────────────────────────
        for p in products:
            qty = random.randint(50, 300)
            db.add(models.Inventory(product_id=p.id, warehouse_id=warehouses[0].id, quantity=qty, reorder_level=20))

        # ── Customers ────────────────────────────────────────────────────────
        customer_names = [
            ("James Wilson", "james.w@email.com", "enterprise"),
            ("Sarah Connor", "sarah.c@email.com", "retail"),
            ("Mike Torres", "mike.t@email.com", "wholesale"),
            ("Linda Park", "linda.p@email.com", "retail"),
            ("Chris Evans", "chris.e@email.com", "retail"),
            ("Natalie Ross", "natalie.r@email.com", "enterprise"),
            ("Tom Hardy", "tom.h@email.com", "wholesale"),
            ("Emma Stone", "emma.s@email.com", "retail"),
            ("Ryan Cooper", "ryan.c@email.com", "retail"),
            ("Olivia Green", "olivia.g@email.com", "retail"),
        ]
        customers = []
        for name, email, seg in customer_names:
            c = models.Customer(name=name, email=email, segment=seg, loyalty_points=random.randint(0, 500))
            customers.append(c)
        db.add_all(customers)
        db.flush()

        # ── Orders + OrderItems + Payments (last 90 days) ────────────────────
        today = date.today()
        orders = []
        for i in range(120):
            order_date = today - timedelta(days=random.randint(0, 90))
            customer = random.choice(customers)
            employee = random.choice(employees[1:3])
            order = models.Order(
                customer_id=customer.id,
                employee_id=employee.id,
                branch_id=branches[0].id,
                status=models.OrderStatus.completed,
                created_at=datetime.combine(order_date, datetime.min.time()) + timedelta(hours=random.randint(8, 20)),
            )
            db.add(order)
            db.flush()

            total = 0.0
            num_items = random.randint(1, 5)
            for _ in range(num_items):
                product = random.choice(products)
                qty = random.randint(1, 10)
                price = product.unit_price
                item = models.OrderItem(order_id=order.id, product_id=product.id, quantity=qty, unit_price=price)
                db.add(item)
                total += qty * price

            order.total_amount = round(total, 2)
            order.tax_amount = round(total * 0.08, 2)

            payment = models.Payment(
                order_id=order.id,
                method=random.choice(list(models.PaymentMethod)),
                amount=round(total + total * 0.08, 2),
                status="success",
                paid_at=order.created_at,
            )
            db.add(payment)
            orders.append(order)

        # ── Suppliers ────────────────────────────────────────────────────────
        suppliers = [
            models.Supplier(name="FreshFarm Co.", contact_person="Tom Baker", email="tom@freshfarm.com", phone="555-1001", rating=4.5),
            models.Supplier(name="Metro Foods Ltd.", contact_person="Sue Clark", email="sue@metrofoods.com", phone="555-1002", rating=4.2),
            models.Supplier(name="Global Grains Inc.", contact_person="Mark West", email="mark@globalgrains.com", phone="555-1003", rating=3.8),
        ]
        db.add_all(suppliers)
        db.flush()

        # ── Purchase Orders ──────────────────────────────────────────────────
        for i in range(6):
            po = models.PurchaseOrder(
                supplier_id=random.choice(suppliers).id,
                branch_id=branches[0].id,
                status="received",
                expected_delivery=today - timedelta(days=random.randint(5, 30)),
                created_at=datetime.now() - timedelta(days=random.randint(10, 60)),
            )
            db.add(po)
            db.flush()
            total = 0.0
            for product in random.sample(products, 3):
                qty = random.randint(50, 200)
                cost = product.cost_price
                db.add(models.POItem(purchase_order_id=po.id, product_id=product.id, quantity=qty, unit_cost=cost))
                total += qty * cost
            po.total_amount = round(total, 2)

        # ── Revenue Summary (last 30 days) ───────────────────────────────────
        for i in range(30):
            rev_date = today - timedelta(days=i)
            gross = round(random.uniform(3000, 9000), 2)
            cogs = round(gross * 0.55, 2)
            db.add(models.RevenueSummary(
                date=rev_date,
                branch_id=branches[0].id,
                gross_revenue=gross,
                net_revenue=round(gross * 0.92, 2),
                total_orders=random.randint(20, 60),
                total_refunds=round(gross * 0.02, 2),
                cogs=cogs,
                gross_profit=round(gross - cogs, 2),
            ))

        # ── Expenses ─────────────────────────────────────────────────────────
        expense_categories = ["rent", "utilities", "marketing", "maintenance"]
        for i in range(12):
            exp_date = today.replace(day=1) - timedelta(days=i * 30)
            for cat in expense_categories:
                db.add(models.Expense(
                    branch_id=branches[0].id,
                    category=cat,
                    amount=round(random.uniform(500, 3000), 2),
                    description=f"{cat.capitalize()} expense",
                    expense_date=exp_date,
                ))

        # ── Attendance (last 30 days, all employees) ─────────────────────────
        for emp in employees:
            for i in range(30):
                att_date = today - timedelta(days=i)
                if att_date.weekday() < 5:  # Weekdays only
                    status = random.choices(["present", "absent", "late"], weights=[85, 5, 10])[0]
                    db.add(models.Attendance(
                        employee_id=emp.id,
                        date=att_date,
                        status=status,
                    ))

        # ── Payroll (last 3 months) ──────────────────────────────────────────
        for emp in employees:
            for m in range(3):
                month_str = (today.replace(day=1) - timedelta(days=m * 30)).strftime("%Y-%m")
                net = round(emp.salary + random.uniform(0, 500) - random.uniform(0, 200), 2)
                db.add(models.Payroll(
                    employee_id=emp.id,
                    month=month_str,
                    base_salary=emp.salary,
                    bonus=round(random.uniform(0, 500), 2),
                    deductions=round(random.uniform(0, 200), 2),
                    net_pay=net,
                    paid_at=datetime.now() - timedelta(days=m * 30),
                ))

        # ── User Roles ───────────────────────────────────────────────────────
        role_map = {
            employees[0].id: ("admin", ["all"]),
            employees[1].id: ("cashier", ["sales.read", "sales.write"]),
            employees[2].id: ("warehouse", ["inventory.read", "inventory.write"]),
            employees[3].id: ("finance", ["finance.read", "finance.write"]),
        }
        for emp_id, (role, perms) in role_map.items():
            db.add(models.UserRole(employee_id=emp_id, role=role, permissions=perms))

        db.commit()
        print("✅ Database seeded successfully.")
    except Exception as e:
        db.rollback()
        print(f"⚠️  Seed skipped or failed: {e}")
    finally:
        db.close()
