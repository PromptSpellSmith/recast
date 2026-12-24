// The recorder. It moves a cursor through a scene, keeps every frame the browser
// draws with its real time, and writes down what each element did.
// It knows nothing about which browser it is in: see record.mjs.
import fs from 'node:fs';
import path from 'node:path';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ease = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);

/** Runs in the page: a cursor you can see, and a log of what changes. */
function install({ root, cursor }) {
  if (cursor && !document.getElementById('__cursor')) {
    const c = document.createElement('div');
    c.id = '__cursor';
    c.style.cssText =
      'position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;transform:translate(-99px,-99px)';
    // Built as nodes, not markup: some sites forbid innerHTML (Trusted Types).
    const ns = 'http://www.w3.org/2000/svg';
    const s = document.createElementNS(ns, 'svg');
    s.setAttribute('width', '26');
    s.setAttribute('height', '26');
    const p = document.createElementNS(ns, 'path');
    for (const [k, v] of Object.entries({
      d: 'M4 2l0 18 5-4.6 3.4 7.6 3.2-1.4-3.4-7.4 6.8-.6z',
      fill: '#000',
      stroke: '#fff',
      'stroke-width': '1.6',
      'stroke-linejoin': 'round',
    }))
      p.setAttribute(k, v);
    s.append(p);
    c.append(s);
    document.body.append(c);
    addEventListener(
      'pointermove',
      (e) => {
        c.style.transform = `translate(${e.clientX - 4}px,${e.clientY - 2}px)`;
      },
      true
    );
  }
  // The first match that is really on screen: sites keep a hidden phone copy.
  const el = [...document.querySelectorAll(root)].find((e) => {
    const r = e.getBoundingClientRect();
    return r.width > 8 && r.height > 8;
  });
  if (!el) return null;
  el.scrollIntoView({ block: 'center', behavior: 'instant' });
  const all = [el, ...el.querySelectorAll('*')].filter((e) => e.id !== '__cursor');
  const attrs = ['d', 'points', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'transform', 'stroke-dashoffset'];
  const read = (e) => {
    const c = getComputedStyle(e);
    const o = { tf: c.transform, op: c.opacity, st: c.stroke, co: c.color };
    for (const a of attrs) if (e.hasAttribute(a)) o[a] = e.getAttribute(a);
    return o;
  };
  const name = (e) => {
    const o = [];
    for (; e && e !== el.parentNode && e.parentNode; e = e.parentNode)
      o.unshift(e.tagName.toLowerCase() + [...e.parentNode.children].indexOf(e));
    return o.join('/');
  };
  const last = new Map(all.map((e) => [e, read(e)]));
  const log = [];
  const t0 = performance.now();
  window.__probe = { log, t0, on: true };
  (function look() {
    const t = +(performance.now() - t0).toFixed(1);
    for (const e of all) {
      if (!e.isConnected) continue; // some pages draw every frame from scratch
      const now = read(e);
      const was = last.get(e);
      for (const k in now)
        if (now[k] !== was[k]) log.push([t, name(e), k, was[k], now[k]]);
      last.set(e, now);
    }
    if (window.__probe.on) requestAnimationFrame(look);
  })();
  const r = el.getBoundingClientRect();
  return { x: r.x, y: r.y, w: r.width, h: r.height, elements: all.length };
}

/**
 * scene: { root, stops: [{ at: [0..1, 0..1], hold: ms, click?: true }] }
 * `at` is a place inside `root`. page: see the two adapters in record.mjs.
 */
export async function record(page, scene, out) {
  const box = await page.evaluate(install, { root: scene.root, cursor: scene.cursor !== false });
  if (!box) throw new Error(`nothing on screen matches ${scene.root}`);
  const place = ([a, b]) => [box.x + box.w * a, box.y + box.h * b];
  const frames = [];
  const marks = [];
  await page.startFrames((ts, data) => frames.push([ts, data]));
  const t0 = await page.evaluate(() => performance.now() - window.__probe.t0);
  const began = Date.now();
  let cur = place(scene.from ?? [0.5, -0.05]);
  for (const s of scene.stops) {
    const [x, y] = place(s.at);
    const left = Math.round(t0 + Date.now() - began);
    const d = Math.hypot(x - cur[0], y - cur[1]);
    const ms = d < 4 ? 1 : 320 + d * 0.55;
    for (const t = Date.now(); ; ) {
      const k = Math.min(1, (Date.now() - t) / ms);
      // A slight arc: nobody moves a mouse along a ruler.
      const arc = Math.sin(k * Math.PI) * d * 0.05;
      await page.move(cur[0] + (x - cur[0]) * ease(k), cur[1] + (y - cur[1]) * ease(k) - arc);
      if (k >= 1) break;
      await sleep(8);
    }
    cur = [x, y];
    marks.push([Math.round(t0 + Date.now() - began), s.name ?? s.at.join(','), left]);
    if (s.click) await page.click(x, y);
    await sleep(s.hold ?? 1000);
  }
  await page.stopFrames();
  const log = await page.evaluate(() => {
    window.__probe.on = false;
    return window.__probe.log;
  });
  fs.rmSync(path.join(out, 'frames'), { recursive: true, force: true });
  fs.mkdirSync(path.join(out, 'frames'), { recursive: true });
  let list = 'ffconcat version 1.0\n';
  frames.forEach(([ts, data], i) => {
    fs.writeFileSync(path.join(out, 'frames', `${i}.jpg`), Buffer.from(data, 'base64'));
    const next = frames[i + 1]?.[0] ?? ts + 0.4;
    list += `file ${i}.jpg\nduration ${(next - ts).toFixed(4)}\n`;
  });
  fs.writeFileSync(path.join(out, 'frames', 'list.txt'), list);
  fs.writeFileSync(path.join(out, 'motion.json'), JSON.stringify({ box, marks, log }));
  return { box, frames: frames.length, seconds: +(frames.at(-1)[0] - frames[0][0]).toFixed(1), changes: log.length };
}
