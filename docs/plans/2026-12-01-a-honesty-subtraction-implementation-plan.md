# A 诚实减法 实施计划

## 目标

- 把 dsh-l 的界面改成只展示今天能兑现的东西：撤「做完问我」与档位选择器、删「交付了」、连接状态卡只在坏时出现、设置只剩通知 + 开工对话。
- 让「没有 PR 就没有交付」在本计划能兑现的范围成为机器判据：**手动路径关闭**（「交付了」按钮与 `POST /dsh-l/work/deliver` 删除；`/candidate/stage` 拒绝 `shipped`）+ **存量一次性回滚**（store v3→v4，无 PR 的 shipped 回「等你定」）。引擎路径（`src/engine/engine.mjs` `stageOf`：run `succeeded` 即写 `shipped`，`setDelivery` 只在输出解析出 PR 链接时才落）在 D75 冻结期内不动，它的不变量留 G-0 收口——本计划不宣称「引擎也不会假绿」。
- 不改引擎内核、不动 store 里其余键与路由（D75 / D76）。

## 架构快照

- 客户端（Shadow DOM 原生 DOM）：`nextRows.mjs` 的 `renderStartControl` 瘦成「开始 + 目录行」；`actions.mjs` 的 `openSettings` 重写为「通知 + 更多设置（开工对话）」；`workbench.mjs` 的连接卡挂载加健康判定、CSS 数组加设置面板规则；`rolesTab.mjs` 整文件删除。
- 宿主：`handlers.mjs` 删 `postWorkDeliver`、`MANUAL_STAGES` 去 `shipped`；`host.mjs` 删 `/dsh-l/work/deliver` 路由；`store.mjs` 加 v4 迁移块并把 v3 块的条件从 `!== 3` 改成 `< 3`（否则 v4 档每次打开都被降回 v3）。
- 文案：zh-CN / en 双字典删死键、改白话（见各任务的键表）；`locale-parity` 与 `i18n 消费键守护`两个测试是闸。

## 全局约束

- 零运行时依赖（devDeps 仅 esbuild）；UI 改动先 `npm run build` 再全量 `npm test`；提交前显式退出码双 0；`lib/client.js` + `lib/host.js` 随源码同 commit 入库（仓约 AGENTS.md）。
- 全部 UI 文案走 zh-CN / en 双字典；`t("…")` 只允许静态字面量键（i18n 消费键守护）。
- 设计纪律（DESIGN.md）：不硬编码浅色底值（canvas / canvastext / color-mix）；主 CTA 是唯一反色元素；不声明 font-family；新增动效引 `--dshl-*` token 并成对给 `prefers-reduced-motion`。
- design-lint（test/design-lint.test.mjs）：非 workbench 组件不得内联 `min-height` < 36px、不得内联 `font-size:14px`、`const a =` 只允许 deps 注入形态、不得出现 `crimson` / `checkboxEls`。
- 宿主红线：活宿主 `127.0.0.1:3080` 只许 GET；探针不得点任何写操作；重启用 `dshm_restart`（须主人同意，且是当轮最后一个动作）。
- 基线：HEAD `ca12d27`；`grep -c '^test(' test/*.mjs` 合计 481；构建指纹 `8920520db06f`。

## 输入工件

- `docs/adr/0004-pr-is-the-gate.md`（D67 / D69 的出处）
- `docs/design-v2.md` §22（D66–D77）
- `GLOSSARY.md`、`PRODUCT.md`（已随同日 grill 改定，本计划不再动）

## 文件结构与职责

- Modify: `src/client/components/nextRows.mjs`（`renderStartControl` 重写、`renderDecideDetail` 调用点、`renderSessionDetail` 去「交付了」）
- Modify: `src/client/components/actions.mjs`（`openSettings` 重写、`header` 钩子调用点、删 `renderRolesTab` import）
- Delete: `src/client/components/rolesTab.mjs`
- Modify: `src/client/components/workbench.mjs`（连接卡挂载条件；`CSS` 数组加设置面板规则）
- Modify: `src/client/api.mjs`（删 `workDeliver`）
- Modify: `src/client/locale/zh-CN.mjs`、`src/client/locale/en.mjs`
- Modify: `src/handlers.mjs`（删 `postWorkDeliver`；`MANUAL_STAGES`）
- Modify: `src/host.mjs`（删路由）
- Modify: `src/store.mjs`（`version` 4；v3 块条件；v4 迁移块）
- Test: `test/client-render.test.mjs`、`test/handlers.test.mjs`、`test/store.test.mjs`
- Build: `lib/client.js`、`lib/host.js`（`npm run build` 产物）

## 任务清单

### Task 0: 基线核验

- 目标：记下改动前的测试数与构建指纹，后面每个任务的计数都从这里加。
- 涉及文件：无（只读）。
- 接口契约：Consumes 无；Produces 基线数字（全量通过数、指纹）。
- 验证范围：`npm test` 退出码 0，日志末行记下 `pass` 数。

- [ ] Step 1: 资源门禁
- Run: `bash /home/ubuntu/workspace/01_docs/agent-ops/tools/resource-gate.sh`
- Expected: `✓ 资源门禁通过`，退出码 0。不过就等待，不得杀进程。
- [ ] Step 2: 依赖在位
- Run: `cd /home/ubuntu/workspace/dsh-l && test -d node_modules && test -f node_modules/esbuild/package.json && echo deps-ok`
- Expected: `deps-ok`
- [ ] Step 3: 全量基线
- Run: `cd /home/ubuntu/workspace/dsh-l && nice -n 19 ionice -c3 npm test > /tmp/dshl-a-baseline.log 2>&1; echo "exit=$?" >> /tmp/dshl-a-baseline.log; tail -n 12 /tmp/dshl-a-baseline.log`
- Expected: `exit=0`；`ℹ pass` 行的数字记为 `BASE`（按 grep 计数应为 481 上下；以实测为准）。
- [ ] Step 4: 线上指纹
- Run: `curl -s http://127.0.0.1:3080/dsh-l/health`
- Expected: `"build":"8920520db06f"`（Task 6 之前线上不变）。

### Task 1: 撤「做完问我」与档位选择器

- 目标：行上只剩「开始」＝我来做；没有 ▾、没有就地两问、不读写 `settings.autonomy`。
- 涉及文件：`src/client/components/nextRows.mjs`（`renderStartControl` 整函数替换；`renderDecideDetail` 里 `detail.append(decide, startCtl.dir, startCtl.ask)` 一行）、两份 locale（`next.start` 键组）。
- 接口契约：Consumes `ctx.startWork`、`ctx.settings.workDirs`、`ctx.paths.workspacesDir`、`api.workspaceStatus`（均为现有）；Produces `renderStartControl` 返回 `{ split, dir }`（`ask` 字段删除）。
- 验证范围：`node --test test/client-render.test.mjs` 绿；全量 `npm test` 绿。

- [ ] Step 1: 改测试——用下面的整段替换现有用例「nextRows「开始 │ … ▾」：没选档位时第二格写「还没选…」…（design-v2 §21 D12、D20–D23）」（从其 `test(` 行到收尾的 `});`，位于「startWork 钩子」用例之后）

```js
test("nextRows「开始」（design-v2 §22 D66）：行上只有一个「开始」＝我来做，点即走 startWork 并写「已开工，对话在侧栏打开」；没有 ▾、没有就地两问、不读写 settings.autonomy；PR 行同样；目录行：没记住→「还没选」块，记住了→目录名；登记进 DETAIL_RENDERERS", async () => {
  const { renderDecideDetail, nextDetail } = await import("../src/client/components/nextRows.mjs");
  const calls = [];
  const started = [];
  const api = {
    putSettings: async (patch) => { calls.push(["putSettings", patch]); return {}; },
    runStart: async (...args) => { calls.push(["runStart", ...args]); return { runId: "run-1" }; },
  };
  const mkCtx = (workDirs = {}) => ({ t, api, lang: "zh-CN", runs: [], nowMs: 0, settings: { autonomy: "ask", workDirs }, paths: { workspacesDir: "/w" }, view: { reload: async () => {} }, openWorkSession: () => true, startWork: async (c, o) => { started.push([c.key, o.lang, o.pick]); return { ok: true, sessionId: "dsh-l:work-1", reused: false }; } });
  const mk = (over = {}) => ({ key: "o/r#issue#3", repo: "o/r", type: "issue", number: 3, title: "t", url: "u", stage: "triaged", triage: { validity: "high", urgency: "P1", action: "start", reason: "r" }, history: [], ...over });
  const button = (root, label) => find(root, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === label)[0];
  const settle = () => new Promise((r) => setTimeout(r, 5));
  // 全局档位设成 ask 也不再出现「做完问我」：只有一个开始
  const d1 = new FakeElement("div");
  renderDecideDetail(d1, { kind: "decide", candidate: mk(), run: null }, mkCtx());
  assert.equal(byClass(d1, "nxsplit2").length, 0, "没有 ▾ 第二格");
  assert.equal(byClass(d1, "nxask").length, 0, "没有就地两问");
  assert.equal(find(d1, (n) => n.type === "radio").length, 0, "没有任何单选");
  assert.ok(byClass(d1, "nxdirbox")[0] && byClass(d1, "nxdirbox")[0].textContent.includes(t("next.dir.unset")), "没记住目录：目录行是「还没选」块");
  click(button(d1, "开始"));
  await settle();
  assert.deepEqual(started, [["o/r#issue#3", "zh-CN", undefined]], "点开始即我来做：走 startWork");
  assert.deepEqual(calls, [], "不写全局档位、不建执行");
  assert.ok(byClass(d1, "nxoutcome")[0].textContent.includes(t("next.start.started")), "写「已开工，对话在侧栏打开」");
  assert.equal(button(d1, "先放着"), undefined, "开工后这一行不再有先放着");
  assert.equal(button(d1, "开始"), undefined, "也不再有开始");
  // 记住了目录：目录行写目录名（探测桩给存在）
  const status = { exists: true, isRepo: true, dirty: false, branch: null, workspaceTitle: null };
  const api2 = { ...api, workspaceStatus: async () => status };
  const d3 = new FakeElement("div");
  renderDecideDetail(d3, { kind: "decide", candidate: mk(), run: null }, { ...mkCtx({ "o/r": "/home/u/proj/o-r" }), api: api2 });
  await settle();
  assert.ok(byClass(d3, "nxdir")[0].textContent.includes("o-r"), "目录行写目录名：" + (byClass(d3, "nxdir")[0]?.textContent ?? ""));
  // PR 行一样：只有开始，也走我来做
  const d4 = new FakeElement("div");
  renderDecideDetail(d4, { kind: "decide", candidate: mk({ key: "o/r#pull#5", type: "pull" }), run: null }, mkCtx());
  assert.equal(byClass(d4, "nxsplit2").length, 0, "PR 行也没有第二格");
  click(button(d4, "开始"));
  await settle();
  assert.equal(started.at(-1)[0], "o/r#pull#5", "PR 也走我来做");
  assert.equal(calls.length, 0, "PR 不写全局档位");
});
```

