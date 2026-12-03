import test from "node:test";
import assert from "node:assert/strict";
import { formatNotice, makeFeishu, NOTICE_REASON_TEXT } from "../src/feishu.mjs";
test("sendNotice：webhook 就绪发 POST；未配置静默；网络失败不 throw", async () => {
  const calls = [];
  const ok = makeFeishu({ getWebhook: () => "https://open.feishu.cn/open-apis/bot/v2/hook/tk", fetch: async (url, opts) => { calls.push([url, JSON.parse(opts.body)]); return { ok: true, json: async () => ({ code: 0 }) }; } });
  const r = await ok.sendNotice("hello");
  assert.equal(r.sent, true);
  assert.match(calls[0][0], /open-apis\/bot\/v2\/hook\/tk$/);
  assert.equal(calls[0][1].msg_type, "text");
  const silent = makeFeishu({ getWebhook: () => "", fetch: async () => { throw new Error("should not fetch"); } });
  const r2 = await silent.sendNotice("hello");
  assert.equal(r2.sent, false);
  const bad = makeFeishu({ getWebhook: () => "https://x", fetch: async () => { throw new Error("net"); } });
  const r3 = await bad.sendNotice("hello");
  assert.equal(r3.sent, false);
});
// ---- C 计划 Task 8：通知文案进词典（C-6/D42/D46）----

test("formatNotice（议题 N2 interactive）：review-ready 蓝卡带 PR+issue 双链；it-failed 红卡带人话+issue 链；非通知事件（queued）返 null；未收录 reason 兜 generic", () => {
  const rr = formatNotice({ type: "review-ready", key: "o/r#issue#1", prNumber: 9, prUrl: "https://github.com/o/r/pull/9", url: "https://github.com/o/r/issues/1", title: "修复登录闸" });
  assert.equal(rr.msg_type, "interactive", "卡片消息（msg_type=interactive）");
  assert.equal(rr.card.header.template, "blue", "review-ready 蓝头");
  assert.equal(rr.card.header.title.content, "草稿 PR 开好了，等你看一眼：修复登录闸");
  const rrMd = rr.card.elements[0].content;
  assert.match(rrMd, /\[打开 PR #9\]\(https:\/\/github\.com\/o\/r\/pull\/9\)/, "PR 深链");
  assert.match(rrMd, /\[查看 issue\]\(https:\/\/github\.com\/o\/r\/issues\/1\)/, "issue 深链");
  const ff = formatNotice({ type: "it-failed", key: "o/r#issue#1", reason: "ci-exhausted", url: "https://github.com/o/r/issues/1" });
  assert.equal(ff.msg_type, "interactive");
  assert.equal(ff.card.header.template, "red", "it-failed 红头");
  assert.match(ff.card.elements[0].content, /CI 三轮全红，先停了等你/, "失败码人话");
  assert.match(ff.card.elements[0].content, /issues\/1/, "issue 深链");
  assert.equal(formatNotice({ type: "queued", key: "o/r#issue#1" }), null, "非通知事件不发卡（评审 Q-EX-2：queued 不冒充失败卡）");
  assert.match(formatNotice({ type: "it-failed", key: "k", reason: "never-heard-of-it" }).card.elements[0].content, /原因见失败日志/, "未收录 reason 兜 generic");
  const enRr = formatNotice({ type: "review-ready", key: "k", prNumber: 3, prUrl: "https://x/3" }, "en");
  assert.equal(enRr.card.header.title.content, "Draft PR is ready for your review", "en 生效");
  assert.match(enRr.card.elements[0].content, /\[Open PR #3\]\(https:\/\/x\/3\)/, "en PR 深链");
});

test("NOTICE_REASON_TEXT 键集 ⊆ client errors.codes 键集（Q1 解耦后的键一致性守卫，双语言）", async () => {
  const { zhCN } = await import("../src/client/locale/zh-CN.mjs");
  const { en } = await import("../src/client/locale/en.mjs");
  const clientKeys = new Set([...Object.keys(zhCN.errors.codes), ...Object.keys(en.errors.codes)]);
  for (const lang of ["zh-CN", "en"]) {
    for (const k of Object.keys(NOTICE_REASON_TEXT[lang])) {
      assert.ok(clientKeys.has(k), `NOTICE_REASON_TEXT[${lang}] 的 "${k}" 不在 client errors.codes——键漂移`);
    }
  }
});
