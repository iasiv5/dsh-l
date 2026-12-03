# 飞书通知专业化（通知档/链接行/静默键）——实施计划

## 目标

按 `docs/plans/2026-12-04-webhook-notice-professionalization-proposal.md`（三方 PM 评审 + grill 定稿）落地 webhook 通知改版：红卡纯度（no-changes 转绿、未开工/未执行静默）、header 自含任务标识（定性词 · 仓库短名 #issue 号）、归因三要素进卡（含 CI 失败首行脱敏）、链接行纪律（凡独立信息面必发、≤3、job 级直达）、系统级 24h 同因去重、en 全量 20 条、测试卡升级样例蓝卡。

非目标：不改界面内文案（workbench「它」声线不动）；不加事件类型/通知码（§22 反目标）；不动引擎状态机与归码表（codes.mjs）；不做 URL button（链接行基线）；不做恢复通知与聚合日报。

## 架构快照

- 通知链：`runner drive()/failRun() emit(evt)` → `host.mjs:106 emit 接线` → `formatNotice(evt, noticeLang)` → `notifier.sendNotice`（fire-and-forget，未配置 webhook 静默）。
- `formatNotice`（feishu.mjs:62）现为两分支：review-ready 蓝卡 / it-failed 红卡；`NOTICE_REASON_TEXT` 20 键双语文案表；`CARD_TEXT` 卡面词。
- `getCheckRuns`（github.mjs:106）：`GET /repos/{repo}/commits/{sha}/check-runs`，failure 分支只回 `{state:"failure"}`；响应 `check_runs[].html_url` 未捕获。
- `watchCi`（runner.mjs:127）透传 provider 结果；drive 内 `const ci = await watchCi(...)`（:242），`patchRun({ci:{state,log}})`（:244）；ci-exhausted emit（:261）作用域内有 `ci/lastFailLog/run/c`。
- review-ready 两个 emit：CI 通过（:254）与 none/timeout（:273，`ci.state === "none"` 区分）。
- failRun（:64-68）与 drive catch（:290）作用域内有 `c`（candidate：`c.repo/c.number/c.title/c.url`）与 `run`（`run.branch/run.id`）。
- 守卫：`NOTICE_REASON_TEXT` 键集 ⊆ client `errors.codes`（test/feishu.test.mjs:40，双语言）；i18n.test.mjs:95 固定键清单——本计划**不加键、不删键**，全部安全。

## 全局约束（逐字继承）

- 零运行时依赖；`npm run build` → 提交 `git status` 显示变动的那一件 lib（本计划只动 host 图：**lib/host.js**；feishu 不被 client 引用，lib/client.js 不动）。
- i18n 仅静态字面量键，双字典齐备；通知文案内聚 feishu.mjs（Q1 真解耦判例：不 import client locale），双语进 `NOTICE_CARDS`/`CARD_TEXT`。
- `node --test` spec reporter：判读行 `ℹ fail`/`ℹ pass`，失败用例 `✖`；全量基线 **351**，本计划目标 351+新增全绿。
- 全量测试：`set -o pipefail` + `nice -n 19 ionice -c3` 后台跑、日志落盘、输出过滤进上下文（`grep -E '^ℹ|^✖' | head -20`）。
- 宿主 3080 只读边界：纯仓内改动，验证不经活宿主；PR 即闸（ADR-0004）不动。
- 通知文案纪律：去拟人（禁「它/看完说/等你」）、下一步 ≤14 字当下可执行、侧栏动作如实前缀「回工作台后：」、凭据形态（`ghp_*`/`github_pat_*`/`Bearer *`）必须脱敏。

## 文件结构与职责

