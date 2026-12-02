import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createStore, DEFAULT_WATCH_REPOS, candidateKey, makeRunId } from "../src/store.mjs";

const open = () => createStore({ filePath: join(mkdtempSync(join(tmpdir(), "dsh-l-")), "store.json") });
const raw = (n) => ({
  repo: "iasiv5/dsh-skins", type: "issue", number: n, title: "t" + n, author: "a",
  labels: [], createdAt: "2026-11-01T00:00:00Z", updatedAt: "2026-11-02T00:00:00Z",
  url: "https://example.com/" + n, meta: { comments: 0, reactionsTotal: 0 }, pull: null, bodyExcerpt: "b",
});

test("首跑默认 12 仓", () => {
  assert.equal(DEFAULT_WATCH_REPOS.length, 12);
  assert.deepEqual(open().getWatch().repos, DEFAULT_WATCH_REPOS);
});

test("新候选落 inbox；重复摄取刷新可变字段、保留人工字段", () => {
  const s = open();
  s.upsertCandidates([raw(1)]);
  const key = candidateKey("iasiv5/dsh-skins", "issue", 1);
  assert.equal(s.getCandidate(key).stage, "inbox");
  s.setStage(key, "gating", "manual");
  s.upsertCandidates([{ ...raw(1), title: "changed" }]);
  assert.equal(s.getCandidate(key).title, "changed");
  assert.equal(s.getCandidate(key).stage, "gating");
});

test("setTriage：llm 与 human 都把 inbox 升 triaged，by 如实记录", () => {
  const s = open();
  s.upsertCandidates([raw(2)]);
  const key = candidateKey("iasiv5/dsh-skins", "issue", 2);
  s.setTriage(key, { validity: "high", urgency: "P1", action: "start", reason: "r", lang: "zh-CN" }, "llm");
  assert.equal(s.getCandidate(key).stage, "triaged");
  s.setTriage(key, { validity: "low", urgency: "P3", action: "close", reason: "人工", lang: "zh-CN" }, "human");
  assert.equal(s.getCandidate(key).triage.by, "human");
  assert.equal(s.getCandidate(key).triage.validity, "low");
});

test("持久化：重开读回", () => {
  const filePath = join(mkdtempSync(join(tmpdir(), "dsh-l-")), "store.json");
  createStore({ filePath }).setWatch(["o/r"]);
  assert.deepEqual(createStore({ filePath }).getWatch().repos, ["o/r"]);
});

test("旧档迁移：缺 repos/ingestLog 的存量档补空结构不炸", () => {
  const filePath = join(mkdtempSync(join(tmpdir(), "dsh-l-")), "store.json");
  writeFileSync(filePath, JSON.stringify({ version: 1, watch: { repos: [], updatedAt: "T" }, candidates: {}, snapshots: {}, settings: { intervalMinutes: 0, triageModel: null } }));
  const s = createStore({ filePath });
  assert.deepEqual(s.getIngestLog(), []);
  assert.equal(s.getRepoFacts("o/r"), null);
});

test("recordHistory 落痕；ingestLog 追加并 FIFO 截到 50", () => {
  const s = open();
  s.upsertCandidates([raw(4)]);
  const key = candidateKey("iasiv5/dsh-skins", "issue", 4);
  s.recordHistory(key, "triage.error", "parse-failed");
  const last = s.getCandidate(key).history.at(-1);
  assert.equal(last.event, "triage.error");
  assert.equal(last.detail, "parse-failed");
  for (let i = 0; i < 60; i++) s.appendIngestLog({ total: i, authenticated: false, failedRepos: [], closed: 0, flagged: 0 });
  assert.equal(s.getIngestLog().length, 50);
  assert.equal(s.getIngestLog().at(-1).total, 59);
});

test("auth 绑定：set/get/clear + 旧档迁移补空 auth", () => {
  const s = open();
  assert.deepEqual(s.getAuth(), { account: null, login: null, verifiedAt: null });
  s.setAuth({ account: "iasiv5", login: "IasiV5" });
  assert.equal(s.getAuth().account, "iasiv5");
  assert.equal(s.getAuth().login, "IasiV5");
  assert.ok(s.getAuth().verifiedAt);
  s.clearAuth();
  assert.equal(s.getAuth().account, null);
  const filePath = join(mkdtempSync(join(tmpdir(), "dsh-l-")), "store.json");
  writeFileSync(filePath, JSON.stringify({ version: 1, watch: { repos: [], updatedAt: "T" }, candidates: {}, snapshots: {}, settings: { intervalMinutes: 0, triageModel: null } }));
  assert.equal(createStore({ filePath }).getAuth().account, null);
});

