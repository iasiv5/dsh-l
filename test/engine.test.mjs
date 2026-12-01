import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createStore } from "../src/store.mjs";
import { makeEngine } from "../src/engine/engine.mjs";
import { summarizeRun } from "../src/engine/scheduler.mjs";
import { LOOP_V1, DEVFLOW_LITE } from "../src/workflows/builtin.mjs";

// fake workspace：ensure 立即成功/失败可控；dirOf 固定（评审 R1-7②：与 T9 夹具同款形态）
const fakeWorkspace = (fail = false) => ({
  ensure: async () => { if (fail) throw new Error("clone down"); return { dir: "/ws", cloned: false }; },
  dirOf: () => "/ws",
});
// fake executor：agent/script 可手工放行；cancel 记账；lastArgs 供 upstream 断言（评审 R1-10）
const fakeExecutor = () => {
  const inflight = new Map(); const sent = [];   // M6 钉例(d)：prompt/upstream 记录
  const exe = {
    inflight, lastArgs: null, sent,
    runAgentNode(args) {
      const { run, node } = args; const key = run.id + ":" + node.id; const entry = {}; inflight.set(key, entry);
      exe.lastArgs = args; sent.push({ sessionId: key, msg: { text: (args.prompt ?? "") + (args.upstream?.length ? " UP[" + args.upstream.map((u) => u.node + ":" + u.text).join("|") + "]" : "") } });
      const promise = new Promise((resolve) => { entry.resolve = (r) => { inflight.delete(key); resolve(r); }; });
      return { promise, cancel: () => { entry.cancelled = true; entry.resolve({ ok: false, error: "cancelled" }); } };
    },
    runScriptNode(args) { return exe.runAgentNode(args); },
  };
  return exe;
};
const setup = ({ failClone = false, concurrency = 2 } = {}) => {
  const store = createStore({ filePath: join(mkdtempSync(join(tmpdir(), "dsh-l-eng-")), "s.json") });
  store.upsertCandidates([{ repo: "o/r", type: "issue", number: 1, title: "t", author: "a", labels: [], createdAt: "", updatedAt: "", url: "U", meta: {}, pull: null, bodyExcerpt: "" }]);
  store.setStage("o/r#issue#1", "gating", "");
  const workspace = fakeWorkspace(failClone); const executor = fakeExecutor();
  const engine = makeEngine({ store, workspace, executor, now: () => new Date(), concurrencyOf: () => concurrency });
  return { store, workspace, executor, engine };
};
const setupDevflow = () => {
  const s = setup();
  const engineDev = makeEngine({ store: s.store, workspace: s.workspace, executor: s.executor, now: () => new Date(), concurrencyOf: () => 2, templates: { [LOOP_V1.id]: LOOP_V1, [DEVFLOW_LITE.id]: DEVFLOW_LITE } });
  return { ...s, engineDev };
};
const nodeState = (store, runId, id) => store.getRun(runId).nodeStates[id].status;
const drain = async () => { for (let i = 0; i < 16; i++) await Promise.resolve(); };   // M6：rework 后代失效链多一拍

test("startRun：g1 预置 succeeded、候选 building、存活 run 二次 start 409", async () => {
  const { store, engine } = setup();
  const key = "o/r#issue#1";
  const r = engine.startRun(key, {});
  const run = store.getRun(r.runId);
  assert.equal(nodeState(store, r.runId, "g1"), "succeeded");
  assert.equal(store.getCandidate(key).currentRunId, r.runId);
  assert.equal(store.getCandidate(key).stage, "building");
  assert.throws(() => engine.startRun(key, {}), /run-already-active/);
});
test("全链：build(agent)→verify(script)→G2 挂起→pass→deliver→run succeeded + 候选 shipped", async () => {
  const { store, engine, executor } = setup();
  const key = "o/r#issue#1";
  const { runId } = engine.startRun(key, {});
  await drain();
  assert.equal(nodeState(store, runId, "build"), "running");
  executor.inflight.get(runId + ":build").resolve({ ok: true, error: null, artifacts: [] });
  await drain();
  assert.equal(nodeState(store, runId, "verify"), "running");
  executor.inflight.get(runId + ":verify").resolve({ ok: true, error: null, artifacts: [] });
  await drain();
  executor.inflight.get(runId + ":diff-stat").resolve({ ok: true, error: null, artifacts: ["src/a.ts M", "src/b.ts A", "---", "3 files changed"] }); await drain();   // C Task 5：改动清单节点
  assert.equal(nodeState(store, runId, "g2"), "waiting");
  assert.equal(store.getCandidate(key).stage, "gating");
  engine.applyGateDecision(runId, "g2", "pass");
  await drain();
  executor.inflight.get(runId + ":mr-open").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  executor.inflight.get(runId + ":mr-push-check").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  executor.inflight.get(runId + ":mr-open-check").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  assert.equal(nodeState(store, runId, "deliver"), "running");
  executor.inflight.get(runId + ":deliver").resolve({ ok: true, error: null, artifacts: [] });
  await drain();
  assert.equal(store.getRun(runId).status, "succeeded");
  assert.equal(store.getCandidate(key).stage, "shipped");
});
test("verify 回炉超限 → run failed + 候选 held（回炉重臂经引擎自动重派，评审 R1-2）", async () => {
  const { store, engine, executor } = setup();
  const key = "o/r#issue#1";
  const { runId } = engine.startRun(key, {});
  await drain();
  executor.inflight.get(runId + ":build").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  for (let i = 0; i < 3; i++) {   // 首跑 + 3 次回炉：verify 每次失败 → build 重臂 ready → 引擎自动重派
    assert.equal(nodeState(store, runId, "verify"), "running");
    executor.inflight.get(runId + ":verify").resolve({ ok: false, error: "red", artifacts: [] }); await drain();
    assert.equal(nodeState(store, runId, "build"), "running");   // 引擎自动重派（评审 R2-5：actual 为 running 非 ready）
    assert.equal(store.getRun(runId).status, "running");
    executor.inflight.get(runId + ":build").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  }
  assert.equal(nodeState(store, runId, "verify"), "running");
  executor.inflight.get(runId + ":verify").resolve({ ok: false, error: "red again", artifacts: [] }); await drain();
  assert.equal(store.getRun(runId).status, "failed");
  assert.equal(store.getCandidate(key).stage, "held");
  assert.equal(nodeState(store, runId, "verify"), "failed");   // 产出评审问题 2：终态守卫——耗尽后不再重臂回 ready
  assert.equal(summarizeRun(store.getRun(runId)).error, "red again");   // 问题 2 后果①：error 摘要恢复可见
});
test("rework 重派：build 的 upstream 携带 verify 失败文本（评审 R1-10）", async () => {
  const { store, engine, executor } = setup();
  const key = "o/r#issue#1";
  const { runId } = engine.startRun(key, {});
  await drain();
  executor.inflight.get(runId + ":build").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  executor.inflight.get(runId + ":verify").resolve({ ok: false, error: "2 tests failed", artifacts: [] }); await drain();
  assert.equal(nodeState(store, runId, "build"), "running");
  assert.ok(executor.lastArgs.upstream.some((u) => u.node === "verify" && u.text.includes("2 tests failed")));
});
test("clone 失败 → run failed + 候选 held（评审 D2）", async () => {
  const { store, engine } = setup({ failClone: true });
  const key = "o/r#issue#1";
  const { runId } = engine.startRun(key, {});
  await drain(); await drain();
  assert.equal(store.getRun(runId).status, "failed");
  assert.equal(store.getCandidate(key).stage, "held");
});
test("并发上限：concurrency=1 时第二个 run 的节点不被派发，直至首个完成", async () => {
  const { store, engine, executor } = setup({ concurrency: 1 });
  store.upsertCandidates([{ repo: "o/r", type: "issue", number: 2, title: "t2", author: "a", labels: [], createdAt: "", updatedAt: "", url: "U", meta: {}, pull: null, bodyExcerpt: "" }]);
  store.setStage("o/r#issue#2", "gating", "");
  const a = engine.startRun("o/r#issue#1", {});
  const b = engine.startRun("o/r#issue#2", {});
  await drain();
  assert.equal(nodeState(store, a.runId, "build"), "running");
  assert.equal(store.getRun(b.runId).nodeStates.build.status, "pending");   // 排队
  executor.inflight.get(a.runId + ":build").resolve({ ok: false, error: "boom", artifacts: [] });   // build 失败→无 rework→run failed，让出名额
  await drain();
  assert.equal(nodeState(store, b.runId, "build"), "running");
});

