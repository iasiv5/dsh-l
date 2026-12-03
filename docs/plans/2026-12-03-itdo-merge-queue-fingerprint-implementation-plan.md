# 「它做」体验优化：开工合并 + 排队 + 指纹解耦 + 卡片通知 实施计划

## 目标

- **议题一**：开工入口合并——外层一个「开工」按钮，点击行内展开两个选项：`我来做 · 对话开工（HITL）` / `它做 · 自动到草稿 PR（HOTL）`；两选项后续逻辑与现状完全一致
- **议题二**：并发满不再静默拒绝——真排队（`queued` run 形态，落 store 可恢复，FIFO 自动晋升）；「已开工」响应文案增强；并发上限（1–4）复位进设置面板
- **议题三**：修复「等你定」展开区理由双渲染（candidateRow:77 遗留 + nextRows:147 双路径）
- **议题四**：构建指纹解耦——每件独立内容指纹，client-only 改动不再污染 lib/host.js；CI 加 lib diff 守卫
- **议题 N2**：飞书通知升级 interactive 卡片，`review-ready` 带 PR+issue 双链接、`it-failed` 带 issue 链接

## 架构快照

- **排队**：`run.status` 新增 `queued` 形态（patchRun 即可，无 store 结构变更）。`start()` 不再因并发满 429——照常 `startAttempt` 后 `patchRun(status:"queued")` 入队；`promote()` 按 FIFO 把 queued → building 并 drive（槽位判定沿用 `listBuilding() < concurrencyOf()`，ci-wait 不占槽语义不变）。晋升调用点 = 一切使 building 数下降或出队的转换：building→ci-wait、各 failed 路径、stop、recover 之后。`stop()` 对 queued run 早期分支：出队回 triaged。宿主重启后 queued 存活，`recover()` 尾部调 `promote()`。
- **客户端分组**：`nextGroups` 在 review 判定**之后**加 `run?.status === "queued" → working 组（kind 沿用 "run"，渲染层按 run.status 分叉出「排队中」句）`（评审 Q6：避免动 :334 重建过滤器与 DETAIL_RENDERERS 注册）；工作行渲染「排队中（第 N 位）」chip（N = 客户端按 startedAt 排序的队列位次）+ 既有「让它停下」。`candidateState` 对 queued 返回 `running`（seen）/ `unread`（未 seen）——统一口径，stateDot.mjs 零改动。
- **开工合并**：`renderStartControl` 外层只画「开工」；点击后原按钮区替换为两个选项按钮 + 「取消」；选「我来做」→ 现有 `begin()`（目录行此时才显示，`drawDir` 改为选中后调用）；选「它做」→ 现有 `doIt()`（实话屏门控不变）。`isItDoable` 判定不变（triaged issue）。
- **指纹**：`build-id.mjs` 从「全 src 树单一哈希」改为 `hashInputs(inputs)`（按路径排序、path+content 入哈希，取 12 位）；两个构建脚本改**两段式**：pass1 `write:false + metafile:true + 占位 id` 收集各自真实输入集 → 按输入集算各自 id → pass2 正式构建注入。两件输入集**不同**（host 图经 feishu.mjs 含 src/client/locale 两件——评审 Q1）：非 locale 的 client-only 改动只变 lib/client.js；locale 改动两件同变（Task 6 解耦后转全量隔离）。
- **卡片通知**：runner 的 `review-ready`/`it-failed` 事件补 `prUrl`/`url` 字段；`formatNotice` 改产 **interactive 卡片 payload**（header 标题 + markdown 元素带 `[PR #n](prUrl)` 与 `[查看 issue](url)`）；`makeFeishu.sendNotice(payload)` 改发完整 payload（testSend 保留极简卡片）。飞书自定义机器人原生支持 `msg_type:"interactive"`。

## 全局约束

- 零运行时依赖；`lib/client.js` + `lib/host.js` 随源码同 commit 入库
- **指纹纪律（AGENTS.md 2026-12-03）**：任何 src 改动后的 build，两件 lib 必须同 commit；本计划 Task 2 落地后升级为「每件独立指纹 + CI diff 守卫」
- **impeccable 纪律（主人 2026-12-03）**：UI 任务动工前跑 impeccable context + craft-floor（工作台 = Operate 模式），与 DESIGN.md 瓷面纪律叠加；视觉终裁由主人完成（组件级视觉以 client-render 断言 + design-lint 为准，声明覆盖度）
- 文案双语：新增用户可见文案同时落 zh-CN.mjs 与 en.mjs；i18n 消费键守护测试必须保持绿
- **现存测试期望值变更清单（主人已裁定；评审 Q7/Q8 修正——原 5 条中 3 条为幻影，实测必红清单如下，commit message 逐条记账）**：
  1. `client-render` :2133 用例按钮序列 `["开始","它做","先放着","不做"]` → `["开工"]` + 选项展开序列
  2. `client-render` :2029 用例「nextRows「开始」」——点开工后不 startWork、目录行延后、PR 行同样（三处即时断言必红）
  3. `client-render` :2079 用例「nextRows 目录行」——目录行 mount 时全套断言 + 末步「开始」pick 透传必红
  4. `client-render` :2171 用例——它做按钮精确定位 `textContent === "它做"` 失效（须先点开工再选长文案选项）必红
  5. `client-render` 设置面板用例（:2406 区）「三键 deepEqual / 只有三行 / 没有数字输入」→ 四行含并发数字输入（议题二#5）
  - 附注（幻影删除依据，评审 Q8）：`handlers.test:1149` 用例名含 concurrency 但无 429 实断言（runner stub，注释自认守卫在 runner.start）——仅措辞可选更新；`runner.test` 无 concurrency cap 用例；stop/resume/recover 用例 ≤1 并发且 untilTerminal 终态集不含 queued → Task 4 落地后原样全绿，零断言变更
