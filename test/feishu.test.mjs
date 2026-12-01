import test from "node:test";
import assert from "node:assert/strict";
import { formatNotice, makeFeishu } from "../src/feishu.mjs";
test("formatNotice：gate 与 failed 两种文案", () => {
  assert.match(formatNotice({ type: "gate", key: "o/r#issue#1", nodeId: "g2", title: "修复登录闸" }), /它做完了，等你过目：修复登录闸/);
  assert.match(formatNotice({ type: "failed", key: "o/r#issue#1", error: "boom" }), /它停了：它没做成，原因记在更多里/);
});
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
test("formatNotice：gate → doneWait 组文案；failed → stopped 组 + 码翻人话；语言参数 en；未收录码兜 generic", () => {
  assert.equal(formatNotice({ type: "gate", key: "o/r#1", title: "标题", nodeId: "g2" }), "它做完了，等你过目：标题");
  assert.equal(formatNotice({ type: "failed", key: "o/r#1", error: "model-quota", title: "标题" }), "它停了：模型额度用完了，等额度恢复再试");
  assert.equal(formatNotice({ type: "gate", key: "o/r#1", title: "T", nodeId: "g2" }, "en"), "It finished and waits for you: T");
  assert.equal(formatNotice({ type: "failed", key: "o/r#1", error: "model-quota", title: "T" }, "en"), "It stopped: Model quota is used up — try again after it resets");
  assert.equal(formatNotice({ type: "failed", key: "o/r#1", error: "some-unknown-raw", title: "T" }), "它停了：它没做成，原因记在更多里", "未收录码兜 generic");
  assert.equal(formatNotice({ type: "gate", key: "o/r#1", title: "T", nodeId: "g2" }, "fr"), "它做完了，等你过目：T", "未知语言回落中文");
});