// ---- Task 7：取消链与 retry 钉例①-⑤ ----
test("钉例①取消：agent 在途时 engine.cancelRun → executor cancel 被调用 + run cancelled + 候选回已分诊", async () => {
  const { store, engine, executor } = setup();
  const key = "o/r#issue#1";
  const { runId } = engine.startRun(key, {});
  await drain();
  const entry = executor.inflight.get(runId + ":build");   // 先取后取消（评审 R2-1：fake cancel 同步删键）
  engine.cancelRun(runId, "user");
  assert.equal(entry.cancelled, true);
  assert.equal(store.getRun(runId).status, "cancelled");
  assert.equal(store.getCandidate(key).stage, "triaged");   // 收敛 M2 Task 11（design-v2 §20 第 19 条）：取消后回已分诊，可再次开工
});
test("M7 T6 多 ready 补钉（M8 T3/评审建议）：resume 多 ready 节点各落一条 node.resumed", async () => {
  const { store, engine } = setup();
  const key = "o/r#issue#1";
  const { runId } = engine.startRun(key, {});
  await drain();
  // 构造多 ready：build/verify 同轮回 ready，下游 skipped（驳回快照同款形态——M6 钉例(a) 结构）
  const ns = store.getRun(runId).nodeStates;
  store.saveRun({ ...store.getRun(runId), nodeStates: {
    ...ns,
    build: { ...ns.build, status: "ready" },
    verify: { ...ns.verify, status: "ready" },
    g2: { ...ns.g2, status: "skipped" },
    "mr-open": { ...ns["mr-open"], status: "skipped" },
    "mr-push-check": { ...ns["mr-push-check"], status: "skipped" },
    "mr-open-check": { ...ns["mr-open-check"], status: "skipped" },
    deliver: { ...ns.deliver, status: "pending" },
  } });
  engine.simulateRestart();
  engine.recover();
  await drain();
  const resumedEvents = store.getRun(runId).history.filter((h) => h.event === "node.resumed");
  assert.deepEqual(resumedEvents.map((h) => h.detail).sort(), ["build seq=1", "verify seq=1"]);   // 每 ready 节点各一条（评审建议10 循环内语义）
});

