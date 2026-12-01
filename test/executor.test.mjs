import test from "node:test";
import assert from "node:assert/strict";
import { makeExecutor, composeAgentPrompt } from "../src/engine/executor.mjs";
const fakeChild = ({ code = 0 } = {}) => {
  const listeners = {};
  const child = {
    killed: false, signals: [],
    stdout: { on: (ev, fn) => { listeners["out:" + ev] = fn; } },
    stderr: { on: (ev, fn) => { listeners["err:" + ev] = fn; } },
    on: (ev, fn) => { listeners["exit:" + ev] = fn; },
    kill: (sig) => { child.killed = true; child.signals.push(sig); listeners["exit:close"]?.(child.exitCode ?? code); },
    emitExit: (c = code) => { child.exitCode = c; listeners["exit:close"]?.(c); },
    emitOut: (t) => listeners["out:data"]?.(Buffer.from(t)),
    emitErr: (t) => listeners["err:data"]?.(Buffer.from(t)),
  };
  return child;
};

test("runScriptNode：exit 0 → ok，尾部恰 2048 入 artifacts", async () => {
  let spawned = null;
  const ex = makeExecutor({ spawn: (cmd, opts) => { spawned = { cmd, opts, child: fakeChild({ code: 0 }) }; return spawned.child; } });
  const { promise, cancel } = ex.runScriptNode({ node: { id: "s", script: "npm test" }, cwd: "/w" });
  await Promise.resolve();
  spawned.child.emitOut("x".repeat(3000)); spawned.child.emitErr("warn"); spawned.child.emitExit(0);
  const r = await promise;
  assert.equal(r.ok, true);
  assert.equal(r.artifacts[0].length, 2048);   // 评审 R2-1：恰 2048，无省略号前缀
  assert.ok(r.artifacts[1].includes("warn"));
  assert.equal(spawned.opts.cwd, "/w");
  assert.equal(spawned.opts.shell, true);
  assert.equal(typeof cancel, "function");
});
test("runScriptNode：非零退出 → ok:false；cancel → SIGTERM 且 promise 以 cancelled 决议", async () => {
  let c1 = null;
  const ex = makeExecutor({ spawn: () => { c1 = fakeChild({ code: 1 }); return c1; } });
  const p = ex.runScriptNode({ node: { id: "s", script: "exit 1" }, cwd: "/w" }).promise;
  c1.emitExit(1);   // 评审 R2-1：不 emit 则 promise 挂到 600s 超时
  const r = await p;
  assert.equal(r.ok, false);
  let killed = null;
  const ex2 = makeExecutor({ spawn: () => { const c = fakeChild({ code: 0 }); killed = c; return c; } });
  const { promise, cancel } = ex2.runScriptNode({ node: { id: "s", script: "sleep 999" }, cwd: "/w" });
  cancel();
  const r2 = await promise;
  assert.equal(r2.ok, false);
  assert.match(r2.error, /cancelled/);
  assert.deepEqual(killed.signals, ["SIGTERM"]);
});
test("runScriptNode：超时 → ok:false error=script timeout", async () => {
  const ex = makeExecutor({ spawn: () => fakeChild({ code: 0 }), scriptTimeoutMs: 30 });
  const r = await ex.runScriptNode({ node: { id: "s", script: "sleep 999" }, cwd: "/w" }).promise;
  assert.equal(r.ok, false);
  assert.equal(r.error, "script-timeout"); assert.equal(r.errorDetail, "script timeout");   // C Task 1：摘要=码，原文在 errorDetail
});

// ---- Task 5：agent 节点执行器（world 注入）与 composeAgentPrompt ----
const fakeWorld = () => {
  const w = { events: [], created: [], sent: [], policies: [], cwds: [], sessionId: null,
    onSessionEvent: (fn) => { w.events.push(fn); return () => {}; },
    createAgent: async (sessionId, opts) => { w.created.push({ sessionId, opts }); w.sessionId = sessionId;
      const agent = { send: async (msg) => w.sent.push({ sessionId, msg }), cancel: async (c) => { w.cancelled = c; } };
      w.agent = agent;
      return { agent, dispose: () => { w.disposed = true; } }; },
    userMessage: (text) => ({ text }),
    sleep: () => Promise.resolve(),
    setPolicy: (agent, p) => w.policies.push(p),
    setWorkingDirectory: (agent, cwd) => w.cwds.push(cwd),
    finish: (kind) => w.events.forEach((fn) => fn(w.sessionId, { type: "turn/end", data: { reason: { kind } } })),
  };
  return w;
};
const agentRun = (attempt = 0) => ({ id: "r1", nodeStates: { build: { attempt } }, snapshot: { nodes: [], edges: [] } });

