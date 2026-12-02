# Runner 孤儿恢复与实机健壮性收尾——实施计划

## 目标

补上 2026-12-02 实机验证暴露的三类缺口，让「它做」直线在宿主重启后仍能走完，并把分支生命周期纳入无人值守闭环：

1. **ci-wait 孤儿恢复**：宿主重启时处于 `ci-wait` 的 run 成**僵尸**——`alive(key)`（runner.mjs:18）读 store 状态 `building|ci-wait` 恒真 → 再 start 报 409 attempt-active（:131），`resume` 只接 failed（:236）也不可达；且全仓无 sweep 改 run.status（4 个 failed 写点全在 drive 体内，评审 R1-1 亲证）。恢复 = 从存储的 sha 重入 CI 轮询并走完终态（review / 回炉 / ci-exhausted）。
2. **分支自愈**：远端残留上一轮的 `dsh-l/*` 分支导致 push non-fast-forward 时，直线自动收回自己的工作分支重推（scratch 分支生命周期归系统；merge 永远归主人——ADR-0004 不动）。
3. **实话屏 ack 真正落库**：`PUT /dsh-l/settings` 不认识 `agentTruthAcked`，客户端 `try{}catch{}` 静默吞错——实话屏每次「它做」都重现。补路由分支 + 测试钉住。

非目标：building 态恢复（agent 会话随宿主消亡，无法续——恢复时如实标 `agent-interrupted` 让主人重试）；通知 runId 完整化（key 消歧已覆盖主诉）。

## 架构快照

- `drive()` 循环：agentTurn → commit → push → `rev-parse HEAD` 得 sha → `patchRun({ci:pending, status:"ci-wait"})` → `watchCi({repo, sha, runId})` → 终态分岔。**sha 目前只活在局部变量**——恢复的第一块地基是把 sha 落进 run 记录。
- `resume()` 只接 `failed`；`stopped`/`building`/`ci-wait` 都不接。宿主重启后内存里的 `stopped` Set、agent handle 全部消失。
- `putSettings`（handlers.mjs:661）：逐键校验进 `patch`，空补丁 → `invalid settings`。无 `agentTruthAcked` 分支。
- push 护栏 `assertPushable`（runner.mjs:74）五条不动；本计划只在 push 被拒 non-fast-forward 时对 `dsh-l/*` 前缀分支做一次「删远端 + 重推」自愈。

## 全局约束（逐字继承）

- 零运行时依赖；`npm run build` → `lib/client.js` + `lib/host.js` 与源码一起提交；build 先于 test。
- i18n 仅静态字面量 `t("…")` 键，双字典（zh-CN/en）齐备；新增面向主人的句子进词典。
- `node --test` spec reporter：判读行 `ℹ fail`/`ℹ pass`，失败用例 `✖`；全量基线 **342**，本计划目标 **342+N（新增用例数）** 全绿。
- 宿主 3080 只读边界：本计划纯仓内改动，验证不经活宿主。
- PR 即闸（ADR-0004）不动；merge 永远由主人在 GitHub 上做。
- 资源纪律：全量 test 用 `nice -n 19 ionice -c3` 后台跑、日志落盘。

## 文件结构与职责

| 文件 | 动作 | 职责 |
|---|---|---|
| `src/store.mjs` | 改 | run 记录新增可选 `sha` 字段（additive，无迁移；v5 语义不 bump） |
| `src/loop/runner.mjs` | 改 | drive() 持久化 sha；`recover()` 恢复入口；无 handle 的回炉路径（createTurn 带 round+ciLog）；push 分叉自愈 |
| `src/host.mjs` | 改 | buildRuntime 启动末尾接线 `runner.recover()` |
| `src/handlers.mjs` | 改 | putSettings 增加 `agentTruthAcked` 单向闩分支 |
| `test/runner.test.mjs` | 改 | recover 四用例（ci-wait 绿→review / 红→回炉 / building→agent-interrupted / 无 sha ci-wait→agent-interrupted）+ 分支自愈用例 |
| `test/handlers.test.mjs` | 改 | ack 路由用例 |
| `test/i18n.test.mjs` | 改 | errors.codes 白名单补 `agent-interrupted`（不加 stale-remote-branch，评审 R2-4 定案：T6 走自愈无主人可见失败面） |
| `src/client/locale/zh-CN.mjs` / `en.mjs` | 改 | 新归因句词典 |
| `lib/client.js` / `lib/host.js` | 重建 | 与源码同指纹提交 |

