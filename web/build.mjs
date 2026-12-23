import { cp } from 'node:fs/promises';
import esbuild from 'esbuild';

const outdir = '../docs';

await cp('public', outdir, { recursive: true });
await esbuild.build({
  entryPoints: ['src/main.js', 'src/style.css'],
  outdir,
  bundle: true,
  minify: true,
  splitting: true,
  chunkNames: '[name]',
  format: 'esm',
  target: 'es2022',
  external: ['./fonts/*', './island.png'],
});
