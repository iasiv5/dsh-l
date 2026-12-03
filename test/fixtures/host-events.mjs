// 宿主事件真信封样本（契约夹具）。事实来源 = 装机运行时 dsh-session@0.2.2-rc.5 lib/types/types.d.ts：
//  - SessionEvent 信封 { type, seq, time, data }（types.d.ts:505-508）
//  - 'assistant/message'.data = { turn, step, message: AssistantMessage, interrupted? }；AssistantMessage.role === "assistant"
//    （dsh-llm message.d.ts:149）；被取消的回合把已送达的前缀以 interrupted:true 收尾——那不是完整回复
//  - 'turn/end'.data = { turn, reason: TurnEndReason }；kind ∈ completed | aborted{reason} | blocked | error{error} | max-tokens | interrupted | forked（types.d.ts:170-216）
//  - 没有 turn/error 事件（全 lib grep 零命中）
//  - 其中 interrupted（crash 事后关闭）与 forked（仅 fork-seed）活回路永不发出（types.d.ts:199/:208「never emits live」）——夹具穷尽列入只为归码映射齐整；D68 实机见不到这两种行属正常，勿据此判信封读错
// 改本文件前先对照上述类型；测试不得发明其它形状（2026-12-03 D68 教训：桩与生产双向一致地错，全绿照漏）。
export const TURN_END_KINDS = ["completed", "aborted", "blocked", "error", "max-tokens", "interrupted", "forked"];

export const envelope = (type, data, seq = 1) => ({ type, seq, time: 0, data });

export const assistantMessage = (text, { turn = 1, step = 1, interrupted = false } = {}) =>
  envelope("assistant/message", { turn, step, message: { role: "assistant", content: [{ type: "text", text }] }, ...(interrupted ? { interrupted: true } : {}) }, step);

export const turnEnd = (kind, { turn = 1, code = null } = {}) => {
  if (!TURN_END_KINDS.includes(kind)) throw new Error("unknown turn/end reason kind: " + kind);
  const reason = kind === "error" ? { kind, error: { code, message: "boom" } } : kind === "aborted" ? { kind, reason: { kind: "hook", reason: "aborted" } } : { kind };
  return envelope("turn/end", { turn, reason }, 99);
};