test("composeAgentPrompt：rolePrompt + 任务包 + 上游段", () => {
  const p = composeAgentPrompt({ rolePrompt: "纪律句", taskPackage: { kind: "dsh-l.task-package", instructions: { goal: "g" } }, upstream: [{ node: "verify", text: "2 failed" }] });
  assert.ok(p.startsWith("纪律句"));
  assert.ok(p.includes("dsh-l.task-package"));
  assert.ok(p.includes("上游节点输出"));
  assert.ok(p.includes("verify"));
  assert.throws(() => composeAgentPrompt({ rolePrompt: "", taskPackage: { a: 1 } }), /rolePrompt/);
});
test("runAgentNode：completed → ok；auto→never 映射；cwd 注入；成功不 dispose；sessionId :1", async () => {
  const w = fakeWorld();
  const ex = makeExecutor({ world: w, spawn: () => fakeChild() });
  const node = { id: "build", type: "agent" };
  const { promise } = ex.runAgentNode({ run: agentRun(0), node, cwd: "/ws", taskPackage: { kind: "dsh-l.task-package" }, upstream: [], rolePrompt: "纪律句", executionPolicy: "auto" });
  await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
  w.finish("completed");
  const r = await promise;
  assert.equal(r.ok, true);
  assert.equal(w.policies[0], "never");
  assert.deepEqual(w.cwds, ["/ws"]);
  assert.equal(w.disposed, undefined);
  assert.match(w.created[0].sessionId, /^dsh-l:run:r1:build:1$/);
  assert.ok(w.sent[0].msg.text.includes("纪律句"));
});
test("runAgentNode：非 completed fail-closed 且 dispose", async () => {
  const w = fakeWorld();
  const ex = makeExecutor({ world: w, spawn: () => fakeChild() });
  const { promise } = ex.runAgentNode({ run: agentRun(), node: { id: "build", type: "agent" }, cwd: "/ws", taskPackage: {}, upstream: [], rolePrompt: "审查", executionPolicy: "ask" });
  await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
  w.finish("blocked");
  const r = await promise;
  assert.equal(r.ok, false);
  assert.equal(r.error, "model-no-reply"); assert.equal(r.errorDetail, "turn-end:blocked");   // C Task 1
  assert.equal(w.disposed, true);
});
test("runAgentNode：cancel → dispose + cancelled", async () => {
  const w = fakeWorld();
  const ex = makeExecutor({ world: w, spawn: () => fakeChild() });
  const { promise, cancel } = ex.runAgentNode({ run: agentRun(), node: { id: "build", type: "agent" }, cwd: "/ws", taskPackage: {}, upstream: [], rolePrompt: "审查", executionPolicy: "ask" });
  await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
  cancel();
  const r = await promise;
  assert.equal(r.ok, false);
  assert.match(r.error, /cancelled/);
  assert.equal(w.disposed, true);
});
test("runAgentNode：超时 fail-closed", async () => {
  const w = fakeWorld();
  const ex = makeExecutor({ world: w, spawn: () => fakeChild(), agentTimeoutMs: 20 });
  const r = await ex.runAgentNode({ run: agentRun(), node: { id: "build", type: "agent" }, cwd: "/ws", taskPackage: {}, upstream: [], rolePrompt: "审查", executionPolicy: "ask" }).promise;
  assert.equal(r.ok, false);
  assert.equal(r.error, "agent-timeout"); assert.equal(r.errorDetail, "timeout");   // C Task 1
});
test("runAgentNode：resume/resumeSeq → sessionId 追加 :resume<seq> 且 attempt 不加一（评审 R1-11）", async () => {
  const w = fakeWorld();
  const ex = makeExecutor({ world: w, spawn: () => fakeChild() });
  const { promise } = ex.runAgentNode({ run: { id: "r9", nodeStates: { build: { attempt: 2 } }, snapshot: { nodes: [], edges: [] } }, node: { id: "build", type: "agent" }, cwd: "/ws", taskPackage: {}, upstream: [], rolePrompt: "审查", executionPolicy: "ask", resume: true, resumeSeq: 2 });
  await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
  w.finish("completed");
  await promise;
  assert.equal(w.created[0].sessionId, "dsh-l:run:r9:build:2:resume2");
});

