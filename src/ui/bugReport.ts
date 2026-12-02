import { strToU8, zipSync } from 'fflate';
import { canUseFolders, recall, remember } from '../io/scriptFolder';
import { recentActivity, type Activity } from './activity';
import { closeButton } from './icons';
import { comboText, keysOf, pressed } from './keys';

/** What a bug report takes from the app: the 3D view as a picture, the app's state now, the design as a file (without history or stored meshes: small). */
export type BugHost = {
  view(): Promise<Blob>;
  state(): Record<string, unknown>;
  design(): Promise<Uint8Array>;
  /** A note that stays until `unpark` (a click on it: `resume`). */
  park(text: string, resume: () => void): void;
  unpark(): void;
};

/** A report put aside for a screenshot: brings it back with the shot. */
let parked: (() => void) | null = null;

/** Takes the screenshot of a report put aside and shows it again (false: none waits). */
export function resumeBugReport(): boolean {
  const resume = parked;
  resume?.();
  return !!resume;
}

/** Where the dev server (vite.config.ts) writes reports: bug-reports/ in the project, not in git. */
const ENDPOINT = '__bug-report';

function make<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  Object.assign(el, props);
  el.append(...children);
  return el;
}

/** The whole tab as a picture, through the browser's screen share (asked once; the share stays while the dialog is open). */
async function tabShot(stream: MediaStream) {
  const video = make('video', { srcObject: stream, muted: true });
  await video.play();
  // a frame painted after the dialog went away (the stream may still hold an older one)
  await new Promise((r) => video.requestVideoFrameCallback(() => video.requestVideoFrameCallback(r)));
  const canvas = make('canvas', { width: video.videoWidth, height: video.videoHeight });
  canvas.getContext('2d')!.drawImage(video, 0, 0);
  video.pause();
  return new Promise<Blob>((done) => canvas.toBlob((b) => done(b!), 'image/png'));
}

/** A report readable at a glance (for whoever fixes it): the comment, the state, the last things done. */
function summary(comment: string, state: Record<string, unknown>, activity: Activity[], shots: number, design: boolean) {
  const end = activity.at(-1)?.at ?? 0;
  const lines = activity.map((a) => `- ${((a.at - end) / 1000).toFixed(1)} s · ${a.kind} · ${a.text}`);
  return [
    '# Bug report',
    '',
    comment ? `> ${comment.replace(/\n/g, '\n> ')}` : '_No comment._',
    '',
    `Screenshots: ${Array.from({ length: shots }, (_, i) => `shot-${i + 1}.png`).join(', ') || 'none'} · the design: ${design ? 'design.mmk' : 'not attached'} · everything: report.json`,
    '',
    '## State',
    '',
    '```json',
    JSON.stringify(state, null, 2),
    '```',
    '',
    `## The last ${activity.length} things done (seconds before the report)`,
    '',
    ...lines,
    '',
  ].join('\n');
}

/**
 * The bug report dialog: a comment (optional), the 3D view as a picture taken as it opens, more pictures with
 * Screenshot (the whole tab: the browser asks to share it once), and Send: the report, the pictures and the design
 * go to the dev server (bug-reports/ in the project); without one they download as one ZIP. Resolves with where it went
 * (null: closed).
 */
