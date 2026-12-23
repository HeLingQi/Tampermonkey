import { mkdir, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderBanner } from '../src/meta.js';

const rootDir = dirname(dirname(fileURLToPath(import.meta.url)));
const distDir = join(rootDir, 'dist');
const entry = join(rootDir, 'src', 'index.js');

await mkdir(distDir, { recursive: true });

const result = await Bun.build({
  entrypoints: [entry],
  target: 'browser',
  format: 'iife',
  minify: false,
  splitting: false,
});

if (!result.success) {
  for (const log of result.logs) {
    console.error(log);
  }
  process.exit(1);
}

const bundleCode = await result.outputs[0].text();
const banner = renderBanner();
const userScript = `${banner}\n${bundleCode}`;

const userJsPath = join(distDir, 'linuxdo-max.user.js');
const metaJsPath = join(distDir, 'linuxdo-max.meta.js');

await writeFile(userJsPath, userScript, 'utf8');
await writeFile(metaJsPath, banner, 'utf8');

const userKb = (Buffer.byteLength(userScript, 'utf8') / 1024).toFixed(1);
const metaKb = (Buffer.byteLength(banner, 'utf8') / 1024).toFixed(2);
console.log(`Built ${userJsPath} (${userKb} KB)`);
console.log(`Built ${metaJsPath} (${metaKb} KB)`);
