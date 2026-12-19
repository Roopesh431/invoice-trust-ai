# Invoice Trust — Verification Log

**Test pack:** `invoice-trust-10-test-invoices-v2-dated.zip`  
**Date run:** _Fill in_  
**Environment / commit:** _Fill in commit hash, OS, Python and Node versions_

This is a test record template. Fill in actual observations after running the app. Do not mark tests passed based only on expected behaviour.

## Invoice test cases

| ID | Test file | Expected behaviour | Observed result | Pass/fail |
|---|---|---|---|---|
| T01 | `01_valid_office_supplies.pdf` | Extract vendor, number, dates, items, subtotal, tax, total; arithmetic reconciles. | _Not yet recorded_ | _Pending_ |
| T02 | `02_valid_it_services.pdf` | Extract service invoice details; subtotal + tax = total. | _Not yet recorded_ | _Pending_ |
| T03 | `03_duplicate_candidate_a.pdf` | Upload first copy; no duplicate of the not-yet-uploaded second copy. | _Not yet recorded_ | _Pending_ |
| T04 | `04_duplicate_candidate_b.pdf` | Same vendor and invoice number as T03 should raise possible-duplicate warning. | _Not yet recorded_ | _Pending_ |
| T05 | `05_total_mismatch.pdf` | Detect subtotal + tax does not equal printed total; require review. | _Not yet recorded_ | _Pending_ |
| T06 | `06_missing_invoice_number.pdf` | Detect missing number while dates are present; require review. | _Not yet recorded_ | _Pending_ |
| T07 | `07_overdue_invoice.pdf` | Surface past due date if supported; do not infer approval. | _Not yet recorded_ | _Pending_ |
| T08 | `08_usd_foreign_currency.pdf` | Extract USD and preserve currency rather than treating values as INR. | _Not yet recorded_ | _Pending_ |
| T09 | `09_scanned_invoice.pdf` | OCR raster-only scan; compare extracted fields with the source. | _Not yet recorded_ | _Pending_ |
| T10 | `10_low_quality_scan.pdf` | OCR lower-quality scan; uncertain/missing fields should be reviewed. | _Not yet recorded_ | _Pending_ |

## Workflow and control tests

| ID | Action | Expected behaviour | Observed result | Pass/fail |
|---|---|---|---|---|
| W01 | Create invoice manually | Record starts pending; creation appears in activity history. | _Not yet recorded_ | _Pending_ |
| W02 | Edit unapproved invoice | Changes are recorded; verification resets to pending. | _Not yet recorded_ | _Pending_ |
| W03 | Verify edited invoice | Checks use updated values, not stale values. | _Not yet recorded_ | _Pending_ |
| W04 | Approve invoice | Reviewer decision is recorded; no payment is initiated. | _Not yet recorded_ | _Pending_ |
| W05 | Edit approved invoice | Backend rejects edit; stored values remain unchanged. | _Not yet recorded_ | _Pending_ |
| W06 | Re-verify approved invoice | Backend rejects request; approved status remains unchanged. | _Not yet recorded_ | _Pending_ |
| W07 | Inspect activity history | Creation, edit, verification and approval events appear chronologically. | _Not yet recorded_ | _Pending_ |

## How to verify each document

1. Read the source PDF and note vendor, invoice number, invoice date, due date, line items, subtotal, tax, total and currency.
2. Upload it to Invoice Trust.
3. Compare every extracted field with the source; do not rely only on the status badge.
4. Record wrong, missing or uncertain fields in Observed result.
5. Correct fields if supported, save, and confirm the edit is logged and verification resets.
6. Verify again and record the result.
7. For scans, compare OCR text with the image visually.

## Known test-data traps

- T03 and T04 intentionally share supplier and invoice number.
- T05 intentionally has a total that does not equal subtotal plus tax.
- T06 intentionally omits invoice number; dates are present.
- T07 is overdue.
- T08 uses USD.
- T09 and T10 are raster-only PDFs.
- All documents are synthetic and are not real invoices or proof of payable obligations.

## Summary

**Executed:** _Fill in_  
**Passed:** _Fill in_  
**Failed:** _Fill in_  
**Known issues:** _Record actual issues_  
**Retest commit:** _Fill in_