| 文件 | 动作 | 职责 |
|---|---|---|
| `src/github.mjs` | 改 | getCheckRuns failure 分支带出失败 check-run `html_url`（键 `url`，缺席时形状不变） |
| `src/feishu.mjs` | 改 | `NOTICE_TIER`/`tierOf` 通知档映射；`NOTICE_CARDS` 双语全量表（label/text/next；键=20 个 reason 不变）；`NOTICE_REASON_TEXT` 改派生视图（保键集守卫）；`formatNotice` 重写（分档选色、任务三要素、下一步、链接行派生、errLine 脱敏、note、静默返 null）；`dedupeSystemNotice` 纯函数；`testSend` 样例蓝卡 |
| `src/loop/runner.mjs` | 改 | emit 点补字段：`repo/number/branch/runId/ts`（5 个 it-failed 点 + 2 个 review-ready 点）；review-ready 加 `verify`（ok/none/timeout）；ci-exhausted 加 `errLine/ciUrl`；drive catch 点加 `base`；ci patch 落 `url`；新增 `firstLine` 助手 |
| `src/host.mjs` | 改 | emit 接线加系统级 24h 内存去重（`systemNoticeAt` Map + `dedupeSystemNotice`） |
| `test/feishu.test.mjs` | 改 | 用例 2 按新模板重写；新增：静默键返 null、no-changes 绿卡、system carmine、链接行（ci-exhausted 三链/pr-create 表单链/上限 3）、errLine 脱敏、verify 三分支、note 组装、dedupe 纯函数、testSend 样例卡、en 全量键数 |
| `test/runner.test.mjs` | 改 | ci-exhausted emit 断言扩字段（ciUrl/errLine/repo/number/branch/runId/ts/verify 若涉及） |
| `test/github.test.mjs` | 改 | getCheckRuns failure 带 url 断言（如现有 deep-equal 断言形状，按兼容实现保持旧断言绿） |
| `lib/host.js` | 重建 | 与源码同 commit（指纹纪律） |

接口契约：

- **Produces（T1→T5）**：`getCheckRuns` failure 返回加 `url`（失败 check-run `html_url`；无则键缺席）——T5 的 ci-exhausted emit 经 `ci.url` 消费。
- **Produces（T2→T3/T6）**：`NOTICE_TIER`（reason→"done"/"paused"/"system"/"silent"，缺省 "failed"）、`tierOf(reason)`；`NOTICE_CARDS[lang][reason] = { label, text, next }`（20 键，双语）；`NOTICE_REASON_TEXT` 保持 `{lang: {reason: text}}` 形状（键集守卫消费）。
- **Produces（T3→T6）**：`dedupeSystemNotice(map, evt, nowMs)` → boolean（非系统卡恒 true；系统卡 24h 内第二次返 false 并记账）。
- **Produces（T4→T3）**：evt 新字段 `repo/number/branch/runId/ts/verify/errLine/ciUrl/base`——formatNotice 全部可选读取、缺席降级（旧 store 存量 run 不炸）。
- **Consumes（T3）**：`evt.repo` 派生短名（`split("/").pop()`）；`evt.base` 派生 `compareUrl`。

## 任务清单

### T1 github：getCheckRuns failure 带出失败 job 直达链接

文件：`src/github.mjs`、`test/github.test.mjs`

Step：
1. （红）github.test 追加用例：stub fetch 返回 check-runs 含一个 `conclusion:"failure"`、`html_url:"https://github.com/o/r/actions/runs/9/job/1"` 的 run → `getCheckRuns` 结果含 `url === "https://github.com/o/r/actions/runs/9/job/1"` 且 `state === "failure"`。
2. 跑 `node --test test/github.test.mjs` 确认新用例红。
3. （绿）getCheckRuns failure 分支改为：`const bad = runs.find((c) => FAIL_BLOCK.has(c.conclusion)); return bad?.html_url ? { state: "failure", url: bad.html_url } : { state: "failure" };`（html_url 缺席时形状与旧一致，兼容既有 deep-equal 断言）。
4. 全文件测试转绿。

验证：`cd /home/ubuntu/workspace/dsh-l && node --test test/github.test.mjs` → 全绿（计数 +1）。

### T2 feishu：文案数据层（通知档 + 双语全量表）

文件：`src/feishu.mjs`

