
from decimal import Decimal
from datetime import date

from fastapi import APIRouter, Depends, File, UploadFile, HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models.invoice import Invoice, InvoiceItem
from app.schemas.invoice import InvoiceCreate, InvoiceResponse, InvoiceApprovalRequest, InvoiceUpdate
from app.services.file_service import save_uploaded_file
from app.services.extraction_service import extract_document_text
from app.services.invoice_parser import extract_invoice_fields
from app.models.invoice import VerificationLog
from app.services.validation_service import validate_invoice
from app.services.duplicate_service import find_duplicates


router = APIRouter(
    prefix="/api/invoices",
    tags=["Invoices"]
)


@router.post(
    "/",
    response_model=InvoiceResponse,
    status_code=status.HTTP_201_CREATED
)
def create_invoice(
    invoice_data: InvoiceCreate,
    db: Session = Depends(get_db)
):
    invoice = Invoice(
        vendor_name=invoice_data.vendor_name,
        invoice_number=invoice_data.invoice_number,
        invoice_date=invoice_data.invoice_date,
        due_date=invoice_data.due_date,
        subtotal=invoice_data.subtotal,
        tax_amount=invoice_data.tax_amount,
        total_amount=invoice_data.total_amount,
        currency=invoice_data.currency,
        extraction_status="manual",
        verification_status="pending"
    )

    for item_data in invoice_data.items:
        item = InvoiceItem(**item_data.model_dump())
        invoice.items.append(item)

    db.add(invoice)
    db.flush()
    db.add(VerificationLog(
        invoice_id=invoice.id,
        check_type="invoice_created",
        status="created",
        message="Invoice record created manually."
    ))
    db.commit()
    db.refresh(invoice)

    return invoice


@router.post(
    "/upload",
    status_code=status.HTTP_201_CREATED
)
async def upload_invoice(
    file: UploadFile = File(...),
    db: Session = Depends(get_db)
):
    # Step 1: Save and validate uploaded file
    saved_file = await save_uploaded_file(file)

    # Step 2: Extract document text
    result = extract_document_text(saved_file["file_path"])

    # Step 3: Parse extracted text into structured fields
    parsed = extract_invoice_fields(result["text"])

    # Step 4: Determine review status
    needs_review = (
        not result["success"]
        or parsed["needs_human_review"]
    )

    # Step 5: Create database record
    invoice = Invoice(
        vendor_name=parsed["vendor_name"],
        invoice_number=parsed["invoice_number"],
        invoice_date=parsed.get("invoice_date"),
        due_date=parsed.get("due_date"),
        subtotal=parsed.get("subtotal"),
        tax_amount=parsed.get("tax_amount"),
        total_amount=parsed.get("total_amount"),
        currency=parsed.get("currency") or "INR",
        original_filename=saved_file["original_filename"],
        file_path=saved_file["file_path"],
        extracted_text=result["text"],
        extraction_status=(
            "extracted" if result["success"] else "needs_review"
        ),
        verification_status=(
            "needs_review" if needs_review else "pending"
        )
    )

    db.add(invoice)
    db.flush()
    db.add(VerificationLog(
        invoice_id=invoice.id,
        check_type="invoice_created",
        status="created",
        message=f"Invoice uploaded from document: {invoice.original_filename or 'uploaded file'}."
    ))
    db.commit()
    db.refresh(invoice)

    # Step 6: Prepare parsed data for JSON response
    parsed_response = {
        key: value.isoformat() if isinstance(value, date) else (str(value) if isinstance(value, Decimal) else value)
        for key, value in parsed.items()
    }

    # Step 7: Return extraction and verification information
    return {
        "message": "Invoice uploaded successfully",
        "invoice_id": invoice.id,
        "filename": invoice.original_filename,
        "extraction_status": invoice.extraction_status,
        "verification_status": invoice.verification_status,
        "extraction_method": result["method"],
        "parsed_data": parsed_response,
        "extracted_text": result["text"],
        "extraction_error": result["error"]
    }


@router.get(
    "/",
    response_model=list[InvoiceResponse]
)
def get_invoices(db: Session = Depends(get_db)):
    invoices = (
        db.query(Invoice)
        .options(
            joinedload(Invoice.items),
            joinedload(Invoice.verification_logs)
        )
        .order_by(Invoice.created_at.desc())
        .all()
    )

    return invoices




@router.post("/{invoice_id}/re-extract")
def re_extract_invoice_fields(invoice_id: int, db: Session = Depends(get_db)):
    """Re-parse saved OCR text without uploading the document again."""
    invoice = db.query(Invoice).filter(Invoice.id == invoice_id).first()
    if invoice is None:
        raise HTTPException(status_code=404, detail="Invoice not found")
    if invoice.verification_status == "approved":
        raise HTTPException(status_code=409, detail="Approved invoices are locked")
    if not invoice.extracted_text:
        raise HTTPException(status_code=400, detail="No extracted document text is available")

    parsed = extract_invoice_fields(invoice.extracted_text)
    recovered = []
    fields = ["vendor_name", "invoice_number", "invoice_date", "due_date",
              "subtotal", "tax_amount", "total_amount", "currency"]
    for field in fields:
        current = getattr(invoice, field)
        candidate = parsed.get(field)
        placeholder_vendor = field == "vendor_name" and str(current or "").strip().upper() in {"TAX INVOICE", "INVOICE"}
        if (current is None or current == "" or placeholder_vendor) and candidate is not None:
            setattr(invoice, field, candidate)
            recovered.append(field)

    if recovered:
        invoice.verification_status = "pending"
        db.add(VerificationLog(
            invoice_id=invoice.id,
            check_type="fields_recovered",
            status="updated",
            message="Recovered missing fields from saved document text: " + ", ".join(recovered)
        ))
    db.commit()
    db.refresh(invoice)
    return {"invoice_id": invoice.id, "recovered_fields": recovered, "invoice": invoice,
            "message": "Saved OCR text re-parsed; original document was not uploaded again."}

