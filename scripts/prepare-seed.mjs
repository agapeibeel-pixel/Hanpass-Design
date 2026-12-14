import { build } from 'esbuild';
import { copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const destination = new URL('dist/vendor/seed/', root);
await build({
  absWorkingDir: fileURLToPath(root),
  entryPoints: ['ui/hanpass.js'],
  outfile: 'dist/vendor/seed/hanpass.js',
  bundle: true,
  format: 'esm',
  conditions: ['seed-layered'],
  minify: true,
  banner: { css: '/*! Daangn SEED Design • see LICENSE.txt and NOTICE.txt */' },
});
for (const file of ['LICENSE', 'NOTICE']) {
  await copyFile(new URL('node_modules/@seed-design/css/' + file, root), new URL(file + '.txt', destination));
}
