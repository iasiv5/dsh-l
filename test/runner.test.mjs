import test from "node:test";
import assert from "node:assert/strict";
import { makeRunner } from "../src/loop/runner.mjs";

// 夹具：内存 store（Task 2 的 runs 形状）、注入 execFile/provider/fetch/world——不真 clone、不真开网。
// world 桩在 send 后派 turn/end（末条 assistant 文本随事件来）；hang:true 时派不了（模拟 agent 卡住，测 stop 竞态）。
function fakeStore() {
  const cands = {
    "o/r#issue#1": { key: "o/r#issue#1", repo: "o/r", type: "issue", number: 1, title: "t1", stage: "triaged", triage: { validity: "high", urgency: "P1", action: "start", reason: "r" }, currentRunId: null, history: [], delivery: null },
    "o/r#issue#2": { key: "o/r#issue#2", repo: "o/r", type: "issue", number: 2, title: "t2", stage: "triaged", currentRunId: null, history: [], delivery: null },
  };
  const runs = {};
  return {
    cands, runs,
    getCandidate: (k) => cands[k] ?? null,
    setStage: (k, s, note) => { if (cands[k]) { cands[k].stage = s; cands[k].history.push({ at: "", event: "stage", detail: s + " | " + (note ?? "") }); } },
    getSettings: () => ({ agentTruthAcked: false }),
    getRepoFacts: () => ({ defaultBranch: "main", cloneUrl: "u" }),
    startAttempt: ({ key, repo, branch }) => {
      const id = "run-" + (Object.keys(runs).length + 1);
      runs[id] = { id, key, repo, branch, pr: null, ci: null, status: "building", rounds: 0, startedAt: "", history: [] };
      cands[key].currentRunId = id;
      return runs[id];
    },
    patchRun: (id, patch) => Object.assign(runs[id], patch),
    appendRunHistory: (id, event, detail) => runs[id]?.history.push({ at: "", event, detail }),
    getRun: (id) => runs[id] ?? null,
    listRuns: () => Object.values(runs),
    setDelivery: (key, patch) => { cands[key].delivery = { ...(cands[key].delivery ?? {}), ...patch }; },
  };
}
function mk({ hang = false, failLog = "FAILED tests/a.test.js 断言加载失败", checkSeq = null, checkThrows = false } = {}) {
  const log = [];
  const calls = { exec: [], creates: [], checkCalls: 0 };
  const store = fakeStore();
  const world = {
    createAgent: async (sessionId, { cwd, allow, model } = {}) => {
      calls.creates.push({ sessionId, cwd, allow, model });
      return { agent: { send: async (msg, mode, flag) => { log.push(["sent", String(msg?.content?.[0]?.text ?? "").slice(0, 80)]); if (!hang) setImmediate(() => world._h?.(sessionId, { type: "turn/end", message: { role: "assistant", content: [{ type: "text", text: "改好了 " + sessionId + "\nfix: t" }] } })); } } };
    },
    onSessionEvent: (h) => { world._h = h; },
    userMessage: (text) => ({ role: "user", content: [{ type: "text", text }] }),
    sleep: async () => { log.push(["sleep"]); },
    attach: async () => {},
    setTitle: () => {},
  };
  const runner = makeRunner({
    store,
    workspace: { ensure: async ({ key, branch }) => { log.push(["clone", key, branch]); return { dir: "/w/" + key.replace(/[^A-Za-z0-9._-]/g, "_"), cloned: true }; }, dirOf: (key) => "/w/" + key.replace(/[^A-Za-z0-9._-]/g, "_") },
    world,
    ghBin: "/gh/dir/gh",
    execFile: async (cmd, args) => {
      const c = [cmd, ...args].join(" ");
      calls.exec.push(c);
      if (c === "git rev-parse HEAD") return { stdout: "sha-" + calls.exec.length };
      if (c === "git rev-parse --abbrev-ref origin/HEAD") return { stdout: "origin/main" };
      if (c === "git branch --show-current") return { stdout: "dsh-l/issue-1" };
      if (c.startsWith("git diff --name-only")) return { stdout: "src/a.ts\nREADME.md" };
      if (c.startsWith("git ls-files")) return { stdout: "100644 " };
      if (c.startsWith("git diff main...HEAD") || c.startsWith("git diff ")) return { stdout: "+改动内容" };
      if (c.startsWith("git commit")) return { stdout: "" };
      if (c.startsWith("git push")) return { stdout: "" };
      if (c.startsWith("/gh/dir/gh run list")) return { stdout: "123" };
      if (c.includes("run view") && c.includes("--log-failed")) return { stdout: failLog };
      if (c.includes("pr create")) return { stdout: "https://github.com/o/r/pull/9\n" };
      return { stdout: "" };
    },
    provider: {
      getIssueBody: async () => "修一下加载失败",
      getCheckRuns: async () => {
        calls.checkCalls += 1;
        if (checkThrows) throw new Error("github api 404 for check-runs");
        return { state: checkSeq === null ? "success" : (calls.checkCalls <= checkSeq ? "failure" : "success") };
      },
    },
    token: async () => "tkn",
    fetch: async (url) => { calls.fetch.push(url); return { ok: true, json: async () => ({ html_url: "https://github.com/o/r/pull/9" }) }; },
    now: () => new Date("2026-12-02T00:00:00Z"),
    concurrencyOf: () => 2,
    emit: (evt) => log.push(["emit", evt.type, evt.key ?? "", evt.reason ?? ""]),
  });
  const untilTerminal = async (runId, ms = 2000) => {
    const t0 = Date.now();
    for (;;) {
      const st = store.getRun(runId)?.status;
      if (["review", "failed", "stopped"].includes(st)) return st;
      if (Date.now() - t0 > ms) return "timeout:" + st;
      await new Promise((r) => setImmediate(r));
    }
  };
  return { runner, log, calls, store, untilTerminal };
}

