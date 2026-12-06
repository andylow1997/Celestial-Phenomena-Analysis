# 给协作者（人或 AI）的规则

提交前运行 `npm run verify`（先 `npm ci`）。GitHub Actions 跑的是同一条命令。

整个应用在 `index.html` 一个文件里。改它之前，先看下面这张表：每条规则都由检查或测试强制执行，违反时会报错并告诉你该用什么。

| 规则 | 谁来强制 |
|---|---|
| 补零/时间格式只用 `pad2`、`localHM`，不要手写 `n<10?'0'+n:n` | `tools/check-weeds.js` 的 `unsafe-pad`、`duplicate-local-hm`；`tests/ics.test.js` |
| 不留没人调用的函数 | `tools/check-weeds.js` 的 `unused-fn` |
| 模型共识等级只有 `consensusLevel` 一套阈值 | `second-consensus-threshold`；`tests/consensus.test.js` |
| 注释里声称有某某测试，就必须真有 `tests/某某.test.js` | `phantom-test-claim`；`tests/shell.test.js` |
| 分析页骨架必须包含 `EL_SUFFIX` 里的全部 id | `tests/shell.test.js` |
| 页面加载、切换所有导航标签都不能报错 | `tests/smoke.test.js` |

新增规则时：先写检查或测试，证明它在旧代码上报错、在新代码上通过，再往这张表加一行。
