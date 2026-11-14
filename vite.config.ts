import { execSync } from 'node:child_process';
import { createReadStream, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

// Python for the terminal: Pyodide's files served at pyodide/ (dev) and shipped with the app (build, so offline too).
const pyodide = (): Plugin => {
  const types: Record<string, string> = { 'pyodide.asm.mjs': 'text/javascript', 'pyodide.asm.wasm': 'application/wasm', 'python_stdlib.zip': 'application/zip', 'pyodide-lock.json': 'application/json' };
  const path = (file: string) => `node_modules/pyodide/${file}`;
  return {
    name: 'pyodide',
    configureServer(server) {
      server.middlewares.use('/pyodide/', (req, res, next) => {
        const file = req.url?.slice(1).split('?')[0] ?? '';
        if (!types[file]) return next();
        res.setHeader('Content-Type', types[file]);
        createReadStream(path(file)).pipe(res);
      });
    },
    generateBundle() {
      for (const file of Object.keys(types)) this.emitFile({ type: 'asset', fileName: `pyodide/${file}`, source: readFileSync(path(file)) });
    },
  };
};

// Lists every emitted file so the service worker can cache the whole app on install; cadmpeg (72 MB) is cached on first use.
const precache = (): Plugin => ({
  name: 'precache',
  apply: 'build',
  generateBundle(_, bundle) {
    this.emitFile({ type: 'asset', fileName: 'precache.json', source: JSON.stringify(['./', ...Object.keys(bundle).filter((f) => !/cadmpeg.*\.wasm$/.test(f))]) });
  },
});

// The version in the bottom bar: package.json's, then the commit count (counts up with every commit); hover: commit and date.
const version = (): Plugin => {
  const git = (args: string) => execSync(`git ${args}`, { encoding: 'utf8' }).trim();
  const own = JSON.parse(readFileSync('package.json', 'utf8')).version;
  return {
    name: 'version',
    transformIndexHtml: (html) => html.replace('%VERSION%', `v${own}-${git('rev-list --count HEAD')}`).replace('%COMMIT%', git('log -1 --format="%h, %cs"')),
  };
};

// Bug reports from the app (src/ui/bugReport.ts) into bug-reports/<name>/, one file each (dev server only; not in git).
const bugReports = (): Plugin => ({
  name: 'bug-reports',
  configureServer(server) {
    server.middlewares.use('/__bug-report', (req, res) => {
      if (req.method !== 'POST') return void ((res.statusCode = 405), res.end());
      const chunks: Buffer[] = [];
      req.on('data', (c: Buffer) => chunks.push(c));
      req.on('end', () => {
        const { name, files } = JSON.parse(Buffer.concat(chunks).toString('utf8')) as { name: string; files: Record<string, string> };
        const dir = `bug-reports/${name.replace(/[^\w.-]/g, '_')}`;
        mkdirSync(dir, { recursive: true });
        for (const [file, data] of Object.entries(files)) writeFileSync(`${dir}/${file.replace(/[^\w.-]/g, '_')}`, Buffer.from(data, 'base64'));
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ dir }));
      });
    });
  },
});

export default defineConfig({
  base: './',
  plugins: [pyodide(), precache(), version(), bugReports()],
  worker: { format: 'es' },
  optimizeDeps: { exclude: ['replicad-opencascadejs', 'pyodide'] },
  build: { target: 'es2022' },
});
