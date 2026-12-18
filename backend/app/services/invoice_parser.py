
import re
from datetime import date
from decimal import Decimal, InvalidOperation


def _find_date(text: str, label_pattern: str):
    match = re.search(
        rf"(?:{label_pattern})\s*[:#-]?\s*"
        r"(\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{4}-\d{1,2}-\d{1,2})",
        text,
        re.IGNORECASE,
    )
    if not match:
        return None
    raw = match.group(1)
    try:
        if re.match(r"^\d{4}-", raw):
            year, month, day = map(int, raw.split("-"))
        else:
            day, month, year = map(int, re.split(r"[/-]", raw))
            if year < 100:
                year += 2000
        return date(year, month, day)
    except (ValueError, TypeError):
        return None


def _find_amount(text: str, label_pattern: str):
    # Accept currency codes/symbols between the label and amount, and
    # amounts with or without decimal places.
    match = re.search(
        rf"(?:{label_pattern})\s*[:=-]?\s*"
        r"(?:(?:INR|USD|EUR|GBP|₹|\$|€|£)\s*)?"
        r"([0-9][0-9,]*(?:\.\d{1,2})?)",
        text,
        re.IGNORECASE,
    )
    if not match:
        return None
    try:
        return Decimal(match.group(1).replace(",", ""))
    except InvalidOperation:
        return None


def extract_invoice_fields(text: str) -> dict:
    clean_text = (text or "").replace("\x00", " ").strip()
    upper_text = clean_text.upper()
    lines = [line.strip() for line in clean_text.splitlines() if line.strip()]

    rejection_phrases = [
        "THIS IS NOT A BILL", "NOT AN INVOICE",
        "STATEMENT OF SERVICES", "ITEMIZATION OF SERVICES",
    ]
    is_invoice_candidate = not any(p in upper_text for p in rejection_phrases)

    # OCR may join the heading and vendor onto one line:
    # "TAX INVOICE Westside Print and Copy Supplier address: ..."
    vendor_name = None
    for i, line in enumerate(lines[:8]):
        heading_match = re.search(r"\b(?:TAX\s+)?INVOICE\b", line, re.I)
        if heading_match:
            remainder = line[heading_match.end():].strip(" :-|")
            remainder = re.split(r"\b(?:supplier\s+address|invoice\s+number|invoice\s+date|due\s+date|bill\s+to)\b", remainder, maxsplit=1, flags=re.I)[0].strip(" :-|")
            if remainder:
                vendor_name = remainder
                break
            if i + 1 < len(lines):
                candidate = lines[i + 1]
                if not re.search(r"^(invoice\s*(?:number|date)|supplier address|bill to)", candidate, re.I):
                    vendor_name = candidate
                    break
    if not vendor_name:
        vendor_name = next(
            (line for line in lines[:8]
             if not re.search(r"^(?:tax\s+)?invoice\b", line, re.I)
             and not re.search(r"^(invoice\s*(?:number|date)|due\s*date|supplier address|bill to)", line, re.I)),
            None,
        )

    invoice_match = re.search(
        r"\binvoice\s*(?:number|no\.?|#|id)\s*[:#-]?\s*"
        r"([A-Z0-9][A-Z0-9/-]+)",
        clean_text, re.I,
    )
    invoice_date = _find_date(clean_text, r"\binvoice\s*date\b")
    due_date = _find_date(clean_text, r"\b(?:due\s*date|payment\s*due)\b")
    subtotal = _find_amount(clean_text, r"\bsubtotal\b")
    tax_amount = _find_amount(clean_text, r"\b(?:tax(?:\s*/\s*gst)?|gst|vat)\b")
    total_amount = _find_amount(
        clean_text,
        r"\b(?:grand\s*total|total\s*due|amount\s*due|invoice\s*total)\b",
    )

    # Detect common currency markers; default to INR only when none is stated.
    currency_match = re.search(r"\b(INR|USD|EUR|GBP)\b|₹|\$|€|£", clean_text, re.I)
    currency_token = currency_match.group(0).upper() if currency_match else "INR"
    currency = {"₹": "INR", "$": "USD", "€": "EUR", "£": "GBP"}.get(currency_token, currency_token)

    flags = []
    if not is_invoice_candidate:
        flags.append("Document does not appear to be a payable invoice.")
    if not invoice_match:
        flags.append("Invoice number could not be identified.")
    if not invoice_date:
        flags.append("Invoice date could not be identified.")
    if total_amount is None:
        flags.append("Explicit invoice total could not be identified.")

    return {
        "document_type": "invoice_candidate" if is_invoice_candidate else "non_invoice_document",
        "vendor_name": vendor_name,
        "invoice_number": invoice_match.group(1) if invoice_match else None,
        "invoice_date": invoice_date,
        "due_date": due_date,
        "subtotal": subtotal,
        "tax_amount": tax_amount,
        "total_amount": total_amount,
        "currency": currency,
        "needs_human_review": bool(flags),
        "review_reasons": flags,
    }
