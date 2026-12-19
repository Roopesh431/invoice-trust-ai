# System Design — Invoice Trust

## 1. Purpose and scope

Invoice Trust is a prototype accounts-payable review tool. It helps a clerk extract invoice information, identify obvious inconsistencies and possible duplicates, correct unapproved records, and record a human approval decision.

It is **not** an accounting ledger, supplier verification service or payment processor. A successful verification result does not prove that an invoice is genuine, authorised, delivered or payable. Human review remains necessary.

## 2. High-level architecture

```mermaid
flowchart TD
    U[Accounts clerk] --> UI[React + TypeScript web app]
    UI --> API[FastAPI REST API]
    API --> DOC[Document processing]
    DOC --> TXT[PDF text extraction]
    DOC --> OCR[OCR for scanned pages]
    TXT --> PARSE[Invoice field parser]
    OCR --> PARSE
    PARSE --> CHECK[Financial and duplicate checks]
    API --> DB[(SQLite database)]
    CHECK --> DB
    API --> DB
    UI -->|Upload, read, edit, verify, approve| API
    API -->|Structured invoice data and activity| UI
```

### Main components

| Component | Responsibility |
|---|---|
| React + TypeScript frontend | Dashboard, upload, invoice list/detail, manual entry, editing, verification results, approval and activity history. |
| FastAPI backend | HTTP API, input validation, workflow rules and coordination of document processing. |
| PDF text extraction | Reads selectable text from digital PDFs where available. |
| OCR | Attempts to recognise text in scanned/image-based documents when configured. |
| Invoice parser | Converts extracted text into candidate invoice fields such as vendor, invoice number, dates and amounts. |
| Verification logic | Checks basic arithmetic consistency and searches for possible duplicate invoice records. |
| SQLAlchemy + SQLite | Persists invoice records and verification/activity log entries for the local prototype. |

## 3. Main data flow

1. A clerk uploads a PDF/image or creates an invoice manually.
2. The backend stores or processes the document and extracts text using the available PDF-text/OCR path.
3. The parser attempts to identify invoice fields.
4. The invoice record and relevant extracted information are returned to the frontend and persisted.
5. The clerk compares important fields with the original document. Missing or questionable values should be corrected or sent for review.
6. When the clerk runs verification, the backend checks available financial fields and searches existing records for possible duplicates.
7. The frontend displays the result and the reasons behind warnings.
8. A clerk may edit an unapproved record. The edit is logged and the previous verification is treated as stale; verification should be run again.
9. A human reviewer can record an approval decision. Approval is an internal workflow status only; it does not send or schedule payment.
10. Activity/verification events are displayed as the record's history.

## 4. Key workflow states

The application uses invoice status values to communicate the review state. The exact status is determined by the implemented backend rules.

| State / outcome | Meaning |
|---|---|
| `pending` | New or changed invoice awaiting checks/review. |
| `low_risk` | The configured automated checks did not find the issues they test for; this is not a payment authorisation. |
| `needs_review` | Required data is missing or a check raised an issue requiring human attention. |
| `duplicate_alert` | A possible duplicate was found and needs investigation. |
| `approved` | A human approval decision has been recorded. Approved records are locked from ordinary editing/re-verification in the prototype. |

A verification outcome is not equivalent to payment approval. A low-risk invoice still requires the authorised human process.

## 5. Validation and duplicate detection

### Financial checks

The prototype checks basic consistency where the relevant fields are available, such as whether subtotal plus tax matches the total within the implementation's configured tolerance.

These checks do not validate tax law, contractual pricing, purchase authorisation, receipt of goods or services, bank details, supplier legitimacy or fraud.

### Duplicate checks

The prototype compares available invoice attributes, including vendor and invoice number, and may compare amounts. A match is a **possible duplicate alert**, not proof that two records represent the same payable obligation. Real deployment should use stable supplier IDs and council-defined matching rules, and provide a review/override process.

## 6. Editing, approval and audit history

- Unapproved invoices can be edited through the application.
- Changes are recorded in the activity/verification log.
- An edit invalidates the previous verification outcome and returns the record to a pending state so checks can be rerun.
- Approved invoices are blocked from ordinary editing and re-verification by backend rules, not just by hiding frontend buttons.
- Human approval records the reviewer information available in the prototype.
- Approval does not initiate payment.

For production, reviewer identity should come from authenticated accounts rather than free-text names. The council should define a controlled correction/reversal process for approved records, immutable audit retention, access permissions and separation of duties.

## 7. Data model — conceptual view

The prototype uses a relational database through SQLAlchemy. At a conceptual level:

```mermaid
erDiagram
    INVOICE ||--o{ VERIFICATION_LOG : has
    INVOICE {
        int id
        string vendor_name
        string invoice_number
        date invoice_date
        date due_date
        decimal subtotal
        decimal tax_amount
        decimal total_amount
        string currency
        string extraction_status
        string verification_status
        string original_filename
        text extracted_text
        datetime created_at
    }
    VERIFICATION_LOG {
        int id
        int invoice_id
        string check_type
        string status
        text message
        datetime created_at
    }
```

This is a conceptual summary of the invoice and log records; refer to the submitted SQLAlchemy models for the exact field names and relationships.

## 8. Design decisions and trade-offs

- **FastAPI:** Provides a lightweight Python API and clear request/response validation.
- **React + TypeScript:** Supports a responsive, component-based review interface with typed client-side data.
- **SQLite:** Keeps local setup simple and avoids external infrastructure for a time-limited prototype. It is not the recommended database for a multi-user production deployment with significant concurrent writes.
- **PDF text extraction before OCR:** Digital PDF text can be more reliable and cheaper to process than raster OCR. OCR is needed for scanned/image-only documents.
- **Rule-based checks:** Basic arithmetic and duplicate signals are explainable and deterministic. They are deliberately limited and do not replace accounting controls.
- **Human approval:** Prevents the prototype from treating an automated check as authority to pay.
- **Activity logging:** Makes key record changes and decisions visible for review. Production audit requirements need stronger immutability, actor identity and retention guarantees.

## 9. Security, privacy and production considerations

The current project is a local demonstration. Before handling real council invoices, it would need:
- Authentication and role-based authorisation.
- Separation of duties for entry, review and approval.
- Secure document storage, encryption in transit and at rest, and access logging.
- File type/size validation, malware scanning and safe document handling.
- Secrets management and secure deployment configuration.
- Backup, recovery, retention and deletion policies.
- Immutable audit events with authenticated actor IDs and timestamps.
- Monitoring, rate limiting, error handling and background processing for larger workloads.
- Data-protection and records-management review by the council.

## 10. Known limitations

- OCR and parsing can miss or misread fields, especially on poor scans, unusual layouts or unsupported languages.
- Extracted text may not preserve table structure; line-item extraction needs manual checking.
- Date, currency, tax and rounding conventions may vary.
- Duplicate detection can produce false positives and false negatives.
- A clean arithmetic check does not establish invoice authenticity or payment eligibility.
- The prototype does not integrate with a supplier master, purchase-order system, goods-received records or payment platform.
- SQLite and the current reviewer workflow are intended for a local prototype, not a production multi-user council system.
