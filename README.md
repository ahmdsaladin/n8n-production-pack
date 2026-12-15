# n8n production pack

[![ci](https://github.com/ahmdsaladin/n8n-production-pack/actions/workflows/ci.yml/badge.svg)](https://github.com/ahmdsaladin/n8n-production-pack/actions/workflows/ci.yml) [![license](https://img.shields.io/badge/license-MIT-1b1a17)](LICENSE) ![n8n](https://img.shields.io/badge/tested%20on-2.50.11-1b1a17)

**Three workflows that make an n8n instance survivable.** Not another dump of 2,000 JSON files: three things you set up once, that then keep quiet.

| File | What it does | When it speaks |
| --- | --- | --- |
| `01-error-alert.json` | Attach as the Error Workflow of every production workflow. Sends the workflow name, failing node, execution id and message to Telegram. | Only when something fails |
| `02-workflow-backup.json` | Every night at 03:00, exports every workflow definition and commits one file per workflow to a private GitHub repo. | Only when a commit lands, or when it breaks |
| `03-daily-digest.json` | Every morning at 07:00, counts the failed executions of the last 24 hours and names the workflows. | Only when the day was not clean |

[**See the graphs and the messages ->**](https://ahmdsaladin.github.io/n8n-production-pack/) · [Install](#install) · [What the tests check](#what-the-tests-actually-check)

Silence is the success state. That is the whole design.

![Error alert workflow](docs/img/01-error-alert.png)

![Nightly backup workflow](docs/img/02-workflow-backup.png)

![Daily digest workflow](docs/img/03-daily-digest.png)

## Why these three

The most-viewed templates in n8n's library are demos: "AI agent chat" has 1.83M views, while the scheduled GitHub backup has about 104k (n8n's public API, Sept 2026). The templates people actually run in production are the unglamorous ones: a backup, a shared error workflow, and something that tells you the day went wrong.

An n8n workflow without an Error Workflow fails silently. No email, no alert, nothing in your inbox: the first sign is a client asking why they did not get the thing. That is the failure this pack exists to prevent, and it costs ten minutes to set up.

## Install

1. Import all three files from `workflows/` into n8n.
2. Fill the **Config** node in each workflow (`docs/CONFIG.md`): chat id, instance URL, backup repo. No environment variables, nothing to restart.
3. Connect the three credentials listed in `docs/CONFIG.md` (Telegram bot, n8n API header, GitHub token), then **activate 01**.
4. Follow `docs/RUNBOOK.md` for the ten-minute first run, including how to test 01 with a workflow that deliberately throws.
5. Run `docs/CHECKLIST.md` before calling anything live.

## What is in the box

```
workflows/01-error-alert.json      error trigger → build message → Telegram
workflows/02-workflow-backup.json  cron 03:00 → list workflows → one file each → GitHub commit
workflows/03-daily-digest.json     cron 07:00 → failed executions → summarise → Telegram
docs/CONFIG.md                     what to fill in each Config node, and the three credentials
docs/RUNBOOK.md                    install, daily, weekly, what to do when an alert arrives, rollback
docs/CHECKLIST.md                  production readiness, including the data and privacy items
scripts/validate.mjs               structural checks, run in CI
test/workflows.test.mjs            seven tests
```

## What the tests actually check

`npm test` runs seven tests, and they are honest about what they can and cannot prove:

- every workflow parses, has unique node names and ids, valid `n8n-nodes-base` types, numeric positions, and connections that point at nodes that exist;
- `settings.executionOrder` is `v1`, every workflow carries a `meta.description` readable without opening n8n, and its first node carries a `notes` block that n8n does show in the editor;
- no workflow reads an environment variable at all, and each one carries a Config node whose values are documented in `docs/CONFIG.md`; a `$env` reference fails the build, because on a stock install it throws and on n8n Cloud it cannot be set;
- no workflow contains a secret shape, and none references a credential id (a credential id from someone else's instance breaks the import);
- the error workflow starts at an Error Trigger with nothing pointing into it, and ends somewhere that actually sends;
- the backup really base64-encodes content, which the GitHub API requires;
- the digest returns no items on a clean day;
- the validator itself catches a broken connection and an undocumented variable, so the checks are tested, not just run.

## Tested on a real instance

Tested on **n8n 2.50.11**. Not yet tested on n8n 3, which is now the stable default; a v3 run is in progress.

All three workflows were imported on n8n 2.50.11 and exercised there: 01 builds the right message and reaches its send node, 02's base64 encoding produces the right paths and commit message, and 03 returns no items on a clean day and the right text when there are failures. That test found the defect this version fixes: the first release read `$env`, which throws "access to env vars denied" on a stock install and cannot be set on n8n Cloud. Hence the Config node.

## Honest limits

- The import test is a manual step in the release process, not something this repo's CI can run: CI checks structure, and a human (or an agent with an instance) imports the files. `docs/RUNBOOK.md` step 4 is that check, and it takes a minute.
- 01 must stay **active**. An inactive Error Workflow fails silently, which is the failure this pack exists to prevent.
- The live error-trigger path was **not exercised end to end**: the test instance could not call an Error Workflow itself, so the graph was proven with a manual trigger standing in for the Error Trigger, with the same payload. Everything downstream of the trigger is proven; n8n's own "call the Error Workflow" step is what the activation requirement in the runbook covers, and it is the first thing to confirm on your instance (step 4).
- 02 commits to **api.github.com** specifically. `baseUrl` is only the n8n API host for listing workflows; `repo` is a GitHub `owner/repo`, not a generic git remote. For GitLab or Gitea, change the URL and the credential in the commit node.
- The Code nodes are plain JavaScript inside n8n's sandbox. They are tested for structure and intent, not executed here.
- The backup covers workflow definitions. It does not cover credentials, execution history or pinned data, because n8n does not export credentials and should not.
- Alerts go to Telegram. Replacing the last node with Slack or email is a one-node change; the message is already built before it.
- 03 reads the last 100 failed executions. On a very noisy instance, raise the `limit` in its URL.

## License

MIT.
