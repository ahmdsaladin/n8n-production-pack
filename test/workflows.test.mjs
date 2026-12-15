import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateAll, validateWorkflow } from '../scripts/validate.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFile(join(root, p), 'utf8');
const load = async (f) => JSON.parse(await read(`workflows/${f}`));

test('every workflow passes the structural checks', async () => {
  const { files, problems } = await validateAll();
  assert.ok(files.length >= 3, 'expected at least three workflows');
  assert.deepEqual(problems, [], problems.join('\n'));
});

test('the error workflow starts at an Error Trigger with nothing pointing into it', async () => {
  const wf = await load('01-error-alert.json');
  const trigger = wf.nodes.find((n) => n.type === 'n8n-nodes-base.errorTrigger');
  assert.ok(trigger, 'no errorTrigger node');
  const incoming = Object.values(wf.connections).flatMap((o) => o.main.flat()).filter((l) => l.node === trigger.name);
  assert.equal(incoming.length, 0, 'an Error Trigger cannot have an incoming connection');
  assert.ok(wf.nodes.some((n) => n.type === 'n8n-nodes-base.telegram'), 'the alert must actually go somewhere');
});

test('the backup workflow is scheduled and commits one file per workflow', async () => {
  const wf = await load('02-workflow-backup.json');
  assert.ok(wf.nodes.some((n) => n.type === 'n8n-nodes-base.scheduleTrigger'));
  const code = wf.nodes.find((n) => n.type === 'n8n-nodes-base.code');
  assert.match(code.parameters.jsCode, /Buffer\.from\(body, 'utf8'\)\.toString\('base64'\)/, 'GitHub needs base64 content');
  assert.match(code.parameters.jsCode, /connections/, 'the backup must keep connections');
  assert.match(code.parameters.jsCode, /nodes/);
});

test('the digest is silent when nothing failed', async () => {
  const wf = await load('03-daily-digest.json');
  const code = wf.nodes.find((n) => n.type === 'n8n-nodes-base.code');
  assert.match(code.parameters.jsCode, /if \(!recent\.length\) return \[\];/);
});

test('no workflow contains a hardcoded secret', async () => {
  for (const f of ['01-error-alert.json', '02-workflow-backup.json', '03-daily-digest.json']) {
    const text = await read(`workflows/${f}`);
    assert.doesNotMatch(text, /(sk-[A-Za-z0-9]{16,}|ghp_[A-Za-z0-9]{20,}|xox[baprs]-|AKIA[0-9A-Z]{16})/, f);
    assert.doesNotMatch(text, /"credentials"\s*:\s*\{[^}]*"id"/, `${f} references a credential id, which breaks on import`);
  }
});

test('the validator catches a broken connection', async () => {
  const wf = await load('01-error-alert.json');
  const broken = JSON.parse(JSON.stringify(wf));
  broken.connections['Build alert'].main[0][0].node = 'A node that does not exist';
  const problems = await validateWorkflow('broken.json', JSON.stringify(broken), 'telegramChatId');
  assert.ok(problems.some((p) => /unknown node/.test(p)), problems.join('\n'));
});

test('the validator rejects environment variables, which is the whole point of the Config node', async () => {
  const wf = await load('01-error-alert.json');
  const withEnv = JSON.parse(JSON.stringify(wf));
  withEnv.nodes[2].parameters.jsCode += '\nconst x = $env.SECRET_THING;';
  const problems = await validateWorkflow('env.json', JSON.stringify(withEnv), 'telegramChatId');
  assert.ok(problems.some((p) => /environment variable/.test(p)), problems.join('\n'));
});

test('no workflow reads the environment, and each carries a documented Config node', async () => {
  for (const f of ['01-error-alert.json', '02-workflow-backup.json', '03-daily-digest.json']) {
    const text = await read(`workflows/${f}`);
    assert.doesNotMatch(text, /\$env\./, `${f} still reads the environment`);
    const wf = JSON.parse(text);
    const config = wf.nodes.find((n) => n.name === 'Config');
    assert.ok(config, `${f} has no Config node`);
    assert.equal(config.type, 'n8n-nodes-base.set');
    assert.equal(config.parameters.includeOtherFields, true, 'Config must keep the trigger payload');
    for (const a of config.parameters.assignments.assignments) {
      assert.match(a.value, /^REPLACE_WITH_|^main$/, `${f}: ${a.name} is not a placeholder`);
    }
  }
});

test('the docs name every workflow and every variable', async () => {
  const readme = await read('README.md');
  for (const f of ['01-error-alert.json', '02-workflow-backup.json', '03-daily-digest.json']) {
    assert.ok(readme.includes(f), `README does not mention ${f}`);
  }
  const configDoc = await read('docs/CONFIG.md');
  for (const key of ['telegramChatId', 'baseUrl', 'repo', 'branch']) {
    assert.ok(configDoc.includes(key), `CONFIG.md does not document ${key}`);
  }
  assert.match(configDoc, /must be \*\*active\*\*/, 'CONFIG.md must say the Error Workflow has to be active');
});
