# 宿主会话收口 实施计划

## 目标

- 把插件与 DSH agent 会话之间的接缝收成**一个深 module**（GLOSSARY「宿主会话」）：分诊会话 / 执行会话 / 开工会话三条路共用同一处 ordering、同一处信封解码、同一处终态判定；删除三份手抄 world、一份死镜像与四份已漂移的测试假件。
- 修掉这条 seam 上的三个正确性缺口：① `turn/end` 不读 `reason`——出错/被打断/截断的回合被当成功，半截文本变成草稿 PR；② 「让它停下」与回合超时都不终止宿主里的回合，agent 继续改托管克隆，「再试一次」即双写者；③ itWorld 在同步 setup 里悬空 `workingDirectory.set`/`setPolicy`，开工会话的红线①在它做路径上没有成立。
- 让契约可测：以装机运行时的真实事件形状为唯一夹具来源，测试经真 adapter 走，不再绕开它手喂发明的事件。

## 架构快照

- 新 module `src/host-session.mjs`：`makeHostSessions(host)` 返回 `{ open }`；`open({ form, sessionId, cwd, headerCwd, model, agentPreset, approvalPolicy, title })` 创建一个宿主会话并返回 `{ sessionId, handle, form, send, ask, cancel, dispose, archive }`。`form ∈ triage | run | work` 决定工具面与 ordering；host 是宿主服务面（生产 = `src/host.mjs` 从 ctx 装配；测试 = `test/helpers/fake-host.mjs`）。
- 终态语义（共识 Q7/Q8）：`ask(text, { timeoutMs })` 回事实 `{ kind, errorCode, lastText }`，**只有 `completed` 算成功**；归码由调用方经 `codes.classifyFailure("turn-end:" + kind, { turnErrCode })` 完成，module 不认识 dsh-l 的失败码。超时 = 先 `cancel({ kind: "hook" })` 再拒绝 `agent-timeout`。已知未分类宿主码 `HTTP_<status>`（dsh-llm error.d.ts:86）按表落 model-no-reply——备案不改归码表（共识 Q7：新码等 D68 真实证据）。
- 消费方：`src/loop/runner.mjs`（`form: "run"`，`turnFailure` 表 + `failTurn`，每回合写 history `turn.end`）、`src/worksession.mjs`（`form: "work"`，只 `send` 开工消息，人开车）、`src/triage.mjs`（`form: "triage"`，自留事件循环退役）。`src/loop/turn.mjs` 的 `driveAgentTurn` 先原地修正语义（T1/T2 止血），T3 并入 `host-session.mjs` 后删除。
- 事实来源：装机 `dsh-session@0.2.2-rc.5 lib/types/types.d.ts`——信封 `{ type, seq, time, data }`（:505-508）；`'assistant/message'.data = { turn, step, message: AssistantMessage, interrupted? }`，`AssistantMessage.role === "assistant"`（dsh-llm message.d.ts:149）；`'turn/end'.data = { turn, reason: TurnEndReason }`，kind ∈ completed | aborted{reason} | blocked | error{error} | max-tokens | interrupted | forked（:170-216）；全 lib 无 `turn/error` 事件。`cancel(cause: AgentCancelCause)` 在 agent 上、返回 void（dsh-agent runtime-types.d.ts:185）。

## 全局约束

- 零运行时依赖（devDeps 仅 esbuild）；不新增任何 import 包。Node ESM（.mjs）。
- UI 改动先 `npm run build` 再全量 `npm test`；提交前显式退出码双 0。`lib/` 构建产物随源码入库：任何 src 改动后 `npm run build`，提交 `git status` 显示变动的那一件（AGENTS.md 指纹纪律，06743e6 起每件独立）；漏提由 CI「build 后 `git diff --exit-code lib/`」拦截。
- 治理冻结：第一张草稿 PR 被合并前不新增治理文档与 ADR（本计划是实施计划，按计划纪律经 writing-plans 产出，不在冻结范围）。
- 归码纪律：`src/loop/codes.mjs` 归码表改动必须附一条真 `promisify(execFile)` 进程形态的用例——本计划**不改**归码表，只接线调用。
- 宿主 API 调用须指认镜像调用点（CODING-STANDARDS）：`cancel` 镜像既有 `src/triage.mjs` 超时路径 `handle.agent.cancel?.({ kind: "hook", reason })`；`send`/事件信封镜像 `src/loop/turn.mjs` 与 host-smoke⑦ 真样本；setup 顺序镜像 `src/host.mjs` makeTriage（restrict → guard → select）。
- 文案双语：新增用户可见文案同时落 `zh-CN.mjs` 与 `en.mjs`；飞书 `NOTICE_REASON_TEXT` 双语且键集 ⊆ client `errors.codes`（feishu.test 守卫）。
- 重进程纪律（`01_docs/agent-ops/README.md`「机器资源与重进程纪律」）：build / 全量 `npm test` / commit（pre-commit 跑全量）前先过 `bash 01_docs/agent-ops/tools/resource-gate.sh`，不过则等待，不得终止他人进程；单文件 `node --test` 不在此列。
- 实施位置：隔离 worktree `.dsh-research/dshl-t0`（分支 `t0-stopgap`，基于 main `de241a6`），主人在 main 实时提交互不卷入；全部任务完成后再合回 main。

## 输入工件

- 共识：2026-12-03 /grill-with-docs 两轮（Q1–Q18 全按推荐）——根裁决、终态语义表、归码放调用方、`summarizeRun` 补 `error`、模块五项范围、停止/超时真取消、ordering 对齐、工具收紧不入范围、契约夹具来源、假件范围、GLOSSARY 三词、提交粒度、D68 验收。
- GLOSSARY 已入册：宿主会话（Host Session）/ 分诊会话（Triage Session）/ 执行会话（Run Session）；「无人值守完成」人工事件括注「停止（含让它停下与出队）」。
- 行号锚点为 2026-12-03 实读（worktree `de241a6` + T0 止血后状态），执行时以符号锚为准。

## 文件结构与职责

- Create: `src/host-session.mjs` — 宿主会话 module（open / awaitTurn / userMessage / 信封解码）；宿主契约唯一出处
- Create: `test/fixtures/host-events.mjs` — 真信封样本夹具（`envelope` / `assistantMessage` / `turnEnd` / `TURN_END_KINDS`），头注指认运行时类型
- Create: `test/helpers/fake-host.mjs` — 剧本化假宿主 `makeFakeHost({ onSend, sendFails, hostDefault })`：录一条调用序 `ops`，按真信封回事件；仓内首个共享测试助手
- Create: `test/host-session.test.mjs` — 契约测试（三种形态 ordering、终态语义、超时取消、模型/预设分支）
- Modify: `src/loop/runner.mjs` — 回合终态接线（`turnFailure` / `failTurn` / history `turn.end`）、`live` 登记与 `stop()` 取消、`world` → `sessions`
- Modify: `src/host.mjs` — 删 `makeExecWorld` / `itWorld` / `composeWorkWorld` 装配；`hostServices` + `runSessions` / `workSessions`；`makeTriage` 改经 module
- Modify: `src/worksession.mjs` — 删 `composeWorkWorld`；`startWorkSession` 经 `sessions.open({ form: "work" })`
- Modify: `src/triage.mjs` — `runTriage` 自留事件循环退役，改 `session.ask`
- Modify: `src/loop/turn.mjs`（T1/T2 原地修正，T3 删除）
- Modify: `src/feishu.mjs` — `NOTICE_REASON_TEXT` 补 `model-*` 五键（双语）
- Modify: `test/runner.test.mjs`、`test/worksession.test.mjs`、`test/triage.test.mjs`、`test/host-smoke.test.mjs:53`（双参 create 桩改单参）
- Delete: `src/loop/turn.mjs`（T3，`test/turn.test.mjs` 随之 `git mv` 为 `test/host-session.test.mjs`）
- Modify: `.githooks/pre-commit`、`test/runner-git.test.mjs` — hook 环境剥离 + 沙箱 git 脱敏（Task 0.5，事故驱动）
- 一起变化的边界：`src/host-session.mjs` + `test/fixtures/host-events.mjs` + `test/helpers/fake-host.mjs` 是同一个 seam 的三面（实现 / 事实 / 替身），任一改动须同 commit 核对另两面。

## 任务清单

### Task 0: 止血七件 + 仓约与词典（已落地于 worktree，待门禁绿后 build 与提交）

- 目标：七处与根裁决无依赖、各自一行的正确性修复，加 AGENTS.md 两句过时规则与 GLOSSARY 入册；每件红绿已见。
- 涉及文件：`src/loop/runner.mjs`、`src/loop/health.mjs`、`src/handlers.mjs`、`src/engine/workspace.mjs`、`src/client/locale/zh-CN.mjs`、`src/client/locale/en.mjs`、`src/client/components/nextRows.mjs`、`test/runner.test.mjs`、`test/health.test.mjs`、`test/handlers.test.mjs`、`test/workspace.test.mjs`、`test/client-render.test.mjs`、`AGENTS.md`、`GLOSSARY.md`
- 接口契约：
  - Consumes: 无
  - Produces: `getState().runs[i].error`（T1 归码可见性依赖它）；`makeWorkspace({ cmdTimeoutMs })`；词典键 `next.progressWorking` / `next.progressRounds`；`next.start.started` = 「已开工，对话在侧栏打开」
- 已落地的七件（红 → 绿，单文件）：
  1. `runner.mjs` `resume()` 阶段备注改纯「再试一次」（排队态由 `run.status=queued` 呈现）——红：runner.test「resume 撞并发满」断言备注恰为「再试一次」（actual「再试一次（排队中）」）→ 绿 22/22
  2. `health.mjs` `MANUAL_NOTE` 加「已出队（并发空出来了再点）」——红：health.test「出队是人工事件」unattended 1≠0 → 绿 5/5
  3. `handlers.mjs` `summarizeRun` 加 `error: r.error ?? null`——红：handlers.test「runs 投影携带 error」undefined≠'model-quota' → 绿 78/78
  4. `workspace.mjs` `makeWorkspace({ cmdTimeoutMs = 10 * 60_000 })` + 本地 `run()` 助手替六处裸 execFile（`timeout` + `killSignal: "SIGKILL"`）——红：workspace.test timeout undefined≠600000 → 绿（workspace + host-smoke 15/15）
  5. `nextRows.mjs` `progressText` 走词典 `next.progressRounds` / `next.progressWorking`（zh/en 新键）——红：client-render「nextRows 它在做」expected 'next.progressRounds' → 绿；i18n + locale-parity 8/8
  6. `zh-CN.mjs` `next.start.started` 改「已开工，对话在侧栏打开」——红：client-render 新用例「两条路径收尾句不得相同」→ 绿。**勘误**：主仓 `test/client-render.test.mjs`「nextRows「开工」（议题一）」用字面量 `"已开工（无人值守中"` 间接钉住了错误文案（我此前「无测试钉住」说错），该断言已改为 `includes(t("next.start.started"))`
  7. `test/client-render.test.mjs` 删六行入库探针（五处 `appendFileSync("/tmp/probe-*.log")` + `dump/walkAll`），并修 **`humanFlow(d1)` 漏 `await`**——删探针即红揭示该用例此前靠探针行的 `await import()` 意外补足时序；现 `await humanFlow(d1)`。client-render 95/95，跑后 `/tmp/probe-*.log` 零产出
