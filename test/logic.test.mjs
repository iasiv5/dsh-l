import test from "node:test";
import assert from "node:assert/strict";
import { groupCandidates, filterCandidates, pickTriageBatch, settingsPatch } from "../src/client/logic.mjs";
import { runBlock, badgeLabel } from "../src/client/logic.mjs";
import { STAGES } from "../src/store.mjs";

const t = (k) => k;
let seq = 0;
const c = (stage, over = {}) => ({ key: "k" + seq++, stage, type: "issue", repo: "o/r", triage: null, ...over });

test("六组归位：building+verifying 并入 building；held/closed/未知并入 closed", () => {
  const g = groupCandidates([c("inbox"), c("triaged"), c("review"), c("building"), c("verifying"), c("shipped"), c("held"), c("closed"), c("weird")], t);
  const n = (id) => g.find((x) => x.id === id).items.length;
  assert.deepEqual(["inbox", "triaged", "review", "building", "shipped", "closed"].map(n), [1, 1, 1, 2, 1, 3]);
  assert.deepEqual(g.filter((x) => x.dim).map((x) => x.id), ["building", "shipped", "closed"]);
});

test("GROUPS 与 store.STAGES 一致：枚举单一真源同步守卫", async () => {
  const { GROUPS } = await import("../src/client/logic.mjs");
  const groupIds = GROUPS.map((g) => g[0]);
  assert.deepEqual(groupIds, STAGES.filter((s) => s !== "held"), "GROUPS 须与 STAGES 同步（held 折叠入 closed，不单列）");
});

test("过滤组合：类型 × 仓 × 紧急度", () => {
  const list = [c("triaged", { type: "pull", repo: "o/a", triage: { urgency: "P0" } }), c("triaged", { repo: "o/b", triage: { urgency: "P1" } }), c("inbox", { repo: "o/b" })];
  assert.equal(filterCandidates(list, { type: "pull" }).length, 1);
  assert.equal(filterCandidates(list, { repo: "o/b" }).length, 2);
  assert.equal(filterCandidates(list, { urgency: "P0" }).length, 1);
  assert.equal(filterCandidates(list).length, 3);
});

test("pickTriageBatch：只取 inbox，尊重仓库过滤，上限 10", () => {
  const list = Array.from({ length: 15 }, (_, i) => ({ key: "k" + i, stage: i < 12 ? "inbox" : "triaged", repo: i % 2 ? "o/a" : "o/b", type: "issue", triage: null }));
  assert.equal(pickTriageBatch(list, { repo: "all" }).length, 10);
  assert.ok(pickTriageBatch(list, { repo: "o/a" }).every((k) => Number(k.slice(1)) % 2 === 1));
});

test("settingsPatch：下拉未变不提交 triageModel；改为跟随 → null；改选 → 对象", () => {
  const initial = { intervalMinutes: 5, triageModel: { provider: "p1", model: "gone" } };
  assert.deepEqual(settingsPatch(initial, { intervalMinutes: 10, modelValue: "p1\ngone" }), { intervalMinutes: 10 });
  assert.deepEqual(settingsPatch(initial, { intervalMinutes: 10, modelValue: "" }), { intervalMinutes: 10, triageModel: null });
  assert.deepEqual(settingsPatch(initial, { intervalMinutes: 10, modelValue: "p2\nm2" }), { intervalMinutes: 10, triageModel: { provider: "p2", model: "m2" } });
  assert.deepEqual(settingsPatch({ intervalMinutes: 0, triageModel: null }, { intervalMinutes: 0, modelValue: "" }), { intervalMinutes: 0 });
  // M8 T1/评审问题2（清账 §16-3 同源）：engineConcurrency 透传——白名单现状丢键 PUT 永不携带
  assert.deepEqual(settingsPatch({ intervalMinutes: 5, engineConcurrency: 2, triageModel: null }, { intervalMinutes: 5, modelValue: "", engineConcurrency: 3 }), { intervalMinutes: 5, engineConcurrency: 3 });   // initial triageModel=null：modelValue "" 属未变（提前 return，无 triageModel 键）
  assert.deepEqual(settingsPatch({ intervalMinutes: 5, engineConcurrency: 2, triageModel: null }, { intervalMinutes: 5, modelValue: "", engineConcurrency: 2 }), { intervalMinutes: 5 });   // 全未变 → 空补丁（提前 return 路径无 triageModel 键）
});

