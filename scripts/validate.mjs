#!/usr/bin/env node
// Structural checks for the workflow JSON in this pack.
// It cannot replace an import test against a real n8n instance; it catches the
// mistakes that make an import fail or a workflow run half-wired.

import { readdir, readFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SECRET = /(sk-[A-Za-z0-9]{16,}|ghp_[A-Za-z0-9]{20,}|xox[baprs]-|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----)/;

export async function validateWorkflow(file, text, envDoc = '') {
  const problems = [];
  const push = (m) => problems.push(`${file}: ${m}`);

  if (SECRET.test(text)) push('looks like it contains a secret; credentials belong in n8n, not in the JSON');
  if (/\$env\./.test(text)) push('reads an environment variable; on a stock install this throws "access to env vars denied" and on n8n Cloud it cannot be set at all. Use the Config node.');

  let wf;
  try {
    wf = JSON.parse(text);
  } catch (err) {
    push(`not valid JSON (${err.message})`);
    return problems;
  }

  if (!wf.name) push('missing name');
  if (!Array.isArray(wf.nodes) || wf.nodes.length === 0) push('missing nodes array');
  if (!wf.connections || typeof wf.connections !== 'object') push('missing connections object');
  if (!wf.settings || wf.settings.executionOrder !== 'v1') push('settings.executionOrder should be "v1"');
  if (!wf.meta || !wf.meta.description) push('missing meta.description (pack metadata: what this file is for, readable without opening n8n)');

  const names = new Set();
  const ids = new Set();
  for (const node of wf.nodes || []) {
    if (!node.name) push('a node has no name');
    else if (names.has(node.name)) push(`duplicate node name "${node.name}"`);
    names.add(node.name);

    if (!node.id) push(`node "${node.name}" has no id`);
    else if (!UUID.test(node.id)) push(`node "${node.name}" id is not a UUID`);
    else if (ids.has(node.id)) push(`duplicate node id on "${node.name}"`);
    ids.add(node.id);

    if (!node.type) push(`node "${node.name}" has no type`);
    else if (!/^(n8n-nodes-base\.|@n8n\/)/.test(node.type)) push(`node "${node.name}" type "${node.type}" is not an n8n node`);

    if (!Array.isArray(node.position) || node.position.length !== 2 || node.position.some((n) => typeof n !== 'number'))
      push(`node "${node.name}" has no numeric position`);

    if (node.type === 'n8n-nodes-base.code' && !node.parameters?.jsCode && !node.parameters?.pythonCode)
      push(`code node "${node.name}" has no code`);
  }

  for (const [source, outputs] of Object.entries(wf.connections || {})) {
    if (!names.has(source)) push(`connection from unknown node "${source}"`);
    for (const branch of outputs.main || []) {
      for (const link of branch || []) {
        if (!names.has(link.node)) push(`connection to unknown node "${link.node}"`);
        if (link.type !== 'main') push(`connection to "${link.node}" is type "${link.type}"`);
        if (typeof link.index !== 'number') push(`connection to "${link.node}" has no index`);
      }
    }
  }

  const config = (wf.nodes || []).find((n) => n.name === 'Config');
  if (!config) push('no Config node: the pack must configure itself inside the workflow, not from the environment');
  else {
    if (config.type !== 'n8n-nodes-base.set') push('the Config node should be a Set node');
    if (config.parameters?.includeOtherFields !== true)
      push('the Config node must keep the incoming fields (includeOtherFields: true), or it swallows the trigger payload');
    const assignments = config.parameters?.assignments?.assignments || [];
    if (!assignments.length) push('the Config node has no assignments');
    for (const a of assignments) {
      if (!a.value || !String(a.value).trim()) push(`Config value ${a.name} is empty`);
      if (!envDoc.includes(a.name)) push(`Config value ${a.name} is not documented in docs/CONFIG.md`);
    }
  }

  return problems;
}

export async function validateAll() {
  const dir = join(root, 'workflows');
  const envDoc = await readFile(join(root, 'docs', 'CONFIG.md'), 'utf8').catch(() => '');
  const files = (await readdir(dir)).filter((f) => f.endsWith('.json')).sort();
  const out = [];
  for (const file of files) {
    const text = await readFile(join(dir, file), 'utf8');
    out.push(...(await validateWorkflow(file, text, envDoc)));
  }
  return { files, problems: out };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { files, problems } = await validateAll();
  console.log(`checked ${files.length} workflows`);
  if (problems.length) {
    for (const p of problems) console.error(`  ✗ ${p}`);
    process.exit(1);
  }
  console.log('  ✓ structure, connections, node ids, Config node, documentation and secret scan all pass');
}