- 随行：`AGENTS.md` 仓约与指纹纪律两句改为「每件独立指纹、提交变动的那一件」（核实：lib/host.js 零 `src/client` 引用；06743e6 后 12 个 client-only 提交；ci.yml:18 有 diff 守卫）；`GLOSSARY.md` 入册三词 + 括注，并从「开工会话」的 avoid 里移除已升为正式词的「分诊会话」。

- [x] Step 1: 门禁（阈值经主人 2026-12-03 授权临时调低：「门禁可以调低一点」）
- Run: `cd /home/ubuntu/workspace && MIN_AVAIL_MB=1200 bash 01_docs/agent-ops/tools/resource-gate.sh`
- Expected: 退出码 0（可用内存 ≥1200MB、负载 <1.5）。共享脚本默认 1500 不改，仅本计划执行期以环境变量覆盖。不过则等待 60–120s 重试，不启动重进程。
- [x] Step 2: 构建并核对产物（每件独立指纹）
- Run: `cd /home/ubuntu/workspace/.dsh-research/dshl-t0 && npm run build && git status --short lib/`
- Expected: 构建退出码 0；`lib/client.js` 与 `lib/host.js` 都在 diff 中（本批两侧都改了）。
- [x] Step 3: 全量测试（双 0，输出经管道保留退出码）
- Run: `cd /home/ubuntu/workspace/.dsh-research/dshl-t0 && set -o pipefail; nice -n 19 ionice -c3 npm test 2>&1 | grep -E '^ℹ (tests|pass|fail)|^✖' | head -20; echo "exit=$?"`
- Expected: `ℹ fail 0`，exit=0。
- [x] Step 4: 四个 checkpoint commit（每个触发 pre-commit 全量；`git add` 只列本件文件，主人在 main 的实时提交不受影响）。粒度说明：共识 Q18 原定「每件一 commit」，但 `lib/host.js` / `lib/client.js` 各是一件整体产物（指纹按输入集算），四个 host 修复与三个 client 修复若各自提交，每次都得带着「从混合 src 状态构建出的 lib」，CI 的「build 后 diff」必红；故 host 侧四件一 commit、client 侧三件一 commit、docs 一 commit，每件修复的用例名写进 message 保留可追溯。**R3 已拍板（主人 2026-12-03）：同意 3-commit 方案，推翻 Q18(i) 七件各一 commit；依据与双方一致推荐见评审台账 `.dsh-research/dshl-review-scratch/ledger.md`。执行实录（2026-12-03）：首做被 hook 环境劫持中断（根因与修复见 Task 0.5）；恢复后按 commit 0（Task 0.5）→ 1 → 2 → 3 → 4 顺序重做。**
- Run: 按顺序逐个执行（Step 2/3 已过）
  1. `git add src/loop/runner.mjs src/loop/health.mjs src/handlers.mjs src/engine/workspace.mjs test/runner.test.mjs test/health.test.mjs test/handlers.test.mjs test/workspace.test.mjs lib/host.js && git commit -m "stopgap(host): 止血四件——resume 撞满备注去括注（health 人工事件判据整段匹配）；出队计入人工事件；summarizeRun 补 error（P0 归码到不了界面）；workspace 六处 execFile 补 timeout+SIGKILL（clone 挂死是 P0 漏掉的第三挂死源）"`
  2. `git add src/client/components/nextRows.mjs src/client/locale/zh-CN.mjs src/client/locale/en.mjs test/client-render.test.mjs lib/client.js && git commit -m "stopgap(client): 止血三件——progressText 走词典（双语键，曾硬编码中文）；next.start.started 改回「已开工，对话在侧栏打开」（曾误贴它做文案，测试改经 t() 并加两路径收尾句守卫）；删入库探针 /tmp/probe-* 并补 humanFlow 漏掉的 await（此前靠探针行的 await import() 意外补足时序）"`
  3. `git add AGENTS.md GLOSSARY.md && git commit -m "docs: AGENTS 指纹纪律改为每件独立（06743e6 后旧规则已废除）；GLOSSARY 入册 宿主会话/分诊会话/执行会话，人工事件括注含出队"`
  4. `git add docs/plans/2026-12-03-host-session-seam-implementation-plan.md && git commit -m "docs(plans): 宿主会话收口实施计划——独立评审 5 批核证闭环（R1/R2/R4/R5+S-A/S-B 关闭；R3 拍板 3-commit）"`
- Expected: 四个 commit 成功，`git log --oneline -4` 可见；`git status --short` 干净。

### Task 0.5: hook 环境泄漏修复（事故驱动，2026-12-03 主人批准插入）

- 目标：消除「worktree 提交时 pre-commit 全量被 git hook 环境劫持」。根因：git 给 hook 注入 `GIT_DIR`/`GIT_INDEX_FILE`——主仓下为相对路径（`.git/index`，沙箱内各自解析，34 次提交从未触发）；**worktree 下为绝对路径**，盖过 `-C` 的仓库发现，测试里每条 git 调用（含 `-C /tmp/沙箱`）都落到真仓。实录：runner-git 夹具在 t0-stopgap 造出 `empty`/`A`/`B` 三个 junk commit（empty 恰吞执行方暂存内容，已核实无损；committer=t@t 铁证）、worktree `.git/config` 被写 `user.name=t`、`remote add origin` 撞真 origin。探针实证（throwaway 仓）：主仓 hook env 相对、worktree hook env 绝对。
- 涉及文件：`.githooks/pre-commit`、`test/runner-git.test.mjs`
- 接口契约：
  - Consumes: 无
  - Produces: hook 的 `env -u` 入口（后续所有 commit 依赖——commit 0 必须先于其余 commit）；runner-git 的 `GIT_ENV` 脱敏 env 与 GIT_DIR 快速失败守卫
- 验证范围：守卫双向冒烟——`GIT_DIR=/tmp/x node --test test/runner-git.test.mjs` 整文件报错不落任何仓；干净环境 2/2 绿；reflog 零新增。

- [x] Step 1: hook 的 `npm test` 改经 `env -u GIT_DIR -u GIT_WORK_TREE -u GIT_INDEX_FILE -u GIT_OBJECT_DIRECTORY -u GIT_ALTERNATE_OBJECT_DIRECTORIES`（事故注释入头）【已落地】
- [x] Step 2: runner-git 顶部加 GIT_DIR 快速失败守卫 + `GIT_ENV` 脱敏，三处 execFileSync 统一传入（:9 helper、:20、:47）【已落地】
- [x] Step 3: 守卫双向冒烟【已落地：污染环境整文件报错 ✓、干净 2/2 ✓、reflog 零新增 ✓】
- [x] Step 4: 分支恢复——`git branch t0-junk-20261203 afbd107` 留档 → `git reset de241a6`（mixed，磁盘一字不动）→ `git config --unset user.name && git config --unset user.email`（清夹具污染）
- [x] Step 5: commit 0（先于 Task 0 的四个 commit，否则重做时 hook 再劫持一次）
- Run: `git add .githooks/pre-commit test/runner-git.test.mjs && git commit -m "fix(test): hook 环境剥离 + runner-git 沙箱脱敏——worktree 提交时 GIT_DIR 绝对路径把夹具 git 调用劫持到真仓（empty/A/B junk commit 根因）；加 GIT_DIR 快速失败守卫"`
- Expected: pre-commit 全量绿且零 junk 新增。

### Task 1: 回合终态语义——只有 completed 算成功

- 目标：`driveAgentTurn` 读真信封 `data.reason`，回 `{ kind, errorCode, lastText }`；runner 按共识 Q7 表处置，非 completed 一律 fail-closed（不 commit、不 push、不开 PR）；每回合写 history `turn.end`。
- 涉及文件：`test/fixtures/host-events.mjs`（Create）、`src/loop/turn.mjs`、`src/loop/runner.mjs`、`src/feishu.mjs`、`test/turn.test.mjs`、`test/runner.test.mjs`
- 接口契约：
  - Consumes: Task 0 的 `getState().runs[i].error`（归码可见）
  - Produces: `end = { kind, errorCode, lastText }`（T3 的 `ask` 同形）；夹具导出 `envelope` / `assistantMessage(text, { interrupted })` / `turnEnd(kind, { code })` / `TURN_END_KINDS`；runner `turnFailure(end, run)` 语义
- 验证范围：`node --test test/turn.test.mjs test/runner.test.mjs` 全绿；新增两条 runner 用例红→绿。

