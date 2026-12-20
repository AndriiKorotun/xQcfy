import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { addPrompt, cleanPrompt, emptyStats, htmlCard, review, scan, svgCard, terminalCard } from '../src/index.js';

const BIN = fileURLToPath(new URL('../bin/xqcfy.js', import.meta.url));
const NOON = new Date(2026, 11, 20, 12).getTime();
let n = 0;
const user = (text, extra = {}) => ({ type: 'user', uuid: `u${n++}`, sessionId: 's1',
  timestamp: new Date(NOON).toISOString(), message: { role: 'user', content: text }, ...extra });
const bot = (id, content, output_tokens, extra = {}) => ({ type: 'assistant', uuid: `a${n++}`, sessionId: 's1',
  timestamp: new Date(NOON).toISOString(), message: { id, model: 'claude-opus-5-5', content, usage: { output_tokens } }, ...extra });

function logs(...files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'xqcfy-'));
  files.forEach((lines, i) => fs.writeFileSync(path.join(dir, `${i}.jsonl`),
    lines.map((l) => (typeof l === 'string' ? l : JSON.stringify(l))).join('\n')));
  return dir;
}
const run = (...files) => scan({ dir: logs(...files), now: NOON + 1000 });
const flags = (text) => { const s = emptyStats(); addPrompt(s, text, new Date(NOON)); return s; };

test('counts only messages a person sent', async () => {
  const s = await run([
    user('fix it'),
    user([{ type: 'text', text: 'now the footer' }], { origin: { kind: 'human' } }),
    user('fuck, a subagent said this', { origin: { kind: 'peer' } }),
    user('injected', { isMeta: true }),
    user('inside a subagent', { isSidechain: true }),
    user([{ type: 'tool_result', content: 'still broken' }], { toolUseResult: {} }),
    user('This session is being continued from a previous conversation'),
    { type: 'attachment', timestamp: new Date(NOON).toISOString(), sessionId: 's1', uuid: 'q1',
      attachment: { type: 'queued_command', origin: { kind: 'human' }, source_uuid: 'q', prompt: 'please hurry' } },
    { type: 'attachment', timestamp: new Date(NOON).toISOString(), sessionId: 's1', uuid: 'q2',
      attachment: { type: 'queued_command', origin: { kind: 'peer' }, prompt: 'report' } },
  ]);
  assert.equal(s.prompts, 3);
  assert.equal(s.swearing, 0);
  assert.equal(s.broken, 0);
  assert.equal(s.manners, 1);
});

test('interrupts are counted apart from prompts', async () => {
  const s = await run([user('go'), user([{ type: 'text', text: '[Request interrupted by user for tool use]' }])]);
  assert.deepEqual([s.prompts, s.interrupts], [1, 1]);
});

test('resumed sessions and split replies are not counted twice', async () => {
  const same = user('go');
  const spawn = { type: 'tool_use', id: 't1', name: 'Agent', input: {} };
  const s = await run([same, bot('m1', [{ type: 'text' }], 10), bot('m1', [spawn], 90)], [same, bot('m1', [spawn], 90)]);
  assert.deepEqual([s.prompts, s.agents, s.biggestSwarm, s.outputTokens], [1, 1, 1, 90]);
});

test('old messages, broken lines and missing folders are skipped', async () => {
  const s = await run([user('old', { timestamp: '2020-01-01T00:00:00Z' }), '{"type":"user","mess', user('new')]);
  assert.equal(s.prompts, 1);
  assert.equal((await scan({ dir: '/no/such/folder' })).prompts, 0);
});

test('pasted text and code do not count against the boss', () => {
  assert.equal(cleanPrompt('look <pasted_content id="8c">FUCK THIS</pasted_content id="8c"> `rm WTF` ```\nSHIT\n``` ok').replace(/\s+/g, ' '), 'look ok');
});

test('habit detection', () => {
  assert.equal(flags('WHY IS THE BUTTON GONE').caps, 1);
  assert.equal(flags('return JSON from the API over HTTP').caps, 0);
  assert.equal(flags("it still doesn't load").broken, 1);
  assert.equal(flags('fix the broken-link checker').broken, 0);
  assert.equal(flags('I will go back to Codex').threats, 1);
  assert.equal(flags('fire the onClick event').threats, 0);
  assert.equal(flags('pass the class to the assistant').swearing, 0);
});

test('review stays in range, uses real counts and flags small samples', () => {
  const calm = review({ ...emptyStats(), prompts: 100, activeDays: 4, manners: 60 });
  assert.deepEqual([calm.stars, calm.score, calm.title], [5, 0, 'Suspiciously Polite']);
  const s = { ...emptyStats(), prompts: 100, interrupts: 100, caps: 100, swearing: 100, broken: 100, threats: 100, night: 100, biggestSwarm: 500 };
  const worst = review(s);
  assert.deepEqual([worst.stars, worst.score, worst.cons.length], [1, 100, 3]);
  assert.match(review({ ...emptyStats(), prompts: 100, interrupts: 41 }).cons[0], /41 times/);
  assert.equal(review({ ...emptyStats(), prompts: 3 }).onProbation, true);
});

test('cards keep their shape and escape text', () => {
  const s = { ...emptyStats(), prompts: 1, model: '<script>' };
  const r = review(s);
  assert.equal(new Set(terminalCard(s, r).split('\n').map((l) => l.length)).size, 1);
  const html = htmlCard(svgCard(s, r));
  assert.ok(!html.includes('by <script>'));
});

test('command line: demo, json, card, empty logs and bad input', () => {
  assert.match(execFileSync('node', [BIN, '--demo'], { encoding: 'utf8' }), /Demo data/);
  const dir = logs([user('SECRET-PROJECT is broken again')]);
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'xqcfy-'));
  const out = spawnSync('node', [BIN, '--dir', dir, '--days', '9999', '--json', '--card'], { encoding: 'utf8', cwd });
  assert.equal(JSON.parse(out.stdout).stats.broken, 1);
  assert.ok(!(out.stdout + fs.readFileSync(path.join(cwd, 'xqcfy.html'))).includes('SECRET-PROJECT'));
  for (const bad of [['--dir', cwd], ['--days', 'x'], ['--nope']]) assert.equal(spawnSync('node', [BIN, ...bad]).status, 1);
});