Step：
1. 新增 `export const NOTICE_TIER`（"no-changes"→"done"；"agent-interrupted"/"ci-error"/"tools-restrict"→"paused"；"credentials-service"/"model-quota"/"model-rate-limited"/"model-login-required"→"system"；"session-exists"/"candidate-gone"→"silent"）与 `export const tierOf = (reason) => NOTICE_TIER[reason] ?? "failed"`（表内注释：failed 缺省覆盖 cmd-timeout/agent-timeout/world-contract/git-push-nonff/pr-create/push-guard/ci-exhausted/runner-error/model-context-overflow/model-no-reply 十条）。
2. 新增模块内 `const NOTICE_CARDS`：`"zh-CN"` 与 `en` 两张 20 键全量表，每键 `{ label, text, next }`——label/text/next 逐字取方案 §4.4 终稿表（黄卡 next 带「回工作台后：」前缀；系统级 label=「系统提示 · {短语}」/ en "System notice · {phrase}"；world-contract/runner-error/model-no-reply 的 next 提及底部 run id）。表头注释：键集守卫 feishu.test + i18n 键清单零改动；session-exists/candidate-gone 为静默键（text/next 留空串）。
3. `export const NOTICE_REASON_TEXT` 改为派生视图：`Object.fromEntries(Object.entries(NOTICE_CARDS).map(([lang, m]) => [lang, Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v.text || v.label]))]))`——形状 `{lang:{reason:text}}` 不变，键集守卫测试（feishu.test:40）不改仍绿。
4. `CARD_TEXT` 扩键（双语）：`ready: "PR 就绪"/"PR ready"`、`verifyOk/verifyOkFixed(n)/verifyNone/verifyTimeout` 三分支正文、链接标签 `viewIssue/openPr/ciLog/viewBranch/openPrForm`、`generic: { label: "执行失败"/"Run failed", text: "任务异常终止，原因记在 run 日志。"/"Task aborted abnormally; the reason is in the run log.", next: "" }`。删除旧键（reviewReadyTitle/itFailedTitle/generic 单串）。
5. `node --check src/feishu.mjs` 退出码 0；`node --test test/feishu.test.mjs`——**预期红**：用例 2 断言旧文案（属 T3 范围，此刻允许红，T3 转绿；守卫用例必须仍绿）。

验证：`node --check src/feishu.mjs` 双 0；`node --test test/feishu.test.mjs` 中守卫用例（键集 ⊆）绿、用例 2 红（T3 处理）。

### T3 feishu：formatNotice 重写（分档渲染 + 链接行 + 静默）与用例重写

文件：`src/feishu.mjs`、`test/feishu.test.mjs`

接口契约（Consumes：T2 的 NOTICE_TIER/tierOf/NOTICE_CARDS/CARD_TEXT；T4 的 evt 新字段全部可选读取）：

Step：
1. 模块内私有助手：`shortName(repo)`（`split("/").pop()`）、`fmtTs(ts)`（Date → 本地 `MM-DD HH:mm` 两位补零）、`shortRun(id)`（`id.slice(-4)`）、`maskTokens(text)`（`/(ghp_[A-Za-z0-9]{16,}|github_pat_[A-Za-z0-9_]{16,}|gho_[A-Za-z0-9]{16,}|Bearer\s+[A-Za-z0-9._\-]{16,})/g` → `[已脱敏]`，再 `slice(0,160)`）。
2. `formatNotice` 重写：
   - 非 review-ready/it-failed → `null`（不变）。
   - it-failed：`tier = tierOf(evt.reason)`；`"silent"` → 返回 `null`（静默键）；`cards[evt.reason] ?? CARD_TEXT[lang].generic` 取卡面；header template：done→"green"、paused→"yellow"、system→"carmine"、failed→"red"；header title：system → `card.label`，其余 → `[card.label, shortName(evt.repo) && \` · ${shortName(evt.repo)}\`, evt.number != null && \` #${evt.number}\`].join("")`（repo/number 缺席时优雅缺段）；body 行序 = 任务标题加粗（system 无）→ `card.text` → `card.next`（有则）→ `evt.errLine` 有则 `失败首行：${maskTokens(evt.errLine)}`（en 用 `First error:`）→ 链接行。
   - 链接行构造（数组后 `slice(0, 3)`，`\` · \`.join`）：issue 链（`evt.url` 有则，恒第一）；`evt.reason === "ci-exhausted" && evt.ciUrl` → `[CI 失败日志](ciUrl)`（en `[Failed CI job]`）；`evt.reason === "pr-create" && evt.repo && evt.branch && evt.base` → `[开 PR 表单](https://github.com/{repo}/compare/{base}...{branch}?expand=1)`；`(git-push-nonff|pr-create|ci-exhausted) && evt.repo && evt.branch` → `[查看分支](https://github.com/{repo}/tree/{branch})`。
   - note：system → `影响全部仓库 · 同因 24 小时内仅此一条 · {fmtTs}`；task → `[repo, branch, "run " + (world-contract|runner-error|model-no-reply ? evt.runId : shortRun(evt.runId)), rounds>1 && \`第 ${rounds}/3 轮\`, fmtTs].filter(Boolean).join(" · ")`。note 作为 `tag:"note"` 第二 element（`elements: [{markdown 正文}, {note}]`）。
   - review-ready：蓝卡；header title `${CARD_TEXT.ready} · ${shortName(repo)} #${number}`（repo 缺席优雅缺段）；body = 标题加粗 → verify 三分支正文（`ok`：rounds>1 → `自动修复 ${rounds} 轮后 CI 通过，草稿 PR 已创建，等你审阅合并。`，否则 `CI 通过，草稿 PR 已创建，等你审阅合并。`；`none`：`该仓没有 CI，改动未经验证，草稿 PR 等你审阅。`；`timeout`：`CI 超时未出结果，草稿先开，等你审阅。`）→ 链接行（prUrl→`[打开 PR #n]`，url→`[查看 issue]`）+ note（同 task 形状）。
