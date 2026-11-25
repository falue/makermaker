import { readdirSync, readFileSync } from 'node:fs';
import { afterEach, expect, it } from 'vitest';
import { resetKeys, setKeys, setRole, withKeys } from './keys';

afterEach(resetKeys);

it('writes the keys bound now into hints, other braces stay', () => {
  expect(withKeys('[{confirm}] Finalize · [{toObject}] to object · {value}')).toBe('[↵] Finalize · [T] to object · {value}');
  setKeys('confirm', [{ key: 'k' }]);
  setRole('precise', 'alt');
  expect(withKeys('[{confirm}] · [{precise}] precise')).toMatch(/^\[K\] · \[(⌥ )?Alt\] precise$/);
  setKeys('confirm', []);
  expect(withKeys('[{confirm}]')).toBe('[no key]');
});

it('names no rebindable key as fixed text in a hint (use {action})', () => {
  // keys the code reads as they are (Shift / Alt where no role is asked) may stay: [Shift] [Alt]
  const fixed = [/\[(Enter|Esc|Tab|Del|Backspace|Space|Ctrl|⌘|arrows|⇧?⌘[A-Z]|Shift [A-Z])\]/, /\[[A-Z]\](?= [a-z[/])/, /\((Esc|Enter|Del|⇧?⌘[A-Z])\)/, /\b[A-Z][a-z]+ \([A-Z]\)/];
  const files = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'));
  const found = files.flatMap((f) =>
    readFileSync(`src/${f}`, 'utf8')
      .split('\n')
      .flatMap((line, i) => (!/^\s*(\*|\/\/|\/\*)/.test(line) && fixed.some((r) => r.test(line)) ? [`${f}:${i + 1}`] : [])),
  );
  expect(found).toEqual([]);
});
