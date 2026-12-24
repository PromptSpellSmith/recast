# recast

Take a design you love, find out how it works, write it down as a prompt, and have fresh coding agents build it in your own material.

<a href="https://promptspellsmith.com/play/shelf-that-opens/demo/"><img src="recasts/shelf-that-opens/demo.gif" width="800" alt="A line drawing of an open cabinet with five boxes of paper files. The cursor moves to a box and its front slides out like a drawer, the papers rise, and the other boxes turn pale."></a>

Claude Opus 5.6 built this in six minutes from [one prompt](recasts/shelf-that-opens/prompts/v3.txt), and nobody touched the page afterwards. It had never seen the design it comes from: the shelf in [X's Help Center](https://help.x.com/en), by [Benji Taylor and team](https://x.com/benjitaylor/status/2104686733594116320). [Try it](https://promptspellsmith.com/play/shelf-that-opens/demo/).

[![test](https://github.com/PromptSpellSmith/recast/actions/workflows/test.yml/badge.svg)](https://github.com/PromptSpellSmith/recast/actions/workflows/test.yml)

## Why not just send a screenshot?

We tried. Two agents got a screenshot and a description of what we liked. Both traced X's drawing nearly line for line, and both guessed the motion wrong.

Then we watched the thing move, and the trick turned out to be one sentence: **only the front moves, and the far end stays where it was**. The dashed sides stretch, and your eye sees a drawer. Agents who got that sentence and no picture built the drawer the first time, in cabinets of their own.

| Prompt | What came back |
|---|---|
| [v1](recasts/shelf-that-opens/prompts/v1.txt): a screenshot, and what we liked | Two tracings. The whole room swings |
| [v2](recasts/shelf-that-opens/prompts/v2.txt): how it works, no picture | Two drawers, with the same three faults. All three were in our wording |
| [v3](recasts/shelf-that-opens/prompts/v3.txt): those faults mended, plus what the page still lacked: keyboard, phone, less motion, how fast it settles | Four out of four pass, and no two look alike |

The whole story, with six cabinets to open: [Say how it moves](https://promptspellsmith.com/picks/say-how-it-moves).

## Use it

```sh
npx skills add PromptSpellSmith/recast
```

Then, in Claude Code or Codex:

```
/recast https://example.com, the way the menu unfolds
```

You can also start from a screen recording, a screenshot or an idea. It finds out who made the thing, films it, measures it, writes the prompt, tries it on agents who never saw the original, and mends the sentence that went wrong.

Only want the measuring? That part needs only Node 22 and ffmpeg:

```sh
git clone https://github.com/PromptSpellSmith/recast && cd recast
npm ci && npx playwright install chromium

node skills/recast/scripts/record.mjs recasts/shelf-that-opens/scene-demo.json out
node skills/recast/scripts/measure.mjs out/motion.json
```

The first films it and logs every part that moved. The second says what moved, how far, how long and on what curve.

A scene is a page, one element and a few places to put the cursor. Copy [this one](recasts/shelf-that-opens/scene-demo.json).

**Before you let it build:** each agent works as a separate Linux user, so that it can't peek at the original. `bench-setup.sh` makes that user, closes your home folder to it, and gives it a copy of your Codex sign-in. It's meant for a container you can throw away, and refuses to run anywhere else unless you insist. Each build costs money too: ours were about $1.30 to $1.50 on Opus.

## Three rules

1. The maker comes first: their name and their own post, before our version.
2. We copy the idea, never the drawing, the words, the logo or the code.
3. Every version stays, with what was wrong with it.

## What's here

| | |
|---|---|
| [`skills/recast/`](skills/recast) | The skill and its tools |
| [`recasts/`](recasts) | One folder for each design: who made it, what we measured, every prompt, every page the agents left |
| [`test/`](test) | Feeds `measure.mjs` curves we know, and opens every page with a keyboard, a tap and motion turned off |

## Not checked yet

One recast so far. We've run the tools on Linux only. Safari, Firefox and a real phone are still to do, and nobody has taken `/recast` from start to finish on a video or a bare idea. If you do, tell us where it broke.

Seen something beautiful? [Ask for a recast](https://github.com/PromptSpellSmith/recast/issues/new?template=recast.yml), or send one.

MIT for the code, the prompts and the pages the agents made. The design in `recasts/shelf-that-opens` belongs to its makers.
