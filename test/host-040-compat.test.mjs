// DSH 0.4.0-rc.1 适配回归（2026-12-27，A3 timer 迁移 + workspace 语义实证）。
//
// 适配面（对照升级指南全文与 @deepseek-ai/dsh-workspace@0.4.0-rc.1 解包实证）：
// - A3（cordis-std-timer 指南）：timer 服务键迁 "std:timer"；0.4.0 上注入裸
//   "timer" 的插件不再激活。inject 是静态声明，无法像 send-later 那样双键竞速
//   ——本插件适配后目标 0.4.0 单代，0.3.x 宿主（无 std:timer 服务）不激活。
//   ctx.interval() 混入 helper 名称不变，仅要求宿主注入 std:timer。
// - workspace 三处 + archiveSession（workspace-environment / workspace-identity-
//   by-id / session-stop 指南）：0.4.0 解包实证 registry.create(path, title)、
//   resolveByPath(path)、attachSession(sessionId)、archiveSession(id, {stopActivity})
//   签名与语义逐字段未变（唯一行为变化：attachSession 接受任意已存在会话、被
//   其它工作区记账的会话抛 WorkspaceSessionOwnedError）——本插件四处调用全部
//   fail-soft（try/catch warnOf），零迁移；本文件补 0.4.0 形态桩的回归。
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { inject, buildRuntime, apply } from "../src/host.mjs";

const setupEnv = () => {
  const prev = process.env.DSH_L_DATA;
  process.env.DSH_L_DATA = mkdtempSync(join(tmpdir(), "dsh-l-040-"));
  return () => { if (prev === undefined) delete process.env.DSH_L_DATA; else process.env.DSH_L_DATA = prev; };
};

test("040-①：inject 静态判据——std:timer 在场、裸 timer 退场（0.4.0 激活的唯一硬前提）", () => {
  assert.equal(inject.includes("std:timer"), true, "0.4.0 宿主激活判据：inject 必须声明 std:timer");
  assert.equal(inject.includes("timer"), false, "裸 timer 键在 0.4.0 上已不存在，声明即不激活");
  // 其余注入面不因本轮迁移漂移。
  assert.deepEqual(
    [...inject].sort(),
    ["agents", "agentDefaultModel", "approval", "credentials", "llm", "std:timer", "tools", "webServer", "workingDirectory", "agentPresets"].sort(),
  );
});

test("040-②：0.4.0 形态装配——ctx.interval 混入桩在场时 apply 装配成功且 sweeper 挂上", () => {
  const restore = setupEnv();
  try {
    const intervals = [];
    const effectDisposers = [];
    const intervalDisposers = [];
    const ctx = {
      credentials: { set: async () => {}, resolve: async () => null },
      workingDirectory: { set: async () => {} },
      approval: { setPolicy: async () => {} },
      agents: { create: async () => { throw new Error("not used"); } },
      // 0.4.0 宿主形态：std:timer 已注入 ⇒ ctx.interval 混入 helper 可用。
      interval: (callback, delay) => { intervals.push([callback, delay]); return { dispose: () => intervalDisposers.push(true) }; },
      llm: {}, webServer: { register: () => () => {} }, agentDefaultModel: null,
      on: () => () => {},
      // cordis 声明式 effect：apply 的装配体在 effect 内执行，拆卸函数交宿主生命周期。
      effect: (fn) => { const d = fn(); if (typeof d === "function") effectDisposers.push(d); return d; },
    };
    apply(ctx, {});
    // sweeper（24h）恒挂；poll 轮询仅在 settings.intervalMinutes > 0 时挂
    // （armInterval 的 rearm 门槛，poll.test.mjs 覆盖其分支），默认设置下不挂。
    assert.equal(intervals.length, 1, `sweeper 恒挂一条 interval（实际 ${intervals.length}）`);
    assert.equal(intervals[0][1], 24 * 60 * 60000, "保留期清扫为每日一次");
    for (const d of effectDisposers) d();
    assert.equal(effectDisposers.length >= 1, true, "装配体拆卸函数经 effect 交付宿主");
    assert.equal(intervalDisposers.length >= 1, true, "sweeper interval 的 dispose 随装配体拆卸释放");
  } finally { restore(); }
});

