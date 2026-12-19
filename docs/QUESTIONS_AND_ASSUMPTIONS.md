# Questions & Assumptions — Invoice Trust

The challenge brief does not provide answers to the operational questions below. The assumptions are prototype decisions, not confirmed council policies.

| Question for the council | Why it matters | Prototype assumption |
|---|---|---|
| Which file types and maximum sizes are accepted? | Determines upload validation and processing limits. | PDF and common image formats are in scope; production limits need confirmation. |
| Which languages and invoice layouts occur? | OCR accuracy varies by language, scan quality and layout. | English-language, reasonably legible invoices are the initial target. |
| Which fields are mandatory before approval? | Missing values should trigger an appropriate review. | Vendor, invoice number, invoice date and total are important fields; missing values require review. |
| Are invoice numbers unique per supplier, legal entity or globally? | Defines duplicate matching. | Vendor name + invoice number are used as a simple duplicate signal. |
| Should matching include date, amount, purchase order or supplier ID? | Formatting differences can cause false matches or missed matches. | Available vendor/invoice attributes are used to raise possible duplicates, not definitive conclusions. |
| Is there an authoritative supplier master list? | OCR text alone cannot reliably establish supplier identity. | No supplier master is connected. |
| Must invoices match purchase orders or goods-received notes? | Arithmetic checks do not prove authorisation or delivery. | PO and receipt matching are out of scope. |
| Which tax, currency and rounding rules apply? | Validation depends on jurisdiction and accounting rules. | Basic subtotal + tax = total arithmetic is checked; tax compliance is not certified. |
| Who may create, edit, verify and approve? | Permissions and separation of duties are important controls. | Single-workspace prototype; reviewer name is recorded, but production identity/roles are not implemented. |
| Can the same person enter and approve an invoice? | Council may require separation of duties. | Not enforced; council policy must decide. |
| What happens when details change after verification? | Previous checks become stale. | Editing an unapproved invoice is logged and resets verification to pending. |
| Can an approved invoice ever be amended or reversed? | Production workflows need controlled correction records. | Ordinary edits are blocked; a controlled reversal/amendment workflow needs council agreement. |
| What audit retention is required? | Financial records may have statutory retention rules. | Events are stored in the local database; retention policy is not configured. |
| Where may documents and extracted data be stored? | Invoices may contain confidential supplier or personal data. | Local development storage only; production storage/security needs approval. |
| Which accounting/payment platform must be integrated? | The tool must fit the existing workflow. | No payment integration; approval is an internal review status only. |
| What throughput and availability are expected? | Hundreds of invoices per week may need background processing. | Small single-workspace prototype. |

## Safety boundaries

1. OCR output is not authoritative; clerks must compare important fields with the original.
2. A possible duplicate is a warning for investigation, not an automatic rejection.
3. A clean arithmetic check does not prove an invoice is genuine, authorised or payable.
4. The system does not initiate, schedule or confirm payment.
5. Human review and approval remain required.
6. Approved records are protected from ordinary editing. Production should define an auditable reversal/correction process.
7. Local SQLite and a reviewer-name field are not substitutes for production authentication, authorisation, retention or secure storage.
