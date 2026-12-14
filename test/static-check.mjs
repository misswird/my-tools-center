import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8');
const dom = new JSDOM(html);
const { document } = dom.window;

const ids = [...document.querySelectorAll('[id]')].map((el) => el.id);
assert.equal(new Set(ids).size, ids.length, 'duplicate element ids');
assert.equal(document.querySelectorAll('section.page').length, 16, 'expected 16 pages');
assert.equal(document.querySelectorAll('#nav [data-page]').length, 16, 'expected 16 nav items');
assert.equal(document.querySelectorAll('button').length, 111, 'static button count changed; update audit/tests');
assert.equal(document.querySelectorAll('input').length, 70, 'input count changed; update audit/tests');
assert.equal(document.querySelectorAll('select').length, 29, 'select count changed; update audit/tests');
assert.equal(document.querySelectorAll('script[src]').length, 0, 'external scripts are not allowed');
assert.doesNotMatch(html, /cdnjs|api\.frankfurter\.app/i, 'stale external dependency');
assert.doesNotMatch(html, /[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/, 'email address in public file');
assert.doesNotMatch(html, /\bElla\b/, 'personal example name in public file');
assert.doesNotMatch(html, /(?:api[_-]?key|secret|token)\s*[:=]\s*['"][^'"]{12,}['"]/i, 'possible embedded secret');

let scripts = 0;
for (const script of document.querySelectorAll('script:not([src])')) {
  new vm.Script(script.textContent, { filename: `inline-script-${++scripts}.js` });
}
assert.ok(scripts >= 17, 'inline scripts missing');

for (const rel of ['README.md', 'wrangler.toml', 'public/_headers', 'LICENSE', 'THIRD_PARTY_NOTICES.md', 'package.json']) {
  assert.ok(fs.existsSync(path.join(root, rel)), `missing ${rel}`);
}
const headers = fs.readFileSync(path.join(root, 'public/_headers'), 'utf8');
assert.match(headers, /Content-Security-Policy:/);
assert.match(headers, /api\.frankfurter\.dev/);
assert.doesNotMatch(headers, /cdnjs/);

console.log(`static check ok: ${ids.length} ids, ${scripts} inline scripts, ${Buffer.byteLength(html)} bytes`);
dom.window.close();
