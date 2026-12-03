// 飞书单向通知（interactive 卡片，2026-12-03 议题 N2 升级）：自定义机器人 webhook（open.feishu.cn）。
// 通知只响两种（§23 D42 修订）：review-ready「草稿 PR 开好了等你看」/ it-failed「它没做成」；
// 其他事件（如 queued——排队由「在做的」组呈现，不需要飞书打扰）返回 null 不发卡（执行评审 Q-EX-2）。
// 文案表内聚本模块（评审 Q1 真解耦：不再 import client locale——locale 经本文件会进 host 图，
// client-only 提交从此不污染 lib/host.js，议题四 B7 解耦验收）；
// 失败码人话键与 client errors.codes 保持一致（键一致性守卫测试 feishu.test）。
// 尽力而为：未配置 webhook（getWebhook 空值/抛错）或网络失败 → {sent:false} 静默返回，绝不 throw、
// 绝不阻塞引擎；webhook URL 含 secret，仅经 credentials 读取（getWebhook 注入），不落日志。

export const NOTICE_REASON_TEXT = {
  "zh-CN": {
    "credentials-service": "凭据服务不可用，稍后再试",
    "cmd-timeout": "有一条命令超时，已停",
    "agent-timeout": "它卡住超时，已停",
    "tools-restrict": "工具被限制，无法继续",
    "session-exists": "已有一个开工对话在进行",
    "world-contract": "内部契约错误（请回报）",
    "git-push-nonff": "推送被拒（远端有新提交）",
    "no-changes": "它看完说：不用改",
    "pr-create": "开草稿 PR 失败",
    "push-guard": "推送护栏拦截",
    "ci-error": "CI 状态查询失败",
    "ci-exhausted": "CI 三轮全红，先停了等你",
    "runner-error": "执行出错",
    "agent-interrupted": "执行被打断（可继续）",
    "candidate-gone": "这条候选已经不在清单里",
    "model-quota": "模型额度用完了",
    "model-rate-limited": "模型限流中",
    "model-login-required": "模型登录过期了",
    "model-context-overflow": "要读的东西太长，它没做完",
    "model-no-reply": "模型没说完就停了",
  },
  en: {
    "credentials-service": "Credentials service unavailable, try later",
    "cmd-timeout": "A command timed out",
    "agent-timeout": "It got stuck and timed out",
    "tools-restrict": "Tools were restricted",
    "session-exists": "A work session is already open",
    "world-contract": "Internal contract error",
    "git-push-nonff": "Push rejected (remote moved ahead)",
    "no-changes": "It reviewed and says: no changes needed",
    "pr-create": "Failed to open the draft PR",
    "push-guard": "Push guard blocked",
    "ci-error": "Failed to query CI status",
    "ci-exhausted": "CI failed all rounds",
    "runner-error": "Runner error",
    "agent-interrupted": "Interrupted (resumable)",
    "candidate-gone": "This candidate is no longer on the list",
    "model-quota": "Model quota exhausted",
    "model-rate-limited": "Model is rate-limited",
    "model-login-required": "Model login expired",
    "model-context-overflow": "Too much to read; it didn't finish",
    "model-no-reply": "The model stopped mid-way",
  },
};

const CARD_TEXT = {
  "zh-CN": { reviewReadyTitle: "草稿 PR 开好了，等你看一眼", itFailedTitle: "它没做成", openPr: "打开 PR", viewIssue: "查看 issue", generic: "原因见失败日志", testTitle: "DSH Loop Forge 测试消息", testBody: "testSend 到达 ✓" },
  en: { reviewReadyTitle: "Draft PR is ready for your review", itFailedTitle: "It didn\u0027t finish", openPr: "Open PR", viewIssue: "View issue", generic: "See the failure log", testTitle: "DSH Loop Forge test message", testBody: "testSend arrived \u2713" },
};

export function formatNotice(evt, lang = "zh-CN") {
  if (evt?.type !== "review-ready" && evt?.type !== "it-failed") return null;   // 非通知事件（queued 等）不发卡（Q-EX-2）
  const t = CARD_TEXT[lang] ?? CARD_TEXT["zh-CN"];
  if (evt.type === "review-ready") {
    const parts = [];
    if (evt.prUrl) parts.push(`[${t.openPr} #${evt.prNumber ?? "?"}](${evt.prUrl})`);
    if (evt.url) parts.push(`[${t.viewIssue}](${evt.url})`);
    return { msg_type: "interactive", card: { header: { template: "blue", title: { tag: "plain_text", content: `${t.reviewReadyTitle}${evt.title ? "：" + evt.title : ""}` } }, elements: [{ tag: "markdown", content: parts.join(" · ") || String(evt.key ?? "") }] } };
  }
  // it-failed：失败码人话 + issue 链接（红卡）
  const reason = NOTICE_REASON_TEXT[lang]?.[evt.reason] ?? NOTICE_REASON_TEXT["zh-CN"][evt.reason] ?? t.generic;
  const body = `${reason}${evt.url ? `\n[${t.viewIssue}](${evt.url})` : ""}`;
  return { msg_type: "interactive", card: { header: { template: "red", title: { tag: "plain_text", content: t.itFailedTitle } }, elements: [{ tag: "markdown", content: body }] } };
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
      const t = CARD_TEXT["zh-CN"];
      return this.sendNotice({ msg_type: "interactive", card: { header: { template: "blue", title: { tag: "plain_text", content: t.testTitle } }, elements: [{ tag: "markdown", content: t.testBody }] } });
    },
  };
}
