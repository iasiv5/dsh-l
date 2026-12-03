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