test("M8 T2：nodeStates.model 记录（评审 D3 最小记录形）", async () => {
  const { store, engine, executor } = setup();
  const key = "o/r#issue#1";
  const { runId } = engine.startRun(key, {});
  await drain();
  executor.inflight.get(runId + ":build").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  assert.equal(store.getRun(runId).nodeStates.build.model, null);   // loop-builder 无 model 字段 → null
});
test("M7 T4 断言①：回炉成功后 error=null（评审建议9——成功清 stale error）", async () => {
  const { store, engine, executor } = setup();
  const key = "o/r#issue#1";
  const { runId } = engine.startRun(key, {});
  await drain();
  executor.inflight.get(runId + ":build").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  executor.inflight.get(runId + ":verify").resolve({ ok: false, error: "red v1", artifacts: [] }); await drain();
  assert.equal(store.getRun(runId).nodeStates.verify.error, "red v1");   // 失败态 error 在位
  executor.inflight.get(runId + ":build").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  executor.inflight.get(runId + ":verify").resolve({ ok: true, error: null, artifacts: [] }); await drain(); executor.inflight.get(runId + ":diff-stat").resolve({ ok: true, error: null, artifacts: ["src/a.ts M", "---", "3 files changed"] }); await drain();   // C Task 5：改动清单节点
  assert.equal(nodeState(store, runId, "verify"), "succeeded");
  assert.equal(store.getRun(runId).nodeStates.verify.error, null);   // M7 断言①：成功清 stale error（现状残留 "red v1" → 红）
});
test("钉例②retry：failed run → retryNode → attempt+1 → ready 且 run.status 回 running", async () => {
  const { store, engine, executor } = setup();
  const key = "o/r#issue#1";
  const { runId } = engine.startRun(key, {});
  await drain();
  executor.inflight.get(runId + ":build").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  executor.inflight.get(runId + ":verify").resolve({ ok: true, error: null, artifacts: [] }); await drain(); executor.inflight.get(runId + ":diff-stat").resolve({ ok: true, error: null, artifacts: ["src/a.ts M", "---", "3 files changed"] }); await drain();   // C Task 5：改动清单节点
  engine.applyGateDecision(runId, "g2", "pass"); await drain();
  executor.inflight.get(runId + ":mr-open").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  executor.inflight.get(runId + ":mr-push-check").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  executor.inflight.get(runId + ":mr-open-check").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  executor.inflight.get(runId + ":deliver").resolve({ ok: false, error: "push rejected", artifacts: [] }); await drain();
  assert.equal(store.getRun(runId).status, "failed");
  engine.retryNode(runId, "deliver");   // deliver maxAttempts:2，attempt 1→2 ≤ 2
  await drain();
  assert.equal(nodeState(store, runId, "deliver"), "running");
  assert.equal(store.getRun(runId).status, "running");   // 评审 R2-1/R1-4：重试须回 running，否则 dispatch 终态守卫直接 return
});
test("钉例③attempt 超限 409（夹具须同步 run.status=failed，评审 R2-6）", async () => {
  const { store, engine } = setup();
  const key = "o/r#issue#1";
  const { runId } = engine.startRun(key, {});
  await drain();
  assert.throws(() => { store.saveRun({ ...store.getRun(runId), status: "failed", nodeStates: { ...store.getRun(runId).nodeStates, deliver: { status: "failed", attempt: 2, reworkCount: 0, error: "again", artifacts: [] } } }); engine.retryNode(runId, "deliver"); }, /attempt-exhausted/);
});
test("钉例④cancelled run retry：cancelled 节点回 pending 续跑（评审 R1-9 / D7）", async () => {
  const { store, engine, executor } = setup();
  const key = "o/r#issue#1";
  const { runId } = engine.startRun(key, {});
  await drain();
  const entry = executor.inflight.get(runId + ":build");
  engine.cancelRun(runId, "user");
  entry.resolve({ ok: false, error: "cancelled" }); await drain();   // 迟到结果被终态守卫忽略
  engine.retryNode(runId, "build");   // cancelled run + cancelled 节点 → 重试续跑
  await drain();
  assert.equal(store.getRun(runId).status, "running");
  assert.equal(store.getRun(runId).nodeStates.build.status, "running");
});
test("钉例⑤failed run 上重试 succeeded 节点 → 节点级守卫 409（评审 R3-3）", async () => {
  const { store, engine, executor } = setup();
  const key = "o/r#issue#1";
  const { runId } = engine.startRun(key, {});
  await drain();
  executor.inflight.get(runId + ":build").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  executor.inflight.get(runId + ":verify").resolve({ ok: true, error: null, artifacts: [] }); await drain(); executor.inflight.get(runId + ":diff-stat").resolve({ ok: true, error: null, artifacts: ["src/a.ts M", "---", "3 files changed"] }); await drain();   // C Task 5：改动清单节点
  engine.applyGateDecision(runId, "g2", "pass"); await drain();
  executor.inflight.get(runId + ":mr-open").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  executor.inflight.get(runId + ":mr-push-check").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  executor.inflight.get(runId + ":mr-open-check").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  executor.inflight.get(runId + ":deliver").resolve({ ok: false, error: "push rejected", artifacts: [] }); await drain();
  assert.equal(store.getRun(runId).status, "failed");
  assert.equal(nodeState(store, runId, "verify"), "succeeded");
  assert.throws(() => engine.retryNode(runId, "verify"), /retry-requires-failed/);   // 节点级守卫：verify 非 failed/cancelled
});

// ---- Task 8：恢复扫描（评审 D1/R2-7/R3-2）----
test("recover：running→ready 不烧 attempt + 留痕 + 全量存活 run 统一重派", async () => {
  const { store, engine, executor } = setup();
  const key = "o/r#issue#1";
  const { runId } = engine.startRun(key, {});
  await drain();
  const before = store.getRun(runId).nodeStates.build.attempt;
  engine.simulateRestart();   // 模拟宿主重启：丢弃内存 in-flight（评审 R1-17：测试代码显式调用）
  const resumed = engine.recover();
  assert.ok(resumed.includes(runId));
  // ready 中间态不可观测：recover 返回前 resume 派发已同步执行（评审 R3-1），故不断言 ready、直接断言 running 后状态
  assert.equal(store.getRun(runId).nodeStates.build.attempt, before);      // 评审 R1-11：恢复重派不烧 attempt
  assert.ok(store.getRun(runId).history.some((h) => h.event === "resume.interrupted"));   // M7 T6：node.resumed 落痕后 at(-1) 变位——改判 find
  assert.ok(store.getRun(runId).history.some((h) => h.event === "node.resumed" && h.detail.includes("build seq=")));   // M7/D4 痕迹
  await drain();
  assert.equal(store.getRun(runId).nodeStates.build.status, "running");    // 重新派发（resume 路径）
  assert.equal(store.getRun(runId).nodeStates.build.attempt, before);      // 仍不烧
  assert.equal(executor.lastArgs.resume, true);
});
test("recover：run.status=running 但无 running 节点的窄窗状态也被拾起（评审 R3-2）", async () => {
  const { store, engine, executor } = setup();
  const key = "o/r#issue#1";
  const { runId } = engine.startRun(key, {});
  await drain();
  executor.inflight.get(runId + ":build").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  executor.inflight.get(runId + ":verify").resolve({ ok: true, error: null, artifacts: [] }); await drain(); executor.inflight.get(runId + ":diff-stat").resolve({ ok: true, error: null, artifacts: ["src/a.ts M", "---", "3 files changed"] }); await drain();   // C Task 5：改动清单节点
  engine.applyGateDecision(runId, "g2", "pass"); await drain();
  executor.inflight.get(runId + ":mr-open").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  executor.inflight.get(runId + ":mr-push-check").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  executor.inflight.get(runId + ":mr-open-check").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  assert.equal(nodeState(store, runId, "deliver"), "running");
  // 模拟「进程死在 dispatch 内 saveRun 与 inflight 登记之间」：deliver 回 ready、run 仍 running、无在途
  engine.simulateRestart();
  store.saveRun({ ...store.getRun(runId), nodeStates: { ...store.getRun(runId).nodeStates, deliver: { status: "ready", attempt: 1, reworkCount: 0, error: null, artifacts: [] } } });
  const resumed = engine.recover();
  assert.equal(resumed.includes(runId), false);   // 无 running 节点 → 不落 history（R3-2：全量重派但 history 只记 touched）
  await drain();
  assert.equal(nodeState(store, runId, "deliver"), "running");   // 但仍被重派（R3-2 修复点：scanned 全量重派）
});

