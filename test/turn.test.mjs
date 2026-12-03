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

test("超时即真取消：先 cancel({ kind:'hook' }) 再拒绝 agent-timeout", async () => {
  const world = worldOf(null);
  const cancels = [];
  world.handle.agent.cancel = (cause) => cancels.push(cause);
  await assert.rejects(driveAgentTurn(world, "s", world.handle, world.userMessage("hi"), { timeoutMs: 20 }), (e) => e.code === "agent-timeout");
  assert.equal(cancels.length, 1);
  assert.equal(cancels[0].kind, "hook");
});
