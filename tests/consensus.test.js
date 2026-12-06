'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { loadPage } = require('./load-page');

test('共识等级：差值正好 10 算"高"，11–20 算"中"，>20 算"低"，不足 2 个模型算单模型', () => {
  const { window } = loadPage();
  const lv = window.consensusLevel;
  assert.strictEqual(lv(0, 3), 'high');
  assert.strictEqual(lv(10, 3), 'high');
  assert.strictEqual(lv(11, 3), 'mid');
  assert.strictEqual(lv(20, 3), 'mid');
  assert.strictEqual(lv(21, 3), 'low');
  assert.strictEqual(lv(50, 1), 'single');
});

test('modelCompareEngine 不再带第二套等级（差值 10 时曾得到"中"，而共识卡片显示"高"）', () => {
  const { window } = loadPage();
  const rs = { gfs: { v: 60 }, ecmwf: { v: 70 }, icon: { v: 65 } };
  const cmp = window.modelCompareEngine(rs, (r) => r.v, []);
  assert.strictEqual(cmp.spread, 10);
  assert.strictEqual(cmp.consistencyLevel, undefined, '请只用 consensusLevel 判定等级');
  const consensus = window.buildConsensus(cmp);
  assert.strictEqual(consensus.level, 'high');
});