- [ ] Step 2: 改四个会受影响的既有用例（逐处「原文 → 替换」；评审 R1-1）
  - **(a)** 用例「workbench 等你定的行走新展开区：…（design-v2 §21 D9、D11、D12、D17，A1 第二批接线）」：
    - `apiStub.state()` 里 `settings: { intervalMinutes: 0, autonomy: "ask", workDirs: {} }` → `settings: { intervalMinutes: 0, autonomy: "ask", workDirs: { "o/r": "/w/o-r" } }`
    - 桩行 `runStart: async (...args) => { calls.push(["runStart", ...args]); return { runId: "run-1" }; },` → `workStart: async (...args) => { calls.push(["workStart", ...args]); return { ok: true, sessionId: "work-1", reused: false }; },` 并在其后追加 `workspaceStatus: async () => ({ exists: true, isRepo: true, dirty: false, branch: null, workspaceTitle: null }),`
    - `assert.deepEqual(buttons.slice(0, 4), ["开始", "它做完问我 ▾", "先放着", "不做"], "分开的按钮读的是全局档位 settings.autonomy");` → `assert.deepEqual(buttons.slice(0, 3), ["开始", "先放着", "不做"], "只有一个开始（D66）");`
    - `assert.equal(byClass(detail, "nxdir")[0].textContent, "在一份独立拷贝里改，不动你的目录 ›", "目录行读的是 state.paths");` → `await settle();   // 目录行的探测是异步的，等它落` 换行后 `assert.ok(byClass(detail, "nxdir")[0].textContent.includes("o-r"), "目录行写记住的目录名（D17）");`
    - `assert.deepEqual(calls, [["runStart", "o/r#issue#1", ""]], "它做完问我：点开始调 run/start");` → `assert.deepEqual(calls, [["workStart", "o/r#issue#1", "/w/o-r", false, "zh-CN"]], "点开始走我来做：work/start（D66）");`
  - **(b)** 用例「nextRows 目录行（design-v2 §21 D17）：它做完问我写「在一份独立拷贝里改，不动你的目录 ›」，点开才出完整路径；…」：标题删去「它做完问我写「在一份独立拷贝里改，不动你的目录 ›」，点开才出完整路径；」一节；d1 段（从注释 `// 它做完问我：独立拷贝` 到 `assert.equal(picks.length, 0, "独立拷贝不用选");`）整段替换为

```js
  // 没记住目录：「还没选」块（它做的独立拷贝行随 D66 撤下）
  const d1 = new FakeElement("div");
  renderDecideDetail(d1, { kind: "decide", candidate: mk(), run: null }, mkCtx());
  assert.ok(byClass(d1, "nxdirbox")[0] && byClass(d1, "nxdirbox")[0].textContent.includes(t("next.dir.unset")), "没记住目录：目录行是「还没选」块");
  assert.equal(byClass(d1, "nxdirfull").length, 0, "完整路径不直接出现");
  assert.equal(picks.length, 0, "什么都没选");
```

    d2 段（我来做）不动。
  - **(c)** 用例「焦点与朗读区（design-v2 §21 补充 A-7）…」：开头加 `const { installActions } = await import("../src/client/components/actions.mjs");`；`apiStub` 加 (a) 同款 `workStart` 与 `workspaceStatus` 两桩，`settings` 加 `workDirs: { "o/r": "/w/o-r" }`；`mountWorkbench(shadow, { getLang: () => "zh-CN", build: "t", deps: { api: apiStub } })` → `mountWorkbench(shadow, { getLang: () => "zh-CN", build: "t", deps: { api: apiStub }, extend: installActions({ getLang: () => "zh-CN", openWorkSession: () => true, pickDirectory: null, sessionsFeed: () => [], deps: { api: apiStub } }) })`；`assert.deepEqual(calls, [["runStart", "o/r#issue#1", ""]], "它做完问我：点开始调 run/start");` → `assert.deepEqual(calls, [["workStart", "o/r#issue#1", "/w/o-r", false, "zh-CN"]], "点开始走我来做：work/start（D66）");`；其后 `announce.done` 的断言不动（Step 3 的 `finish()` 播报）。
  - **(d)** 用例「朗读区逐动作（design-v2 §21 补充 A-7；D44）…」：ctx 工厂里 `startWork: async () => undefined` → `startWork: async () => ({ ok: true, sessionId: "s", reused: false })`；`assert.deepEqual(order.splice(0), ["reload", "announce:" + t("announce.done")], "开始（它做完问我）");` → `assert.deepEqual(order.splice(0), ["announce:" + t("announce.done")], "开始（我来做）：播报、不重绘（与会话打开并行）");`。
- Run: `cd /home/ubuntu/workspace/dsh-l && node --test test/client-render.test.mjs 2>&1 | grep -E '^ℹ (tests|pass|fail)|^✖ [^f]' | head -20`
- Expected: `ℹ fail 5`，恰为五处：新 D66 用例（`.nxsplit2` 处）、(a)（按钮列表处）、(b)（旧 ask 分支给 `nxdir` 不给 `nxdirbox`）、(c)（`workStart` 断言处）、(d)（`order` 处）；多一处少一处都是夹具错，先停下核对。
- [ ] Step 3: 用下面的整段替换 `src/client/components/nextRows.mjs` 里的 `renderStartControl`（从注释行 `// ── 「开始 │ … ▾」与就地两问（design-v2 §21 D12、D20–D23） ──` 起，到函数收尾的 `return { split, ask, dir };\n}` 止；`runDirName` 若此后无人引用，保留不删——G 还用它）

```js
// ── 「开始」与目录行（design-v2 §22 D66：做完问我与档位选择器撤下，只剩我来做；「它做」随 G 带着 PR 回来）──
// 点开始 = 我来做，走 installActions 的钩子 ctx.startWork（Task 12）：按仓库记住的目录、首次弹选择器、托管克隆、
// 重试态 another、workspace-not-found 回落，全在那条路径里；这里不另写。settings.autonomy 键留在 store（D76），界面不再读写。
function renderStartControl(host, { c, ctx, onStarted }) {
  const { t, api, lang } = ctx;
  let outcome = null;
  let pick;                      // 这一次的目录去向：换了目录才有（D17）
  let dirOpen = false;           // 目录行点开没有
  let dirToken = 0;              // 目录探测的回合：晚到的结果不覆盖新状态
  const dir = el("div", "nxdirline");   // 目录行：开始按钮正下方一行
  const probeCache = new Map();  // 目录探测的结果（这一次展开期间有效）：点开目录行不重复探测
  const split = el("span", "split nxsplit");
  split.append(btn(t("next.start.go"), () => begin()));
  const begin = async () => {
    const r = await ctx.startWork(c, { t, view: ctx.view, lang, pick });   // 选择器被取消返回 undefined：什么都不做
    if (r === undefined) return;
    if (r?.ok && r.sessionId) {
      if (!r.reused && !ctx.openWorkSession?.(r.sessionId)) chip(host, t("work.openPending"));
      finish();
    } else if (r?.error) {
      const human = errorText(r.error, t);
      chip(host, t("work.startFailed") + (human ? "：" + human : " (" + r.error + ")"), true);
    }
  };
  // 开工之后：这一块换成一句结果；结果进朗读区（D44）。不重绘：会话在侧栏打开与这里并行，旧「我来做」路径就不重绘，保持。
  const finish = () => {
    const done = el("div", "nxoutcome nxacts");
    done.append(el("b", null, t("next.start.started")));
    outcome = done;
    onStarted(done);
    ctx.announce?.(t("announce.done"));
    draw();
  };
  // 目录行（D17）：开始按钮正下方一行，可点。我来做 → 你的目录，目录名加重，重名（两个监看仓的仓名一样）时直接出完整路径，
  // 点开是完整路径加「换个目录」。还没选、找不到了升级成带底色的块，点了沿用现有的选目录流程；
  // 不管它就点「开始」，仍由 startWork 那条路径兜底（首次弹选择器、目录没了回落）。
  const drawDir = () => {
    dir.innerHTML = "";
    if (outcome) return;
    const where = pick !== undefined ? pick : ctx.settings?.workDirs?.[c.repo];
    if (where === undefined) { dir.append(warnBox(t("next.dir.unset"), t("next.dir.unsetNote"))); return; }
    if (where === "managed") { dir.append(dirLine([el("span", null, t("next.dir.managed"))], () => {})); return; }
    if (where === null) { dir.append(dirLine([el("span", null, t("next.dir.local"))], () => {})); return; }
    if (probeCache.has(where)) { drawPlace(probeCache.get(where)); return; }
    const token = ++dirToken;
    api.workspaceStatus(where)
      .then((st) => { if (token !== dirToken) return; probeCache.set(where, st?.exists === true); dir.innerHTML = ""; drawPlace(probeCache.get(where)); })
      .catch(() => { if (token !== dirToken) return; probeCache.set(where, false); dir.innerHTML = ""; drawPlace(false); });
  };
  const drawPlace = (exists) => {
    if (outcome) return;
    const where = pick !== undefined ? pick : ctx.settings?.workDirs?.[c.repo];
    const sameName = (ctx.repos ?? []).filter((r) => r.split("/").pop() === c.repo.split("/").pop()).length > 1;
    if (typeof where !== "string" || !exists) { dir.append(warnBox(t("next.dir.gone"), t("next.dir.goneNote"))); return; }
    const full = where.replace(/\/+$/, "");
    const name = sameName ? full : full.split("/").pop();
    const [pre, post] = t("next.dir.in").split("{name}");
    dir.append(dirLine([el("span", null, pre), el("b", null, name), el("span", null, post)], () => { dirOpen = !dirOpen; drawDir(); }));
    if (dirOpen) {
      const opened = el("div", "nxdiropen");
      opened.append(el("code", "nxdirfull", full), btn(t("next.dir.change"), choose));
      dir.append(opened);
    }
  };
  const dirLine = (parts, onClick) => {
    const b = el("button", "nxdir");
    b.type = "button";
    b.append(...parts);
    b.onclick = onClick;
    return b;
  };
  const warnBox = (title, note) => {
    const b = el("button", "nxdirbox is-warn");
    b.type = "button";
    b.append(el("b", null, title), el("span", null, note));
    b.onclick = choose;
    return b;
  };
  const choose = async () => {   // 换目录：沿用现有的选目录流程；取消不改
    const chosen = await ctx.pickDir(c, { t, view: ctx.view });
    if (chosen === undefined) return;
    pick = chosen;
    dirOpen = false;
    drawDir();
  };
  const draw = () => { drawDir(); };
  draw();
  return { split, dir };
}
```

