# Questions and Assumptions

## Questions for the Council

1. Which invoice formats and languages must be supported?
2. Which currencies are accepted?
3. How does the existing payment system identify vendors?
4. What defines a duplicate invoice?
5. What should happen when extraction confidence is low?
6. What are the invoice retention requirements?
7. Are there specific data protection requirements?

## Current Assumptions

- PDF, PNG and JPG files are supported.
- INR is used for initial test invoices.
- Human approval is required before payment.
- Duplicate matching uses vendor and invoice identifiers.
- Synthetic invoices are used during development.
- SQLite is used for the prototype.