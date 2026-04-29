from sqlalchemy import (
    Column, Integer, String, Float, Boolean, DateTime, Date,
    Text, ForeignKey, Enum, JSON
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database.connection import Base
import enum


# ─── Enums ────────────────────────────────────────────────────────────────────

class OrderStatus(str, enum.Enum):
    pending = "pending"
    completed = "completed"
    cancelled = "cancelled"
    refunded = "refunded"

class PaymentMethod(str, enum.Enum):
    cash = "cash"
    card = "card"
    online = "online"

class TransferStatus(str, enum.Enum):
    pending = "pending"
    in_transit = "in_transit"
    completed = "completed"

class LeaveStatus(str, enum.Enum):
    pending = "pending"
    approved = "approved"
    rejected = "rejected"

class ReturnCondition(str, enum.Enum):
    resellable = "resellable"
    damaged = "damaged"
    expired = "expired"


# ─── MODULE 1: Product & Inventory (4 tables) ─────────────────────────────────

class Branch(Base):
    __tablename__ = "branches"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    location = Column(String(200))
    manager_id = Column(Integer, ForeignKey("employees.id"), nullable=True)
    phone = Column(String(20))
    created_at = Column(DateTime, default=func.now())

    employees = relationship("Employee", back_populates="branch", foreign_keys="Employee.branch_id")


class Category(Base):
    __tablename__ = "categories"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False, unique=True)
    description = Column(Text)
    products = relationship("Product", back_populates="category")


class Product(Base):
    __tablename__ = "products"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False)
    sku = Column(String(50), unique=True, nullable=False)
    category_id = Column(Integer, ForeignKey("categories.id"))
    unit_price = Column(Float, nullable=False)
    cost_price = Column(Float, nullable=False)
    unit = Column(String(20), default="piece")
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=func.now())

    category = relationship("Category", back_populates="products")
    inventory = relationship("Inventory", back_populates="product")
    order_items = relationship("OrderItem", back_populates="product")
    po_items = relationship("POItem", back_populates="product")
    return_items = relationship("ReturnItem", back_populates="product")


class Warehouse(Base):
    __tablename__ = "warehouses"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    location = Column(String(200))
    capacity = Column(Integer)
    branch_id = Column(Integer, ForeignKey("branches.id"))
    inventory = relationship("Inventory", back_populates="warehouse")


class Inventory(Base):
    __tablename__ = "inventory"
    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id"))
    warehouse_id = Column(Integer, ForeignKey("warehouses.id"))
    quantity = Column(Integer, default=0)
    reorder_level = Column(Integer, default=10)
    last_updated = Column(DateTime, default=func.now(), onupdate=func.now())

    product = relationship("Product", back_populates="inventory")
    warehouse = relationship("Warehouse", back_populates="inventory")


# ─── MODULE 2: Sales & Orders (4 tables) ──────────────────────────────────────

class Customer(Base):
    __tablename__ = "customers"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False)
    email = Column(String(200), unique=True)
    phone = Column(String(20))
    loyalty_points = Column(Integer, default=0)
    segment = Column(String(50), default="retail")  # retail, enterprise, wholesale
    created_at = Column(DateTime, default=func.now())

    orders = relationship("Order", back_populates="customer")


class Order(Base):
    __tablename__ = "orders"
    id = Column(Integer, primary_key=True, index=True)
    customer_id = Column(Integer, ForeignKey("customers.id"))
    employee_id = Column(Integer, ForeignKey("employees.id"))
    branch_id = Column(Integer, ForeignKey("branches.id"))
    status = Column(Enum(OrderStatus), default=OrderStatus.pending)
    total_amount = Column(Float, default=0.0)
    discount_amount = Column(Float, default=0.0)
    tax_amount = Column(Float, default=0.0)
    created_at = Column(DateTime, default=func.now())

    customer = relationship("Customer", back_populates="orders")
    items = relationship("OrderItem", back_populates="order")
    payment = relationship("Payment", back_populates="order", uselist=False)
    refund = relationship("Refund", back_populates="order", uselist=False)


class OrderItem(Base):
    __tablename__ = "order_items"
    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id"))
    product_id = Column(Integer, ForeignKey("products.id"))
    quantity = Column(Integer, nullable=False)
    unit_price = Column(Float, nullable=False)
    discount = Column(Float, default=0.0)

    order = relationship("Order", back_populates="items")
    product = relationship("Product", back_populates="order_items")


class Payment(Base):
    __tablename__ = "payments"
    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id"), unique=True)
    method = Column(Enum(PaymentMethod), default=PaymentMethod.cash)
    amount = Column(Float, nullable=False)
    status = Column(String(20), default="success")
    paid_at = Column(DateTime, default=func.now())

    order = relationship("Order", back_populates="payment")


# ─── MODULE 3: Importing & Purchasing (4 tables) ──────────────────────────────