- 同文件 `renderDecideDetail` 里，把调用行

```js
  const startCtl = renderStartControl(decide, { c, ctx, go, onStarted: (node) => { detail.insertBefore(node, decide); decide.remove(); } });
```

改成

```js
  const startCtl = renderStartControl(decide, { c, ctx, onStarted: (node) => { detail.insertBefore(node, decide); decide.remove(); } });
```

把

```js
  detail.append(decide, startCtl.dir, startCtl.ask);
```

改成

```js
  detail.append(decide, startCtl.dir);
```

并把其上方注释行 `// 「开始 │ … ▾」与就地两问（D12、D20–D23）：开工之后这一块换成一句结果。` 改成 `// 「开始」（D66）：开工之后这一块换成一句结果。`
- Change: 删除 `who / asking / remember / second / ask / mode() / begin 的问路 / radioFor / q1 q2 / forget`；`renderStartControl` 返回值去掉 `ask`；调用点不再传 `go`。
- [ ] Step 4: 删 locale 死键——两份字典的 `next.start` 键组只留 `go` 与 `started`；`next.dir` 键组删 `copy`（只有撤掉的 ask 分支用它）。
  zh-CN 改为：`start: { go: "开始", started: "已开工，对话在侧栏打开" },`；en 改为：`start: { go: "Start", started: "Started — the conversation opens in the sidebar" },`。
- Run: `cd /home/ubuntu/workspace/dsh-l && node --test test/client-render.test.mjs test/i18n.test.mjs test/locale-parity.test.mjs 2>&1 | grep -E '^ℹ (tests|pass|fail)|^✖ [^f]' | head -20`
- Expected: `ℹ fail 0`。
- [ ] Step 5: 可选 checkpoint commit
- Run: `cd /home/ubuntu/workspace/dsh-l && git add -A src/client && git commit -q -m "feat(client): D66 撤做完问我与档位选择器——行上只剩开始=我来做" && git log --oneline -1`
- Expected: 新 commit 一行。

### Task 2: 删「交付了」

- 目标：界面、API、路由三处一起删；「更多」里只剩「不做了」。
- 涉及文件：`src/client/components/nextRows.mjs`（`renderSessionDetail`）、`src/client/api.mjs`、`src/handlers.mjs`（`postWorkDeliver`）、`src/host.mjs`（路由表）、两份 locale（`next.deliver`、`announce.deliver`）。
- 接口契约：Consumes 无；Produces 宿主不再有 `POST /dsh-l/work/deliver`。
- 验证范围：`node --test test/client-render.test.mjs test/handlers.test.mjs test/host-smoke.test.mjs` 绿。

- [ ] Step 1: 改测试（评审 R1-2 补两处）
  - 用例「nextRows 你在做：「打开对话」走 openWorkSession…（design-v2 §21 D5，A1 第一批）」里，删去这一行与其后紧跟的断言

```js
  click(button(detail, "交付了"));
  await settle();
  assert.deepEqual(calls, [["workDeliver", "o/r#issue#10", ""]]);
```

并把紧接着的 `assert.deepEqual(calls.slice(1), [...` 改成 `assert.deepEqual(calls, [["workEnd", "o/r#issue#10"], ["stage", "o/r#issue#10", "held", ""]], "先结束会话，再把阶段移到先不做的");`，删掉原「交付了」块留下的孤立 `await settle();`，再把该用例后段 `assert.equal(calls.length, 3, "结束失败后不再移阶段");` 改为 `2`（少一次 workDeliver）；桩里的 `workDeliver: async (...args) => { calls.push(["workDeliver", ...args]); return { ok: true }; },` 一行删除。再在 `click(button(detail, "打开对话"));` 之后加一行 `assert.equal(button(detail, "交付了"), undefined, "没有「交付了」（D67：没 PR 不算交付）");`
  - 用例（约 2048 行，含 `assert.deepEqual(buttons(detailOf("o/r#issue#5")), ["打开对话", "交付了", "不做了"], "你在做");`）里，该行改为 `assert.deepEqual(buttons(detailOf("o/r#issue#5")), ["打开对话", "不做了"], "你在做");`
  - 用例「朗读区逐动作（design-v2 §21 补充 A-7；D44）…」里：`mkApi` 工厂的 `workDeliver: async () => {}, ` 删除；从注释行 `// 你在做：交付了 / 不做了` 起的两段（`btn(render(session), t("next.deliver")).onclick(); await wait();` 与其 `assert.deepEqual(order.splice(0), ["reload", "announce:" + t("announce.deliver")], "交付了");`）删除，注释改为 `// 你在做：不做了`；末尾「十二个句子」的集合里去掉 `"announce.deliver",`（变成十一个）。
- 删除 `test/handlers.test.mjs` 里整个用例 `postWorkDeliver：无活跃会话 404 / 阶段不符 409 / 成功 G2 留痕 + shipped + history`（从其上方注释行 `// ---- 开工会话（Work Session）Task 13：确认交付（人工 G2 等价留痕） ----` 起到收尾 `});`）。
- Run: `cd /home/ubuntu/workspace/dsh-l && node --test test/client-render.test.mjs test/handlers.test.mjs 2>&1 | grep -E '^ℹ (tests|pass|fail)|^✖ [^f]' | head`
- Expected: `ℹ fail 2`（client-render：1909 用例「没有「交付了」」断言、2048 行按钮列表）。2855 用例在 Step 1 已删掉 deliver 两段，红阶段不再引用它、不会红。
- [ ] Step 2: 删实现
  - `src/client/components/nextRows.mjs` `renderSessionDetail`：删 `btn(t("next.deliver"), …)` 那一行，`moreActs` 只剩「不做了」；上方注释改成 `// 「更多」里一件事：「不做了」先结束会话（/dsh-l/work/end），再把阶段移到先不做的（/dsh-l/candidate/stage，held）——结束失败就停在第一步，错误行写人话。`
  - `src/client/api.mjs`：删 `workDeliver` 一行。
  - `src/handlers.mjs`：删 `postWorkDeliver` 整个方法（含其上注释行 `// ---- Task 13：确认交付…`）。
  - `src/host.mjs`：删 `"/dsh-l/work/deliver": { POST: handlers.postWorkDeliver },` 一行。
  - locale：删 `next.deliver` 键；`announce.deliver` 键；`errors.codes.deliver-requires-building` 键（只有被删的 `postWorkDeliver` 产它；`errors.codes.no-work-session` 留——`postWorkEnd` 还在用）。
- Run: `cd /home/ubuntu/workspace/dsh-l && node --test test/client-render.test.mjs test/handlers.test.mjs test/host-smoke.test.mjs test/i18n.test.mjs test/locale-parity.test.mjs 2>&1 | grep -E '^ℹ (tests|pass|fail)|^✖ [^f]' | head`
- Expected: `ℹ fail 0`。
- [ ] Step 3: 可选 checkpoint commit
- Run: `cd /home/ubuntu/workspace/dsh-l && git add -A src && git commit -q -m "feat: D67 删「交付了」——没 PR 不算交付" && git log --oneline -1`
- Expected: 新 commit 一行。

### Task 3: `shipped` 不变量（MANUAL_STAGES + store v4 迁移）

- 目标：手动阶段不再接受 `shipped`；旧档里无 PR 的 shipped 迁移回「等你定」并留痕（同时清掉挂在假交付上的 `release`——线上 0 条，顺手置空）。引擎写 `shipped` 的路径（`engine.mjs` `stageOf`）**不动**，留 G-0（D75）。
- 涉及文件：`src/handlers.mjs`（`MANUAL_STAGES`）、`src/store.mjs`（`version`、v3 块条件、v4 块）。
- 接口契约：Consumes `persist()`、`now()`（store.mjs 内已有，v3 块同位可用）；Produces store `version === 4`；历史事件名 `delivery.revoked`。
- 验证范围：`node --test test/store.test.mjs test/handlers.test.mjs` 绿。

- [ ] Step 1: 写失败测试——在 `test/store.test.mjs` 的用例「store v3 迁移（gh-as-source）…」之后追加