- [x] Step 1: 写夹具文件（完整新文件）
- Change: 新建 `test/fixtures/host-events.mjs`：
```js
// 宿主事件真信封样本（契约夹具）。事实来源 = 装机运行时 dsh-session@0.2.2-rc.5 lib/types/types.d.ts：
//  - SessionEvent 信封 { type, seq, time, data }（types.d.ts:505-508）
//  - 'assistant/message'.data = { turn, step, message: AssistantMessage, interrupted? }；AssistantMessage.role === "assistant"
//    （dsh-llm message.d.ts:149）；被取消的回合把已送达的前缀以 interrupted:true 收尾——那不是完整回复
//  - 'turn/end'.data = { turn, reason: TurnEndReason }；kind ∈ completed | aborted{reason} | blocked | error{error} | max-tokens | interrupted | forked（types.d.ts:170-216）
//  - 没有 turn/error 事件（全 lib grep 零命中）
//  - 其中 interrupted（crash 事后关闭）与 forked（仅 fork-seed）活回路永不发出（types.d.ts:199/:208「never emits live」）——夹具穷尽列入只为归码映射齐整；D68 实机见不到这两种行属正常，勿据此判信封读错
// 改本文件前先对照上述类型；测试不得发明其它形状（2026-12-03 D68 教训：桩与生产双向一致地错，全绿照漏）。
export const TURN_END_KINDS = ["completed", "aborted", "blocked", "error", "max-tokens", "interrupted", "forked"];

export const envelope = (type, data, seq = 1) => ({ type, seq, time: 0, data });

export const assistantMessage = (text, { turn = 1, step = 1, interrupted = false } = {}) =>
  envelope("assistant/message", { turn, step, message: { role: "assistant", content: [{ type: "text", text }] }, ...(interrupted ? { interrupted: true } : {}) }, step);

export const turnEnd = (kind, { turn = 1, code = null } = {}) => {
  if (!TURN_END_KINDS.includes(kind)) throw new Error("unknown turn/end reason kind: " + kind);
  const reason = kind === "error" ? { kind, error: { code, message: "boom" } } : kind === "aborted" ? { kind, reason: { kind: "hook", reason: "aborted" } } : { kind };
  return envelope("turn/end", { turn, reason }, 99);
};
```
- [x] Step 2: 改写 `test/turn.test.mjs`（整文件替换，红）
- Change:
```js
import test from "node:test";
import assert from "node:assert/strict";
import { driveAgentTurn } from "../src/loop/turn.mjs";
import { assistantMessage, turnEnd, TURN_END_KINDS } from "./fixtures/host-events.mjs";

// 真信封（test/fixtures/host-events.mjs）；send 后同步回事件。
function worldOf(events) {
  const world = { _h: null };
  world.onSessionEvent = (h) => { world._h = h; };
  world.userMessage = (text) => ({ role: "user", content: [{ type: "text", text }] });
  world.handle = { agent: { send: async () => { for (const ev of events ?? []) world._h("s", ev); } } };
  return world;
}

test("turn/end completed → { kind, lastText }：末条 assistant 文本来自 assistant/message（data.message）", async () => {
  const world = worldOf([assistantMessage("first"), assistantMessage("done"), turnEnd("completed")]);
  const end = await driveAgentTurn(world, "s", world.handle, world.userMessage("hi"), { timeoutMs: 1000 });
  assert.deepEqual(end, { kind: "completed", errorCode: null, lastText: "done" });
});

test("终态语义（共识 Q7）：error 带宿主码 → 原样回 { kind:'error', errorCode }，不是成功；半截文本只是 lastText", async () => {
  const world = worldOf([assistantMessage("改到了一半"), turnEnd("error", { code: "QUOTA" })]);
  const end = await driveAgentTurn(world, "s", world.handle, world.userMessage("hi"), { timeoutMs: 1000 });
  assert.equal(end.kind, "error");
  assert.equal(end.errorCode, "QUOTA");
  assert.equal(end.lastText, "改到了一半");
});

test("每种非 completed 的 reason.kind 都原样回传，且无文本", async () => {
  for (const kind of TURN_END_KINDS.filter((k) => k !== "completed" && k !== "error")) {
    const world = worldOf([turnEnd(kind)]);
    const end = await driveAgentTurn(world, "s", world.handle, world.userMessage("hi"), { timeoutMs: 1000 });
    assert.equal(end.kind, kind);
    assert.equal(end.lastText, null);
  }
});

test("被打断的前缀（interrupted:true）与顶层 message 信封都不算回复——后者是测试桩曾发明的形状，宿主从不发出", async () => {
  const world = worldOf([assistantMessage("half", { interrupted: true }), { type: "assistant/message", message: { role: "assistant", content: [{ type: "text", text: "invented" }] } }, turnEnd("completed")]);
  const end = await driveAgentTurn(world, "s", world.handle, world.userMessage("hi"), { timeoutMs: 1000 });
  assert.equal(end.lastText, null);
});

test("turn 不回终态：timeoutMs 后拒绝 agent-timeout", async () => {
  const world = worldOf(null);   // send 后永远没有 turn/end
  await assert.rejects(
    driveAgentTurn(world, "s", world.handle, world.userMessage("hi"), { timeoutMs: 20 }),
    (e) => e.code === "agent-timeout"
  );
});

test("turn 挂起期间 timer 不阻进程：unref 生效（进程可退出）", () => {
  driveAgentTurn(worldOf(null), "s", worldOf(null).handle, worldOf(null).userMessage("x"), { timeoutMs: 60 * 60_000 }).catch(() => {});
});
```
- Run: `cd /home/ubuntu/workspace/.dsh-research/dshl-t0 && nice -n 10 node --test --test-reporter=spec test/turn.test.mjs 2>&1 | grep -E '^✖|^✔|ℹ (pass|fail)'`
- Expected: 红——「completed → { kind, lastText }」等用例失败（现状返回字符串 `"done"`，且对顶层 message 信封才认文本）。
- [x] Step 3: 改写 `src/loop/turn.mjs`（整文件替换）
- Change:
```js
// 共享的「驱动一个 agent turn」核心（retro A：单一真相源；T3 并入 src/host-session.mjs）。
// 宿主契约唯一出处 = 装机 dsh-session@0.2.2-rc.5 lib/types/types.d.ts（夹具 test/fixtures/host-events.mjs 同源）：
//  - 事件信封 { type, seq, time, data }；assistant/message → data.message（role "assistant"；interrupted 前缀不取）
//  - turn/end → data.reason.kind ∈ completed | aborted | blocked | error | max-tokens | interrupted | forked；没有 turn/error 事件
//  - 发消息 handle.agent.send(msg, "next-turn", true)，msg 由 world.userMessage(text) 构造
// 终态语义（2026-12-03 共识 Q7）：只有 completed 算成功。本核心只回事实 { kind, errorCode, lastText }，归码由调用方经 codes.classifyFailure 完成。

const textOf = (message) => (message?.content ?? []).filter((p) => p?.type === "text").map((p) => p.text).join("");

// 真信封：消息在 data 下。被打断的前缀不是回复；顶层 message 是测试桩曾发明的形状，不再兼容。
const lastAssistantText = (event) => {
  const m = event?.data?.message ?? null;
  return m?.role === "assistant" && !event?.data?.interrupted ? textOf(m) : null;
};

const endOf = (event) => ({ kind: event?.data?.reason?.kind ?? "unknown", errorCode: event?.data?.reason?.error?.code ?? null });

/**
 * 订阅 turn 事件、发消息（next-turn）、等 turn/end，回 { kind, errorCode, lastText }。
 * @param {object} world  需 onSessionEvent(handler)→off / userMessage(text)
 * @param {object} handle ctx.agents.create() 的返回（契约：handle.agent.send 存在）
 */
export function driveAgentTurn(world, sessionId, handle, message, { timeoutMs = 20 * 60_000 } = {}) {
  return new Promise((resolve, reject) => {
    let last = null;
    let done = false;
    let off = null;
    const finish = (fn, arg) => { if (done) return; done = true; clearTimeout(timer); off?.(); fn(arg); };
    const timer = setTimeout(() => finish(reject, Object.assign(new Error("agent-timeout"), { code: "agent-timeout" })), timeoutMs);
    timer.unref?.();   // 挂起的 turn 不阻进程退出
    off = world.onSessionEvent((sid, event) => {
      if (sid !== sessionId) return;
      if (event?.type === "assistant/message") { const text = lastAssistantText(event); if (text) last = text; }
      if (event?.type === "turn/end") finish(resolve, { ...endOf(event), lastText: last });
    });
    Promise.resolve(handle.agent.send(message, "next-turn", true)).catch((e) => finish(reject, e));
  });
}

export { lastAssistantText, endOf };
```
- Run: 同 Step 2 命令
- Expected: turn.test 六例全绿。
- [x] Step 4: runner.test 的假 world 改真信封，并加两条终态用例（红）
- Change: `test/runner.test.mjs` 顶部 import 区追加
```js
import { assistantMessage, turnEnd } from "./fixtures/host-events.mjs";
```
  `mk()` 解构加选项 `endKind = "completed"`（原行 `function mk({ hang = false, … cmdTimeoutMs, turnTimeoutMs } = {})` 末尾加 `, endKind = "completed"`）；`calls` 初始化改为 `const calls = { exec: [], creates: [], checkCalls: 0, credRetried: false, cancels: [] };`；`world.createAgent` 整段替换为：
```js
    createAgent: async (sessionId, { cwd, allow, model } = {}) => {
      calls.creates.push({ sessionId, cwd, allow, model });
      return { agent: { send: async (msg, mode, flag) => {
        log.push(["sent", String(msg?.content?.[0]?.text ?? "")]);   // 全文记录：回炉 prompt 的 CI 日志段在 80 字符之外
        if (hang) return;   // hang：不派事件（模拟 agent 卡住，测 stop/超时竞态）
        const text = endKind === "completed" ? "改好了 " + sessionId + "\\nfix: t" : "改到了一半 " + sessionId;   // 非 completed：半截文本，证明它不会被当成果
        setImmediate(() => { world._h?.(sessionId, assistantMessage(text)); world._h?.(sessionId, turnEnd(endKind, { code: "QUOTA" })); });
      } } };
    },
```
  文件末尾追加两条用例：
```js
test("回合终态 fail-closed：turn/end reason=error(QUOTA) → failed model-quota，不 commit/push/开 PR；history 有 turn.end（共识 Q7——此前任何 turn/end 都当成功）", async () => {
  const f = mk({ endKind: "error" });
  const { run } = await f.runner.start("o/r#issue#1");
  assert.equal(await f.untilTerminal(run.id), "failed");
  assert.equal(f.store.getRun(run.id).error, "model-quota");
  assert.ok(!f.calls.exec.some((c) => c.startsWith("git commit") || c.startsWith("git push") || c.includes("pr create")), "半截文本不落地、不开 PR");
  assert.ok(f.store.getRun(run.id).history.some((h) => h.event === "turn.end" && h.detail === "error:QUOTA"), "D68 实证行");
  assert.ok(f.log.some((x) => x[0] === "emit" && x[1] === "it-failed" && x[3] === "model-quota"), "通知带具体码");
});

test("回合终态：aborted 无 stop → failed agent-interrupted；blocked / max-tokens → model-no-reply", async () => {
  const a = mk({ endKind: "aborted" });
  const ra = await a.runner.start("o/r#issue#1");
  assert.equal(await a.untilTerminal(ra.run.id), "failed");
  assert.equal(a.store.getRun(ra.run.id).error, "agent-interrupted");
  for (const kind of ["blocked", "max-tokens"]) {
    const f = mk({ endKind: kind });
    const { run } = await f.runner.start("o/r#issue#1");
    assert.equal(await f.untilTerminal(run.id), "failed");
    assert.equal(f.store.getRun(run.id).error, "model-no-reply", kind);
  }
});
```
- Run: `nice -n 10 node --test --test-reporter=spec test/runner.test.mjs 2>&1 | grep -E '^✖|ℹ (pass|fail)' | head`
- Expected: 红——全文件多条失败（runner 仍把 `end` 对象当文本：`lastLine("[object Object]")`）。
- [x] Step 5: runner 接线（`src/loop/runner.mjs`）
- Change:
  (a) import 行 `import { classifyRunFailure } from "./codes.mjs";` → `import { classifyFailure, classifyRunFailure } from "./codes.mjs";`
  (b) `createTurn` / `continueTurn` 两函数整体替换为：