// ── credential 凭据块（登录门禁改造 Task 1）─────────────────────────
test("credential 默认空档：未初始化返回空档形状（gh-as-source：无 token 字段）", () => {
  const s = open();
  assert.deepEqual(s.getCredential(), { source: null, scopes: null, verifiedAt: null, healthy: true, ghWrittenAt: null });
});

test("credential setCredential：patch 部分合并 + 字段规整（token 材料拒收）", () => {
  const s = open();
  s.setCredential({ source: "device-flow", scopes: ["repo", "read:org"], verifiedAt: "2026-11-19T00:00:00.000Z", healthy: true, ghWrittenAt: "2026-11-19T00:00:01.000Z" });
  assert.equal(s.getCredential().source, "device-flow");
  assert.deepEqual(s.getCredential().scopes, ["repo", "read:org"]);
  assert.equal(s.getCredential().ghWrittenAt, "2026-11-19T00:00:01.000Z");
  s.setCredential({ healthy: false });   // 部分合并：其余字段不丢
  assert.equal(s.getCredential().healthy, false);
  assert.equal(s.getCredential().source, "device-flow");
  s.setCredential({ scopes: "repo" });   // scopes 非数组 → null
  assert.equal(s.getCredential().scopes, null);
  s.setCredential({ scopes: [1, "repo", null] });   // 数组内非字符串剔除
  assert.deepEqual(s.getCredential().scopes, ["repo"]);
  s.setCredential({ bogus: "x", verifiedAt: "2026-11-20T00:00:00.000Z" });   // 未知字段拒收
  assert.equal(s.getCredential().bogus, undefined);
  assert.equal(s.getCredential().verifiedAt, "2026-11-20T00:00:00.000Z");
  s.setCredential({ token: "ghp_should_never_persist", source: "nope", ghWrittenAt: "" });   // token 键整体忽略（gh-as-source）；空串/非法枚举 → null
  assert.equal(s.getCredential().token, undefined);
  assert.equal(s.getCredential().source, null);
  assert.equal(s.getCredential().ghWrittenAt, null);
});

test("credential clearCredential：全字段复位", () => {
  const s = open();
  s.setCredential({ source: "manual-pat", scopes: ["repo"], verifiedAt: "2026-11-19T00:00:00.000Z", healthy: false, ghWrittenAt: "2026-11-19T00:00:00.000Z" });
  s.clearCredential();
  assert.deepEqual(s.getCredential(), { source: null, scopes: null, verifiedAt: null, healthy: true, ghWrittenAt: null });
});

test("store v3 迁移（gh-as-source）：v2 档含 credential.token → 整体复位 EMPTY 且落盘无 token；v1 档直跳 v3 仍获 runs/candidates 回填", () => {
  const dir = mkdtempSync(join(tmpdir(), "dsh-l-"));
  // v2 档：token 在场 → 全部簿记同弃（保留 ghWrittenAt 会预勾 gh logout，误登出风险，评审 Q2 定谳）
  const p2 = join(dir, "v2.json");
  writeFileSync(p2, JSON.stringify({ version: 2, watch: { repos: [], updatedAt: "T" }, candidates: {}, snapshots: {}, settings: { intervalMinutes: 0, triageModel: null }, auth: { account: "a", login: "a", verifiedAt: "T" }, credential: { token: "gho_legacy", source: "device-flow", scopes: ["repo"], verifiedAt: "2026-11-01T00:00:00Z", healthy: true, ghWrittenAt: "2026-11-01T00:00:01Z" } }));
  const s2 = createStore({ filePath: p2 });
  assert.deepEqual(s2.getCredential(), { source: null, scopes: null, verifiedAt: null, healthy: true, ghWrittenAt: null });
  const persisted = JSON.parse(readFileSync(p2, "utf8"));
  assert.equal(persisted.version, 5);
  assert.equal(persisted.credential.token, undefined);   // 落盘无 token 字段
  assert.equal(createStore({ filePath: p2 }).getCredential().verifiedAt, null);   // 重开不复活
  // v1 档：直跳 v3 仍获 v2 时代的回填（runs + candidates 三字段）
  const p1 = join(dir, "v1.json");
  writeFileSync(p1, JSON.stringify({ version: 1, watch: { repos: [], updatedAt: "T" }, candidates: { k: { repo: "o/r", type: "issue", number: 1 } }, snapshots: {}, settings: { intervalMinutes: 0, triageModel: null }, credential: { token: "gho_old" } }));
  const s1 = createStore({ filePath: p1 });
  assert.equal(s1.getCredential().token, undefined);
  assert.ok(s1.getCandidate("k").currentRunId === null && s1.getCandidate("k").release === null && s1.getCandidate("k").delivery === null);
});

