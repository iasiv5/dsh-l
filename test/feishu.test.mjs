import test from "node:test";
import assert from "node:assert/strict";
import { formatNotice, makeFeishu } from "../src/feishu.mjs";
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

test("formatNotice（§23 D42 修订）：review-ready 与 it-failed 两种；en 生效；未收录 reason 兜 generic", () => {
  assert.match(formatNotice({ type: "review-ready", key: "o/r#issue#1", prNumber: 9, title: "修复登录闸" }), /草稿 PR #9 开好了，等你看一眼：修复登录闸/);
  assert.match(formatNotice({ type: "it-failed", key: "o/r#issue#1", title: "t", reason: "ci-exhausted" }), /（o\/r#issue#1）$/, "retro K：末尾带候选 key 消歧");
  assert.match(formatNotice({ type: "it-failed", key: "o/r#issue#1", title: "修复登录闸", reason: "ci-exhausted" }), /CI 三轮都没过，先停了等你/);
  assert.match(formatNotice({ type: "it-failed", key: "o/r#issue#1", title: "修复登录闸", reason: "push-guard" }, "en"), /blocked/);
  assert.match(formatNotice({ type: "it-failed", key: "o/r#issue#1", title: "修复登录闸", reason: "never-heard-of-it" }), /它没做成/);
});
