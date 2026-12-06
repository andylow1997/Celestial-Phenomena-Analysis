#!/usr/bin/env node
'use strict';
// 防杂草检查：每条规则对应一类曾经长出来的问题。报错信息会告诉你该用什么替代。
// 运行：npm run check    （可用 INDEX_HTML=路径 检查别的文件）
const fs = require('fs');
const path = require('path');
const acorn = require('acorn');

const file = process.env.INDEX_HTML || path.join(__dirname, '..', 'index.html');
const src = fs.readFileSync(file, 'utf8');
const lines = src.split('\n');

// 解析内联脚本：返回脚本文本、顶层函数声明，以及"去掉注释后"的整份源码（用来数引用次数）
function analyze() {
  const m = /<script>([\s\S]*?)<\/script>/.exec(src);
  const start = m.index + '<script>'.length;
  const text = m[1];
  const comments = [];
  const ast = acorn.parse(text, { ecmaVersion: 'latest', onComment: comments });
  let stripped = src;
  for (const c of comments.slice().reverse()) {
    const a = start + c.start, b = start + c.end;
    stripped = stripped.slice(0, a) + ' '.repeat(b - a) + stripped.slice(b);
  }
  stripped = stripped.replace(/<!--[\s\S]*?-->/g, (x) => ' '.repeat(x.length));
  const fns = ast.body
    .filter((n) => n.type === 'FunctionDeclaration')
    .map((n) => ({ name: n.id.name, offset: start + n.id.start }));
  return { start, text, ast, stripped, fns };
}
const lineOf = (offset) => src.slice(0, offset).split('\n').length;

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

// 规则 3：顶层函数必须有人调用。删除没用的函数，别留着"以防万一"——后来的人会照着它抄。
rule('unused-fn', () => {
  const a = analyze();
  const out = [];
  for (const f of a.fns) {
    const re = new RegExp('(?<![\\w$])' + f.name.replace(/\$/g, '\\$') + '(?![\\w$])', 'g');
    const n = (a.stripped.match(re) || []).length;
    if (n <= 1) out.push([lineOf(f.offset), `函数 ${f.name} 从未被调用（注释里的不算）：请直接删除，需要时再从 git 历史找回`]);
  }
  return out;
});

// 规则 4：模型共识等级只能由 consensusLevel 判定，别再写第二套 spread 阈值（曾因此在 spread=10 时显示"高"和"中"两种结果）。
rule('second-consensus-threshold', () => {
  const out = [];
  lines.forEach((l, i) => {
    if (/function\s+(?!consensusLevel\b)\w+\s*\(\s*spread\b/.test(l)) {
      out.push([i + 1, '另一套共识阈值函数：请改用 consensusLevel(spread, n)，不要再写第二套']);
    }
  });
  return out;
});

// 规则 5：注释里说"某某_test 自动校验"，就必须真有 tests/某某.test.js。没有测试的断言不能写在注释里。
rule('phantom-test-claim', () => {
  const out = [];
  const testsDir = path.join(path.dirname(file), 'tests');
  lines.forEach((l, i) => {
    const m = /^\s*\/\/.*?\b([a-z][a-z0-9]*)_test\b/.exec(l);
    if (m && !fs.existsSync(path.join(testsDir, m[1] + '.test.js'))) {
      out.push([i + 1, `注释声称有 ${m[1]}_test，但没有 tests/${m[1]}.test.js：请补上测试，或删掉这句话`]);
    }
  });
  return out;
});

// 规则 6：不要用 ═══ / ─── 画分隔线注释，也不要写"已删除/已移除某某"的墓碑注释。
// 分隔线靠空行和函数名就够了；删除的历史在 git log 里，不在代码里。
rule('comment-noise', () => {
  const out = [];
  lines.forEach((l, i) => {
    if (/^\s*\/\/\s*[═─=\-━]{5,}\s*$/.test(l)) {
      out.push([i + 1, '纯装饰的分隔线注释：请删除（用空行分段，标题注释保留）']);
    } else if (/^\s*\/\/.*(已删除[：:]|已按用户要求移除)/.test(l)) {
      out.push([i + 1, '"已删除/已移除"墓碑注释：请删除，历史请查 git log']);
    }
  });
  return out;
});

// 规则 7：:root 里已有的颜色令牌（--gold、--ink-dim …），不要再写死 #十六进制。
// 存量很多（见 tools/token-hex-baseline.json），所以只许减少、不许增加：
// 新增会报错；清理后数量变少，也要运行 `npm run check -- --update-baseline` 把基线调低，防止回涨。
const baselineFile = path.join(__dirname, 'token-hex-baseline.json');
rule('token-hex', () => {
  const root = /:root\{([\s\S]*?)\n\}/.exec(src);
  const tokens = {};
  const re = /(--[a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{6})\b/g;
  let m;
  while ((m = re.exec(root[1]))) tokens[m[2].toLowerCase()] = m[1];
  const rest = src.slice(0, root.index) + src.slice(root.index + root[0].length);
  const counts = {};
  for (const name of Object.values(tokens)) counts[name] = 0;
  for (const h of rest.match(/#[0-9a-fA-F]{6}\b/g) || []) {
    const t = tokens[h.toLowerCase()];
    if (t) counts[t]++;
  }
  if (process.argv.includes('--update-baseline')) {
    fs.writeFileSync(baselineFile, JSON.stringify(counts, null, 2) + '\n');
    console.log('已更新 tools/token-hex-baseline.json');
    return [];
  }
  const base = JSON.parse(fs.readFileSync(baselineFile, 'utf8'));
  const out = [];
  for (const [name, n] of Object.entries(counts)) {
    const b = base[name] || 0;
    const hex = Object.keys(tokens).find((k) => tokens[k] === name);
    if (n > b) out.push([1, `写死的 ${hex} 增加了（${b} → ${n}）：请改用 var(${name})`]);
    else if (n < b) out.push([1, `${name} 的写死颜色减少了（${b} → ${n}）：请运行 npm run check -- --update-baseline 调低基线`]);
  }
  return out;
});

// 规则 8：不许写空的 catch——评分失败变成 0 分、存储写失败，都会悄悄消失。
// 评分用 safeScore，存储用 lsSet，其他步骤用 tryLog，已有 try/catch 块就在 catch 里调用 logFailure。
rule('empty-catch', () => {
  const a = analyze();
  const out = [];
  (function walk(n) {
    if (!n || typeof n.type !== 'string') return;
    if (n.type === 'CatchClause' && n.body.body.length === 0) {
      out.push([lineOf(a.start + n.start), '空的 catch：评分用 safeScore(label, fn)，存储用 lsSet，其他用 tryLog 或 logFailure(label, e)']);
    }
    for (const k of Object.keys(n)) {
      const v = n[k];
      if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v.type === 'string') walk(v);
    }
  })(a.ast);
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