test("store v4→v5 迁移（一道闸 D67 + G 真环 D78）：假 shipped 回 triaged、G2/release 清空、留痕 delivery.revoked；gating→triaged、verifying→building、held 原样、gates 删、旧 runs 清空、agentTruthAcked 落键", () => {
  const dir = mkdtempSync(join(tmpdir(), "dsh-l-"));
  const p = join(dir, "v3.json");
  const base = (n, over = {}) => ({ repo: "o/r", type: "issue", number: n, title: "t", stage: "shipped", gates: { G1: { decision: "pass" }, G2: { decision: "pass", via: "workbench-ui" } }, history: [], delivery: null, release: null, ...over });
  writeFileSync(p, JSON.stringify({ version: 3, watch: { repos: [], updatedAt: "T" }, candidates: { a: base(1, { release: { confirmedAt: "2026-12-01T00:00:00Z" } }), b: base(2, { delivery: { prNumber: 9, prUrl: "https://github.com/o/r/pull/9", merged: false, mergedAt: null } }), c: base(3, { stage: "triaged" }) }, snapshots: {}, settings: {}, auth: {}, credential: {}, roles: {}, runs: {} }));
  const s = createStore({ filePath: p });
  const a = s.getCandidate("a");
  assert.equal(a.stage, "triaged", "无 PR 的 shipped 回「等你定」");
  assert.equal(a.gates, undefined, "gates 块随 v5 删除（G2 撤回包含在内）");
  assert.equal(a.release, null, "挂在假交付上的发版标记一并清掉");
  assert.ok(a.history.some((h) => h.event === "delivery.revoked"), "留痕 delivery.revoked");
  assert.equal(s.getCandidate("b").stage, "shipped", "有 PR 的原样保留");
  assert.equal(s.getCandidate("c").stage, "triaged", "非 shipped 不碰");
  const persisted = JSON.parse(readFileSync(p, "utf8"));
  assert.equal(persisted.version, 5);
  assert.equal(createStore({ filePath: p }).getCandidate("a").history.filter((h) => h.event === "delivery.revoked").length, 1, "重开不再追加");
});

test("credential 旧档迁移：无 credential 块的存量档补空结构", () => {
  const filePath = join(mkdtempSync(join(tmpdir(), "dsh-l-")), "store.json");
  writeFileSync(filePath, JSON.stringify({ version: 2, watch: { repos: [], updatedAt: "T" }, candidates: {}, snapshots: {}, settings: { intervalMinutes: 0, triageModel: null }, auth: { account: "iasiv5", login: "iasiv5", verifiedAt: "T" } }));
  const s = createStore({ filePath });
  assert.equal(s.getCredential().token, undefined);
  assert.equal(s.getCredential().healthy, true);
  assert.equal(createStore({ filePath }).getCredential().healthy, true);   // 重开读回
});

test("repo 事实：写入读回，未知的仓返回 null", () => {  const s = open();
  s.setRepoFacts("o/r", { defaultBranch: "trunk", cloneUrl: "git@github.com:o/r.git" });
  assert.equal(s.getRepoFacts("o/r").defaultBranch, "trunk");
  assert.equal(s.getRepoFacts("o/unknown"), null);
});

test("sweepUpstream：inbox/triaged 自动关闭，在途阶段提示一次，closed/shipped 与他仓不动", () => {
  const s = open();
  s.upsertCandidates([raw(10), raw(11), raw(12), raw(13), raw(14), { ...raw(15), repo: "o/other" }]);
  const k = (n) => candidateKey("iasiv5/dsh-skins", "issue", n);
  s.setStage(k(11), "gating", "拍板了");     // 在途：只提示
  s.setStage(k(12), "closed", "done");       // 已关：不动
  s.setStage(k(13), "shipped", "v2");        // 已交付：不动
  s.setTriage(k(14), { validity: "high", urgency: "P2", action: "start", reason: "r", lang: "zh-CN" }, "llm"); // → triaged
  s.setStage(candidateKey("o/other", "issue", 15), "gating", "他仓");
  const live = [k(10)]; // 只有 #10 仍 open
  const r1 = s.sweepUpstream("iasiv5/dsh-skins", live);
  assert.deepEqual(r1.closed, [k(14)]);
  assert.deepEqual(r1.flagged, [k(11)]);
  assert.equal(s.getCandidate(k(10)).stage, "inbox");
  assert.equal(s.getCandidate(k(14)).stage, "closed");
  assert.equal(s.getCandidate(k(14)).history.at(-1).event, "upstream-closed");
  assert.equal(s.getCandidate(k(12)).history.at(-1).event, "stage");
  assert.equal(s.getCandidate(k(13)).history.at(-1).event, "stage");
  assert.equal(s.getCandidate(candidateKey("o/other", "issue", 15)).history.at(-1).event, "stage");
  // 再扫一遍：提示去重，结果稳定
  const r2 = s.sweepUpstream("iasiv5/dsh-skins", live);
  assert.deepEqual(r2, { closed: [], flagged: [] });
});

