# recast

Take a design you love, find out how it works, write it down as a prompt, and have fresh coding
agents build it in your own material.

```
/recast https://help.x.com/en, the shelf at the top. Then publish it to our site.
```

You can also start from a screen recording, a screenshot or just an idea.

## What's here

| Folder | What |
|---|---|
| `skills/recast/` | The skill, with its tools: film an interaction, measure its motion, run a prompt on agents who never saw the original, pack the pages for a site |
| `recasts/<slug>/` | One folder for each design: who made it, what we measured, every version of the prompt, every page the agents made, and the one we'd show |

| Recast | From | Page |
|---|---|---|
| [shelf-that-opens](recasts/shelf-that-opens) | The X Help Center, by Benji Taylor and team | https://promptspellsmith.com/picks/say-how-it-moves |

## Install the skill

```sh
npx skills add <this repository> --skill recast
```

It needs Node, ffmpeg and Playwright. Building with agents needs Claude Code, Codex or both, and
a Linux machine or container with sudo, because each agent works as a separate user who can't see
your files. Run `skills/recast/scripts/bench-setup.sh` once.

## Three rules

1. The maker comes first: their name and their own post, before our version.
2. We copy the idea, never the drawing, the words, the logo or the code.
3. Every version stays, with what was wrong with it.
