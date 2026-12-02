// 共享的「驱动一个 agent turn」助手（retro A：单一真相源——triage 与 runner 不得各自发明 send 形状）。
// 宿主契约（实证 2026-12-02，8 个实机 bug 的源头）：发消息走 handle.agent.send(msg, "next-turn", true)，
// msg 由 world.userMessage(text) 构造；结束凭 turn/end 事件判定，末条 assistant 文本随事件携带。

const textOf = (message) => {
  const parts = message?.content ?? [];
  return parts.filter((p) => p?.type === "text").map((p) => p.text).join("");
};

const lastAssistantText = (event) => {
  const m = event?.message ?? event?.data?.message ?? null;
  if (m?.role !== "assistant") return null;
  return textOf(m);
};

const isTurnEnd = (event) => event?.type === "turn/end" || event?.data?.type === "turn/end";
const isTurnError = (event) => event?.type === "turn/error" || event?.data?.type === "turn/error";

/**
 * 订阅 turn 事件、发消息（next-turn）、等 turn/end，回末条 assistant 文本。
 * @param {object} world  world 桩或真装配（需 onSessionEvent/userMessage）
 * @param {string} sessionId
 * @param {object} handle ctx.agents.create() 的返回（契约：handle.agent.send 存在）
 * @param {object} message world.userMessage(text) 的产物
 * @returns {Promise<string|null>} 末条 assistant 文本（turn/error 则 reject）
 */
export function driveAgentTurn(world, sessionId, handle, message, { timeoutMs = 20 * 60_000 } = {}) {
  return new Promise((resolve, reject) => {
    let last = null;
    let done = false;
    let off = null;
    const timer = setTimeout(() => {
      if (done) return;
      done = true;
      off?.();
      reject(Object.assign(new Error("agent-timeout"), { code: "agent-timeout" }));
    }, timeoutMs);
    timer.unref?.();   // 挂起的 turn 不阻进程退出（评审 Q3：runner.test 的 hang 用例会留下 20 分钟 timer）
    const finish = (fn, arg) => { if (done) return; done = true; clearTimeout(timer); off?.(); fn(arg); };
    off = world.onSessionEvent((sid, event) => {
      if (sid !== sessionId) return;
      const text = lastAssistantText(event);
      if (text) last = text;
      if (isTurnEnd(event)) finish(resolve, last);
      if (isTurnError(event)) finish(reject, new Error("agent-turn-error"));
    });
    Promise.resolve(handle.agent.send(message, "next-turn", true)).catch((e) => finish(reject, e));
  });
}

export { lastAssistantText, isTurnEnd, isTurnError };