任务间接口契约：

- **Consumes（T2/T3）**：T1 产出的 run 记录 `sha` 字段——`getRun(id).sha` 可读、`patchRun(id, { sha })` 可写。
- **Consumes（T4）**：T3 产出的 `runner.recover()` 导出形状 `recover(): { resumed: number, interrupted: number }`（T3 步8 补进 makeRunner 返回对象）。
- **Produces（T2）**：`createTurn(run, c, dir, body, round, ciLog = null)` 六参——首轮调用传 null 行为不变（评审 R2-2 签名对齐）。
- **Produces（T3）**：恢复的回炉走 `createTurn(run, c, dir, body, round, ciLog)`（六参，评审 R2-2；buildPrompt 已支持 round>1+ciLog），不新建并行机制。

## 任务清单

### T1 store：run 记录加 `sha` 字段

文件：`src/store.mjs`

Step：
1. `startAttempt` 的初始 run 对象加 `sha: null`（对齐 `pr: null, ci: null` 的可选形状）。
2. `patchRun` 已是浅合并，无需改——验证它接受 `{ sha }`。

验证：`cd /home/ubuntu/workspace/dsh-l && node --test test/store.test.mjs` → 全绿（现有用例不破）；追加一用例：`startAttempt` 后 `patchRun(id, { sha: "abc" })` → `getRun(id).sha === "abc"`，重开读回仍在。

### T2 runner：sha 持久化 + 无 handle 回炉路径

文件：`src/loop/runner.mjs`

Step：
1. drive() 里 `const sha = ...` 之后、`patchRun({ci:pending,...})` 那一行的 patch 里加 `sha`：`store.patchRun(run.id, { sha, ci: { state: "pending", log: lastFailLog }, status: "ci-wait" })`。
2. `continueTurn` 调用点改为按 handle 是否存在分岔：`handle ? continueTurn(...) : await createTurn(run, c, dir, body, round)` 取 last——回炉但宿主重启过（handle 为 null）时走 createTurn，`buildPrompt(c, body, round, lastFailLog)` 的 round>1+ciLog 路径已天然支持「回炉上下文」。注意 createTurn 的第 4 参现在是 `body`、prompt 内部用 `buildPrompt(c, body, round, null)`——把 createTurn 签名改为 `createTurn(run, c, dir, body, round, ciLog = null)` 并把 `buildPrompt(c, body, round, null)` 的实参换成 `ciLog`，首轮调用传 null 行为不变。
3. `drive(run, c, resumed)` 的 `lastFailLog` 初值不变（`resumed ? run.ci?.log ?? null : null`）；恢复路径不直接调 drive——见 T3。

验证：`node --check src/loop/runner.mjs` 退出码 0；`node --test test/runner.test.mjs` 全绿（现有 4 用例 + T5 新用例）。

### T3 runner：`recover()` 恢复入口

文件：`src/loop/runner.mjs`

接口契约（Produces）：`recover(): { resumed: number, interrupted: number }`。