test("runBlock：按 currentRunId 取 runs 摘要，未命中/无 run 返回 null", () => {
  const runs = [{ id: "r1", status: "running", waitingGate: null, currentNodeIds: ["build"], error: null }];
  assert.equal(runBlock({ currentRunId: "r1" }, runs).id, "r1");
  assert.equal(runBlock({ currentRunId: "nope" }, runs), null);
  assert.equal(runBlock({ currentRunId: null }, runs), null);
  assert.equal(runBlock({}, runs), null);
});
test("badgeLabel：计数前缀格式（i18n 模板注入，logic 层零 i18n 依赖）", () => {
  assert.equal(badgeLabel({ count: 2, label: "DSH Loop Forge", template: "待确认 ({n})" }), "待确认 (2) · DSH Loop Forge");
  assert.equal(badgeLabel({ count: 0, label: "DSH Loop Forge", template: "待确认 ({n})" }), "DSH Loop Forge");
});

// ---- 开工可见性（design-v2 §20 第 19、28 条）：可开工阶段 = triaged；gating 已退役 ----
// 新导出用动态导入引入（实施计划 Task 6 硬规则）：红态下符号为 undefined，红落在调用行。
test("startable：triaged 为真，其余为假", async () => {
  const { startable } = await import("../src/client/logic.mjs");
  assert.equal(startable({ stage: "triaged" }), true);
  for (const st of ["inbox", "review", "building", "verifying", "shipped", "held", "closed"]) assert.equal(startable({ stage: st }), false, st);
  assert.equal(startable(null), false);
});

test("formatAge：ageDays → 显示段（P0-6）", async () => {
  const { formatAge } = await import("../src/client/logic.mjs");
  assert.equal(formatAge(0.5), "<1d");
  assert.equal(formatAge(3), "3d");
  assert.equal(formatAge(3.6), "4d");
  assert.equal(formatAge(null), "");
  assert.equal(formatAge(undefined), "");
});

test("prettyKey：owner/repo#type#number → owner/repo#number；畸形键原样（P0-3）", async () => {
  const { prettyKey } = await import("../src/client/logic.mjs");
  assert.equal(prettyKey("iasiv5/dsh-m#pull#12"), "iasiv5/dsh-m#12");
  assert.equal(prettyKey("iasiv5/dsh-m#issue#3"), "iasiv5/dsh-m#3");
  assert.equal(prettyKey("weird"), "weird");
  assert.equal(prettyKey(null), null);
});

// ---- P1 小债 D：时长档位与闸门等待排序 ----
test("formatDuration 档位（P1 小债 D）", async () => {
  const { formatDuration } = await import("../src/client/logic.mjs");
  assert.equal(formatDuration(undefined), "");
  assert.equal(formatDuration("x"), "");
  assert.equal(formatDuration(30_000), "1m");
  assert.equal(formatDuration(45 * 60_000), "45m");
  assert.equal(formatDuration(3 * 3_600_000), "3h");
  assert.equal(formatDuration(27 * 86_400_000), "27d");
});


// ---- P1-3/P1-6：stage 过滤维度与 facet 计数 ----
test("filterCandidates stage 维度：bucketOf 归桶，缺省全量（P1-3）", async () => {
  const { filterCandidates } = await import("../src/client/logic.mjs");
  const list = [c("inbox"), c("triaged"), c("building"), c("verifying"), c("held"), c("shipped")];
  assert.equal(filterCandidates(list, { stage: "building" }).length, 2, "building 归并 verifying");
  assert.equal(filterCandidates(list, { stage: "closed" }).length, 1, "held 归 closed");
  assert.equal(filterCandidates(list, { stage: "inbox" }).length, 1);
  assert.equal(filterCandidates(list, {}).length, list.length, "缺省全量");
  assert.equal(filterCandidates(list, { stage: "all" }).length, list.length);
});

