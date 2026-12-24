# The shelf that opens

From the X Help Center, https://help.x.com/en, by Benji Taylor and team (names in `spec.md`).
The story, with everything playable: https://promptspellsmith.com/picks/say-how-it-moves

The idea: only the front of a box moves, along lines that meet at one point. The far end stays
where it was, so the sides stretch and you see a drawer.

| Prompt | What it was | What came back |
|---|---|---|
| `prompts/v1.txt` | A screenshot, and what we liked | Both agents redrew X's shelf and made the whole room swing. Not kept here: the drawing is X's |
| `prompts/v2.txt` | How it works, no picture | The drawers, in cabinets of their own. The room faded, dashes ran across the fronts, boxes came out too far. All three were in our wording |
| `prompts/v3.txt` | The same, with those faults mended, and with keyboard, phone, less motion and timing added | See `runs/v3-*`. This is the one to use |

`runs/` holds the pages as the agents left them. `demo/` is `runs/v3-claude-1`, unchanged.
`spec.md` has the measurements and where we misread them. `RULES.md` is how we judged.

Not checked: Safari, Firefox, a real phone.

## Every run

One prompt, no second message. "Opens to" is how much the front grows (X: 6 to 13%).

| Page | Agent | Time | Cost at API prices | Opens to | What we saw |
|---|---|---|---|---|---|
| v1-claude-1 | Claude Opus 5.6 | 369 s | $1.49 | | A tracing. The room swings, the front leans |
| v1-codex-1 | GPT-6.3 Astra, high | 689 s | not shown by Codex | | A tracing. The room swings, papers fan out |
| v2-claude-1 | Claude Opus 5.6 | 440 s | $1.41 | +36% | Right idea. Room fades, dashes over the fronts, too far |
| v2-codex-1 | GPT-6.3 Astra, high | 712 s | | +31% | The same three faults |
| v3-claude-1 | Claude Opus 5.6 | 362 s | $1.31 | +14% | Passes. "please" types itself |
| v3-claude-2 | Claude Opus 5.6 | 349 s | $1.30 | +13% | Passes |
| v3-codex-1 | GPT-6.3 Astra, high | 632 s | | +9% | Passes. Signs on the boxes, prompts you can read |
| v3-codex-2 | GPT-6.3 Astra, high | 622 s | | +10% | Passes |

"Passes" means yes to all nine questions in `RULES.md`. A script checked the keyboard (all five
boxes), a tap (one box), less motion, errors and width. We answered the rest from film.
Claude Code 2.1.357, Codex 0.180.0.