Step：
1. 遍历 `store.listRuns()`（store.mjs:240 已有，直接用；单条读取用 `store.getRun(id)`）。
2. `status === "ci-wait"` 且有 `sha` 且未在 `stopped`：**保持 `ci-wait` 状态不占并发槽**（D87 语义；进入回炉 agent turn 时才落 `building` 占槽），fire-and-forget 一个「只做 CI 段」的轻循环：`watchCi({repo, sha, runId})` → success → `setStage(key, "review")` + `patchRun({status:"review", ci:{state:"success"}})` + `emit({type:"review-ready",...})`（**不写 setDelivery ci**——与 drive 成功路径 :198-202 逐写一致，评审 R2-3；CI 徽标由 handlers 对账回填）；failure → 取 `fetchFailLog`、`round = Math.min(rounds + 1, MAX_ROUNDS)`，`rounds >= MAX_ROUNDS` → failed `ci-exhausted` + `setStage(key, "building", "CI " + MAX_ROUNDS + " 轮没过")`（与 drive :207 对齐，评审 R3-3）+ emit it-failed；否则回炉——落 `building` 占槽、走「无 handle 回炉」（ensure 工作区 → createTurn(round, ciLog) → commit/push → 再进 ci-wait）。实现钉死**唯一路径 = 参数化 drive**（评审 R3-1：把 drive 的 `for(;;)` 起点参数化出 `startAt`（"agent" | "ci"）与入参 round/lastFailLog/sha，恢复以 `startAt:"ci"` 重入同一循环，不复制粘贴散文版流程——散话语序若把 fetchFailLog 放 ensure 前，dir 缺席时 gh 借不到克隆内凭据 helper（workspace.mjs:24），catch 静默回 ""（:120 fail-open），回炉 prompt 丢 CI 日志，违背「不让上下文丢」；execFile 桩不区分 cwd，测试照绿实机退化）。
3. **startAt:"ci" 跳入点避开循环头**（评审 R3-2）：循环头的 `patchRun({ status: "building" })`（runner.mjs:150）归 agent 段——`startAt:"ci"` 直接进 watchCi，保持 ci-wait 不占槽（D87 承诺），观测期状态不翻 building。
4. `status === "ci-wait"` 但**无 sha**（T1 之前的存量 run，store.mjs:226 初始形状没有该字段）：`patchRun({ status: "failed", error: "agent-interrupted" })` + `setStage(key, "building", "宿主重启打断了它的执行，点再试一次接着来")`——给僵尸一个 resume 可达的终态，不静默跳过【评审 R1-2 已采纳】。计入 `interrupted`（评审 R2-3#3①：否则 T4 日志条件 `(resumed||interrupted)` 在只有此分支命中时静默不打日志）；**不 emit**（启动期通知轰炸无益，与 building 分支对齐，评审 R2-3#3②）。
5. `status === "building"`：`patchRun({ status: "failed", error: "agent-interrupted" })` + `setStage(key, "building", "宿主重启打断了它的会话，点再试一次接着来")` + 计数 `interrupted`。不 emit（启动期通知轰炸无益）。
6. `stopped`/`failed`/`review`：跳过。
7. 并发守卫：恢复的 ci-wait run 不受 `concurrencyOf` 限制（它本来就在跑）。
8. **返回对象补导出**（评审 R2-1a，阻断）：makeRunner 的 return（runner.mjs:259，现为 `{ start, resume, stop, alive, listBuilding }`）补 `recover`——不导出则 T4 的调用静默变死代码。
附注（实施增补，impl 评审 R4）：① recover 对「candidate 缺失」（候选已被上游回收等）的 ci-wait run 按 agent-interrupted 收线——计划未列，实装补入（合理防御）；② T6 自愈判定正则取 `/non-fast-forward|rejected|fetch first/i.test(stderr+stdout+message)`——比本计划字面宽（多 fetch first 与 e.message 两个来源），方向无害（超集 = 更保守的自愈触发面，runner-git fixture 亲证双形态均含 rejected）。

验证：`node --test test/runner.test.mjs`——新增用例见 T5。

### T4 host：接线 recover

文件：`src/host.mjs`

Step：`buildRuntime` 内 `makeRunner(...)` 之后、return 之前加（评审 R2-1 修法：recover 已在 T3 步8 导出，这里**不用可选链**——未导出是计划错误应显式炸；日志通道 `ctx.logger ?? console`，host.mjs:274 同款先例，`log` 在 buildRuntime 作用域不存在，可选链不防未声明标识符）：

