import assert from 'node:assert/strict';
import { execFile, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test, { describe } from 'node:test';
import { promisify } from 'node:util';

const ROOT = path.join(import.meta.dirname, '..');
const TOOLS = path.join(ROOT, 'skills/recast/scripts');
const SHELF = path.join(ROOT, 'recasts/shelf-that-opens');
const run = promisify(execFile);

/** A box that grows by 12.6% on a curve we know, logged like record.mjs does. */
function motionLog(ms, [x1, y1, x2, y2]) {
  const at = (a, b, t) => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t * t * b + t ** 3;
  const y = (x) => {
    let lo = 0,
      hi = 1;
    for (let i = 0; i < 40; i++) at(x1, x2, (lo + hi) / 2) < x ? (lo = (lo + hi) / 2) : (hi = (lo + hi) / 2);
    return at(y1, y2, lo);
  };
  const size = (t) => `matrix(${(1 + 0.126 * y(t / ms)).toFixed(6)}, 0, 0, 1, 0, 0)`;
  const log = [];
  for (let t = 8; t <= ms; t += 8) log.push([1000 + t, 'svg/g[1]', 'transform', size(t - 8), size(t)]);
  return { marks: [[0, 'opens', 990]], log, box: { w: 982, h: 450, elements: 1 } };
}

test('measure.mjs reads back a curve, a size and a time that we put in', () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'recast-')), 'motion.json');
  for (const [name, curve] of [
    ['out-quint', [0.22, 1, 0.36, 1]],
    ['linear', [0, 0, 1, 1]],
    ['ease-in-out', [0.42, 0, 0.58, 1]],
  ]) {
    fs.writeFileSync(file, JSON.stringify(motionLog(600, curve)));
    const { stdout } = spawnSync(process.execPath, [path.join(TOOLS, 'measure.mjs'), file], { encoding: 'utf8' });
    const got = JSON.parse(stdout.match(/\{.*\}/)[0]);
    assert.equal(got.curve, name);
    assert.equal(got.to, 1.13);
    assert.ok(Math.abs(got.ms - 600) <= 16, `${got.ms} ms`);
  }
});

test('the prompts are as sent', () => {
  const sent = {
    'v1.txt': '1939b4c35438d687',
    'v2.txt': '1611edecbb06f238',
    'v3.txt': '22a10cf05ff0696d',
  };
  for (const [f, hash] of Object.entries(sent))
    assert.equal(
      createHash('sha256')
        .update(fs.readFileSync(path.join(SHELF, 'prompts', f)))
        .digest('hex')
        .slice(0, 16),
      hash,
      f,
    );
});

test('the demo is a run nobody touched', () => {
  const read = (f) => fs.readFileSync(path.join(SHELF, f), 'utf8');
  assert.equal(read('demo/index.html'), read('runs/v3-claude-1/index.html'));
});

describe('every page an agent left', { concurrency: 3 }, () => {
  for (const name of fs.readdirSync(path.join(SHELF, 'runs')))
    test(`${name}: opens from the keyboard and with a tap, fits a phone, asks for nothing`, async () => {
      const { stdout } = await run(process.execPath, [
        path.join(TOOLS, 'check.mjs'),
        path.join(SHELF, 'runs', name, 'index.html'),
        'Spells',
      ]);
      const did = JSON.parse(stdout);
      assert.deepEqual(did.problems, []);
      assert.equal(did.sideways, 0);
      assert.ok(did.tap > 0, 'a tap opens the box');
      const boxes = did.keys.filter(
        (k) => /Spells|Words|Skills|Picks|Collections/.test(k) && Number(k.split(': ').at(-1)) > 0,
      );
      assert.ok(boxes.length >= 5, `the keyboard opened ${boxes.length} of 5: ${did.keys.join(' | ')}`);
      assert.ok(did.calm.later <= 0.2, 'less motion means no motion');
    });
});
