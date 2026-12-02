// 归码表（§23 直线沿用 C-5/C-6 的十二码）：读侧（triage 失败归因）与直线执行侧（runner）共用。
// 自 engine/executor.mjs 迁出（D89 旧引擎删除后唯一存活的纯函数）。
// 分层说明（2026-12-03 P0）：上方 classifyFailure 是宿主 turn 级归码（读侧 triage 消费）；下方是执行环境级
// 归码（runner 写 run.error、health 回填 history）。两分层两张表，不互串。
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

// ---- 执行环境级归码（P0 2026-12-03）：runner 的 git/gh 命令失败与超时 ----
const RUN_TABLE = [
  ["credentials-service", /cannot get required service["']?\s*credentials|credentials["']?\s+in inactive context/i],
  ["cmd-timeout", /cmd timed out/i],
  ["agent-timeout", /agent-timeout/i],
  ["tools-restrict", /unknown tool|tools\.restrict|not allowed/i],
  ["session-exists", /already exists/i],
  ["world-contract", /handle\.send is not a function/i],
  ["git-push-nonff", /non-fast-forward|fetch first|\[rejected\]/i],
  ["no-changes", /nothing to commit|no-changes/i],
  ["pr-create", /pr create failed/i],
  ["push-guard", /not on work branch|uncommitted changes|touches \.github|symlink in changes|looks like a secret/i],
];
// 只认字符串已知码：真 promisify(execFile) 非零退出时 e.code 是数字（评审 N5，Node 24.20 实测），不可无条件透传
const KNOWN = new Set(["push-guard", "pr-create", "cmd-timeout", "agent-timeout"]);

export function classifyHistoryDetail(detail) {
  const s = String(detail ?? "");
  for (const [code, re] of RUN_TABLE) if (re.test(s)) return code;
  return "runner-error";
}

export function classifyRunFailure(e, detail) {
  if (typeof e?.code === "string" && KNOWN.has(e.code)) return e.code;
  if (e?.killed && e?.signal) return "cmd-timeout";   // 超时杀进程：code=null/killed=true/signal=SIGKILL；外部 SIGKILL（killed=false）不算（评审 N1'）
  return classifyHistoryDetail(detail);
}
