import assert from 'node:assert/strict';
import test from 'node:test';
import { createI18n, MESSAGES } from '../src/core/i18n.js';

test('translations match in keys and named placeholders', () => {
  const { bn, en } = MESSAGES;
  assert.deepEqual(Object.keys(bn).sort(), Object.keys(en).sort());
  const placeholders = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
  for (const key of Object.keys(en)) {
    assert.ok(bn[key].trim(), key);
    assert.deepEqual(placeholders(bn[key]), placeholders(en[key]), key);
  }
});

test('Bangla localizes document language, numbers and text without changing the message ID', () => {
  const document = { documentElement: {} };
  const i18n = createI18n(null, document);
  assert.equal(document.documentElement.lang, 'bn');
  assert.equal(i18n.t('chapter', { number: 3 }), 'অধ্যায় ৩');
  assert.equal(i18n.time(62), '১:০২');
  assert.equal(i18n.t('hold'), 'এখানে থাকো');
  assert.equal(i18n.t('go'), 'আমার সঙ্গে চলো');
  i18n.setLanguage('en');
  assert.equal(document.documentElement.lang, 'en');
  assert.equal(i18n.t('chapter', { number: 3 }), 'Chapter 3');
  assert.equal(i18n.time(62), '1:02');
});
