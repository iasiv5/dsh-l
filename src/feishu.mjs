// 飞书单向通知（interactive 卡片，2026-12-04 通知档改版）：自定义机器人 webhook（open.feishu.cn）。
// 通知只响两种事件（§23 D42 修订）：review-ready「PR 就绪」/ it-failed「按通知档分色」；queued 等返回 null 不发卡（Q-EX-2）。
// 通知档（GLOSSARY「通知档」；设计定稿 docs/plans/2026-12-04-webhook-notice-professionalization-proposal.md）：
//   blue=PR 就绪 / green=无需改动 / yellow=执行暂停 / red=执行失败 / carmine=系统级停摆 / silent=静默键不发卡。
// 红卡纯度：红=100% 需人行动；no-changes 是完成（绿）；未开工/未执行静默（侧栏已即时反馈，webhook 回音零增量）。
// header={定性词 · 仓库短名 #issue 号}（# 恒为 issue 号）；body=标题加粗+结论+下一步（黄卡如实「回工作台后：」）；
// 链接行=凡独立信息面必发、≤3、落点=离下一步最近的一页（branchUrl/compareUrl 本层派生，ciUrl 由 emit 带入）；
// note=全名·分支·run 短码（world-contract/runner-error/model-no-reply 三卡带全 id 供回报）·轮次·时间；
// 系统级卡=影响全部仓库·同因 24h 一条（去重经 dedupeSystemNotice 在 host 接线，内存态重启失忆可接受）。
// 文案表内聚本模块（Q1 真解耦：不 import client locale——locale 经本文件会进 host 图的判例不变）；
// reason 键集 = client errors.codes 20 键不变（守卫测试 feishu.test；i18n 键清单零改动），只换文案值。
// 尽力而为：未配置 webhook（getWebhook 空值/抛错）或网络失败 → {sent:false} 静默返回，绝不 throw、
// 绝不阻塞引擎；webhook URL 含 secret，仅经 credentials 读取（getWebhook 注入），不落日志。

export const NOTICE_TIER = {
  "no-changes": "done",
  "agent-interrupted": "paused", "ci-error": "paused", "tools-restrict": "paused",
  "credentials-service": "system", "model-quota": "system", "model-rate-limited": "system", "model-login-required": "system",
  "session-exists": "silent", "candidate-gone": "silent",
  // 缺省 "failed"：cmd-timeout / agent-timeout / world-contract / git-push-nonff / pr-create / push-guard /
  // ci-exhausted / runner-error / model-context-overflow / model-no-reply
};
export const tierOf = (reason) => NOTICE_TIER[reason] ?? "failed";

