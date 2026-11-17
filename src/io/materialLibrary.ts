import type { Material, SurfacePictures } from '../doc/types';
import { packMaterials, readMaterials } from './materials';
import { recall, remember } from './scriptFolder';

const KEY = 'materialLibrary';

/** The materials library: a folder chosen in this browser, of MaterialX files (see `readLibrary`). */
export const libraryFolder = () => recall<FileSystemDirectoryHandle>(KEY);

/** Picks the library's folder and remembers it; none picked: undefined. */
export async function chooseLibrary() {
  const dir = await window.showDirectoryPicker?.({ id: 'makermaker-materials', mode: 'readwrite', startIn: (await libraryFolder()) ?? 'documents' }).catch(() => undefined);
  if (dir) await remember(KEY, dir);
  return dir;
}

type Read = Awaited<ReturnType<typeof readMaterials>>;
/** Files read before, by name, while they stay the same (size and time). */
const read = new Map<string, { stamp: string; got: Read }>();

/** The library's materials: each .zip, each .mtlx with the pictures beside it; one that cannot be read is left out (`failed`). */
export async function readLibrary(dir: FileSystemDirectoryHandle) {
  const files: File[] = [];
  for await (const entry of dir.values()) if (entry.kind === 'file') files.push(await (entry as FileSystemFileHandle).getFile());
  const pictures = files.filter((f) => !/\.(zip|mtlx)$/i.test(f.name));
  const materials: Material[] = [];
  const surfaces: SurfacePictures[] = [];
  const failed: string[] = [];
  for (const f of files.filter((f) => /\.(zip|mtlx)$/i.test(f.name)).sort((a, b) => a.name.localeCompare(b.name))) {
    const stamp = `${f.size} ${f.lastModified}`;
    let known = read.get(f.name);
    if (known?.stamp !== stamp)
      try {
        read.set(f.name, (known = { stamp, got: await readMaterials(/\.zip$/i.test(f.name) ? [f] : [f, ...pictures]) }));
      } catch {
        failed.push(f.name);
        continue;
      }
    materials.push(...known.got.materials);
    surfaces.push(...known.got.surfaces);
  }
  return { materials, surfaces, failed };
}

/** Saves a material into the library as "<its name>.zip" (.mtlx without pictures), replacing one of that name. */
export async function saveToLibrary(dir: FileSystemDirectoryHandle, m: Material, own: SurfacePictures[] = []) {
  const { blob, ext } = await packMaterials([m], own);
  const name = m.name.replace(/[\\/:*?"<>|]+/g, '_');
  const writable = await (await dir.getFileHandle(`${name}.${ext}`, { create: true })).createWritable();
  await writable.write(blob);
  await writable.close();
  await dir.removeEntry(`${name}.${ext === 'zip' ? 'mtlx' : 'zip'}`).catch(() => undefined);
}
