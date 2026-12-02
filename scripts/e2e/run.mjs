// Browser checks: the app in Chrome (its own dev server; the page reloaded before each check), driven by mouse and keys, its state read back through
// `window.makermakerTest` (dev only, in src/main.ts). Each file in scripts/e2e/checks is one check.
//   npm run e2e                  all checks
//   npm run e2e -- drag bake     the checks whose names hold "drag" or "bake"
//   npm run e2e -- --show        in a visible window, slowed down
//   npm run e2e -- /tmp/x/try.mjs  a check file from anywhere (tried once, not kept)
// Screenshots: e2e-shots/<run>/<check>/NN-<label>.png (t.shot(label), one at each check's end, one where it failed);
// e2e-shots/latest points to the newest run. t.clip(label, fn) films what fn does (.webm beside the shots);
// t.review({ item, look, take, media }) hands an item to the user as a note in their vault (see review.mjs).
import { mkdirSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { writeReview } from './review.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const show = args.includes('--show');
const wanted = args.filter((a) => !a.startsWith('--'));
// a path ending in .mjs: that file, wherever it is (a check tried once, not kept)
const files = wanted.filter((w) => w.endsWith('.mjs')).map((w) => resolve(w));
const names = [
  ...readdirSync(join(root, 'scripts/e2e/checks'))
    .filter((f) => f.endsWith('.mjs'))
    .map((f) => f.slice(0, -4))
    .filter((n) => (!wanted.length && !files.length) || wanted.some((w) => !w.endsWith('.mjs') && n.includes(w)))
    .sort(),
  ...files.map((f) => basename(f, '.mjs')),
];
const fileOf = (name) => files.find((f) => basename(f, '.mjs') === name) ?? join(root, 'scripts/e2e/checks', `${name}.mjs`);
if (!names.length) throw new Error(`no check matches ${wanted.join(', ')}`);

const run = `${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}-${process.pid}`; // several runs at once each get their own
const shots = join(root, 'e2e-shots', run);
mkdirSync(shots, { recursive: true });
rmSync(join(root, 'e2e-shots/latest'), { force: true });
try {
  symlinkSync(run, join(root, 'e2e-shots/latest'));
} catch {} // another run made it just now

const server = await createServer({ root, logLevel: 'error', server: { port: 0, open: false } });
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({ channel: 'chrome', headless: !show, slowMo: show ? 60 : 0, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(url);
await page.waitForFunction(() => window.makermakerTest, null, { timeout: 60000 });

/** The helpers a check gets. */
function helpers(name) {
  const dir = join(shots, name);
  mkdirSync(dir, { recursive: true });
  let n = 0;
  const t = {
    page,
    mouse: page.mouse,
    keyboard: page.keyboard,
    /** Calls `window.makermakerTest[name](...args)` in the page (a promise is waited for). */
    app: (fn, ...a) => page.evaluate(([fn, a]) => window.makermakerTest[fn](...a), [fn, a]),
    /** Runs a command (`window.makermaker.run`): its result. */
    run: (cmd, a = {}) => page.evaluate(([cmd, a]) => window.makermaker.run(cmd, a), [cmd, a]),
    /** Starts a tool by its function (see `tool` in the hook). */
    tool: (k) => page.evaluate((k) => window.makermakerTest.tool[k](), k),
    /** Waits for the builds, then a moment for the view to paint. */
    idle: async () => (await page.evaluate(() => window.makermakerTest.idle()), await page.waitForTimeout(150)),
    wait: (ms) => page.waitForTimeout(ms),
    /** A screenshot of the page, numbered in the check's folder. */
    shot: async (label) => {
      const file = join(dir, `${String(++n).padStart(2, '0')}-${label}.png`);
      await page.screenshot({ path: file });
      return file;
    },
    /** A clip of the page while `fn()` runs (webm); its path. */
    clip: async (label, fn) => {
      const file = join(dir, `${String(++n).padStart(2, '0')}-${label}.webm`);
      await page.screencast.start({ path: file, size: { width: 1200, height: 750 } });
      try {
        await fn();
      } finally {
        await page.screencast.stop();
      }
      return file;
    },
    /** A note for the user (only for what needs a person): see writeReview in review.mjs. */
    review: (note) => (reviews.push(note.item), writeReview(note)),
    /** Fails the check with `msg` unless `cond`. */
    ok(cond, msg) {
      if (!cond) throw new Error(msg);
    },
    /** Fails unless `a` is within `tol` of `b`. */
    near(a, b, msg, tol = 1e-3) {
      if (!(Math.abs(a - b) <= tol)) throw new Error(`${msg}: ${a} is not ${b}`);
    },
    /** A left drag from `from` to `to` (page px) in `steps` moves, holding `keys` (e.g. ['Shift']) once it has started. */
    async drag(from, to, { steps = 12, keys = [] } = {}) {
      await page.mouse.move(...from);
      await page.mouse.down();
      await page.mouse.move(from[0] + 6, from[1] + 6, { steps: 2 }); // past the click slop
      for (const k of keys) await page.keyboard.down(k);
      await page.mouse.move(...to, { steps });
    },
    /** Lets go of the mouse and of `keys`. */
    async drop(keys = []) {
      await page.mouse.up();
      for (const k of keys) await page.keyboard.up(k);
    },
  };
  return t;
}

const results = [];
const reviews = [];
for (const name of names) {
  const t = helpers(name);
  const started = Date.now();
  errors.length = 0;
  try {
    // a clean start: the page loaded anew (no panel, tool or focus left from the last check), an empty design
    await page.reload();
    await page.waitForFunction(() => window.makermakerTest, null, { timeout: 60000 });
    await t.app('reset');
    await t.idle();
    const check = (await import(fileOf(name))).default;
    await check(t);
    if (errors.length) throw new Error(`the page threw: ${errors.join(' | ')}`);
    await t.shot('end');
    results.push({ name, ok: true, ms: Date.now() - started });
  } catch (err) {
    const file = await t.shot('failed').catch(() => null);
    results.push({ name, ok: false, ms: Date.now() - started, error: err.message, shot: file });
  }
  const r = results.at(-1);
  console.log(`${r.ok ? '✓' : '✗'} ${name} (${(r.ms / 1000).toFixed(1)} s)${r.ok ? '' : `\n    ${r.error}${r.shot ? `\n    ${r.shot}` : ''}`}`);
}
writeFileSync(join(shots, 'results.json'), JSON.stringify(results, null, 2));
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed} passed, ${failed} failed · screenshots: ${shots}`);
if (reviews.length) console.log(`${reviews.length} for the user in the vault`);
await browser.close();
await server.close();
process.exit(failed ? 1 : 0);