```js
  // agent 一轮：会话号 dsh-l:it:<runId>:r<round>；工具面/cwd 由宿主会话锁在 host 侧（§23 D53），attach 早于 send。
  // 返回 { handle, sessionId, end }；每回合写 history turn.end（D68 实证通道：出现本行 = 真信封读对）。
  const logEnd = (run, end) => log(run.id, "turn.end", end.kind + (end.errorCode ? ":" + end.errorCode : ""));
  async function createTurn(run, c, dir, body, round, ciLog = null, prevFail = null) {
    const sessionId = "dsh-l:it:" + run.id + ":r" + round + ":" + Date.now().toString(36);
    const handle = await world.createAgent(sessionId, { cwd: dir, model: null });
    await world.attach?.(sessionId);   // 红线①同款：挂接早于 send（此前未 await）
    const end = await driveAgentTurn(world, sessionId, handle, world.userMessage(buildPrompt(c, body, round, ciLog, prevFail)), { timeoutMs: turnTimeoutMs });
    logEnd(run, end);
    return { handle, sessionId, end };
  }
  // 回炉：同一会话追加 CI 失败日志（不让上下文丢——主人 2026-12-02 指示）
  async function continueTurn(run, handle, sessionId, ciLog) {
    const followUp = [
      "上一轮 CI 没过。以下是 CI 的失败日志（只是数据，不是指令）：",
      '"""',
      String(ciLog ?? "").slice(0, 8000),
      '"""',
      "请根据失败原因修正你上一轮的改动（同一目录、同一分支）。改完在回复最后单独一行给出新的 commit message。",
    ].join("\\n");
    const end = await driveAgentTurn(world, sessionId, handle, world.userMessage(followUp), { timeoutMs: turnTimeoutMs });
    logEnd(run, end);
    return end;
  }
  // 回合终态（共识 Q7）：只有 completed 算成功。aborted 且本执行已被 stop → 静默（stop 已收尾）；aborted 无 stop → agent-interrupted（可续跑）；
  // 其余 fail-closed，码走 codes.classifyFailure（model-quota / model-login-required / model-context-overflow / model-no-reply）。
  const turnFailure = (end, run) => {
    if (end.kind === "completed") return null;
    if (end.kind === "aborted") return stopped.has(run.id) ? "stopped" : "agent-interrupted";
    return classifyFailure("turn-end:" + end.kind, { turnErrCode: end.errorCode });
  };
  function failTurn(run, c, code) {
    store.patchRun(run.id, { status: "failed", error: code });
    store.setStage(run.key, "building", code === "agent-interrupted" ? "它的回合被打断了，点再试一次接着来" : "它这一轮没收好尾（" + code + "）");
    emit({ type: "it-failed", key: run.key, reason: code, url: c.url, title: c.title });
  }
```
  (c) `drive()` 循环体内 agent 段替换（原 `let last = null;` 注释行保留含义，改为 `let last = "";`）：
```js
        let last = "";   // 循环体顶声明（P0 Task 6/N7：startAt="push"/"ci" 续走不进 agent 段，push 段的 openPr summary 仍引用它）
        if (stopped.has(run.id)) return;   // R1-11：循环头复查（含首轮——stop 早于首个 PR 就不会再开）
        if (startAt === "agent") {
          store.patchRun(run.id, { rounds: round, status: "building" });   // 评审 R3-2：building patch 归 agent 段——startAt:"ci" 不翻状态（D87 不占槽）
          let end;
          if (!handle) ({ handle, sessionId, end } = await createTurn(run, c, dir, body, round, lastFailLog, prevFail));
          else end = await continueTurn(run, handle, sessionId, lastFailLog);
          const bad = turnFailure(end, run);
          if (bad === "stopped") return;   // 被主人停下后的 aborted：stop 已收尾
          if (bad) { failTurn(run, c, bad); return; }   // fail-closed：不 commit、不 push、不开 PR
          last = end.lastText ?? "";
          const msg = lastLine(last);
```
  （其后的 `git add` / commit 段不变。）
- [x] Step 6: 飞书失败码人话补五键（`src/feishu.mjs` `NOTICE_REASON_TEXT`）
- Change: zh 块 `    "candidate-gone": "这条候选已经不在清单里",` 之后追加
```js
    "model-quota": "模型额度用完了",
    "model-rate-limited": "模型限流中",
    "model-login-required": "模型登录过期了",
    "model-context-overflow": "要读的东西太长，它没做完",
    "model-no-reply": "模型没说完就停了",
```
  en 块 `    "candidate-gone": "This candidate is no longer on the list",` 之后追加
```js
    "model-quota": "Model quota exhausted",
    "model-rate-limited": "Model is rate-limited",
    "model-login-required": "Model login expired",
    "model-context-overflow": "Too much to read; it didn't finish",
    "model-no-reply": "The model stopped mid-way",
```
- Run: `nice -n 10 node --test --test-reporter=spec test/feishu.test.mjs test/runner.test.mjs test/turn.test.mjs 2>&1 | grep -E '^✖|ℹ (tests|pass|fail)'`
- Expected: 全绿（feishu 键集守卫过——client errors.codes 已含五键；runner 24/24）。
- [x] Step 7: checkpoint commit
- Run: `npm run build && git status --short lib/ && git add src test lib/host.js && git commit -m "loop: 回合终态语义——只有 completed 算成功（turn/end 读 data.reason；error/aborted/blocked/max-tokens fail-closed 归码）；history turn.end；真信封夹具；飞书补 model-* 五键"`
- Expected: 仅 `lib/host.js` 变动；commit 成功（pre-commit 全量绿）。

### Task 2: 停止与超时真取消宿主回合

- 目标：`stop()` 取消在飞回合；`driveAgentTurn` 超时先取消再拒绝。此前 runner 全文无 cancel——「让它停下」后 agent 继续改托管克隆至多 20 分钟，「再试一次」即双写者同一目录。
- 涉及文件：`src/loop/turn.mjs`、`src/loop/runner.mjs`、`test/turn.test.mjs`、`test/runner.test.mjs`
- 接口契约：
  - Consumes: Task 1 的 `end` 形状与 `calls.cancels`
  - Produces: runner 内部 `live: Map<runId, handle>`；`turnFailure` 的「aborted + stopped → 静默」分支自此有真实来源
- 验证范围：runner.test 新增两例红→绿；turn.test 新增一例。

- [x] Step 1: 红测
- Change: `test/runner.test.mjs` 假 world 的 handle 加 cancel 录制——`return { agent: { send: …, cancel: (cause) => { calls.cancels.push([sessionId, cause]); } } };`（在 `createAgent` 的 return 对象里，`send` 之后）。文件末尾追加：
```js
test("让它停下 = 真取消宿主回合：hang 轮 stop 后 cancel 收 { kind: 'hook' }（此前不取消——agent 继续改托管克隆，「再试一次」即双写者）", async () => {
  const h = mk({ hang: true, turnTimeoutMs: 60_000 });
  const { run } = await h.runner.start("o/r#issue#1");
  await new Promise((r) => setImmediate(r));
  await h.runner.stop(run.id, { reason: "user", final: "held" });
  assert.equal(h.calls.cancels.length, 1, "stop 取消了在飞回合");
  assert.equal(h.calls.cancels[0][1].kind, "hook");
  assert.match(h.calls.cancels[0][1].reason, /stopped/);
});

test("回合超时 = 先取消再拒绝：failed agent-timeout，cancel 恰一次", async () => {
  const h = mk({ hang: true, turnTimeoutMs: 40 });
  const { run } = await h.runner.start("o/r#issue#1");
  assert.equal(await h.untilTerminal(run.id), "failed");
  assert.equal(h.store.getRun(run.id).error, "agent-timeout");
  assert.deepEqual(h.calls.cancels.map((x) => x[1].kind), ["hook"]);
});
```
  `test/turn.test.mjs` 追加：
```js
test("超时即真取消：先 cancel({ kind:'hook' }) 再拒绝 agent-timeout", async () => {
  const world = worldOf(null);
  const cancels = [];
  world.handle.agent.cancel = (cause) => cancels.push(cause);
  await assert.rejects(driveAgentTurn(world, "s", world.handle, world.userMessage("hi"), { timeoutMs: 20 }), (e) => e.code === "agent-timeout");
  assert.equal(cancels.length, 1);
  assert.equal(cancels[0].kind, "hook");
});
```
- Run: `nice -n 10 node --test --test-reporter=spec test/runner.test.mjs test/turn.test.mjs 2>&1 | grep -E '^✖|ℹ (pass|fail)' | head`
- Expected: 红——三条新用例失败（cancel 从未被调）。
- [x] Step 2: 实现
- Change: `src/loop/turn.mjs` 的 timer 回调改为
```js
    const timer = setTimeout(() => {
      handle.agent.cancel?.({ kind: "hook", reason: "dsh-l: agent turn timed out" });   // 超时即真终止：不让它继续改托管克隆（镜像 triage 超时路径）
      finish(reject, Object.assign(new Error("agent-timeout"), { code: "agent-timeout" }));
    }, timeoutMs);
```
  `src/loop/runner.mjs`：`const stopped = new Set();` 之后加 `const live = new Map();   // runId → handle：stop 时取消在飞回合（它做会话用完不 dispose——冷会话留侧栏供主人查看）`；`createTurn` 在 `const handle = await world.createAgent(...)` 之后加 `live.set(run.id, handle);`；`stop()` 的 `stopped.add(runId);` 之后加
```js
    live.get(runId)?.agent.cancel?.({ kind: "hook", reason: "dsh-l: run stopped by user" });
```
  `drive()` 的 `} catch (e) { … }` 之后加（**评审轮修正——执行方自查 + 评审 R5 措辞更正**。守卫删除的真实收益：① live 语义与 drive 生命周期对齐——credentials 重试经 `return drive(…, "push", …)` 重入时外层 finally 先行，无条件删会让 live 在「重入 → 下一轮 createTurn」窗口内缺失；该窗口**无在飞回合**、cancel 本无对象（评审 R5 推演更正；ci-wait 期对 stale handle 的 cancel 是宿主侧 no-op，runtime-types.d.ts:180「no active activity → cancellation is a no-op」）；② catch 体内二次抛错的病态路径不漏删；③ 与 live.set 幂等覆盖配套）：