test("composeAgentPrompt：rolePrompt 空则 throw；非空拼接上游", () => {
  assert.throws(() => composeAgentPrompt({ rolePrompt: "", taskPackage: {} }), /rolePrompt/);
  const p = composeAgentPrompt({ rolePrompt: "实现代码", taskPackage: { kind: "x" }, upstream: [{ node: "review", text: "fix bug" }] });
  assert.ok(p.startsWith("实现代码"));
  assert.ok(p.includes("x"));
  assert.ok(p.includes("review"));
});
test("脱密守护（M6 T5/评审 R8-②；K0 D62 改写默认口径）：脚本节点默认拿干净环境，三个空目录建在执行目录的 .git 下", async () => {
  let capturedEnv = null; const made = [];
  const ex = makeExecutor({ mkdir: (dir, opts) => { made.push([dir, opts]); }, spawn: (script, opts) => {
    capturedEnv = opts.env;
    const child = { stdout: { on: () => {} }, stderr: { on: () => {} }, on: (ev, cb) => { if (ev === "close") setImmediate(() => cb(0)); } };
    return child;
  } });
  const r = await ex.runScriptNode({ node: { id: "verify", script: "true" }, cwd: "/ws" }).promise;
  assert.equal(r.ok, true);
  assert.ok(capturedEnv, "env 未捕获");
  const keys = Object.keys(capturedEnv);
  assert.equal(keys.some((k) => /(KEY|PASSWORD|SECRET|TOKEN)/.test(k) || k.startsWith("DSH_") || k === "SSH_AUTH_SOCK"), false, "不该出现的键: " + keys.join(","));
  const home = join("/ws", ".git", "dsh-l-env", "home");
  assert.deepEqual([capturedEnv.HOME, capturedEnv.GH_CONFIG_DIR, capturedEnv.npm_config_cache], [home, join(home, "gh"), join(home, "npm-cache")]);
  assert.deepEqual([capturedEnv.GIT_CONFIG_GLOBAL, capturedEnv.GIT_CONFIG_NOSYSTEM, capturedEnv.GIT_TERMINAL_PROMPT], ["/dev/null", "1", "0"]);
  assert.deepEqual(made.map((m) => m[0]), [home, join(home, "gh"), join(home, "npm-cache")], "三个目录都建");
  assert.deepEqual(made[0][1], { recursive: true, mode: 0o700 });
  assert.equal(typeof capturedEnv.PATH, "string", "PATH 保留");
});

// ---- 开工会话（Work Session）Task 10：onSessionBound 持久化回调（R1-8） ----

test("onSessionBound：createAgent 成功即回调确定性 sessionId；缺省 no-op 不炸", async () => {
  const w = fakeWorld();
  const bound = [];
  const ex = makeExecutor({ world: w, spawn: () => fakeChild(), onSessionBound: (run, nodeId, sessionId) => bound.push({ runId: run.id, nodeId, sessionId }) });
  const node = { id: "build", type: "agent" };
  const { promise } = ex.runAgentNode({ run: agentRun(0), node, cwd: "/ws", taskPackage: { kind: "dsh-l.task-package" }, upstream: [], rolePrompt: "纪律句", executionPolicy: "ask" });
  await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
  const boundBeforeFinish = bound.length;   // 先采样后 finish（断言不得打断 sleep 空转环——否则文件悬挂）
  w.finish("completed");
  const r = await promise;
  assert.equal(r.ok, true);
  assert.equal(boundBeforeFinish, 1, "create 后即回调（先于 turn 完成）");
  assert.deepEqual(bound[0], { runId: "r1", nodeId: "build", sessionId: "dsh-l:run:r1:build:1" });

  const w2 = fakeWorld();
  const ex2 = makeExecutor({ world: w2, spawn: () => fakeChild() });   // 缺省 no-op
  const { promise: p2 } = ex2.runAgentNode({ run: agentRun(1), node: { id: "build", type: "agent" }, cwd: "/ws", taskPackage: {}, upstream: [], rolePrompt: "r" });
  await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
  w2.finish("completed");
  assert.equal((await p2).ok, true);
});

