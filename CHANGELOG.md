# Changelog

## 1.0.1

Fixed after an import test on n8n 2.50.11:

- Removed every `$env` read. On a stock install `$env` throws "access to env vars denied", and on n8n Cloud environment variables cannot be set at all, so the first release did not run for most buyers. Each workflow now starts with a **Config** Set node holding the chat id, instance URL, repo and branch as plain values, keeping the trigger payload intact.
- `docs/ENV.md` replaced by `docs/CONFIG.md`.
- Runbook and checklist now say plainly that the Error Workflow must be **active**: n8n refuses to activate it before the Telegram credential exists, and an inactive Error Workflow fails silently.
- Validator now fails the build on any `$env` reference, on a missing Config node, and on an empty or undocumented Config value. Tests went from 7 to 9.


## 1.0.0

First release.

- `01-error-alert.json`: Error Workflow that reports workflow, failing node, execution id and message to Telegram.
- `02-workflow-backup.json`: nightly export of every workflow definition, one file per workflow, one commit per night, to a private GitHub repo.
- `03-daily-digest.json`: morning summary of the last 24 hours of failed executions, silent on a clean day.
- `docs/ENV.md`, `docs/RUNBOOK.md`, `docs/CHECKLIST.md`.
- `scripts/validate.mjs`: structural validation (nodes, ids, connections, env documentation, secret scan), wired into CI.
- Seven tests, including tests for the validator itself.
