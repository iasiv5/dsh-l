// 飞书单向通知（design-v2 §13.3/§13.4）：自定义机器人 webhook（open.feishu.cn），msg_type=text。
// 尽力而为：未配置 webhook（getWebhook 空值/抛错）或网络失败 → {sent:false} 静默返回，绝不 throw、
// 绝不阻塞引擎；webhook URL 含 secret，仅经 credentials 读取（getWebhook 注入），不落日志。
// C Task 8（design-v2 §21 C-6/D42/D46）：文案进词典（notices + errors.codes），语言取 settings.noticeLang。
import { zhCN } from "./client/locale/zh-CN.mjs";
import { en } from "./client/locale/en.mjs";
const TABLES = { "zh-CN": zhCN, en };

// 通知只响两种（§23 D42 修订）：review-ready「草稿 PR 开好了等你看」/ it-failed「它没做成」。
// 文案进词典（notices.reviewReady / notices.itFailed），语言取 settings.noticeLang。
export function formatNotice(evt, lang = "zh-CN") {
  const dict = TABLES[lang] ?? TABLES["zh-CN"];
  const fill = (tpl, vars) => Object.entries(vars ?? {}).reduce((s, [k, v]) => s.split("{" + k + "}").join(v), tpl);
  if (evt?.type === "review-ready") return fill(dict.notices.reviewReady, { title: String(evt.title ?? evt.key ?? ""), pr: evt.prNumber ?? "?" }) + "（" + String(evt.key ?? "") + "）";
  if (evt?.type === "it-failed") {
    const code = String(evt?.reason ?? "");
    const reason = dict.errors.codes[code] ?? dict.errors.generic;
    return fill(dict.notices.itFailed, { title: String(evt.title ?? evt.key ?? ""), reason }) + "（" + String(evt.key ?? "") + "）";
  }
  const code = String(evt?.error ?? "");
  const reason = dict.errors.codes[code] ?? dict.errors.generic;
  return fill(dict.notices.itFailed, { title: String(evt?.title ?? evt?.key ?? ""), reason }) + "（" + String(evt?.key ?? "") + "）";
}

export function makeFeishu({ fetch: f = globalThis.fetch, getWebhook } = {}) {
  return {
    async sendNotice(text) {
      let hook = null;
      try { hook = typeof getWebhook === "function" ? await getWebhook() : getWebhook ?? null; } catch { hook = null; }
      if (!hook) return { sent: false, reason: "webhook-not-configured" };
      try {
        const res = await f(hook, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ msg_type: "text", content: { text } }),
        });
        const body = await res.json?.().catch(() => ({}));
        const ok = Boolean(res.ok) && (body?.code === undefined || body?.code === 0);
        return ok ? { sent: true } : { sent: false, reason: "http " + res.status + " code " + body?.code };
      } catch (err) {
        return { sent: false, reason: String(err?.message ?? err) };
      }
    },
    async testSend() { return this.sendNotice("DSH Loop Forge 测试消息"); },
  };
}