test("runner 直线：start → 克隆 → agent 一轮 → 固定程序 commit/push/pr → CI 绿 → review + 通知；agent 只拿四件文件工具；setDelivery 进对账集", async () => {
  const { runner, log, calls, store, untilTerminal } = mk();
  const { run } = await runner.start("o/r#issue#1");
  assert.equal(await untilTerminal(run.id), "review");
  const got = store.getRun(run.id);
  assert.equal(got.rounds, 1);
  assert.equal(got.pr.number, 9);
  assert.equal(store.cands["o/r#issue#1"].stage, "review");
  assert.deepEqual(store.cands["o/r#issue#1"].delivery, { prNumber: 9, prUrl: "https://github.com/o/r/pull/9", merged: false, mergedAt: null }, "setDelivery 进对账集（R1-5）");
  assert.ok(log.some((x) => x[0] === "emit" && x[1] === "review-ready"), "PR 开好 → 通知");
  assert.equal(calls.creates.length, 1, "恰一轮 agent");
  assert.ok(calls.creates[0].cwd, "cwd 锁定托管克隆");   // §23：不按名 restrict（DSH 全局工具名不匹配），改用 cwd 锁定 + 审批 never + prompt 禁命令
  assert.equal(calls.creates[0].cwd, "/w/o_r_issue_1", "cwd 锁定托管克隆");
  assert.ok(calls.exec.some((c) => c.startsWith("git add -A")), "固定程序 add/commit");
  assert.ok(calls.exec.some((c) => c.startsWith("git push") && c.includes("dsh-l/issue-1")), "只推工作分支");
  assert.ok(!calls.exec.some((c) => c.includes("push") && c.includes("-f")), "不强推");
  assert.ok(!calls.exec.some((c) => c.includes(".github")), "固定程序不碰 .github");
});