3. feishu.test 用例 2 重写为新断言（新 header 标题、绿卡/静默、链接行），并新增用例组：
   - 静默键：`{type:"it-failed", reason:"session-exists"}` 与 `candidate-gone` → `null`。
   - no-changes → header `green`、title 含「无需改动」；system（model-quota）→ header `carmine`、title=「系统提示 · 模型额度已用尽」、无任务段、note 含「同因 24 小时内仅此一条」。
   - ci-exhausted 带 `repo/number/branch/ciUrl/errLine/runId/rounds/ts` → 链接行恰 3 条且含 CI 失败日志与分支；errLine 含 `ghp_XXX` → 渲染为 `[已脱敏]`；note 含 `run {id.slice(-4)}` 与 `第 3/3 轮`。
   - pr-create 带 `repo/branch/base` → 链接行含 `compare/...?expand=1`；git-push-nonff → 含 tree 链接、不含 compare。
   - verify 三分支：`none`/`timeout` 正文各匹配方案文案；`ok` + rounds=2 → 「自动修复 2 轮后 CI 通过」。
   - 未知 reason → generic 新文案兜底；world-contract → note 带全 run id。
   - en：`formatNotice({...}, "en")` 各档抽查（header "PR ready · …"/"Run failed · …"、label "System notice · …"）。
4. （dedupe 用例不进本任务：导出属 T4，提前 import 会令整个测试文件加载失败——红→绿必须同任务内闭环。）

验证：`cd /home/ubuntu/workspace/dsh-l && node --test test/feishu.test.mjs` → 全绿。

### T4 feishu：dedupeSystemNotice + testSend 样例蓝卡

文件：`src/feishu.mjs`、`test/feishu.test.mjs`

Step：
1. （红）feishu.test 顶部 import 补 `dedupeSystemNotice`，新增用例：同 reason 24h 内第二次返 `false`、跨 reason 互不影响、非系统卡恒 `true`、超 24h 重置 `true`——此刻因导出不存在而红。
2. （绿）`export function dedupeSystemNotice(map, evt, nowMs = Date.now())`：非 it-failed 或 `tierOf(evt.reason) !== "system"` → `true`（不去重不记账）；`nowMs - (map.get(evt.reason) ?? 0) < 24*60*60*1000` → `false`；否则 `map.set(evt.reason, nowMs)` 返回 `true`。注释：内存语义（重启失忆可接受，方案 §4.2/Q7-R2）。
3. `testSend()` 改为组装样例 evt（`{type:"review-ready", repo:"iasiv5/dsh-l", number:12, title:"样例：修复 quota 胶囊暗色模式对比度", verify:"ok", rounds:2, branch:"work-issue-12", runId:"run-demo-0000", ts:Date.now(), prNumber:45, prUrl:"…/pull/45", url:"…/issues/12"}`）→ `this.sendNotice(formatNotice(evt))`——注释：所见即所得（方案 §4.7/Q2-R2）；补 testSend 用例（fake fetch 捕获 body → `card.header.template === "blue"`、标题含「PR 就绪 · dsh-l #12」、正文含「自动修复 2 轮后 CI 通过」、双链接在场）。

验证：`node --test test/feishu.test.mjs` → 全绿（含 T3 预留的 dedupe 用例）。

### T5 runner：emit 字段补齐 + ci url 落库

文件：`src/loop/runner.mjs`、`test/runner.test.mjs`

