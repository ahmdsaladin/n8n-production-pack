# Production checklist

Run this before calling any n8n workflow "live".

## Every workflow

- [ ] An **Error Workflow** is set (01 from this pack). A workflow without one fails silently.
- [ ] The Error Workflow itself is **active**. An inactive one fails silently too, which is worse because you think you are covered.
- [ ] Every credential is a named n8n credential, not a value pasted into a node or an expression.
- [ ] No secret in any Code node, `Set` node or URL. `npm test` scans for the common shapes.
- [ ] The workflow is **active** only if it should be. Manual workflows stay inactive.
- [ ] The first node handles empty input without throwing (a schedule that runs before any data exists).
- [ ] Any HTTP Request node has a timeout and a retry policy set in its options.
- [ ] The workflow name says what it does and who owns it, e.g. `CRM · lead router · owned by sales`.

## Data

- [ ] Nothing writes to a production sheet, CRM or mailbox in the first run. Dry-run to a test destination first.
- [ ] Idempotency: running the same item twice does not create two records. Use an external id and an update, not an insert.
- [ ] Personal data in an execution is understood: n8n keeps executions for 14 days by default, and anyone with access can read them.

## Operations

- [ ] `EXECUTIONS_DATA_PRUNE` and `EXECUTIONS_DATA_MAX_AGE` are set deliberately, not left at the default by accident.
- [ ] The backup workflow (02) has run at least once and the repository has the files.
- [ ] The daily digest (03) has run at least once and stayed silent on a clean day.
- [ ] Someone other than the person who built it knows how to read the alert and where the runbook is.
