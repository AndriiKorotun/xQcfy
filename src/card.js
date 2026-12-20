const stars = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);
const num = (n) => n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${Math.round(n / 1e3)}k` : n.toLocaleString('en-US');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function wrap(text, width) {
  const out = [''];
  for (const word of text.split(' ')) {
    const last = out[out.length - 1];
    if (last && (last + ' ' + word).length > width) out.push(word);
    else out[out.length - 1] = last ? `${last} ${word}` : word;
  }
  return out;
}

const facts = (s) => [
  [num(s.prompts), 'orders given'], [num(s.agents), 'agents spawned'],
  [num(s.longestRant), 'words, longest rant'], [num(s.outputTokens), 'tokens typed for you'],
];
const note = (r, demo) => demo ? 'Demo data. Not a real person.'
  : r.onProbation ? 'On probation: under 20 messages, so do not read much into it.' : '';

export function terminalCard(stats, r, { days = 30, color = false, demo = false } = {}) {
  const W = 62;
  const paint = (code, s) => (color ? `\x1b[${code}m${s}\x1b[0m` : s);
  const row = (text = '', code) => {
    const padded = text.padEnd(W);
    return `│ ${code ? paint(code, padded) : padded} │`;
  };
  const block = (label, lines) => lines.flatMap((t, i) =>
    wrap(t, W - 9).map((l, j) => row(`${(i + j === 0 ? label : '').padEnd(9)}${l}`)));
  const rule = (a, b) => a + '─'.repeat(W + 2) + b;
  const [a, b, c, d] = facts(stats).map(([n, label]) => `${n} ${label}`);
  return [
    rule('╭', '╮'),
    row(`STAFF REVIEW OF MANAGEMENT${`last ${days} days`.padStart(W - 26)}`, '2'),
    row(),
    row(`${stars(r.stars)}  ${r.title}`, '1;33'),
    row(`Boss rage: ${r.score}/100`),
    row(),
    ...block('Pros', [r.pros]),
    ...block('Cons', r.cons),
    ...block('Advice', [r.advice]),
    row(),
    row(`${a.padEnd(31)}${b}`, '2'),
    row(`${c.padEnd(31)}${d}`, '2'),
    row(),
    row(`Reviewed by ${r.reviewer}, still employed`, '2'),
    ...(note(r, demo) ? [row(note(r, demo), '2')] : []),
    rule('╰', '╯'),
  ].join('\n');
}

export function svgCard(stats, r, { days = 30, demo = false } = {}) {
  const sans = 'font-family="Helvetica Neue, Helvetica, Arial, sans-serif"';
  const mono = 'font-family="Menlo, Consolas, monospace"';
  const out = [];
  const text = (x, y, size, s, extra = '') =>
    out.push(`<text x="${x}" y="${y}" font-size="${size}" ${extra.includes('font-family') ? '' : sans} ${extra}>${esc(s)}</text>`);

  text(64, 74, 22, 'Staff review of management', 'fill="#5b6157"');
  text(1136, 74, 22, `last ${days} days`, 'fill="#5b6157" text-anchor="end"');
  text(64, 168, 72, r.title, 'fill="#14170f" font-weight="700" letter-spacing="-2"');
  text(60, 232, 48, stars(r.stars), 'fill="#d4380d"');
  text(1136, 232, 30, `Boss rage ${r.score}/100`, 'fill="#14170f" font-weight="700" text-anchor="end"');

  let y = 300;
  for (const [label, lines] of [['Pros', [r.pros]], ['Cons', r.cons], ['Advice', [r.advice]]]) {
    text(64, y, 26, label, 'fill="#5b6157"');
    for (const l of lines.flatMap((t) => wrap(t, 68))) {
      text(190, y, 28, l, 'fill="#14170f"');
      y += 38;
    }
    y += 12;
  }
  facts(stats).forEach(([n, label], i) => {
    text(64 + i * 275, 582, 34, n, `fill="#14170f" font-weight="700"`);
    text(64 + i * 275, 608, 18, label, 'fill="#5b6157"');
  });
  text(64, 650, 18, note(r, demo) || `Reviewed by ${r.reviewer}, still employed`, 'fill="#5b6157"');
  text(1136, 650, 22, 'npx xqcfy', `fill="#14170f" text-anchor="end" font-weight="700" ${mono}`);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 675" width="1200" height="675">
<rect width="1200" height="675" fill="#e9efdf"/>
<rect x="64" y="536" width="1072" height="2" fill="#14170f"/>
${out.join('\n')}
</svg>`;
}

export function htmlCard(svg) {
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Staff review of management</title>
<style>
body{margin:0;min-height:100vh;display:grid;place-content:center;gap:20px;padding:20px;box-sizing:border-box;background:#14170f;font:16px Helvetica,Arial,sans-serif}
svg{width:min(1000px,calc(100vw - 40px));height:auto;display:block}
button{justify-self:start;font:inherit;font-weight:700;padding:12px 18px;border:0;background:#e9efdf;color:#14170f;cursor:pointer}
button:focus-visible{outline:3px solid #ff7a45;outline-offset:3px}
</style></head><body>
${svg}
<button type="button">Save as PNG</button>
<script>
document.querySelector('button').onclick = () => {
  const img = new Image();
  img.onload = () => {
    const c = Object.assign(document.createElement('canvas'), { width: 2400, height: 1350 });
    c.getContext('2d').drawImage(img, 0, 0, 2400, 1350);
    Object.assign(document.createElement('a'), { href: c.toDataURL('image/png'), download: 'xqcfy.png' }).click();
  };
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(document.querySelector('svg')));
};
</script></body></html>`;
}
