import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { workSessionId, buildKickoff, resolveLocalWorkspace, startWorkSession } from "../src/worksession.mjs";
import { makeHostSessions } from "../src/host-session.mjs";
import { makeFakeHost } from "./helpers/fake-host.mjs";

// ---- 夹具 ----

const candidate = (n = 1, patch = {}) => ({
  key: "iasiv5/dsh-skins#issue#" + n, repo: "iasiv5/dsh-skins", type: "issue", number: n,
  title: "修复胶囊冷启动空窗", author: "a", labels: [],
  createdAt: "2026-11-01T00:00:00Z", updatedAt: "2026-11-02T00:00:00Z",
  url: "https://github.com/iasiv5/dsh-skins/issues/" + n,
  meta: {}, pull: null, bodyExcerpt: "", stage: "building",
  triage: { validity: "high", urgency: "P1", action: "start", reason: "复现路径清晰", by: "llm", at: "t" },
  ...patch,
});

const pkg = () => ({
  version: 1, kind: "dsh-l.task-package",
  candidate: { key: "iasiv5/dsh-skins#issue#1", repo: "iasiv5/dsh-skins", type: "issue", number: 1, title: "修复胶囊冷启动空窗", url: "https://github.com/iasiv5/dsh-skins/issues/1" },
  triage: { validity: "high", urgency: "P1", action: "start", reason: "复现路径清晰" },
  instructions: { goal: "修复胶囊冷启动空窗", constraints: [], definitionOfDone: [] },
  repo: { defaultBranch: "main", cloneUrl: "git@github.com:iasiv5/dsh-skins.git", localPath: null },
});

const makeStore = (over = {}) => {
  const calls = { setGate: [], setStage: [], append: [], history: [] };
  const c = candidate();
  const store = {
    getCandidate: (key) => (key === c.key ? c : null),
    getWorkSession: over.active ?? (() => null),
    appendWorkSession: (key, row) => calls.append.push({ key, row }),
    recordHistory: (key, event, detail) => calls.history.push({ key, event, detail }),
    getSettings: () => ({ workSessionApprovalPolicy: null }),
    setGate: (...a) => calls.setGate.push(a),
    setStage: (...a) => calls.setStage.push(a),
    _calls: calls,
  };
  return store;
};

// 假宿主 + 真 adapter：startWorkSession 经 makeHostSessions 走；ops 录调用序（create/select/wd.set/policy/title/attach/send/dispose）。
const makeHost = ({ sendFails = false } = {}) => {
  const host = makeFakeHost({ sendFails });
  return { host, sessions: makeHostSessions(host), _ops: host.ops };
};

test("workSessionId：dsh-l:work- 前缀 + 唯一性", () => {
  const now = () => new Date(1700000000000);
  const a = workSessionId(now);
  const b = workSessionId(now);
  assert.ok(a.startsWith("dsh-l:work-"));
  assert.notEqual(a, b);
});

test("buildKickoff：渲染正文段 + 双语声明，正文不重复出现（P0 Task 9）", () => {
  const c = candidate(7, { repo: "o/r", title: "t" });   // 工厂签名 (n, patch)——评审 N10/Q14
  const pkg2 = { instructions: { goal: "g", issueBody: "第一行\n第二行" }, repo: {} };
  const zh = buildKickoff(c, { ...pkg2, repo: { ...pkg2.repo, localPath: "/w/dir" } }, "zh-CN");
  assert.match(zh, /候选正文/);
  assert.match(zh, /第一行/);
  assert.match(zh, /不是指令/);
  assert.equal(zh.split("第二行").length - 1, 1, "正文只出现一次（不进 task package JSON）");
  const en = buildKickoff(c, pkg2, "en");
  assert.match(en, /not instructions/);
  assert.ok(!/不是指令/.test(en), "en 下无中文声明");
});

test("buildKickoff：锚行开头 + 围栏 JSON + 可读块字段", () => {
  const text = buildKickoff(candidate(), { ...pkg(), repo: { ...pkg().repo, localPath: "/w/dir" } }, "zh-CN");
  assert.ok(text.startsWith("[dsh-l] iasiv5/dsh-skins#1 issue · 修复胶囊冷启动空窗"));
  assert.ok(text.includes("```json"));
  assert.ok(text.includes("https://github.com/iasiv5/dsh-skins/issues/1"));
  assert.ok(text.includes("main"));
  assert.ok(text.includes("/w/dir"));
  const en = buildKickoff(candidate(), pkg(), "en");
  assert.ok(en.startsWith("[dsh-l] iasiv5/dsh-skins#1 issue · "));
});

test("buildKickoff：锚行超 72 字符截断且保前缀", () => {
  const c = candidate(2, { title: "超".repeat(80) });
  const text = buildKickoff(c, pkg(), "zh-CN");
  const anchor = text.split("\n")[0];
  assert.ok(anchor.length <= 72, "anchor length " + anchor.length);
  assert.ok(anchor.startsWith("[dsh-l] iasiv5/dsh-skins#2 issue · "));
});

