'use strict';
// 对应 index.html 里 EL_SUFFIX 注释所说的"shell_test"：
// 四个分析页生成的 HTML 必须含 EL_SUFFIX 里的全部元素 id。
const test = require('node:test');
const assert = require('node:assert');
const { loadPage } = require('./load-page');

test('四个分析页的骨架包含 EL_SUFFIX 列出的全部 id', () => {
  const { window, document } = loadPage();
  const mods = window.ModuleRegistry.all();
  assert.deepStrictEqual(Object.keys(mods).sort(), ['alps', 'cloud', 'glow', 'star']);
  const missing = [];
  for (const id of Object.keys(mods)) {
    const suffixes = Object.assign({}, window.EL_SUFFIX.common, window.EL_SUFFIX.perModule[id] || {});
    for (const [name, suf] of Object.entries(suffixes)) {
      const domId = mods[id].prefix + suf;
      if (!document.getElementById(domId)) missing.push(`${id}.${name} → #${domId}`);
    }
  }
  assert.deepStrictEqual(missing, []);
});

test('mod.el 的语义名能取到真实元素', () => {
  const { window } = loadPage();
  const glow = window.ModuleRegistry.get('glow');
  assert.strictEqual(glow.el.goButton.id, 'gGB');
  assert.strictEqual(window.ModuleRegistry.get('star').el.lpSelect.id, 'sLP');
});
