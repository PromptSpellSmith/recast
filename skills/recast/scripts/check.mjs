#!/usr/bin/env node
// check.mjs <index.html> <label> [out folder]
//   The part of judging a machine can do. <label> is the exact text on one thing that moves.
//   idle: percent of the page that changes when nobody touches it. keys: what each Tab reached,
//   and how much of the page changed. calm: with less motion asked for, everything should have
//   happened by 90 ms, so "later" should be 0. slide: how far the label's own box grew, and when
//   it was 99% there. That time is read off the screen, so it is rough: measure.mjs is exact.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from './browser.mjs';

const [file, label, out] = process.argv.slice(2);
if (!file || !label) {
  console.error('usage: check.mjs <index.html> <label> [out folder]');
  process.exit(1);
}
if (out) fs.mkdirSync(out, { recursive: true });
const url = /^https?:/.test(file) ? file : `file://${path.resolve(file)}`;
const b = await chromium.launch();
const problems = new Set();

async function open(opt = {}) {
  const c = await b.newContext({ viewport: { width: 1440, height: 900 }, ...opt });
  const p = await c.newPage();
  p.on('pageerror', (e) => problems.add(String(e).slice(0, 160)));
  p.on('request', (r) => {
    if (/^https?:/.test(r.url()) && !r.url().startsWith(url)) problems.add(`asks ${r.url().slice(0, 90)}`);
  });
  await p.goto(url);
  await p.waitForTimeout(1500);
  return p;
}
const shot = async (p, name) => {
  const png = await p.screenshot(out && name ? { path: path.join(out, `${name}.png`) } : {});
  return png.toString('base64');
};
/** Percent of the picture that differs, worked out in a blank page so we need no image library. */
const lab = await (await b.newContext()).newPage();
const diff = (a, c) =>
  lab.evaluate(async ([a, c]) => {
    const px = async (s) => {
      const i = new Image();
      i.src = `data:image/png;base64,${s}`;
      await i.decode();
      const k = new OffscreenCanvas(360, Math.round((360 * i.height) / i.width)).getContext('2d');
      k.drawImage(i, 0, 0, k.canvas.width, k.canvas.height);
      return k.getImageData(0, 0, k.canvas.width, k.canvas.height).data;
    };
    const [x, y] = [await px(a), await px(c)];
    let n = 0;
    for (let i = 0; i < x.length; i += 4) if (Math.abs(x[i] - y[i]) > 24) n++;
    return +((400 * n) / x.length).toFixed(1);
  }, [a, c]);
const find = (p) =>
  p.evaluate((w) => {
    const e = [...document.querySelectorAll('text,span,div,b,p,h2,h3,a,button')]
      .filter((e) => e.textContent.trim() === w && !e.closest('nav,header,dialog,footer'))
      .filter((e) => e.getBoundingClientRect().width > 8)
      .pop();
    if (!e) return null;
    window.__label = e;
    const r = e.getBoundingClientRect();
    return [r.x + r.width / 2, r.y + r.height / 2];
  }, label);

const did = { file: path.basename(path.dirname(path.resolve(file))) };
{
  const p = await open();
  const rest = await shot(p, 'rest');
  await p.waitForTimeout(700);
  did.idle = await diff(rest, await shot(p));
  did.keys = [];
  for (let i = 0; i < 10; i++) {
    await p.keyboard.press('Tab');
    await p.waitForTimeout(900);
    const on = await p.evaluate(() => {
      const e = document.activeElement;
      return (e.getAttribute('aria-label') || e.textContent || e.placeholder || e.tagName).trim().replace(/\s+/g, ' ').slice(0, 24);
    });
    did.keys.push(`${on}: ${await diff(rest, await shot(p))}`);
  }
  await p.context().close();
}
{
  const p = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  did.sideways = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  const rest = await shot(p, 'phone');
  const at = await find(p);
  if (at && at[1] < 844) {
    await p.touchscreen.tap(...at);
    await p.waitForTimeout(1500);
    did.tap = await diff(rest, await shot(p, 'phone-tap'));
  }
  await p.context().close();
}
{
  const p = await open({ reducedMotion: 'reduce' });
  const at = await find(p);
  if (at) {
    const rest = await shot(p);
    await p.mouse.move(...at);
    await p.waitForTimeout(90);
    const soon = await shot(p);
    await p.waitForTimeout(1500);
    did.calm = { at90ms: await diff(rest, soon), later: await diff(soon, await shot(p)) };
  }
  await p.context().close();
}
{
  const p = await open();
  const at = await find(p);
  if (at) {
    await p.evaluate((w) => {
      window.__t = [];
      const t0 = performance.now();
      (function look() {
        const e = window.__label.isConnected
          ? window.__label
          : [...document.querySelectorAll('text,span,div,b,p')].find((e) => e.textContent.trim() === w && e.getBoundingClientRect().width > 8);
        const r = e?.getBoundingClientRect();
        if (r) window.__t.push([performance.now() - t0, r.height, r.width, r.x, r.y]);
        if (performance.now() - t0 < 2500) requestAnimationFrame(look);
      })();
    }, label);
    await p.mouse.move(at[0], at[1] + 4);
    await p.waitForTimeout(2700);
    const t = await p.evaluate(() => window.__t);
    // Time it by whatever travels furthest: a few pixels of height change in steps.
    const far = (i) => Math.abs(t.at(-1)[i] - t[0][i]);
    const by = [1, 2, 3, 4].sort((a, c) => far(c) - far(a))[0];
    const at99 = (x) => (x[by] - t[0][by]) / (t.at(-1)[by] - t[0][by]);
    const began = t.find((x) => at99(x) > 0.004)?.[0];
    did.slide = { grows: +(t.at(-1)[2] / t[0][2]).toFixed(3), near: Math.round((t.find((x) => at99(x) >= 0.99)?.[0] ?? NaN) - began), past: +Math.max(...t.map(at99)).toFixed(3) };
    await shot(p, 'open');
  }
  await p.context().close();
}
await b.close();
did.problems = [...problems];
console.log(JSON.stringify(did));
