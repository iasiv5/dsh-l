// 归码表（§23 直线沿用 C-5/C-6 的十二码）：读侧（triage 失败归因）与直线执行侧（runner）共用。
// 自 engine/executor.mjs 迁出（D89 旧引擎删除后唯一存活的纯函数）。
export function classifyFailure(raw, { turnErrCode = null } = {}) {
  const s = String(raw ?? "");
  if (s === "timeout") return "agent-timeout";
  if (s === "script timeout") return "script-timeout";
  if (/^exit \d+: /.test(s)) return "script-failed";
  if (s.startsWith("turn-end:")) {
    if (turnErrCode === "QUOTA" || turnErrCode === "ACCOUNT_QUOTA") return "model-quota";
    if (turnErrCode === "RATE_LIMIT") return "model-rate-limited";
    if (["AUTH", "INVALID_CREDENTIAL", "MISSING_CREDENTIAL", "ACCOUNT_SIGN_IN_REQUIRED", "ACCOUNT_TOKEN_INVALID", "NO_CREDENTIAL_STORE"].includes(turnErrCode)) return "model-login-required";
    if (turnErrCode === "CONTEXT_WINDOW_EXCEEDED") return "model-context-overflow";
    if (turnErrCode === "ABORTED") return "stopped";
    return "model-no-reply";   // max-tokens / interrupted / 未知宿主码都归这里：模型没说完就停了，再试一次
  }
  return s;
}
