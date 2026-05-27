# Architecture

InvoiceGuard follows a classic **three-tier client–server architecture**. In
production the Express server also serves the built React client, so the whole
application runs as a single deployable service.

<div align="center">
  <img src="architecture.png" width="640" alt="Three-tier architecture" />
</div>

## Tiers

| Tier | Responsibility | Tech |
|------|----------------|------|
| Presentation | SPA UI, charts, routing | React.js, React Router, Chart.js, Axios, Vite |
| Business logic | REST API, processing pipeline, auth, security | Node.js, Express.js, Passport.js |
| Data | Persistence | MongoDB Atlas via Mongoose ODM |

## Processing pipeline

Incoming mail is processed by six modules in sequence. A message filtered out at
any step skips the remaining steps.

1. **detector** — decides whether a message is an invoice (keyword + requisite scoring, threshold ≥ 3).
2. **emailClient** — IMAP intake (imapflow), MIME parsing (mailparser), PDF text (pdf-parse) and OCR (tesseract.js).
3. **verifier** — SPF / DKIM / DMARC checks + counterparty whitelist → **Trust Score (0–100)**.
4. **parser** — extracts amount, currency, due date, EDRPOU, IBAN, invoice number and vendor.
5. **deduplicator** — exact / amount+date / fuzzy-subject matching (Dice coefficient).
6. **classifier** — category (8), urgency (4 levels) and risk (3 levels).

The resulting invoice is stored in MongoDB with full verification data and an
immutable change history, then moves through its lifecycle:
`new → reviewed → approved → paid` (or `rejected`).

## Data model

Four collections: `users`, `invoices` (25 fields in 5 blocks), `vendors`
(whitelist), `auditLogs`. Compound indexes on `userId + dueDate`, `+ status`,
`+ category` support fast queries.

<div align="center">
  <img src="er-diagram.png" width="560" alt="Database model (ER)" />
</div>

## Security

- Mailbox passwords encrypted with **AES-256-GCM**; user passwords hashed with **bcrypt**.
- Server-side sessions (express-session + connect-mongo).
- Rate limiting (express-rate-limit) and input validation (express-validator).
- Action and security-event logging (Winston + audit log).

See [API.md](API.md) for the full endpoint reference.