// ---- Task 5：emit 三触发点（gate 挂起 / run failed / clone 失败；成功路径零通知）----
const setup2 = ({ failClone = false, concurrency = 2 } = {}) => {
  const base = setup({ failClone, concurrency });
  const events = [];
  const engine = makeEngine({ store: base.store, workspace: base.workspace, executor: base.executor,
    now: () => new Date(), concurrencyOf: () => concurrency, emit: (e) => { events.push(e); } });
  return { ...base, events, engine };
};
test("emit：G2 挂起与 run failed 各一条；成功路径零通知", async () => {
  const { store, engine, executor, events } = setup2();
  const key = "o/r#issue#1";
  const { runId } = engine.startRun(key, {});
  await drain();
  executor.inflight.get(runId + ":build").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  assert.deepEqual(events.map((e) => e.type), []);   // 评审 P3①：成功零通知断言前移——此时 verify 在跑、闸未到达
  executor.inflight.get(runId + ":verify").resolve({ ok: true, error: null, artifacts: [] }); await drain(); executor.inflight.get(runId + ":diff-stat").resolve({ ok: true, error: null, artifacts: ["src/a.ts M", "---", "3 files changed"] }); await drain();   // C Task 5：改动清单节点
  const gateEvt = events.find((e) => e.type === "gate");
  assert.equal(gateEvt.nodeId, "g2");   // 评审 P3②：nodeId=闸节点 id，与 waitingGate/api.runGate 同域
  engine.applyGateDecision(runId, "g2", "pass");
  await drain();
  executor.inflight.get(runId + ":mr-open").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  executor.inflight.get(runId + ":mr-push-check").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  executor.inflight.get(runId + ":mr-open-check").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  executor.inflight.get(runId + ":deliver").resolve({ ok: false, error: "push rejected", artifacts: [] }); await drain();
  const failedEvt = events.find((e) => e.type === "failed");
  assert.equal(failedEvt.error, "push rejected");
});
test("emit：clone 失败 → failed 事件", async () => {
  const base = setup({ failClone: true });
  const events = [];
  const engine = makeEngine({ store: base.store, workspace: base.workspace, executor: base.executor,
    now: () => new Date(), concurrencyOf: () => 2, emit: (e) => { events.push(e); } });
  const { runId } = engine.startRun("o/r#issue#1", {});
  await drain(); await drain();
  const failedEvt = events.find((e) => e.type === "failed");
  assert.ok(failedEvt);
  assert.match(failedEvt.error, /clone/);
});
test("devflow-lite 全链钉例（M4 T8）：requirement(gate)→design→implement→review→test→G2→deliver", async () => {
  const { store, executor, engineDev } = setupDevflow();
  const key = "o/r#issue#1";
  const { runId } = engineDev.startRun(key, { templateId: "devflow-lite" });
  await drain();
  // requirement 不预置（DEVFLOW_LITE 无 entryPresucceeded——评审 P16）→ 直接 ready → 派发为 gate waiting
  assert.equal(nodeState(store, runId, "requirement"), "waiting");
  engineDev.applyGateDecision(runId, "requirement", "pass");
  await drain();
  assert.equal(nodeState(store, runId, "design"), "running");
  executor.inflight.get(runId + ":design").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  assert.equal(nodeState(store, runId, "implement"), "running");
  executor.inflight.get(runId + ":implement").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  assert.equal(nodeState(store, runId, "review"), "running");
  // review fail 一次 → implement 重臂（rework 边）
  executor.inflight.get(runId + ":review").resolve({ ok: false, error: "驳回：缺测试", artifacts: [] }); await drain();
  assert.equal(nodeState(store, runId, "implement"), "running");
  executor.inflight.get(runId + ":implement").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  assert.equal(nodeState(store, runId, "review"), "running");
  executor.inflight.get(runId + ":review").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  assert.equal(nodeState(store, runId, "test"), "running");
  executor.inflight.get(runId + ":test").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  executor.inflight.get(runId + ":diff-stat").resolve({ ok: true, error: null, artifacts: ["src/a.ts M", "3 files changed"] }); await drain();   // C Task 5：改动清单节点
  assert.equal(nodeState(store, runId, "g2"), "waiting");
  engineDev.applyGateDecision(runId, "g2", "pass");
  await drain();
  executor.inflight.get(runId + ":mr-open").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  executor.inflight.get(runId + ":mr-push-check").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  executor.inflight.get(runId + ":mr-open-check").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  assert.equal(nodeState(store, runId, "deliver"), "running");
  executor.inflight.get(runId + ":deliver").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  assert.equal(store.getRun(runId).status, "succeeded");
  assert.equal(store.getRun(runId).templateId, "devflow-lite");
  assert.equal(store.getCandidate(key).stage, "shipped");
});
test("startRun 未知 templateId → 404 unknown-template（M4 T8）", async () => {
  const { store, engineDev } = setupDevflow();
  assert.throws(() => engineDev.startRun("o/r#issue#1", { templateId: "nope" }), /unknown-template/);
  assert.equal(store.listRuns().length, 0);   // 未建 run
});
test("startRun 显式 runId 参被采用（M4 契约补全，M5 后落账）", async () => {
  const { store, engine } = setup();
  const { runId } = engine.startRun("o/r#issue#1", { runId: "run-custom-1" });
  assert.equal(runId, "run-custom-1");
  assert.equal(store.getRun("run-custom-1").candidateKey, "o/r#issue#1");
});
test("M6 钉例(a)：mr-push-check 失败 → build 重臂 + 后代 skipped（评审 R3 后代失效）", async () => {
  const { store, engine, executor } = setup();
  const { runId } = engine.startRun("o/r#issue#1", {});
  await drain();
  executor.inflight.get(runId + ":build").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  executor.inflight.get(runId + ":verify").resolve({ ok: true, error: null, artifacts: [] }); await drain(); executor.inflight.get(runId + ":diff-stat").resolve({ ok: true, error: null, artifacts: ["src/a.ts M", "---", "3 files changed"] }); await drain();   // C Task 5：改动清单节点
  engine.applyGateDecision(runId, "g2", "pass"); await drain();
  executor.inflight.get(runId + ":mr-open").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  executor.inflight.get(runId + ":mr-push-check").resolve({ ok: false, error: "存在未提交改动: x.ts", artifacts: [] }); await drain();
  const run = store.getRun(runId);
  assert.equal(run.status, "running");   // 未 failed（rework 预算内）
  assert.equal(run.nodeStates.build.status, "running");   // 重臂且已派发
  assert.equal(run.nodeStates.verify.status, "skipped");   // 后代失效（R3）
  assert.equal(run.nodeStates.g2.status, "skipped");
  assert.equal(run.nodeStates["mr-open"].status, "skipped");
  assert.equal(run.nodeStates["mr-push-check"].status, "skipped");   // 失败源亦 skipped（error 保留供 upstream）
  assert.ok(run.nodeStates["mr-push-check"].error, "skipped 态 error 字段级保留（M7 T4/评审建议9）");   // M7 T4 断言②
});
test("M6 钉例(b)：全链恢复——build 重跑 → skipped 重激活 → g2 重过人工闸 → succeeded + deliver.mr 落痕", async () => {
  const { store, engine, executor } = setup();
  const { runId } = engine.startRun("o/r#issue#1", {});
  await drain();
  executor.inflight.get(runId + ":build").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  executor.inflight.get(runId + ":verify").resolve({ ok: true, error: null, artifacts: [] }); await drain(); executor.inflight.get(runId + ":diff-stat").resolve({ ok: true, error: null, artifacts: ["src/a.ts M", "---", "3 files changed"] }); await drain();   // C Task 5：改动清单节点
  engine.applyGateDecision(runId, "g2", "pass"); await drain();
  executor.inflight.get(runId + ":mr-open").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  executor.inflight.get(runId + ":mr-push-check").resolve({ ok: false, error: "存在未提交改动", artifacts: [] }); await drain();
  // build 重跑（带反馈）→ verify 重走 → g2 重过（人工）→ 三件 → deliver
  executor.inflight.get(runId + ":build").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  assert.equal(nodeState(store, runId, "verify"), "running");   // skipped 重激活
  executor.inflight.get(runId + ":verify").resolve({ ok: true, error: null, artifacts: [] }); await drain(); executor.inflight.get(runId + ":diff-stat").resolve({ ok: true, error: null, artifacts: ["src/a.ts M", "---", "3 files changed"] }); await drain();   // C Task 5：改动清单节点
  assert.equal(nodeState(store, runId, "g2"), "waiting");   // 人工重放行（§17.9 语义明示）
  engine.applyGateDecision(runId, "g2", "pass"); await drain();
  executor.inflight.get(runId + ":mr-open").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  executor.inflight.get(runId + ":mr-push-check").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  executor.inflight.get(runId + ":mr-open-check").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  executor.inflight.get(runId + ":deliver").resolve({ ok: true, error: null, artifacts: ["https://github.com/o/r/pull/9 标题 [OPEN]"] }); await drain();
  assert.equal(store.getRun(runId).status, "succeeded");
  assert.equal(store.getCandidate("o/r#issue#1").stage, "shipped");
  const evt = store.getRun(runId).history.find((h) => h.event === "deliver.mr");
  assert.ok(evt && evt.detail.includes("https://github.com/o/r/pull/9"));   // D4 落痕
});
test("M6 钉例(c)：mr-open 失败（maxReworks:2，评审 R2）→ rework 回 build 非 run failed", async () => {
  const { store, engine, executor } = setup();
  const { runId } = engine.startRun("o/r#issue#1", {});
  await drain();
  executor.inflight.get(runId + ":build").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  executor.inflight.get(runId + ":verify").resolve({ ok: true, error: null, artifacts: [] }); await drain(); executor.inflight.get(runId + ":diff-stat").resolve({ ok: true, error: null, artifacts: ["src/a.ts M", "---", "3 files changed"] }); await drain();   // C Task 5：改动清单节点
  engine.applyGateDecision(runId, "g2", "pass"); await drain();
  executor.inflight.get(runId + ":mr-open").resolve({ ok: false, error: "gh: 凭据无效", artifacts: [] }); await drain();
  assert.equal(store.getRun(runId).status, "running");   // 首败在预算内（R2 修复前此处即 failed）
  assert.equal(nodeState(store, runId, "build"), "running");
});
test("M6 钉例(d)：rework 反馈文本进 build prompt（upstreamOf error 优先，评审 R3 连带）", async () => {
  const { store, engine, executor } = setup();
  const { runId } = engine.startRun("o/r#issue#1", {});
  await drain();
  executor.inflight.get(runId + ":build").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  executor.inflight.get(runId + ":verify").resolve({ ok: true, error: null, artifacts: [] }); await drain(); executor.inflight.get(runId + ":diff-stat").resolve({ ok: true, error: null, artifacts: ["src/a.ts M", "---", "3 files changed"] }); await drain();   // C Task 5：改动清单节点
  engine.applyGateDecision(runId, "g2", "pass"); await drain();
  executor.inflight.get(runId + ":mr-open").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  executor.inflight.get(runId + ":mr-push-check").resolve({ ok: false, error: "存在未提交改动: a.ts", artifacts: [] }); await drain();
  // build 重派的 prompt 应含 check 的失败文本（fakeExecutor 记录 sent prompt）
  const buildSents = executor.sent.filter((s) => s.sessionId.endsWith(":build"));   // fake key 形如 run-xxx:build（无 attempt 段）
  assert.ok(buildSents.length >= 2, "build 应被重派（含反馈轮）");
  assert.ok(buildSents.at(-1).msg.text.includes("存在未提交改动: a.ts"), "反馈文本未进 build prompt");
});