```js
test("store v4 迁移（一道闸，D67）：shipped 且 delivery.prUrl 缺失 → 回 triaged、G2 置空、留痕 delivery.revoked；有 prUrl 的原样保留；重开不再触发", () => {
  const dir = mkdtempSync(join(tmpdir(), "dsh-l-"));
  const p = join(dir, "v3.json");
  const base = (n, over = {}) => ({ repo: "o/r", type: "issue", number: n, title: "t", stage: "shipped", gates: { G1: { decision: "pass" }, G2: { decision: "pass", via: "workbench-ui" } }, history: [], delivery: null, release: null, ...over });
  writeFileSync(p, JSON.stringify({ version: 3, watch: { repos: [], updatedAt: "T" }, candidates: { a: base(1, { release: { confirmedAt: "2026-12-01T00:00:00Z" } }), b: base(2, { delivery: { prNumber: 9, prUrl: "https://github.com/o/r/pull/9", merged: false, mergedAt: null } }), c: base(3, { stage: "triaged" }) }, snapshots: {}, settings: {}, auth: {}, credential: {}, roles: {}, runs: {} }));
  const s = createStore({ filePath: p });
  const a = s.getCandidate("a");
  assert.equal(a.stage, "triaged", "无 PR 的 shipped 回「等你定」");
  assert.equal(a.gates.G2, null, "G2 记录撤回");
  assert.equal(a.release, null, "挂在假交付上的发版标记一并清掉");
  assert.ok(a.history.some((h) => h.event === "delivery.revoked"), "留痕 delivery.revoked");
  assert.equal(s.getCandidate("b").stage, "shipped", "有 PR 的原样保留");
  assert.equal(s.getCandidate("c").stage, "triaged", "非 shipped 不碰");
  const persisted = JSON.parse(readFileSync(p, "utf8"));
  assert.equal(persisted.version, 4);
  assert.equal(createStore({ filePath: p }).getCandidate("a").history.filter((h) => h.event === "delivery.revoked").length, 1, "重开不再追加");
});
```

并把同文件里三处 `version` 期望值改为 `4`——`assert.equal(persisted.version, 3);`（v3 用例内）、`assert.equal(doc.version, 3);   // v3（gh-as-source）…`、`assert.equal(JSON.parse(readFileSync(file, "utf8")).version, 3);`（二次打开幂等断言）。全量清点命令 `grep -n 'version, 3' test/store.test.mjs` 应恰命中这三行；以 `version: 3` 写入夹具的行（旧档输入）不改。
- 在 `test/handlers.test.mjs` 追加

```js
test("postStage 拒绝 shipped（D67：交付只能由 PR 证明，手动阶段不许写 shipped）", async () => {
  const store = openStore(); login(store); seed(store, 1);
  const h = makeHandlers({ store, provider: PROVIDER(), triage: noTriage });
  const r = await h.postStage({ key: "o/r#issue#1", stage: "shipped", note: "" });
  assert.equal(r.error, "invalid stage");
  assert.equal(store.getCandidate("o/r#issue#1").stage, "inbox", "阶段没动");
});
```

- Run: `cd /home/ubuntu/workspace/dsh-l && node --test test/store.test.mjs test/handlers.test.mjs 2>&1 | grep -E '^ℹ (tests|pass|fail)|^✖ [^f]' | head`
- Expected: `ℹ fail 4`（按用例数：v4 用例、postStage 用例、含 version 断言的两个既有用例——5 处断言分布在 2 个用例里；node --test 按用例计数）。
- [ ] Step 2: 改 `src/store.mjs`：`version: 3,` 改 `version: 4,`；v3 块的首行 `if (doc.version !== 3) {` 改成 `if (doc.version < 3) {`；在 v3 块收尾的 `}` 之后、`doc.runs ??= {};   // 评审 F4` 之前插入

```js
  // v4（一道闸，2026-12-01，ADR-0004 / design-v2 §22 D67）：没 PR 不算交付。stage 为 shipped 但 delivery.prUrl 缺失的候选
  // 回滚为 triaged（回「等你定」），G2 记录撤回并留痕；有 prUrl 的原样保留（合并 / 关闭由摄取时对账，handlers 摄取路径不变）。
  if (doc.version < 4) {
    doc.version = 4;
    for (const c of Object.values(doc.candidates)) {
      if (c.stage !== "shipped" || c.delivery?.prUrl) continue;
      c.stage = "triaged";
      if (c.gates) c.gates.G2 = null;
      c.release = null;   // 挂在假交付上的「确认已发版」一并清掉
      c.history ??= [];
      c.history.push({ at: now().toISOString(), event: "delivery.revoked", detail: "交付标记撤回：GitHub 上没有 PR" });
    }
    persist();   // 一次性、幂等；此后不再触发。
  }
```

- 改 `src/handlers.mjs`：`const MANUAL_STAGES = new Set(["inbox", "triaged", "gating", "shipped", "closed", "held"]);` 改成 `const MANUAL_STAGES = new Set(["inbox", "triaged", "gating", "closed", "held"]);   // D67：shipped 只能由 PR 证明，手动不许写`
- Run: `cd /home/ubuntu/workspace/dsh-l && node --test test/store.test.mjs test/handlers.test.mjs 2>&1 | grep -E '^ℹ (tests|pass|fail)|^✖ [^f]' | head`
- Expected: `ℹ fail 0`。
- [ ] Step 3: 可选 checkpoint commit
- Run: `cd /home/ubuntu/workspace/dsh-l && git add -A src test && git commit -q -m "feat(store): D67 没 PR 不算交付——v4 迁移回滚假 shipped，手动阶段拒绝 shipped" && git log --oneline -1`
- Expected: 新 commit 一行。

### Task 4: 连接状态卡只在坏时出现

- 目标：凭据健康时主屏没有连接卡（页头「已连接 iasiv5」就是状态）；不健康 / 限流 / 设备流进行中才挂紧凑卡。
- 涉及文件：`src/client/components/workbench.mjs`（挂载处）、`test/client-render.test.mjs`。
- 接口契约：Consumes `authInfo.gates.credentialOk`、`authInfo.credential.rateLimitedUntil`、`authInfo.device.phase`（state 现有字段）；Produces 无。
- 验证范围：新用例绿；全量绿。

- [ ] Step 1: 写失败测试——在 Task 1 改过的「workbench 等你定的行…」用例之后追加

```js
test("连接状态卡只在坏时出现（design-v2 §22 D71）：凭据健康 → 主屏没有 credCompact；credentialOk=false → 有；限流中 → 有", async () => {
  const { mountWorkbench } = await import("../src/client/components/workbench.mjs");
  const mount = async (gates, credential) => {
    const apiStub = {
      state: async () => ({ auth: { account: "iasiv5", login: "iasiv5", credential }, watch: { repos: ["o/r"] }, snapshots: { lastIngestAt: null, perRepo: {} }, settings: { workDirs: {} }, paths: { workspacesDir: "/w" }, candidates: [], runs: [], workflow: { templates: [] }, ingestLog: [] }),
      auth: async () => ({ gates, viewerLogin: "iasiv5", credential, install: { phase: "idle" }, device: { phase: "idle" } }),
      workSessions: async () => ({ items: [] }),
    };
    const shadow = (() => { const s = new FakeElement("shadow"); s.host = new FakeElement("host"); return s; })();
    mountWorkbench(shadow, { getLang: () => "zh-CN", build: "t", deps: { api: apiStub } });
    await new Promise((r) => setTimeout(r, 5));
    return find(shadow, (n) => typeof n.className === "string" && n.className.split(/\s+/).includes("credCompact")).length;
  };
  const okCred = { configured: true, healthy: true, verifiedAt: null, rateLimitedUntil: null };
  assert.equal(await mount({ ghInstalled: true, ghLogin: true, credentialOk: true }, okCred), 0, "健康：没有卡");
  assert.equal(await mount({ ghInstalled: true, ghLogin: true, credentialOk: false }, { ...okCred, healthy: false }), 1, "不健康：有卡");
  assert.equal(await mount({ ghInstalled: true, ghLogin: true, credentialOk: true }, { ...okCred, rateLimitedUntil: new Date(Date.now() + 3600_000).toISOString() }), 1, "限流：有卡");
});
```

- Run: `cd /home/ubuntu/workspace/dsh-l && node --test test/client-render.test.mjs 2>&1 | grep -E '^ℹ (tests|pass|fail)|^✖ [^f]' | head`
- Expected: `ℹ fail 1`（健康态现在也有卡，第一个断言得 1）。
- [ ] Step 2: 改 `src/client/components/workbench.mjs` 挂载处——把

```js
    credMount = el("div");
    intake.append(credMount);
    renderConnectionCard(credMount, { t, status: authInfo, mode: "compact", on: compactOn });
```

改成

```js
    // D71：凭据健康时什么都不挂——页头「已连接」就是状态；不健康 / 限流 / 设备流进行中才出紧凑卡。
    const credNow = authInfo?.credential ?? {};
    const limitedNow = credNow.rateLimitedUntil && new Date(credNow.rateLimitedUntil) > new Date();
    const deviceBusy = ["pending", "authorizing"].includes(authInfo?.device?.phase);
    credMount = el("div");
    if (authInfo?.gates?.credentialOk !== true || limitedNow || deviceBusy) {
      intake.append(credMount);
      renderConnectionCard(credMount, { t, status: authInfo, mode: "compact", on: compactOn });
    }
```

- Run: `cd /home/ubuntu/workspace/dsh-l && node --test test/client-render.test.mjs 2>&1 | grep -E '^ℹ (tests|pass|fail)|^✖ [^f]' | head`
- Expected: `ℹ fail 0`。
- [ ] Step 3: 可选 checkpoint commit
- Run: `cd /home/ubuntu/workspace/dsh-l && git add -A src test && git commit -q -m "feat(client): D71 连接状态卡只在坏时出现" && git log --oneline -1`
- Expected: 新 commit 一行。

### Task 5: 设置面板只剩通知 + 开工对话

- 目标：一屏、一组折叠：通知（飞书 webhook）+「更多设置 › 开工对话」（模型 / 预设 / 工具调用）+ 保存。档位、目录表、并发 / 保留 / 刷新 / 分诊模型、角色页全部撤出界面；`rolesTab.mjs` 删除。
- 涉及文件：`src/client/components/actions.mjs`（`openSettings` 整函数替换；`header` 钩子一行；第 7 行 import 删除）、`src/client/components/workbench.mjs`（`CSS` 数组）、Delete `src/client/components/rolesTab.mjs`、两份 locale、三处测试。
- 接口契约：Consumes `api.models()`（`{providers, hostDefault, presets}`）、`api.putFeishuWebhook`、`api.feishuTest`、`api.putSettings`、`logic.mjs` 的 `workSessionSettingsPatch`；Produces DOM 契约 `.settings` / `details.more` / `.setrow` / `.sethint` / `.save`。
- 验证范围：设置用例、i18n 守护、locale-parity、design-lint 全绿。