// 双语全量表：label=header 定性词（系统级含短语）；text=结论句；next=下一步（黄卡「回工作台后：」前缀）。
const NOTICE_CARDS = {
  "zh-CN": {
    "credentials-service": { label: "系统提示 · 凭据服务不可用", text: "凭据服务不可用，同批任务未能启动，恢复后请重新开工。", next: "下一步：检查 DSH 凭据服务。" },
    "model-quota": { label: "系统提示 · 模型额度已用尽", text: "恢复前新任务无法开工，进行中任务已暂停。", next: "下一步：充值或切换模型后重开。" },
    "model-rate-limited": { label: "系统提示 · 模型限流", text: "自动重试仍失败，任务已暂停。", next: "下一步：稍后在侧栏重跑。" },
    "model-login-required": { label: "系统提示 · 模型登录已过期", text: "恢复前新任务无法开工，进行中任务已暂停。", next: "下一步：去 DSH 模型设置重新登录。" },
    "no-changes": { label: "无需改动", text: "审查完成：现有实现已满足要求，未改动，未创建 PR。", next: "下一步：若不符预期，补充 issue 说明后重开。" },
    "agent-interrupted": { label: "执行暂停", text: "执行被中断，可从断点继续。", next: "回工作台后：在侧栏点「继续」恢复。" },
    "ci-error": { label: "验证暂停", text: "CI 状态查询失败，验证结果未确认，已停止。", next: "回工作台后：在侧栏重试验证。" },
    "tools-restrict": { label: "执行暂停", text: "工具权限受限，执行已暂停。", next: "回工作台后：在插件设置放行后重跑。" },
    "cmd-timeout": { label: "执行失败", text: "一条命令超出时限，执行已终止。", next: "下一步：查 run 日志，必要时放宽超时。" },
    "agent-timeout": { label: "执行失败", text: "执行超时无进展，已停止。", next: "下一步：查 run 日志确认卡点。" },
    "world-contract": { label: "执行失败", text: "内部状态异常，疑似缺陷。", next: "下一步：附通知底部 run id 反馈。" },
    "git-push-nonff": { label: "执行失败", text: "推送被拒：远端分支已有新提交，代码未丢失。", next: "下一步：rebase 后重推。" },
    "pr-create": { label: "执行失败", text: "分支已推送，创建草稿 PR 失败，代码未丢失。", next: "下一步：点「开 PR 表单」一键开 PR。" },
    "push-guard": { label: "执行失败", text: "推送被安全护栏拦截，提交未上远端。", next: "下一步：确认改动范围后重跑。" },
    "ci-exhausted": { label: "执行失败", text: "CI 自动修复 3 轮仍未通过，已停止；分支保留，待你决策。", next: "下一步：查看 run 日志，必要时接手。" },
    "runner-error": { label: "执行失败", text: "执行环境出错，已停止。", next: "下一步：查 run 日志，重复出现附底部 run id。" },
    "model-context-overflow": { label: "执行失败", text: "内容超出模型上下文上限，未完成。", next: "下一步：精简 issue 后重开。" },
    "model-no-reply": { label: "执行失败", text: "模型中途停止响应，输出不完整。", next: "下一步：直接重跑；重复出现附底部 run id。" },
    "session-exists": { label: "静默", text: "", next: "" },
    "candidate-gone": { label: "静默", text: "", next: "" },
  },
  en: {
    "credentials-service": { label: "System notice · credentials service unavailable", text: "Credentials service is unavailable; tasks were not started. Restart them once it recovers.", next: "Next: check the DSH credentials service." },
    "model-quota": { label: "System notice · model quota exhausted", text: "New runs cannot start until the quota is restored; running tasks are paused.", next: "Next: top up or switch models, then restart." },
    "model-rate-limited": { label: "System notice · model rate-limited", text: "Auto-retries still hit the limit; the task is paused.", next: "Next: retry from the sidebar later." },
    "model-login-required": { label: "System notice · model login expired", text: "New runs cannot start until you re-login; running tasks are paused.", next: "Next: re-login in DSH model settings." },
    "no-changes": { label: "No changes needed", text: "Review completed: the current code already satisfies the issue; no changes, no PR.", next: "Next: if this looks wrong, comment on the issue and restart." },
    "agent-interrupted": { label: "Run paused", text: "The run was interrupted and can resume.", next: "Back at the workbench: press Resume on the task." },
    "ci-error": { label: "Verification paused", text: "CI status query failed; the result is unconfirmed. Stopped.", next: "Back at the workbench: retry the verification." },
    "tools-restrict": { label: "Run paused", text: "Required tools were restricted; the run is paused.", next: "Back at the workbench: allow the tool, then retry." },
    "cmd-timeout": { label: "Run failed", text: "A command exceeded its time limit; the run was aborted.", next: "Next: check the run log; consider raising the timeout." },
    "agent-timeout": { label: "Run failed", text: "The run made no progress and timed out; stopped.", next: "Next: check the run log for the blocking step." },
    "world-contract": { label: "Run failed", text: "Internal state contract violation; likely a defect.", next: "Next: report with the run id at the bottom of this notice." },
    "git-push-nonff": { label: "Run failed", text: "Push rejected: the remote branch moved ahead. Your code is safe.", next: "Next: rebase, then push again." },
    "pr-create": { label: "Run failed", text: "Branch pushed, but creating the draft PR failed. Code is safe.", next: "Next: open the PR via the form link, or retry." },
    "push-guard": { label: "Run failed", text: "Push blocked by the safety guard; nothing reached the remote.", next: "Next: confirm the change scope, then retry." },
    "ci-exhausted": { label: "Run failed", text: "CI failed all 3 auto-fix rounds; stopped. The branch is kept for your decision.", next: "Next: check the run log; consider a manual takeover." },
    "runner-error": { label: "Run failed", text: "The runner hit an environment error; stopped.", next: "Next: check the run log; if it repeats, report the run id below." },
    "model-context-overflow": { label: "Run failed", text: "The content exceeded the model context limit; unfinished.", next: "Next: trim the issue body, then restart." },
    "model-no-reply": { label: "Run failed", text: "The model stopped mid-response; output incomplete.", next: "Next: simply retry; if it repeats, report the run id below." },
    "session-exists": { label: "Silent", text: "", next: "" },
    "candidate-gone": { label: "Silent", text: "", next: "" },
  },
};
// 键集守卫消费的派生视图（形状 {lang:{reason:text}} 与旧表一致，feishu.test 守卫用例零改动）
export const NOTICE_REASON_TEXT = Object.fromEntries(
  Object.entries(NOTICE_CARDS).map(([lang, m]) => [lang, Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v.text || v.label]))]),
);