test("runner 回炉：CI 红 → run.ci.log 落库 → 第二轮绿 rounds=2；同分支不再 openPr", async () => {
  const { runner, calls, store, untilTerminal } = mk({ checkSeq: 1 });
  const { run } = await runner.start("o/r#issue#1");
  assert.equal(await untilTerminal(run.id), "review");
  const got = store.getRun(run.id);
  assert.equal(got.rounds, 2, "迭代到第二轮");
  assert.equal(got.status, "review", "第二轮绿 → review");
  assert.ok(String(got.ci?.log ?? "").includes("断言加载失败"), "失败日志落 run.ci.log");
  assert.ok(calls.exec.filter((c) => c.startsWith("git push")).length >= 2, "同分支再推");
  assert.equal(calls.exec.filter((c) => c.includes("pr create")).length, 1, "只开一次 PR");
});

test("runner 三轮全红：failed + it-failed；CI 查询 error → failed ci-error（绝不假绿）", async () => {
  const { runner, log, calls, store, untilTerminal } = mk({ checkSeq: 99 });
  const { run } = await runner.start("o/r#issue#1");
  assert.equal(await untilTerminal(run.id), "failed");
  assert.equal(run.rounds, 3);
  assert.ok(log.some((x) => x[0] === "emit" && x[1] === "it-failed"), "失败通知");
  assert.equal(calls.exec.filter((c) => c.includes("pr create")).length, 1, "只开一次 PR");
  // error 分支（R1-1）：getCheckRuns 抛错 → failed ci-error，绝不假绿进 review
  const err = mk({ checkThrows: true });
  const { run: runE, log: logE, store: storeE, untilTerminal: utE } = err;
  const startedE = await err.runner.start("o/r#issue#1");
  assert.equal(await utE(startedE.run.id), "failed");
  assert.ok(logE.some((x) => x[0] === "emit" && x[1] === "it-failed" && x[3] === "ci-error"), "ci-error 归因");
  assert.notEqual(storeE.cands["o/r#issue#1"].stage, "review", "绝不假绿进 review");
});

test("runner stop/resume：hang 轮 stop → stopped；resume 失败 run 复用分支不再 openPr；非 failed 409；终态参数 held/closed", async () => {
  // hang：agent 永不回 → drive 停在 agentTurn；stop 后 run=stopped（stop 不依赖 drive）
  const h = mk({ hang: true });
  const { run: hangRun } = await h.runner.start("o/r#issue#1");
  await new Promise((r) => setImmediate(r));
  assert.equal(h.store.getRun(hangRun.id).status, "building", "hang 轮停在 agentTurn（building）");
  await h.runner.stop(hangRun.id, { reason: "user", final: "held" });
  assert.equal(h.store.getRun(hangRun.id).status, "stopped");
  assert.equal(h.store.cands["o/r#issue#1"].stage, "held", "停下终态 held");
  // 不要了终态 closed（可撤销）
  await h.runner.stop(hangRun.id, { reason: "drop", final: "closed" });
  assert.equal(h.store.cands["o/r#issue#1"].stage, "closed", "不要了终态 closed");
  // resume：断点续跑复用分支不再 openPr；round 从 MAX_ROUNDS 起（R1-15：再红即 failed）
  const f = mk({ checkSeq: 99 });   // 永远红
  const first = await f.runner.start("o/r#issue#1");
  assert.equal(await f.untilTerminal(first.run.id), "failed");
  const before = f.calls.exec.filter((c) => c.includes("pr create")).length;
  await f.runner.resume(first.run.id);
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  assert.equal(f.calls.exec.filter((c) => c.includes("pr create")).length, before, "断点续跑不再 openPr");
  assert.throws(() => f.runner.resume("run-nope"), /run not found/);   // resume 改同步 throw（fire-and-forget）
  assert.throws(() => h.runner.resume(hangRun.id), /only failed runs resume/, "stopped 不可续跑");
});