- [ ] Step 1: 删三处旧测试、改一处
  - 删除用例「rolesTab 对话框归位 Shadow DOM：新增角色弹层挂 container、canvas 语义底色（P0-5a）」整段。
  - 删除用例「角色创建向导：三步/预设起步/预填/保存/取消不落库（P2 Task 7）」整段。
  - 用例「设置面板文案全部走 i18n（P0-5b）…」里，把

```js
  for (const key of ["settings.concurrency", "settings.hostDefault", "settings.hostDefaultLoading", "settings.hostDefaultNone"]) {
```

改成

```js
  for (const key of ["settings2.more", "settings2.workTitle", "settings2.labelPolicy", "settings2.policyHint"]) {
```

  - 用下面整段替换用例「设置面板重做（design-v2 §21 补充 A-5）：首屏「放手到哪一步」三档…」

```js
test("设置面板（design-v2 §22 D72）：首屏只有通知（保存 / 发一条试试，测试前先保存）；「更多设置」折叠里只有「开工对话」三行（模型 / 预设 / 工具调用）；没有档位、目录表、数字输入、角色页；保存只写开工对话三键；焦点落在对话框", async () => {
  const { openSettings } = await import("../src/client/components/actions.mjs");
  const calls = [];
  const api = {
    models: async () => ({ providers: [{ provider: "prov", name: "P", models: [{ id: "glm-5", name: "GLM 5" }, { id: "glm-4", name: "GLM 4" }] }], hostDefault: { provider: "prov", model: "glm-4" }, presets: ["fast"] }),
    putSettings: async (patch) => { calls.push(["putSettings", patch]); return { ok: true }; },
    putFeishuWebhook: async (url) => { calls.push(["feishu.put", url]); return { ok: true }; },
    feishuTest: async () => { calls.push(["feishu.test"]); return { sent: true }; },
  };
  const t2 = (key) => key.split(".").reduce((o, k) => (o && typeof o === "object" ? o[k] : undefined), zhCN) ?? key;
  const current = { workSessionModel: null, workSessionPreset: null, workSessionApprovalPolicy: null };
  const mount = new FakeElement("div");
  let saved = 0;
  openSettings(mount, { t: t2, current, onSaved: () => { saved++; }, deps: { api } });
  await new Promise((r) => setTimeout(r, 5));   // 等 models 桩落进下拉
  const wait = () => new Promise((r) => setTimeout(r, 5));
  const byCls = (c) => find(mount, (n) => typeof n.className === "string" && n.className.split(/\s+/).includes(c));
  const btnByText = (root, text) => find(root, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === text)[0];
  const dlg = byCls("settings")[0];
  assert.ok(dlg, "对话框 .settings 在场");
  assert.equal(dlg.getAttribute("aria-label"), t2("settings.title"));
  assert.ok((dlg.focusCalls ?? 0) >= 1, "焦点落在对话框，不是 URL 输入框");
  // 撤出的东西都不在
  for (const cls of ["dialseg", "dirtable", "rolestab", "advanced"]) assert.equal(byCls(cls).length, 0, "没有 ." + cls);
  assert.equal(find(mount, (n) => n.type === "number").length, 0, "没有数字输入");
  assert.equal(find(mount, (n) => n.type === "radio").length, 0, "没有单选");
  // 首屏：通知
  const feishuInput = byCls("feishuinput")[0];
  assert.ok(feishuInput, "通知：webhook 输入在场");
  feishuInput.value = " https://hook.example/x ";
  btnByText(mount, t2("feishu.test")).onclick();
  await wait();
  assert.deepEqual(calls.find((x) => x[0] === "feishu.put"), ["feishu.put", "https://hook.example/x"], "测试前先保存（去首尾空白）");
  assert.ok(calls.some((x) => x[0] === "feishu.test"), "再发一条试试");
  // 更多设置：只有开工对话三行
  const more = byCls("more")[0];
  assert.ok(more && String(more.tagName).toUpperCase() === "DETAILS", "「更多设置」折叠在场");
  assert.equal(more.children[0].textContent, t2("settings2.more"));
  const rows = find(more, (n) => typeof n.className === "string" && n.className.split(/\s+/).includes("setrow"));
  assert.equal(rows.length, 3, "恰好三行");
  const labels = rows.map((r) => find(r, (n) => String(n.tagName).toUpperCase() === "LABEL")[0].textContent);
  assert.deepEqual(labels, [t2("settings2.labelModel"), t2("settings2.labelPreset"), t2("settings2.labelPolicy")], "模型 / 预设 / 工具调用");
  const sels = find(more, (n) => String(n.tagName).toUpperCase() === "SELECT");
  assert.deepEqual(sels.map((s) => s.getAttribute("aria-label")), [t2("settings2.workTitle") + " · " + t2("settings2.labelModel"), t2("settings2.workTitle") + " · " + t2("settings2.labelPreset"), t2("settings2.workTitle") + " · " + t2("settings2.labelPolicy")], "三个下拉的无障碍名带组名");
  assert.equal(find(sels[0], (n) => String(n.tagName).toUpperCase() === "OPTION").length, 3, "模型下拉装进了 seam 给的目录（跟随默认 + 两个模型）");
  assert.ok(byCls("sethint")[0] && byCls("sethint")[0].textContent === t2("settings2.policyHint"), "工具调用下面一句提示");
  // 改三项再保存（工具调用选「每次先问我」——不碰 never 的 window.confirm 二次确认路径，测试环境没有 window）
  sels[0].value = "prov\nglm-5";
  sels[1].value = "fast";
  sels[2].value = "ask";
  btnByText(mount, t2("settings.save")).onclick();
  await wait();
  const patch = calls.find((x) => x[0] === "putSettings")[1];
  assert.deepEqual(patch, { workSessionModel: { provider: "prov", model: "glm-5" }, workSessionPreset: "fast", workSessionApprovalPolicy: "ask" }, "保存只写开工对话三键");
  assert.equal(saved, 1, "保存成功 onSaved");
  assert.equal(mount.children.length, 0, "保存成功关面板");
});
```
- Run: `cd /home/ubuntu/workspace/dsh-l && node --test test/client-render.test.mjs 2>&1 | grep -E '^ℹ (tests|pass|fail)|^✖ [^f]' | head`
- Expected: `ℹ fail` ≥ 1（新用例在 `.settings` 在场处红）。
- [ ] Step 2: 用下面整段替换 `src/client/components/actions.mjs` 的 `openSettings`（从其上方注释块 `// 设置面板（design-v2 §21 补充 A-5，D24）…` 起到函数收尾 `feishuInput.focus();\n}` 止）

