#!/usr/bin/env node
'use strict';
// 防杂草检查：每条规则对应一类曾经长出来的问题。报错信息会告诉你该用什么替代。
// 运行：npm run check    （可用 INDEX_HTML=路径 检查别的文件）
const fs = require('fs');
const path = require('path');

const file = process.env.INDEX_HTML || path.join(__dirname, '..', 'index.html');
const src = fs.readFileSync(file, 'utf8');
const lines = src.split('\n');

const rules = [];
function rule(id, fn) { rules.push({ id, fn }); }

// 规则 1：补零只能用 pad2（永远返回字符串）。手写的 n<10?'0'+n:n 在 n>=10 时返回数字，字符串拼接会算成加法。
rule('unsafe-pad', () => {
  const out = [];
  lines.forEach((l, i) => {
    if (/<\s*10\s*\?\s*['"]0['"]/.test(l)) {
      out.push([i + 1, "手写补零函数：请改用 pad2(n)（见 pad2 定义），它永远返回字符串"]);
    }
  });
  return out;
});

// 规则 2：HH:MM 本地时间格式化只保留 localHM 一份，别再复制。
rule('duplicate-local-hm', () => {
  const out = [];
  lines.forEach((l, i) => {
    if (/function\s+\w*LocalHM\s*\(/.test(l) && !/function\s+localHM\s*\(/.test(l)) {
      out.push([i + 1, '重复的本地时间格式化函数：请改用 localHM(date, utcOffsetSec)']);
    }
  });
  return out;
});

let failed = 0;
for (const r of rules) {
  const found = r.fn();
  for (const [ln, msg] of found) {
    console.error(`${path.basename(file)}:${ln}  [${r.id}] ${msg}`);
  }
  failed += found.length;
}
if (failed) {
  console.error(`\n发现 ${failed} 处问题。`);
  process.exit(1);
}
console.log(`检查通过（${rules.length} 条规则）。`);
