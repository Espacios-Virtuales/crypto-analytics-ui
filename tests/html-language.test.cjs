const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFile } = require('node:fs/promises');
const { join } = require('node:path');

test('the app entry document declares Chilean Spanish as its language', async () => {
  const html = await readFile(join(__dirname, '..', 'src', 'index.html'), 'utf8');
  const htmlTag = html.match(/<html\b[^>]*>/i)?.[0];
  assert.ok(htmlTag, 'Missing root html element');
  assert.match(htmlTag, /\blang\s*=\s*["']es-CL["']/i);
});
