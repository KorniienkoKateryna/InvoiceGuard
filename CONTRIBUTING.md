# Contributing to InvoiceGuard

Thanks for your interest in contributing! This document explains how to set up
the project and submit changes.

## Getting started

```bash
git clone https://github.com/KorniienkoKateryna/InvoiceGuard.git
cd InvoiceGuard
npm run install:all
cp server/.env.example server/.env   # set SESSION_SECRET and MONGODB_URI
npm run seed                          # optional: demo data
npm run dev
```

## Development workflow

1. Create a feature branch: `git checkout -b feature/short-description`.
2. Make your changes and keep commits focused and descriptive.
3. Make sure everything still works:
   - Client builds: `npm run build`
   - Server tests pass: `cd server && npm test`
4. Open a pull request against `main` and fill in the PR template.

## Coding guidelines

- Keep the existing code style (2-space indentation, descriptive Ukrainian/English comments).
- Add or update unit tests for any change in the processing modules
  (`detector`, `verifier`, `parser`, `classifier`, `deduplicator`).
- Never commit secrets or `.env` files — only `server/.env.example` is tracked.

## Reporting issues

Use the issue templates (Bug report / Feature request). Please include steps to
reproduce, expected behaviour and environment details.
