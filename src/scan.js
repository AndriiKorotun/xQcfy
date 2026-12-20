import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';

export const DEFAULT_DIR = path.join(
  process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'projects');

// Text the user did not type: pastes, editor context, reminders, code.
const NOT_TYPED = [
  /<(pasted_content|system-reminder|ide_[a-z_]+|local-command-[a-z]+|command-[a-z]+|bash-[a-z]+|task-notification|agent-message)\b[^>]*>[\s\S]*?<\/\1[^>]*>/g,
  /```[\s\S]*?(```|$)/g,
  /`[^`\n]*`/g,
  /https?:\/\/\S+/g,
];
const ACRONYMS = new Set(('API APIS JSON HTML CSS SQL URL URLS HTTP HTTPS JWT SDK CLI CPU GPU RAM AWS GCP DNS SSH SSL TLS ' +
  'PDF PNG SVG JPG GIF CSV XML YAML TOML README TODO MVP SEO CRUD REST CORS DOM NPM IDE LLM MCP RAG PR UI UX AI QA DB ID ' +
  'SMS OTP OAUTH USD EUR FAQ EOF ENV USA CEO ASCII UTF GET POST PUT PATCH DELETE NULL TRUE FALSE SKILL CLAUDE AGENTS').split(' '));

const PATTERNS = {
  swearing: /\b(f+u+c+k\w*|wtf|shit\w*|bullshit|damn|goddamn|crap|ass|asshole|bitch)\b/i,
  broken: /\b(still (not|no|broken|fail\w*|wrong|the same|doesn'?t|isn'?t|can'?t|won'?t)|(doesn'?t|does not|isn'?t|is not|not|didn'?t) work(ing)?|broke(n)? again|same (error|bug|problem|issue))\b/i,
  threats: /\b(you(’|')?re fired|fire (you|yourself|everybody|everyone)|replace you|(switch(ing)?|go(ing)?|move|moving) (back )?to (codex|gpt|chatgpt|gemini|cursor|grok|claude)|cancel(l?ing)? my (subscription|plan)|last chance|or else)\b/i,
  manners: /\b(please|pls|plz|thanks|thank you|thx|ty)\b/i,
};

export function emptyStats() {
  return {
    prompts: 0, sessions: 0, activeDays: 0, interrupts: 0, caps: 0, swearing: 0, broken: 0,
    threats: 0, manners: 0, night: 0, agents: 0, biggestSwarm: 0, longestRant: 0,
    outputTokens: 0, model: null,
  };
}

export function cleanPrompt(text) {
  return NOT_TYPED.reduce((t, re) => t.replace(re, ' '), text).trim();
}

const isShouting = (text) =>
  (text.match(/\b[A-Z]{2,}\b/g) || []).filter((w) => !ACRONYMS.has(w)).length >= 2;

export function addPrompt(stats, text, when) {
  stats.prompts++;
  if (isShouting(text)) stats.caps++;
  for (const key of Object.keys(PATTERNS)) if (PATTERNS[key].test(text)) stats[key]++;
  const words = text.split(/\s+/).filter(Boolean).length;
  stats.longestRant = Math.max(stats.longestRant, words);
  if (when && when.getHours() < 5) stats.night++;
}

const textOf = (content) =>
  typeof content === 'string' ? content
    : Array.isArray(content) ? content.filter((b) => b.type === 'text').map((b) => b.text).join('\n') : '';

// Returns the raw text of a message a person sent, or null for everything else.
function humanText(line) {
  if (line.type === 'attachment') {
    const a = line.attachment;
    if (a?.type !== 'queued_command' || a.origin?.kind !== 'human') return null;
    return textOf(a.prompt);
  }
  if (line.type !== 'user' || line.isMeta || line.isSidechain || line.isCompactSummary) return null;
  if (line.toolUseResult !== undefined) return null;
  if (line.origin && line.origin.kind !== 'human') return null;
  const text = textOf(line.message?.content);
  return /^\s*(<agent-message|<task-notification|This session is being continued from)/.test(text) ? null : text;
}

function* walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else if (e.name.endsWith('.jsonl')) yield p;
  }
}

export async function scan({ dir = DEFAULT_DIR, days = 30, now = Date.now() } = {}) {
  const stats = emptyStats();
  if (!fs.existsSync(dir)) return stats;
  const since = now - days * 864e5;
  const seen = new Set(), sessions = new Set(), activeDays = new Set();
  const tokens = new Map(), models = new Map(), swarms = new Map();

  for (const file of walk(dir)) {
    if (fs.statSync(file).mtimeMs < since) continue;
    const lines = readline.createInterface({ input: fs.createReadStream(file), crlfDelay: Infinity });
    for await (const raw of lines) {
      if (!/"type":"(user|assistant|queued_command)"/.test(raw)) continue;
      let line;
      try { line = JSON.parse(raw); } catch { continue; } // a session still being written can end mid-line
      const when = new Date(line.timestamp);
      if (!(when.getTime() >= since)) continue;

      if (line.type === 'assistant' && line.message) {
        const { id, model, usage, content } = line.message;
        // One reply spans several lines that repeat its usage, so keep the largest per id.
        tokens.set(id, Math.max(tokens.get(id) || 0, usage?.output_tokens || 0));
        if (line.isSidechain) continue;
        if (model && !model.startsWith('<')) {
          if (!models.has(model)) models.set(model, new Set());
          models.get(model).add(id);
        }
        for (const b of Array.isArray(content) ? content : []) {
          if (b.type !== 'tool_use' || !['Agent', 'Task'].includes(b.name) || seen.has(b.id)) continue;
          seen.add(b.id);
          stats.agents++;
          swarms.set(line.sessionId, (swarms.get(line.sessionId) || 0) + 1);
        }
        continue;
      }

      const text = humanText(line);
      if (!text) continue;
      const id = line.attachment?.source_uuid || line.uuid;
      if (id && seen.has(id)) continue; // resumed sessions copy their history
      if (id) seen.add(id);
      if (text.startsWith('[Request interrupted')) { stats.interrupts++; continue; }
      const typed = cleanPrompt(text);
      if (!typed && !text.includes('<pasted_content')) continue;
      addPrompt(stats, typed, when);
      sessions.add(line.sessionId);
      activeDays.add(when.toDateString());
    }
  }
  stats.sessions = sessions.size;
  stats.activeDays = activeDays.size;
  stats.biggestSwarm = Math.max(0, ...swarms.values());
  stats.outputTokens = [...tokens.values()].reduce((a, b) => a + b, 0);
  stats.model = [...models].sort((a, b) => b[1].size - a[1].size)[0]?.[0] || null;
  return stats;
}
