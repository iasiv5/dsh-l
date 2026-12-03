import test from "node:test";
import assert from "node:assert/strict";
import { formatNotice, makeFeishu, NOTICE_REASON_TEXT, tierOf, dedupeSystemNotice } from "../src/feishu.mjs";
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

// ---- 通知档改版（2026-12-04，方案 docs/plans/2026-12-04-webhook-notice-professionalization-proposal.md）----

const BASE = { repo: "iasiv5/dsh-skins", number: 12, branch: "work-issue-12", runId: "run-1-abc4", ts: 1_733_300_000_000, url: "https://github.com/iasiv5/dsh-skins/issues/12", title: "修复登录闸" };

test("formatNotice 通知档：蓝卡三分支 verify + 双链；header=定性词 · 仓库短名 #issue 号", () => {
  const rr = formatNotice({ type: "review-ready", ...BASE, verify: "ok", rounds: 1, prNumber: 9, prUrl: "https://github.com/iasiv5/dsh-skins/pull/9" });
  assert.equal(rr.msg_type, "interactive", "卡片消息（msg_type=interactive）");
  assert.equal(rr.card.header.template, "blue", "review-ready 蓝头");
  assert.equal(rr.card.header.title.content, "PR 就绪 · dsh-skins #12", "header=定性词·短名#issue 号");
  assert.match(rr.card.elements[0].content, /CI 通过，草稿 PR 已创建，等你审阅合并/, "首轮通过正文");
  assert.match(rr.card.elements[0].content, /\[打开 PR #9\]\(https:\/\/github\.com\/iasiv5\/dsh-skins\/pull\/9\)/, "PR 深链");
  assert.match(rr.card.elements[0].content, /\[查看 issue\]\(https:\/\/github\.com\/iasiv5\/dsh-skins\/issues\/12\)/, "issue 深链");
  const rrFix = formatNotice({ type: "review-ready", ...BASE, verify: "ok", rounds: 3, prNumber: 9, prUrl: "u" });
  assert.match(rrFix.card.elements[0].content, /自动修复 2 轮后 CI 通过/, "修复轮数=round-1");
  const rrNone = formatNotice({ type: "review-ready", ...BASE, verify: "none", prNumber: 9, prUrl: "u" });
  assert.match(rrNone.card.elements[0].content, /该仓没有 CI，改动未经验证/, "无 CI 如实（grill Q4）");
  const rrTo = formatNotice({ type: "review-ready", ...BASE, verify: "timeout", prNumber: 9, prUrl: "u" });
  assert.match(rrTo.card.elements[0].content, /CI 超时未出结果，草稿先开/, "超时如实（grill Q4）");
});

test("formatNotice it-failed 分档：红卡归因三要素+失败首行脱敏+链接行恰 3；note 承载机器元数据", () => {
  const ex = formatNotice({ type: "it-failed", ...BASE, reason: "ci-exhausted", rounds: 3, ciUrl: "https://github.com/iasiv5/dsh-skins/actions/runs/9/job/1", errLine: "TypeError: boom ghp_ABCDEFGHIJKLMNOPQR12" });
  assert.equal(ex.card.header.template, "red", "ci-exhausted 红头");
  assert.equal(ex.card.header.title.content, "执行失败 · dsh-skins #12", "header 自含任务标识");
  assert.match(ex.card.elements[0].content, /\*\*修复登录闸\*\*/, "标题加粗首行");
  assert.match(ex.card.elements[0].content, /CI 自动修复 3 轮仍未通过，已停止；分支保留，待你决策/, "结论句");
  assert.match(ex.card.elements[0].content, /下一步：查看 run 日志，必要时接手/, "下一步句");
  assert.match(ex.card.elements[0].content, /失败首行：TypeError: boom \[已脱敏\]/, "凭据形态脱敏（grill Q3）");
  assert.doesNotMatch(ex.card.elements[0].content, /ghp_/);
  assert.match(ex.card.elements[0].content, /\[查看 issue\]\(https:\/\/github\.com\/iasiv5\/dsh-skins\/issues\/12\) · \[CI 失败日志\]\(https:\/\/github\.com\/iasiv5\/dsh-skins\/actions\/runs\/9\/job\/1\) · \[查看分支\]\(https:\/\/github\.com\/iasiv5\/dsh-skins\/tree\/work-issue-12\)/, "链接行：issue 在先+job 级直达+分支，恰 3（grill Q3/Q6）");
  assert.equal(ex.card.elements[1].tag, "note", "note 元素");
  assert.match(ex.card.elements[1].content, /iasiv5\/dsh-skins · work-issue-12 · run abc4 · 第 3\/3 轮/, "note=全名·分支·run 短码·轮次");
});

test("formatNotice 通知档选色：no-changes 绿 / paused 黄（回工作台后） / system carmine（无任务段）", () => {
  const done = formatNotice({ type: "it-failed", ...BASE, reason: "no-changes" });
  assert.equal(done.card.header.template, "green", "no-changes 是完成不是失败（红卡纯度）");
  assert.equal(done.card.header.title.content, "无需改动 · dsh-skins #12");
  assert.match(done.card.elements[0].content, /审查完成：现有实现已满足要求，未改动，未创建 PR/);
  const paused = formatNotice({ type: "it-failed", ...BASE, reason: "agent-interrupted" });
  assert.equal(paused.card.header.template, "yellow", "可自助暂停=黄档");
  assert.match(paused.card.elements[0].content, /回工作台后：在侧栏点「继续」恢复/, "侧栏动作如实前缀（grill Q1）");
  const sys = formatNotice({ type: "it-failed", ...BASE, reason: "model-quota" });
  assert.equal(sys.card.header.template, "carmine", "系统级停摆=深红（grill R2-③）");
  assert.equal(sys.card.header.title.content, "系统提示 · 模型额度已用尽", "系统卡无任务段");
  assert.match(sys.card.elements[0].content, /恢复前新任务无法开工，进行中任务已暂停/);
  assert.match(sys.card.elements[1].content, /影响全部仓库 · 同因 24 小时内仅此一条/, "系统级 note 影响面");
  const ver = formatNotice({ type: "it-failed", ...BASE, reason: "ci-error" });
  assert.equal(ver.card.header.template, "yellow");
  assert.equal(ver.card.header.title.content, "验证暂停 · dsh-skins #12", "ci-error 定性词=验证暂停");
});

test("formatNotice 链接行纪律：pr-create 带建表单直达；git-push-nonff 无 compare；world-contract note 带全 run id", () => {
  const prc = formatNotice({ type: "it-failed", ...BASE, reason: "pr-create", base: "main" });
  assert.match(prc.card.elements[0].content, /\[开 PR 表单\]\(https:\/\/github\.com\/iasiv5\/dsh-skins\/compare\/main\.\.\.work-issue-12\?expand=1\)/, "compare 直达建 PR 表单（主人条款）");
  assert.match(prc.card.elements[0].content, /\[查看分支\]\(https:\/\/github\.com\/iasiv5\/dsh-skins\/tree\/work-issue-12\)/);
  const nonff = formatNotice({ type: "it-failed", ...BASE, reason: "git-push-nonff" });
  assert.match(nonff.card.elements[0].content, /\[查看分支\]\(https:\/\/github\.com\/iasiv5\/dsh-skins\/tree\/work-issue-12\)/, "分支树链接");
  assert.doesNotMatch(nonff.card.elements[0].content, /compare/, "nonff 无建表单链接（PR 已存在语境不符）");
  const wc = formatNotice({ type: "it-failed", ...BASE, reason: "world-contract" });
  assert.match(wc.card.elements[1].content, /run run-1-abc4/, "回报卡 note 带全 run id（grill Q3/R1-④）");
});

test("formatNotice 静默键与兜底：session-exists/candidate-gone 返 null；queued 返 null；未知 reason 兜 generic 新文案", () => {
  assert.equal(formatNotice({ type: "it-failed", key: "k", reason: "session-exists" }), null, "静默键：未开工不发卡（grill R1-⑥）");
  assert.equal(formatNotice({ type: "it-failed", key: "k", reason: "candidate-gone" }), null, "静默键：未执行不发卡");
  assert.equal(formatNotice({ type: "queued", key: "o/r#issue#1" }), null, "非通知事件不发卡（评审 Q-EX-2）");
  const unk = formatNotice({ type: "it-failed", key: "k", reason: "never-heard-of-it" });
  assert.equal(unk.card.header.template, "red", "未收录 reason 兜 failed 档");
  assert.match(unk.card.elements[0].content, /任务异常终止，原因记在 run 日志/, "generic 新兜底文案");
});

test("formatNotice en 全量：双语各档抽查（D46 不留半截）", () => {
  const base = { repo: "iasiv5/dsh-skins", number: 12, ts: 1_733_300_000_000 };
  const rr = formatNotice({ type: "review-ready", ...base, verify: "ok", rounds: 1, prNumber: 3, prUrl: "https://x/3", url: "https://x/i/3", title: "Fix login gate" }, "en");
  assert.equal(rr.card.header.title.content, "PR ready · dsh-skins #12", "en 蓝卡 header");
  assert.match(rr.card.elements[0].content, /\[Open PR #3\]\(https:\/\/x\/3\)/, "en PR 深链");
  assert.match(rr.card.elements[0].content, /\[View issue\]/, "en issue 深链");
  const fail = formatNotice({ type: "it-failed", ...base, reason: "ci-exhausted", rounds: 3 }, "en");
  assert.equal(fail.card.header.title.content, "Run failed · dsh-skins #12", "en 红 header");
  assert.match(fail.card.elements[0].content, /CI failed all 3 auto-fix rounds/, "en 结论句");
  const sys = formatNotice({ type: "it-failed", ...base, reason: "model-quota" }, "en");
  assert.equal(sys.card.header.title.content, "System notice · model quota exhausted", "en 系统卡");
  assert.equal(sys.card.header.template, "carmine");
  const paused = formatNotice({ type: "it-failed", ...base, reason: "tools-restrict" }, "en");
  assert.equal(paused.card.header.title.content, "Run paused · dsh-skins #12", "en 黄 header");
});

test("tierOf 通知档映射：缺省 failed；done/paused/system/silent 各归其位", () => {
  assert.equal(tierOf("no-changes"), "done");
  assert.equal(tierOf("agent-interrupted"), "paused");
  assert.equal(tierOf("ci-error"), "paused");
  assert.equal(tierOf("tools-restrict"), "paused");
  assert.equal(tierOf("model-quota"), "system");
  assert.equal(tierOf("credentials-service"), "system");
  assert.equal(tierOf("session-exists"), "silent");
  assert.equal(tierOf("candidate-gone"), "silent");
  assert.equal(tierOf("ci-exhausted"), "failed");
  assert.equal(tierOf("cmd-timeout"), "failed", "缺省 failed 覆盖十条任务级红卡");
  assert.equal(tierOf("never-heard-of-it"), "failed");
});

test("dedupeSystemNotice：系统卡同因 24h 一条；跨因互不影响；非系统卡恒放行", () => {
  const map = new Map();
  const now = 1_700_000_000_000;
  const sys = { type: "it-failed", reason: "model-quota" };
  assert.equal(dedupeSystemNotice(map, sys, now), true, "首条放行");
  assert.equal(dedupeSystemNotice(map, sys, now + 3600_000), false, "同因 24h 内拦截");
  assert.equal(dedupeSystemNotice(map, { type: "it-failed", reason: "model-login-required" }, now + 3600_000), true, "跨因互不影响");
  assert.equal(dedupeSystemNotice(map, { type: "it-failed", reason: "ci-exhausted" }, now + 3600_000), true, "任务级红卡不参与去重");
  assert.equal(dedupeSystemNotice(map, sys, now + 25 * 3600_000), true, "超 24h 重置放行");
  assert.equal(dedupeSystemNotice(map, { type: "review-ready" }, now), true, "非 it-failed 恒放行");
});

test("testSend：新版样例蓝卡（所见即所得，grill R2-②）", async () => {
  const calls = [];
  const f = makeFeishu({ getWebhook: () => "https://open.feishu.cn/open-apis/bot/v2/hook/tk", fetch: async (url, opts) => { calls.push(JSON.parse(opts.body)); return { ok: true, json: async () => ({ code: 0 }) }; } });
  await f.testSend();
  assert.equal(calls[0].card.header.template, "blue");
  assert.match(calls[0].card.header.title.content, /PR 就绪 · dsh-l #12/);
  assert.match(calls[0].card.elements[0].content, /自动修复 2 轮后 CI 通过/);
  assert.match(calls[0].card.elements[0].content, /\[打开 PR #45\]/);
  assert.match(calls[0].card.elements[1].content, /work-issue-12/, "样例卡带 note 元数据行");
});

test("NOTICE_REASON_TEXT 键集 ⊆ client errors.codes 键集（Q1 解耦后的键一致性守卫，双语言；派生自 NOTICE_CARDS）", async () => {
  const { zhCN } = await import("../src/client/locale/zh-CN.mjs");
  const { en } = await import("../src/client/locale/en.mjs");
  const clientKeys = new Set([...Object.keys(zhCN.errors.codes), ...Object.keys(en.errors.codes)]);
  for (const lang of ["zh-CN", "en"]) {
    const keys = Object.keys(NOTICE_REASON_TEXT[lang]);
    assert.equal(keys.length, 20, `${lang} 文案表 20 键（不改键只换值）`);
    for (const k of keys) {
      assert.ok(clientKeys.has(k), `NOTICE_REASON_TEXT[${lang}] 的 "${k}" 不在 client errors.codes——键漂移`);
    }
  }
});