@router.post("/{invoice_id}/verify")
def verify_invoice(
    invoice_id: int,
    db: Session = Depends(get_db)
):
    invoice = (
        db.query(Invoice)
        .options(joinedload(Invoice.items))
        .filter(Invoice.id == invoice_id)
        .first()
    )

    if invoice is None:
        raise HTTPException(
            status_code=404,
            detail="Invoice not found"
        )

    if invoice.verification_status == "approved":
        raise HTTPException(status_code=409, detail="Approved invoices are locked and cannot be re-verified")

    # 1. Financial and document validation
    validation = validate_invoice(invoice)

    # 2. Duplicate detection
    duplicates = find_duplicates(invoice, db)

    # 3. Determine final status
    if duplicates:
        final_status = "duplicate_alert"
    elif validation["issues"]:
        final_status = "needs_review"
    else:
        final_status = "low_risk"

    # Keep every verification run in the audit trail.

    # 4. Save validation log
    db.add(
        VerificationLog(
            invoice_id=invoice.id,
            check_type="financial_validation",
            status="passed" if not validation["issues"] else "needs_review",
            message="; ".join(
                validation["checks"] + validation["issues"]
            ) or "No financial inconsistencies detected."
        )
    )

    # 5. Save duplicate log
    db.add(
        VerificationLog(
            invoice_id=invoice.id,
            check_type="duplicate_detection",
            status="duplicate_alert" if duplicates else "passed",
            message=(
                f"Found {len(duplicates)} possible duplicate invoice(s)."
                if duplicates
                else "No matching vendor and invoice number found."
            )
        )
    )

    # 6. Update invoice
    previous_status = invoice.verification_status
    invoice.verification_status = final_status
    db.add(VerificationLog(
        invoice_id=invoice.id,
        check_type="verification_run",
        status=final_status,
        message=f"Verification completed. Status changed from {previous_status} to {final_status}."
    ))

    db.commit()

    return {
        "invoice_id": invoice.id,
        "verification_status": final_status,
        "financial_validation": validation,
        "duplicate_count": len(duplicates),
        "duplicates": duplicates,
        "human_approval_required": True,
        "message": "Verification completed. Final payment approval must be performed by a human."
    }




@router.put("/{invoice_id}")
def update_invoice(
    invoice_id: int,
    invoice_data: InvoiceUpdate,
    db: Session = Depends(get_db)
):
    invoice = db.query(Invoice).filter(Invoice.id == invoice_id).first()
    if invoice is None:
        raise HTTPException(status_code=404, detail="Invoice not found")

    if invoice.verification_status == "approved":
        raise HTTPException(status_code=409, detail="Approved invoices are locked and cannot be edited")

    updates = invoice_data.model_dump()
    changes = []
    for field, new_value in updates.items():
        old_value = getattr(invoice, field)
        old_text = str(old_value) if old_value is not None else None
        new_text = str(new_value) if new_value is not None else None
        if old_text != new_text:
            changes.append(f"{field}: {old_text or '—'} → {new_text or '—'}")
            setattr(invoice, field, new_value)

    if changes:
        db.add(VerificationLog(
            invoice_id=invoice.id,
            check_type="invoice_edited",
            status="edited",
            message="Invoice details updated: " + "; ".join(changes)
        ))
        invoice.verification_status = "pending"
        db.add(VerificationLog(
            invoice_id=invoice.id,
            check_type="verification_reset",
            status="pending",
            message="Verification reset because invoice details changed. Run verification again."
        ))

    db.commit()
    db.refresh(invoice)
    return invoice

@router.post("/{invoice_id}/approve")
def approve_invoice(
    invoice_id: int,
    approval: InvoiceApprovalRequest,
    db: Session = Depends(get_db)
):
    invoice = db.query(Invoice).filter(Invoice.id == invoice_id).first()

    if invoice is None:
        raise HTTPException(status_code=404, detail="Invoice not found")

    if invoice.verification_status == "approved":
        raise HTTPException(status_code=409, detail="This invoice has already been approved")

    if invoice.verification_status == "pending":
        raise HTTPException(
            status_code=409,
            detail="Run verification before recording an approval decision"
        )

    has_risk = invoice.verification_status in ("needs_review", "duplicate_alert")
    if has_risk and not approval.acknowledge_risks:
        raise HTTPException(
            status_code=400,
            detail="This invoice has outstanding review flags. Explicitly acknowledge them before approval."
        )

    invoice.verification_status = "approved"
    message = f"Approved by {approval.reviewer_name.strip()}."
    if approval.note and approval.note.strip():
        message += f" Note: {approval.note.strip()}"

    db.add(VerificationLog(
        invoice_id=invoice.id,
        check_type="invoice_approved",
        status="approved",
        message=message
    ))
    db.commit()
    db.refresh(invoice)

    return {
        "invoice_id": invoice.id,
        "verification_status": invoice.verification_status,
        "message": "Human approval recorded. No payment was initiated."
    }


@router.get(
    "/{invoice_id}",
    response_model=InvoiceResponse
)
def get_invoice(
    invoice_id: int,
    db: Session = Depends(get_db)
):
    invoice = (
        db.query(Invoice)
        .options(
            joinedload(Invoice.items),
            joinedload(Invoice.verification_logs)
        )
        .filter(Invoice.id == invoice_id)
        .first()
    )

    if invoice is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Invoice not found"
        )

    return invoice