```js
// 设置面板（design-v2 §22 D72）：只放要主人拍板的事。首屏「通知」（飞书 webhook：保存 / 发一条试试，测试前自动保存——评审 Q5-C）；
// 「更多设置」折叠里只有一组「开工对话」——点「我来做」时开的那个对话用哪个模型 / 预设 / 工具调用怎么审批；底部一个「保存」。
// 档位选择器（D66）、目录表、并发 / 保留天数 / 刷新间隔 / 分诊模型、角色页全部撤出界面；store 键与路由不动（D75 / D76）。
// deps.api 是 seam（design-lint R4）：models / putSettings / 飞书都从它取。
export function openSettings(shadow, { t, current = {}, onSaved, deps = {} } = {}) {
  const a = deps.api ?? api;
  current = current ?? {};
  const overlay = document.createElement("div");
  overlay.className = "settingsoverlay";
  const dialog = document.createElement("div");
  dialog.className = "settings";
  dialog.setAttribute("role", "dialog");
  dialog.setAttribute("aria-label", t("settings.title"));
  dialog.tabIndex = -1;
  const title = document.createElement("h3");
  title.textContent = t("settings.title");
  const err = document.createElement("div");
  err.className = "settingserr";
  const close = () => overlay.remove();
  const group = (heading) => {
    const s = document.createElement("section");
    s.className = "setgroup";
    if (heading) { const h = document.createElement("h4"); h.textContent = heading; s.append(h); }
    return s;
  };
  const row = (labelText, control, hint = null, id = null) => {
    const r = document.createElement("div");
    r.className = "setrow";
    const l = document.createElement("label");
    l.textContent = labelText;
    if (id) { l.htmlFor = id; control.id = id; }
    r.append(l, control);
    if (hint) { const h = document.createElement("p"); h.className = "sethint"; h.textContent = hint; r.append(h); }
    return r;
  };
  dialog.append(title);

  // ── 首屏：通知 ──
  const notify = group(t("settings2.notifyTitle"));
  const feishuInput = document.createElement("input");
  feishuInput.className = "feishuinput";
  feishuInput.type = "url";
  feishuInput.placeholder = "https://open.feishu.cn/open-apis/bot/v2/hook/…";
  feishuInput.setAttribute("aria-label", t("feishu.url"));
  const feishuMsg = document.createElement("span");
  feishuMsg.className = "feishumsg";
  const feishuSave = async () => { await a.putFeishuWebhook(feishuInput.value.trim()); feishuMsg.textContent = t("feishu.saveOk"); };
  const feishuRow = document.createElement("div");
  feishuRow.className = "feishurow";
  feishuRow.append(
    btn(t("feishu.save"), async () => { feishuMsg.textContent = ""; try { await feishuSave(); } catch (e) { feishuMsg.textContent = e.message; } }),
    btn(t("feishu.test"), async () => {
      feishuMsg.textContent = "";
      try { await feishuSave(); } catch (e) { feishuMsg.textContent = e.message; return; }
      try { const r = await a.feishuTest(); feishuMsg.textContent = r.sent ? t("feishu.testOk") : t("feishu.testFail"); } catch (e) { feishuMsg.textContent = e.message; }
    }),
    feishuMsg,
  );
  notify.append(feishuInput, feishuRow);
  dialog.append(notify);

  // ── 更多设置 › 开工对话 ──
  const more = document.createElement("details");
  more.className = "more";
  const moreSum = document.createElement("summary");
  moreSum.textContent = t("settings2.more");
  more.append(moreSum);
  const work = group(t("settings2.workTitle"));
  const workSub = document.createElement("p");
  workSub.className = "setsub";
  workSub.textContent = t("settings2.workSub");
  work.append(workSub);
  // 模型下拉：跟随默认（括号里写默认是谁）+ 目录分组 + 目录外回落项。
  const valueOf = (sel) => (sel ? sel.provider + "\n" + sel.model : "");
  const makeModelSelect = (ariaLabel, initial) => {
    const s = document.createElement("select");
    s.setAttribute("aria-label", ariaLabel);
    const fill = (providers, hostDefault) => {
      s.innerHTML = "";
      const follow = document.createElement("option");
      follow.value = "";
      follow.textContent = t("settings.followDefault") + "（" + (hostDefault ? hostDefault.provider + " / " + hostDefault.model : "—") + "）";
      s.append(follow);
      let listed = false;
      for (const p of providers) {
        if (!p.models?.length) continue;   // 宿主目录里的空分组不渲染
        const og = document.createElement("optgroup");
        og.label = p.name || p.provider;
        for (const m of p.models) {
          const o = document.createElement("option");
          o.value = p.provider + "\n" + m.id;
          o.textContent = m.name || m.id;
          if (initial && p.provider === initial.provider && m.id === initial.model) listed = true;
          og.append(o);
        }
        s.append(og);
      }
      if (initial && !listed) {
        const o = document.createElement("option");
        o.value = valueOf(initial);
        o.textContent = initial.provider + " / " + initial.model + " " + t("settings.notInCatalog");
        s.append(o);
      }
      s.value = valueOf(initial);
    };
    fill([], null);
    return { select: s, fill };
  };
  // 三个下拉的无障碍名带组名（静态字面量键——动态拼接会撞 i18n 前缀白名单守护）
  const modelObj = makeModelSelect(t("settings2.workTitle") + " · " + t("settings2.labelModel"), current.workSessionModel ?? null);
  const presetSel = document.createElement("select");
  presetSel.setAttribute("aria-label", t("settings2.workTitle") + " · " + t("settings2.labelPreset"));
  const fillPresets = (presets, currentPreset) => {
    presetSel.innerHTML = "";
    const follow = document.createElement("option");
    follow.value = "";
    follow.textContent = t("settings.followDefault");
    presetSel.append(follow);
    for (const p of presets) { const o = document.createElement("option"); o.value = p; o.textContent = p; presetSel.append(o); }
    if (currentPreset && !presets.includes(currentPreset)) {
      const o = document.createElement("option");
      o.value = currentPreset;
      o.textContent = currentPreset + " " + t("settings.notInCatalog");
      presetSel.append(o);
    }
    presetSel.value = currentPreset ?? "";
  };
  fillPresets([], current.workSessionPreset ?? null);
  const policySel = sel([
    ["", t("settings.followDefault")],
    ["ask", t("settings.policyAsk")],
    ["never", t("settings.policyNever")],
  ], current.workSessionApprovalPolicy ?? "");
  policySel.setAttribute("aria-label", t("settings2.workTitle") + " · " + t("settings2.labelPolicy"));
  work.append(
    row(t("settings2.labelModel"), modelObj.select, null, "dshl-work-model"),
    row(t("settings2.labelPreset"), presetSel, null, "dshl-work-preset"),
    row(t("settings2.labelPolicy"), policySel, t("settings2.policyHint"), "dshl-work-policy"),
  );
  more.append(work);
  dialog.append(more, err);

  // 保存：开工对话三键，同一份 putSettings；'never' 二次确认（Q16a）保留。
  const save = document.createElement("button");
  save.type = "button";
  save.className = "save";
  save.textContent = t("settings.save");
  save.onclick = async () => {
    save.disabled = true;
    err.style.display = "none";
    try {
      const patch = workSessionSettingsPatch(current, { workModelValue: modelObj.select.value, workPreset: presetSel.value, workPolicy: policySel.value });
      if (patch.workSessionApprovalPolicy === "never" && (current.workSessionApprovalPolicy ?? null) !== "never") {
        if (!window.confirm(t("settings.policyNeverConfirm"))) { save.disabled = false; return; }
      }
      await a.putSettings(patch);
      overlay.remove(); onSaved?.();
    } catch (e) {
      err.textContent = e.message;
      err.style.display = "block";
    } finally { save.disabled = false; }
  };
  dialog.append(save);
  overlay.append(dialog);
  shadow.append(overlay);
  overlay.onclick = (e) => { if (e.target === overlay) close(); };
  overlay.onkeydown = (e) => { if (e.key === "Escape") close(); };
  a.models().then((r) => { modelObj.fill(r.providers, r.hostDefault); fillPresets(r.presets ?? [], current.workSessionPreset ?? null); }).catch(() => {});
  dialog.focus();
}
```

- 同文件：删除第 7 行 `import { renderRolesTab } from "./rolesTab.mjs";`；`header` 钩子里删除 `const workflow = state?.workflow ?? { templates: [] };` 一行（随角色页一起成死码），把 `openSettings(view.shadow, { t, current: state?.settings ?? { intervalMinutes: 0 }, onSaved: () => view.reload(), pickDirectory, workflow, view, deps: { api: a }, renderRoles: (box) => renderRolesTab(box, { t, workflow, view, deps: { api: a } }) })` 改成 `openSettings(view.shadow, { t, current: state?.settings ?? {}, onSaved: () => view.reload(), deps: { api: a } })`；钩子上方注释改为 `// A2 设置面板（design-v2 §22 D72）：只放要主人拍板的事；deps 同一个 seam。`；第 3 行 import 里的 `settingsPatch,` 删除（不再用；`gateState`、`runBlock` 等按原样保留）。
- 删除文件 `src/client/components/rolesTab.mjs`。
- [ ] Step 3: locale 键表（两份字典同步）
  - `settings`：只留 `title, save, followDefault, notInCatalog, policyAsk, policyNever, policyNeverConfirm`；删 `intervalMinutes, triageModel, workModel, workPreset, workPolicy, concurrency, hostDefault, hostDefaultLoading, hostDefaultNone`。改文：`followDefault` zh「跟随默认」/ en「Follow default」；`policyAsk` zh「每次先问我」/ en「Ask me first」。
  - `settings2`：只留 `notifyTitle`，并新增 `more`（「更多设置」/「More settings」）、`workTitle`（「开工对话」/「Work session」）、`workSub`（「点「我来做」时开的那个对话」/「The conversation that opens when you pick “I'll do it”」）、`labelModel`（「模型」/「Model」）、`labelPreset`（「预设」/「Preset」）、`labelPolicy`（「工具调用」/「Tool calls」）、`policyHint`（「它改文件、跑命令前要不要先问你」/「Whether it asks you before editing files or running commands」）；删 `dialTitle, dialMeShort, dialAskShort, dialUnsetShort, dialMe, dialAsk, dialUnset, advanced, dirTitle, dirNone, dirChange, dirDelete, retention, retentionRange, rolesTitle, rolesUnavailable`。
  - `feishu`：`save` zh「保存地址」/ en「Save address」（不与底部主 CTA「保存」同名——同名会让 `btnByText` 与人眼都撞到第一个）；`test` zh「发一条试试」/ en「Send a test」。
  - 删除整个 `roles: { … }` 键组（两份；唯一消费者 `rolesTab.mjs` 已删）。
- Run: `cd /home/ubuntu/workspace/dsh-l && node --test test/client-render.test.mjs test/i18n.test.mjs test/locale-parity.test.mjs test/design-lint.test.mjs 2>&1 | grep -E '^ℹ (tests|pass|fail)|^✖ [^f]' | head`
- Expected: `ℹ fail 0`。
- [ ] Step 4: CSS——在 `src/client/components/workbench.mjs` 的 `CSS` 数组里、注释行 `// ── 窄屏/手机自适应（≤560px 主断点；≤380px 二级收紧）…` 之前插入

```js
  // ── 设置面板（design-v2 §22 D72）：一屏一组折叠；标签列 + 控件列；箭头用边框画，不用字符 ──
  ".settingsoverlay{position:absolute;inset:0;z-index:70;display:flex;align-items:flex-start;justify-content:center;padding:10vh 12px 12px;overflow:auto;background:color-mix(in srgb,canvas 55%,transparent)}",
  ".settings,.settings *{box-sizing:border-box}",
  ".settings{width:min(440px,100%);max-height:84vh;overflow:auto;display:flex;flex-direction:column;gap:14px;padding:20px 20px 16px;border-radius:14px;background:canvas;color:canvastext;border:1px solid color-mix(in srgb,currentColor 12%,transparent);box-shadow:0 32px 64px -24px rgb(0 0 0/.4),0 4px 16px rgb(0 0 0/.14)}",
  ".settings:focus-visible{outline:none}",
  ".settings h3{margin:0;font-size:16px}",
  ".setgroup{display:flex;flex-direction:column;gap:10px}",
  ".setgroup>h4,.settings summary{font-size:12px;font-weight:600;letter-spacing:.02em;margin:0;color:color-mix(in srgb,currentColor 72%,transparent)}",
  ".settings details{border-top:1px solid color-mix(in srgb,currentColor 10%,transparent)}",
  ".settings summary{cursor:pointer;padding:12px 0;list-style:none;display:flex;align-items:center;gap:8px)}",
  ".settings summary::-webkit-details-marker{display:none}",
  ".settings summary::before{content:'';width:6px;height:6px;border:solid currentColor;border-width:0 0 1.5px 1.5px;transform:rotate(-45deg);transition:transform var(--dshl-dur-1) var(--dshl-ease);opacity:.7}",
  ".settings details[open]>summary::before{transform:rotate(45deg)}",
  "@media (prefers-reduced-motion:reduce){.settings summary::before{transition:none}}",
  ".setrow{display:grid;grid-template-columns:88px minmax(0,1fr);column-gap:12px;row-gap:4px;align-items:center}",
  ".setrow>label{font-size:13px}",
  ".settings select,.settings input[type=url]{width:100%;min-height:36px;padding:4px 10px;border-radius:8px;border:1px solid color-mix(in srgb,currentColor 20%,transparent);background:color-mix(in srgb,currentColor 3%,canvas);color:inherit}",
  ".settings select:focus-visible,.settings input:focus-visible{outline:2px solid color-mix(in srgb,#324DE2 60%,transparent);outline-offset:1px}",
  ".setsub,.sethint{font-size:12px;line-height:1.5;color:color-mix(in srgb,currentColor 68%,transparent);margin:0}",
  ".sethint{grid-column:2}",
  ".feishurow{display:flex;gap:6px;align-items:center;flex-wrap:wrap}",
  ".feishumsg{font-size:12px;color:color-mix(in srgb,currentColor 68%,transparent)}",
  ".settingserr{font-size:12px;display:none;color:color-mix(in srgb,#d1242f 85%,currentColor)}",
  ".settings .save{height:40px;border:none;border-radius:8px;background:canvastext;color:canvas;font-weight:600;cursor:pointer}",
  ".settings .save:hover:not(:disabled){background:color-mix(in srgb,canvastext 84%,canvas)}",
  ".settings .save:disabled{opacity:.6}",
  ".settings .save:focus-visible{outline:2px solid color-mix(in srgb,#324DE2 70%,transparent);outline-offset:2px}",
```

