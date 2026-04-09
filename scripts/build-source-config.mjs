// Compiles source.config.ts → .source/source.config.mjs
// fumadocs-mdx's webpack loader expects this file to exist
import { build } from 'esbuild';
import { mkdirSync } from 'fs';

mkdirSync('.source', { recursive: true });

await build({
  entryPoints: [{ in: 'source.config.ts', out: 'source.config' }],
  bundle: true,
  outdir: '.source',
  format: 'esm',
  outExtension: { '.js': '.mjs' },
  platform: 'node',
  packages: 'external',
});

console.log('[fumadocs] .source/source.config.mjs built');
