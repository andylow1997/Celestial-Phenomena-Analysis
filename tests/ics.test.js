'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { loadPage } = require('./load-page');

test('toICSDate：每个月、每一天都输出 16 位 UTC 时间', () => {
  const { window } = loadPage();
  for (let m = 0; m < 12; m++) {
    for (const day of [1, 9, 10, 28]) {
      for (const [h, mi] of [[0, 0], [8, 3], [14, 30], [23, 59]]) {
        const d = new Date(Date.UTC(2026, m, day, h, mi, 0));
        const want = d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '').replace(/\d{2}Z$/, '00Z');
        assert.strictEqual(window.toICSDate(d), want);
      }
    }
  }
  assert.strictEqual(window.toICSDate(new Date(Date.UTC(2026, 11, 15, 14, 30))), '20261215T143000Z');
});

test('exportICS 生成的 .ics 里所有时间戳格式正确（12 月也一样）', async () => {
  const { window } = loadPage();
  let ics = '';
  window.Blob = class { constructor(parts) { ics = parts.join(''); } };
  window.URL.createObjectURL = () => 'blob:test';
  window.URL.revokeObjectURL = () => {};
  window.HTMLAnchorElement.prototype.click = () => {};
  window.exportICS({ module: 'glow', hour: '2026-12-15T17:45', day: '2026-12-15', name: '测试', lat: 3.1, lon: 101.6, score: 80 });
  const stamps = ics.split('\r\n').filter((l) => /^(DTSTAMP|DTSTART|DTEND):/.test(l));
  assert.strictEqual(stamps.length, 3);
  for (const s of stamps) assert.match(s, /^[A-Z]+:\d{8}T\d{6}Z$/, s);
});

test('localHM：按观测点时区格式化 HH:MM，支持 Date 和毫秒', () => {
  const { window } = loadPage();
  const t = Date.UTC(2026, 11, 5, 14, 3);
  assert.strictEqual(window.localHM(new Date(t), 8 * 3600), '22:03');
  assert.strictEqual(window.localHM(t, 0), '14:03');
  assert.strictEqual(window.localHM(null, 0), null);
});
