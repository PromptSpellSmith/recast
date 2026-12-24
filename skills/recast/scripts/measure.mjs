#!/usr/bin/env node
// measure.mjs <motion.json>: what moved at each stop, how far, how long, on what curve.
// Put a stop on empty ground between two things, or one leaving and the next arriving
// run together and the numbers mean nothing.
// ms: until the last change. near: until 99% of the way, which is what the eye calls done.
import fs from 'node:fs';

const { marks, log, box } = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
// "none" is the matrix that does nothing, or a bounce that ends where it began can't be read.
const nums = (v) => (v === 'none' ? [1, 0, 0, 1, 0, 0] : (String(v).match(/-?\d*\.?\d+(?:e-?\d+)?/g) ?? []).map(Number));

/** y of a cubic-bezier at time x */
function bezier([x1, y1, x2, y2], x) {
  let lo = 0, hi = 1, m = 0.5;
  const at = (a, b, t) => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t * t * b + t ** 3;
  for (let i = 0; i < 30; i++) (at(x1, x2, (m = (lo + hi) / 2)) < x ? (lo = m) : (hi = m));
  return at(y1, y2, m);
}
const CURVES = {
  linear: [0, 0, 1, 1], ease: [0.25, 0.1, 0.25, 1], 'ease-in-out': [0.42, 0, 0.58, 1], 'ease-out': [0, 0, 0.58, 1],
  'out-cubic': [0.33, 1, 0.68, 1], 'out-quart': [0.25, 1, 0.5, 1], 'out-quint': [0.22, 1, 0.36, 1], 'out-expo': [0.16, 1, 0.3, 1],
  '(.33,.9,.2,1)': [0.33, 0.9, 0.2, 1], 'in-out-cubic': [0.65, 0, 0.35, 1],
};

/** One element's one property between two stops, as progress 0..1 along its own main number. */
function motion(rows) {
  const from = nums(rows[0][3]);
  const to = nums(rows.at(-1)[4]);
  if (!from.length || from.length !== to.length) return { to: rows.at(-1)[4] };
  // Follow whichever number travels furthest, even if it comes back to where it was (a bounce).
  let best = 0, far = -1;
  from.forEach((f, i) => {
    const reach = Math.max(...rows.map((r) => Math.abs((nums(r[4])[i] ?? f) - f)));
    if (reach > far) (far = reach), (best = i);
  });
  const a = from[best], b = to[best];
  const path = rows.map((r) => [r[0], nums(r[4])[best]]);
  const t0 = rows[0][0] - 8, ms = Math.round(rows.at(-1)[0] - t0);
  const all = path.map((p) => p[1]);
  const o = { from: +a.toFixed(2), to: +b.toFixed(2), low: +Math.min(...all).toFixed(2), high: +Math.max(...all).toFixed(2), ms };
  if (!far) return null;
  if (Math.abs(b - a) <= far * 0.05) o.returns = true;
  if (Math.abs(b - a) > far * 0.5 && path.length > 6) {
    const p = path.map(([t, v]) => [(t - t0) / ms, (v - a) / (b - a)]);
    // A soft landing has a long tail nobody sees. Compare speeds by this, not by ms.
    o.near = Math.round((p[p.findLastIndex((q) => q[1] < 0.99) + 1]?.[0] ?? 1) * ms);
    const past = Math.max(...p.map((q) => q[1])) - 1;
    if (past > 0.01) o.overshoot = `${(past * 100).toFixed(0)}%`;
    else o.curve = Object.entries(CURVES).map(([n, c]) => [n, p.reduce((s, [x, y]) => s + (bezier(c, x) - y) ** 2, 0) / p.length]).sort((x, y) => x[1] - y[1])[0][0];
  }
  return o;
}

console.log(`element ${Math.round(box.w)} x ${Math.round(box.h)}, ${box.elements} parts`);

// Whole motions first: a pause of 60 ms ends one and starts the next. Then each
// belongs to the stop the cursor was heading for when it began.
const rowsOf = new Map();
for (const l of log) {
  const k = `${l[1]} ${l[2]}`;
  if (!rowsOf.has(k)) rowsOf.set(k, []);
  rowsOf.get(k).push(l);
}
const runs = [...rowsOf].flatMap(([k, rows]) => {
  const cut = [[rows[0]]];
  for (let i = 1; i < rows.length; i++)
    if (rows[i][0] - rows[i - 1][0] > 60) cut.push([rows[i]]);
    else cut.at(-1).push(rows[i]);
  return cut.map((r) => [k, r]);
});
const first = runs.reduce((m, [, r]) => {
  const at = marks.findLastIndex((s) => s[2] <= r[0][0] + 20);
  return m.set(at, Math.min(m.get(at) ?? Infinity, r[0][0]));
}, new Map());

marks.forEach(([, name, left], i) => {
  const until = marks[i + 1]?.[2] ?? Infinity;
  const mine = runs.filter(([, r]) => r[0][0] >= left - 20 && r[0][0] < until - 20);
  console.log(`\n== ${name}: ${mine.length} motions (times count from the first one)`);
  const same = new Map();
  for (const [k, rows] of mine) {
    const [el, prop] = k.split(' ');
    const did = motion(rows);
    if (!did) continue;
    const m = { after: Math.round(rows[0][0] - first.get(i)), prop, ...did };
    // The same motion on many parts is one line, whatever its last few milliseconds.
    const key = JSON.stringify({ ...m, after: Math.round(m.after / 20), ms: Math.round(m.ms / 20) });
    const s = same.get(key) ?? { ...m, parts: 0, el };
    s.parts++;
    same.set(key, s);
  }
  [...same.values()]
    .sort((a, b) => a.after - b.after)
    .slice(0, 16)
    .forEach(({ el, ...s }) => console.log(' ', JSON.stringify(s), el.split('/').slice(-3).join('/')));
});
