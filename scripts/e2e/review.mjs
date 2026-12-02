// Review notes for the user, in their Obsidian vault: one note per checklist item that needs a person (a look, a feel,
// a failed or doubtful check), its pictures and clips beside it. The user ticks "OK" or writes under "Comment".
//   node scripts/e2e/review.mjs collect   reads the notes back: the item leaves CHECKLIST.md; a comment goes to
//                                         looseEnds.md (without OK: it failed; with OK: a remark); the note and its
//                                         media are deleted.
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const VAULT = '/Users/fl/Library/CloudStorage/GoogleDrive-info@fluescher.ch/My Drive/Obsidian/FL/makermaker/checklist';
const MEDIA = join(VAULT, 'media');
const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

/** A file name from an item's text. */
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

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
  const text = [
    '---',
    `item: ${JSON.stringify(item)}`,
    '---',
    `# ${item.replace(/\s*\([0-9a-f]{7}\)\s*$/, '')}`,
    '',
    `**Look for:** ${look}`,
    ...(take ? ['', `**Claude:** ${take}`] : []),
    '',
    ...embeds,
    '',
    '- [ ] OK',
    '',
    '## Comment',
    '',
  ].join('\n');
  writeFileSync(join(VAULT, `${name}.md`), text);
  return name;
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
    const start = item.replace(/ — needs you: .*$/, '').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&');
    const line = list.split('\n').find((l) => l.startsWith('- [ ] ') && l.slice(6).startsWith(start));
    if (line) list = list.replace(`${line}\n`, '');
    if (comment) bugs.push(`- **${item.replace(/\s*\([0-9a-f]{7}\)\s*$/, '')}** (review ${new Date().toISOString().slice(0, 10)}${ok ? ', passed, a remark' : ''}): ${comment.replace(/\n+/g, ' ')}`);
    const name = basename(f, '.md');
    for (const m of existsSync(MEDIA) ? readdirSync(MEDIA).filter((m) => m.startsWith(`${name}-`)) : []) rmSync(join(MEDIA, m));
    rmSync(join(VAULT, f));
    out.push(`${ok ? '✓' : '✗'} ${item.slice(0, 70)}${comment ? ` · ${comment.slice(0, 60)}` : ''}`);
  }
  writeFileSync(checklist, list.replace(/^### .*\n(?=#|\n|$)/gm, '')); // a day or topic left empty goes too
  if (bugs.length) {
    const ends = join(root, 'looseEnds.md');
    const head = '## From the review';
    const was = readFileSync(ends, 'utf8');
    writeFileSync(ends, was.includes(`\n${head}\n`) ? was.replace(`\n${head}\n`, `\n${head}\n${bugs.join('\n')}\n`) : `${was.trimEnd()}\n\n${head}\n${bugs.join('\n')}\n`);
  }
  return out;
}

if (process.argv[2] === 'collect') {
  const done = collect();
  console.log(done.length ? done.join('\n') : 'nothing reviewed yet');
}
