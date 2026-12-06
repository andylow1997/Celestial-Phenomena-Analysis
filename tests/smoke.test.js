'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { loadPage } = require('./load-page');

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test('页面能加载，依次点击每个导航标签都不报错', async () => {
  const { window, document, errors } = loadPage();
  await wait(300);
  const tabs = document.querySelectorAll('.ntab');
  assert.ok(tabs.length >= 8, '导航标签数量');
  for (const t of tabs) {
    t.dispatchEvent(new window.Event('click', { bubbles: true }));
    await wait(50);
  }
  assert.deepStrictEqual(errors.map((e) => String(e.stack || e)), []);
});