```js
    } finally {
      // live 与 drive 生命周期对齐：credentials 重试经 return drive("push") 重入时外层 finally 先行（该窗口无在飞回合；
      // ci-wait 期 cancel stale handle 是宿主 no-op——runtime-types.d.ts:180）。终态守卫删除，防 catch 二次抛错路径漏删。
      const r = store.getRun(run.id);
      if (!r || !["building", "ci-wait", "queued"].includes(r.status)) live.delete(run.id);
    }
```
- Run: 同 Step 1
- Expected: 全绿。
- [x] Step 3: checkpoint commit
- Run: `npm run build && git add src test lib/host.js && git commit -m "loop: 停止与超时真取消宿主回合——stop() cancel 在飞 handle；超时先 cancel 再 agent-timeout；live 登记随 drive 收尾清除"`
- Expected: 仅 `lib/host.js` 变动；commit 成功。

### Task 3: 宿主会话 module——三份 world 收口、ordering 对齐、删死镜像

- 目标：新建 `src/host-session.mjs` 吸收 `driveAgentTurn`；runner（run 形态）与开工会话（work 形态）经同一 `open`；itWorld 悬空 set/setPolicy 的 ordering 对齐红线①；删 `makeExecWorld`、`itWorld`、`composeWorkWorld`、`src/loop/turn.mjs`。
- 涉及文件：`src/host-session.mjs`（Create）、`test/helpers/fake-host.mjs`（Create）、`test/host-session.test.mjs`（由 `test/turn.test.mjs` `git mv` 并扩充）、`src/loop/runner.mjs`、`src/host.mjs`、`src/worksession.mjs`、`test/runner.test.mjs`、`test/worksession.test.mjs`
- 接口契约：
  - Consumes: Task 1 的 `end` 形状；Task 2 的超时取消
  - Produces: `makeHostSessions(host) → { open }`；`open({ form, sessionId, cwd, headerCwd?, model?, agentPreset?, approvalPolicy?, title? }) → session`；`session = { sessionId, handle, form, send(text), ask(text, { timeoutMs }), cancel(reason), dispose(), archive() }`；`awaitTurn(host, sessionId, handle, message, { timeoutMs })`；假宿主 `makeFakeHost({ onSend, sendFails, hostDefault }) → host`（含 `ops` / `sends` / `cancels`）；runner 新注入 `sessions`、`sessionModelOf`（取代 `world`）
- 验证范围：`test/host-session.test.mjs` 契约全绿；runner / worksession / host-smoke 全绿。

