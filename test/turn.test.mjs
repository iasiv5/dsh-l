import test from "node:test";
import assert from "node:assert/strict";
import { driveAgentTurn } from "../src/loop/turn.mjs";

function worldOf(reply) {
  const world = { _h: null };
  world.onSessionEvent = (h) => { world._h = h; };
  world.userMessage = (text) => ({ role: "user", content: [{ type: "text", text }] });
  world.handle = { agent: { send: async () => { if (reply) setImmediate(() => world._h("s", reply)); } } };
  return world;
}

test("turn 不回终态：timeoutMs 后拒绝 agent-timeout", async () => {
  const world = worldOf(null);   // send 后永远没有 turn/end
  await assert.rejects(
    driveAgentTurn(world, "s", world.handle, world.userMessage("hi"), { timeoutMs: 20 }),
    (e) => e.code === "agent-timeout"
  );
});

test("正常 turn/end 照旧 resolve 末条文本", async () => {
  const world = worldOf({ type: "turn/end", message: { role: "assistant", content: [{ type: "text", text: "done" }] } });
  const last = await driveAgentTurn(world, "s", world.handle, world.userMessage("hi"), { timeoutMs: 1000 });
  assert.equal(last, "done");
});

test("turn 挂起期间 timer 不阻进程：unref 生效（进程可退出）", () => {
  // 不 await：挂到超时也无妨——timer 已 unref，node:test 正常收尾
  driveAgentTurn(worldOf(null), "s", worldOf(null).handle, worldOf(null).userMessage("x"), { timeoutMs: 60 * 60_000 }).catch(() => {});
});