// ---- 收敛 M1 Task 3（design-v2 §20 第 17 条③）：run.history 补记闸门 / 节点 / 回炉 / 终态 ----

test("run.history：run.started / node.start / node.done / gate.arrive / gate.pass / run.terminal 落痕（全链）", async () => {
  const { store, engine, executor } = setup();
  const { runId } = engine.startRun("o/r#issue#1", {});
  const ev = (name) => store.getRun(runId).history.filter((h) => h.event === name);
  await drain();
  for (const node of ["build", "verify", "diff-stat"]) { executor.inflight.get(runId + ":" + node).resolve({ ok: true, error: null, artifacts: [] }); await drain(); }
  assert.equal(ev("gate.arrive").length, 1); assert.equal(ev("gate.arrive")[0].detail, "g2");
  engine.applyGateDecision(runId, "g2", "pass"); await drain();
  for (const node of ["mr-open", "mr-push-check", "mr-open-check", "deliver"]) { executor.inflight.get(runId + ":" + node).resolve({ ok: true, error: null, artifacts: [] }); await drain(); }
  assert.equal(ev("run.started").length, 1); assert.ok(ev("run.started")[0].detail.startsWith("loop-v1 " + runId));
  assert.equal(ev("node.start").length, 7); assert.equal(ev("node.start")[0].detail, "build attempt=1");   // C Task 5：+diff-stat
  assert.equal(ev("node.done").length, 7); assert.equal(ev("node.done")[0].detail, "build ok");   // C Task 5：+diff-stat
  assert.equal(ev("gate.pass")[0].detail, "g2"); assert.equal(ev("node.rework").length, 0);
  assert.equal(ev("run.terminal").length, 1); assert.equal(ev("run.terminal")[0].detail, "succeeded");
});

