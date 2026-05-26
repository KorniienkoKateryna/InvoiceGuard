# InvoiceGuard — REST API Reference

Base URL: `/api`  ·  Format: JSON  ·  **32 endpoints** in 7 groups.

Authentication is **session-based** (Passport.js + `express-session`). After a
successful login the server sets a session cookie that must be sent with every
subsequent request. Endpoints marked **Auth** require an authenticated session;
endpoints marked **Admin** require the `admin` role.

Standard response envelope:

```json
{ "success": true, "data": { } }
{ "success": false, "message": "Error description" }
```

---

## Auth — `/api/auth`

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/auth/register` | — | Register a new user (`email`, `password`, `name`). |
| POST | `/api/auth/login` | — | Log in with `email` + `password`; opens a session. |
| POST | `/api/auth/logout` | Auth | End the current session. |
| GET | `/api/auth/me` | Auth | Return the currently authenticated user. |
| PUT | `/api/auth/mail-settings` | Auth | Save the user's IMAP mailbox settings (password stored AES-256-GCM encrypted). |

## Mail — `/api/mail`

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/mail/fetch` | Auth | Fetch unseen messages and run the full pipeline (detect → verify → parse → dedupe → classify → save). |
| POST | `/api/mail/test` | Auth | Test the IMAP connection with current or provided settings. |

## Invoices — `/api/invoices`

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/invoices` | Auth | List invoices (filters: status, category, risk, search, date). |
| GET | `/api/invoices/calendar` | Auth | Invoices grouped by due date for a given month (payment calendar). |
| GET | `/api/invoices/:id` | Auth | Invoice details, including verification and change history. |
| PUT | `/api/invoices/:id/status` | Auth* | Change status (approve / reject / pay). Approve & reject require `admin` or `chief_accountant`; pay is allowed for approved invoices. |
| PUT | `/api/invoices/:id` | Auth | Update editable invoice fields. |
| DELETE | `/api/invoices/:id` | Auth | Delete a single invoice. |
| DELETE | `/api/invoices/clear-all` | Auth | Delete all invoices of the current organisation (maintenance). |

## Vendors — `/api/vendors`

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/vendors` | Auth | List counterparties (whitelist). |
| GET | `/api/vendors/:id` | Auth | Counterparty details. |
| POST | `/api/vendors` | Auth | Create a counterparty (name, EDRPOU, email domains, trusted flag). |
| PUT | `/api/vendors/:id` | Auth | Update a counterparty. |
| DELETE | `/api/vendors/:id` | Auth | Delete a counterparty. |

## Users — `/api/users`

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/users` | Admin | List all users. |
| POST | `/api/users` | Admin | Create a user with a role (`admin` / `chief_accountant` / `accountant`). |
| PUT | `/api/users/:id` | Admin | Update a user (name, role, password). |
| DELETE | `/api/users/:id` | Admin | Delete a user. |

## Stats — `/api/stats`

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/stats/dashboard` | Auth | Aggregated KPIs for the dashboard (totals, average Trust Score). |
| GET | `/api/stats/by-category` | Auth | Expense distribution by category. |
| GET | `/api/stats/by-risk` | Auth | Distribution by risk level. |
| GET | `/api/stats/monthly` | Auth | Monthly totals over time. |
| GET | `/api/stats/heatmap` | Auth | Activity heatmap data. |
| GET | `/api/stats/comparison` | Auth | Current vs previous period comparison. |
| GET | `/api/stats/by-vendor` | Auth | Totals grouped by counterparty. |

## Audit — `/api/audit`

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/audit` | Auth | Paginated audit log of user actions and security events. |
| GET | `/api/audit/summary` | Auth | Aggregated audit summary. |

---

### Rate limiting

- `/api/*` — general limiter (counts only mutating requests).
- `/api/auth` — stricter limiter against brute-force (counts failed POST attempts).
- `/api/mail` — 5 requests / 5 minutes (IMAP is resource-intensive).

### Roles & permissions

| Action | Administrator | Chief Accountant | Accountant |
|--------|:---:|:---:|:---:|
| View invoices | ✓ | ✓ | ✓ |
| Approve / reject | ✓ | ✓ | — |
| Pay (approved) | ✓ | ✓ | ✓ |
| Manage users | ✓ | — | — |