class Supplier(Base):
    __tablename__ = "suppliers"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False)
    contact_person = Column(String(200))
    email = Column(String(200))
    phone = Column(String(20))
    address = Column(Text)
    rating = Column(Float, default=3.0)

    purchase_orders = relationship("PurchaseOrder", back_populates="supplier")


class PurchaseOrder(Base):
    __tablename__ = "purchase_orders"
    id = Column(Integer, primary_key=True, index=True)
    supplier_id = Column(Integer, ForeignKey("suppliers.id"))
    branch_id = Column(Integer, ForeignKey("branches.id"))
    status = Column(String(20), default="pending")  # pending, confirmed, received
    total_amount = Column(Float, default=0.0)
    expected_delivery = Column(Date)
    created_at = Column(DateTime, default=func.now())

    supplier = relationship("Supplier", back_populates="purchase_orders")
    items = relationship("POItem", back_populates="purchase_order")
    goods_received = relationship("GoodsReceived", back_populates="purchase_order", uselist=False)


class POItem(Base):
    __tablename__ = "po_items"
    id = Column(Integer, primary_key=True, index=True)
    purchase_order_id = Column(Integer, ForeignKey("purchase_orders.id"))
    product_id = Column(Integer, ForeignKey("products.id"))
    quantity = Column(Integer, nullable=False)
    unit_cost = Column(Float, nullable=False)

    purchase_order = relationship("PurchaseOrder", back_populates="items")
    product = relationship("Product", back_populates="po_items")


class GoodsReceived(Base):
    __tablename__ = "goods_received"
    id = Column(Integer, primary_key=True, index=True)
    purchase_order_id = Column(Integer, ForeignKey("purchase_orders.id"), unique=True)
    received_by = Column(Integer, ForeignKey("employees.id"))
    received_at = Column(DateTime, default=func.now())
    notes = Column(Text)

    purchase_order = relationship("PurchaseOrder", back_populates="goods_received")


# ─── MODULE 4: Exporting & Transfers (3 tables) ───────────────────────────────

class StockTransfer(Base):
    __tablename__ = "stock_transfers"
    id = Column(Integer, primary_key=True, index=True)
    from_warehouse_id = Column(Integer, ForeignKey("warehouses.id"))
    to_warehouse_id = Column(Integer, ForeignKey("warehouses.id"))
    product_id = Column(Integer, ForeignKey("products.id"))
    quantity = Column(Integer, nullable=False)
    status = Column(Enum(TransferStatus), default=TransferStatus.pending)
    initiated_by = Column(Integer, ForeignKey("employees.id"))
    created_at = Column(DateTime, default=func.now())


class ExportOrder(Base):
    __tablename__ = "export_orders"
    id = Column(Integer, primary_key=True, index=True)
    buyer_name = Column(String(200), nullable=False)
    buyer_contact = Column(String(200))
    branch_id = Column(Integer, ForeignKey("branches.id"))
    total_amount = Column(Float, default=0.0)
    status = Column(String(20), default="pending")
    created_at = Column(DateTime, default=func.now())

    items = relationship("ExportOrderItem", back_populates="export_order")


class ExportOrderItem(Base):
    __tablename__ = "export_order_items"
    id = Column(Integer, primary_key=True, index=True)
    export_order_id = Column(Integer, ForeignKey("export_orders.id"))
    product_id = Column(Integer, ForeignKey("products.id"))
    quantity = Column(Integer, nullable=False)
    unit_price = Column(Float, nullable=False)

    export_order = relationship("ExportOrder", back_populates="items")


# ─── MODULE 5: Revenue & Finance (3 tables) ───────────────────────────────────

class RevenueSummary(Base):
    __tablename__ = "revenue_summary"
    id = Column(Integer, primary_key=True, index=True)
    date = Column(Date, nullable=False, unique=True)
    branch_id = Column(Integer, ForeignKey("branches.id"))
    gross_revenue = Column(Float, default=0.0)
    net_revenue = Column(Float, default=0.0)
    total_orders = Column(Integer, default=0)
    total_refunds = Column(Float, default=0.0)
    cogs = Column(Float, default=0.0)
    gross_profit = Column(Float, default=0.0)


class Expense(Base):
    __tablename__ = "expenses"
    id = Column(Integer, primary_key=True, index=True)
    branch_id = Column(Integer, ForeignKey("branches.id"))
    category = Column(String(100))  # rent, utilities, salaries, marketing
    amount = Column(Float, nullable=False)
    description = Column(Text)
    expense_date = Column(Date, nullable=False)
    created_at = Column(DateTime, default=func.now())


class DiscountPromotion(Base):
    __tablename__ = "discounts_promotions"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False)
    discount_type = Column(String(20))  # percentage, fixed
    value = Column(Float, nullable=False)
    start_date = Column(Date)
    end_date = Column(Date)
    is_active = Column(Boolean, default=True)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=True)


# ─── MODULE 6: Refunds & Returns (2 tables) ───────────────────────────────────