test("facetCounts 计数口径：stage 按桶、其余原值、仅计出现键（P1-3）", async () => {
  const { facetCounts } = await import("../src/client/logic.mjs");
  const list = [c("inbox"), c("inbox"), c("building"), c("held"), { ...c("triaged"), type: "pull", triage: { urgency: "P1" } }];
  const fc = facetCounts(list);
  assert.deepEqual(fc.type, { issue: 4, pull: 1 });
  assert.deepEqual(fc.urgency, { P1: 1 });
  assert.deepEqual(fc.stage, { inbox: 2, triaged: 1, building: 1, closed: 1 });
  assert.deepEqual(fc.repo, { "o/r": 5 });
});

// ---- P1-3 后半：pinned filters 本地持久化 ----
test("loadPins/savePins/makePinId：注入 storage、坏 JSON 与缺失回退（P1-3）", async () => {
  const { loadPins, savePins, makePinId } = await import("../src/client/logic.mjs");
  const mkStorage = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
  const st = mkStorage();
  assert.deepEqual(loadPins(st), [], "空存储 → []");
  const pin = { id: makePinId(), label: "P0", filters: { type: "all", repo: "all", urgency: "P0", stage: "all" } };
  assert.ok(/^pin-\d+-/.test(pin.id), "id 形态");
  savePins(st, [pin]);
  assert.deepEqual(loadPins(st), [pin], "round-trip");
  st.setItem("dsh-l.pinnedFilters.v1", "{broken");
  assert.deepEqual(loadPins(st), [], "坏 JSON → []");
  st.setItem("dsh-l.pinnedFilters.v1", JSON.stringify({ not: "array" }));
  assert.deepEqual(loadPins(st), [], "非数组 → []");
});

// ---- P1-4：相对时间档位 ----
test("formatRelative 档位（P1-4）", async () => {
  const { formatRelative } = await import("../src/client/logic.mjs");
  const now = 1_000_000_000;
  assert.equal(formatRelative(undefined, now), "");
  assert.equal(formatRelative(now - 30_000, now), "1m");
  assert.equal(formatRelative(now - 45 * 60_000, now), "45m");
  assert.equal(formatRelative(now - 3 * 3_600_000, now), "3h");
  assert.equal(formatRelative(now - 27 * 86_400_000, now), "27d");
  assert.equal(formatRelative(now + 5_000, now), "1m", "未来时间钳为 0");
});

// ---- P2 Task 6：卡住检测判定 ----
test("stalledOf 档位 + STALL_MS 常量（P2 Task 6）", async () => {
  const { stalledOf, STALL_MS } = await import("../src/client/logic.mjs");
  assert.equal(STALL_MS, 15 * 60_000);
  const now = 1_000_000_000;
  assert.equal(stalledOf(now - 14 * 60_000, now), false, "阈值内 false");
  assert.equal(stalledOf(now - 16 * 60_000, now), true, "超阈值 true");
  assert.equal(stalledOf(undefined, now), false, "非法 false");
  assert.equal(stalledOf(now + 5_000, now), false, "未来时间 false");
});

test("runDirName：与 workspace.sanitizeKey 同构（o/r#issue#1 → o_r_issue_1）", async () => {
  const { runDirName } = await import("../src/client/logic.mjs");   // 新导出用动态导入（Task 6 硬规则）
  assert.equal(runDirName("o/r#issue#1"), "o_r_issue_1");
  assert.equal(runDirName("iasiv5/dsh-m#pull#80"), "iasiv5_dsh-m_pull_80");
  assert.equal(runDirName(null), "");
});
  test("errorText：收录的码 → 词典文案；未收录 → null（调用点回落旧格式）；无 error → null（收敛收口 C3）", async () => {
    const { errorText } = await import("../src/client/logic.mjs");
    const dict = { "errors.codes.managed-dir-explicit": "托管克隆请用「托管克隆」按钮进入", "errors.codes.gate-requires-gating": "先对待拍板候选放行 G1" };
    const t = (k) => dict[k] ?? k;
    assert.equal(errorText("managed-dir-explicit", t), "托管克隆请用「托管克隆」按钮进入");
    assert.equal(errorText(new Error("gate-requires-gating"), t), "先对待拍板候选放行 G1");
    assert.equal(errorText("some-new-code", t), null, "未收录 → null，调用点回落「操作失败 (码)」");
    assert.equal(errorText(undefined, t), null, "无错误 → null");
    assert.equal(errorText(new Error(""), t), null, "空消息 → null");
  });

