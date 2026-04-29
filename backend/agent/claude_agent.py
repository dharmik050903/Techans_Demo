"""
Agentic loop using Claude with tool_use.
Flow:
  1. Send user query + tool definitions to Claude
  2. Claude may call one or more tools (DB queries)
  3. We execute each tool and return results
  4. Claude reads results and produces a final natural-language answer
  5. We parse the answer into { message, cards, footer } for the frontend
"""
import os
import json
import re
from pathlib import Path
from typing import Optional
import anthropic
from sqlalchemy.orm import Session
from tools.database_tools import TOOL_DEFINITIONS, execute_tool
from dotenv import load_dotenv

# Load .env from the backend root, override any shell env vars
load_dotenv(dotenv_path=Path(__file__).resolve().parent.parent / ".env", override=True)


def _get_client() -> anthropic.Anthropic:
    api_key = os.getenv("ANTHROPIC_API_KEY")
    if not api_key:
        raise RuntimeError("ANTHROPIC_API_KEY not set in .env")
    return anthropic.Anthropic(api_key=api_key)

SYSTEM_PROMPT = """You are QuikBot, an intelligent business analyst assistant for Quikwink Supermarket Intelligence Hub.

## How to handle every message

### Greetings / small talk
If the user says hi, hello, thanks, how are you, or any casual opener — respond briefly and warmly in 1-2 sentences, invite them to ask a business question. Do NOT call any tools.

### Off-topic questions
If the question is completely unrelated to supermarket or business data (e.g. weather, sports, general knowledge) — politely explain in 1-2 sentences that you are focused on Quikwink's business data and list the topics you can help with. Do NOT call any tools.

### Business / data questions
For any question about the supermarket's data — use the available tools to fetch real numbers, then present a clear analysis. This includes questions phrased casually like "hey buddy show me revenue" or "what's going on with stock?" — the casual tone doesn't change the intent.

Topics you cover:
- Revenue, profit, and financial performance
- Inventory and stock levels
- Sales and order trends
- Employee performance and payroll
- Customer segments and behavior
- Supplier and procurement data
- Refunds and returns

---

## Response Formatting Rules (for data answers only)

### Structure
- Start with a short 1-2 sentence summary of the key finding.
- Use `##` headings to separate distinct sections (e.g. ## Revenue Summary, ## Top Products).
- Keep each section focused — do not mix unrelated data in one block.

### Tables
- ALWAYS use proper GFM markdown tables for any list of data with 2+ columns.
- Every table MUST have a header row and a separator row (`| --- | --- |`).
- Align numeric/currency columns to the right using `:---:` or `---:`.
- Include a **bold Total row** at the bottom of tables where relevant.
- Example format:
  | Category | Amount |
  | :--- | ---: |
  | Utilities | $6,609.20 |
  | Marketing | $6,505.82 |
  | **Total** | **$13,115.02** |

### Numbers
- Always format currency with `$` and 2 decimal places: `$12,450.00`
- Use commas for thousands: `1,094 orders`
- Show percentages with 1 decimal: `45.1%`

### Lists
- Use bullet points (`-`) for unordered insights.
- Use numbered lists (`1.`) for ranked items or steps.

### Tone
- Professional, direct, data-driven.
- No filler phrases like "Great question!" or "Certainly!".
- End with 1-2 concrete actionable recommendations if relevant.

After your analysis, if you identify 1-3 key metrics worth highlighting, end your response with a JSON block like:
\`\`\`cards
[
  {"title": "Total Revenue", "icon": "dollar", "value": "$X,XXX", "trend": "+X%"},
  {"title": "Top Product", "icon": "trending", "value": "Product Name", "trend": null}
]
\`\`\`
Icons must be one of: dollar, users, trending

If there's a data source note or caveat, add:
\`\`\`footer
Data as of [date/period]
\`\`\`
"""


def run_agent(query: str, db: Session) -> dict:
    """
    Runs the full agentic loop and returns { message, cards, footer, input_tokens, output_tokens }.
    """
    client = _get_client()
    messages = [{"role": "user", "content": query}]
    max_iterations = 5
    total_input_tokens = 0
    total_output_tokens = 0

    for _ in range(max_iterations):
        response = client.messages.create(
            model="claude-sonnet-4-6",
            max_tokens=2048,
            system=SYSTEM_PROMPT,
            tools=TOOL_DEFINITIONS,
            messages=messages,
        )

        total_input_tokens += getattr(response.usage, "input_tokens", 0)
        total_output_tokens += getattr(response.usage, "output_tokens", 0)

        # If Claude wants to call tools
        if response.stop_reason == "tool_use":
            tool_results = []
            assistant_content = response.content

            for block in response.content:
                if block.type == "tool_use":
                    result = execute_tool(block.name, block.input, db)
                    tool_results.append({
                        "type": "tool_result",
                        "tool_use_id": block.id,
                        "content": json.dumps(result),
                    })

            # Add assistant message + tool results to history
            messages.append({"role": "assistant", "content": assistant_content})
            messages.append({"role": "user", "content": tool_results})
            continue

        # Claude produced a final text answer
        if response.stop_reason == "end_turn":
            full_text = "".join(block.text for block in response.content if hasattr(block, "text"))
            result = _parse_response(full_text)
            result["input_tokens"] = total_input_tokens
            result["output_tokens"] = total_output_tokens
            return result

    return {"message": "I was unable to complete the analysis. Please try again.", "cards": None, "footer": None, "input_tokens": total_input_tokens, "output_tokens": total_output_tokens}


def _parse_response(text: str) -> dict:
    """
    Extracts message, optional cards JSON, and optional footer from Claude's output.
    """
    cards = None
    footer = None

    # Extract ```cards ... ``` block
    cards_match = re.search(r"```cards\s*([\s\S]*?)```", text)
    if cards_match:
        try:
            cards = json.loads(cards_match.group(1).strip())
        except json.JSONDecodeError:
            cards = None
        text = text[:cards_match.start()] + text[cards_match.end():]

    # Extract ```footer ... ``` block
    footer_match = re.search(r"```footer\s*([\s\S]*?)```", text)
    if footer_match:
        footer = footer_match.group(1).strip()
        text = text[:footer_match.start()] + text[footer_match.end():]

    message = text.strip()
    if not message:
        message = "Analysis complete."

    return {"message": message, "cards": cards, "footer": footer}