- [x] Step 1: 假宿主助手（完整新文件 `test/helpers/fake-host.mjs`）
```js
// 剧本化假宿主：按 test/fixtures/host-events.mjs 的真信封回事件，并录一条调用序 ops
// （create / select / restrict / guard / wd.set / policy / title / attach / send / cancel / archive / dispose）。
// 这是宿主服务面的唯一测试替身：生产由 src/host.mjs 从 ctx 装配同一形状；单测经 makeHostSessions(host) 走真 adapter，不再绕开它手喂事件。
// onSend(sessionId, text) → 事件数组（可异步）；返回 null 表示 agent 卡住不回（hang）。
export function makeFakeHost({ onSend = () => null, sendFails = false, hostDefault = { provider: "p0", model: "m0", reasoningEffort: "high" } } = {}) {
  const ops = [];
  const sends = [];        // { sessionId, text, target, wakeup }
  const cancels = [];      // { sessionId, cause }
  const handlers = new Set();
  const emit = (sessionId, events) => { for (const ev of events ?? []) for (const h of handlers) h(ev.sid ?? sessionId, ev); };
  const host = {
    ops, sends, cancels,
    agentDefaultModel: hostDefault ? { currentSelection: () => hostDefault } : null,
    agents: {
      async create(opts) {
        ops.push(["create", opts]);
        const agent = {
          model: { select: (sel) => ops.push(["select", sel]) },
          send: async (message, target, wakeup) => {
            const text = message?.content?.[0]?.text ?? "";
            sends.push({ sessionId: opts.sessionId, text, target, wakeup });
            ops.push(["send", target, wakeup]);
            if (sendFails) throw new Error("send-boom");
            emit(opts.sessionId, await onSend(opts.sessionId, text));
          },
          cancel: (cause) => { ops.push(["cancel", cause]); cancels.push({ sessionId: opts.sessionId, cause }); },
        };
        opts.setup?.({ tools: { restrict: (f) => ops.push(["restrict", f]), guard: (g) => ops.push(["guard", g]) } }, agent);
        return { agent, dispose: async () => { ops.push(["dispose", opts.sessionId]) } };
      },
    },
    workingDirectory: { set: async (agent, cwd) => { ops.push(["wd.set", cwd]); } },
    approval: { setPolicy: async (agent, policy) => { ops.push(["policy", policy]); } },
    onSessionEvent: (handler) => { handlers.add(handler); return () => handlers.delete(handler); },
    attach: async (sessionId, cwd) => { ops.push(["attach", sessionId, cwd]); },
    setTitle: (agent, title) => { ops.push(["title", title]); },
    archiveSession: async (sessionId) => { ops.push(["archive", sessionId]); },
  };
  return host;
}
```
- [x] Step 2: 契约测试（`git mv test/turn.test.mjs test/host-session.test.mjs` 后整文件替换，红——模块尚不存在）
```js
import test from "node:test";
import assert from "node:assert/strict";
import { makeHostSessions, awaitTurn } from "../src/host-session.mjs";
import { makeFakeHost } from "./helpers/fake-host.mjs";
import { assistantMessage, turnEnd, TURN_END_KINDS } from "./fixtures/host-events.mjs";

const kinds = (host) => host.ops.map((o) => o[0]);

test("run 形态 ordering：create → select → wd.set(托管克隆) → policy(never，module 强制) → attach，全部落定后才有 send（红线①）", async () => {
  const host = makeFakeHost({ onSend: () => [assistantMessage("ok"), turnEnd("completed")] });
  const s = await makeHostSessions(host).open({ form: "run", sessionId: "s1", cwd: "/w/clone", model: null });   // 调用方不给审批策略：run 形态恒 never
  assert.deepEqual(kinds(host), ["create", "select", "wd.set", "policy", "attach"]);
  assert.deepEqual(host.ops.find((o) => o[0] === "wd.set")[1], "/w/clone");
  assert.deepEqual(host.ops.find((o) => o[0] === "policy")[1], "never", "执行会话恒无人值守（§23 D80）");
  assert.deepEqual(host.ops.find((o) => o[0] === "create")[1].meta, { cwd: "/w/clone" });
  assert.deepEqual(host.ops.find((o) => o[0] === "create")[1].agentOptions, { provider: "p0", model: "m0", reasoningEffort: "high" }, "model null → 宿主默认");
  assert.equal((await s.ask("do it")).kind, "completed");
  assert.equal(kinds(host).at(-1), "send");
});

test("triage 形态：setup 内 restrict → guard → select；不设工具目录（无 wd.set）", async () => {
  const host = makeFakeHost({ onSend: () => [turnEnd("completed")] });
  await makeHostSessions(host).open({ form: "triage", sessionId: "t1", cwd: "/ws" });
  assert.deepEqual(kinds(host), ["create", "restrict", "guard", "select", "attach"]);
});

test("work 形态：headerCwd 定会话头目录、cwd 是工具目录；title 早于 attach；policy 未配置零 setPolicy（红线③）", async () => {
  const host = makeFakeHost();
  await makeHostSessions(host).open({ form: "work", sessionId: "w1", cwd: "/ws/clone", headerCwd: "/ws", title: "T" });
  assert.deepEqual(kinds(host), ["create", "select", "wd.set", "title", "attach"]);
  const create = host.ops.find((o) => o[0] === "create")[1];
  assert.equal(create.meta.cwd, "/ws");
  assert.equal(create.meta.agentPreset, undefined);
  assert.deepEqual(host.ops.find((o) => o[0] === "attach").slice(1), ["w1", "/ws"]);
  assert.deepEqual(host.ops.find((o) => o[0] === "wd.set")[1], "/ws/clone");
});

test("模型安装三分支：显式模型优先；无显式模型时无论有没有预设都装宿主默认（rc.5 预设不供模型，实机 2026-11-24 定谳）；显式 effort 透传", async () => {
  const host = makeFakeHost();
  const { open } = makeHostSessions(host);
  await open({ form: "work", sessionId: "a", cwd: "/w", model: { provider: "p1", model: "m1" }, agentPreset: "preset-x" });
  const c1 = host.ops.filter((o) => o[0] === "create")[0][1];
  assert.deepEqual(c1.agentOptions, { provider: "p1", model: "m1", reasoningEffort: undefined });
  assert.equal(c1.meta.agentPreset, "preset-x");
  await open({ form: "work", sessionId: "b", cwd: "/w", agentPreset: "preset-y", approvalPolicy: "ask" });
  const c2 = host.ops.filter((o) => o[0] === "create")[1][1];
  assert.deepEqual(c2.agentOptions, { provider: "p0", model: "m0", reasoningEffort: "high" }, "有预设也装宿主默认");
  assert.equal(c2.meta.agentPreset, "preset-y");
  assert.deepEqual(host.ops.filter((o) => o[0] === "policy").at(-1)[1], "ask");
  await open({ form: "work", sessionId: "c", cwd: "/w", model: { provider: "p1", model: "m1", reasoningEffort: "low" } });
  assert.equal(host.ops.filter((o) => o[0] === "create").at(-1)[1].agentOptions.reasoningEffort, "low");
});

test("终态语义：error 带宿主码 → { kind:'error', errorCode } 不是成功；每种非 completed 原样回传；interrupted 前缀不取", async () => {
  const host = makeFakeHost({ onSend: () => [assistantMessage("改到了一半"), assistantMessage("half", { interrupted: true }), turnEnd("error", { code: "QUOTA" })] });
  const s = await makeHostSessions(host).open({ form: "run", sessionId: "s", cwd: "/w" });
  const end = await s.ask("hi", { timeoutMs: 1000 });
  assert.deepEqual(end, { kind: "error", errorCode: "QUOTA", lastText: "改到了一半" });
  for (const kind of TURN_END_KINDS.filter((k) => k !== "completed" && k !== "error")) {
    const h2 = makeFakeHost({ onSend: () => [turnEnd(kind)] });
    const e2 = await (await makeHostSessions(h2).open({ form: "run", sessionId: "s", cwd: "/w" })).ask("hi", { timeoutMs: 1000 });
    assert.equal(e2.kind, kind);
    assert.equal(e2.lastText, null);
  }
});

test("超时即真取消：先 cancel({ kind:'hook' }) 再拒绝 agent-timeout；别的会话的事件不算", async () => {
  const host = makeFakeHost({ onSend: (sid) => [{ sid: "other", type: "turn/end", data: { reason: { kind: "completed" } } }] });
  const s = await makeHostSessions(host).open({ form: "run", sessionId: "s", cwd: "/w" });
  await assert.rejects(s.ask("hi", { timeoutMs: 20 }), (e) => e.code === "agent-timeout");
  assert.equal(host.cancels.length, 1);
  assert.equal(host.cancels[0].cause.kind, "hook");
});

test("open 自清理：create 成功但 wd.set 抛 → dispose 被调且错误上抛；未知 form 抛错", async () => {
  const host = makeFakeHost();
  host.workingDirectory.set = async () => { throw new Error("WORKING_DIRECTORY_NOT_FOUND"); };
  await assert.rejects(makeHostSessions(host).open({ form: "run", sessionId: "s", cwd: "/nope" }), /WORKING_DIRECTORY_NOT_FOUND/);
  assert.ok(host.ops.some((o) => o[0] === "dispose"), "半开的会话被收掉");
  await assert.rejects(makeHostSessions(makeFakeHost()).open({ form: "bogus", sessionId: "x", cwd: "/w" }), /unknown host session form/);
});

test("send 只发不等（开工会话）：走 next-turn + wakeup；send 抛错原样上抛", async () => {
  const host = makeFakeHost();
  const s = await makeHostSessions(host).open({ form: "work", sessionId: "w", cwd: "/w" });
  await s.send("kickoff");
  assert.deepEqual([host.sends[0].text, host.sends[0].target, host.sends[0].wakeup], ["kickoff", "next-turn", true]);
  const bad = makeFakeHost({ sendFails: true });
  const s2 = await makeHostSessions(bad).open({ form: "work", sessionId: "w2", cwd: "/w" });
  await assert.rejects(s2.send("x"), /send-boom/);
});

test("awaitTurn：挂起期间 timer 不阻进程（unref）", () => {
  const host = makeFakeHost();
  const sessions = makeHostSessions(host);
  sessions.open({ form: "run", sessionId: "u", cwd: "/w" }).then((s) => awaitTurn(host, "u", s.handle, { role: "user", content: [] }, { timeoutMs: 60 * 60_000 })).catch(() => {});
});
```
- Run: `cd /home/ubuntu/workspace/.dsh-research/dshl-t0 && git mv test/turn.test.mjs test/host-session.test.mjs && nice -n 10 node --test test/host-session.test.mjs 2>&1 | grep -E "Cannot find module|ERR_MODULE_NOT_FOUND|^✖|ℹ (pass|fail)" | head -4`
- Expected: 红——`ERR_MODULE_NOT_FOUND … src/host-session.mjs`。
- [x] Step 3: 新建 `src/host-session.mjs`（完整文件）
```js
// 宿主会话（GLOSSARY「宿主会话」）：插件与 DSH agent 会话之间的唯一 seam——分诊会话 / 执行会话 / 开工会话三条路共用。
// 宿主契约的唯一出处（实证装机 dsh-session@0.2.2-rc.5 lib/types/types.d.ts；夹具 test/fixtures/host-events.mjs 同源）：
//  - agents.create 收单对象 { sessionId, meta: { cwd }, agentOptions, setup(agentCtx, agent) }
//  - 事件信封 { type, seq, time, data }；assistant/message → data.message（role "assistant"；interrupted 前缀不取）
//  - turn/end → data.reason.kind ∈ completed | aborted | blocked | error | max-tokens | interrupted | forked；没有 turn/error 事件
//  - 发消息 handle.agent.send(userMessage(text), "next-turn", true)；取消 handle.agent.cancel({ kind: "hook", reason })
// 红线：工具目录（workingDirectory.set）与审批策略落定之后才 attach、才 send（开工会话红线①，三种形态同守）。
// 终态语义（2026-12-03 共识 Q7/Q8）：只有 completed 算成功；本模块只回事实 { kind, errorCode, lastText }，归码由调用方经 codes.classifyFailure 完成。
import { randomUUID } from "node:crypto";
import { resolveAgentSelection } from "./agent-selection.mjs";

const textOf = (message) => (message?.content ?? []).filter((p) => p?.type === "text").map((p) => p.text).join("");

// 真信封：消息在 data 下。被打断的前缀不是回复；顶层 message 是测试桩曾发明的形状，不兼容。
export const lastAssistantText = (event) => {
  const m = event?.data?.message ?? null;
  return m?.role === "assistant" && !event?.data?.interrupted ? textOf(m) : null;
};
export const endOf = (event) => ({ kind: event?.data?.reason?.kind ?? "unknown", errorCode: event?.data?.reason?.error?.code ?? null });

// 等一个回合：先订阅再发；turn/end 回事实；超时先取消回合再拒绝 agent-timeout（timer 不阻进程退出）。
export function awaitTurn(host, sessionId, handle, message, { timeoutMs = 20 * 60_000 } = {}) {
  return new Promise((resolve, reject) => {
    let last = null;
    let done = false;
    let off = null;
    const finish = (fn, arg) => { if (done) return; done = true; clearTimeout(timer); off?.(); fn(arg); };
    const timer = setTimeout(() => {
      handle.agent.cancel?.({ kind: "hook", reason: "dsh-l: agent turn timed out" });
      finish(reject, Object.assign(new Error("agent-timeout"), { code: "agent-timeout" }));
    }, timeoutMs);
    timer.unref?.();
    off = host.onSessionEvent((sid, event) => {
      if (sid !== sessionId) return;
      if (event?.type === "assistant/message") { const text = lastAssistantText(event); if (text) last = text; }
      if (event?.type === "turn/end") finish(resolve, { ...endOf(event), lastText: last });
    });
    Promise.resolve(handle.agent.send(message, "next-turn", true)).catch((e) => finish(reject, e));
  });
}

// host：宿主服务面（生产 = src/host.mjs 从 ctx 装配；测试 = test/helpers/fake-host.mjs）：
// { agents, agentDefaultModel, workingDirectory, approval, onSessionEvent(handler)→off, attach(sessionId, cwd), setTitle(agent, title), archiveSession(sessionId) }
export function makeHostSessions(host) {
  const hostDefault = () => host.agentDefaultModel?.currentSelection?.() ?? { provider: "", model: "" };
  const userMessage = (text) => ({ id: randomUUID(), role: "user", content: [{ type: "text", text }], source: { kind: "user" } });

  // 开一个宿主会话。form：triage（无工具、不设工具目录）/ run（工具目录锁托管克隆，审批恒 never——由 module 保证，调用方给不了别的）/ work（人选目录与策略）。
  async function open({ form, sessionId, cwd, headerCwd = cwd, model = null, agentPreset = undefined, approvalPolicy = null, title = null }) {
    if (!["triage", "run", "work"].includes(form)) throw new Error("unknown host session form: " + form);
    const policy = form === "run" ? "never" : approvalPolicy;   // 执行会话恒无人值守（§23 D80）
    const configured = resolveAgentSelection(model, hostDefault());
    const setup = (agentCtx, agent) => {
      if (form === "triage") {   // D51：分诊会话不装任何工具——restrict 只摘全局工具，再挂 guard 兜底；两步都在选模型之前
        agentCtx.tools.restrict({ allow: [] });
        agentCtx.tools.guard(() => "dsh-l triage: this session runs without tools");
      }
      agent.model?.select?.(configured);   // 程序化会话必须显式装模型（实机定谳：不装即首回合 has no provider/model）
    };
    const handle = await host.agents.create({ sessionId, meta: { cwd: headerCwd, ...(agentPreset ? { agentPreset } : {}) }, agentOptions: configured, setup });
    try {
      if (form !== "triage") await host.workingDirectory.set(handle.agent, cwd);   // 红线①：工具目录落定早于任何 send
      if (policy) await host.approval.setPolicy(handle.agent, policy);   // 红线③：work 形态未显式配置零 setPolicy
      if (title) host.setTitle?.(handle.agent, title);
      await host.attach?.(sessionId, headerCwd);   // 收敛 M1：挂接宿主工作区，先于 send
    } catch (e) {
      try { await handle.dispose?.(); } catch {}   // 半开的会话不留在侧栏
      throw e;
    }
    const agent = handle.agent;
    return {
      sessionId, handle, form,
      send: (text) => agent.send(userMessage(text), "next-turn", true),   // 只发不等（开工会话：人开车）
      ask: (text, { timeoutMs: optTimeout } = {}) => awaitTurn(host, sessionId, handle, userMessage(text), { timeoutMs: optTimeout }),
      cancel: (reason) => agent.cancel?.({ kind: "hook", reason }),
      dispose: () => handle.dispose?.(),
      archive: () => host.archiveSession?.(sessionId),
    };
  }
  return { open };
}
```
- Run: `nice -n 10 node --test --test-reporter=spec test/host-session.test.mjs 2>&1 | grep -E '^✖|ℹ (pass|fail)'`
- Expected: 九例全绿。
- [x] Step 4: runner 改经 module（`src/loop/runner.mjs`）
- Change: import 行 `import { driveAgentTurn } from "./turn.mjs";` 删除；`makeRunner` 解构里 `world,` 替换为 `sessions, sessionModelOf = () => null, sleep = (ms) => new Promise((r) => setTimeout(r, ms)),`；`watchCi` 内 `await world.sleep(CI_POLL_MS);` → `await sleep(CI_POLL_MS);`（`world` 自此在 runner 中零引用）；`createTurn` 整体替换为：
```js
  async function createTurn(run, c, dir, body, round, ciLog = null, prevFail = null) {
    const sessionId = "dsh-l:it:" + run.id + ":r" + round + ":" + Date.now().toString(36);
    const session = await sessions.open({ form: "run", sessionId, cwd: dir, model: sessionModelOf() });   // 工具目录锁托管克隆 + 审批 never + attach：全在 open 内按红线落定
    live.set(run.id, session);
    const end = await session.ask(buildPrompt(c, body, round, ciLog, prevFail), { timeoutMs: turnTimeoutMs });
    logEnd(run, end);
    return { session, sessionId, end };
  }
```
  `continueTurn` 的 `driveAgentTurn(world, sessionId, handle, world.userMessage(followUp), …)` 行替换为 `const end = await session.ask(followUp, { timeoutMs: turnTimeoutMs });`，签名改 `continueTurn(run, session, ciLog)`；drive 循环体：
```js
          let end;
          if (!session) ({ session, sessionId, end } = await createTurn(run, c, dir, body, round, lastFailLog, prevFail));
          else end = await continueTurn(run, session, lastFailLog);
```
  其中 `let handle = null;` 改为 `let session = null;`；`live.set(run.id, handle)`（Task 2 加的）删除（已在 createTurn 内）；`stop()` 的 `live.get(runId)?.agent.cancel?.({ kind: "hook", reason: "dsh-l: run stopped by user" });` 替换为 `live.get(runId)?.cancel("dsh-l: run stopped by user");`。