- Run: `cd /home/ubuntu/workspace/dsh-l && node --test test/design-lint.test.mjs test/client-render.test.mjs 2>&1 | grep -E '^ℹ (tests|pass|fail)|^✖ [^f]' | head`
- Expected: `ℹ fail 0`。
- [ ] Step 5: 可选 checkpoint commit
- Run: `cd /home/ubuntu/workspace/dsh-l && git add -A src test && git commit -q -m "feat(client): D72 设置只剩通知 + 开工对话；角色页撤、rolesTab 删" && git log --oneline -1`
- Expected: 新 commit 一行。

### Task 5b: 计划外建议纳入（主人 2026-12-02 指令）

- 目标：三件事——① 静默校验不再落盘（闸门 / 紧凑卡挂载时的 verify 只更新内存，加载 GUI 不写 store.json）；② 旧话残留：删「分诊与拍板」节标题，「分诊待分诊」按钮改「让它读」，`movableStages` 去 `shipped`；③ `!==` 迁移条件清点：`grep -n 'version !==' src/store.mjs` 只命中 Task 3 已改的那一行——无额外动作，记一句即可。#86 的旧开工会话不结束（真实对话，无害）。
- 涉及文件：`src/store.mjs`（`setCredential` 加 `{ persist }`）、`src/handlers.mjs`（`postCredentialVerify` 读 `body.silent`）、`src/client/api.mjs`（`verifyCredential(silent)`）、`src/client/components/loginGate.mjs`（213 行调用）、`src/client/components/workbench.mjs`（490 行调用；511 行删 h3）、`src/client/components/actions.mjs`（426 行注释）、`src/client/logic.mjs`（164 行）、两份 locale；测试 `test/handlers.test.mjs`、`test/logic.test.mjs`、`test/client-render.test.mjs`。
- 接口契约：Consumes `store.persist`、`normalizeCredential`、`credentialErrorMap`（现有）；Produces `POST /dsh-l/credential/verify` 接受 `{ silent: true }`；`store.setCredential(patch, { persist = true })`。
- 验证范围：三个单测文件绿；全量 `npm test` = `BASE + 1`。

- [ ] Step 1: 写失败测试
  - `test/handlers.test.mjs`：第 3 行 import 加 `readFileSync`（`import { mkdtempSync, mkdirSync, readFileSync } from "node:fs";`）；在用例「postCredentialVerify：成功落库 / missing / …」之后追加

```js
test("postCredentialVerify silent：成功只更新内存、不写 store.json；显式校验照旧落盘", async () => {
  const file = join(mkdtempSync(join(tmpdir(), "dsh-l-h-")), "s.json");
  createStore({ filePath: file }).setAuth({ account: "o", login: "o" });   // 先让它落一次盘，文件才有「改动前」
  const store = createStore({ filePath: file });
  const before = readFileSync(file, "utf8");
  const h = makeHandlers({ store, provider: PROVIDER5({ token: "tk" }), triage: noTriage });
  const ok = await h.postCredentialVerify({ silent: true });
  assert.equal(ok.login, "o");
  assert.equal(store.getCredential().verifiedAt, "2026-11-19T00:00:00.000Z", "内存里已更新");
  assert.equal(readFileSync(file, "utf8"), before, "silent：文件一字未动");
  await h.postCredentialVerify();
  assert.notEqual(readFileSync(file, "utf8"), before, "显式校验照旧落盘");
});
```

  - `test/logic.test.mjs` 用例「kanbanColumns：6 列同构 + 进行中列禁迁移」末尾（`assert.equal(byId.building.cards[0].movable, false);` 之后）加 `assert.equal(byId.shipped.cards[0].movable, false, "shipped 不许手动迁移（D67）");`
  - `test/client-render.test.mjs` 用例含 `assert.equal(verifyCalled, 1, "挂载即补校验一次");` 的那段：`let verifyCalled = 0;` 后加 `const seenSilent = [];`；`api.verifyCredential = async () => { verifyCalled++; return {` 改为 `api.verifyCredential = async (silent) => { verifyCalled++; seenSilent.push(silent); return {`；在「挂载即补校验一次」断言后加 `assert.equal(seenSilent[0], true, "静默校验带 silent=true（不落盘）");`
- Run: `cd /home/ubuntu/workspace/dsh-l && node --test test/handlers.test.mjs test/logic.test.mjs test/client-render.test.mjs 2>&1 | grep -E '^ℹ (tests|pass|fail)|^✖ [^f]' | head`
- Expected: `ℹ fail 3`（silent 用例：文件被写；kanban：shipped 仍 movable；gate：silent 为 undefined）。
- [ ] Step 2: 实现
  - `src/store.mjs`：`setCredential(patch) { doc.credential = normalizeCredential(doc.credential, patch); persist(); },` → `setCredential(patch, { persist: write = true } = {}) { doc.credential = normalizeCredential(doc.credential, patch); if (write) persist(); },`
  - `src/handlers.mjs` `postCredentialVerify`：

```js
    async postCredentialVerify(body) {
      // silent（闸门 / 紧凑卡挂载时的静默校验）：成功只更新内存、不落盘——加载 GUI 不再写 store.json；
      // 失败路径（token 失效等）仍走 credentialErrorMap 落盘——那是真实状态变化，不是噪音。
      const silent = body?.silent === true;
      const tk = await token();
      if (!tk) return fail("credential-missing", 409);
      try {
        const v = await provider.verifyToken(tk, { fetch });
        store.setCredential({ scopes: v.scopes, verifiedAt: v.verifiedAt, healthy: true }, { persist: !silent });
        rateLimitedUntil = null;
        return { login: v.login, scopes: v.scopes, fineGrained: v.fineGrained, verifiedAt: v.verifiedAt };
      } catch (err) { return credentialErrorMap(err); }
    },
```

  - `src/client/api.mjs`：`verifyCredential: () => send("dsh-l/credential/verify", {}),` → `verifyCredential: (silent = false) => send("dsh-l/credential/verify", silent ? { silent: true } : {}),`
  - `src/client/components/loginGate.mjs` 213 行：`api.verifyCredential().then(refresh).catch(() => {});` → `api.verifyCredential(true).then(refresh).catch(() => {});   // 静默校验不落盘`
  - `src/client/components/workbench.mjs` 490 行：`api.verifyCredential().then(() => view.reload()).catch(() => {});` → `api.verifyCredential(true).then(() => view.reload()).catch(() => {});   // 静默校验不落盘`；511 行 `triage.append(el("h3", null, t("sections.triage")));` 删除（清单不需要节标题，D1 只有一个视图）。
  - `src/client/components/actions.mjs` 426 行注释里的「分诊待分诊」改「让它读」。
  - `src/client/logic.mjs` 164 行：`const movableStages = new Set(["inbox", "triaged", "gating", "shipped", "held", "closed"]);` → `const movableStages = new Set(["inbox", "triaged", "gating", "held", "closed"]);   // D67：shipped 只能由 PR 证明，不许手动迁移`
  - locale：`sections: { intake: "收活", triage: "分诊与拍板" }` → `sections: { intake: "收活" }`；en `sections: { intake: "Intake", triage: "Triage & decisions" }` → `sections: { intake: "Intake" }`；`triageBatch: "分诊待分诊"` → `"让它读"`；en `"Triage inbox"` → `"Have it read"`。
  - 清点：`grep -n 'version !==' src/store.mjs` 应无输出（Task 3 已改为 `< 3`）。
- Run: `cd /home/ubuntu/workspace/dsh-l && node --test test/handlers.test.mjs test/logic.test.mjs test/client-render.test.mjs test/i18n.test.mjs test/locale-parity.test.mjs 2>&1 | grep -E '^ℹ (tests|pass|fail)|^✖ [^f]' | head; grep -c 'version !==' src/store.mjs || echo "no !== left"`
- Expected: `ℹ fail 0`；`no !== left`。
- [ ] Step 3: 可选 checkpoint commit
- Run: `cd /home/ubuntu/workspace/dsh-l && git add -A src test && git commit -q -m "feat: 计划外建议纳入——静默校验不落盘、旧话残留清理、movableStages 去 shipped" && git log --oneline -1`
- Expected: 新 commit 一行。

### Task 6: 构建、全量、detector、实机核验

- 目标：产物入库；全部守护绿；线上看到减法后的界面；#86 的假 shipped 被迁移回滚。
- 涉及文件：`lib/client.js`、`lib/host.js`；探针脚本（scratch，不入库）。
- 接口契约：Consumes 全部前序任务；Produces 新构建指纹。
- 验证范围：`npm test` 退出 0；detector 新增 0；探针断言全过。

