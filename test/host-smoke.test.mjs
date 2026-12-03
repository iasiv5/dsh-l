import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, chmodSync, existsSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { buildRuntime } from "../src/host.mjs";

// host 装配冒烟（M5 T7，评审 R1-1 根因防线）：buildRuntime 直驱（host.mjs:65 导出面，返回 {dir, store, handlers, table, workspace, engine}），
// 最小 ctx stub（inject 八项缺席面走既有 UNWIRED/缺省）。绿基线任务——红证=一次性变异（断开 templates/listRoles 注入→红→还原，评审 R-8）。
// DSH_L_DATA 隔离（评审 R-7）：paths.dataDir() 依赖该 env；setup 设 tmp、teardown 还原。
// 异步 ensure 在 tmp+ghBin ENOENT 下确定性失败→引擎 catch 收敛 run failed（不真实出网/clone——预期路径，只断同步面，评审执行细节）。

const setupEnv = () => {
  const prev = process.env.DSH_L_DATA;
  process.env.DSH_L_DATA = mkdtempSync(join(tmpdir(), "dsh-l-smoke-"));
  return () => { if (prev === undefined) delete process.env.DSH_L_DATA; else process.env.DSH_L_DATA = prev; };
};

const stubCtx = () => ({
  credentials: { set: async () => {}, resolve: async () => null },
  workingDirectory: { set: async () => {} },
  approval: { setPolicy: async () => {} },
  agents: { create: async () => { throw new Error("not used in smoke"); } },
  llm: {}, timer: {}, webServer: {}, agentDefaultModel: null,
  on: () => () => {},   // K0：buildRuntime 在装配期用 ctx.on 挂命令闸门，桩 ctx 也要有
});

const seed = (store) => {
  store.upsertCandidates([{ repo: "o/r", type: "issue", number: 1, title: "t", author: "a", labels: [], createdAt: "", updatedAt: "", url: "U", meta: {}, pull: null, bodyExcerpt: "" }]);
  store.setStage("o/r#issue#1", "gating", "");
};

test("host 冒烟①：buildRuntime 不抛 + 路由表关键键在位（M4/M2 注入面回归锚）", () => {
  const restore = setupEnv();
  try {
    const rt = buildRuntime(stubCtx(), {});
    for (const key of ["/dsh-l/run/start", "/dsh-l/feishu/test", "/dsh-l/models", "/dsh-l/triage", "/dsh-l/settings", "/dsh-l/watch", "/dsh-l/credential", "/dsh-l/credential/verify"]) {   // M7 §16-4：断言扩集（Task 7 增凭据端点）
      assert.ok(rt.table[key], "路由表缺 " + key);
    }
    assert.ok(rt.table["/dsh-l/credential"].PUT && rt.table["/dsh-l/credential"].DELETE, "/dsh-l/credential 需 PUT+DELETE");
    assert.ok(rt.table["/dsh-l/credential/verify"].POST, "/dsh-l/credential/verify 需 POST");
  } finally { restore(); }
});
// M7 T1：捕获型 stub（prompt 走 handle.agent.send 通道——评审问题2 实文修正）
const stubCtxCapture = () => {
  const captured = { create: [], send: [], handlers: [] };
  const ctx = {
    credentials: { set: async () => {}, resolve: async () => null },
    workingDirectory: { set: async () => {} },
    approval: { setPolicy: async () => {} },
    on: (ev, fn) => { if (ev === "session/event") captured.handlers.push(fn); return () => {}; },
    agentDefaultModel: null,
    agents: { create: async (opts) => { const sessionId = opts.sessionId;
      captured.create.push({ sessionId, opts });
      return { agent: { send: (msg) => captured.send.push({ sessionId, msg }) } };
    } },
    llm: {}, timer: {}, webServer: {},
  };
  return { ctx, captured };
};
const FAKE_GH = `#!/usr/bin/env bash
# 评审问题4 豁免口径：tmp 内自建假 gh（clone=本地 git init+seed；其余输出 JSON），无网络无远端
if [ "$1" = "repo" ] && [ "$2" = "clone" ]; then
  mkdir -p "$4" && cd "$4" || exit 1
  git init -q
  git -c user.email=a@b -c user.name=t commit --allow-empty -q -m seed
  exit 0
fi
echo '{"url":"https://x/pr/1","title":"T","state":"OPEN","headRefOid":"x"}'
exit 0`;
const waitFor = async (fn, timeout = 5000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > timeout) throw new Error("waitFor timeout"); await new Promise((r) => setTimeout(r, 10)); } };

