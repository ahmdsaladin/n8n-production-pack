# Configuration

Nothing in this pack reads environment variables. That is deliberate: on a stock n8n install `$env` access throws *"access to env vars denied"* unless you change `N8N_BLOCK_ENV_ACCESS_IN_NODE`, and on n8n Cloud you cannot set environment variables at all. A pack that needs them does not run for most buyers.

Each workflow starts with a **Config** node (a Set node) that carries its settings as plain values, and keeps the incoming fields so the trigger payload survives.

## What to fill in

| Workflow | Config value | What to put there |
| --- | --- | --- |
| 01 · Error alert | `telegramChatId` | The chat that receives alerts: your own user id, or a group id starting with `-100`. |
| 02 · Nightly backup | `baseUrl` | Your **n8n** base URL, no trailing slash, e.g. `https://n8n.example.com`. It is used only to list workflows (`/api/v1/workflows`). The GitHub side is fixed at `api.github.com`. |
| 02 · Nightly backup | `repo` | `owner/repo` of a **private** GitHub repository for the backups. This is GitHub, not a generic git host: 02 commits to `api.github.com` directly, and `baseUrl` is only the n8n API host. |
| 02 · Nightly backup | `branch` | Branch to commit to. `main` unless you know better. |
| 03 · Daily digest | `baseUrl` | Same instance URL as 02. |
| 03 · Daily digest | `telegramChatId` | Same chat as 01. |

Every value ships as `REPLACE_WITH_…`. If you forget one, the workflow fails loudly on its first run rather than silently writing to the wrong place, and `npm test` fails if a Config value is empty or undocumented here.

## Credentials

Secrets are credentials, never values in a node.

| Credential | Type | Used by | Scope |
| --- | --- | --- | --- |
| Telegram bot | Telegram API | 01, 03 | A bot from @BotFather, added to the chat whose id is in `telegramChatId`. |
| n8n API header | Header Auth | 02, 03 | Header `X-N8N-API-KEY` with a key from n8n → Settings → n8n API. Read-only is enough. |
| GitHub token | Header Auth | 02 | Header `Authorization: Bearer <token>`, a fine-grained token limited to the backup repo, Contents: read and write. |

## The one thing that catches everyone

An Error Workflow must be **active**. If 01 is inactive, n8n logs *"Workflow is not active and cannot be executed"* and you get nothing, which is exactly the silent failure this pack exists to prevent. n8n will not let you activate 01 until the Telegram credential exists, so the order is: fill the Config node → create the Telegram credential → activate 01 → attach 01 to every production workflow.