test("v1 旧档迁移：version 2 + runs 空 + 候选补新字段", () => {
  const dir = mkdtempSync(join(tmpdir(), "dsh-l-mig-"));
  const file = join(dir, "store.json");
  const v1 = { version: 1, watch: { repos: ["a/b"], updatedAt: "2026-11-01T00:00:00Z" },
    candidates: { "a/b#issue#1": { key: "a/b#issue#1", repo: "a/b", type: "issue", number: 1,
      title: "t", author: "a", labels: [], createdAt: "", updatedAt: "", url: "", meta: {}, pull: null,
      bodyExcerpt: "", stage: "triaged", triage: null, gates: { G1: null, G2: null, G3: null },
      taskPackage: null, history: [] } } };
  writeFileSync(file, JSON.stringify(v1));
  const s = createStore({ filePath: file });
  const doc = JSON.parse(readFileSync(file, "utf8"));
  assert.equal(doc.version, 5);   // v5（G 真环）：v1 直跳 v5，回填同等
  assert.deepEqual(doc.runs, {});
  const c = s.getCandidate("a/b#issue#1");
  assert.equal(c.currentRunId, null);
  assert.equal(c.release, null);
  assert.equal(c.delivery, null);
  const s2 = createStore({ filePath: file });   // 二次打开：迁移幂等（评审 R1 采纳）
  assert.equal(JSON.parse(readFileSync(file, "utf8")).version, 5);
  assert.equal(s2.getCandidate("a/b#issue#1").currentRunId, null);
});
test("新候选与新档自带 v2 字段", () => {
  const s = open();
  s.upsertCandidates([raw(9)]);
  const c = s.getCandidate(candidateKey("iasiv5/dsh-skins", "issue", 9));
  assert.equal(c.currentRunId, null); assert.equal(c.delivery, null);   // release/gates/taskPackage 墓碑已删（B5；D1 豁免原 release 断言，主人 2026-12-03 裁定）
});

test("F4：version 2 手改档缺 runs 块，打开即回填不炸", () => {
  const dir = mkdtempSync(join(tmpdir(), "dsh-l-f4-"));
  const file = join(dir, "store.json");
  writeFileSync(file, JSON.stringify({ version: 2, watch: { repos: [], updatedAt: "T" }, candidates: {}, snapshots: {}, settings: {}, auth: {} }));
  const s = createStore({ filePath: file });
  assert.deepEqual(s.listRuns(), []);
});

test("settings v2：engineConcurrency/workspaceRetentionDays 默认与旧档回填", () => {
  const s = open();
  assert.equal(s.getSettings().engineConcurrency, 2);
  assert.equal(s.getSettings().workspaceRetentionDays, 7);
  const file = join(mkdtempSync(join(tmpdir(), "dsh-l-set-")), "store.json");
  writeFileSync(file, JSON.stringify({ version: 1, watch: { repos: [], updatedAt: "T" }, candidates: {}, snapshots: {}, settings: {} }));
  assert.equal(createStore({ filePath: file }).getSettings().engineConcurrency, 2);
  assert.equal(createStore({ filePath: file }).getSettings().workspaceRetentionDays, 7);
});

// ---- 开工会话（Work Session）Task 1：settings 三键 + workSessions 索引块 ----

test("settings 开工会话三键：新档缺省 null，旧档回填 null", () => {
  const s = open();
  assert.equal(s.getSettings().workSessionModel, null);
  assert.equal(s.getSettings().workSessionPreset, null);
  assert.equal(s.getSettings().workSessionApprovalPolicy, null);
  const file = join(mkdtempSync(join(tmpdir(), "dsh-l-ws-")), "store.json");
  writeFileSync(file, JSON.stringify({ version: 3, watch: { repos: [], updatedAt: "T" }, candidates: {}, snapshots: {}, settings: { intervalMinutes: 0, triageModel: null } }));
  const old = createStore({ filePath: file });
  assert.equal(old.getSettings().workSessionModel, null);
  assert.equal(old.getSettings().workSessionPreset, null);
  assert.equal(old.getSettings().workSessionApprovalPolicy, null);
});

