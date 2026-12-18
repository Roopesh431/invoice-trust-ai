
from decimal import Decimal

def validate_invoice(invoice):
    issues = []
    checks = []

    # Reject documents that explicitly identify themselves as non-invoices
    text = (invoice.extracted_text or "").upper()

    if "THIS IS NOT A BILL" in text or "NOT AN INVOICE" in text:
        issues.append("Document is not identified as a payable invoice.")

    # Required field checks
    required_fields = {
        "Vendor name": invoice.vendor_name,
        "Invoice number": invoice.invoice_number,
        "Invoice date": invoice.invoice_date,
        "Total amount": invoice.total_amount
    }

    for field, value in required_fields.items():
        if value is None or value == "":
            issues.append(f"{field} is missing.")

    # Subtotal + tax = total
    if (
        invoice.subtotal is not None
        and invoice.tax_amount is not None
        and invoice.total_amount is not None
    ):
        calculated_total = (
            Decimal(str(invoice.subtotal))
            + Decimal(str(invoice.tax_amount))
        )

        difference = abs(
            calculated_total - Decimal(str(invoice.total_amount))
        )

        if difference <= Decimal("0.01"):
            checks.append("Subtotal and tax match the invoice total.")
        else:
            issues.append(
                f"Subtotal plus tax does not match total. "
                f"Expected {calculated_total}, found {invoice.total_amount}."
            )

    # Line item total validation
    if invoice.items:
        item_total = sum(
            (Decimal(str(item.amount)) for item in invoice.items),
            Decimal("0")
        )

        if invoice.subtotal is not None:
            difference = abs(
                item_total - Decimal(str(invoice.subtotal))
            )

            if difference <= Decimal("0.01"):
                checks.append("Line item amounts match the subtotal.")
            else:
                issues.append(
                    f"Line item total ({item_total}) "
                    f"does not match subtotal ({invoice.subtotal})."
                )

    return {
        "passed": len(issues) == 0,
        "checks": checks,
        "issues": issues
    }