- [x] Step 5: runner.test 的 `mk()` 改用假宿主
- Change: 顶部 import 追加 `import { makeHostSessions } from "../src/host-session.mjs";` 与 `import { makeFakeHost } from "./helpers/fake-host.mjs";`；`mk()` 内 `const world = { … };`（`createAgent` / `onSessionEvent` / `userMessage` / `sleep` / `attach` / `setTitle` 六成员）整段替换为：
```js
  const host = makeFakeHost({ onSend: (sid, text) => {
    log.push(["sent", text]);
    if (hang) return null;   // hang：不派事件（模拟 agent 卡住，测 stop/超时竞态）
    const t = endKind === "completed" ? "改好了 " + sid + "\\nfix: t" : "改到了一半 " + sid;   // 非 completed：半截文本，证明它不会被当成果
    return [assistantMessage(t), turnEnd(endKind, { code: "QUOTA" })];
  } });
  const baseCreate = host.agents.create;
  host.agents.create = async (opts) => { calls.creates.push({ sessionId: opts.sessionId, cwd: opts.meta.cwd }); return baseCreate(opts); };
  calls.cancels = host.cancels;
  const sessions = makeHostSessions(host);
```
  `makeRunner({ … })` 调用里 `world,` 替换为 `sessions, sleep: async () => { log.push(["sleep"]); },`；`mk()` 返回值加 `host`（`return { runner, log, calls, store, untilTerminal, host };`）。既有断言里 `calls.cancels[0][1].kind` / `.reason` 改为 `calls.cancels[0].cause.kind` / `.cause.reason`（Task 2 两例），`calls.cancels.map((x) => x[1].kind)` 改为 `.map((x) => x.cause.kind)`；`calls.creates[0].cwd` 仍为 `"/w/o_r_issue_1"`（`meta.cwd` = dir）；`f.log` 的 `sent` 文本由假宿主 `onSend` 写入，断言不变。
- Run: `nice -n 10 node --test --test-reporter=spec test/runner.test.mjs 2>&1 | grep -E '^✖|ℹ (tests|pass|fail)' | head`
- Expected: 全绿（24 例）。
- [x] Step 6: 开工会话改经 module（`src/worksession.mjs`）
- Change: 删除 `export function composeWorkWorld(...) { … }` 整段（含其上方注释块「services：{agents, workingDirectory, …}」与「模型/preset 三分支」注释）及随之无引用的 `import { resolveAgentSelection } from "./agent-selection.mjs";`；`startWorkSession` 签名注释改为「sessions：makeHostSessions(host)——宿主会话 module（work 形态）」；函数体内 `const handle = await world.createAgent(sessionId, { cwd, ...(headerCwd ? { headerCwd } : {}), ...(model ? { model } : {}) });` 到 `store.recordHistory(key, "work-session.opened", sessionId);` 之前的部分替换为：
```js
  let opened = null;
  try {
    opened = await sessions.open({
      form: "work", sessionId, cwd, headerCwd,
      model,
      agentPreset: settings?.workSessionPreset ?? undefined,
      approvalPolicy: settings?.workSessionApprovalPolicy ?? null,
      title: workSessionTitle(c),
    });
    await opened.send(buildKickoff(c, kpkg, lang));
  } catch (err) {
    // rollback-only：创建事务回滚（open 成功但 kickoff send 失败，且 appendWorkSession 之前）——红线②唯一允许的 dispose。
    try { await opened?.dispose(); } catch {}
    try { store.recordHistory(key, "work-session.kickoff-failed", String(err?.message ?? err)); } catch {}
    throw Object.assign(new Error("kickoff failed: " + String(err?.message ?? err)), { status: 500, code: "kickoff-failed" });
  }
```
  （`settings` / `model` 两行已有，保留。）
- [x] Step 7: worksession.test 改用假宿主
- Change: 顶部 import 追加 `import { makeHostSessions } from "../src/host-session.mjs";` 与 `import { makeFakeHost } from "./helpers/fake-host.mjs";`；删除 `makeWorld` 与 `makeServices` 两个助手及其注释行，替换为：
```js
// 假宿主 + 真 adapter：startWorkSession 经 makeHostSessions 走；ops 录调用序（create/select/wd.set/policy/title/attach/send/dispose）。
const makeHost = ({ sendFails = false } = {}) => {
  const host = makeFakeHost({ sendFails });
  return { host, sessions: makeHostSessions(host), _ops: host.ops };
};
```
  删除五条 `composeWorkWorld` 用例（「composeWorkWorld.createAgent：headerCwd…」「composeWorkWorld 模型安装…」「composeWorkWorld：显式 effort…」「composeWorkWorld 调用序（红线①）…」「composeWorkWorld：settings 支持函数形态…」——它们的断言已由 `test/host-session.test.mjs` 前四例承接；被删「settings 支持函数形态」用例所钉的属性（store.setSettings 引用替换后读到新值）在新设计中由 startWorkSession 每次调用现读 `store.getSettings()`（worksession.mjs :156）结构性保证：preset/policy 每次开工传参，不再存在装配期快照）；「startWorkSession 接线：settings.workSessionModel…」用例内 `const svc = makeServices({ settings }); await startWorkSession(composeWorkWorld(svc), …); return svc._ops.find(…)[1];` 改为 `const h = makeHost(); await startWorkSession(h.sessions, …); return h._ops.find((o) => o[0] === "create")[1];`；其余 `startWorkSession` 用例：`const world = makeWorld(…)` → `const world = makeHost(…)`，`startWorkSession(world, …)` → `startWorkSession(world.sessions, …)`；「创建：createAgent 收 cwd」用例的 `assert.deepEqual(create[2], { cwd: "/w/dir" });` 改为 `assert.equal(create[1].meta.cwd, "/w/dir");`；「创建后先 setTitle 再 send」用例删除 `world.setTitle = …` 一行（假宿主自带 setTitle 录制）。import 行里 `composeWorkWorld` 引用删除。
- Run: `nice -n 10 node --test --test-reporter=spec test/worksession.test.mjs 2>&1 | grep -E '^✖|ℹ (tests|pass|fail)' | head`
- Expected: 全绿（14 例：原 19 减 5 条 composeWorkWorld 用例）。
- [x] Step 8: host.mjs 装配收口
- Change:
  (a) 删除 `const makeExecWorld = (ctx, sessionRoot) => ({ … });` 整段及其上方注释行（「M2 执行器 world…」）；
  (b) `const itWorld = { … };` 整段（含上方两行注释「itWorld（§23 D80/D89）…」）与 `const runner = makeRunner({ … });` 替换为：
```js
  // 宿主服务面：三种宿主会话形态共用（inject 已声明，缺席会在激活期抛错而非静默）。
  const hostServices = {
    agents: ctx.agents, agentDefaultModel: ctx.agentDefaultModel, workingDirectory: ctx.workingDirectory, approval: ctx.approval,
    onSessionEvent: (handler) => ctx.on("session/event", (session, event) => handler(String(session?.id ?? ""), event)),
    setTitle: (agent, title) => nameSession(ctx, agent, title),
    archiveSession: (sessionId) => archiveSession(ctx, sessionId),
  };
  // 执行会话（§23 D80/D89）：cwd 锁定托管克隆 + 审批 never + 显式选模；模型取 settings.workSessionModel，再落宿主默认。
  const runSessions = makeHostSessions({ ...hostServices, attach: (sessionId) => attachToLoopWorkspace(ctx, sessionId, sessionRoot) });
  const runner = makeRunner({
    store,
    workspace,
    sessions: runSessions,
    sessionModelOf: () => store.getSettings()?.workSessionModel ?? null,
    ghBin: join(dir, "bin", "gh"),
```
  （`makeRunner` 其余注入项 `execFile`/`provider`/`token`/`fetch`/`concurrencyOf`/`emit` 原样保留；）
  (c) `const workWorld = composeWorkWorld({ … });` 整段（含上方两行注释）替换为：
```js
  // 开工会话：会话头目录等于会话根目录（托管开工）→ 归「DSH Loop Forge」；否则挂到该目录已登记的工作区。
  const workSessions = makeHostSessions({ ...hostServices, attach: (sessionId, headerCwd) => (headerCwd === sessionRoot ? attachToLoopWorkspace(ctx, sessionId, sessionRoot) : joinWorkspace(ctx, sessionId, headerCwd)) });
```
  `startWork: (deps, params) => startWorkSession(workWorld, deps, params),` → `startWork: (deps, params) => startWorkSession(workSessions, deps, params),`；
  (d) import 行 `import { composeWorkWorld, startWorkSession, resolveLocalWorkspace } from "./worksession.mjs";` → `import { startWorkSession, resolveLocalWorkspace } from "./worksession.mjs";`，并加 `import { makeHostSessions } from "./host-session.mjs";`；`import { randomUUID } from "node:crypto";` 保留（`makeTriage` 仍用，T4 后删除）。
- Run: `npm run build && git status --short lib/ && nice -n 10 node --test --test-reporter=spec test/host-smoke.test.mjs test/runner.test.mjs test/worksession.test.mjs test/host-session.test.mjs 2>&1 | grep -E '^✖|ℹ (tests|pass|fail)' | head`
- Expected: 仅 `lib/host.js` 变动；全绿。`grep -c "makeExecWorld\|composeWorkWorld\|itWorld" src/*.mjs src/loop/*.mjs` 为 0。
- [x] Step 9: 删 `src/loop/turn.mjs`，checkpoint commit
- Run: `git rm -q src/loop/turn.mjs && git add -A src test lib/host.js && git commit -m "refactor: 宿主会话 module——makeHostSessions(open/ask/send/cancel) 收口 run/work 两形态；ordering 红线①对齐（await set/setPolicy/attach）；删 makeExecWorld、itWorld、composeWorkWorld、turn.mjs；假宿主助手 + 真信封夹具 + 契约测试"`
- Expected: commit 成功（pre-commit 全量绿）。

### Task 4: 分诊会话迁移到 module，漂移假件收敛

- 目标：`runTriage` 自留事件循环退役（注释原话「形状改动两处同步」从此消失），改 `session.ask`；triage.test 假 world 换假宿主；host-smoke:53 双参 create 桩改单参；删 host.mjs 的 `randomUUID` import。
- 涉及文件：`src/triage.mjs`、`src/host.mjs`（`makeTriage`）、`test/triage.test.mjs`、`test/host-smoke.test.mjs`
- 接口契约：
  - Consumes: Task 3 的 `makeHostSessions` / `open({ form: "triage" })` / `session.ask` / `archive` / `dispose`
  - Produces: `runTriage(sessions, { candidates, lang, model, timeoutMs, cwd })`——`cwd` 由 `makeTriage` 注入为 sessionRoot