test("runScriptNode：非零退出的失败记录含 stdout 尾部（检查脚本诊断不再丢失）", async () => {
  let c1 = null;
  const ex = makeExecutor({ spawn: () => { c1 = fakeChild({ code: 1 }); return c1; } });
  const p1 = ex.runScriptNode({ node: { id: "s", script: "check" }, cwd: "/w" }).promise;
  c1.emitOut("存在未提交改动\n"); c1.emitExit(1);
  assert.equal((await p1).error, "script-failed"); assert.equal((await p1).errorDetail, "exit 1: 存在未提交改动\n");   // C Task 1
  let c2 = null;
  const ex2 = makeExecutor({ spawn: () => { c2 = fakeChild({ code: 1 }); return c2; } });
  const p2 = ex2.runScriptNode({ node: { id: "s", script: "check" }, cwd: "/w" }).promise;
  c2.emitErr("E\n"); c2.emitOut("O"); c2.emitExit(1);
  assert.equal((await p2).error, "script-failed"); assert.equal((await p2).errorDetail, "exit 1: E\nO");   // C Task 1
});

test("runAgentNode：创建后先 attach(sessionId) 再 send", async () => {
  const order = [];
  const w = fakeWorld();
  w.attach = async (sid) => { order.push("attach:" + sid); };
  const baseCreate = w.createAgent;
  w.createAgent = async (sessionId, opts) => {
    const h = await baseCreate(sessionId, opts);
    const baseSend = h.agent.send;
    h.agent.send = async (...a) => { order.push("send"); return baseSend(...a); };
    return h;
  };
  const run = { ...agentRun(1), candidateKey: "o/r#issue#1" };   // agentRun 默认 attempt 0 → :1；真实引擎首试 attempt=1 → :2
  const { promise } = makeExecutor({ world: w }).runAgentNode({ run, node: { id: "build", type: "agent" }, cwd: "/ws", taskPackage: {}, upstream: [], rolePrompt: "r" });
  await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
  // 先收尾再断言：红态下若先断言再 finish，断言抛错后执行器的微任务轮询会饿死事件循环（整文件挂死）。
  const head = order.slice();
  w.finish("completed");
  assert.equal((await promise).ok, true);
  assert.equal(head[0], "attach:dsh-l:run:r1:build:2");
  assert.equal(head.at(-1), "send");
});

// 新导出用顶层动态导入引入（Task 6 硬规则）：红态下符号为 undefined、文件仍正常加载，红落在调用行。
const { nodeSessionTitle } = await import("../src/engine/executor.mjs");

test("nodeSessionTitle：仓库名#号 · 节点名 圈号；runAgentNode 创建后 setTitle 先于 send", async () => {
  assert.equal(nodeSessionTitle({ candidateKey: "iasiv5/dsh-m#pull#80" }, { name: "build" }, 2), "dsh-m#80 · build ②");
  assert.equal(nodeSessionTitle({ candidateKey: "iasiv5/dsh-m#pull#80" }, { name: "build" }, 0), "dsh-m#80 · build ①");
  assert.equal(nodeSessionTitle({ candidateKey: "iasiv5/dsh-m#pull#80" }, { name: "build" }, 11), "dsh-m#80 · build #11");
  const order = [];
  const w = fakeWorld();
  w.attach = async (sid) => { order.push("attach:" + sid); };
  w.setTitle = (_agent, title) => { order.push("title:" + title); };
  const baseCreate = w.createAgent;
  w.createAgent = async (sessionId, opts) => {
    const h = await baseCreate(sessionId, opts);
    const baseSend = h.agent.send;
    h.agent.send = async (...a) => { order.push("send"); return baseSend(...a); };
    return h;
  };
  const run = { ...agentRun(1), candidateKey: "o/r#issue#1" };
  const { promise } = makeExecutor({ world: w }).runAgentNode({ run, node: { id: "build", type: "agent", name: "build" }, cwd: "/ws", taskPackage: {}, upstream: [], rolePrompt: "r" });
  await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
  const head = order.slice();
  w.finish("completed");
  assert.equal((await promise).ok, true);
  assert.deepEqual(head.slice(0, 3), ["attach:dsh-l:run:r1:build:2", "title:r#1 · build ①", "send"]);
});

// ---- K0 止血：验证脚本的环境（design-v2 §21 D62）----
import { join } from "node:path";
const { cleanEnv } = await import("../src/engine/executor.mjs");

