#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { DEFAULT_DIR, emptyStats, scan } from '../src/scan.js';
import { review } from '../src/review.js';
import { htmlCard, svgCard, terminalCard } from '../src/card.js';

const HELP = `xqcfy: your coding agents review you as a boss

  npx xqcfy              review from the last 30 days of Claude Code
  npx xqcfy --card       also write xqcfy.html, with a Save as PNG button
  npx xqcfy --days 365   look further back
  npx xqcfy --demo       made-up boss, reads nothing
  npx xqcfy --json       numbers only
  npx xqcfy --dir PATH   read logs from another folder

Reads local logs. Sends nothing anywhere. The card never shows your messages.`;

const DEMO = { ...emptyStats(), prompts: 1284, sessions: 96, activeDays: 24, interrupts: 143, caps: 88, swearing: 61,
  broken: 212, threats: 17, manners: 2, night: 190, agents: 407, biggestSwarm: 53, longestRant: 1140,
  outputTokens: 18_400_000, model: 'claude-opus-5-5' };

function fail(message) {
  console.error(message);
  process.exit(1);
}

let args;
try {
  args = parseArgs({ options: {
    help: { type: 'boolean', short: 'h' }, card: { type: 'boolean' }, demo: { type: 'boolean' },
    json: { type: 'boolean' }, days: { type: 'string', default: '30' }, dir: { type: 'string', default: DEFAULT_DIR },
  } }).values;
} catch (e) { fail(`${e.message}\n\n${HELP}`); }

if (args.help) { console.log(HELP); process.exit(0); }
const days = Number(args.days);
if (!Number.isFinite(days) || days <= 0) fail('--days needs a number above 0, for example --days 90');

const stats = args.demo ? DEMO : await scan({ dir: args.dir, days });
if (!stats.prompts) fail(`No messages from the last ${days} days in ${args.dir}.\nTry --days 365, or --demo to see an example.`);

const r = review(stats);
if (args.json) console.log(JSON.stringify({ days, demo: !!args.demo, stats, review: r }, null, 2));
else console.log(terminalCard(stats, r, { days, demo: args.demo, color: process.stdout.isTTY && !process.env.NO_COLOR }));

if (args.card) {
  const file = path.resolve('xqcfy.html');
  fs.writeFileSync(file, htmlCard(svgCard(stats, r, { days, demo: args.demo })));
  console.error(`\nCard saved to ${file}`);
}
