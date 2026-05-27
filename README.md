<div align="center">

<img src="docs/screenshots/logo.png" width="110" alt="InvoiceGuard logo" />

# InvoiceGuard

**A web-based intelligent system for automated processing of incoming invoice e-mails.**

It connects to a mailbox, detects invoices, verifies the sender (SPF / DKIM / DMARC),
extracts the payment details, classifies the expense and tracks every invoice through
its approval and payment lifecycle.

<a href="README.uk.md">Українською</a>

[![Live Demo](https://img.shields.io/badge/Live_Demo-online-2ea44f?logo=render&logoColor=white)](https://invoiceguard-3llx.onrender.com)
[![CI](https://github.com/KorniienkoKateryna/InvoiceGuard/actions/workflows/ci.yml/badge.svg)](https://github.com/KorniienkoKateryna/InvoiceGuard/actions/workflows/ci.yml)

![Node.js](https://img.shields.io/badge/Node.js-18-339933?logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express.js-4-000000?logo=express&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?logo=mongodb&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)

</div>

---

## Table of contents

- [Overview](#overview)
- [Key features](#key-features)
- [Screenshots](#screenshots)
- [Architecture](#architecture)
- [Processing pipeline](#processing-pipeline)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Demo accounts](#demo-accounts)
- [Project structure](#project-structure)
- [API overview](#api-overview)
- [Security](#security)
- [Deployment](#deployment)
- [License](#license)

---

## Overview

Businesses receive dozens of invoice e-mails every day. Processing them by hand —
checking the requisites, matching the counterparty, classifying the expense — is
slow and error-prone, and at the same time invoice fraud (Business Email Compromise)
is on the rise.

**InvoiceGuard** automates the whole flow. Once a mailbox is configured, the system
pulls in new messages, decides which ones are invoices, verifies the authenticity of
the sender, extracts the structured data, removes duplicates, classifies each invoice
and stores it with a full audit trail — ready for approval and payment.

## Key features

- **Automated mail intake** — connects to any IMAP mailbox, reads unseen messages, parses the body and PDF / image attachments (with OCR fallback).
- **Invoice detection** — a transparent scoring model decides whether a message is actually an invoice before spending resources on it.
- **Sender verification** — SPF, DKIM and DMARC checks combined into a single **Trust Score (0-100)** plus a counterparty whitelist.
- **Intelligent parsing** — extracts amount, currency, due date, EDRPOU code, IBAN, invoice number and vendor from free-form text.
- **Classification** — 8 expense categories, 4 urgency levels and 3 risk levels.
- **Deduplication** — fuzzy matching (Dice coefficient) prevents the same invoice from being stored twice.
- **Role-based access** — Administrator, Chief Accountant and Accountant with a clear permission matrix.
- **Invoice lifecycle** — `new -> reviewed -> approved -> paid / rejected` with an immutable change history.
- **Payment calendar** — a month grid of invoices by due date with colour-coded urgency.
- **Analytics dashboard** — totals, average Trust Score and expense / risk charts.

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/dashboard.png" alt="Dashboard" /></td>
    <td width="50%"><img src="docs/screenshots/invoices.png" alt="Invoices list" /></td>
  </tr>
  <tr>
    <td align="center"><sub><b>Dashboard</b> — KPIs, Trust Score and charts</sub></td>
    <td align="center"><sub><b>Invoices</b> — filters by status, category and risk</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/calendar.png" alt="Payment calendar" /></td>
    <td width="50%"><img src="docs/screenshots/invoice-detail.png" alt="Suspicious invoice" /></td>
  </tr>
  <tr>
    <td align="center"><sub><b>Payment calendar</b> — invoices by due date</sub></td>
    <td align="center"><sub><b>Invoice detail</b> — failed verification flagged as high risk</sub></td>
  </tr>
</table>

## Architecture

A classic three-tier client-server architecture:

<div align="center">
  <img src="docs/architecture.png" width="640" alt="Three-tier architecture" />
</div>

> Detailed architecture & data model: **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)**.

Database model (ER diagram):

<div align="center">
  <img src="docs/er-diagram.png" width="560" alt="Database model (ER)" />
</div>

## Processing pipeline

Each incoming message passes through a pipeline of six modules. If a message is
filtered out at any step, the remaining steps are skipped.

```
Mailbox (IMAP)
   |  imapflow -> mailparser -> pdf-parse / OCR (tesseract.js)
   v
1. detector       - is this an invoice?  (keyword + requisite scoring, threshold >= 3)
2. verifier       - SPF / DKIM / DMARC + whitelist -> Trust Score (0-100)
3. parser         - amount, due date, EDRPOU, IBAN, number, vendor
4. deduplicator   - exact / amount+date / fuzzy-subject (Dice coefficient)
5. classifier     - category, urgency, risk level
6. persistence    - save to MongoDB + match counterparty + audit log
   v
Invoice  ->  reviewed  ->  approved  ->  paid   (with full history & calendar)
```

## Tech stack

| Layer | Technologies |
|-------|--------------|
| **Frontend** | React.js, React Router, Chart.js, Axios, Vite |
| **Backend** | Node.js, Express.js, Passport.js, express-session |
| **Database** | MongoDB Atlas, Mongoose (ODM), connect-mongo |
| **Mail & parsing** | imapflow (IMAP), mailparser, pdf-parse, tesseract.js (OCR) |
| **Security** | AES-256-GCM, bcrypt, express-rate-limit, express-validator, Winston |

## Getting started

### Prerequisites

- [Node.js](https://nodejs.org) 18+
- A MongoDB instance — local (`mongodb://localhost:27017`) or [MongoDB Atlas](https://www.mongodb.com/atlas)

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/<your-username>/invoiceguard.git
cd invoiceguard

# 2. Install dependencies (server + client)
npm run install:all

# 3. Configure environment variables
cp server/.env.example server/.env
# then edit server/.env and set SESSION_SECRET and MONGODB_URI

# 4. Seed the database with demo data (4 users, ~110 invoices)
npm run seed

# 5. Run the app (server on :5000, client on :3000)
npm run dev
```

Then open **http://localhost:3000**.

> **Windows users** can simply run `start.bat` (installs dependencies, checks the
> database and launches both parts), `seed.bat` to load demo data and `cleanup.bat`
> to clear the database.

## Demo accounts

After seeding, log in with one of the following accounts (login is by e-mail):

| Role | E-mail | Password |
|------|--------|----------|
| Administrator | `demo@invoiceguard.ua` | `demo123` |
| Chief Accountant | `chief@invoiceguard.ua` | `chief123` |
| Accountant | `buh@invoiceguard.ua` | `buh123` |

## Project structure

```
.
├── server/                 # Express REST API
│   ├── config/             # DB & Passport configuration
│   ├── middleware/         # Rate limiting, validators
│   ├── models/             # Mongoose models (User, Invoice, Vendor, AuditLog)
│   ├── modules/            # Processing pipeline:
│   │   ├── detector.js     #   invoice detection (scoring)
│   │   ├── emailClient.js  #   IMAP intake, OCR
│   │   ├── verifier.js     #   SPF/DKIM/DMARC + Trust Score
│   │   ├── parser.js       #   requisite extraction
│   │   ├── classifier.js   #   category / urgency / risk
│   │   └── deduplicator.js #   duplicate detection
│   ├── routes/             # REST API routes (32 endpoints, 7 groups)
│   ├── utils/              # crypto (AES-256-GCM), logger, permissions
│   ├── index.js            # server entry point
│   └── seed.js             # demo data
├── client/                 # React SPA
│   └── src/
│       ├── pages/          # Dashboard, Invoices, Calendar, Users, ...
│       ├── components/     # Sidebar, Onboarding
│       └── services/       # API client, permissions
├── docs/screenshots/       # README images
├── docker-compose.yml      # containerised setup
└── package.json            # workspace scripts
```

## API overview

The REST API exposes **32 endpoints** grouped by domain:

> Full endpoint reference with auth and roles: **[docs/API.md](docs/API.md)**.

| Group | Base path | Purpose |
|-------|-----------|---------|
| Auth | `/api/auth` | login, logout, current session |
| Mail | `/api/mail` | fetch & process mailbox, test connection |
| Invoices | `/api/invoices` | list, detail, status changes, calendar |
| Vendors | `/api/vendors` | counterparty (whitelist) management |
| Users | `/api/users` | user management (admin only) |
| Stats | `/api/stats` | dashboard aggregates |
| Audit | `/api/audit` | audit log |

## Security

- Mailbox passwords are encrypted with **AES-256-GCM** (never stored in plain text).
- Authentication via **Passport.js** with server-side sessions stored in MongoDB; user passwords are hashed with **bcrypt**.
- **Rate limiting** protects login and mail-fetch endpoints from abuse.
- All incoming request data is **validated** before processing.
- User actions and security events are **logged** (Winston + audit log).

> Configure a strong, unique `SESSION_SECRET` in `server/.env` before any real deployment.

## Deployment

In production the Express server also serves the built React client, so the whole
app runs as **a single service**. The client calls the API on the same origin, so
no extra configuration is needed.

**On [Render](https://render.com) (free tier) via Blueprint:**

1. Create a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster and copy its connection string.
2. On Render choose **New → Blueprint** and select this repository — it reads `render.yaml` automatically.
3. Set the `MONGODB_URI` environment variable to your Atlas string (`SESSION_SECRET` is generated for you).
4. Deploy. After the first build, load demo data from the Render shell: `npm run seed`.

**With Docker:** `docker compose up --build` (see `docker-compose.yml`).

## License

Released under the [MIT License](LICENSE). (c) 2026 Kateryna Korniienko.