test("run.history：回炉 node.done 带失败文本、node.rework 记回退目标；取消 run.terminal 带原因", async () => {
  const { store, engine, executor } = setup();
  const { runId } = engine.startRun("o/r#issue#1", {});
  const ev = (name) => store.getRun(runId).history.filter((h) => h.event === name);
  await drain();
  executor.inflight.get(runId + ":build").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  executor.inflight.get(runId + ":verify").resolve({ ok: false, error: "exit 1: 存在未提交改动", artifacts: [] }); await drain();
  assert.equal(ev("node.done").some((h) => h.detail === "verify failed: exit 1: 存在未提交改动"), true);
  assert.equal(ev("node.rework").length, 1); assert.equal(ev("node.rework")[0].detail, "verify -> build");
  assert.equal(ev("node.start").at(-1).detail, "build attempt=2");
  engine.cancelRun(runId, "user");
  assert.equal(ev("run.terminal").length, 1); assert.equal(ev("run.terminal")[0].detail, "cancelled (user)");
});

test("run.history：G1 驳回经 applyGateDecision 取消 run → gate.reject 与 run.terminal 落痕", async () => {
  const { store, engine } = setup();
  const { runId } = engine.startRun("o/r#issue#1", {});
  const ev = (name) => store.getRun(runId).history.filter((h) => h.event === name);
  await drain();
  engine.applyGateDecision(runId, "g1", "reject", null, "不做");   // C Task 3（P-28）：驳回必须带一句
  assert.equal(store.getRun(runId).status, "cancelled");
  assert.equal(ev("gate.reject").length, 1); assert.equal(ev("gate.reject")[0].detail, "g1 | note:不做");   // C Task 3：历史带备注
  assert.equal(ev("run.terminal").length, 1); assert.equal(ev("run.terminal")[0].detail, "cancelled (g1-rejected)");
});

test("deliver 成功 → 来源候选 delivery 记 PR 号与链接；链接仓库名不符则不记", async () => {
  const deliver = async (lastLine) => {
    const { store, engine, executor } = setup();
    const { runId } = engine.startRun("o/r#issue#1", {});
    await drain();
    for (const node of ["build", "verify", "diff-stat"]) { executor.inflight.get(runId + ":" + node).resolve({ ok: true, error: null, artifacts: [] }); await drain(); }
    engine.applyGateDecision(runId, "g2", "pass"); await drain();
    for (const node of ["mr-open", "mr-push-check", "mr-open-check"]) { executor.inflight.get(runId + ":" + node).resolve({ ok: true, error: null, artifacts: [] }); await drain(); }
    executor.inflight.get(runId + ":deliver").resolve({ ok: true, error: null, artifacts: ["url title state\n" + lastLine] });
    await drain();
    return store.getCandidate("o/r#issue#1").delivery;
  };
  assert.deepEqual(await deliver("https://github.com/o/r/pull/81 T [OPEN]"), { prNumber: 81, prUrl: "https://github.com/o/r/pull/81", merged: false, mergedAt: null });
  assert.deepEqual(await deliver("https://github.com/O/R/pull/82 T [OPEN]"), { prNumber: 82, prUrl: "https://github.com/O/R/pull/82", merged: false, mergedAt: null });   // 仓库名大小写不敏感
  assert.equal(await deliver("https://github.com/other/r/pull/9 x [OPEN]"), null);   // 仓库名不符：不记
});

