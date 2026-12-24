---
name: recast
description: Take a design you love, find out how it works, write it down as a prompt, and have fresh coding agents build it in your own material. Use for "/recast <website, video, screenshot or idea>", "reverse-engineer this interaction", "how does this animation work", "turn this design into a prompt", "recreate this UI with Claude or Codex". Films the interaction, measures its motion, credits the maker, tests the prompt on agents who never saw the original, and saves the whole trail.
---

# Recast

Melt a design down to the idea, then cast it again in your own metal. What you hand over is
a prompt that works for a stranger, not a copy of someone's page.

Three things decide whether it's good:

- **A picture can't carry motion.** Give an agent a screenshot and it traces the drawing and
  guesses the rest. Watch the thing move, and say how it works.
- **Name the idea in one sentence.** "Only the front moves, the far end stays put" did more
  than any list of numbers. If you can't say it in one sentence, keep watching.
- **The test is a fresh agent.** If it needs a second message, the prompt isn't finished.

## 1. Start the folder

`recasts/<slug>/` in this repo, or `./recasts/<slug>/` anywhere else. Everything goes there.

Find who made it before anything else: their own post, video or write-up. Write name and
link at the top of `spec.md`. No maker found: say so there.

## 2. Watch it

| You were given | Do this |
|---|---|
| A website | Write `scene.json` (below), then `node scripts/record.mjs scene.json <out>` |
| A website that turns scripts away | The same with `--live`: the reader's own browser, if `ego-browser` ([ego lite](https://github.com/citrolabs/ego-lite), Mac only) is there. Never work around a bot check |
| A video | `ffmpeg -i clip.mp4 -vf "fps=12,scale=960:-1,tile=4x4" sheet-%02d.png`, and read the sheets in order |
| A picture | You can see the look, not the motion. Say in `spec.md` that the motion is your guess |
| An idea | Skip to step 4 |

```json
{ "url": "https://...", "root": "css selector of the one thing",
  "stops": [ { "name": "opens", "at": [0.2, 0.4], "hold": 1600 },
             { "name": "closes", "at": [0.5, 0.02], "hold": 1000 } ] }
```

`at` is a place inside `root`, 0 to 1. `"click": true` presses. Go back to empty ground between
two things, or one leaving and the next arriving run together. You get `clip.mp4` and
`motion.json`. Then `node scripts/measure.mjs <out>/motion.json` says what moved, how far, how
long and on what curve. Compare speeds by `near` (99% of the way), not `ms`: a soft landing has
a long tail nobody sees.

The clip is cropped to `root`. In a signed-in browser, check that no name, face or handle is
inside it before the clip goes anywhere. `--live` needs an output folder the Mac can see.

Watch the clip at full speed as well as reading the log. The second beat, such as a signature
that writes itself once the paper is up, is easy to miss in numbers.

## 3. Say how it works

`spec.md`: the idea in one sentence, a table of what you measured, and what does **not** move.
Look at behaviour from the outside. Don't copy their code, drawings, words or logo.

Write `RULES.md` now, before you see a result: six to nine yes-or-no questions a stranger could
answer from a film. One of them is always "Is the drawing its own?"

## 4. Write the prompt

Plain words, in this order: what it's for, how it looks, how it moves, what stays still, what
happens when you leave. Then the limits (one file, no libraries). Put what a reader will change
in one place near the top. No picture, no link to the original, no maker's name: the prompt has
to stand alone.

Leave numbers out of the first version. Add one only when a build got that thing wrong.

## 5. Build it with agents who never saw it

`scripts/bench-setup.sh` once per container, then one from each, at the same time:

```sh
scripts/build.sh claude prompts/v1.txt <out>/v1-claude
scripts/build.sh codex  prompts/v1.txt <out>/v1-codex
```

Tell the user before you start more than four: each one costs money.

For each page run `node scripts/check.mjs <out>/index.html "<a label on the moving thing>" <out>/look`:
keyboard, phone, less motion, errors, how far and how fast. Then film it with the same kind of
scene, answer the questions in `RULES.md` from the film, and open the file yourself. For each "no", change one sentence in the prompt, not the page. Save
every version. When two agents make the
same mistake, the mistake is yours: read your own sentence again. Stop when both pass with the
same prompt and no second message, or after three rounds; then say what still fails.

## 6. Leave the trail

```
recasts/<slug>/
  spec.md      who made it, the idea, the numbers
  RULES.md     the questions, written first
  prompts/     every version, as sent
  runs/        every page as the agent left it, with time and cost
  prompt.md    the one to use
  demo/        the page you'd show, and what you changed in it by hand, if anything
  README.md    what happened, what went wrong, what we didn't check
```

## 7. Publish, if asked

Follow the project's own publishing notes, if it has them (look for `recast-publish.md`). Without
any, stop here and hand over the folder. Wherever it goes:

- The maker's name and their own post come before your version.
- Your clips of their page are short, silent and only as many as the point needs.
- Say what a person did by hand. Show the versions that failed.
