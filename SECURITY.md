# Security Policy

## Supported versions

| Version | Supported |
|---------|-----------|
| 1.x     | ✅        |

## Reporting a vulnerability

If you discover a security vulnerability, **please do not open a public issue.**

Instead, report it privately through GitHub:
**Security → Advisories → Report a vulnerability** on this repository.

Please include:
- a description of the vulnerability and its impact;
- steps to reproduce or a proof of concept;
- any suggested remediation.

You can expect an initial response within a few days. Thank you for helping keep
InvoiceGuard and its users safe.

## Security overview

InvoiceGuard stores mailbox passwords encrypted with AES-256-GCM, hashes user
passwords with bcrypt, uses server-side sessions, rate limiting and input
validation. See the [README](README.md#security) for details.
