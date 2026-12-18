
# The Invoice That Almost Got Paid – Invoice Trust AI

An AI-powered invoice extraction and verification tool designed to help accounts teams reduce manual data entry errors and identify potential duplicate payments.

## The Problem, in My Words

Accounts teams process hundreds of supplier invoices every week. Manual data entry creates opportunities for incorrect information and duplicate payments.

Invoice Trust AI aims to extract invoice information, validate important fields, identify potential duplicates, and help clerks make informed approval decisions.

## Current Status

- [x] Project structure initialized
- [x] React + Vite frontend initialized
- [x] FastAPI backend initialized
- [x] SQLite integration configured
- [ ] Invoice upload API
- [ ] PDF text extraction
- [ ] OCR processing
- [ ] AI-powered structured extraction
- [ ] Invoice validation
- [ ] Duplicate detection
- [ ] Human review dashboard

## Technology Stack

### Frontend
- React
- TypeScript
- Vite
- Tailwind CSS

### Backend
- Python
- FastAPI
- SQLAlchemy
- SQLite
- PyMuPDF
- Tesseract OCR

### AI
- Google Gemini API

## Project Structure

backend/  - FastAPI backend
frontend/ - React frontend
docs/     - Project documentation
sample_invoices/ - Test invoices

## Getting Started

Backend:

    cd backend
    python -m venv venv
    pip install -r requirements.txt
    uvicorn app.main:app --reload

Frontend:

    cd frontend
    npm install
    npm run dev

## Design Choices

- AI extracts invoice information but does not authorize payments.
- Deterministic validation rules check financial calculations.
- Potential duplicate invoices are flagged for human review.
- SQLite is used for the initial prototype.

## Assumptions

See docs/QUESTIONS_AND_ASSUMPTIONS.md.

## Verification

See docs/VERIFICATION_LOG.md.

## Known Limitations

This is an early-stage prototype. Extraction accuracy, OCR performance, and duplicate detection require testing against representative invoices.

## How I Used AI Tools

AI tools are used as development assistants and for invoice information extraction. Generated code and extraction results are reviewed and tested before use.

## What I'd Do Next

- Improve extraction accuracy.
- Add confidence indicators and source evidence.
- Improve duplicate matching.
- Add audit logging and secure document storage.

## Demo

Coming soon.