test("040-③：workspace 0.4.0 语义——attachSession 对已归属会话抛错时 fail-soft 告警不炸，archive 保持 stopActivity", async () => {
  const restore = setupEnv();
  try {
    const { makeTriage } = await import("../src/host.mjs");
    const warnings = [];
    const calls = { create: [], attach: [], archive: [], rename: [] };
    const capturedHandlers = [];
    const ctx = {
      credentials: { set: async () => {}, resolve: async () => null },
      workingDirectory: { set: async () => {} },
      approval: { setPolicy: async () => {} },
      on: (ev, fn) => { if (ev === "session/event") { capturedHandlers.push(fn); } return () => {}; },
      agentDefaultModel: null,
      agents: { create: async (opts) => ({ agent: { send: async () => {} }, dispose: async () => {} }) },
      logger: { warn: (...a) => warnings.push(a.join(" ")), info: () => {} },
      get: (name) => ({
        workspaceRegistry: {
          // 0.4.0 形态（解包实证 lib/index.js:864/143/986/1308）：create(path,title)
          // 幂等、resolveByPath 返回主目录匹配实体、archiveSession(id, {stopActivity})
          // 签名不变；唯一行为变化——attachSession 对已被其它工作区记账的会话抛
          // WorkspaceSessionOwnedError。
          create: async (p, t) => { calls.create.push([p, t]); },
          resolveByPath: async () => ({
            attachSession: async () => { throw new Error("WorkspaceSessionOwnedError: session owned by another workspace"); },
          }),
          archiveSession: async (id, o) => { calls.archive.push([id, o]); },
        },
        sessionTitle: { get: () => undefined, rename: (_s, title) => { calls.rename.push(title); return {}; } },
      })[name],
    };
    // 完整分诊链（冒烟⑦同骨架）：postTriage → triage.open → attach（抛错被
    // joinWorkspace 的 fail-soft 吞掉）→ 用完归档。
    const ROW = { key: "o/r#issue#1", validity: "high", urgency: "P1", action: "start", reason: "r" };
    ctx.agents.create = async (opts) => {
      const sid = opts.sessionId;
      return { agent: { send: async () => {
        queueMicrotask(() => {
          for (const fn of capturedHandlers) {
            fn({ id: sid }, { type: "assistant/message", data: { message: { role: "assistant", content: [{ type: "text", text: "```json\n" + JSON.stringify([ROW]) + "\n```" }] } } });
            fn({ id: sid }, { type: "turn/end", data: { reason: { kind: "completed" } } });
          }
        });
      } }, dispose: async () => {} };
    };
    const rt = buildRuntime(ctx, {}, { makeTriage });
    rt.store.upsertCandidates([{ repo: "o/r", type: "issue", number: 1, title: "t", author: "a", labels: [], createdAt: "", updatedAt: "", url: "U", meta: {}, pull: null, bodyExcerpt: "" }]);
    rt.store.setStage("o/r#issue#1", "inbox", "");
    const r = await rt.handlers.postTriage({ keys: ["o/r#issue#1"], lang: "zh-CN" });
    // fail-soft 主断言：attach 抛 WorkspaceSessionOwnedError 不阻断分诊完成。
    assert.deepEqual(r, { updated: ["o/r#issue#1"] }, `postTriage 应完成更新（实际 ${JSON.stringify(r)}）`);
    assert.equal(calls.create.length >= 1, true, "create(path,title) 幂等形态被调");
    assert.equal(warnings.some((line) => line.includes("workspace join")), true, `join 失败应留告警，实际：${JSON.stringify(warnings)}`);
    assert.equal(
      calls.archive.some(([, o]) => o && o.stopActivity === true),
      true,
      `archiveSession 保持 stopActivity 语义（实际 ${JSON.stringify(calls.archive)}）`,
    );
  } finally { restore(); }
});

test("040-④：文档投影——README 与源注释记载 0.4.0-rc.1 适配与 0.3.x 不激活边界", () => {
  const root = join(new URL("..", import.meta.url).pathname);
  const readme = readFileSync(join(root, "README.md"), "utf8");
  const hostSrc = readFileSync(join(root, "src", "host.mjs"), "utf8");
  assert.ok(readme.includes("0.4.0-rc.1"), "README 记载 0.4.0-rc.1 适配");
  assert.ok(hostSrc.includes('"std:timer"'), "源 inject 迁移到 std:timer");
  assert.ok(hostSrc.includes("0.3.x 宿主无 \"std:timer\" 服务"), "源注释记载 0.3.x 不激活边界");
});

test("040-⑤：全部路由以 auth:\"required\" 注册、handler 三参（宿主 authorize 管道准入的静态前提）", () => {
  const restore = setupEnv();
  try {
    const routes = [];
    const ctx = {
      credentials: { set: async () => {}, resolve: async () => null },
      workingDirectory: { set: async () => {} },
      approval: { setPolicy: async () => {} },
      agents: { create: async () => { throw new Error("not used"); } },
      interval: () => ({ dispose: () => {} }),
      llm: {}, webServer: { register: (route) => { routes.push(route); return () => {}; } }, agentDefaultModel: null,
      on: () => () => {},
      effect: (fn) => fn(),
    };
    // 路由注册发生在 apply（buildRuntime 只产路由表）：apply 的 webServer.register
    // 捕获面直接对宿主注册实体断言。
    const rt = buildRuntime(ctx, {});
    apply(ctx, {});
    assert.equal(routes.length, Object.keys(rt.table).length, "每条路由各注册一次");
    for (const route of routes) {
      assert.equal(route.kind, "exact");
      assert.equal(route.auth, "required", `路由 ${route.path} 必须显式 auth:"required"`);
      assert.equal(typeof route.handler, "function");
      assert.equal(route.handler.length, 3, `路由 ${route.path} 的 handler 必须 (req, res, peer) 三参（arity=3）`);
    }
  } finally { restore(); }
});