test("workSessions：append 追加、getWorkSession 取末位活跃、listWorkSessions 含全部行", () => {
  const s = open();
  s.upsertCandidates([raw(1)]);
  const key = candidateKey("iasiv5/dsh-skins", "issue", 1);
  assert.deepEqual(s.listWorkSessions(), []);
  assert.equal(s.getWorkSession(key), null);
  s.appendWorkSession(key, { sessionId: "dsh-l:work-a", cwd: "/w/a", approvalPolicy: null, createdAt: "t1", updatedAt: "t1" });
  s.appendWorkSession(key, { sessionId: "dsh-l:work-b", cwd: "/w/b", approvalPolicy: "never", createdAt: "t2", updatedAt: "t2" });
  assert.equal(s.getWorkSession(key).sessionId, "dsh-l:work-b");
  const listed = s.listWorkSessions();
  assert.equal(listed.length, 1);
  assert.equal(listed[0].key, key);
  assert.equal(listed[0].rows.length, 2);
  assert.equal(listed[0].rows[0].sessionId, "dsh-l:work-a");
});

test("workSessions：缺候选 404；持久化重开读回；候选不存在时 getWorkSession 为 null 不炸", () => {
  const s = open();
  s.upsertCandidates([raw(2)]);
  const key = candidateKey("iasiv5/dsh-skins", "issue", 2);
  s.appendWorkSession(key, { sessionId: "dsh-l:work-c", cwd: "/w/c", approvalPolicy: "ask", createdAt: "t", updatedAt: "t" });
  assert.throws(() => s.appendWorkSession("o/none#issue#9", { sessionId: "x", cwd: "/x", approvalPolicy: null, createdAt: "t", updatedAt: "t" }), (e) => e.status === 404);
  const filePath = join(mkdtempSync(join(tmpdir(), "dsh-l-wsp-")), "store.json");
  const seed = createStore({ filePath });
  seed.upsertCandidates([raw(2)]);
  seed.appendWorkSession(key, { sessionId: "dsh-l:work-c", cwd: "/w/c", approvalPolicy: "ask", createdAt: "t", updatedAt: "t" });
  const reopened = createStore({ filePath });
  assert.equal(reopened.getWorkSession(key).sessionId, "dsh-l:work-c");
  assert.equal(reopened.getWorkSession(candidateKey("iasiv5/dsh-skins", "issue", 99)), null);
});

test("setDelivery：合并写入、留痕、持久化", () => {
  const filePath = join(mkdtempSync(join(tmpdir(), "dsh-l-")), "store.json");
  const s = createStore({ filePath, now: () => new Date("2026-11-23T00:00:00Z") });
  s.upsertCandidates([raw(3)]);
  const key = candidateKey("iasiv5/dsh-skins", "issue", 3);
  assert.equal(s.getCandidate(key).delivery, null);
  s.setDelivery(key, { prNumber: 81, prUrl: "https://github.com/iasiv5/dsh-skins/pull/81", merged: false, mergedAt: null }, "delivery.pr");
  assert.deepEqual(s.getCandidate(key).delivery, { prNumber: 81, prUrl: "https://github.com/iasiv5/dsh-skins/pull/81", merged: false, mergedAt: null });
  s.setDelivery(key, { merged: true, mergedAt: "2026-11-24T00:00:00Z" }, "delivery.merged");   // 合并写：其余字段保留
  assert.deepEqual(s.getCandidate(key).delivery, { prNumber: 81, prUrl: "https://github.com/iasiv5/dsh-skins/pull/81", merged: true, mergedAt: "2026-11-24T00:00:00Z" });
  assert.deepEqual(s.getCandidate(key).history.slice(-2).map((h) => h.event), ["delivery.pr", "delivery.merged"]);
  assert.equal(createStore({ filePath }).getCandidate(key).delivery.merged, true);   // 落盘可读回
  assert.throws(() => s.setDelivery("o/r#issue#404", { merged: true }), /not found/);
});