- [ ] Step 1: 资源门禁 + 构建
- Run: `bash /home/ubuntu/workspace/01_docs/agent-ops/tools/resource-gate.sh && cd /home/ubuntu/workspace/dsh-l && npm run build > /tmp/dshl-a-build.log 2>&1; echo "exit=$?" >> /tmp/dshl-a-build.log; tail -n 6 /tmp/dshl-a-build.log`
- Expected: 门禁通过；`exit=0`；日志里有新的构建指纹（形如 12 位十六进制），记为 `NEW`。
- [ ] Step 2: 全量测试
- Run: `cd /home/ubuntu/workspace/dsh-l && nice -n 19 ionice -c3 npm test > /tmp/dshl-a-full.log 2>&1; echo "exit=$?" >> /tmp/dshl-a-full.log; grep -E '^ℹ (tests|pass|fail)' /tmp/dshl-a-full.log; tail -n 1 /tmp/dshl-a-full.log`
- Expected: `exit=0`；`ℹ fail 0`；`ℹ pass` = `BASE + 1`。推演：删 3（postWorkDeliver 用例 1 + rolesTab 用例 2）、增 4（postStage 拒绝 shipped 1 + v4 迁移 1 + D71 连接卡 1 + Task 5b silent 校验 1）、替换 2 净 0（D66 用例换掉原 ▾ 用例；新设置用例换掉旧设置用例）。与 `BASE + 1` 不等立即停下核对。
- [ ] Step 3: detector
- Run: `cd /home/ubuntu/workspace/dsh-l && /home/ubuntu/.dsh/profiles/web/node_modules/@iasiv5/dsh-skills/skills/impeccable/scripts/impeccable detect --json --changed 2>&1 | tail -n 40`
- Expected: 变更文件的新增条目为 0（输出里无 `actions.mjs` / `nextRows.mjs` / `workbench.mjs` 的新 finding）。
- [ ] Step 4: 提交产物
- Run: `cd /home/ubuntu/workspace/dsh-l && git add lib/client.js lib/host.js && git commit -q -m "build: A 诚实减法（指纹 NEW）" && git status --short | head`
- Expected: 工作树干净（docs 的改动若未提交，一并 `git add docs GLOSSARY.md PRODUCT.md` 后提交，提交信息 `docs(design): §22 一道闸 + ADR-0004 + 词汇表与产品契约同步`）。
- [ ] Step 5: 重启（宿主侧有 store 迁移与路由删除，client-only 的 HMR 不覆盖）
- 重启只在主人同意后执行，且是本轮最后一个动作：调用 `dshm_restart`。下一轮做 Step 6。
- [ ] Step 6: 实机核验（下一轮；只用 GET 与只读点击，不点保存 / 刷新 / 开始 / 进入工作台）。**注意：2026-12-01 21:36–22:42 之间线上绑定态已被清（`state.auth.account` 为 null，凭据仍 configured）——执行前请主人在浏览器点「进入工作台」**，探针自带前置断言（且在 `launch` 之前，未绑定时零副作用）。探针加载 GUI 时若插件 `verifiedAt` 超 TTL，插件自身会发一次 verify 并 persist——`store.json` mtime 变动不是探针写的，不要误判。
- 把下面脚本写到 `/home/ubuntu/workspace/.dsh-research/dshl-settings-audit/probe-a.js`（scratch）并运行：

```js
const { chromium } = require("/home/ubuntu/workspace/dsh-m/node_modules/playwright-core");
const OUT = "/home/ubuntu/workspace/.dsh-research/dshl-settings-audit";
(async () => {
  // 前置：绑定态（评审 R2-1 / R3-1）。放在 launch 之前——未绑定时连闸门页都不加载：闸门页在 verifiedAt 超 TTL 时会让插件自己发一次
  // verify POST 并 persist，不是零写。未绑定则停下报告，代理不得代点「进入工作台」（/dsh-l/auth/bind 是写）。
  const state0 = await (await fetch("http://127.0.0.1:3080/dsh-l/state")).json();
  if (!state0?.auth?.account) {
    console.log(JSON.stringify({ precondition: "unbound", hint: "请主人在浏览器里点「进入工作台」后再跑本探针；代理不得代点（/dsh-l/auth/bind 是写）" }, null, 2));
    process.exit(2);
  }
  const browser = await chromium.launch({ executablePath: "/home/ubuntu/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome", headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1400, height: 1000 } })).newPage();
    await page.goto("http://127.0.0.1:3080", { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: /Loop Forge/ }).first().waitFor({ timeout: 45000 });
    await page.getByRole("button", { name: /Loop Forge/ }).first().click();
    await page.locator("[data-dsh-l-build]").first().waitFor({ timeout: 20000 });
    const build = await page.locator("[data-dsh-l-build]").first().getAttribute("data-dsh-l-build");
    const r = (fn) => page.evaluate((f) => { const root = [...document.querySelectorAll("[data-dsh-l-build]")].at(-1).shadowRoot; return eval("(" + f + ")(root)"); }, fn);
    const out = { build };
    out.credCompact = await r((root) => root.querySelectorAll(".credCompact").length);                                   // D71：健康 → 0
    out.credBanner = await r((root) => root.querySelectorAll(".degradedBanner").length);
    const title = await r((root) => { const t = root.querySelector("[data-nav-key^='row-title:']"); if (t) { t.click(); return t.dataset.navKey; } return null; });
    await page.waitForTimeout(600);
    out.row = title;
    if (!title) { console.log(JSON.stringify({ ...out, stop: "no row title found — 清单为空或选择器失配，停止；先人眼看 a1-list.png" }, null, 2)); await page.screenshot({ path: OUT + "/a1-list.png" }); await browser.close(); process.exit(3); }
    out.detailButtons = await r((root) => [...root.querySelectorAll(".detail button")].map((b) => b.textContent.trim()).slice(0, 6));   // D66：第一个是「开始」，没有 ▾
    out.split2 = await r((root) => root.querySelectorAll(".nxsplit2").length);                                              // D66：0
    await page.screenshot({ path: OUT + "/a1-list.png" });
    await r((root) => { [...root.querySelectorAll("header button")].find((b) => /设置/.test(b.textContent))?.click(); });
    await page.waitForTimeout(1200);
    out.settings = await r((root) => ({ has: root.querySelectorAll(".settings").length, dial: root.querySelectorAll(".dialseg").length, more: root.querySelectorAll("details.more").length, numbers: root.querySelectorAll(".settings input[type=number]").length, roles: root.querySelectorAll(".rolestab").length, dirs: root.querySelectorAll(".dirtable").length, selects: root.querySelectorAll(".settings select").length, save: [...root.querySelectorAll(".settings button")].map((b) => b.textContent.trim()), active: root.activeElement?.className ?? null }));
    await page.screenshot({ path: OUT + "/a2-settings.png" });
    await r((root) => { const d = root.querySelector("details.more"); if (d) d.open = true; });
    await page.waitForTimeout(400);
    await page.screenshot({ path: OUT + "/a3-settings-more.png" });
    const state = await (await fetch("http://127.0.0.1:3080/dsh-l/state")).json();
    const c86 = state.candidates?.find?.((c) => c.key === "iasiv5/dsh-m#issue#86") ?? Object.values(state.candidates ?? {}).find((c) => c.key === "iasiv5/dsh-m#issue#86");
    out.c86 = c86 ? { stage: c86.stage, G2: c86.gates?.G2 ?? null, release: c86.release ?? null, revoked: (c86.history ?? []).some((h) => h.event === "delivery.revoked") } : null;   // D67：triaged / null / null / true
    out.c86Group = await r((root) => { const row = [...root.querySelectorAll(".row")].find((x) => x.dataset.key === "iasiv5/dsh-m#issue#86"); return row ? (row.closest(".nxgroup")?.querySelector("h3")?.textContent ?? "(no group)") : "(no row)"; });   // 回滚后应落在「等你定」组（nextGroups：triaged → decide，哪怕还挂着旧会话）
    console.log(JSON.stringify(out, null, 2));
  } finally { await browser.close(); }
})();
```

- Run: `cd /home/ubuntu/workspace/.dsh-research/dshl-settings-audit && node probe-a.js`
- Expected: **前置：绑定态**（探针自己先 `GET /dsh-l/state` 断言 `auth.account` 非空；未绑定则 `exit 2` 并打印提示，由主人在浏览器点「进入工作台」后再跑）。绑定态下：`build` = `NEW`；`row` 非空（形如 `row-title:iasiv5/dsh-m#issue#N`；为空则探针 `exit 3` 并停）；`credCompact: 0`；`split2: 0`；`detailButtons[0] === "开始"` 且不含「▾」；`settings.has: 1, dial: 0, numbers: 0, roles: 0, dirs: 0, selects: 3, save` 含「保存」且不含「交付了」；`active` 为 `settings`；`c86.stage === "triaged"`、`G2 === null`、`release === null`、`revoked === true`、`c86Group` 以「等你定」开头。三张截图人眼复核：浅 / 深主题下设置面板无折行、无内联样式痕迹、主 CTA 唯一。

## 执行纪律

- 开始实现前，先批判性复查整份计划；发现缺项、矛盾、命名不一致或验证命令无效，先修计划。
- 按任务顺序执行（0 → 1 → 2 → 3 → 4 → 5 → 5b → 6），不要无声跳步、合并步或改变任务目标。
- 每完成一个任务，运行该任务的验证；红绿以 `node --test` 的 `ℹ fail` 行为准，经管道显示时保留退出码（`set -o pipefail`）。
- 遇到阻塞、重复失败或计划与仓库现实不符（锚点找不到、原文不唯一、计数差大于预期），立即停下来说明，不要猜。
- 当前分支不是 `main` 时也要先 `git status` 确认工作树只含本计划改动；`main` 上须主人同意。
- 不改引擎内核（`src/engine/*`）、不动 K0 闸门、不手改活着的 `store.json`。
- 全部任务完成后，运行最终验证并输出修改摘要。
- **执行实录（2026-12-02）**：资源门禁在 Task 1–5b 期间不过（可用内存 ~1.3G < 1.5G；pre-commit 钩子跑全量 `npm test`），各任务的 Step 5 checkpoint commit 全部推迟到 Task 6 Step 4 一次提交；Task 0 Step 3 的全量基线同样推迟到 Task 6 Step 2 一并取。单文件 `node --test` 是轻进程，照跑。

## 最终验证

- Run: `cd /home/ubuntu/workspace/dsh-l && set -o pipefail && npm run build > /tmp/dshl-a-final-build.log 2>&1 && nice -n 19 ionice -c3 npm test > /tmp/dshl-a-final-test.log 2>&1; echo "exit=$?"; grep -E '^ℹ (tests|pass|fail)' /tmp/dshl-a-final-test.log; git status --short`
- Expected: `exit=0`；`ℹ fail 0`；`git status` 干净；`lib/client.js` 与 `lib/host.js` 已随源码同 commit 入库。
- 实机：Task 6 Step 5–6（重启后）九项断言全过，截图人眼复核通过。

## 审阅 Checkpoint

- 计划正文到此结束；请先审阅。审阅通过前，不进入实现。