const CARD_TEXT = {
  "zh-CN": {
    ready: "PR 就绪",
    verifyOk: "CI 通过，草稿 PR 已创建，等你审阅合并。",
    verifyOkFixes: (n) => `自动修复 ${n} 轮后 CI 通过，草稿 PR 已创建，等你审阅合并。`,
    verifyNone: "该仓没有 CI，改动未经验证，草稿 PR 等你审阅。",
    verifyTimeout: "CI 超时未出结果，草稿先开，等你审阅。",
    viewIssue: "查看 issue", openPr: "打开 PR", ciLog: "CI 失败日志", viewBranch: "查看分支", openPrForm: "开 PR 表单",
    errLabel: "失败首行：",
    noteSystem: "影响全部仓库 · 同因 24 小时内仅此一条",
    generic: { label: "执行失败", text: "任务异常终止，原因记在 run 日志。", next: "" },
  },
  en: {
    ready: "PR ready",
    verifyOk: "CI passed; the draft PR is created and awaits your review.",
    verifyOkFixes: (n) => `CI passed after ${n} auto-fix round(s); the draft PR awaits your review.`,
    verifyNone: "This repo has no CI, so changes are unverified; the draft PR awaits your review.",
    verifyTimeout: "CI timed out with no result; the draft PR is opened anyway.",
    viewIssue: "View issue", openPr: "Open PR", ciLog: "Failed CI job", viewBranch: "View branch", openPrForm: "Open PR form",
    errLabel: "First error: ",
    noteSystem: "All repositories affected · at most one notice per cause per 24h",
    generic: { label: "Run failed", text: "Task aborted abnormally; the reason is in the run log.", next: "" },
  },
};

const shortName = (repo) => String(repo ?? "").split("/").pop() ?? "";
const pad2 = (n) => String(n).padStart(2, "0");
const fmtTs = (ts) => {
  if (!ts) return "";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "";
  return `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
};
const shortRun = (id) => { const s = String(id ?? ""); return s ? s.slice(-4) : ""; };
const maskTokens = (text) =>
  String(text ?? "")
    .replace(/(ghp_[A-Za-z0-9]{16,}|github_pat_[A-Za-z0-9_]{16,}|gho_[A-Za-z0-9]{16,}|Bearer\s+[A-Za-z0-9._-]{16,})/g, "[已脱敏]")
    .slice(0, 160);
const FULL_ID_REASONS = new Set(["world-contract", "runner-error", "model-no-reply"]);   // 下一步引用 run id 的三卡：note 带全 id
const headerTitle = (label, evt) => {
  const seg = [label];
  const short = shortName(evt.repo);
  const idSeg = evt.number != null ? "#" + evt.number : "";
  if (short && idSeg) seg.push(short + " " + idSeg);   // 「短名 #n」粘连为一段（方案 §4.3）
  else if (short) seg.push(short);
  else if (idSeg) seg.push(idSeg);
  return seg.join(" · ");
};

export function formatNotice(evt, lang = "zh-CN") {
  if (evt?.type !== "review-ready" && evt?.type !== "it-failed") return null;   // 非通知事件（queued 等）不发卡（Q-EX-2）
  const t = CARD_TEXT[lang] ?? CARD_TEXT["zh-CN"];
  const cards = NOTICE_CARDS[lang] ?? NOTICE_CARDS["zh-CN"];
  const noteLine = (reason, system = false) =>
    system
      ? [t.noteSystem, fmtTs(evt.ts)].filter(Boolean).join(" · ")
      : [evt.repo, evt.branch,
         evt.runId ? "run " + (FULL_ID_REASONS.has(reason) ? String(evt.runId) : shortRun(evt.runId)) : "",
         evt.rounds > 1 ? `第 ${evt.rounds}/3 轮` : "", fmtTs(evt.ts)].filter(Boolean).join(" · ");
  const linkLine = () => {
    const links = [];
    if (evt.type === "review-ready" && evt.prUrl) links.push(`[${t.openPr} #${evt.prNumber ?? "?"}](${evt.prUrl})`);   // 蓝卡主链接在先（方案 §4.5 蓝行）
    if (evt.url) links.push(`[${t.viewIssue}](${evt.url})`);
    if (evt.reason === "ci-exhausted" && evt.ciUrl) links.push(`[${t.ciLog}](${evt.ciUrl})`);
    if (evt.reason === "pr-create" && evt.repo && evt.branch && evt.base) links.push(`[${t.openPrForm}](https://github.com/${evt.repo}/compare/${evt.base}...${evt.branch}?expand=1)`);
    if (["git-push-nonff", "pr-create", "ci-exhausted"].includes(evt.reason) && evt.repo && evt.branch) links.push(`[${t.viewBranch}](https://github.com/${evt.repo}/tree/${evt.branch})`);
    return links.slice(0, 3).join(" · ");   // ≤3（方案 §4.5：独立信息面必发，同面冗余不算）
  };
  if (evt.type === "review-ready") {
    const fixes = (evt.rounds ?? 1) - 1;   // round=当前轮（1 起），修复轮数 = round-1
    const verifyLine = evt.verify === "none" ? t.verifyNone : evt.verify === "timeout" ? t.verifyTimeout : fixes > 0 ? t.verifyOkFixes(fixes) : t.verifyOk;
    const body = [evt.title ? `**${evt.title}**` : "", verifyLine, linkLine()].filter(Boolean).join("\n");
    return { msg_type: "interactive", card: { header: { template: "blue", title: { tag: "plain_text", content: headerTitle(t.ready, evt) } }, elements: [{ tag: "markdown", content: body }, { tag: "note", content: noteLine(evt.reason ?? "", false) }] } };
  }
  const tier = tierOf(evt.reason);
  if (tier === "silent") return null;   // 静默键（GLOSSARY）：键保留满足守卫，卡不发
  const card = cards[evt.reason] ?? t.generic;
  const template = tier === "done" ? "green" : tier === "paused" ? "yellow" : tier === "system" ? "carmine" : "red";
  const body = [
    tier === "system" ? "" : evt.title ? `**${evt.title}**` : "",
    card.text,
    card.next || "",
    evt.errLine ? `${t.errLabel}${maskTokens(String(evt.errLine))}` : "",
    linkLine(),
  ].filter(Boolean).join("\n");
  return { msg_type: "interactive", card: { header: { template, title: { tag: "plain_text", content: tier === "system" ? card.label : headerTitle(card.label, evt) } }, elements: [{ tag: "markdown", content: body }, { tag: "note", content: noteLine(evt.reason, tier === "system") }] } };
}