- 无额外平台约束（macOS/Linux + GitHub ubuntu CI）

## 输入工件

- grill 共识（2026-12-03 本会话）：Q1=A 变体（HITL/HOTL 括注）、Q2=A runner 真排队、Q3=A run 形态非 stage、Q4=排队中（将自动开始）呈现、Q5=面板复位、Q6=文案增强、Q7=删 :77+回归、Q8=A+B 守卫、Q9=B interactive 卡片、Q10=无上限+可取消+入队弹一次
- GLOSSARY「排队中（Queued）」已入册（2026-12-03）
- 试跑台账 T-1/T-2/T-3：`.dsh-research/dshl-plan-review-scratch/ledger.md`
- 行号锚点为 2026-12-03 实读（本会话），执行时以符号锚为准

## 文件结构与职责

- Modify: `src/loop/runner.mjs` — start 入队、promote、stop queued 分支、recover 尾部晋升、emit 补 prUrl/url
- Modify: `src/client/components/nextRows.mjs` — 开工合并（renderStartControl 重构）、queued 工作行渲染、:77 对应的 nextDetail 不动（它是正确路径）
- Modify: `src/client/components/candidateRow.mjs` — 删 :77 遗留理由行
- Modify: `src/client/logic.mjs` — nextGroups queued 归组、candidateState queued、（settingsPatch 已支持 engineConcurrency，不动）
- Modify: `src/client/components/actions.mjs` — openSettings 更多设置折叠加并发数字输入
- Modify: `src/client/locale/zh-CN.mjs`、`en.mjs` — it.do 新值、next.start 新键（human/cancel）、it.queuedLine、settings.concurrent、it.started 新文案
- Modify: `scripts/build-id.mjs`、`scripts/build-host.mjs`、`scripts/build-client.mjs` — 每件独立内容指纹
- Modify: `src/feishu.mjs` — formatNotice 产 interactive 卡片 payload、sendNotice 发 payload、testSend 极简卡片
- Modify: `.github/workflows/ci.yml` — build 后 `git diff --exit-code lib/` 守卫步
- Test: `test/runner.test.mjs`、`test/handlers.test.mjs`、`test/client-render.test.mjs`、`test/logic.test.mjs`、`test/feishu.test.mjs`、`test/package-shape.test.mjs`

（任务粒度按依赖排序：T1 最小独立 → T2 构建链 → T3 UI 合并 → T4 排队核心 → T5 设置 UI → T6 卡片 → T7 impeccable/终验。）

## 任务清单

### Task 1: 议题三——理由双渲染修复（最小件）

- 目标：「等你定」展开区理由恰出现 1 次（现况 2 次：candidateRow:77 遗留 + nextRows:147 现行）。
- 涉及文件：`src/client/components/candidateRow.mjs`（:77 删）、`test/client-render.test.mjs`
- 接口契约：Produces — 回归断言「detail 内 className==="reason" 的节点恰 1 个」（原探针转正；现有 includes 断言不删——它们测存在性，与本断言互补）。
- 验证范围：展开的 triaged 候选 detail 内 `.reason` 节点数 === 1 且含原帖链接（nxreason 在场）；既有用例全绿。

- [ ] Step 1: `test/client-render.test.mjs` **替换工作树中未提交的 PROBE-REASON-DUP 探针用例（删——`assert.ok(true)` 永绿噪音，评审 Q10）**，落正式回归用例（复用 :2133 夹具形状——mount + installActions extend + 展开 triaged 行）：
```js
test("等你定展开区理由恰出现 1 次（P3 试跑实录：candidateRow:77 遗留双渲染回归）", async () => {
  // 夹具同 :2133（triaged 候选，triage.reason="日志齐全"）；展开后：
  const reasonNodes = find(shadow, (n) => typeof n.className === "string" && n.className.split(/\s+/).includes("reason"));
  assert.equal(reasonNodes.length, 1, "理由恰渲染一次");
  assert.ok(detail.textContent.includes("在 GitHub 上看原帖"), "现行路径（带原帖链接）在场");
});
```
- [ ] Step 2: 红——`node --test --test-name-pattern="理由恰出现 1 次" --test-reporter=spec test/client-render.test.mjs`，Expected: `reasonNodes.length === 2` 断言失败（**必须看到具体子测试名在 ✖ 列表**，空跑=pattern 未匹配，重写 pattern）
- [ ] Step 3: 删 `candidateRow.mjs:77`（`if (candidate.triage?.reason) detail.append(el("p", "reason", candidate.triage.reason));` 整行——理由由 nextDetail 的 nxreason 统一渲染，带原帖链接）
- [ ] Step 4: 绿——同 Step 2 命令，Expected: 全绿 exit 0
- [ ] Step 5: `npm run build` + checkpoint commit（含 lib/client.js；**lib/host.js 指纹随 build 变，两件必须同 commit——本计划 Task 2 将消除此耦合，落地前遵守**）

