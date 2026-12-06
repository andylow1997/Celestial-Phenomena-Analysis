'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { loadPage } = require('./load-page');

test('safeScore：评分正常时原样返回，抛错时按 0 分算并只记录一次', () => {
  const { window } = loadPage();
  const warns = [];
  window.console.warn = (...a) => warns.push(a.join(' '));
  assert.strictEqual(window.safeScore('t', () => 42), 42);
  assert.strictEqual(window.safeScore('t', () => null), 0);
  const boom = () => { throw new Error('坏数据'); };
  assert.strictEqual(window.safeScore('calcX', boom), 0);
  assert.strictEqual(window.safeScore('calcX', boom), 0);
  assert.strictEqual(warns.length, 1, '同一处同一原因只记录一次');
  assert.match(warns[0], /calcX/);
});

test('tryLog：失败时返回 fallback', () => {
  const { window } = loadPage();
  window.console.warn = () => {};
  assert.strictEqual(window.tryLog('x', () => { throw new Error('e'); }, 7), 7);
  assert.strictEqual(window.tryLog('x', () => 1, 7), 1);
});

test('真实评分函数遇到缺字段的数据不会让调用方崩溃', () => {
  const { window } = loadPage();
  window.console.warn = () => {};
  const s = window.safeScore('calcCloud', () => window.calcCloud(null, 0));
  assert.strictEqual(typeof s, 'number');
});