```js
const recovered = runner.recover();
if (recovered.resumed || recovered.interrupted) {
  (ctx.logger ?? console).info?.("[dsh-l] runner.recover", `resumed=${recovered.resumed} interrupted=${recovered.interrupted}`);
}
```

（评审 R2 第2项-1：日志方法用 `.info?.()` 照抄 host.mjs:274 先例——仓内 logger 用法只有 `.warn?.()`/`.info?.()`，`.log` 零先例且结构化 logger 可能无此方法，TypeError 恰在「有孤儿被恢复」主场景触发。）

验证（评审 R2-1c + 第2项-2/-3）：`node --test test/host-smoke.test.mjs` 全绿；**新增**冒烟断言钉在 **recover 的同步返回计数**上——`assert.equal(recovered.resumed, 1)`（resume() :242 同步返回 `{run}` 是先例；**不做异步状态断言**：buildRuntime 硬配 provider:github 不可注入，恢复首拍 getCheckRuns 会走真 fetch 违反「测试不真 clone 不真开网」，且恢复循环 fire-and-forget、`finally restore()` 还原 DSH_L_DATA 后尾写 persist 有 unhandled rejection 竞态）。预置方式：setupEnv 的 `DSH_L_DATA` 已指临时目录，**buildRuntime 之前**向同一路径写一个含 ci-wait+sha run 的 store.json（createStore 同路径打开），`rt.store` 返回面复核（host-smoke:119 有用法先例）。

### T5 runner 测试：recover 三态 + 分支自愈

文件：`test/runner.test.mjs`

Step（复用现有 fakeStore/fakeWorld 手法）：
1. **ci-wait 绿**：store 预置 run `{status:"ci-wait", sha:"s1", rounds:1, pr:{number:5,...}}`；provider.getCheckRuns 返回 success；`runner.recover()` → `resumed:1`；等 setImmediate 落定 → run.status==="review"、candidate.stage==="review"（**不断言 delivery.ci**——正常 drive 成功路径不写该字段（runner.mjs:198-202），CI 徽标由 handlers 对账回填，评审 R2-3 已采纳）。T3 步2 恢复终态同样删 `setDelivery(key,{ci:"success"})`，与 drive 成功路径逐写一致。
2. **ci-wait 红→回炉**：getCheckRuns 第一轮 failure、第二轮 success；run.ci.log 预置 "boom"；recover 后 createTurn 被调（world 计数 +1）且 prompt 含 "上一轮 CI 没过"（world.log 断言）；最终 review、rounds=2。
3. **building → interrupted**：run `{status:"building"}` → recover 返回 `interrupted:1`，run.status==="failed"、error==="agent-interrupted"。
4. **分支自愈**：drive 正常用例中让 `git push -u origin` 第一次抛错（stderr 含 "non-fast-forward"）、分支为 `dsh-l/issue-7`，execFile stub 记录命令序列 → 断言第二次 push 前出现了 `push origin --delete dsh-l/issue-7`，最终 PR 打开成功；非 `dsh-l/` 前缀分支不自愈（照旧抛）。
5. **无 sha ci-wait 存量收线**（评审 R2-3#2）：store 预置 run `{status:"ci-wait", rounds:1, pr:null}`（无 sha 字段）→ `runner.recover()` 返回 `interrupted:1`（无 sha 分支计入 interrupted，评审 R2-3#3）；run.status==="failed"、error==="agent-interrupted"、candidate.stage==="building" 且 stage note 为「宿主重启打断了它的执行…」、**不 emit**（world/emit 桩零调用）。

验证：`node --test test/runner.test.mjs` 全绿，计数 +5。

### T6 分支自愈实现

文件：`src/loop/runner.mjs`

