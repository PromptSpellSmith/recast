# What we measured: the shelf on help.x.com

Measured on 2026-12-24 in a real browser at 1440 x 900, from the outside: we moved the
cursor and logged what each part of the drawing did, frame by frame. No code was copied.
Repeat it with `scene-one.json`, `scene-bounce.json` and `scene-word.json`. The page turns scripts away, so
`record.mjs` needs `--live`: your own browser, through [ego lite](https://github.com/citrolabs/ego-lite) on a Mac.
To try the tools without that, use `scene-demo.json`, which films our own cabinet.

Made by Benji Taylor with Joel Epps, @valebearzotti, @dvnahuel, @sanco_dev, @ema_marchisio,
@ragojose, @nicoduc and @alexabraham: https://x.com/benjitaylor/status/2104686733594116320

## The idea

It is a flat line drawing in true one-point perspective. When you point at a box, only its
front face moves, scaled about the vanishing point, and its far end stays put. The dashed
edges between them stretch, so the eye reads a drawer sliding out.

## Numbers

The drawing is 982 x 450 units.

| What | Measured |
|---|---|
| Vanishing point | (491, 204.6): halfway across, 45% down. The same for all five boxes |
| Front face, opened | scale 1.126 (Rules), 1.09 (Account, Safety), 1.063 (Using, Business) |
| Opening | 99% of the way in 440 to 500 ms, the last trace after 620 to 700. Close to cubic-bezier(.33, .9, .2, 1), no overshoot |
| Closing | 99% of the way in 350 to 460 ms. Papers at the same moment |
| The other four boxes | lines and labels to 40% in 300 ms, ease-in-out. The cabinet, the plain blocks and the X do not fade |
| Papers | the first starts about 112 ms after the box, then one every 40 to 60 ms. They rise 4 to 44 units and lean up to 10 degrees |
| A second beat | when the papers are up: a signature writes itself, a padlock shuts, coupons fan out |
| The X, pressed | three hops, 22, 7.4 and 2.3 units, about 990 ms. Stretches to .93 x 1.05 about its base |
| The room | never moves, never fades |
| Cursor on empty shelf | nothing happens |

## The rest of the page

- Outline word in the footer: a second, darker stroke shows through a soft circle that
  follows the cursor. Radius 142 of a 1392-wide drawing, solid to 40%, fades in over 500 ms.
- The five small diagrams in the cards loop slowly on their own and ignore the cursor.
- Scroll past the search field and it becomes a small dark pill at the bottom of the window.

## Corrected

The first version of this table said "everything else fades", and so did prompt v2. The agent
built exactly that: the whole room went pale. The motion log shows only the boxes and their
papers changing (groups 6 and 7 of the drawing), so the row above and prompt v3 were changed.

Speed took us three readings. Counting to the last visible change made v2 look twice as slow as
X, but a soft landing has a tail nobody sees. Counting the label's height on screen made it look
as fast as X, but a few pixels of height change in steps. From the drawing's own coordinates, to
99% of the way: X 440 to 500 ms, Claude's v2 650 to 730, Codex's v2 about 400 (from the screen,
because it draws on its own clock), Claude's two v3 pages 270 to 460. So one page was a little
slow, and "in about 0.6 seconds" in v3 is a small fix, not a big one.

Distance was the real fault. v2's fronts grew by 36% (Claude) and 31% (Codex), X's by 6 to 13%.