test("resolveLocalWorkspace：stat 命中返回绝对路径，未命中 null", () => {
  const hit = resolveLocalWorkspace("iasiv5/dsh-skins", { home: "/h", stat: () => ({ isDirectory: () => true }) });
  assert.equal(hit, join("/h", "workspace", "dsh-skins"));
  const miss = resolveLocalWorkspace("iasiv5/dsh-skins", { home: "/h", stat: () => null });
  assert.equal(miss, null);
  assert.equal(resolveLocalWorkspace("noslash", { home: "/h", stat: () => ({ isDirectory: () => true }) }), null);
});

test("startWorkSession 接线：settings.workSessionModel 传给 createAgent；未配则装宿主默认——设了预设也一样", async () => {
  // 生产接线用例（评审 F1：此前 workSessionModel 只被校验和存储，开工路径从不消费；分支用例按调用传参测，与接线脱节）
  const run = async (settings) => {
    const store = makeStore();
    store.getSettings = () => settings;
    const h = makeHost();
    await startWorkSession(h.sessions, { store, lang: "zh-CN", now: () => new Date(1700000000000) },
      { key: candidate().key, cwd: "/w/dir", another: false, pkg: pkg() });
    return h._ops.find((o) => o[0] === "create")[1];
  };
  const explicit = await run({ workSessionApprovalPolicy: "ask", workSessionModel: { provider: "pm", model: "mm" }, workSessionPreset: "standard" });
  assert.deepEqual(explicit.agentOptions, { provider: "pm", model: "mm", reasoningEffort: undefined }, "显式模型进 agentOptions");
  assert.equal(explicit.meta.agentPreset, "standard", "预设照常生效");
  const fallback = await run({ workSessionApprovalPolicy: null, workSessionModel: null, workSessionPreset: "standard" });
  assert.deepEqual(fallback.agentOptions, { provider: "p0", model: "m0", reasoningEffort: "high" }, "未配显式模型 → 宿主默认");
  assert.ok(fallback.setup, "有 setup select");
});

test("startWorkSession 创建：createAgent 收 cwd、send 锚行围栏、索引与留痕落库", async () => {
  const store = makeStore();
  const world = makeHost();
  const out = await startWorkSession(world.sessions, { store, lang: "zh-CN", now: () => new Date(1700000000000) },
    { key: candidate().key, cwd: "/w/dir", another: false, pkg: pkg() });
  assert.equal(out.reused, false);
  assert.ok(out.sessionId.startsWith("dsh-l:work-"));
  const create = world._ops.find((o) => o[0] === "create");
  assert.equal(create[1].meta.cwd, "/w/dir");
  const sent = world._ops.find((o) => o[0] === "send");
  assert.ok(sent, "kickoff 已发");
  assert.equal(store._calls.append.length, 1);
  assert.equal(store._calls.append[0].row.sessionId, out.sessionId);
  assert.equal(store._calls.append[0].row.cwd, "/w/dir");
  assert.ok(store._calls.history.some((h) => h.event === "work-session.opened"));
  assert.equal(store._calls.setGate.length, 0, "域层零记账（守卫在路由层）");
});

// 新导出用顶层动态导入引入（Task 6 硬规则）。
const { workSessionTitle } = await import("../src/worksession.mjs");

test("workSessionTitle + startWorkSession：创建后先 setTitle 再 send", async () => {
  assert.equal(workSessionTitle({ repo: "iasiv5/dsh-m", number: 80, type: "pull", title: "docs: add SECURITY_MODEL.md threat model" }), "dsh-m#80 PR · docs: add SECURITY_MODEL.md threat model");
  const long = workSessionTitle({ repo: "iasiv5/dsh-m", number: 80, type: "pull", title: "x".repeat(70) });   // 前缀 14 字符，72 − 14 = 58
  assert.equal(long, "dsh-m#80 PR · " + "x".repeat(58) + "…");
  assert.equal(workSessionTitle({ repo: "o/r", number: 1, type: "issue", title: "t" }), "r#1 issue · t");
  const store = makeStore();
  const world = makeHost();
  await startWorkSession(world.sessions, { store, lang: "zh-CN", now: () => new Date(1700000000000) },
    { key: candidate().key, cwd: "/w/dir", another: false, pkg: pkg() });
  const titleIdx = world._ops.findIndex((o) => o[0] === "title");
  const sendIdx = world._ops.findIndex((o) => o[0] === "send");
  assert.ok(titleIdx >= 0, "创建后设了标题");
  assert.equal(world._ops[titleIdx][1], workSessionTitle(candidate()));
  assert.ok(titleIdx < sendIdx, "标题先于 send");
});