Step：**openPr 内 push 处（runner.mjs:90，`push -u` 全仓唯一）**包一层——评审 R3-4：R2 场景只打在首推（自愈发生在 pr create 之前，不触碰 run.pr 状态机 :180；续轮同 attempt 必 fast-forward，不包合理）。`sh("git", ["push", "-u", "origin", branch], dir)` 捕获错误，若 `/non-fast-forward|rejected/i.test(stderr+stdout)`（真 git 双形态 "(non-fast-forward)"/"(fetch first)" 均含 rejected，runner-git.test fixture 亲证）且 `branch.startsWith("dsh-l/")`：
1. `log(run.id, "branch.reclaimed", branch + "（远端是上一轮遗留，收回重推）")`；
2. `sh(ghBin 无关) git push origin --delete <branch>`（失败不炸——远端可能已没了）；
3. 重试同一条 push 一次；再失败照旧抛。
非 dsh-l 前缀：原样抛。

验证：T5 用例 4 红→绿。

### T7 handlers：agentTruthAcked 单向闩

文件：`src/handlers.mjs` + `test/handlers.test.mjs`

Step：
1. putSettings 的键校验区（noticeLang 之前）加：

```js
      if (body && body.agentTruthAcked === true) {
        patch.agentTruthAcked = true;   // 单向闩：只进不退（§23 D80 知情确认一次性）
      }
```

2. 测试追加：`putSettings({agentTruthAcked: true})` → 返回 settings 里 `agentTruthAcked === true`（**只加这一个 test()**；空补丁守卫 "invalid settings" 已有 handlers.test.mjs:175 用例不另计数——可同用例内附带断言，评审 R2-3#4 与 348 口径对齐）。

验证：`node --test test/handlers.test.mjs` 全绿。

### T8 词典 + i18n 白名单

文件：`src/client/locale/zh-CN.mjs`、`en.mjs`、`test/i18n.test.mjs`

Step：
1. zh `errors.codes` 只追加 `"agent-interrupted": "宿主重启打断了它的会话，点再试一次接着来"`（与 T3 无 sha/building 分支的 stage note 各自独立成面——run.error 走 errors.codes 词典展示，stage note 走清单行，不必同句，评审 R2-3#4）。**不加 `stale-remote-branch`**（评审 R2-4 定案）——双字典 + i18n 白名单三处同步只动这一个码。
2. en 对应句。
3. i18n 白名单数组同步。

验证：`node --test test/i18n.test.mjs test/locale-parity.test.mjs` 全绿。

### T9 收尾：全量 + 构建 + 提交 + 推送

Step：
1. `npm run build` exit 0；lib 与源码同指纹（R5 仓约「build 先于 test」，评审 R1-3 已采纳改序）。
2. `set -o pipefail; nice -n 19 ionice -c3 npm test 2>&1 | grep -E '^ℹ|^✖' | head -20` → exit 0，`ℹ pass 351`、`ℹ fail 0`（基线 342 + T1 store 1 + T5 runner 6 + T7 handlers 1 + T4 冒烟⑪ 1 = 9。计数沿革：R1-4 初判 349 含重复 → R2 自纠 348 → R2-3#2 用例5 → 执行期补计冒烟⑪ 350 → impl 评审 R3 增非前缀负例 351——口径以 351 为准）。
3. `git add -A && git commit && git push origin main`（pre-commit 全量再绿一次）。
4. 更新 `docs/design-v2.md` §23 落地注记追加一行（恢复语义 + 自愈语义）。

验证：push 成功输出 `main -> main`。

## 执行纪律

- 开工前批判性复查本计划；发现缺项/矛盾/验证命令无效先修计划再动手。
- 按任务顺序执行；每任务跑自己的验证；不无声跳步。
- 阻塞或计划与仓库现实不符（如 store 无 `listRuns` 且补法有争议）——停下来说明，不猜。
- 当前在 main：**已获主人预先批准**（本会话惯例），无需再问。
- 全部完成后运行最终验证并输出修改摘要。

## 最终验证

1. `set -o pipefail; nice -n 19 ionice -c3 npm test 2>&1 | grep -E '^ℹ|^✖' | head -20` → exit 0、fail 0、pass = **351**（逐任务 N：T1 +1、T5 +6、T7 +1、T4 冒烟⑪ +1）。
2. `npm run build` exit 0。
3. `git status --short` 干净；`git log origin/main..HEAD` 为空（已推送）。