// ---- K0 止血：命令闸门的全停口径（design-v2 §21 D61 / D63） ----
test("blockByGate：肇事节点记 failed(blocked-by-gate)、本 run 失败且不回炉、其余存活执行一并取消；留痕并发 failed 通知；已终态再拦返回空表", async () => {
  const events = [];
  const s = setup();
  const engine = makeEngine({ store: s.store, workspace: s.workspace, executor: s.executor, now: () => new Date(), concurrencyOf: () => 2, emit: (e) => { events.push(e); } });
  s.store.upsertCandidates([{ repo: "o/r", type: "issue", number: 2, title: "t2", author: "a", labels: [], createdAt: "", updatedAt: "", url: "U", meta: {}, pull: null, bodyExcerpt: "" }]);
  s.store.setStage("o/r#issue#2", "gating", "");
  const { runId } = engine.startRun("o/r#issue#1", {});
  const second = engine.startRun("o/r#issue#2", {});
  await drain();
  assert.equal(nodeState(s.store, runId, "build"), "running");
  assert.equal(nodeState(s.store, second.runId, "build"), "running");
  const stopped = engine.blockByGate(runId, "build", "blocked-by-gate");
  await drain();   // 被取消的在途节点迟到的结果：终态守卫应忽略
  assert.deepEqual(stopped, [runId, second.runId]);
  const run = s.store.getRun(runId);
  assert.deepEqual([run.status, run.nodeStates.build.status, run.nodeStates.build.error, run.nodeStates.verify.status], ["failed", "failed", "blocked-by-gate", "pending"]);
  assert.ok(run.history.some((h) => h.event === "gate.blocked" && h.detail === "build blocked-by-gate"), "留痕 gate.blocked");
  assert.equal(run.history.at(-1).event, "run.terminal");
  assert.equal(s.executor.inflight.has(runId + ":build"), false, "在途已取消");
  const other = s.store.getRun(second.runId);
  assert.deepEqual([other.status, other.cancelReason, other.nodeStates.build.status], ["cancelled", "blocked-by-gate", "cancelled"]);
  assert.equal(s.store.getCandidate("o/r#issue#1").stage, "held", "失败 → 挂起");
  assert.equal(s.store.getCandidate("o/r#issue#2").stage, "triaged", "取消 → 已分诊");
  assert.equal(events.filter((e) => e.type === "failed" && e.runId === runId && e.nodeId === "build" && e.error === "blocked-by-gate").length, 1, "failed 通知一条");
  assert.deepEqual(engine.blockByGate(runId, "build", "blocked-by-gate"), [], "已终态：不动");
});
// ---- C 计划 Task 2：clone 归码、errorDetail 落节点与投影（design-v2 §21 C-5/C-2）----
test("clone 失败归码：build 节点 error=clone-failed、errorDetail 保留原始串；failed 事件 error=clone-failed", async () => {
  const events = [];
  const s = setup({ failClone: true });
  const engine = makeEngine({ store: s.store, workspace: s.workspace, executor: s.executor, now: () => new Date(), concurrencyOf: () => 2, emit: (e) => { events.push(e); } });
  const { runId } = engine.startRun("o/r#issue#1", {});
  await drain(); await drain();
  const run = s.store.getRun(runId);
  assert.deepEqual([run.status, run.nodeStates.build.error, run.nodeStates.build.errorDetail], ["failed", "clone-failed", "workspace clone: clone down"]);
  assert.equal(events.at(-1).error, "clone-failed");
});

test("upstreamOf 读 errorDetail 优先：回炉反馈保留原始串（C-5：摘要=码，反馈要原文）", async () => {
  const { store, engine, executor } = setup();
  const key = "o/r#issue#1";
  const { runId } = engine.startRun(key, {});
  await drain();
  executor.inflight.get(runId + ":build").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  executor.inflight.get(runId + ":verify").resolve({ ok: false, error: "script-failed", errorDetail: "exit 1: 存在未提交改动\n", artifacts: [] }); await drain();
  assert.equal(nodeState(store, runId, "build"), "running");
  assert.ok(executor.lastArgs.upstream.some((u) => u.node === "verify" && u.text.includes("exit 1: 存在未提交改动")), "反馈拿的是 errorDetail 原文，不是码");
  assert.ok(!executor.lastArgs.upstream.some((u) => u.node === "verify" && u.text === "script-failed"), "码不进反馈");
});

test("summarizeRun：投影 cancelReason 与 errorDetail（C-2 行文案与失败卡「更多」的数据源）", async () => {
  const { summarizeRun } = await import("../src/engine/scheduler.mjs");
  const run = { id: "r", candidateKey: "k", status: "cancelled", cancelReason: "blocked-by-gate", waitingGate: null,
    nodeStates: { build: { status: "failed", error: "blocked-by-gate", errorDetail: "blocked-by-gate: 工具不在放行清单里：gh", attempt: 1, reworkCount: 0 } },
    snapshot: { nodes: [{ id: "build", name: "build", type: "agent" }], edges: [] }, history: [] };
  const s = summarizeRun(run);
  assert.equal(s.cancelReason, "blocked-by-gate");
  assert.equal(s.nodeStatuses[0].errorDetail, "blocked-by-gate: 工具不在放行清单里：gh");
  assert.equal(s.errorDetail, "blocked-by-gate: 工具不在放行清单里：gh", "顶层 errorDetail=首个失败节点的细节");
  const ok = summarizeRun({ ...run, status: "succeeded", cancelReason: undefined, nodeStates: { build: { status: "succeeded", error: null } } });
  assert.deepEqual([ok.cancelReason, ok.errorDetail, ok.nodeStatuses[0].errorDetail], [null, null, null], "无失败/无原因时三个新字段都是 null");
});
// ---- C 计划 Task 3：驳回备注通路 + P-28 引擎层断言（design-v2 §21 C-3/D27）----
test("applyGateDecision：驳回备注 → run.rejectNote + 下一轮构建拿到 rejectNote + 历史留痕；pass 清掉；空白驳回引擎层抛 gate-note-required（P-28）", async () => {
  const { store, engine, executor } = setup();
  const { runId } = engine.startRun("o/r#issue#1", {});
  await drain();
  executor.inflight.get(runId + ":build").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  executor.inflight.get(runId + ":verify").resolve({ ok: true, error: null, artifacts: [] }); await drain(); executor.inflight.get(runId + ":diff-stat").resolve({ ok: true, error: null, artifacts: ["src/a.ts M", "---", "3 files changed"] }); await drain();   // C Task 5：改动清单节点
  assert.equal(nodeState(store, runId, "g2"), "waiting", "build/verify 过后停在 G2");
  // P-28 引擎层：驳回没备注 → 抛 gate-note-required，且什么都没动
  assert.throws(() => engine.applyGateDecision(runId, "g2", "reject", null, "   "), /gate-note-required/);
  assert.equal(nodeState(store, runId, "g2"), "waiting", "空白驳回不生效");
  assert.equal(store.getRun(runId).rejectNote, undefined, "空白驳回不落备注");
  // 带备注驳回：落 run、交下一轮构建、历史留痕
  engine.applyGateDecision(runId, "g2", "reject", null, "  把日志打全  "); await drain();
  assert.equal(store.getRun(runId).rejectNote, "把日志打全", "去首尾空白");
  assert.equal(executor.lastArgs.rejectNote, "把日志打全", "备注交给下一轮构建（runAgentNode 入参）");
  assert.equal(nodeState(store, runId, "build"), "running", "驳回按 rejectTarget 回炉重派");
  assert.ok(store.getRun(runId).history.some((h) => h.event === "gate.reject" && h.detail === "g2 -> build | note:把日志打全"), "历史留痕带备注");
  assert.equal(summarizeRun(store.getRun(runId)).rejectNote, "把日志打全", "卡片回显的数据源");
  // 回炉后再到 G2，pass → rejectNote 清掉；pass 的备注也留痕
  executor.inflight.get(runId + ":build").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  executor.inflight.get(runId + ":verify").resolve({ ok: true, error: null, artifacts: [] }); await drain(); executor.inflight.get(runId + ":diff-stat").resolve({ ok: true, error: null, artifacts: ["src/a.ts M", "---", "3 files changed"] }); await drain();   // C Task 5：改动清单节点
  assert.equal(nodeState(store, runId, "g2"), "waiting");
  engine.applyGateDecision(runId, "g2", "pass", null, "LGTM");
  assert.equal(store.getRun(runId).rejectNote, null, "pass 清掉已消费的反馈");
  assert.ok(store.getRun(runId).history.some((h) => h.event === "gate.pass" && h.detail === "g2 | note:LGTM"), "pass 的备注也留痕");
});
// ---- C 计划 Task 6（P-24/P-22/G-10）：cancelRun 终态守卫 + resumeBlocked 免计次 + 派发令牌守卫 ----
test("cancelRun 终态守卫：对 failed 的执行再取消 → run-already-terminal，编排与历史不被改写（P-24）", async () => {
  const s = setup();
  const engine = makeEngine({ store: s.store, workspace: s.workspace, executor: s.executor, now: () => new Date(), concurrencyOf: () => 2 });
  const { runId } = engine.startRun("o/r#issue#1", {});
  await drain();
  s.executor.inflight.get(runId + ":build").resolve({ ok: false, error: "boom", artifacts: [] }); await drain();
  assert.equal(s.store.getRun(runId).status, "failed");
  const histBefore = s.store.getRun(runId).history.length;
  assert.throws(() => engine.cancelRun(runId, "user"), /run-already-terminal/);
  const run = s.store.getRun(runId);
  assert.deepEqual([run.status, run.history.length], ["failed", histBefore], "失败记录不被改写");
});

