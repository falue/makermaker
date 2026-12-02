import { newId } from '../doc/sample';
import type { PageImage } from '../doc/types';
import { pictureSize } from '../io/raster';

type P2 = [number, number];

/** The picture files a page takes. */
const TYPES = ['image/svg+xml', 'image/png', 'image/jpeg'];
/** Whether `f` is a picture a page takes (SVG, PNG, JPG). */
export const isPicture = (f: File) => TYPES.includes(f.type);

/**
 * Picture files as pictures on a page (SVG, PNG, JPG; others and unreadable ones named by `notify` and left out), each
 * `high` mm high, the first's bottom left at `at`, the next ones beside it.
 */
export async function picturesFrom(files: File[], high: number, at: P2, notify: (text: string, bad?: boolean) => void): Promise<PageImage[]> {
  const [ok, not] = [files.filter(isPicture), files.filter((f) => !isPicture(f))];
  if (not.length) notify(`Only SVG, PNG and JPG pictures: ${not.map((f) => f.name).join(', ')} left out`, true);
  const out: PageImage[] = [];
  let x = at[0];
  for (const f of ok) {
    const src = await new Promise<string>((done) => {
      const reader = new FileReader();
      reader.onload = () => done(reader.result as string);
      reader.readAsDataURL(f);
    });
    const size = await pictureSize(src).catch(() => null);
    if (!size) {
      notify(`${f.name} could not be read as a picture`, true);
      continue;
    }
    out.push({ id: newId(), at: [x, at[1]], size: [(high * size[0]) / size[1], high], src });
    x += out.at(-1)!.size[0] + 1;
  }
  return out;
}