test("triageRemaining：inbox 总数（「再读 10 条」在不在的依据）；无 inbox 为 0（design-v2 §21 补充 A-1）", async () => {
  const { triageRemaining } = await import("../src/client/logic.mjs");
  const mk = (stage) => ({ key: "o/r#issue#" + Math.random(), repo: "o/r", type: "issue", number: 1, title: "t", stage });
  assert.equal(triageRemaining([mk("inbox"), mk("inbox"), mk("triaged")]), 2);
  assert.equal(triageRemaining([mk("triaged")]), 0);
  assert.equal(triageRemaining([]), 0);
  assert.equal(triageRemaining(undefined), 0);
});

test("nextGroups（直线形状，§23）：等你看(review+failed)→等你定→在做的(building/ci-wait/session)；做完了/先不做的折叠；review+failed 都在 check 且 failed 在前", async () => {
  const { nextGroups, NEXT_GROUP_ORDER } = await import("../src/client/logic.mjs");
  const c = (stage, key, over = {}) => ({ key, stage, triage: null, currentRunId: null, history: [], meta: {}, ...over });
  const work = { sessionId: "dsh-l:work-1", cwd: "/w", approvalPolicy: null, createdAt: "2026-11-26T00:00:00Z", updatedAt: "2026-11-26T00:00:00Z" };
  const review = c("review", "a-review", { currentRunId: "run-p", delivery: { prNumber: 5, prUrl: "u", ci: "success" } });
  const failed = c("building", "b-failed", { currentRunId: "run-f" });
  const triaged = c("triaged", "c-triaged");
  const building = c("building", "d-building", { currentRunId: "run-r" });
  const ciwait = c("building", "e-ciwait", { currentRunId: "run-w" });
  const mine = c("building", "f-mine", { work });
  const inbox = c("inbox", "g-inbox");
  const done = c("shipped", "h-done");
  const held = c("held", "i-held");
  const closed = c("closed", "j-closed");
  const runs = [
    { id: "run-p", key: review.key, status: "review", pr: { number: 5, url: "u", state: "open" }, ci: { state: "success" } },
    { id: "run-f", key: failed.key, status: "failed", ci: { state: "failure", log: "boom" } },
    { id: "run-r", key: building.key, status: "building" },
    { id: "run-w", key: ciwait.key, status: "ci-wait" },
  ];
  const g = nextGroups({ candidates: [review, failed, triaged, building, ciwait, mine, inbox, done, held, closed], runs });
  // 议题二 Q6：queued run 归「在做的」组，kind 沿用 "run"（"queued" 会被 working 重建过滤器整行丢弃——执行评审 Q-EX-3）
  const qrun = { id: "run-q", candidateKey: "k-queued", status: "queued", rounds: 0, branch: "dsh-l/issue-9", pr: null, ci: null, error: null, waitingSince: null, history: [] };
  const qgById = Object.fromEntries(nextGroups({ candidates: [{ key: "k-queued", stage: "building", triage: null, currentRunId: "run-q", history: [], meta: {} }], runs: [qrun] }).map((x) => [x.id, x.items]));
  assert.equal(qgById.working.length, 1, "queued 行在「在做的」组");
  assert.equal(qgById.working[0].kind, "run", "queued 归组 kind=run（重建过滤器可见）");
  assert.equal(qgById.working[0].run.status, "queued", "run 形态 queued（行内呈现「排队中」由 progressText 分支）");
  const byId = Object.fromEntries(g.map((x) => [x.id, x.items]));
  assert.deepEqual(g.map((x) => x.id), NEXT_GROUP_ORDER, "五组次序固定");
  assert.deepEqual(byId.check.map((it) => it.kind), ["failed", "review"], "等你看：失败在前、review 次之");
  assert.deepEqual(byId.decide.map((it) => it.candidate.key), ["c-triaged", "g-inbox"], "等你定：triaged + inbox");
  assert.deepEqual(byId.working.map((it) => it.kind), ["run", "run", "session"], "在做的：building + ci-wait + session");
  assert.deepEqual(byId.done.map((it) => it.candidate.key), ["h-done"], "做完了");
  assert.deepEqual(byId.shelved.map((it) => it.candidate.key), ["i-held", "j-closed"], "先不做的：held + closed");
});