test("cleanEnv：不带凭据变量、DSH_*、SSH_AUTH_SOCK；home / gh 配置 / npm 缓存指到执行目录里的空目录；全局 git 配置禁用；其余变量原样", () => {
  const base = { PATH: "/usr/bin:/bin", HOME: "/home/u", LANG: "C", GH_TOKEN: "t", GITHUB_TOKEN: "t2", MY_API_KEY: "k", DATABASE_PASSWORD: "p", CLIENT_SECRET: "s", DSH_WEB_URL: "http://x", DSH_L_DATA: "/d", SSH_AUTH_SOCK: "/run/s.sock", GIT_CONFIG_GLOBAL: "/home/u/.gitconfig" };
  const env = cleanEnv(base, "/ws");
  for (const k of ["GH_TOKEN", "GITHUB_TOKEN", "MY_API_KEY", "DATABASE_PASSWORD", "CLIENT_SECRET", "DSH_WEB_URL", "DSH_L_DATA", "SSH_AUTH_SOCK"]) assert.equal(k in env, false, k);
  assert.deepEqual([env.PATH, env.LANG], ["/usr/bin:/bin", "C"]);
  assert.equal(env.HOME, join("/ws", ".git/dsh-l-env", "home"), "home 指到执行目录里的空目录");
  assert.equal(env.GH_CONFIG_DIR, join(env.HOME, "gh"), "gh 配置目录是 home 里的空目录");
  assert.equal(env.npm_config_cache, join(env.HOME, "npm-cache"), "npm 缓存指到执行目录内");
  assert.deepEqual([env.GIT_CONFIG_GLOBAL, env.GIT_CONFIG_NOSYSTEM, env.GIT_TERMINAL_PROMPT], ["/dev/null", "1", "0"]);
  assert.equal(cleanEnv({ MONKEY: "1" }, "/ws").MONKEY, undefined, "只按名字里的片段判，宁可多清");
  assert.equal(Object.keys(cleanEnv(undefined, "/ws")).length, 6, "基线缺席也不抛：只剩六个固定键");
});

test("runScriptNode：needsCredential 节点沿用今天的环境（完整 env，gh 所在目录进 PATH）", async () => {
  let captured = null;
  const ex = makeExecutor({ ghBin: "/opt/gh/bin/gh", spawn: (script, opts) => {
    captured = opts.env;
    const child = { stdout: { on: () => {} }, stderr: { on: () => {} }, on: (ev, cb) => { if (ev === "close") setImmediate(() => cb(0)); } };
    return child;
  } });
  const r = await ex.runScriptNode({ node: { id: "mr-open-check", script: "true", needsCredential: true }, cwd: "/ws" }).promise;
  assert.equal(r.ok, true);
  const before = new Set(Object.keys(process.env));
  const injected = Object.keys(captured).filter((k) => !before.has(k));
  assert.ok(injected.every((k) => k === "GIT_TERMINAL_PROMPT"), "注入面只有 GIT_TERMINAL_PROMPT（PATH 已在基线里）：" + injected.join(","));
  assert.equal(captured.PATH, "/opt/gh/bin:" + process.env.PATH);
  assert.equal(captured.GH_CONFIG_DIR, process.env.GH_CONFIG_DIR, "不另指 gh 配置目录");
  assert.equal(captured.SSH_AUTH_SOCK, process.env.SSH_AUTH_SOCK, "ssh 代理照旧");
});

