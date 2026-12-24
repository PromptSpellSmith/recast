// browser.mjs: Playwright, or what to do when it isn't there.
import path from 'node:path';

const skill = path.join(import.meta.dirname, '..');
export const { chromium } = await import('playwright').catch(() => {
  console.error(`Playwright is missing. Once, run:
  npm install --prefix "${skill}" --no-save playwright && npx --prefix "${skill}" playwright install chromium`);
  process.exit(1);
});