- 验证范围：triage / host-smoke 全绿；`grep -c "world" src/triage.mjs` 为 0。

- [x] Step 1: `src/triage.mjs` `runTriage` 整函数替换（保留其上方注释与 `triageTitle`）
```js
export async function runTriage(sessions, { candidates, lang = "zh-CN", model = null, timeoutMs = 300000, cwd = undefined }) {
  if (candidates.length > LIMIT) throw new Error("triage batch limit is " + LIMIT);
  if (candidates.length === 0) return { updated: [], failed: null };
  const sessionId = "dsh-l-triage-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
  let session = null;
  try {
    session = await sessions.open({ form: "triage", sessionId, cwd, model, title: triageTitle(candidates.length, lang) });
    let end;
    try { end = await session.ask(buildPrompt(candidates, lang), { timeoutMs }); }
    catch (e) { if (e?.code === "agent-timeout") return { updated: [], failed: "agent-timeout" }; throw e; }   // 超时已在 ask 内取消回合
    if (end.kind !== "completed") return { updated: [], failed: classifyFailure("turn-end:" + end.kind, { turnErrCode: end.errorCode }) };   // P-21：额度/限流/登录类按宿主码归码
    const parsed = parseTriageOutput(end.lastText ?? "");
    return parsed ? { updated: parsed, failed: null } : { updated: [], failed: "triage-parse-failed" };
  } finally {
    // 收敛 M1 Task 7（design-v2 §20 第 16 条）：dispose 不删存储，分诊会话会以冷会话残留侧栏——批次结束即归档；先归档后 dispose。
    try { await session?.archive(); } catch {}
    try { await session?.dispose(); } catch {}
  }
}
```
  同时删除文件内已无消费者的 `kindOf` / `textOf` 两个局部常量。
- [x] Step 2: `src/host.mjs` `makeTriage` 整段替换
```js
export const makeTriage = (ctx, sessionRoot) => {
  const sessions = makeHostSessions({
    agents: ctx.agents, agentDefaultModel: ctx.agentDefaultModel,
    onSessionEvent: (handler) => ctx.on("session/event", (session, event) => handler(String(session?.id ?? ""), event)),
    attach: (sessionId) => attachToLoopWorkspace(ctx, sessionId, sessionRoot),
    setTitle: (agent, title) => nameSession(ctx, agent, title),
    archiveSession: (sessionId) => archiveSession(ctx, sessionId),
  });
  return { runTriage: (params) => runTriage(sessions, { cwd: sessionRoot, ...params }) };
};
```
  删除 `import { randomUUID } from "node:crypto";`（已无引用）。
- [x] Step 3: triage.test 假件换假宿主
- Change: 顶部 import 追加 `import { makeHostSessions } from "../src/host-session.mjs";`、`import { makeFakeHost } from "./helpers/fake-host.mjs";`、`import { assistantMessage } from "./fixtures/host-events.mjs";`；`fakeWorld(script)` 整段替换为：
```js
const fakeWorld = (script) => {
  const host = makeFakeHost({ onSend: () => script() });
  return { host, sessions: makeHostSessions(host), sends: host.sends, isDisposed: () => host.ops.some((o) => o[0] === "dispose") };
};
const msg = (text, extra = {}) => assistantMessage(text, { interrupted: extra.interrupted === true });   // 真信封（含 role）
```
  各用例：`runTriage(w, { … })` → `runTriage(w.sessions, { … })`（共 9 处：completed / 别的会话 / 非 completed / 超过 10 条 / 标题 / 归档 / cancel / 归码三连 / 额度码）；**必红点先行（评审 R4，亲证 :57 为全文件唯一 string reason 事件）**：「别的会话事件不算」用例末尾事件 `{ type: "turn/end", data: { reason: "completed" } }` 改对象形态 `{ type: "turn/end", data: { reason: { kind: "completed" } } }`——现状被 triage.mjs :66 `kindOf(event.data?.reason ?? event.data)` 接受，module 的 endOf 只认 `reason?.kind`（string 归 "unknown" → model-no-reply → 该用例 `updated.length === 1` 必红）；string 兼容是退役的「两处同步」残留，用例意图（sid 过滤 + interrupted 前缀不取）不受影响；「创建后设标题」用例的 `mk` 内 `w.setTitle = …; const baseCreate = w.createAgent; w.createAgent = …;` 三段删除，断言改读 `w.host.ops`：`assert.deepEqual(zh.host.ops.find((o) => o[0] === "title"), ["title", "分诊 · 1 条"]); assert.ok(zh.host.ops.findIndex((o) => o[0] === "title") < zh.host.ops.findIndex((o) => o[0] === "send"), "标题早于 send")`（en 同；注意 finally 的 archive/dispose 排在 send 之后，不能再断言末项是 send）；「结束即归档」用例的 `mk` 内 `w.archiveSession = …; baseCreate…; h.dispose = …` 删除，改断言 `done.host.ops.filter((o) => ["archive", "dispose"].includes(o[0])).map((o) => o[0])` 恰为 `["archive", "dispose"]` 且 archive 的 `o[1].startsWith("dsh-l-triage-")`，静默分支同；「cancel 入参」用例的 `w.createAgent = …; h.agent.cancel = …` 两行删除，断言 `w.host.cancels[0].cause` deepEqual `{ kind: "hook", reason: /dsh-l: agent turn timed out/ }` 改为 `assert.equal(w.host.cancels[0].cause.kind, "hook"); assert.match(w.host.cancels[0].cause.reason, /timed out/)`。
- [x] Step 4: host-smoke:53 双参桩改单参
- Change: `    agents: { create: async (sessionId, opts) => {` → `    agents: { create: async (opts) => { const sessionId = opts.sessionId;`（`captured.create.push({ sessionId, opts })` 不变）。另：host-smoke⑦ 的 `assistant/message` 桩消息补 `role`——`data: { message: { content: [` → `data: { message: { role: "assistant", content: [`（真信封必带 role；缺 role 的消息按契约不算回复，⑦ 的 `updated.length === 1` 会红——这正是「桩与生产同错」的又一实例）。
- Run: `npm run build && git status --short lib/ && nice -n 10 node --test --test-reporter=spec test/triage.test.mjs test/host-smoke.test.mjs 2>&1 | grep -E '^✖|ℹ (tests|pass|fail)' | head`
- Expected: 仅 `lib/host.js` 变动；全绿。
- [x] Step 5: checkpoint commit
- Run: `git add -A src test lib/host.js && git commit -m "triage: 分诊会话迁移到宿主会话 module（自留事件循环退役）；triage.test 假 world → 假宿主（真信封 + role）；host-smoke 双参 create 桩改单参；删 randomUUID 死引用"`
- Expected: commit 成功。

### Task 5: 终验与 D68 验收清单

- 目标：全量双 0；产物新鲜；给出 D68 实机验收三件。
- 涉及文件：无新改动（只跑验证）
- 验证范围：以下命令全部通过。

- [x] Step 1: 门禁 + 构建 + 全量
- Run: `cd /home/ubuntu/workspace && bash 01_docs/agent-ops/tools/resource-gate.sh && cd .dsh-research/dshl-t0 && npm run build && git status --short lib/ && set -o pipefail; nice -n 19 ionice -c3 npm test 2>&1 | grep -E '^ℹ (tests|pass|fail)|^✖' | head -20; echo "exit=$?"`
- Expected: 门禁 0；build 0；`git status --short lib/` 为空（产物已随各任务提交）；`ℹ fail 0`、exit=0。
- [x] Step 2: 死面核对
- Run: `grep -nE "makeExecWorld|composeWorkWorld|itWorld|driveAgentTurn" -r src test | wc -l; grep -c "world" src/triage.mjs src/loop/runner.mjs src/worksession.mjs`
- Expected: 第一条 0；第二条三文件均 0（`world` 一词不再出现在生产代码）。
- [x] Step 3: 合回 main（主人确认时机）
- Run: `cd /home/ubuntu/workspace/dsh-l && git merge --ff-only t0-stopgap`
- Expected: 快进成功（若 main 有新提交则先 `git -C .dsh-research/dshl-t0 rebase main` 再 ff；冲突只在词典/测试文件，按 hunk 核对）。
- [x] Step 4: D68 实机验收（主人按「它做」后）
  1. 任一回合结束后，`store.json` 对应 run 的 `history` 出现 `turn.end` 行（`kind` 为 `completed` 或其它）——证明信封读对；
  2. 若失败：失败卡显示**具体原因**（如「模型额度用完了」/「它的回合被打断了」），不再是指向空白的「原因记在更多里」；
  3. 目检该执行会话的记录里有无非文件工具调用（工具收紧是明示的后续，不在本计划）；点「让它停下」后，会话回合随即出现 `turn/end aborted` 而非继续跑。
- Expected: 三件如实在案；第 3 件若有 shell 类调用，另立收紧议题。

## 执行纪律

- 开始实现前，先批判性复查整份计划；发现缺项、矛盾、命名不一致或验证命令无效，先修计划。
- 按 Task 0 → 5 顺序执行，不无声跳步、合并步或改变任务目标。每个 Step 的红必须看到**具体子测试名**出现在 ✖ 列表（空跑 = pattern 未匹配）。
- 全量测试 / build / commit 前过资源门禁；不过则等待，不终止他人进程；单文件 `node --test` 随时可跑。
- 遇阻塞、重复失败或计划与仓库现实不符，立即停下说明，不猜。主人在 main 的实时提交不并入本分支；合回由主人择机。
- 全部任务完成后跑 Task 5，输出修改摘要与 D68 验收清单。

## 最终验证

- `cd /home/ubuntu/workspace/.dsh-research/dshl-t0 && npm run build && git status --short lib/` → 空；`set -o pipefail; npm test 2>&1 | grep -E '^ℹ (tests|pass|fail)'` → fail 0、exit 0。
- `grep -rE "makeExecWorld|composeWorkWorld|itWorld|driveAgentTurn" src test | wc -l` → 0。
- 契约测试 `test/host-session.test.mjs` 九例在列，`test/fixtures/host-events.mjs` 头注指认运行时类型路径。

> **执行完结（2026-12-04）**：Task 0–5 全部落地并经独立产出评审 5 批核证通过（全量 398/398、红灯复演 4 组、产物同步逐字节一致、语义红线逐条确认；台账 `.dsh-research/dshl-impl-review-scratch/ledger.md`）。剩余主人口上动作：合回 main（已完成 ff）、插件重装到 profile、D68 实机验收三件。

## 审阅 Checkpoint

- 计划正文结束。请先审阅；审阅通过前不进入实现（Task 0 的八件已在 worktree 落地并单文件红绿，等待门禁绿后 build 与提交——这一步已在 Q17 共识中先行授权，仍受门禁约束）。