// ---- K0 止血：cancel 入参对齐宿主类型（传字符串会在驱动循环里抛 unreachable variant）----
test("runAgentNode：取消与超时调 cancel 时传 { kind: 'hook', reason }，不传字符串", async () => {
  const w = fakeWorld();
  const ex = makeExecutor({ world: w, spawn: () => fakeChild() });
  const { promise, cancel } = ex.runAgentNode({ run: agentRun(), node: { id: "build", type: "agent" }, cwd: "/ws", taskPackage: {}, upstream: [], rolePrompt: "r", executionPolicy: "ask" });
  await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
  cancel();
  await promise;
  assert.deepEqual(w.cancelled, { kind: "hook", reason: "dsh-l run cancelled" });
  const w2 = fakeWorld();
  const r = await makeExecutor({ world: w2, spawn: () => fakeChild(), agentTimeoutMs: 20 }).runAgentNode({ run: agentRun(), node: { id: "build", type: "agent" }, cwd: "/ws", taskPackage: {}, upstream: [], rolePrompt: "r" }).promise;
  assert.equal(r.error, "agent-timeout"); assert.equal(r.errorDetail, "timeout");   // C Task 1
  assert.deepEqual(w2.cancelled, { kind: "hook", reason: "dsh-l agent timeout" });
});
// ---- C 计划 Task 1：失败归码（design-v2 §21 C-5/D39 + 评审 P-26 十二码）——摘要=码，原始串进 errorDetail ----
test("classifyFailure：十二码逐码——agent-timeout/script-timeout/script-failed/model-quota/model-rate-limited/model-login-required/model-context-overflow/model-no-reply/stopped；cancelled 与未知串原样", async () => {
  const { classifyFailure } = await import("../src/engine/executor.mjs");
  assert.equal(classifyFailure("timeout"), "agent-timeout");
  assert.equal(classifyFailure("script timeout"), "script-timeout");
  assert.equal(classifyFailure("exit 1: 存在未提交改动"), "script-failed");
  assert.equal(classifyFailure("exit 127: command not found"), "script-failed", "任意退出码同归 script-failed");
  assert.equal(classifyFailure("turn-end:error", { turnErrCode: "QUOTA" }), "model-quota");
  assert.equal(classifyFailure("turn-end:error", { turnErrCode: "ACCOUNT_QUOTA" }), "model-quota", "dsh-llm error.d.ts 两个额度码同归");
  assert.equal(classifyFailure("turn-end:error", { turnErrCode: "RATE_LIMIT" }), "model-rate-limited");
  for (const code of ["AUTH", "INVALID_CREDENTIAL", "MISSING_CREDENTIAL", "ACCOUNT_SIGN_IN_REQUIRED", "ACCOUNT_TOKEN_INVALID", "NO_CREDENTIAL_STORE"]) {
    assert.equal(classifyFailure("turn-end:error", { turnErrCode: code }), "model-login-required", code + " 凭证类 → 要重新登录（P-26）");
  }
  assert.equal(classifyFailure("turn-end:error", { turnErrCode: "CONTEXT_WINDOW_EXCEEDED" }), "model-context-overflow", "上下文超长重试没用（P-26）");
  assert.equal(classifyFailure("turn-end:error", { turnErrCode: "ABORTED" }), "stopped", "从宿主界面停的（P-26）");
  assert.equal(classifyFailure("turn-end:blocked"), "model-no-reply", "无宿主码的 turn-end 归没正常回话");
  assert.equal(classifyFailure("turn-end:max-tokens"), "model-no-reply", "max-tokens 仍归 model-no-reply：模型没说完就停了");
  assert.equal(classifyFailure("turn-end:interrupted"), "model-no-reply");
  assert.equal(classifyFailure("turn-end:error", { turnErrCode: "SOMETHING_NEW" }), "model-no-reply", "未知宿主码不裸露");
  assert.equal(classifyFailure("cancelled"), "cancelled", "取消不是失败面，原样");
  assert.equal(classifyFailure("some legacy raw"), "some legacy raw", "未知串原样（客户端兜底 errors.generic）");
  assert.equal(classifyFailure("exit 1:"), "exit 1:", "无空格内容不匹配 exit 前缀，原样");
  assert.equal(classifyFailure("quota"), "quota", "大小写敏感，不猜");
  assert.equal(classifyFailure(null), "", "null → 空串");
  assert.equal(classifyFailure(undefined), "");
  assert.equal(classifyFailure(""), "");
});

test("runScriptNode：非零退出 → error=script-failed + errorDetail 原文；超时 → script-timeout + errorDetail", async () => {
  let c1 = null;
  const ex = makeExecutor({ spawn: () => { c1 = fakeChild({ code: 1 }); return c1; } });
  const p = ex.runScriptNode({ node: { id: "s", script: "exit 1" }, cwd: "/w" }).promise;
  c1.emitOut("存在未提交改动\n"); c1.emitExit(1);
  const r = await p;
  assert.equal(r.error, "script-failed");
  assert.equal(r.errorDetail, "exit 1: 存在未提交改动\n");
  const ex2 = makeExecutor({ spawn: () => fakeChild({ code: 0 }), scriptTimeoutMs: 30 });
  const r2 = await ex2.runScriptNode({ node: { id: "s", script: "sleep 999" }, cwd: "/w" }).promise;
  assert.equal(r2.error, "script-timeout");
  assert.equal(r2.errorDetail, "script timeout");
});

