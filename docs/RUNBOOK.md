# Runbook

**The one line that matters: workflow 01 must be ACTIVE, or nothing fires.** An inactive Error Workflow logs "Workflow is not active and cannot be executed" and stays silent, which is the exact failure this pack prevents. n8n will not activate 01 until the Telegram credential exists, so create the credential first.


## First install (10 minutes)

1. **Import the three workflows.** In n8n: Workflows → Import from File, and import each file in `workflows/`. They arrive inactive.
2. **Fill the Config node** in each workflow (`docs/CONFIG.md`): the Telegram chat id, your instance URL, and the private backup repo. No environment variables, nothing to restart.
3. **Connect the credentials** listed in `docs/CONFIG.md`. Open each node that shows a warning and pick the credential. For 01, the Telegram credential is required before you can activate it.
4. **Activate 01 first, then test it.** An inactive Error Workflow never fires: n8n logs "Workflow is not active and cannot be executed" and nothing arrives. So: create the Telegram credential, activate 01, then open a throwaway workflow, add a Code node that throws (`throw new Error('test')`), set that workflow's Settings → Error Workflow to "01 · Error alert", and run it. You should get one Telegram message with the workflow name, node, execution id and message.
5. **Attach 01 to every production workflow.** Settings → Error Workflow → "01 · Error alert". A workflow without it fails silently.
6. **Test 02.** Run it once by hand (Execute Workflow). Check the backup repository: one JSON file per workflow, one commit.
7. **Test 03.** Run it by hand. With no failures in the last day it should finish with no output and send nothing.

## Daily

- Nothing. The pack is designed to be silent when healthy: 01 only fires on a failure, 03 only sends when something failed in the last 24 hours.

## Weekly (5 minutes)

- Open the backup repository: is last night's commit there? A missing commit means 02 is failing, and 01 should have told you.
- Check n8n → Executions → Failed for the week. If a workflow fails repeatedly, fix the cause rather than muting the alert.

## When an alert arrives

1. Open the execution id from the message: n8n → Executions → search the id.
2. Read the failing node's input and output. The error message is usually enough.
3. Fix, then re-run the failed execution from the same screen.
4. If the failure was a credential expiry, renew it and note the date; they expire again.

## Rollback

The backup is the rollback. To restore one workflow:

1. Open its file in the backup repository, copy the JSON.
2. In n8n: Workflows → Import from File (or paste into a new workflow).
3. Reconnect credentials, re-check the error workflow setting, activate.

Because the backup is one commit per night, `git log` on the file shows exactly what changed and when.

## Known limits

- The pack is imported and configured by hand. There is no installer.
- 01 must stay **active**. If someone deactivates it, failures go silent again; it is the first thing to check when an alert does not arrive.
- The node type versions are Schedule Trigger 1.2 and HTTP Request 4.2, which n8n 2.50 imports and upgrades internally. They were left as they are rather than guessed at a newer version.
- 02 backs up workflow definitions, not credentials, not execution history and not pinned data.
- 03 reads the last 100 failed executions; on a very noisy instance raise the `limit` in its URL.
- Alerts go to Telegram. Swapping the last node for Slack or email is a one-node change; the message text is built in the Code node before it.
