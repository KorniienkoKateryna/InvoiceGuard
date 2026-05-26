# Changelog

All notable changes to this project are documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [1.0.0] — 2026-05-26

### Added
- Automated IMAP mail intake with PDF and OCR attachment parsing.
- Invoice detection via a transparent keyword/requisite scoring model.
- Sender verification (SPF / DKIM / DMARC) with a weighted Trust Score (0–100) and counterparty whitelist.
- Intelligent parsing of amount, currency, due date, EDRPOU, IBAN, invoice number and vendor.
- Classification into 8 expense categories, 4 urgency levels and 3 risk levels.
- Duplicate detection using the Dice coefficient (fuzzy matching).
- Role-based access control (Administrator / Chief Accountant / Accountant).
- Invoice lifecycle (new → reviewed → approved → paid / rejected) with an immutable change history.
- Payment calendar with colour-coded urgency.
- Analytics dashboard (Chart.js) and audit log.
- REST API with 32 endpoints; AES-256-GCM encryption, rate limiting and request validation.
- Unit tests (Jest) and GitHub Actions CI.

[1.0.0]: https://github.com/KorniienkoKateryna/InvoiceGuard/releases/tag/v1.0.0