test("workDirs：新档缺省空对象；setWorkDir 写入并持久化；旧档回填", () => {
  const filePath = join(mkdtempSync(join(tmpdir(), "dsh-l-")), "store.json");
  const s = createStore({ filePath });
  assert.deepEqual(s.getSettings().workDirs, {});
  s.setWorkDir("iasiv5/dsh-m", "/home/u/workspace/dsh-m");
  assert.deepEqual(s.getSettings().workDirs, { "iasiv5/dsh-m": "/home/u/workspace/dsh-m" });
  assert.deepEqual(createStore({ filePath }).getSettings().workDirs, { "iasiv5/dsh-m": "/home/u/workspace/dsh-m" });   // 落盘可读回
  const legacy = join(mkdtempSync(join(tmpdir(), "dsh-l-")), "store.json");
  writeFileSync(legacy, JSON.stringify({ version: 3, runs: {}, roles: {}, watch: { repos: [] }, candidates: {}, snapshots: {}, repos: {}, ingestLog: [], settings: { intervalMinutes: 0 }, auth: {}, credential: {} }));
  assert.deepEqual(createStore({ filePath: legacy }).getSettings().workDirs, {});   // 旧档（无 workDirs 键）回填
});
test("endWorkSession：给当前活跃行标 endedAt，不追加行；getWorkSession 回退到最近一条未结束行；全结束 → null（收敛收口 C2，评审 P2）", () => {
  const filePath = join(mkdtempSync(join(tmpdir(), "dsh-l-")), "store.json");
  const s = createStore({ filePath, now: () => new Date("2026-11-25T00:00:00Z") });
  s.upsertCandidates([raw(3)]);
  const key = candidateKey("iasiv5/dsh-skins", "issue", 3);
  s.appendWorkSession(key, { sessionId: "dsh-l:work-a", cwd: "/w/a", approvalPolicy: null, createdAt: "t", updatedAt: "t" });
  s.appendWorkSession(key, { sessionId: "dsh-l:work-b", cwd: "/w/b", approvalPolicy: null, createdAt: "t", updatedAt: "t" });
  assert.equal(s.getWorkSession(key).sessionId, "dsh-l:work-b", "末位为活跃");
  // 结束 b：标 endedAt，行数不变，回退到 a
  assert.equal(s.endWorkSession(key), "dsh-l:work-b");
  const rows = s.listWorkSessions().find((r) => r.key === key).rows;
  assert.equal(rows.length, 2, "不追加行");
  assert.equal(rows[1].endedAt, "2026-11-25T00:00:00.000Z");
  assert.equal(rows[0].endedAt, undefined, "更早的行不动");
  assert.equal(s.getWorkSession(key).sessionId, "dsh-l:work-a", "回退到最近一条未结束行");
  assert.equal(createStore({ filePath }).getWorkSession(key).sessionId, "dsh-l:work-a", "落盘可读回");
  // 结束 a：全结束 → null
  assert.equal(s.endWorkSession(key), "dsh-l:work-a");
  assert.equal(s.getWorkSession(key), null);
  assert.equal(s.endWorkSession(key), null, "没有活跃行 → 返回 null，不抛");
  // 再开一个新行 → 又有活跃行（结束不封死候选）
  s.appendWorkSession(key, { sessionId: "dsh-l:work-c", cwd: "/w/c", approvalPolicy: null, createdAt: "t", updatedAt: "t" });
  assert.equal(s.getWorkSession(key).sessionId, "dsh-l:work-c");
  assert.throws(() => s.endWorkSession("o/r#issue#404"), /not found/);
});

test("settings.autonomy：新档缺省 null，旧档读入回填 null、旧值不动，可写回（design-v2 §21 D20、D22）", () => {
  const fresh = open();
  assert.equal(fresh.getSettings().autonomy, null, "新档缺省 null");
  fresh.setSettings({ autonomy: "ask" });
  assert.equal(fresh.getSettings().autonomy, "ask");
  const filePath = join(mkdtempSync(join(tmpdir(), "dsh-l-")), "store.json");
  writeFileSync(filePath, JSON.stringify({ version: 3, watch: { repos: [] }, candidates: {}, settings: { intervalMinutes: 5 } }));   // 旧档：settings 里没有 autonomy
  const old = createStore({ filePath });
  assert.equal(old.getSettings().autonomy, null, "旧档回填 null");
  assert.equal(old.getSettings().intervalMinutes, 5, "旧值不动");
});