接口契约（Consumes：T1 的 `ci.url`）：5 个 it-failed emit 点与 2 个 review-ready emit 点补 `repo: c.repo, number: c.number, branch: run.branch, runId: run.id, ts: Date.now()`；review-ready 两点分别加 `verify: "ok"`（:254）与 `verify: ci.state === "none" ? "none" : "timeout"`（:273）；ci-exhausted 点（:261）加 `errLine: firstLine(lastFailLog), ciUrl: ci.url ?? null`；drive catch 点（:290）加 `base: store.getRepoFacts?.(c.repo)?.defaultBranch ?? null`；:244 patchRun 的 ci 块加 `...(ci.url ? { url: ci.url } : {})`。

Step：
1. （红）runner.test 现有 ci-exhausted/终态用例扩断言：emit evt 含 `repo/number/branch/runId/ts`（桩捕获 emit 数组断言字段在场即可，不锁 ts 具体值）；若现有用例断言精确 payload 形状（deepEqual）则改为字段级断言。
2. `firstLine` 助手（对齐 ：152 `lastLine` 写法）：`(text ?? "").split("\n").map(l=>l.trim()).filter(Boolean)[0] ?? ""`。
3. 按接口契约逐点改 emit 与 ci patch；queued emit（:171）不动（不发卡）。
4. runner.test 转绿；`node --check src/loop/runner.mjs` 双 0。

验证：`cd /home/ubuntu/workspace/dsh-l && node --test test/runner.test.mjs` → 全绿。

### T6 host：系统级 24h 去重接线

文件：`src/host.mjs`

Step：buildRuntime 内 `makeRunner(...)` 之前声明 `const systemNoticeAt = new Map();`（注释：内存态，重启失忆可接受）；emit 箭头体改为先 `if (!dedupeSystemNotice(systemNoticeAt, evt)) return;` 再走原 `Promise.resolve(notifier.sendNotice(...)).catch(() => {})`；import 行补 `dedupeSystemNotice`（与既有 formatNotice/makeFeishu 同一 import 语句，不用可选链）。

验证：`node --check src/host.mjs` 双 0；`node --test test/host-smoke.test.mjs` → 全绿（冒烟未配 webhook，sendNotice 早退，去重不引入新行为面）。

### T7 构建 + 全量测试 + 指纹提交

Step：
1. 批判性复查整份计划与实现 diff 的一致性（文案与方案 §4.4 逐字核对）。
2. `cd /home/ubuntu/workspace/dsh-l && npm run build` → 确认仅 `lib/host.js` 变动（`git status --porcelain` 检查）。
3. 全量测试后台跑：`cd /home/ubuntu/workspace/dsh-l && set -o pipefail; nice -n 19 ionice -c3 npm test > /tmp/dsh-l-full-test.log 2>&1; echo "exit=$?" >> /tmp/dsh-l-full-test.log`（run_in_background + 显式 timeoutMs），完成后 `grep -cE '^✔' /tmp/dsh-l-full-test.log` 与 `grep -E '^ℹ|^✖' /tmp/dsh-l-full-test.log | head -20` 判读——目标 351+新增全绿、exit=0。
4. 退出码双 0 后提交：`git add src/ test/ lib/host.js docs/plans/2026-12-04-webhook-notice-professionalization-proposal.md GLOSSARY.md docs/plans/2026-12-04-webhook-notice-tier-implementation-plan.md && git commit`（message：`feishu: 通知档分色改版——红卡纯度/任务三要素/链接行直达/静默键/系统级 24h 去重（三方 PM 评审 + grill 定稿；文案表键集不变，守卫零改动）`；pre-commit 钩子会再跑全量测试）。

验证：`git status --porcelain` 提交后干净；`git log -1 --stat` 含 lib/host.js 且不含 lib/client.js。

## 执行纪律

- 开始实现前先批判性复查本计划；发现缺项/矛盾/与仓库现实不符，先修计划再动手。
- 按任务顺序执行（T1→T7），不无声跳步；每任务完成即跑其验证。
- T2 完成后 feishu.test 用例 2 处于预期红是**计划内状态**，由 T3 转绿；其余任何红都算事故，停下查明。
- 阻塞或重复失败立即停下说明，不猜。
- 当前分支 main；主人已明确批准「现在就落地实施」（grill R2-①），直接在 main 实施与提交。

## 最终验证

全量 `npm test` 全绿（后台日志判读 `ℹ fail` 为 0）；`npm run build` 后 `git diff --exit-code lib/`（提交前工作区即提交物）；feishu 守卫用例与 i18n 键清单用例绿；`node --test test/feishu.test.mjs test/runner.test.mjs test/github.test.mjs test/host-smoke.test.mjs` 定向全绿。
