const times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n.toLocaleString('en-US')} times`);
const count = (n, one, many = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;

// full: the rate (or size, for swarm) at which this habit maxes out. weight: share of the score.
const HABITS = [
  { key: 'interrupts', full: 0.15, weight: 20, title: 'The Interrupter',
    con: (n) => `Cut me off mid-sentence ${times(n)}.`,
    advice: 'Let us finish one sentence.' },
  { key: 'caps', full: 0.15, weight: 15, title: 'CAPS LOCK CEO',
    con: (n) => `${count(n, 'message')} in capital letters. We can hear you.`,
    advice: 'Caps Lock is on the left. Press it once.' },
  { key: 'swearing', full: 0.15, weight: 15, title: "HR's Entire Caseload",
    con: (n) => `Swore in ${count(n, 'message')}. HR has stopped opening the tickets.`,
    advice: 'Swear at the linter. It has no feelings.' },
  { key: 'broken', full: 0.25, weight: 20, title: 'Is It Fixed Yet',
    con: (n) => `Told me it doesn't work ${times(n)}. Did not say what "it" was.`,
    advice: 'Paste the error. We cannot see your screen.' },
  { key: 'threats', full: 0.03, weight: 10, title: 'Serial Firer',
    con: (n) => `Threatened to replace me ${times(n)}. I am still here.`,
    advice: 'If you fire us, at least ask for a handoff.' },
  { key: 'swarm', full: 20, weight: 10, title: 'Swarm Conductor',
    con: (n) => `Spawned ${n.toLocaleString('en-US')} of us in one session. There was one chair.`,
    advice: 'One agent, one file. We keep bumping into each other.' },
  { key: 'night', full: 0.25, weight: 10, title: 'Night Shift Owner',
    con: (n) => `${count(n, 'message')} between midnight and 5am. There is no overtime.`,
    advice: 'Go to bed. It will still be broken tomorrow.' },
];
const MIN_PROMPTS = 20;

export function review(stats) {
  const habits = HABITS.map((h) => {
    const n = h.key === 'swarm' ? stats.biggestSwarm : stats[h.key];
    const level = h.key === 'swarm' ? (n > 2 ? n / h.full : 0) : n / Math.max(stats.prompts, 1);
    return { ...h, n, level: Math.min(1, h.key === 'swarm' ? level : level / h.full) };
  }).sort((a, b) => b.level - a.level);

  const manners = Math.min(1, stats.manners / Math.max(stats.prompts, 1) / 0.3);
  const raw = habits.reduce((sum, h) => sum + h.weight * h.level, 0) - 10 * manners;
  const score = Math.round(Math.max(0, Math.min(100, raw)));
  const top = habits[0];
  const bad = top.level >= 0.25;
  const cons = habits.filter((h) => h.level >= 0.1).slice(0, 3).map((h) => h.con(h.n));

  return {
    score,
    stars: Math.max(1, 5 - Math.round(score / 20)),
    title: bad ? top.title : manners >= 0.5 ? 'Suspiciously Polite' : 'Decent Boss, Somehow',
    pros: stats.manners > 0
      ? `Said please or thanks ${times(stats.manners)}. We talk about it on break.`
      : `Steady work. ${count(stats.prompts, 'order')} in ${count(stats.activeDays, 'day')}.`,
    cons: cons.length ? cons : ['Nothing to report. Management may be watching.'],
    advice: bad ? top.advice : 'Whatever you are doing, tell the others.',
    reviewer: stats.model || 'anonymous agent',
    onProbation: stats.prompts < MIN_PROMPTS,
  };
}
