// 剧本化假宿主：按 test/fixtures/host-events.mjs 的真信封回事件，并录一条调用序 ops
// （create / select / restrict / guard / wd.set / policy / title / attach / send / cancel / archive / dispose）。
// 这是宿主服务面的唯一测试替身：生产由 src/host.mjs 从 ctx 装配同一形状；单测经 makeHostSessions(host) 走真 adapter，不再绕开它手喂事件。
// onSend(sessionId, text) → 事件数组（可异步）；返回 null 表示 agent 卡住不回（hang）。
export function makeFakeHost({ onSend = () => null, sendFails = false, hostDefault = { provider: "p0", model: "m0", reasoningEffort: "high" } } = {}) {
  const ops = [];
  const sends = [];        // { sessionId, text, target, wakeup }
  const cancels = [];      // { sessionId, cause }
  const handlers = new Set();
  const emit = (sessionId, events) => { for (const ev of events ?? []) for (const h of handlers) h(ev.sid ?? sessionId, ev); };
  const host = {
    ops, sends, cancels,
    agentDefaultModel: hostDefault ? { currentSelection: () => hostDefault } : null,
    agents: {
      async create(opts) {
        ops.push(["create", opts]);
        const agent = {
          model: { select: (sel) => ops.push(["select", sel]) },
          send: async (message, target, wakeup) => {
            const text = message?.content?.[0]?.text ?? "";
            sends.push({ sessionId: opts.sessionId, text, target, wakeup });
            ops.push(["send", target, wakeup]);
            if (sendFails) throw new Error("send-boom");
            emit(opts.sessionId, await onSend(opts.sessionId, text));
          },
          cancel: (cause) => { ops.push(["cancel", cause]); cancels.push({ sessionId: opts.sessionId, cause }); },
        };
        opts.setup?.({ tools: { restrict: (f) => ops.push(["restrict", f]), guard: (g) => ops.push(["guard", g]) } }, agent);
        return { agent, dispose: async () => { ops.push(["dispose", opts.sessionId]); } };
      },
    },
    workingDirectory: { set: async (agent, cwd) => { ops.push(["wd.set", cwd]); } },
    approval: { setPolicy: async (agent, policy) => { ops.push(["policy", policy]); } },
    onSessionEvent: (handler) => { handlers.add(handler); return () => handlers.delete(handler); },
    attach: async (sessionId, cwd) => { ops.push(["attach", sessionId, cwd]); },
    setTitle: (agent, title) => { ops.push(["title", title]); },
    archiveSession: async (sessionId) => { ops.push(["archive", sessionId]); },
  };
  return host;
}
