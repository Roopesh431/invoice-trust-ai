# The Invoice That Almost Got Paid — Invoice Trust

**Candidate:** Lingam Roopesh  
**Repository:** https://github.com/Roopesh431/invoice-trust-ai  
**Role:** Associate Developer — Early Careers

## The problem, in my words

A city council accounts team receives supplier invoices as PDFs and scans. Manually retyping invoice details is slow and can introduce errors. Duplicate submissions and incorrect totals can lead to incorrect payments.

Invoice Trust is a small accounts-payable review workspace. It extracts invoice information, displays the extracted fields for checking, runs basic financial consistency and possible-duplicate checks, and records human review decisions. It is decision support for a clerk—not an automated payment system.

## Questions I asked (and the answers), and questions I'd still ask

The brief does not provide operational or policy answers. I identified questions and made prototype assumptions. See [QUESTIONS_AND_ASSUMPTIONS.md](QUESTIONS_AND_ASSUMPTIONS.md).

Important questions include:
- Which document formats, languages and file-size limits must be supported?
- Which accounting system and supplier master data should be integrated?
- What fields are mandatory before approval?
- What matching rules define a duplicate?
- Who can create, edit, verify and approve invoices?
- What audit retention, access control and data protection policies apply?

## Assumptions I made

- PDF and common image-based invoices are in scope.
- OCR and parsing are best-effort; extracted values must be checked against the source.
- Missing or uncertain fields require human review, not guessing.
- Duplicate matching is a warning, not proof of fraud or a definitive duplicate.
- Arithmetic checks do not prove that goods/services were received or a purchase was authorised.
- Human approval is required. Approval does not initiate or confirm payment.
- Approved invoices are locked from ordinary editing.
- SQLite is used for this local prototype; it is not a production multi-user database.

## What I built and how to run it

### Features
- Upload PDF/image invoices and extract text.
- Parse vendor, invoice number, dates and monetary fields where available.
- Display extracted data and source text for manual checking.
- Run basic financial consistency and duplicate checks.
- Create invoices manually.
- Edit unapproved invoices; log changes and require verification to be rerun.
- Record human approval with reviewer information.
- Lock approved invoices from ordinary editing and re-verification.
- Display invoice activity and verification history.

### Technology
- Frontend: React, TypeScript, Vite
- Backend: Python, FastAPI
- Database: SQLite and SQLAlchemy
- Document processing: PyMuPDF and Tesseract OCR (where configured)
- Frontend utilities: React Router and Lucide React

### Prerequisites
- Python version compatible with the backend dependencies
- Node.js and npm
- Tesseract OCR installed and available on PATH if scanned-image OCR is enabled

### Run locally

From the repository root, open two terminals.

**Backend (Windows PowerShell):**
```powershell
cd backend
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload
```
If your virtual environment has a different name, activate that environment instead. API docs: `http://localhost:8000/docs`.

**Frontend:**
```powershell
cd frontend
npm install
npm run dev
```
Open the local URL printed by Vite, usually `http://localhost:5173`.

Do not commit `.env`, credentials, database files, uploaded documents, virtual environments or `node_modules`.

## How I checked it works

I prepared a 10-document synthetic test pack covering clean invoices, a duplicate candidate pair, an incorrect total, a missing invoice number, an overdue invoice, USD currency and scanned/low-quality documents.

See [VERIFICATION_LOG.md](VERIFICATION_LOG.md). Fill in observed results only after running each case locally. Do not report a test as passed unless the application output has been compared with the source PDF.

## How I used AI tools

I used ChatGPT as a development assistant to discuss the problem, plan the workflow, explore implementation approaches, debug extraction issues, improve the interface and prepare test scenarios and documentation. I reviewed and applied changes and remain responsible for the submitted code and its behaviour.

The current extraction workflow uses PDF text extraction/OCR and parsing logic. It should not be described as LLM-based invoice extraction unless the submitted code actually contains and uses such an integration.

I will include a relevant AI conversation share link or transcript with the submission. I will check that it contains no secrets, credentials or private data.

## What I'd do next with more time

- Add authentication, role-based access control and multi-user audit attribution.
- Integrate supplier master data and purchase-order matching.
- Add field-level confidence and page/region provenance.
- Improve duplicate matching with normalised supplier identifiers and explainable match reasons.
- Add configurable tax rules, currencies and locale-aware dates.
- Add automated API/integration tests and regression fixtures.
- Add secure object storage, backups, retention controls and monitoring.
- Integrate with the council's accounting platform only after its controls and API requirements are confirmed.

## Demo

**Demo video:** _Add your 3–5 minute recording link before submission._  
**Live deployment:** _Add URL if deployed; otherwise state that the project is demonstrated locally via the recording._