test("resumeBlocked：被全停连带的执行「继续」免计次重派——attempt 顶到 99 也不加一、不抛 attempt-exhausted、run 回 running；非被全停取消的 run 409（P-22）", async () => {
  const s = setup();
  s.store.upsertCandidates([{ repo: "o/r", type: "issue", number: 2, title: "t2", author: "a", labels: [], createdAt: "", updatedAt: "", url: "U", meta: {}, pull: null, bodyExcerpt: "" }]);
  s.store.setStage("o/r#issue#2", "gating", "");
  const engine = makeEngine({ store: s.store, workspace: s.workspace, executor: s.executor, now: () => new Date(), concurrencyOf: () => 2 });
  const guilty = engine.startRun("o/r#issue#1", {});
  const linked = engine.startRun("o/r#issue#2", {});
  await drain();
  engine.blockByGate(guilty.runId, "build", "blocked-by-gate"); await drain();
  assert.equal(s.store.getRun(linked.runId).status, "cancelled");
  assert.equal(s.store.getRun(linked.runId).cancelReason, "blocked-by-gate", "连带取消，原因码 blocked-by-gate");
  const before = s.store.getRun(linked.runId);
  s.store.saveRun({ ...before, nodeStates: { ...before.nodeStates, build: { ...before.nodeStates.build, attempt: 99 } } });   // 次数早用完也一样
  engine.resumeBlocked(linked.runId); await drain();
  const run = s.store.getRun(linked.runId);
  assert.equal(run.status, "running");
  assert.equal(run.nodeStates.build.status, "running");
  assert.equal(run.nodeStates.build.attempt, 99, "attempt 不加一（免计次）");
  assert.equal(run.cancelReason, null);
  assert.ok(run.history.some((h) => h.event === "run.resumed" && h.detail === "blocked-by-gate"), "留痕 run.resumed");
  assert.equal(s.store.getCandidate("o/r#issue#2").stage, "building", "候选阶段随 run 回 building");
  engine.cancelRun(linked.runId, "user");
  assert.throws(() => engine.resumeBlocked(linked.runId), /resume-requires-blocked-cancelled/, "非被全停取消的 run 不可 resume");
});

test("resumeBlocked 后被取消节点迟到的 cancelled 结果被忽略：run 不被打回 failed，新派发的在途句柄仍在（G-10 派发令牌）", async () => {
  const s = setup();
  s.store.upsertCandidates([{ repo: "o/r", type: "issue", number: 2, title: "t2", author: "a", labels: [], createdAt: "", updatedAt: "", url: "U", meta: {}, pull: null, bodyExcerpt: "" }]);
  s.store.setStage("o/r#issue#2", "gating", "");
  const engine = makeEngine({ store: s.store, workspace: s.workspace, executor: s.executor, now: () => new Date(), concurrencyOf: () => 2 });
  const guilty = engine.startRun("o/r#issue#1", {});
  const linked = engine.startRun("o/r#issue#2", {});
  await drain();
  engine.blockByGate(guilty.runId, "build", "blocked-by-gate");   // 不先 drain：连带 run 的 cancelled 结果还在微任务里排队
  engine.resumeBlocked(linked.runId);
  await drain();
  const run = s.store.getRun(linked.runId);
  assert.equal(run.status, "running", "迟到的 cancelled 不把刚恢复的 run 打回 failed");
  assert.equal(run.nodeStates.build.status, "running", "节点仍是新派发的 running");
  assert.ok(s.executor.inflight.has(linked.runId + ":build"), "新派发的在途句柄在（可放行，未被旧结果误删）");
  s.executor.inflight.get(linked.runId + ":build").resolve({ ok: true, error: null, artifacts: [] }); await drain();
  assert.equal(s.store.getRun(linked.runId).nodeStates.verify.status, "running", "放行后链路照常推进");
});