test("host 冒烟⑤：auth 路由形状锁（Task 7）——gates/credential 键在位 + credential.configured 经 store 生效", async () => {
  const restore = setupEnv();
  try {
    const rt = buildRuntime(stubCtx(), {});
    rt.store.setCredential({ token: "tk", source: "device-flow", scopes: ["repo", "read:org"], verifiedAt: "T0", healthy: true });
    const st = await rt.table["/dsh-l/auth"].GET();   // 真实 github provider 注入（gh 探测为本地 spawn，无出网）
    assert.deepEqual(["ghInstalled" in st.gates, "ghLogin" in st.gates, "credentialOk" in st.gates], [true, true, true]);
    assert.equal(st.credential.configured, true);
    assert.equal(st.credential.source, "device-flow");
    assert.ok(typeof rt.table["/dsh-l/credential"].DELETE === "function");
  } finally { restore(); }
});
// ---- 收敛 M1 Task 5/6/7：宿主可选服务桩（ctx.get）与会话归属 / 标题 / 归档的端到端冒烟 ----
const hostFakes = () => {
  const calls = { create: [], attach: [], archive: [], rename: [] };
  const registry = {
    create: async (p, t) => { calls.create.push([p, t]); },
    resolveByPath: async (p) => ({ attachSession: async (id) => { calls.attach.push([p, id]); } }),
    archiveSession: async (id, o) => { calls.archive.push([id, o]); },
  };
  const titles = { get: () => undefined, rename: (_s, title) => { calls.rename.push(title); return {}; } };
  return { calls, get: (name) => ({ workspaceRegistry: registry, sessionTitle: titles })[name] };
};

test("host 冒烟⑦：分诊会话端到端——标题「分诊 · 1 条」→ 挂接 → 用完归档 { stopActivity: true }", async () => {
  const restore = setupEnv();
  try {
    // makeTriage 本任务改为导出；第三参不注入时 triage 是 UNWIRED，postTriage 返回 502 triage-not-wired。
    const { makeTriage } = await import("../src/host.mjs");
    const { ctx, captured } = stubCtxCapture();
    const f = hostFakes();
    ctx.get = f.get;
    const ROW = { key: "o/r#issue#1", validity: "high", urgency: "P1", action: "start", reason: "r" };
    ctx.agents.create = async (opts) => {
      const sid = opts.sessionId;
      return { agent: { send: async () => {
        captured.send.push({ sessionId: sid });
        queueMicrotask(() => {
          for (const fn of captured.handlers) {
            fn({ id: sid }, { type: "assistant/message", data: { message: { role: "assistant", content: [{ type: "text", text: "```json\n" + JSON.stringify([ROW]) + "\n```" }] } } });   // 宿主的 session 参数是对象，onSessionEvent 取 session.id
            fn({ id: sid }, { type: "turn/end", data: { reason: { kind: "completed" } } });
          }
        });
      } }, dispose: async () => {} };
    };
    const rt = buildRuntime(ctx, {}, { makeTriage });
    seed(rt.store);
    rt.store.setStage("o/r#issue#1", "inbox", "");
    const r = await rt.handlers.postTriage({ keys: ["o/r#issue#1"], lang: "zh-CN" });
    assert.equal(r.updated.length, 1);
    assert.deepEqual(f.calls.rename, ["分诊 · 1 条"]);
    assert.equal(f.calls.attach.at(-1)[1].startsWith("dsh-l-triage-"), true);
    assert.deepEqual(f.calls.archive.map(([id, o]) => [id.startsWith("dsh-l-triage-"), o]), [[true, { stopActivity: true }]]);
  } finally { restore(); }
});

test("host 冒烟⑧：work/default-dir 路由在位；getState.paths；workspaceTitleOf 与 resolveLocalDir 装配（ctx.get 桩）", async () => {
  const restore = setupEnv();
  try {
    const { ctx } = stubCtxCapture();
    const registry = {
      create: async () => {},
      resolveByPath: async (p) => (p.endsWith("/workspaces") ? { title: "DSH Loop Forge", attachSession: async () => {} } : undefined),
      archiveSession: async () => {},
    };
    ctx.get = (name) => ({ workspaceRegistry: registry })[name];
    const rt = buildRuntime(ctx, {});
    assert.equal(typeof rt.table["/dsh-l/work/default-dir"]?.GET, "function", "路由在位");
    rt.store.setAuth({ account: "o", login: "o" });
    const st = await rt.handlers.getState();
    assert.deepEqual(st.paths, { dataDir: rt.dir, workspacesDir: join(rt.dir, "workspaces") });
    const ws = await rt.handlers.getWorkspaceStatus(null, { url: "/dsh-l/work/workspace-status?cwd=" + encodeURIComponent(join(rt.dir, "workspaces")) });
    assert.equal(ws.workspaceTitle, "DSH Loop Forge");   // workspaceTitleOf 经 ctx.get 的注册表解析
    const dd = await rt.handlers.getWorkDefaultDir(null, { url: "/dsh-l/work/default-dir?repo=o/zz-no-such-repo-9f3" });
    assert.deepEqual([dd.repo, dd.cwd, dd.exists, dd.workspaceTitle], ["o/zz-no-such-repo-9f3", null, false, null]);   // resolveLocalDir 装配（机器无关的未命中）
  } finally { restore(); }
});

