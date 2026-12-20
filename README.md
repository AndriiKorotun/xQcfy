# xQcfy

Every other xQc repo teaches you to yell at your agents. This one lets them answer.

![A staff review card: "Swarm Conductor", two stars, boss rage 60/100. Cons: spawned 53 of us in one session, cut me off mid-sentence 143 times. Advice: one agent, one file.](docs/card-demo.svg)

```bash
npx xqcfy
```

That reads your Claude Code logs from the last 30 days and prints the review your agents would leave about you. Every number on the card is counted from your logs. The jokes are ours.

`npx xqcfy --card` also saves a share card with a Save as PNG button. `npx xqcfy --demo` shows a made-up boss first.

## The skill

Then give your agents a fair shot at the job. The skill turns each shout into a real engineering step:

| You shout | It does |
| --- | --- |
| swarm it | Splits the work across up to 4 subagents, each with its own files, then merges and runs the result |
| cook / mega cook | Builds it and runs it. Mega cook also tries the inputs most likely to break it |
| lock in | Smallest fix for one problem. Lists anything else it noticed instead of touching it |
| make no mistakes | Turns your request into a checklist and checks every item against the running result |
| I overcooked | Undoes only the part you walked back |
| git it | Commits the current work so there's a way back. Never pushes |
| you're fired | Writes `HANDOFF.md` and stops |
| you're rehired | Reads `HANDOFF.md`, checks it against the files, carries on |

Long dictated rants work too. When you change your mind halfway, the later version wins.

Every task ends with a shift report. This one is unedited, from a test run:

> okay look the cart total is absolute garbage dude the discount goes on twice, I said TEN PERCENT, ten, no wait make it fifteen, fifteen percent off the items, one time, not on the shipping, and round it to cents. lock in, make no mistakes

```
SHIFT REPORT
Shipped      cart.js: discount applied once at 15% on items only, rounded to cents, shipping excluded. cart.test.js: new test for this.
Checked      npm test: 2 pass, 0 fail. $100 item gives 90.00 (85 plus 5 shipping). $9.99 item gives 13.49 (8.49 plus 5 shipping).
Not checked  Multi-item carts at the free-shipping threshold (4+ lines). Callers outside these files (none in the repo).
Complaint    The discount went on twice and the bug report was one word of "garbage". Seems fair.
```

It went with fifteen, not ten. It also found a second bug in shipping, reported it and left it alone, because you said lock in.

Shouting never counts as permission. "Fire everybody, close everything" got a handoff file. Nothing was deleted.

### Install

Claude Code:

```bash
claude plugin marketplace add AndriiKorotun/xQcfy
claude plugin install xqcfy@xqcfy
```

Codex, Cursor and other agents that read `SKILL.md`:

```bash
npx skills add AndriiKorotun/xQcfy
```

Or copy `skills/xqcfy/` into your agent's skills folder.

## What the review counts

| On the card | Counted as |
| --- | --- |
| Interruptions | Times you stopped the agent mid-reply |
| Capital letters | Messages with two or more shouted words. API, JSON and similar don't count |
| Swearing, "doesn't work", threats to switch tools | Messages that contain them |
| Night shift | Messages sent between midnight and 5am |
| Biggest swarm | Most subagents spawned in one session |
| Please and thanks | Lowers your rage score |

Only messages you typed count. Pasted text, code, file contents and messages from other agents are skipped. Under 20 messages, the card says you're on probation.

Everything runs on your machine. Nothing is sent anywhere, and the card never shows your messages. Logs are read from `~/.claude/projects`, or `--dir` if you point it somewhere else. Only English messages are recognized for now.

Node 18 or newer. No dependencies.

---

Unofficial fan project inspired by xQc's December 2026 vibe-coding streams. Not affiliated with or endorsed by xQc, Anthropic, OpenAI or Roblox. MIT license.