test("releaseHeldWithReplies：先放着时记着评论数的候选，评论数变多回已分诊并记 replied；没涨、不做、没记评论数、之后又手动挪过阶段的都不动（design-v2 §21 D14）", () => {
  const filePath = join(mkdtempSync(join(tmpdir(), "dsh-l-")), "store.json");
  const s = createStore({ filePath });
  s.upsertCandidates([raw(1), raw(2), raw(3), raw(4), raw(5), raw(6)]);
  const key = (n) => candidateKey("iasiv5/dsh-skins", "issue", n);
  s.setStage(key(1), "held", "watch:3");                 // 先放着，当时 3 条评论
  s.setStage(key(2), "held", "watch:3");                 // 评论数没涨
  s.setStage(key(3), "closed", "");                      // 不做：不回来
  s.setStage(key(4), "held", "");                        // 旧的挂起：没记评论数
  s.setStage(key(5), "held", "watch:1");
  s.setStage(key(5), "triaged", "");
  s.setStage(key(5), "held", "manual");                  // 最近一次进先不做的没记评论数
  s.setStage(key(6), "held", "watch:2 | why:等维护者回");  // 理由接在后面也认得
  const withComments = (n) => ({ ...raw(n), meta: { comments: 5, reactionsTotal: 0 } });
  s.upsertCandidates([withComments(1), { ...raw(2), meta: { comments: 3, reactionsTotal: 0 } }, withComments(3), withComments(4), withComments(5), withComments(6)]);   // 2 号停在 3 条评论
  assert.deepEqual(s.releaseHeldWithReplies(), [key(1), key(6)]);
  for (const n of [1, 6]) {
    assert.equal(s.getCandidate(key(n)).stage, "triaged", key(n) + " 回已分诊");
    assert.equal(s.getCandidate(key(n)).history.at(-1).event, "stage");
    assert.equal(s.getCandidate(key(n)).history.at(-1).detail, "triaged | replied:5", key(n) + " 留痕带新评论数");
  }
  for (const [n, stage] of [[2, "held"], [3, "closed"], [4, "held"], [5, "held"]]) assert.equal(s.getCandidate(key(n)).stage, stage, key(n) + " 不动");
  assert.deepEqual(s.releaseHeldWithReplies(), [], "再跑一次：没有新的可放回");
  assert.equal(createStore({ filePath }).getCandidate(key(1)).stage, "triaged", "落盘可读回");
});
// ---- C 计划 Task 6（P-23）：「不要了」= closed，不做，可撤销；closed 不因新回复回「等你定」 ----
test("「不要了」归 closed：评论数涨了 releaseHeldWithReplies 也不处理、阶段不变", () => {
  const s = open();
  s.upsertCandidates([raw(1)]);
  s.setStage(candidateKey("iasiv5/dsh-skins", "issue", 1), "closed", "");   // 不要了
  s.upsertCandidates([{ ...raw(1), meta: { comments: 99, reactionsTotal: 0 } }]);
  assert.equal(s.releaseHeldWithReplies().length, 0, "closed 不在处理范围");
  assert.equal(s.getCandidate(candidateKey("iasiv5/dsh-skins", "issue", 1)).stage, "closed", "评论数涨了也不回来");
});
// ---- C 计划 Task 8：settings.noticeLang 缺省/回填/可写（C-6）----
test("settings.noticeLang：新档缺省 null，旧档回填 null，可写回", () => {
  const fresh = open();
  assert.equal(fresh.getSettings().noticeLang, null);
  fresh.setSettings({ noticeLang: "en" });
  assert.equal(fresh.getSettings().noticeLang, "en");
  const file = join(mkdtempSync(join(tmpdir(), "dsh-l-nl-")), "store.json");
  writeFileSync(file, JSON.stringify({ version: 1, watch: { repos: [], updatedAt: "T" }, candidates: {}, snapshots: {}, settings: {} }));
  assert.equal(createStore({ filePath: file }).getSettings().noticeLang, null, "旧档回填 null");
});

test("store v5 新增（G 真环 D78）：gating→triaged、verifying→building、held 原样、gates 块删除、旧 runs 清空留痕、agentTruthAcked 落键；runs 直线形状 startAttempt/patchRun/appendRunHistory/getRun", () => {
  const dir = mkdtempSync(join(tmpdir(), "dsh-l-"));
  const p = join(dir, "v4.json");
  writeFileSync(p, JSON.stringify({
    version: 4,
    watch: { repos: [], updatedAt: "T" },
    candidates: {
      a: { repo: "o/r", type: "issue", number: 1, title: "t", stage: "gating", gates: { G1: { decision: "pass" } }, history: [], delivery: null },
      b: { repo: "o/r", type: "issue", number: 2, title: "t", stage: "verifying", gates: {}, history: [], delivery: null },
      c: { repo: "o/r", type: "issue", number: 3, title: "t", stage: "held", gates: {}, history: [], delivery: null },
    },
    snapshots: {}, settings: {}, auth: {}, credential: {}, roles: { loopbuilder: { id: "loop-builder", prompt: "x" } },
    runs: { "run-old": { id: "run-old", candidateKey: "a", status: "failed", nodeStates: { build: { status: "failed" } } } },
  }));
  const s = createStore({ filePath: p });
  assert.equal(s.getCandidate("a").stage, "triaged", "gating → triaged");
  assert.equal(s.getCandidate("b").stage, "building", "verifying → building");
  assert.equal(s.getCandidate("c").stage, "held", "held 原样");
  assert.equal(s.getCandidate("a").gates, undefined, "gates 块删除");
  assert.equal(s.getCandidate("a").currentRunId, null, "currentRunId 清空");
  assert.deepEqual(JSON.parse(readFileSync(p, "utf8")).runs, {}, "旧 runs 清空");
  assert.equal(s.getSettings().agentTruthAcked, false, "agentTruthAcked 落键");
  const persisted = JSON.parse(readFileSync(p, "utf8"));
  assert.equal(persisted.version, 5);
  assert.ok(JSON.parse(readFileSync(p, "utf8")).history.some((h) => h.event === "runs.retired"), "退役留痕在顶层 history");
  const s2 = createStore({ filePath: p });
  assert.equal(JSON.parse(readFileSync(p, "utf8")).history.filter((h) => h.event === "runs.retired").length, 1, "重开不再追加退役留痕");
  // 直线形状存取
  s2.upsertCandidates([raw(1)]);
  s2.setStage(candidateKey("iasiv5/dsh-skins", "issue", 1), "triaged", "");
  const run = s2.startAttempt({ key: candidateKey("iasiv5/dsh-skins", "issue", 1), repo: "iasiv5/dsh-skins", branch: "dsh-l/issue-1" });
  assert.equal(run.status, "building");
  assert.equal(run.pr, null);
  assert.equal(run.rounds, 0);
  assert.equal(s2.getCandidate(run.key).currentRunId, run.id);
  s2.patchRun(run.id, { pr: { number: 9, url: "https://github.com/o/r/pull/9", state: "open" }, ci: { state: "pending" } });
  s2.appendRunHistory(run.id, "pr.opened", "draft");
  s2.patchRun(run.id, { status: "review", ci: { state: "success" } });
  const got = s2.getRun(run.id);
  assert.equal(got.status, "review");
  assert.equal(got.pr.number, 9);
  assert.ok(got.history.some((h) => h.event === "pr.opened"));
  assert.equal(s2.getCandidate(run.key).stage, "triaged", "store 不代写 stage——stage 由 runner 显式 setStage");
});

