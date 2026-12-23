import { describe, expect, test } from 'bun:test';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = dirname(dirname(fileURLToPath(import.meta.url)));

describe('artifact', () => {
  test('dist/linuxdo-max.user.js 存在且包含 v2.2.2 UserScript 头', () => {
    const outPath = join(rootDir, 'dist', 'linuxdo-max.user.js');
    expect(existsSync(outPath)).toBe(true);
    const content = readFileSync(outPath, 'utf8');
    expect(content.startsWith('// ==UserScript==')).toBe(true);
    expect(content.includes('// @version      2.2.2')).toBe(true);
    expect(content.includes('// @match        https://credit.linux.do/*')).toBe(true);
    expect(content.includes('// @match        https://cdk.linux.do/*')).toBe(true);
    expect(content.includes('// @grant        unsafeWindow')).toBe(true);
    expect(content.includes('// @match        https://linux.do/*')).toBe(true);
    expect(content.includes('// @grant        GM_xmlhttpRequest')).toBe(true);
    expect(content.includes('// @connect      connect.linux.do')).toBe(true);
    expect(content.includes('// @connect      credit.linux.do')).toBe(true);
    expect(content.includes('// @connect      cdk.linux.do')).toBe(true);
    expect(content.includes('// ==/UserScript==')).toBe(true);
  });
});
