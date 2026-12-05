import { recall, remember } from './scriptFolder';

/** A design opened or saved lately: its handle, to open it again, and when (ms since 1970). */
export type Recent = { handle: FileSystemFileHandle; at: number };

/** Designs opened or saved lately in this browser, newest first. */
const MOST = 100;
let list: Recent[] = [];
/** Changes one after another, the first after the stored list is read; one failing does not stop the rest. */
let queue = recall<Recent[]>('recentFiles')
  .then((l) => void (list = l ?? []))
  .catch(() => {});

const change = (next: () => Promise<Recent[]>) =>
  (queue = queue
    .then(async () => {
      list = await next();
      await remember('recentFiles', list);
    })
    .catch(() => {}));

export const recentFiles = () => list;

/** `h` first, the same file further down gone. */
export const addRecent = (h: FileSystemFileHandle) =>
  change(async () => {
    const same = await Promise.all(list.map((o) => o.handle.isSameEntry(h).catch(() => false)));
    return [{ handle: h, at: Date.now() }, ...list.filter((_, i) => !same[i])].slice(0, MOST);
  });

export const dropRecent = (h: FileSystemFileHandle) => change(async () => list.filter((o) => o.handle !== h));

export const clearRecent = () => change(async () => []);
