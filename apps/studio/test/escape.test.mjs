import assert from 'node:assert/strict';
import test from 'node:test';

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

test('untrusted workspace strings are HTML-escaped', () => {
  const raw = `<script>alert("xss")</script>`;
  const escaped = escapeHtml(raw);
  assert.equal(escaped.includes('<script>'), false);
  assert.match(escaped, /&lt;script&gt;/);
});