### Task 2: 议题四——每件独立内容指纹 + CI diff 守卫

- 目标：client-only 改动后 lib/host.js 字节不变；漏提交 lib 必被 CI 红拦截。
- 涉及文件：`scripts/build-id.mjs`、`scripts/build-host.mjs`、`scripts/build-client.mjs`、`test/package-shape.test.mjs`、`.github/workflows/ci.yml`
- 接口契约：Produces — `buildId(inputs)`（inputs = 相对路径数组，排序后 path+content 入 sha256，取 12 位）；构建脚本导出/内含 `collectInputs(metafile)`（取 metafile.inputs 键，过滤 node_modules）。两件输入集不同（host 图含 client/locale 经 feishu——Task 6 解耦后消除），故 ids 独立。
- 验证范围：① 同一 src 状态下两次 build，各 lib 文件字节稳定（确定性）；② 只改 src/client/** **除 locale 外**再 build → lib/host.js 字节不变（**已知例外：src/client/locale/\*\.mjs 经 feishu.mjs 进 host 图，locale 改动两件同变——Task 6 解耦后此例外消失，届时复测转全量**，评审 Q1）；③ shape 测试断言两件各含 12 位 hex id 且互异。
- **反例自证（评审 Q1 要求）**：`touch src/client/locale/zh-CN.mjs && npm run build && git status --short lib/`——Task 2 时点预期 lib/host.js **也在** diff 中（写实记录进台账）；Task 6 解耦落地后重跑此反例，Expected: 仅 lib/client.js 在 diff。

- [ ] Step 1: `test/package-shape.test.mjs` 追加/改写断言（先读现有测试全文，保留存在性断言）：
```js
test("每件独立指纹：两件各含 12 位 hex 构建指纹且互不相等（输入集不同即可互异）", () => {
  const cid = (/\b[0-9a-f]{12}\b/.exec(readFileSync("lib/client.js", "utf8")) || [])[0];
  const hid = (/\b[0-9a-f]{12}\b/.exec(readFileSync("lib/host.js", "utf8")) || [])[0];
  assert.ok(cid && hid, "两件均含指纹");
  assert.notEqual(cid, hid, "输入集不同即可互异（host 含 client/locale 经 feishu——Task 6 解耦前如实，评审 Q1）");
});
```
- [ ] Step 2: 红——当前两件共享同一 id：`node --test test/package-shape.test.mjs`，Expected: `notEqual` 失败
- [ ] Step 3: 实现——
  (a) `scripts/build-id.mjs` 改为：
```js
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

// 每件独立内容指纹（P3 试跑 T-3 教训：全树单一哈希让 client-only 提交也污染 lib/host.js）。
// inputs = 该件 esbuild metafile.inputs 的键（真实打包输入集，node_modules external 不在其中）。
export function buildId(inputs, root = process.cwd()) {
  const hash = createHash("sha256");
  for (const p of [...inputs].sort()) {
    hash.update(p);
    hash.update(readFileSync(join(root, p)));
  }
  return hash.digest("hex").slice(0, 12);
}
```
（join import 自 node:path；保持默认导出兼容或改具名——两构建脚本同步改 import。）
  (b) `scripts/build-host.mjs` / `build-client.mjs` 改两段式：
```js
const PLACEHOLDER = "0".repeat(12);
const pass1 = await esbuild.build({ ...opts, write: false, metafile: true, define: { __DSH_L_BUILD__: JSON.stringify(PLACEHOLDER) } });
const id = buildId(Object.keys(pass1.metafile.inputs).filter((k) => !k.includes("node_modules")));
await esbuild.build({ ...opts, define: { __DSH_L_BUILD__: JSON.stringify(id) } });
```
（opts = 各自现有 entry/格式/external；metafile.inputs 键形如 `src/xxx.mjs`，client 件含 src/client/**。）
  (c) `ci.yml` **只追加 diff 守卫一行**——`npm run build` 步已存在（ci.yml:17，评审 Q14：再 append 会重复 build 两遍）：
```yaml
      - run: git diff --exit-code lib/
```
- [ ] Step 4: 绿 + 确定性/隔离性自证（本仓实跑）：
- Run: `cd /home/ubuntu/workspace/dsh-l && npm run build && git status --short lib/ && npm test`
- Expected: build 后 lib 无 diff（两件指纹与提交态一致——本次 commit 即含两件新指纹）；全量测试绿
- 追加自证：`touch src/client/logic.mjs && npm run build && git status --short lib/`，Expected: 仅 lib/client.js 出现在 diff 中（host 字节不变）——**这是议题四的核心验收**；还原 touch（git checkout 无需，touch 只改 mtime 不改内容，build 输出不变则无 diff——若 esbuild 因 mtime 产生差异即为非确定性，须修）
- [ ] Step 5: checkpoint commit：`git add scripts/ lib/ test/package-shape.test.mjs .github/ && git commit`

### Task 3: 议题一——开工入口合并

- 目标：外层「开工」→ 行内展开两选项（HITL/HOTL）+ 取消；目录行只在选「我来做」后显示。
- 涉及文件：`src/client/components/nextRows.mjs`（renderStartControl :230-260 区）、`src/client/locale/zh-CN.mjs`、`en.mjs`、`test/client-render.test.mjs`
- 接口契约：Consumes — 既有 `begin()`（startWork 路径）、`doIt()`（实话屏门控 + runStart）；Produces — 交互态局部变量 `picked`（null=未选 / "human" / "auto"）。
- 验证范围：① 外层「开工」点击 → 两选项 + 取消出现；② 选「我来做」→ 目录行出现 + begin() 走 workStart；③ 选「它做」→ 实话屏（首回）→ runStart；④ 取消 → 回外层按钮；⑤ 既有断言按全局约束 1–4 更新（:2029/:2079/:2133/:2171 四例必红，评审 Q7）。

- [ ] Step 1: 词典（zh-CN :198 区 `next.start` 改 + 新键；en.mjs 镜像）：
```js
    start: { go: "开工", human: "我来做 · 对话开工（HITL）", auto: "它做 · 自动到草稿 PR（HOTL）", cancel: "取消", started: "已开工，对话在侧栏打开" },
```
（en：`go: "Start work"`, `human: "I do it · conversational (HITL)"`, `auto: "It does it · auto to draft PR (HOTL)"`, `cancel: "Cancel"`。**「开始」第二处隐藏命中（评审 Q13）**：`dir.unsetNote` 与 `dir.goneNote`（zh :199「…点「开始」时会请你选 / 会再请你选」、en 镜像）里的「开始」都同步改「开工」。）
- [ ] Step 2: 红——改写 :2133 既有用例为新交互序（外层「开工」→ 点开 → 断言选项序列 `["我来做 · 对话开工（HITL）","它做 · 自动到草稿 PR（HOTL）","取消"]`），暂不加实现：`node --test --test-name-pattern="等你定的行走新展开区" --test-reporter=spec test/client-render.test.mjs`，Expected: 断言失败（按钮仍是「开始」）——**确认子测试名出现在 ✖ 列表**。**必红清单（评审 Q7，B12 修正版 1–4 条）**：:2133 按钮序列、:2029「nextRows「开始」」（点开工不 startWork / 目录行延后 / PR 行同样——三处断言）、:2079 目录行（mount 时全套断言 + 末步「开始」pick 透传）、:2171 实话屏用例（它做按钮精确定位失效）——四例都应在 ✖ 列表
- [ ] Step 3: 实现 `renderStartControl`：
  - 外层：`split` 里只画 `btn(t("next.start.go"), open)`；`open` 置 `picked="pick"` 并重画本块
  - `picked==="pick"` 时画三钮：human → `{picked="human"; drawDir(); redraw}`；auto → `doIt()`；cancel → `{picked=null; redraw}`
  - `picked==="human"` 后画 dir 行（现 drawDir 逻辑原样，触发时机从挂载改到选中后）与 begin 的 workStart 流程不变
  - `doIt()` 成功/失败分支不变（it.started 新文案见 Task 6 前置：`it.started` 值本任务先改「已开工（无人值守中，PR 开好后进等你看）」——议题二#3 文案随本任务一并落，避免二次改词典）
  - **craft-floor**：动 UI 前按全局约束跑 impeccable context + craft-floor；按钮序列/焦点/aria 沿现有 el() 与 navKey 机制，不新造交互原语
- [ ] Step 4: 绿 + 全量：`npm run build && npm test`，Expected: 全绿（:2133 断言已按新序更新；truth-screen 回归用例（上一计划 Task 13 后补）不受影响——它直接点「它做」选项按钮）
- [ ] Step 5: checkpoint commit：`git add src/client/ lib/client.js test/client-render.test.mjs && git commit -m "client: 开工入口合并——开工 → HITL/HOTL 双选项（议题一）"`

### Task 4: 议题二——queued 排队核心（runner + 客户端呈现）

- 目标：并发满从 429 拒绝改为入队；FIFO 自动晋升；stop 出队；重启恢复；客户端「排队中（第 N 位）」呈现。
- 涉及文件：`src/loop/runner.mjs`、`src/client/logic.mjs`、`src/client/components/nextRows.mjs`、`src/client/locale/*.mjs`、`test/runner.test.mjs`、`test/handlers.test.mjs`、`test/client-render.test.mjs`、`test/logic.test.mjs`
- 接口契约：Produces — run.status 新形态 `"queued"`（patchRun 直写，store 无结构变更）；`promote()`（runner 内部）；`start()` 返回 `{ run, queued: Boolean }`；queued run 可被 stop 出队（→ stage triaged）；emit `queued` 事件 `{type:"queued", key}`formatNotice 对 queued 返回 null（Task 4 Step 0 前置小步），飞书不发卡；resume 并发满同改入队（评审 Q9 裁决②）。
- **既有断言变更（评审 Q8 修正后）**：runner/handlers **无既有断言变红**（handlers :1149 用例名含 concurrency 但 runner 是 stub 无实断言；runner.test 无 cap 用例）——本任务红全部来自新增用例自身；`handlers.test:1149` 用例名措辞可选更新（非必）。
- 验证范围：① 并发满 start → queued（不占 building）；② 槽位释放（building→ci-wait 或终态）→ FIFO 晋升（先入先出）；③ queued 被 stop → 出队回 triaged；④ 重启 recover 后 queued 仍在并按槽位晋升；⑤ 晋升开工的 prompt 注入 prevFail（若该候选有历史 failed）；⑥ 客户端「排队中（第 N 位）」渲染。

- [ ] Step 0: **前置小步（评审 Q5——queued emit 会被现役 formatNotice 兜底当 it-failed 发飞书）**：`feishu.mjs formatNotice` 对非 review-ready/it-failed 事件返回 `null`；`makeFeishu.sendNotice` 对 null payload 直接 `{sent:false, reason:"no-card"}` 不发 POST。红绿：先写断言 `formatNotice({type:"queued"}) === null`（现状返回 it-failed 卡 → 红）→ 早退实现 → 绿。本步同时修掉「未来任何新事件类型必发失败卡」的潜伏误报。
- [ ] Step 1: runner 测试（**追加 4 例**；现状无既有断言变红——评审 Q8 实证，红全部由新用例自身产生）：
```js
test("并发满：第三条入队 queued，不占 building 槽（Q2-A：排队取代拒绝）", async () => {
  const f = mk({ cmdTimeoutMs: 30, turnTimeoutMs: 60 });
  const a1 = await f.runner.start("o/r#issue#1");
  // 造第二条 triaged 候选进并发（fakeStore 需补 issue#2 的 triage 形状——沿用 :9-11 既有两候选，#2 已 triaged 缺 triage 字段则补）
  const a2 = await f.runner.start("o/r#issue#2");
  // hang: true 让前两条停在 agent 段占满 building 槽
  ...
});
```
（**写测试前先读** test/runner.test.mjs :7-31 fakeStore：`cands` 只有两键且 #2 无 triage——按需给夹具补第三候选或复用既有两键分批断言；用例细节以「读到什么写什么」为准，禁止臆造夹具字段。）四个断言面：
  1. start 第三条（需第三候选，夹具补 `issue#3`）→ `run.status === "queued"` 且 `listBuilding` 不超 2；
  2. hang 释放（stop 之一）→ queued 自动晋升 building；
  3. queued 被 stop → stage 回 triaged、status stopped（出队）；
  4. 晋升后的 drive 正常走到 review（全绿夹具）。
- [ ] Step 2: 红——`node --test --test-timeout=3000 test/runner.test.mjs`，Expected: **4 个新用例名全部出现在 ✖ 列表**（现状 429 拒绝 / 无 queued 形态）
- [ ] Step 3: 实现（runner.mjs）：
  (a0) `alive()`（runner.mjs :26-30 区）判定集补 `"queued"`（评审 Q4：queued 期间同候选再 start → alive 返 null 绕过 attempt-active → 第二条 run 入队 → 晋升后同分支双 drive 竞写 clone/push）：
```js
    return r && ["building", "ci-wait", "queued"].includes(r.status) ? r : null;   // queued 亦是活（注释同步）
```
  (a) `start()`：删 concurrency 429 守卫，**判定前移到 startAttempt 之前**（评审 Q3：startAttempt 先落 building 会让 listBuilding 把新 run 数进去 → off-by-one 吞 1 槽）：
```js
    const queued = listBuilding() >= concurrencyOf();   // 判定在新 run 落库前——listBuilding 不含它
    const run = store.startAttempt({ key, repo: c.repo, branch });
    if (queued) store.patchRun(run.id, { status: "queued" });
    store.setStage(key, "building", queued ? "它做（排队中）" : "它做");
    if (queued) { emit({ type: "queued", key }); return { run, queued: true }; }
    drive(run, c, false, "agent", null, false, prevFail).catch(() => {}).finally(promote);
```
直通路径零 queued 中间态（无双 patch、无 chip 闪现）。
  (b) `promote()`：
```js
  const promote = () => {
    const queued = store.listRuns().filter((r) => r.status === "queued")
      .sort((a, b) => String(a.startedAt).localeCompare(String(b.startedAt)));
    for (const q of queued) {
      if (stopped.has(q.id)) continue;
      if (listBuilding() >= concurrencyOf()) break;
      const c = store.getCandidate(q.key);
      if (!c) { store.patchRun(q.id, { status: "failed", error: "agent-interrupted" }); continue; }
      const prior = store.listRuns().filter((r) => r.key === q.key && r.status === "failed")
        .sort((x, y) => String(y.startedAt).localeCompare(String(x.startedAt)))[0];
      const prevFail = prior ? [prior.error ?? "runner-error", (prior.history ?? []).filter((x) => x.event === "runner-error").at(-1)?.detail ?? ""].filter(Boolean).join(": ").slice(0, 300) : null;
      store.patchRun(q.id, { status: "building" });
      drive(q, c, (q.rounds ?? 0) > 0, "agent", null, false, prevFail).catch(() => {}).finally(promote);   // resumed 语义（round 快败 + ci.log 回喂，评审 N-B②）；finally 链全覆盖（评审 N-C）
    }
  };
```
  (c) 晋升调用——**结构式全覆盖，禁止枚举**（评审 Q2：枚举清单漏 5 处终态转换）：所有 fire-and-forget drive 调用点统一改 `drive(...).catch(() => {}).finally(promote)`（start/resume/recover/promote 自身的重入共 4 处）——drive 的任何内部 return（review/failed/no-changes/ci-error/ci-exhausted/none-timeout/stopped）都会经过 finally，枚举不可能再漏；另两处内联：drive 内 **building→ci-wait patch 之后**（:210 区，槽位此刻释放）调 `promote()`；`stop()` 尾部调 `promote()`。start 入队路径在 enqueue 后直调 `promote()`（立即开工通道）。promote 幂等（循环遇 cap break），finally 重复调用安全。
  (d) `stop()` 顶部 queued 早期分支：
```js
    const r0 = getRunById(runId);
    if (r0?.status === "queued") {   // 排队中出队：没开工，直接回等你定
      stopped.add(runId);
      store.patchRun(runId, { status: "stopped" });
      store.setStage(r0.key, "triaged", "已出队（并发空出来了再点）");
      return { ok: true };
    }
```
  (e) `recover()`：ci-wait/building 既有分支不动；末尾（return 前）`promote()`——queued 存活 run 在槽位空时晋升。注意 recover 现有 queued 无此形态（存量无 queued），纯前瞻。
  (f) **resume 同改入队（评审 Q9 裁决②：与 start 同语义）**：resume() 并发满时不再 429——判定后 `patchRun(status:"queued")` + stage「再试一次（排队中）」，由 promote 接管；**promote 对 resumed 语义**：`drive(q, c, (q.rounds ?? 0) > 0, …, prevFail)`——round>0 时 resumed=true：round 从 MAX_ROUNDS 起快败（R1-15）+ lastFailLog 沿 run.ci.log 回喂（R3 丢日志修复不回退）。补第 5 用例：resume 撞并发满 → queued → 槽位空晋升 → 复用分支不再 openPr + 快败语义保持。
- [ ] Step 4: 客户端呈现——
  (a) `logic.mjs nextGroups`：review 判定**之后**加 `if (run?.status === "queued") { put("working", "run"); continue; }`——**kind 沿用 "run"**（评审 Q6：:334 working 重建过滤器只认 run/session、DETAIL_RENDERERS 只注册 "run"，queued kind 会让排队行从在做的整行消失且展开区兜底走旧 rowActions）；`candidateState`：`run?.status === "queued" → seen ? "running" : "unread"`（统一口径——stateDot.mjs 零改动）。
  (b) `nextRows` 工作行渲染：run.status==="queued" → 进度句改 `t("it.queuedLine", { n })`，n = 该 run 在 state.runs 的 queued 集合按 startedAt 排序中的位次（1 起）；「让它停下」按钮照旧（runCancel 对 queued 走 stop 出队）。
  (c) locale：zh `it: { queuedLine: "排队中（第 {n} 位）· 空出槽位自动开工" }`，en `"Queued (position {n}) · starts automatically"`。
- [ ] Step 5: 红→绿顺序执行（Step 1 写完即红；Step 3 完成后绿）；全量：`npm run build && npm test`
- [ ] Step 6: checkpoint commit：`git add src/ lib/ test/ && git commit -m "runner+client: 并发满排队 queued FIFO 自动晋升（议题二 Q2-A；429 拒绝退役——主人裁定记账）"`

### Task 5: 议题二#5——设置面板并发上限复位

- 目标：「更多设置」折叠新增「同时自动执行上限」数字输入（1–4），存 engineConcurrency，runner 活消费（host `concurrencyOf` 已活读 settings ✓ 无需改）。
- 涉及文件：`src/client/components/actions.mjs`（openSettings 的「更多设置」折叠，:349 区附近——先读 openSettings 全文定位折叠结构）、`src/client/locale/*.mjs`、`test/client-render.test.mjs`、`test/handlers.test.mjs`（putSettings 边界已有，不改）
- 接口契约：Consumes — settingsPatch 的 engineConcurrency 透传（logic.mjs:70-73 既有）；Produces — 设置面板数字输入（1..4，越界由 putSettings 拒绝并就地显示）。
- 验证范围：面板渲染含数字输入；改值保存 → putSettings 收到 engineConcurrency；**既有 D72 断言更新记账**：「更多设置折叠里只有开工对话三行」→「四行（新增并发上限）」、「没有数字输入」→ 删该断言（主人议题二#5 裁定）。

- [ ] Step 1: `client-render.test.mjs` 更新设置面板用例断言：**:2460 既有 deepEqual 断言口径补齐（评审 Q12）**——并发未改时不夹带（patch 仍恰三键）、改并发时 patch 含数字 4；「三行→四行、删没有数字输入、并发上限在场且值=2」；新增「越界 5 被拒」就地错误断言（沿既有保存失败显示手法）
- [ ] Step 2: 红——`node --test --test-name-pattern="设置面板" test/client-render.test.mjs`
- [ ] Step 3: 实现——openSettings 折叠内加：
```js
      const conc = el("input"); conc.type = "number"; conc.min = "1"; conc.max = "4"; conc.value = String(current?.engineConcurrency ?? 2);   // 保存收集处必须 Number(conc.value)——字符串会让 settingsPatch 的 !== 恒真（每次保存都夹带 string 值，评审 Q12）
```
行结构沿同区既有行手法；保存收集 `engineConcurrency: Number(conc.value)`，NaN（清空）就地显示越界错误不发请求。locale `settings: { concurrent: "同时自动执行上限（1–4）" }`（zh/en）。
  附：`handlers.test` 可补一例「engineConcurrency 传字符串 → 400 invalid」文档化 fail-closed（可选）。
- [ ] Step 4: 绿 + 全量
- [ ] Step 5: checkpoint commit

### Task 6: 议题 N2——飞书 interactive 卡片通知

- 目标：`review-ready` 卡带 PR+issue 双链接、`it-failed` 卡带 issue 链接；`msg_type: "interactive"`。
- 涉及文件：`src/loop/runner.mjs`（emit 补字段）、`src/feishu.mjs`（含**去客户端词典依赖**——评审 Q1 真解耦）、`test/feishu.test.mjs`、`test/runner.test.mjs`
- 接口契约：Consumes — run.pr.url（openPr 后在 run.pr）、candidate.url；Produces — `formatNotice(evt, lang)` 返回 **interactive payload 对象**（{msg_type:"interactive", card:{...}}）；`sendNotice(payload)` 改发 payload 对象（兼容 text payload）；`testSend` 发极简卡片。
- 验证范围：① review-ready 卡 markdown 同时含 `[打开 PR #n](prUrl)` 与 issue 链接；② it-failed 卡含 issue 链接与失败码人话；③ sendNotice POST 的 body 为 interactive payload；④ 未配置 webhook 静默、网络失败不 throw（既有语义保持）。

- [ ] Step 1: `test/feishu.test.mjs` 更新/追加（先读现文件沿夹具）：
```js
test("formatNotice：review-ready 产 interactive 卡片，含 PR 与 issue 双链接", () => {
  const payload = formatNotice({ type: "review-ready", key: "iasiv5/dsh-l#issue#3", title: "t3", prNumber: 6, prUrl: "https://github.com/iasiv5/dsh-l/pull/6", url: "https://github.com/iasiv5/dsh-l/issues/3" }, "zh-CN");
  assert.equal(payload.msg_type, "interactive");
  const md = JSON.stringify(payload);
  assert.match(md, /\[打开 PR #6\]\(https:\/\/github\.com\/iasiv5\/dsh-l\/pull\/6\)/);
  assert.match(md, /issues\/3/);
});
test("formatNotice：it-failed 卡含 issue 链接与失败码人话", () => {
  const payload = formatNotice({ type: "it-failed", key: "iasiv5/dsh-l#issue#2", title: "t2", reason: "cmd-timeout", url: "https://github.com/iasiv5/dsh-l/issues/2" }, "zh-CN");
  assert.equal(payload.msg_type, "interactive");
  assert.match(JSON.stringify(payload), /issues\/2/);
  assert.match(JSON.stringify(payload), /超时|重试|失败/);   // 具体人话以 errors.codes["cmd-timeout"] 词典为准
});
```
（runner 事件源补字段：`review-ready` emit（:216 区）加 `prUrl: run.pr.url, url: c.url`；`it-failed` 各 emit 点加 `url: c.url`。）
- [ ] Step 2: 红——`node --test test/feishu.test.mjs`，Expected: 新断言失败（现返回字符串而非 payload）
- [ ] Step 3: 实现——feishu.mjs：
```js
export function formatNotice(evt, lang = "zh-CN") {
  const dict = TABLES[lang] ?? TABLES["zh-CN"];
  const md = (s) => ({ tag: "markdown", content: s });
  if (evt?.type === "review-ready") {
    const prLink = evt.prUrl ? `[${dict.notices.openPr ?? "打开 PR #" + (evt.prNumber ?? "")}](${evt.prUrl})` : "";
    const issueLink = evt.url ? `[${dict.notices.viewIssue ?? "查看 issue"}](${evt.url})` : "";
    return { msg_type: "interactive", card: {
      header: { template: "blue", title: { tag: "plain_text", content: fill(dict.notices.reviewReadyTitle, { title: String(evt.title ?? evt.key ?? "") }) } },
      elements: [md([prLink, issueLink].filter(Boolean).join(" · "))],
    } };
  }
  // it-failed 同构（header template "red"，元素含 issue 链接与失败码人话）
  ...
}
```
（词典新键：`notices.reviewReadyTitle`、`notices.openPr`、`notices.viewIssue`、`notices.itFailedTitle`、`notices.openIssue`——zh/en 双语；**键守护测试会要求成对** ✓。）`makeFeishu.sendNotice(payload)`：参数改 payload 对象——**null 早退必须在 stringify 前**（评审 N-D：`JSON.stringify(null)`="null" 会照发垃圾体）：`if (payload === null) return { sent: false, reason: "no-card" };`；字符串 payload 向后兼容转 text 形态；`testSend` 发极简 interactive 卡（含「测试消息」markdown 元素）。
  runner 侧：`review-ready` emit 加 prUrl/url；`it-failed` 系 emit 点加 url 与 **title**（:226/:239 两处现无 title——卡片标题回落 evt.key 可读性差，补 `title: c.title` 更优，评审 Q15）。host :161 不变（formatNotice 产 payload → sendNotice 消费 ✓）。
- [ ] Step 3.5: **feishu.mjs 去客户端词典依赖（评审 Q1 真解耦）**——删 `import { zhCN } from "./client/locale/zh-CN.mjs"` 与 en 两条 import；通知文案表（reviewReady/itFailed 标题与元素句，zh/en inline 常量）内聚到 feishu.mjs；失败码人话映射 import `classifyHistoryDetail` 同源的 src/loop/codes.mjs 不够（那是归码不是人话）——feishu 本地建 `NOTICE_REASON_TEXT` 小表（键 = run.error 归码集合），并新增键一致性守卫：`NOTICE_REASON_TEXT` 的键集 ⊆ client locale errors.codes 键集（node 测试双 import 比对——键不漂移，人话文案允许飞书场景短句）。（formatNotice 对非通知事件返回 null、host 跳过——已前置到 Task 4 Step 0。）验收：`grep -n "client/locale" src/feishu.mjs` 零命中；Task 2 Step 4 的 locale 反例复测转绿。
- [ ] Step 4: 绿 + 全量
- [ ] Step 5: checkpoint commit

### Task 7: impeccable 过场 + 终验

- impeccable context（会话首跑已满足本轮——若执行会话为新会话则先跑）+ craft-floor 复读后再动 Task 3/4/5 的 UI 面；design-lint 测试绿；视觉终裁声明由主人完成（组件级视觉以 client-render 断言为准，如实声明覆盖度）。
- 终验（全绿判据）：
- Run: `cd /home/ubuntu/workspace/dsh-l && npm run build && npm test`
- Expected: 构建退出码 0；测试 0 fail 0 cancelled exit 0
- Run: `node scripts/loop-health.mjs`
- Expected: delivered 与 GitHub 实况一致（#4/#5/#6 合并后 = 4）
- Run: `! grep -rn "hasAliveRun" src/ test/ && ! grep -n "G1: null" src/store.mjs && ! grep -rn "agent-turn-timeout" src/ test/ && grep -q "engineConcurrency" src/client/components/actions.mjs && echo PASS`
- Expected: 输出 PASS。前三条零命中守卫（`!` 取反——grep 计 0 = exit 1）；第四条**在场守卫**（Task 5 后 actions.mjs 必含 engineConcurrency——评审 Q11：原句 `! grep -c` 要求缺席、Expected 要求在场，自相矛盾已修）
- Run: `git diff --exit-code lib/`（build 后）
- Expected: 空（指纹纪律自证）
- 通知实证：设置面板保存 webhook 后 `testSend` → 飞书收卡片（主人肉眼终裁）

## 执行纪律

- 分支：延续 D3(a)——从最新 main 开 `feat/itdo-queue-fingerprint` 分支执行；主人可改判直接 main。
- pre-commit 全量测试；每任务红→绿→build→checkpoint commit；**lib 两件同 commit（Task 2 落地后由 CI diff 守卫兜底）**。
- 既有断言变更逐条按「全局约束 1–5」记账；遇阻、计划与仓库现实不符立即停下说明。
- 主人保留实时修订权（范围事实），按修订基线执行。

## 最终验证

- `npm run build && npm test` → 0 fail 0 cancelled exit 0；测试数 ≥ 383 + 本计划新增
- `git diff --exit-code lib/`（build 后）→ 空
- 三条 `! grep` 守卫 + actions.mjs engineConcurrency 在场（见 Task 7）
- loop-health：合并三张 PR 后 delivered=4、unattended=4（下次摄取对账后）
- 飞书 testSend 卡片主人肉眼验收

## 审阅 Checkpoint

- 计划正文结束后请求主人审阅 + 计划评审 Agent 对抗复核（章程同前轮：只读、副本复跑、台账续写）。
- 重点请主人过目：① Task 4 晋升时机（run 终态即晋升，不等人工合并）是否符合「做完并合并之后自动继续」的本意（评审已指出两语义差异，主人 Q2-A 选 A 即按「终态即晋升」执行——此处再给一次反悔口）；② Task 6 卡片文案的标题措辞；③ Task 3 取消按钮要不要（最小实现含取消，可裁撤）。