export async function bugReport(host: BugHost): Promise<string | null> {
  // as it is now, before the dialog covers anything
  const state = host.state();
  const activity = recentActivity(50);
  const shots: Blob[] = [await host.view()];
  let stream: MediaStream | null = null;
  return new Promise((done) => {
    const comment = make('textarea', { placeholder: 'What happened? What did you expect? (optional)', rows: 4 });
    const strip = make('div', { className: 'shots' });
    const drawShots = () =>
      strip.replaceChildren(
        ...shots.map((b, i) => {
          const img = make('img', { src: URL.createObjectURL(b), alt: `Screenshot ${i + 1}` });
          img.onload = () => URL.revokeObjectURL(img.src);
          return make('div', { className: 'shot' }, img, closeButton('Leave this screenshot out', () => (shots.splice(i, 1), drawShots())));
        }),
      );
    const key = comboText(keysOf('reportBug')[0]);
    const more = make('button', { textContent: '+ Screenshot', title: `Put the report aside: move the view or use a tool, then ${key} takes the whole tab and brings the report back (the browser asks to share the tab the first time)` });
    more.onclick = async () => {
      try {
        stream ??= await navigator.mediaDevices.getDisplayMedia({ video: true, preferCurrentTab: true } as DisplayMediaStreamOptions);
      } catch {
        // not shared: the 3D view instead
      }
      dialog.style.display = 'none'; // its own display wins over `hidden`
      host.park(`Bug report put aside: set up what to show, then ${key} (or a click here) adds the screenshot`, () => void resumeBugReport());
      parked = async () => {
        parked = null;
        host.unpark();
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        shots.push(await (stream ? tabShot(stream) : host.view()));
        dialog.style.display = '';
        drawShots();
        comment.focus();
      };
    };
    const attach = make('input', { type: 'checkbox', checked: true });
    const withDesign = make('label', { className: 'check', title: 'Off: the report without the design file (smaller; for general notes)' }, attach, 'Attach the design');
    const send = make('button', { textContent: 'Send', className: 'primary', title: 'Save the report (⌘ / Ctrl + Enter)' });
    // open or put aside: the browser asks before a reload loses it
    const hold = (e: BeforeUnloadEvent) => (e.preventDefault(), (e.returnValue = ''));
    const end = (to: string | null) => {
      stream?.getTracks().forEach((t) => t.stop());
      dialog.remove();
      removeEventListener('keydown', keys, { capture: true });
      removeEventListener('beforeunload', hold);
      done(to);
    };
    send.onclick = async () => {
      send.disabled = true;
      const folder = import.meta.env.DEV ? null : await reportFolder(); // asked at the click, before the work
      const text = comment.value.trim();
      const files: Record<string, Uint8Array> = {
        'report.md': strToU8(summary(text, state, activity, shots.length, attach.checked)),
        'report.json': strToU8(JSON.stringify({ comment: text, state, activity }, null, 2)),
        ...(attach.checked ? { 'design.mmk': await host.design() } : {}),
      };
      for (const [i, b] of shots.entries()) files[`shot-${i + 1}.png`] = new Uint8Array(await b.arrayBuffer());
      const name = `${new Date().toISOString().replace(/[:.]/g, '-')}${text ? `-${text.slice(0, 40).replace(/[^\w]+/g, '-').replace(/-+$/, '')}` : ''}`;
      end(await saved(name, files, folder));
    };
    const keys = (e: KeyboardEvent) => {
      if (dialog.style.display) return; // put aside: keys are the app's
      const sending = e.key === 'Enter' && (e.metaKey || e.ctrlKey);
      if (!sending && !pressed(e, 'cancel')) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      if (sending) send.click();
      else end(null);
    };
    const head = make('div', { className: 'head' }, make('h2', {}, 'Report a bug'), closeButton('Close: send nothing ({cancel})', () => end(null)));
    const about = make('p', { className: 'hint' }, `Sends your comment, the screenshots, the design, what is selected and the last 50 things done.${import.meta.env.DEV || !canUseFolders() ? '' : ' Online, the first Send asks for a folder (the project\'s bug-reports/): reports go there from then on.'}`);
    const box: HTMLDivElement = make('div', { className: 'box' }, head, about, comment, strip, make('div', { className: 'answers' }, withDesign, more, send));
    const dialog: HTMLDivElement = make('div', { className: 'settings bug-report' }, box);
    addEventListener('keydown', keys, { capture: true });
    addEventListener('beforeunload', hold);
    document.body.append(dialog);
    drawShots();
    comment.focus();
  });
}

/** Online: the folder reports go to, kept in this browser per page address; asked for when there is none or it is not allowed (none picked: null). */
async function reportFolder(): Promise<FileSystemDirectoryHandle | null> {
  if (!canUseFolders()) return null;
  const key = `bugReports ${location.origin}${location.pathname}`;
  const kept = await recall<FileSystemDirectoryHandle>(key);
  if (kept && (await kept.requestPermission({ mode: 'readwrite' }).catch(() => 'denied')) === 'granted') return kept;
  const dir = await window.showDirectoryPicker!({ id: 'makermaker-bug-reports', mode: 'readwrite' }).catch(() => null);
  if (dir) await remember(key, dir);
  return dir;
}

/** Into `folder`/<name>/, else to the dev server's bug-reports/<name>/, else downloaded as <name>.zip. Where it went. */
async function saved(name: string, files: Record<string, Uint8Array>, folder: FileSystemDirectoryHandle | null): Promise<string> {
  if (folder)
    try {
      const dir = await folder.getDirectoryHandle(name, { create: true });
      for (const [file, data] of Object.entries(files)) {
        const out = await (await dir.getFileHandle(file, { create: true })).createWritable();
        await out.write(data as Uint8Array<ArrayBuffer>);
        await out.close();
      }
      return `${folder.name}/${name}`;
    } catch {
      // the folder is gone or not writable: the download below, the report is not lost
    }
  if (import.meta.env.DEV) try {
    const body = JSON.stringify({ name, files: Object.fromEntries(Object.entries(files).map(([k, v]) => [k, btoa(Array.from(v, (c) => String.fromCharCode(c)).join(''))])) });
    const res = await fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
    if (res.ok) return (await res.json()).dir as string;
  } catch {
    // no dev server: the download below
  }
  const a = make('a', { href: URL.createObjectURL(new Blob([zipSync(files)], { type: 'application/zip' })), download: `${name}.zip` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  return `Downloads/${name}.zip`;
}
