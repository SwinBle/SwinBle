import { cp, readdir, rm } from 'node:fs/promises';
import esbuild from 'esbuild';

const outdir = '../docs';

// The 3D chunk has a new name whenever it changes, so a cached page never loads the wrong one.
for (const file of await readdir(outdir)) if (/^world.*\.js$/.test(file)) await rm(`${outdir}/${file}`);
await cp('public', outdir, { recursive: true });
await esbuild.build({
  entryPoints: ['src/main.js', 'src/style.css'],
  outdir,
  bundle: true,
  minify: true,
  splitting: true,
  chunkNames: '[name]-[hash]',
  format: 'esm',
  target: 'es2022',
  external: ['./fonts/*', './island.png'],
});
