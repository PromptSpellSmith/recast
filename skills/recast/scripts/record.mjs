#!/usr/bin/env node
// record.mjs <scene.json> <out folder> [--live]
//   A clip (clip.mp4, 60 fps) and a motion log (motion.json) of one interaction.
//   --live uses the reader's own browser through ego-browser, for sites that turn
//   scripts away. Everything else runs in headless Chromium.
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [sceneFile, outArg, ...flags] = process.argv.slice(2);
if (!sceneFile || !outArg) {
  console.error('usage: record.mjs <scene.json> <out folder> [--live]');
  process.exit(1);
}
const scene = { width: 1440, height: 900, scale: 2, pad: 6, ...JSON.parse(fs.readFileSync(sceneFile, 'utf8')) };
const out = path.resolve(outArg);
const core = fileURLToPath(new URL('./core.mjs', import.meta.url));
fs.mkdirSync(out, { recursive: true });

const shot = { format: 'jpeg', quality: 92, maxWidth: scene.width * scene.scale, maxHeight: scene.height * scene.scale, everyNthFrame: 1 };
const did = flags.includes('--live') ? live() : await headless();
console.log(JSON.stringify(did));

// Only the element, never the page round it: a signed-in page shows whose it is.
const { box } = did;
// Headless Chromium sends frames at the page's own size, a real browser at the screen's. Look, don't assume.
const one = path.join(out, 'frames', fs.readdirSync(path.join(out, 'frames')).find((f) => f.endsWith('.jpg')));
const size = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', one], { encoding: 'utf8' });
const [frameWidth, frameHeight] = size.trim().split(',').map(Number);
const k = frameWidth / scene.width;
const even = (n) => Math.floor(n / 2) * 2;
const x = Math.max(0, even((box.x - scene.pad) * k));
const y = Math.max(0, even((box.y - scene.pad) * k));
const w = Math.min(even((box.w + scene.pad * 2) * k), frameWidth - x);
const h = Math.min(even((box.h + scene.pad * 2) * k), frameHeight - y);
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'concat', '-i', path.join(out, 'frames/list.txt'),
  '-vf', `crop=${w}:${h}:${x}:${y},scale=${scene.clipWidth ?? 1280}:-2:flags=lanczos,fps=60`,
  '-c:v', 'libx264', '-crf', '22', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', path.join(out, 'clip.mp4')]);
fs.rmSync(path.join(out, 'frames'), { recursive: true });

async function headless() {
  const { chromium } = await import('./browser.mjs');
  const { record } = await import(core);
  const b = await chromium.launch();
  try {
    const page = await b.newPage({ viewport: { width: scene.width, height: scene.height }, deviceScaleFactor: scene.scale });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
    await page.goto(scene.url, { waitUntil: 'load' });
    await page.waitForTimeout(scene.settle ?? 1200);
    const cdp = await page.context().newCDPSession(page);
    const got = await record({
      evaluate: (f, a) => (a === undefined ? page.evaluate(f) : page.evaluate(f, a)),
      move: (x, y) => page.mouse.move(x, y),
      click: (x, y) => page.mouse.click(x, y),
      startFrames: async (keep) => {
        cdp.on('Page.screencastFrame', (e) => {
          keep(e.metadata.timestamp, e.data);
          cdp.send('Page.screencastFrameAck', { sessionId: e.sessionId }).catch(() => {});
        });
        await cdp.send('Page.startScreencast', shot);
      },
      stopFrames: () => cdp.send('Page.stopScreencast'),
    }, scene, out);
    return { ...got, errors };
  } finally {
    await b.close();
  }
}

/** The same thing inside ego-browser. Its Node runs on the Mac and sees this folder at the same path. */
function live() {
  const js = `
const { record } = await import(${JSON.stringify('file://' + core)});
const scene = ${JSON.stringify(scene)}, shot = ${JSON.stringify(shot)};
await useOrCreateTaskSpace('recast');
await openOrReuseTab(scene.url, { wait: true, timeout: 30 });
const task = await useTaskSpace('recast');
const tabs = await task.pages?.() ?? [];
let page; for (const id of ['p2', 'p1', 'p3', 'p4', 'p5', 'p6']) { try { const q = task.page(id); if ((await q.url()).startsWith(new URL(scene.url).origin)) { page = q; break; } } catch {} }
if (!page) throw new Error('no tab with ' + scene.url);
await page.cdp('Emulation.setDeviceMetricsOverride', { width: scene.width, height: scene.height, deviceScaleFactor: scene.scale, mobile: false });
await page.cdp('Emulation.setFocusEmulationEnabled', { enabled: true });
await page.cdp('Page.bringToFront', {});
await page.waitForTimeout(scene.settle ?? 1500);
let on = false, drain;
const got = await record({
  evaluate: (f, a) => (a === undefined ? page.evaluate(f) : page.evaluate(f, a)),
  move: (x, y) => page.mouse.move(x, y),
  click: async () => { await page.mouse.down(); await page.mouse.up(); },
  startFrames: async (keep) => {
    await page.events(); on = true; await page.cdp('Page.startScreencast', shot);
    drain = (async () => { while (on) { for (const e of await page.events()) if (e.method === 'Page.screencastFrame') { keep(e.params.metadata.timestamp, e.params.data); page.cdp('Page.screencastFrameAck', { sessionId: e.params.sessionId }).catch(() => {}); } await new Promise((r) => setTimeout(r, 6)); } })();
  },
  stopFrames: async () => { on = false; await drain; await page.cdp('Page.stopScreencast', {}); },
}, scene, ${JSON.stringify(out)});
cliLog('RECAST ' + JSON.stringify(got));`;
  const r = spawnSync('ego-browser', ['nodejs'], { input: js, encoding: 'utf8', timeout: 110_000 });
  const line = `${r.stdout}\n${r.stderr}`.split('\n').find((l) => l.startsWith('RECAST '));
  if (!line) throw new Error(`ego-browser gave no recording.\n${r.stdout}\n${r.stderr}`);
  if (!fs.existsSync(path.join(out, 'frames/list.txt')))
    throw new Error(`The browser wrote its frames on the Mac, and ${out} is not shared with it. Use a folder inside the workspace.`);
  return JSON.parse(line.slice(7));
}
