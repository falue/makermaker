// Review notes for the user, in their Obsidian vault: one note per checklist item that needs a person (a look, a feel,
// a failed or doubtful check), its pictures and clips beside it. The user ticks "OK" or writes under "Comment".
//   node scripts/e2e/review.mjs collect   reads the notes back: the item leaves CHECKLIST.md; a comment goes to
//                                         looseEnds.md (without OK: it failed; with OK: a remark); the note and its
//                                         media are deleted.
//   node scripts/e2e/review.mjs refresh   writes the notes again in today's form (ticks and comments stay).
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const VAULT = '/Users/fl/Library/CloudStorage/GoogleDrive-info@fluescher.ch/My Drive/Obsidian/FL/makermaker/checklist';
const MEDIA = join(VAULT, 'media');
const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

/** A file name from an item's text. */
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

/** An item's start as the checklist has it (a note's key may carry the old " — needs you: …" and HTML entities). */
const startOf = (item) => item.replace(/ — needs you: .*$/, '').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&');

/** An item line's orientation (`[Drawings › select a line › Info box › X]` at its start) and its text after it. */
const CRUMB = /^\[([^\]]+)\] /;
const parts = (line) => ({ crumb: CRUMB.exec(line.slice(6))?.[1] ?? '', text: line.slice(6).replace(CRUMB, '') });

/** The open checklist line of item `item` in `lines`, its orientation left out when matching; -1: not there. */
const lineOf = (lines, item) => lines.findIndex((l) => l.startsWith('- [ ] ') && parts(l).text.startsWith(startOf(item)));

/** Item `item`'s whole text in CHECKLIST.md (without its "needs you" remark), its orientation and the headings it sits under; null: not there. */
function fullItem(item) {
  const lines = readFileSync(join(root, 'CHECKLIST.md'), 'utf8').split('\n');
  const k = lineOf(lines, item);
  if (k < 0) return null;
  const heads = [];
  for (let i = k - 1, level = 4; i >= 0 && level > 2; i--) {
    const m = /^(#{2,3}) (.*)$/.exec(lines[i]);
    if (m && m[1].length < level) heads.unshift(m[2]), (level = m[1].length);
  }
  const { crumb, text } = parts(lines[k]);
  return { text: text.replace(/ — needs you: .*$/, ''), crumb, where: heads.join(' › ') };
}

/** A note's text: the whole item and where it is in the checklist, so each note stands on its own. */
function noteText({ item, look, take, embeds, ok = false, comment = '' }) {
  const full = fullItem(item);
  const text = full?.text ?? startOf(item);
  return [
    '---',
    `item: ${JSON.stringify(item)}`,
    '---',
    `# ${text.replace(/\s*\([0-9a-f]{7}\)\s*$/, '').slice(0, 90)}${text.length > 90 ? '…' : ''}`,
    '',
    ...(full?.crumb ? [`**Where:** ${full.crumb}`, ''] : []),
    ...(full?.where ? [`*Checklist: ${full.where}*`, ''] : []),
    `**Check:** ${text}`,
    '',
    `**Look for:** ${look}`,
    ...(take ? ['', `**Claude:** ${take}`] : []),
    '',
    ...embeds,
    '',
    `- [${ok ? 'x' : ' '}] OK`,
    '',
    '## Comment',
    '',
    ...(comment ? [comment, ''] : []),
  ].join('\n');
}

/**
 * A note for checklist item `item` (its text from the start, enough to find it): what to `look` for, Claude's own
 * `take` (empty: none), the screenshots or clips `media` (paths) copied beside it. Written anew if it exists.
 */
export function writeReview({ item, look, take = '', media = [] }) {
  mkdirSync(MEDIA, { recursive: true });
  const name = slug(item);
  const embeds = media.map((m, k) => {
    const file = `${name}-${k + 1}${extname(m)}`;
    copyFileSync(m, join(MEDIA, file));
    return `![[${file}]]`;
  });
  writeFileSync(join(VAULT, `${name}.md`), noteText({ item, look, take, embeds }));
  return name;
}

/** The notes written again in today's form (the whole item, where it is); what was ticked or written stays. */
function refresh() {
  let n = 0;
  for (const f of readdirSync(VAULT).filter((f) => f.endsWith('.md'))) {
    const text = readFileSync(join(VAULT, f), 'utf8');
    const item = JSON.parse(/^item: (.*)$/m.exec(text)?.[1] ?? 'null');
    if (!item) continue;
    const field = (name) => new RegExp(`^\\*\\*${name}:\\*\\* (.*)$`, 'm').exec(text)?.[1] ?? '';
    const embeds = text.match(/^!\[\[.*\]\]$/gm) ?? [];
    const comment = text.split(/^## Comment\s*$/m)[1]?.trim() ?? '';
    writeFileSync(join(VAULT, f), noteText({ item, look: field('Look for'), take: field('Claude'), embeds, ok: /^- \[x\] OK/im.test(text), comment }));
    n++;
  }
  return n;
}

/** The notes read back (see the top); what was done, as lines. */
function collect() {
  if (!existsSync(VAULT)) return [];
  const checklist = join(root, 'CHECKLIST.md');
  let list = readFileSync(checklist, 'utf8');
  const bugs = [];
  const out = [];
  for (const f of readdirSync(VAULT).filter((f) => f.endsWith('.md'))) {
    const text = readFileSync(join(VAULT, f), 'utf8');
    const item = JSON.parse(/^item: (.*)$/m.exec(text)?.[1] ?? 'null');
    if (!item) continue;
    const ok = /^- \[x\] OK/im.test(text);
    const comment = text.split(/^## Comment\s*$/m)[1]?.trim() ?? '';
    if (!ok && !comment) continue; // not looked at yet
    const lines = list.split('\n');
    const line = lines[lineOf(lines, item)];
    if (line) list = list.replace(`${line}\n`, '');
    if (comment) bugs.push(`- **${item.replace(/\s*\([0-9a-f]{7}\)\s*$/, '')}** (review ${new Date().toISOString().slice(0, 10)}${ok ? ', passed, a remark' : ''}): ${comment.replace(/\n+/g, ' ')}`);
    const name = basename(f, '.md');
    for (const m of existsSync(MEDIA) ? readdirSync(MEDIA).filter((m) => m.startsWith(`${name}-`)) : []) rmSync(join(MEDIA, m));
    rmSync(join(VAULT, f));
    out.push(`${ok ? '✓' : '✗'} ${item.slice(0, 70)}${comment ? ` · ${comment.slice(0, 60)}` : ''}`);
  }
  writeFileSync(checklist, list.replace(/^### .*\n(?:[ \t]*\n)*(?=#|(?![\s\S]))/gm, '')); // a day or topic left empty goes too (only blank lines before the next heading or the end)
  if (bugs.length) {
    const ends = join(root, 'looseEnds.md');
    const head = '## From the review';
    const was = readFileSync(ends, 'utf8');
    writeFileSync(ends, was.includes(`\n${head}\n`) ? was.replace(`\n${head}\n`, `\n${head}\n${bugs.join('\n')}\n`) : `${was.trimEnd()}\n\n${head}\n${bugs.join('\n')}\n`);
  }
  return out;
}

if (process.argv[2] === 'refresh') console.log(`${refresh()} notes written again`);
if (process.argv[2] === 'collect') {
  const done = collect();
  console.log(done.length ? done.join('\n') : 'nothing reviewed yet');
}