test("nextCount（直线形状，§23）：角标与页头计数只算 等你看 + 等你定", async () => {
  const { nextCount } = await import("../src/client/logic.mjs");
  const c = (stage, key, over = {}) => ({ key, stage, triage: null, currentRunId: null, history: [], meta: {}, ...over });
  const candidates = [
    c("review", "a", { currentRunId: "run-p" }),
    c("building", "b", { currentRunId: "run-f" }),
    c("triaged", "c"),
    c("inbox", "d"),
    c("building", "e", { work: { sessionId: "s", cwd: "/w" } }),
    c("shipped", "f"),
    c("held", "g"),
    c("closed", "h"),
  ];
  const runs = [
    { id: "run-p", key: "a", status: "review" },
    { id: "run-f", key: "b", status: "failed" },
  ];
  const n = nextCount({ candidates, runs });
  assert.deepEqual(n, { check: 2, decide: 2, count: 4 }, "等你看 2 + 等你定 2；count 字段沿用（=check+decide）");
});


test("candidateState（直线形状，§23）：building/ci-wait → unread|running；review → gating；shipped → done；其余 idle", async () => {
  const { candidateState } = await import("../src/client/logic.mjs");
  const cs = (o) => candidateState({ candidate: o, run: o.run ?? null, seen: o.seen ?? false });
  assert.equal(cs({ stage: "building", run: { status: "failed" } }), "failed", "失败最优先");
  assert.equal(cs({ stage: "building", run: { status: "building" } }), "unread", "在做的没看过 → unread");
  assert.equal(cs({ stage: "building", run: { status: "ci-wait" }, seen: true }), "running", "ci-wait 看过 → running");
  assert.equal(cs({ stage: "review", run: { status: "review" } }), "gating", "review = 等你看（gating 六态点语义沿用）");
  assert.equal(cs({ stage: "triaged" }), "idle");
  assert.equal(cs({ stage: "shipped" }), "done", "shipped = done（PR 已证明）");
  assert.equal(cs({ stage: "held" }), "idle");
  assert.equal(cs({ stage: "closed" }), "idle");
});

test("已合并候选出「做完了」：run 终态 review 不再钉回等你看（首例交付实录回归，2026-12-03）", async () => {
  const { nextGroups, candidateState } = await import("../src/client/logic.mjs");
  const cand = { key: "o/r#issue#1", stage: "shipped", delivery: { prNumber: 92, prUrl: "u", merged: true, mergedAt: "T" }, currentRunId: "run-1", triage: null, history: [], meta: {} };
  const runs = [{ id: "run-1", key: cand.key, status: "review" }];   // run 终态停在 review（12-02 的 #92 实况）
  const groups = nextGroups({ candidates: [cand], runs });
  assert.equal(groups.find((g) => g.id === "check").items.length, 0, "不得钉在等你看");
  assert.equal(groups.find((g) => g.id === "done").items.length, 1, "应在做完了");
  assert.equal(candidateState({ candidate: cand, run: runs[0] }), "done");
  // stage 未翻但 delivery.merged 已回填的边缘（对账时序）：同样出等你看
  const mid = { key: "o/r#issue#2", stage: "review", delivery: { prNumber: 9, prUrl: "u", merged: true, mergedAt: "T" }, currentRunId: "run-2", triage: null, history: [], meta: {} };
  const groups2 = nextGroups({ candidates: [mid], runs: [{ id: "run-2", key: mid.key, status: "review" }] });
  assert.equal(groups2.find((g) => g.id === "check").items.length, 0);
  assert.equal(groups2.find((g) => g.id === "done").items.length, 1);
});