class Refund(Base):
    __tablename__ = "refunds"
    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id"), unique=True)
    amount = Column(Float, nullable=False)
    reason = Column(Text)
    processed_by = Column(Integer, ForeignKey("employees.id"))
    refunded_at = Column(DateTime, default=func.now())

    order = relationship("Order", back_populates="refund")
    return_items = relationship("ReturnItem", back_populates="refund")


class ReturnItem(Base):
    __tablename__ = "return_items"
    id = Column(Integer, primary_key=True, index=True)
    refund_id = Column(Integer, ForeignKey("refunds.id"))
    product_id = Column(Integer, ForeignKey("products.id"))
    quantity = Column(Integer, nullable=False)
    condition = Column(Enum(ReturnCondition), default=ReturnCondition.resellable)
    restocked = Column(Boolean, default=False)

    refund = relationship("Refund", back_populates="return_items")
    product = relationship("Product", back_populates="return_items")


# ─── MODULE 7: Employee Management (5 tables) ─────────────────────────────────

class Department(Base):
    __tablename__ = "departments"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False, unique=True)
    description = Column(Text)
    employees = relationship("Employee", back_populates="department")


class Employee(Base):
    __tablename__ = "employees"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False)
    email = Column(String(200), unique=True)
    phone = Column(String(20))
    role = Column(String(100))
    department_id = Column(Integer, ForeignKey("departments.id"))
    branch_id = Column(Integer, ForeignKey("branches.id"))
    manager_id = Column(Integer, ForeignKey("employees.id"), nullable=True)
    salary = Column(Float)
    hire_date = Column(Date)
    is_active = Column(Boolean, default=True)

    department = relationship("Department", back_populates="employees")
    branch = relationship("Branch", back_populates="employees", foreign_keys=[branch_id])
    subordinates = relationship("Employee", backref="manager", remote_side=[id], foreign_keys=[manager_id])
    attendance = relationship("Attendance", back_populates="employee")
    payroll = relationship("Payroll", back_populates="employee")
    leave_requests = relationship("LeaveRequest", back_populates="employee")


class Attendance(Base):
    __tablename__ = "attendance"
    id = Column(Integer, primary_key=True, index=True)
    employee_id = Column(Integer, ForeignKey("employees.id"))
    date = Column(Date, nullable=False)
    check_in = Column(DateTime)
    check_out = Column(DateTime)
    status = Column(String(20), default="present")  # present, absent, late, half_day

    employee = relationship("Employee", back_populates="attendance")


class Payroll(Base):
    __tablename__ = "payroll"
    id = Column(Integer, primary_key=True, index=True)
    employee_id = Column(Integer, ForeignKey("employees.id"))
    month = Column(String(7))  # YYYY-MM
    base_salary = Column(Float)
    bonus = Column(Float, default=0.0)
    deductions = Column(Float, default=0.0)
    net_pay = Column(Float)
    paid_at = Column(DateTime)

    employee = relationship("Employee", back_populates="payroll")


class LeaveRequest(Base):
    __tablename__ = "leave_requests"
    id = Column(Integer, primary_key=True, index=True)
    employee_id = Column(Integer, ForeignKey("employees.id"))
    leave_type = Column(String(50))  # sick, annual, unpaid, maternity
    start_date = Column(Date)
    end_date = Column(Date)
    status = Column(Enum(LeaveStatus), default=LeaveStatus.pending)
    reason = Column(Text)
    created_at = Column(DateTime, default=func.now())

    employee = relationship("Employee", back_populates="leave_requests")


# ─── MODULE 8: Store & Audit (2 tables) ───────────────────────────────────────

class UserRole(Base):
    __tablename__ = "users_roles"
    id = Column(Integer, primary_key=True, index=True)
    employee_id = Column(Integer, ForeignKey("employees.id"), unique=True)
    role = Column(String(50), nullable=False)  # admin, manager, cashier, warehouse
    permissions = Column(JSON, default=list)
    created_at = Column(DateTime, default=func.now())


class AuditLog(Base):
    __tablename__ = "audit_logs"
    id = Column(Integer, primary_key=True, index=True)
    table_name = Column(String(100), nullable=False)
    action = Column(String(20), nullable=False)  # INSERT, UPDATE, DELETE
    record_id = Column(Integer)
    changed_by = Column(Integer, ForeignKey("employees.id"), nullable=True)
    old_values = Column(JSON)
    new_values = Column(JSON)
    timestamp = Column(DateTime, default=func.now())


# ─── Chat History (app-level) ─────────────────────────────────────────────────

class ChatHistory(Base):
    __tablename__ = "chat_history"
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(500))
    query = Column(Text, nullable=False)
    response = Column(Text, nullable=False)
    intent = Column(String(50))
    is_saved = Column(Boolean, default=False)
    created_at = Column(DateTime, default=func.now())


class AIUsage(Base):
    __tablename__ = "ai_usage"
    id = Column(Integer, primary_key=True, index=True)
    input_tokens = Column(Integer, default=0)
    output_tokens = Column(Integer, default=0)
    created_at = Column(DateTime, default=func.now())