// ---- K0 止血：命令闸门（design-v2 §21 D61 / D63）----
// ---- K0 止血：分诊会话不装工具（design-v2 §21 D51 前半）----
test("host 冒烟⑩：分诊会话不装工具——setup 先 restrict({ allow: [] })，再挂 guard 兜底，最后才选模型", async () => {
  const restore = setupEnv();
  try {
    const { makeTriage } = await import("../src/host.mjs");
    const created = [];
    const ctx = {
      agentDefaultModel: { currentSelection: () => ({ provider: "p", model: "m" }) },
      agents: { create: async (opts) => { created.push(opts); return { agent: { send: async () => {} }, dispose: async () => {} }; } },
      on: () => () => {}, get: () => undefined,
    };
    const triage = makeTriage(ctx, join(mkdtempSync(join(tmpdir(), "dsh-l-t10-")), "ws"));
    const CAND = { key: "o/r#issue#1", type: "issue", repo: "o/r", number: 1, title: "t", labels: [], meta: {}, pull: null, bodyExcerpt: "" };
    const r = await triage.runTriage({ candidates: [CAND], lang: "zh-CN", timeoutMs: 5 });   // 假 agent 不回事件 → 走超时收尾，只为走完一次 createAgent
    assert.equal(r.failed, "agent-timeout");   // C Task 4：归码
    assert.equal(created.length, 1);
    const order = [];
    const agentCtx = { tools: {
      restrict: (filter) => { order.push(["restrict", filter]); return () => {}; },
      guard: (guard) => { order.push(["guard", guard]); return () => {}; },
    } };
    const agent = { model: { select: (sel) => order.push(["select", sel]) } };
    await created[0].setup(agentCtx, agent);
    assert.deepEqual(order.map((x) => x[0]), ["restrict", "guard", "select"]);
    assert.deepEqual(order[0][1], { allow: [] });
    assert.equal(order[1][1]({ name: "bash", arguments: {} }), "dsh-l triage: this session runs without tools", "guard 兜底：任何调用都拒");
    assert.deepEqual([order[2][1].provider, order[2][1].model], ["p", "m"]);
  } finally { restore(); }
});

// ---- 孤儿恢复接线（评审 R2-1c：防「静默死代码」回归——冒烟①走不到恢复行）----
test("host 冒烟⑪：buildRuntime 启动即 recover——DSH_L_DATA 预置在途 run，logger 探针钉「启动期被调」（评审 impl-R2 修法：恒真 includes 已删，钉 logger + 确定终态）", () => {
  const restore = setupEnv();
  try {
    const dataDir = process.env.DSH_L_DATA;
    const logLines = [];
    // 预置：buildRuntime 之前写同一路径的 store.json（createStore 同路径打开）——
    // 用无 sha 的 ci-wait 分支验证接线：同步收线 interrupted:1、零异步（不真开网，评审 R2 第2项-2）
    mkdirSync(dataDir, { recursive: true });
    writeFileSync(join(dataDir, "store.json"), JSON.stringify({
      version: 5,
      repos: [], ingestLog: [],
      candidates: { "o/x#issue#1": { key: "o/x#issue#1", repo: "o/x", type: "issue", number: 1, title: "t", stage: "building", triage: null, currentRunId: "run-orphan-smoke", history: [], meta: {}, labels: [], pull: null, delivery: null, work: null, replies: null, commentCount: 0 } },
      runs: { "run-orphan-smoke": { id: "run-orphan-smoke", key: "o/x#issue#1", repo: "o/x", branch: "dsh-l/issue-1", pr: null, ci: { state: "pending", log: null }, status: "ci-wait", rounds: 1, startedAt: "2026-12-02T00:00:00Z", history: [] } },
      settings: {}, workSessions: [], auth: {},
    }));
    const ctx = { ...stubCtx(), logger: { info: (...a) => logLines.push(a.join(" ")), warn: () => {} } };
    const rt = buildRuntime(ctx, {});
    // impl-R2 修法：interrupted:1 按实现必打 [dsh-l] runner.recover 日志——这就是「启动期 recover 被调」的可观测探针
    const hit = logLines.find((x) => x.includes("runner.recover") && x.includes("interrupted=1"));
    assert.ok(hit, "启动期 recover 被调且计数正确（logger 探针）");
    const r = rt.store.getRun("run-orphan-smoke");
    assert.equal(r.status, "failed", "无 sha ci-wait 收线终态");
    assert.equal(r.error, "agent-interrupted", "归因码");
    assert.equal(rt.runner.recover().resumed, 0, "二次 recover 幂等：无残留可恢复项");
  } finally { restore(); }
});
