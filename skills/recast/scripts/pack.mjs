#!/usr/bin/env node
// pack.mjs <recast folder> <site checkout>
//   Copies runs/<name>/index.html and demo/index.html to public/play/<slug>/<name>/, adds
//   noindex, a note on how the page was made and a link back. Changes nothing else.
import fs from 'node:fs';
import path from 'node:path';

const [from, site] = process.argv.slice(2);
const slug = path.basename(path.resolve(from));
const { page, spell, agents } = JSON.parse(fs.readFileSync(path.join(from, 'site.json'), 'utf8'));
const jobs = fs.readdirSync(path.join(from, 'runs')).filter((n) => fs.existsSync(path.join(from, 'runs', n, 'index.html')));
const OUTSIDE = /fetch\(|XMLHttp|\bimport\(|\beval\(|WebSocket|sendBeacon|document\.cookie|(?:src|href)=["']https?:|url\(["']?https?:/;
const CSS = `<style>#ps-back{position:fixed;left:14px;bottom:14px;z-index:9;padding:10px 14px;border-radius:8px;background:#000a;color:#fff;font:600 15px/1.2 system-ui,sans-serif;text-decoration:none;animation:ps-out .8s 5s forwards}#ps-back:focus-visible{animation:none;outline:3px solid #ffdf4a}.ps-framed #ps-back{display:none}@keyframes ps-out{to{opacity:0;visibility:hidden}}</style>
<script>if(self!==top)document.documentElement.className+=" ps-framed"</script>`;

function pack(file, name, note, back) {
  let h = fs.readFileSync(file, 'utf8');
  const bad = OUTSIDE.exec(h);
  if (bad) throw new Error(`${name} reaches outside: ${bad[0]}`);
  const head = `\n<meta name="robots" content="noindex">\n<!-- ${note} -->\n${CSS}`;
  const at = /<meta charset=["']?utf-8["']?\s*\/?>/i.exec(h);
  if (!at) throw new Error(`${name} has no charset line`);
  h = h.slice(0, at.index + at[0].length) + head + h.slice(at.index + at[0].length);
  const end = h.lastIndexOf('</body>');
  if (end < 0) throw new Error(`${name} has no </body>`);
  h = `${h.slice(0, end)}<a id="ps-back" href="${back}">Back to Prompt Spellsmith</a>\n${h.slice(end)}`;
  const to = path.join(site, 'public/play', slug, name);
  fs.mkdirSync(to, { recursive: true });
  fs.writeFileSync(path.join(to, 'index.html'), h);
  console.log(name, `${Math.round(h.length / 1000)} KB`);
}

for (const n of jobs) {
  const [, version, who] = /^(v\d+)-([a-z]+)/.exec(n);
  pack(path.join(from, 'runs', n, 'index.html'), n,
    `Made by ${agents[who]} from one prompt (${version}), for\n     https://promptspellsmith.com${page}\n     The page is as the agent left it. We added this note and the link back.`, page);
}
if (fs.existsSync(path.join(from, 'demo/index.html')))
  pack(path.join(from, 'demo/index.html'), 'demo', fs.readFileSync(path.join(from, 'demo/note.txt'), 'utf8').trim(), spell);