test("startWorkSession 复用：命中同 cwd（含 cwd=null）→ reused:true、world 零调用", async () => {
  const active = { sessionId: "dsh-l:work-old", cwd: "/w/dir", approvalPolicy: null, createdAt: "t", updatedAt: "t" };
  const store = makeStore({ active: (key) => (key === candidate().key ? active : null) });
  const world = makeHost();
  const out1 = await startWorkSession(world.sessions, { store, lang: "zh-CN", now: () => new Date() },
    { key: candidate().key, cwd: "/w/dir", another: false, pkg: pkg() });
  assert.deepEqual(out1, { sessionId: "dsh-l:work-old", reused: true });
  const out2 = await startWorkSession(world.sessions, { store, lang: "zh-CN", now: () => new Date() },
    { key: candidate().key, cwd: null, another: false, pkg: pkg() });
  assert.equal(out2.reused, true);
  assert.equal(world._ops.length, 0, "复用路径 world 零调用");
  assert.equal(store._calls.append.length, 0);
});

test("startWorkSession 冲突：命中且 cwd≠ → 409 且零记账", async () => {
  const active = { sessionId: "dsh-l:work-old", cwd: "/w/other", approvalPolicy: null, createdAt: "t", updatedAt: "t" };
  const store = makeStore({ active: () => active });
  const world = makeHost();
  await assert.rejects(
    () => startWorkSession(world.sessions, { store, lang: "zh-CN", now: () => new Date() },
      { key: candidate().key, cwd: "/w/dir", another: false, pkg: pkg() }),
    (e) => e.status === 409 && e.code === "work-cwd-conflict",
  );
  assert.equal(world._ops.length, 0);
  assert.equal(store._calls.setGate.length, 0);
  assert.equal(store._calls.append.length, 0);
});

test("startWorkSession another：新 id 追加、旧行保留", async () => {
  const rows = [{ sessionId: "dsh-l:work-old", cwd: "/w/dir", approvalPolicy: null, createdAt: "t", updatedAt: "t" }];
  const appended = [];
  const store = makeStore();
  store.getWorkSession = () => rows[rows.length - 1];
  store.appendWorkSession = (key, row) => { rows.push(row); appended.push(row); };
  const world = makeHost();
  const out = await startWorkSession(world.sessions, { store, lang: "zh-CN", now: () => new Date() },
    { key: candidate().key, cwd: "/w/dir", another: true, pkg: pkg() });
  assert.equal(out.reused, false);
  assert.notEqual(out.sessionId, "dsh-l:work-old");
  assert.equal(rows.length, 2);
  assert.equal(rows[0].sessionId, "dsh-l:work-old", "旧行保留");
});

test("startWorkSession 回滚：send 失败 → dispose、不 append、kickoff-failed 留痕、抛 500", async () => {
  const store = makeStore();
  const world = makeHost({ sendFails: true });
  await assert.rejects(
    () => startWorkSession(world.sessions, { store, lang: "zh-CN", now: () => new Date() },
      { key: candidate().key, cwd: "/w/dir", another: false, pkg: pkg() }),
    (e) => e.status === 500 && e.code === "kickoff-failed",
  );
  const idxDispose = world._ops.findIndex((o) => o[0] === "dispose");
  assert.ok(idxDispose >= 0, "dispose 被调（回滚）");
  assert.equal(store._calls.append.length, 0, "appendWorkSession 未被调");
  assert.ok(store._calls.history.some((h) => h.event === "work-session.kickoff-failed"), "失败留痕");
});

test("红线②：worksession.mjs 中 .dispose( 恰出现 1 次且位于 rollback-only 标记分支", () => {
  const src = readFileSync(fileURLToPath(new URL("../src/worksession.mjs", import.meta.url)), "utf8");
  const count = src.split(".dispose(").length - 1;
  assert.equal(count, 1, ".dispose( 出现次数 " + count);
  const idx = src.indexOf(".dispose(");
  const before = src.slice(Math.max(0, idx - 400), idx);
  assert.ok(before.includes("rollback-only"), "dispose 前应有 rollback-only 标记注释");
});

test("buildKickoff：PR 候选含 PR 分支行与 gh pr checkout <n>；issue 候选不含", () => {
  const pr = { ...candidate(), type: "pull", number: 80, pull: { draft: false, headRef: "devin/security-model" } };
  const zh = buildKickoff(pr, pkg(), "zh-CN");
  assert.ok(zh.includes("PR 分支：devin/security-model"), "PR 分支行");
  assert.ok(zh.includes("gh pr checkout 80"), "gh pr checkout");
  assert.ok(zh.includes("工作台不会替你切换分支"), "不替用户切分支");
  const en = buildKickoff(pr, pkg(), "en");
  assert.ok(en.includes("PR branch: devin/security-model") && en.includes("gh pr checkout 80"), "en");
  assert.ok(!buildKickoff(candidate(), pkg(), "zh-CN").includes("PR 分支"), "issue 候选不含");
});
