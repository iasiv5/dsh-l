// 宿主会话（GLOSSARY「宿主会话」）：插件与 DSH agent 会话之间的唯一 seam——分诊会话 / 执行会话 / 开工会话三条路共用。
// 宿主契约的唯一出处（实证装机 dsh-session@0.2.2-rc.5 lib/types/types.d.ts；夹具 test/fixtures/host-events.mjs 同源）：
//  - agents.create 收单对象 { sessionId, meta: { cwd }, agentOptions, setup(agentCtx, agent) }
//  - 事件信封 { type, seq, time, data }；assistant/message → data.message（role "assistant"；interrupted 前缀不取）
//  - turn/end → data.reason.kind ∈ completed | aborted | blocked | error | max-tokens | interrupted | forked；没有 turn/error 事件
//  - 发消息 handle.agent.send(userMessage(text), "next-turn", true)；取消 handle.agent.cancel({ kind: "hook", reason })
// 红线：工具目录（workingDirectory.set）与审批策略落定之后才 attach、才 send（开工会话红线①，三种形态同守）。
// 终态语义（2026-12-03 共识 Q7/Q8）：只有 completed 算成功；本模块只回事实 { kind, errorCode, lastText }，归码由调用方经 codes.classifyFailure 完成。
import { randomUUID } from "node:crypto";
import { resolveAgentSelection } from "./agent-selection.mjs";

const textOf = (message) => (message?.content ?? []).filter((p) => p?.type === "text").map((p) => p.text).join("");

// 真信封：消息在 data 下。被打断的前缀不是回复；顶层 message 是测试桩曾发明的形状，不兼容。
export const lastAssistantText = (event) => {
  const m = event?.data?.message ?? null;
  return m?.role === "assistant" && !event?.data?.interrupted ? textOf(m) : null;
};
export const endOf = (event) => ({ kind: event?.data?.reason?.kind ?? "unknown", errorCode: event?.data?.reason?.error?.code ?? null });

// 等一个回合：先订阅再发；turn/end 回事实；超时先取消回合再拒绝 agent-timeout（timer 不阻进程退出）。
export function awaitTurn(host, sessionId, handle, message, { timeoutMs = 20 * 60_000 } = {}) {
  return new Promise((resolve, reject) => {
    let last = null;
    let done = false;
    let off = null;
    const finish = (fn, arg) => { if (done) return; done = true; clearTimeout(timer); off?.(); fn(arg); };
    const timer = setTimeout(() => {
      handle.agent.cancel?.({ kind: "hook", reason: "dsh-l: agent turn timed out" });
      finish(reject, Object.assign(new Error("agent-timeout"), { code: "agent-timeout" }));
    }, timeoutMs);
    timer.unref?.();
    off = host.onSessionEvent((sid, event) => {
      if (sid !== sessionId) return;
      if (event?.type === "assistant/message") { const text = lastAssistantText(event); if (text) last = text; }
      if (event?.type === "turn/end") finish(resolve, { ...endOf(event), lastText: last });
    });
    Promise.resolve(handle.agent.send(message, "next-turn", true)).catch((e) => finish(reject, e));
  });
}

// host：宿主服务面（生产 = src/host.mjs 从 ctx 装配；测试 = test/helpers/fake-host.mjs）：
// { agents, agentDefaultModel, workingDirectory, approval, onSessionEvent(handler)→off, attach(sessionId, cwd), setTitle(agent, title), archiveSession(sessionId) }
export function makeHostSessions(host) {
  const hostDefault = () => host.agentDefaultModel?.currentSelection?.() ?? { provider: "", model: "" };
  const userMessage = (text) => ({ id: randomUUID(), role: "user", content: [{ type: "text", text }], source: { kind: "user" } });

  // 开一个宿主会话。form：triage（无工具、不设工具目录）/ run（工具目录锁托管克隆，审批恒 never——由 module 保证，调用方给不了别的）/ work（人选目录与策略）。
  async function open({ form, sessionId, cwd, headerCwd = cwd, model = null, agentPreset = undefined, approvalPolicy = null, title = null }) {
    if (!["triage", "run", "work"].includes(form)) throw new Error("unknown host session form: " + form);
    const policy = form === "run" ? "never" : approvalPolicy;   // 执行会话恒无人值守（§23 D80）
    const configured = resolveAgentSelection(model, hostDefault());
    const setup = (agentCtx, agent) => {
      if (form === "triage") {   // D51：分诊会话不装任何工具——restrict 只摘全局工具，再挂 guard 兜底；两步都在选模型之前
        agentCtx.tools.restrict({ allow: [] });
        agentCtx.tools.guard(() => "dsh-l triage: this session runs without tools");
      }
      agent.model?.select?.(configured);   // 程序化会话必须显式装模型（实机定谳：不装即首回合 has no provider/model）
    };
    const handle = await host.agents.create({ sessionId, meta: { cwd: headerCwd, ...(agentPreset ? { agentPreset } : {}) }, agentOptions: configured, setup });
    try {
      if (form !== "triage") await host.workingDirectory.set(handle.agent, cwd);   // 红线①：工具目录落定早于任何 send
      if (policy) await host.approval.setPolicy(handle.agent, policy);   // 红线③：work 形态未显式配置零 setPolicy
      if (title) host.setTitle?.(handle.agent, title);
      await host.attach?.(sessionId, headerCwd);   // 收敛 M1：挂接宿主工作区，先于 send
    } catch (e) {
      try { await handle.dispose?.(); } catch {}   // 半开的会话不留在侧栏
      throw e;
    }
    const agent = handle.agent;
    return {
      sessionId, handle, form,
      send: (text) => agent.send(userMessage(text), "next-turn", true),   // 只发不等（开工会话：人开车）
      ask: (text, { timeoutMs: optTimeout } = {}) => awaitTurn(host, sessionId, handle, userMessage(text), { timeoutMs: optTimeout }),
      cancel: (reason) => agent.cancel?.({ kind: "hook", reason }),
      dispose: () => handle.dispose?.(),
      archive: () => host.archiveSession?.(sessionId),
    };
  }
  return { open };
}