test("run 记录 sha 字段：startAttempt 初始 null、patchRun 可写、重开读回（孤儿恢复地基，评审 R2）", () => {
  const dir = mkdtempSync(join(tmpdir(), "dsh-l-store-sha-"));
  try {
    const filePath = join(dir, "store.json");
    const s1 = createStore({ filePath, now: () => new Date("2026-12-02T00:00:00Z") });
    s1.upsertCandidates([{ repo: "o/r", type: "issue", number: 1, title: "t", author: "a", labels: [], createdAt: "2026-11-01T00:00:00Z", updatedAt: "T", url: "U", meta: {}, pull: null, bodyExcerpt: "" }]);
    const run = s1.startAttempt({ key: "o/r#issue#1", repo: "o/r", branch: "dsh-l/issue-1" });   // startAttempt 直接回 run 对象（非 {run}）
    assert.equal(run.sha, null, "初始 null");
    s1.patchRun(run.id, { sha: "sha-abc" });
    assert.equal(s1.getRun(run.id).sha, "sha-abc");
    const s2 = createStore({ filePath, now: () => new Date("2026-12-02T00:00:00Z") });
    assert.equal(s2.getRun(run.id).sha, "sha-abc", "重开读回");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("坏档留档：解析失败改名 .corrupt-<ts> 再重建，不静默归零", () => {
  const dir = mkdtempSync(join(tmpdir(), "dsh-l-"));
  const filePath = join(dir, "store.json");
  writeFileSync(filePath, "{ this is not json");
  const s = createStore({ filePath, now: () => new Date("2026-12-02T00:00:00Z") });
  assert.equal(s.getWatch().repos.length, 12, "重建成功（默认 12 仓在位）");
  const leftovers = readdirSync(dir).filter((f) => f.startsWith("store.json.corrupt-"));
  assert.equal(leftovers.length, 1, "恰一份坏档留档");
  assert.ok(readFileSync(join(dir, leftovers[0]), "utf8").includes("not json"), "留档内容是原坏档");
});

test("坏档留档：文件不存在（首跑）不产生 .corrupt 文件", () => {
  const dir = mkdtempSync(join(tmpdir(), "dsh-l-"));
  const filePath = join(dir, "store.json");
  createStore({ filePath, now: () => new Date("2026-12-02T00:00:00Z") });
  assert.deepEqual(readdirSync(dir).filter((f) => f.includes("corrupt")), []);
});

test("新候选不带 gates/taskPackage/release 墓碑键（B5，2026-12-03）", () => {
  const s = open();
  s.upsertCandidates([raw(9)]);
  const c = s.getCandidate(candidateKey("iasiv5/dsh-skins", "issue", 9));
  assert.ok(!("gates" in c));
  assert.ok(!("taskPackage" in c));
  assert.ok(!("release" in c));
  assert.ok("currentRunId" in c && "delivery" in c, "活键保留");
});
