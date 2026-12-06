'use strict';
// 在 jsdom 里真实运行 index.html 的脚本，供各测试共用。
const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');

const INDEX = process.env.INDEX_HTML || path.join(__dirname, '..', 'index.html');

function loadPage() {
  const html = fs.readFileSync(INDEX, 'utf8');
  const errors = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', (e) => errors.push(e.detail || e));
  const dom = new JSDOM(html, {
    url: 'https://example.test/',
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    virtualConsole,
    beforeParse(window) {
      window.fetch = () => new Promise(() => {}); // 不联网：请求永远挂起
      window.matchMedia = window.matchMedia || (() => ({
        matches: false, addListener() {}, removeListener() {},
        addEventListener() {}, removeEventListener() {},
      }));
      window.scrollTo = () => {};
      const noop = () => {};
      const ctx = new Proxy({}, { get: () => noop, set: () => true });
      window.HTMLCanvasElement.prototype.getContext = () => ctx;
    },
  });
  // 页面里用 var / function 声明的名字在 jsdom 里挂在 window 上
  return { window: dom.window, document: dom.window.document, errors, dom };
}

module.exports = { loadPage, INDEX };
