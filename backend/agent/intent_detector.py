"""
Classifies user messages into three intents:
  - greeting    → social/small-talk messages
  - relative    → supermarket / business data questions
  - non_relative → off-topic questions unrelated to the system
"""

GREETING_KEYWORDS = {
    "hi", "hello", "hey", "howdy", "greetings", "good morning", "good afternoon",
    "good evening", "good night", "sup", "what's up", "whats up", "hiya", "yo",
    "namaste", "bonjour", "hola", "thanks", "thank you", "bye", "goodbye", "see you",
    "how are you", "how r u", "how do you do",
}

RELATIVE_KEYWORDS = {
    # Revenue & Finance
    "revenue", "sales", "profit", "income", "earnings", "turnover", "gross", "net",
    "financial", "finance", "money", "cash", "payment", "paid", "billing",
    # Inventory & Products
    "inventory", "stock", "product", "item", "sku", "category", "shelf", "warehouse",
    "reorder", "supply", "out of stock", "low stock", "storage",
    # Orders
    "order", "purchase", "transaction", "receipt", "invoice", "checkout", "basket", "cart",
    # Employees
    "employee", "staff", "worker", "team", "department", "payroll", "salary", "wage",
    "attendance", "leave", "absent", "hire", "workforce",
    # Customers
    "customer", "buyer", "client", "consumer", "loyalty", "segment",
    # Suppliers
    "supplier", "vendor", "procurement", "import", "deliver", "shipment", "po",
    # Store
    "branch", "store", "shop", "outlet", "location",
    # Refunds
    "refund", "return", "exchange", "complaint",
    # Analysis
    "report", "analysis", "analytics", "trend", "chart", "graph", "summary", "insight",
    "forecast", "performance", "kpi", "metric", "dashboard", "statistic",
    # Supermarket-specific
    "supermarket", "grocery", "retail", "market", "promotion", "discount",
    "unit price", "cost price", "selling price",
}


def detect_intent(message: str) -> str:
    """
    Returns 'greeting', 'relative', or 'non_relative'.

    Priority: relative > greeting > non_relative.

    A message like "hey buddy, show me last week's revenue" contains a business
    keyword so it should always be treated as 'relative', even if it starts with
    a casual opener like "hey".
    """
    text = message.lower().strip()
    words = text.split()

    # ── 1. Business / relative keywords take top priority ────────────────────
    # If ANY relative keyword is present, treat as a business query no matter
    # how casual the opener is (e.g. "hey buddy, show me revenue").
    for kw in RELATIVE_KEYWORDS:
        if kw in text:
            return "relative"

    # ── 2. Pure greetings (no business keywords found above) ─────────────────
    # Only treat as greeting when the message is short OR exactly / boundary
    # matches a greeting keyword and contains no business content.
    for kw in GREETING_KEYWORDS:
        # Exact match
        if text == kw:
            return "greeting"
        # Short message (≤ 6 words) that contains the keyword
        if len(words) <= 6 and kw in text:
            return "greeting"

    # ── 3. Everything else is off-topic ──────────────────────────────────────
    return "non_relative"
