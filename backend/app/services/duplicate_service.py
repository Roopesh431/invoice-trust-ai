
from sqlalchemy import func
from app.models.invoice import Invoice


def find_duplicates(invoice, db):
    if not invoice.vendor_name or not invoice.invoice_number:
        return []

    duplicates = (
        db.query(Invoice)
        .filter(
            Invoice.id != invoice.id,
            func.lower(func.trim(Invoice.vendor_name))
            == invoice.vendor_name.strip().lower(),
            func.lower(func.trim(Invoice.invoice_number))
            == invoice.invoice_number.strip().lower()
        )
        .all()
    )

    results = []

    for duplicate in duplicates:
        same_amount = (
            invoice.total_amount is not None
            and duplicate.total_amount is not None
            and invoice.total_amount == duplicate.total_amount
        )

        results.append({
            "invoice_id": duplicate.id,
            "vendor_name": duplicate.vendor_name,
            "invoice_number": duplicate.invoice_number,
            "amount_matches": same_amount,
            "previous_filename": duplicate.original_filename
        })

    return results
