// 共享的「驱动一个 agent turn」核心（retro A：单一真相源；T3 并入 src/host-session.mjs）。
// 宿主契约唯一出处 = 装机 dsh-session@0.2.2-rc.5 lib/types/types.d.ts（夹具 test/fixtures/host-events.mjs 同源）：
//  - 事件信封 { type, seq, time, data }；assistant/message → data.message（role "assistant"；interrupted 前缀不取）
//  - turn/end → data.reason.kind ∈ completed | aborted | blocked | error | max-tokens | interrupted | forked；没有 turn/error 事件
//  - 发消息 handle.agent.send(msg, "next-turn", true)，msg 由 world.userMessage(text) 构造
// 终态语义（2026-12-03 共识 Q7）：只有 completed 算成功。本核心只回事实 { kind, errorCode, lastText }，归码由调用方经 codes.classifyFailure 完成。

const textOf = (message) => (message?.content ?? []).filter((p) => p?.type === "text").map((p) => p.text).join("");

// 真信封：消息在 data 下。被打断的前缀不是回复；顶层 message 是测试桩曾发明的形状，不再兼容。
const lastAssistantText = (event) => {
  const m = event?.data?.message ?? null;
  return m?.role === "assistant" && !event?.data?.interrupted ? textOf(m) : null;
};

const endOf = (event) => ({ kind: event?.data?.reason?.kind ?? "unknown", errorCode: event?.data?.reason?.error?.code ?? null });

/**
 * 订阅 turn 事件、发消息（next-turn）、等 turn/end，回 { kind, errorCode, lastText }。
 * @param {object} world  需 onSessionEvent(handler)→off / userMessage(text)
 * @param {object} handle ctx.agents.create() 的返回（契约：handle.agent.send 存在）
 */
export function driveAgentTurn(world, sessionId, handle, message, { timeoutMs = 20 * 60_000 } = {}) {
  return new Promise((resolve, reject) => {
    let last = null;
    let done = false;
    let off = null;
    const finish = (fn, arg) => { if (done) return; done = true; clearTimeout(timer); off?.(); fn(arg); };
    const timer = setTimeout(() => {
      handle.agent.cancel?.({ kind: "hook", reason: "dsh-l: agent turn timed out" });   // 超时即真终止：不让它继续改托管克隆（镜像 triage 超时路径）
      finish(reject, Object.assign(new Error("agent-timeout"), { code: "agent-timeout" }));
    }, timeoutMs);
    timer.unref?.();   // 挂起的 turn 不阻进程退出
    off = world.onSessionEvent((sid, event) => {
      if (sid !== sessionId) return;
      if (event?.type === "assistant/message") { const text = lastAssistantText(event); if (text) last = text; }
      if (event?.type === "turn/end") finish(resolve, { ...endOf(event), lastText: last });
    });
    Promise.resolve(handle.agent.send(message, "next-turn", true)).catch((e) => finish(reject, e));
  });
}

export { lastAssistantText, endOf };