// 系统级 24h 同因去重（方案 §4.2 / grill Q7）：非系统卡恒放行且不记账；系统卡同因 24h 内第二次 → false。
export function dedupeSystemNotice(map, evt, nowMs = Date.now()) {
  if (evt?.type !== "it-failed" || tierOf(evt.reason) !== "system") return true;
  const last = map.get(evt.reason) ?? 0;
  if (nowMs - last < 24 * 60 * 60 * 1000) return false;
  map.set(evt.reason, nowMs);
  return true;
}

export function makeFeishu({ fetch: f = globalThis.fetch, getWebhook } = {}) {
  return {
    async sendNotice(payload) {
      let hook = null;
      try { hook = typeof getWebhook === "function" ? await getWebhook() : getWebhook ?? null; } catch { hook = null; }
      if (!hook) return { sent: false, reason: "webhook-not-configured" };
      if (payload === null) return { sent: false, reason: "no-card" };   // 非通知事件（Q-EX-2）
      const body = typeof payload === "string" ? { msg_type: "text", content: { text: payload } } : payload;
      try {
        const res = await f(hook, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        });
        const parsed = await res.json?.().catch(() => ({}));
        const ok = Boolean(res.ok) && (parsed?.code === undefined || parsed?.code === 0);
        return ok ? { sent: true } : { sent: false, reason: "http " + res.status + " code " + parsed?.code };
      } catch (err) {
        return { sent: false, reason: String(err?.message ?? err) };
      }
    },
    async testSend() {
      const evt = { type: "review-ready", repo: "iasiv5/dsh-l", number: 12, title: "样例：修复 quota 胶囊暗色模式对比度", verify: "ok", rounds: 3, branch: "work-issue-12", runId: "run-demo-0000", ts: Date.now(), prNumber: 45, prUrl: "https://github.com/iasiv5/dsh-l/pull/45", url: "https://github.com/iasiv5/dsh-l/issues/12" };
      return this.sendNotice(formatNotice(evt));   // 所见即所得：发一张新版样例蓝卡（方案 §4.7 / grill Q2-R2）
    },
  };
}
