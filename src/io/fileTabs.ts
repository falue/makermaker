/**
 * Which other makermaker tabs of this browser have a design file open: asked over a BroadcastChannel, the real file
 * compared (`isSameEntry`: two files of one name in two folders are not the same).
 */
type Message = { kind: 'who' | 'here' | 'take'; ask: string; handle: FileSystemFileHandle } | { kind: 'mine'; ask: string };

const channel = new BroadcastChannel('makermaker-files');
const waiting = new Map<string, () => void>();

/**
 * Answers the other tabs about `open()` (the file this tab has open): whether it is theirs too; asked to show itself,
 * its title flashes; taken over by another tab, `taken` runs.
 */
export function answerTabs(open: () => FileSystemFileHandle | undefined, taken: () => void) {
  channel.onmessage = async ({ data }: MessageEvent<Message>) => {
    if (data.kind === 'mine') return waiting.get(data.ask)?.();
    const h = open();
    if (!h || !(await h.isSameEntry(data.handle))) return;
    if (data.kind === 'who') channel.postMessage({ kind: 'mine', ask: data.ask } satisfies Message);
    else if (data.kind === 'here') flashTitle(`● ${h.name} is here`);
    else taken();
  };
}

/** Whether another tab has `handle` open (no answer within `ms`: none). */
export function openElsewhere(handle: FileSystemFileHandle, ms = 200): Promise<boolean> {
  const ask = crypto.randomUUID();
  return new Promise((done) => {
    const end = (yes: boolean) => (clearTimeout(timer), waiting.delete(ask), done(yes));
    const timer = setTimeout(() => end(false), ms);
    waiting.set(ask, () => end(true));
    channel.postMessage({ kind: 'who', ask, handle } satisfies Message);
  });
}

/** The tabs that have `handle` open flash their title (a page cannot bring another tab to the front). */
export const showElsewhere = (handle: FileSystemFileHandle) => channel.postMessage({ kind: 'here', ask: '', handle } satisfies Message);

/** The tabs that have `handle` open let it go. */
export const takeOver = (handle: FileSystemFileHandle) => channel.postMessage({ kind: 'take', ask: '', handle } satisfies Message);

/** The tab's title switches to `text` and back until the tab is looked at (10 s at most). */
function flashTitle(text: string) {
  const title = document.title;
  let n = 0;
  const timer = setInterval(() => {
    document.title = n++ % 2 ? title : text;
    if (n > 20 || (n > 1 && document.visibilityState === 'visible' && document.hasFocus())) clearInterval(timer), (document.title = title);
  }, 500);
}
