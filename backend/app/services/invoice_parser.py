
import re
from decimal import Decimal


def extract_invoice_fields(text: str) -> dict:
    clean_text = text.strip()
    upper_text = clean_text.upper()

    # Identify documents that are not actual invoices
    rejection_phrases = [
        "THIS IS NOT A BILL",
        "NOT AN INVOICE",
        "STATEMENT OF SERVICES",
        "ITEMIZATION OF SERVICES"
    ]

    is_invoice_candidate = not any(
        phrase in upper_text for phrase in rejection_phrases
    )

    # Vendor name: initial heuristic, to be improved with more samples
    lines = [line.strip() for line in clean_text.splitlines() if line.strip()]
    vendor_name = lines[0] if lines else None

    # Invoice number
    invoice_match = re.search(
        r"(?:invoice\s*(?:number|no|#|id)\s*[:#-]?\s*)"
        r"([A-Z0-9][A-Z0-9/-]+)",
        clean_text,
        re.IGNORECASE
    )

    # Invoice date only; do not confuse it with statement or service date
    date_match = re.search(
        r"invoice\s*date\s*[:#-]?\s*"
        r"(\d{1,2}[/-]\d{1,2}[/-]\d{2,4})",
        clean_text,
        re.IGNORECASE
    )

    # Explicit invoice total / amount due only
    total_match = re.search(
        r"(?:grand\s*total|total\s*due|amount\s*due)"
        r"\s*[:$]?\s*\$?\s*([\d,]+\.\d{2})",
        clean_text,
        re.IGNORECASE
    )

    total_amount = (
        Decimal(total_match.group(1).replace(",", ""))
        if total_match else None
    )

    flags = []

    if not is_invoice_candidate:
        flags.append("Document does not appear to be a payable invoice.")

    if not invoice_match:
        flags.append("Invoice number could not be identified.")

    if not date_match:
        flags.append("Invoice date could not be identified.")

    if total_amount is None:
        flags.append("Explicit invoice total could not be identified.")

    return {
        "document_type": (
            "invoice_candidate" if is_invoice_candidate
            else "non_invoice_document"
        ),
        "vendor_name": vendor_name,
        "invoice_number": invoice_match.group(1) if invoice_match else None,
        "invoice_date": date_match.group(1) if date_match else None,
        "total_amount": total_amount,
        "needs_human_review": bool(flags),
        "review_reasons": flags
    }