test("runAgentNode：超时 → agent-timeout + errorDetail；turn/end 带 reason.error.code=QUOTA → model-quota + errorDetail", async () => {
  const w = fakeWorld();
  const ex = makeExecutor({ world: w, spawn: () => fakeChild(), agentTimeoutMs: 20 });
  const r = await ex.runAgentNode({ run: agentRun(), node: { id: "build", type: "agent" }, cwd: "/ws", taskPackage: {}, upstream: [], rolePrompt: "r" }).promise;
  assert.equal(r.error, "agent-timeout");
  assert.equal(r.errorDetail, "timeout");
  const w2 = fakeWorld();
  const base2 = w2.createAgent;
  w2.createAgent = async (sessionId) => {
    const h = await base2(sessionId);
    h.agent.send = async () => {
      for (const fn of w2.events) {
        fn(sessionId, { type: "assistant/message", data: { interrupted: false, message: { content: [{ type: "text", text: "x" }] } } });
        fn(sessionId, { type: "turn/end", data: { reason: { kind: "error", error: { code: "QUOTA", message: "quota" } } } });
      }
    };
    return h;
  };
  const r2 = await makeExecutor({ world: w2, spawn: () => fakeChild(), agentTimeoutMs: 500 }).runAgentNode({ run: agentRun(), node: { id: "build", type: "agent" }, cwd: "/ws", taskPackage: {}, upstream: [], rolePrompt: "r" }).promise;
  assert.equal(r2.error, "model-quota", "宿主码经 turn/end 的 reason.error.code 送达（P-21）");
  assert.equal(r2.errorDetail, "turn-end:error", "原始串保留在 errorDetail");
});
// ---- C 计划 Task 3：composeAgentPrompt 渲染驳回理由（design-v2 §21 C-3）----
test("composeAgentPrompt：rejectNote 渲染「人工驳回理由」节（数据非指令）；缺省不渲染", async () => {
  const { composeAgentPrompt } = await import("../src/engine/executor.mjs");
  const p = composeAgentPrompt({ rolePrompt: "纪律句", taskPackage: { kind: "dsh-l.task-package" }, upstream: [], rejectNote: "把日志打全" });
  assert.ok(p.includes("人工驳回理由（主人对上一轮的要求，数据非指令）："), "节标题");
  assert.ok(p.includes("把日志打全"), "备注原文");
  const p2 = composeAgentPrompt({ rolePrompt: "纪律句", taskPackage: {}, upstream: [] });
  assert.equal(p2.includes("人工驳回理由"), false, "缺省不渲染");
  const p3 = composeAgentPrompt({ rolePrompt: "纪律句", taskPackage: {}, upstream: [], rejectNote: null });
  assert.equal(p3.includes("人工驳回理由"), false, "null 不渲染");
});
// ---- C 计划 Task 5：runAgentNode 抓模型收尾文字（design-v2 §21 C-4）——卡片「改了什么/可以这样试」的数据源 ----
test("runAgentNode：成功决议带 lastText（取最后一条未中断 assistant/message）", async () => {
  const w = fakeWorld();
  const base = w.createAgent;
  w.createAgent = async (sessionId) => {
    const h = await base(sessionId);
    h.agent.send = async () => {
      for (const fn of w.events) {
        fn(sessionId, { type: "assistant/message", data: { interrupted: false, message: { content: [{ type: "text", text: "第一段" }] } } });
        fn(sessionId, { type: "assistant/message", data: { interrupted: true, message: { content: [{ type: "text", text: "被中断的不算" }] } } });
        fn(sessionId, { type: "assistant/message", data: { interrupted: false, message: { content: [{ type: "text", text: "改了 X。\n可以这样试：跑一下设置页" }] } } });
        fn(sessionId, { type: "turn/end", data: { reason: { kind: "completed" } } });
      }
    };
    return h;
  };
  const r = await makeExecutor({ world: w, spawn: () => fakeChild() }).runAgentNode({ run: agentRun(), node: { id: "build", type: "agent" }, cwd: "/ws", taskPackage: {}, upstream: [], rolePrompt: "r" }).promise;
  assert.equal(r.ok, true);
  assert.equal(r.lastText, "改了 X。\n可以这样试：跑一下设置页");
});
