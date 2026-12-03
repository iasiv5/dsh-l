import test from "node:test";
import assert from "node:assert/strict";
import { makeRunner } from "../src/loop/runner.mjs";
import { assistantMessage, turnEnd } from "./fixtures/host-events.mjs";
import { makeHostSessions } from "../src/host-session.mjs";
import { makeFakeHost } from "./helpers/fake-host.mjs";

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
function mk({ hang = false, failLog = "FAILED tests/a.test.js 断言加载失败", checkSeq = null, checkThrows = false, pushFailFirst = false, neverPush = false, pushKilled = false, credFail = false, credFailFirst = false, credAlways = false, cmdTimeoutMs, turnTimeoutMs, endKind = "completed" } = {}) {
  const log = [];
  const calls = { exec: [], creates: [], checkCalls: 0, credRetried: false, cancels: [] };
  const store = fakeStore();
  // 假宿主 + 真 adapter（Task 3）：单测经 makeHostSessions 走真宿主会话 module，不再手搓 world 桩。
  const host = makeFakeHost({ onSend: (sid, text) => {
    log.push(["sent", text]);   // 全文记录：回炉 prompt 的 CI 日志段在 80 字符之外
    if (hang) return null;   // hang：不派事件（模拟 agent 卡住，测 stop/超时竞态）
    const t = endKind === "completed" ? "改好了 " + sid + "\nfix: t" : "改到了一半 " + sid;   // 非 completed：半截文本，证明它不会被当成果
    return [assistantMessage(t), turnEnd(endKind, { code: "QUOTA" })];
  } });
  const baseCreate = host.agents.create;
  host.agents.create = async (opts) => { calls.creates.push({ sessionId: opts.sessionId, cwd: opts.meta.cwd }); return baseCreate(opts); };
  calls.cancels = host.cancels;
  const sessions = makeHostSessions(host);
  const runner = makeRunner({
    store,
    workspace: { ensure: async ({ key, branch }) => { log.push(["clone", key, branch]); return { dir: "/w/" + key.replace(/[^A-Za-z0-9._-]/g, "_"), cloned: true }; }, dirOf: (key) => "/w/" + key.replace(/[^A-Za-z0-9._-]/g, "_") },
    sessions,
    sleep: async () => { log.push(["sleep"]); },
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
      if (neverPush && c.startsWith("git push")) return new Promise(() => {});   // 永挂：sh() 超时竞速的靶
      if (pushKilled && c.startsWith("git push")) throw Object.assign(new Error("Command failed: " + c), { killed: true, signal: "SIGKILL", code: null });   // promisify(execFile) 超时杀进程的真实形态（评审 N1）
      // cred* 三桩用真非零退出形态：code 是数字 1（评审 N5——不带 code 的桩会让归码测试假绿）
      if (credFail && c.startsWith("git push")) throw Object.assign(new Error("Command failed: " + c), { code: 1, stderr: 'cannot get required service "credentials" in inactive context' });
      if (credFailFirst && c.startsWith("git push") && !calls.credRetried) { calls.credRetried = true; throw Object.assign(new Error("Command failed: " + c), { code: 1, stderr: 'cannot get required service "credentials" in inactive context' }); }
      if (credAlways && c.startsWith("git push")) throw Object.assign(new Error("Command failed: " + c), { code: 1, stderr: 'cannot get required service "credentials" in inactive context' });
      if (c.startsWith("git push")) {
        if (pushFailFirst && !calls.exec.some((x) => x.includes("--delete"))) {
          // 首推 -u 被远端拒（真 git 双形态 "(non-fast-forward)"；评审 R3-4）
          throw Object.assign(new Error("Command failed: " + c), { stderr: "To github.com:o/r.git\n ! [rejected]         dsh-l/issue-1 -> dsh-l/issue-1 (non-fast-forward)" });
        }
        return { stdout: "" };
      }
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
    cmdTimeoutMs, turnTimeoutMs,
    emit: (evt) => log.push(["emit", evt.type, evt.key ?? "", evt.reason ?? "", evt]),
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
  return { runner, log, calls, store, untilTerminal, host };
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
  const rrEvt = log.find((x) => x[0] === "emit" && x[1] === "review-ready")?.[4] ?? {};
  assert.equal(rrEvt.verify, "ok", "review-ready 通知带 verify 档（通知档改版）");
  assert.ok(rrEvt.repo && rrEvt.number != null && rrEvt.branch && rrEvt.runId && rrEvt.ts, "review-ready 通知带任务标识（repo/number/branch/runId/ts）");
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
  // hang：agent 永不回 → drive 停在 agentTurn；stop 后 run=stopped（stop 不依赖 drive）。
  // turnTimeoutMs:60（计划外建议②）：hang 轮现在会真超时——顺带钉住 Q3 回归：超时到达后 stopped 终态不被 catch 翻写。
  const h = mk({ hang: true, turnTimeoutMs: 60 });
  const { run: hangRun } = await h.runner.start("o/r#issue#1");
  await new Promise((r) => setImmediate(r));
  assert.equal(h.store.getRun(hangRun.id).status, "building", "hang 轮停在 agentTurn（building）");
  await h.runner.stop(hangRun.id, { reason: "user", final: "held" });
  assert.equal(h.store.getRun(hangRun.id).status, "stopped");
  assert.equal(h.store.cands["o/r#issue#1"].stage, "held", "停下终态 held");
  // 不要了终态 closed（可撤销）
  await h.runner.stop(hangRun.id, { reason: "drop", final: "closed" });
  assert.equal(h.store.cands["o/r#issue#1"].stage, "closed", "不要了终态 closed");
  // Q3 回归：turn 超时（60ms）到达后，stopped 终态不被 catch 翻成 failed、不 emit it-failed（stopped 复查点）
  await new Promise((r) => setTimeout(r, 150));
  assert.equal(h.store.getRun(hangRun.id).status, "stopped", "stop 后 turn 超时到达：终态不被翻写");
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

// ---- 孤儿恢复（§23 补；评审 R1-R3）：recover() 三态 + 分支自愈 ----

test("runner recover：ci-wait 有 sha → 保持 ci-wait 重入 CI 轮询，绿 → review（不占槽、不重克隆、不重 agent）", async () => {
  const f = mk();
  const run = { id: "run-orphan", key: "o/r#issue#1", repo: "o/r", branch: "dsh-l/issue-1", pr: { number: 7, url: "u", state: "open" }, ci: { state: "pending", log: null }, sha: "sha-orphan", status: "ci-wait", rounds: 1, startedAt: "", history: [] };
  f.store.runs[run.id] = run;
  f.store.cands["o/r#issue#1"].currentRunId = run.id;
  const createsBefore = f.calls.creates.length;
  const out = f.runner.recover();
  assert.deepEqual(out, { resumed: 1, interrupted: 0 });
  const st = await f.untilTerminal(run.id);
  assert.equal(st, "review");
  assert.equal(f.store.getRun(run.id).ci.state, "success");
  assert.equal(f.store.cands["o/r#issue#1"].stage, "review");
  assert.equal(f.calls.creates.length, createsBefore, "恢复不重开 agent 会话");
  assert.ok(!f.calls.exec.some((c) => c.startsWith("gh repo clone") || c.includes("pr create")), "恢复路径不克隆不重开 PR");
});

test("runner recover：ci-wait 有 sha + CI 红 → 无 handle 回炉（createTurn 带 round+ciLog）→ 绿 → review rounds=2", async () => {
  const f = mk({ checkSeq: 1 });
  const run = { id: "run-orphan2", key: "o/r#issue#1", repo: "o/r", branch: "dsh-l/issue-1", pr: { number: 7, url: "u", state: "open" }, ci: { state: "pending", log: "boom" }, sha: "sha-orphan", status: "ci-wait", rounds: 1, startedAt: "", history: [] };
  f.store.runs[run.id] = run;
  f.store.cands["o/r#issue#1"].currentRunId = run.id;
  const out = f.runner.recover();
  assert.deepEqual(out, { resumed: 1, interrupted: 0 });
  const st = await f.untilTerminal(run.id);
  assert.equal(st, "review");
  assert.equal(f.store.getRun(run.id).rounds, 2);
  const sentAll = f.log.filter((x) => x[0] === "sent").map((x) => x[1]);
  assert.ok(sentAll.some((x) => /上一轮 CI 没过/.test(x) && /FAILED/.test(x)), "回炉 prompt 带失败日志全文（无 handle 路径也不丢上下文；预置 boom 被 fetchFailLog 新值覆写，评审已预告无害）");
});

test("runner recover：ci-wait 无 sha 存量 → failed agent-interrupted（计入 interrupted、不 emit、stage note）", async () => {
  const f = mk();
  const run = { id: "run-legacy", key: "o/r#issue#1", repo: "o/r", branch: "dsh-l/issue-1", pr: { number: 7, url: "u", state: "open" }, ci: { state: "pending", log: null }, status: "ci-wait", rounds: 1, startedAt: "", history: [] };
  f.store.runs[run.id] = run;
  f.store.cands["o/r#issue#1"].currentRunId = run.id;
  const emitsBefore = f.log.filter((x) => x[0] === "emit").length;
  const out = f.runner.recover();
  assert.deepEqual(out, { resumed: 0, interrupted: 1 }, "无 sha 分支计入 interrupted（评审 R2-3#3①）");
  const r = f.store.getRun(run.id);
  assert.equal(r.status, "failed");
  assert.equal(r.error, "agent-interrupted");
  assert.ok(f.store.cands["o/r#issue#1"].history.some((h) => h.detail?.includes("宿主重启打断了它的执行")));
  assert.equal(f.log.filter((x) => x[0] === "emit").length, emitsBefore, "启动期不 emit（评审 R2-3#3②）");
});

test("runner recover：building → failed agent-interrupted（resume 可达终态，不再僵尸）", async () => {
  const f = mk();
  const run = { id: "run-zombie", key: "o/r#issue#1", repo: "o/r", branch: "dsh-l/issue-1", pr: null, ci: null, status: "building", rounds: 0, startedAt: "", history: [] };
  f.store.runs[run.id] = run;
  f.store.cands["o/r#issue#1"].currentRunId = run.id;
  const out = f.runner.recover();
  assert.deepEqual(out, { resumed: 0, interrupted: 1 });
  const r = f.store.getRun(run.id);
  assert.equal(r.status, "failed");
  assert.equal(r.error, "agent-interrupted");
  // resume 可达（僵尸的两条死路都通了一条）
  const again = f.runner.resume(run.id);
  assert.equal(again.run.status, "building");
});

test("runner 分支自愈：首推 non-fast-forward → 删远端 dsh-l/* 重推一次 → PR 照开 + branch.reclaimed 留痕", async () => {
  const f = mk({ pushFailFirst: true });
  const c = f.store.cands["o/r#issue#1"];
  f.store.setStage(c.key, "triaged", "");
  const { run } = await f.runner.start(c.key);
  const st = await f.untilTerminal(run.id);
  assert.equal(st, "review");
  assert.ok(f.calls.exec.some((x) => x.includes("push origin --delete dsh-l/issue-1")), "自愈：删远端遗留分支");
  const pushes = f.calls.exec.filter((x) => x.startsWith("git push -u origin dsh-l/issue-1"));
  assert.ok(pushes.length >= 2, "删后重推一次");
  assert.ok(f.store.getRun(run.id).history.some((h) => h.event === "branch.reclaimed"), "自愈留痕");
  assert.equal(f.store.cands[c.key].delivery.prNumber, 9, "PR 照开");
});

test("runner 分支自愈负例：非 dsh-l/ 前缀分支不自愈（照旧抛，评审 impl-R3）", async () => {
  const f = mk({ pushFailFirst: true });
  const run = { id: "run-nonprefix", key: "o/r#issue#1", repo: "o/r", branch: "feature/x", pr: null, ci: { state: "failure", log: "boom" }, sha: "sha-x", status: "failed", rounds: 1, startedAt: "", history: [] };
  f.store.runs[run.id] = run;
  f.store.cands["o/r#issue#1"].currentRunId = run.id;
  const again = f.runner.resume(run.id);   // resume 只接 failed——经此路构造任意 branch 的 drive
  assert.equal(again.run.status, "building");
  const st = await f.untilTerminal(run.id);
  assert.equal(st, "failed");
  assert.ok(!f.calls.exec.some((x) => x.includes("--delete")), "非前缀：不删远端");
  assert.ok(!f.store.getRun(run.id).history.some((h) => h.event === "branch.reclaimed"), "非前缀：无自愈留痕");
});

test("sh() 挂死：cmdTimeoutMs 内 run 达 failed 终态（P0 Task 4）", async () => {
  const f = mk({ neverPush: true, cmdTimeoutMs: 30 });
  const { run } = await f.runner.start("o/r#issue#1");
  const st = await f.untilTerminal(run.id);
  assert.equal(st, "failed");
});

test("失败落库归码：credentials 形态 stderr（真形态 code:1）→ run.error=credentials-service", async () => {
  const f = mk({ credFail: true });
  const { run } = await f.runner.start("o/r#issue#1");
  await f.untilTerminal(run.id);
  assert.equal(f.store.getRun(run.id).error, "credentials-service");
});

test("失败落库归码：sh 超时 → run.error=cmd-timeout（Task 4 的 code 透传）", async () => {
  const f = mk({ neverPush: true, cmdTimeoutMs: 30 });
  const { run } = await f.runner.start("o/r#issue#1");
  await f.untilTerminal(run.id);
  assert.equal(f.store.getRun(run.id).error, "cmd-timeout");
});

test("失败落库归码：真进程被 execFile timeout 杀（killed 形态）→ run.error=cmd-timeout", async () => {
  const f = mk({ pushKilled: true });
  const { run } = await f.runner.start("o/r#issue#1");
  await f.untilTerminal(run.id);
  assert.equal(f.store.getRun(run.id).error, "cmd-timeout");   // e.code=null/killed=true 的真实形态（评审 N1）
});

test("credentials 重试：从 push 步续走（不重跑 agent）→ 第二次 push 成功 → review（P0 Task 6/N7）", async () => {
  const f = mk({ credFailFirst: true });
  const { run } = await f.runner.start("o/r#issue#1");
  const st = await f.untilTerminal(run.id);
  assert.equal(st, "review");
  const r = f.store.getRun(run.id);
  assert.equal(r.history.filter((x) => x.event === "creds.retry").length, 1);
  assert.equal(r.error ?? null, null);
  assert.equal(f.calls.exec.filter((x) => x.startsWith("git push -u origin dsh-l/issue-1")).length, 2, "push 被重试（评审 N7：从头重走会撞 no-changes，push 只有一次）");
  assert.equal(f.calls.creates.length, 1, "重试不重跑 agent");
});

test("credentials 恒败：只重试一次即 failed（终态可达，P0 Task 6/Q1）", async () => {
  const f = mk({ credAlways: true });
  const { run } = await f.runner.start("o/r#issue#1");
  const st = await f.untilTerminal(run.id);
  assert.equal(st, "failed");
  assert.equal(f.store.getRun(run.id).error, "credentials-service");
  assert.equal(f.store.getRun(run.id).history.filter((x) => x.event === "creds.retry").length, 1);
});

test("再次 start 回喂上一轮失败摘要进首轮 prompt（P0 Task 7）", async () => {
  const f = mk({ credAlways: true });
  const key = "o/r#issue#1";
  const first = await f.runner.start(key);
  await f.untilTerminal(first.run.id);
  f.store.setStage(key, "triaged", "");   // 失败后留在 building，不回 triaged 则 start 409（评审 Q5）
  const before = f.log.filter((x) => x[0] === "sent").length;   // 非位置式：对重试是否开 agent 会话不敏感（评审员 R2 ①）
  f.runner.start(key).catch(() => {});
  await f.untilTerminal("run-2");
  const prompts = f.log.filter((x) => x[0] === "sent").map((x) => x[1]);   // mk 夹具 :39 全量记录 send 文本
  assert.match(prompts[before], /上一轮尝试未能完成[^\n]*credentials-service/);   // run-2 首轮
  assert.ok(!/上一轮尝试未能完成/.test(prompts[before - 1]), "run-1 的最后一条 prompt 不含回喂");
});

test("agent turn 挂死：turnTimeoutMs 后 run 落 failed 且 error=agent-timeout（P0 Task 7/Q8）", async () => {
  const f = mk({ hang: true, turnTimeoutMs: 40 });
  const { run } = await f.runner.start("o/r#issue#1");
  const st = await f.untilTerminal(run.id);
  assert.equal(st, "failed");
  assert.equal(f.store.getRun(run.id).error, "agent-timeout");
});

test("resume 首轮 prompt 回喂上一轮失败摘要（P0 Task 7 Step 6，D2(a)）", async () => {
  const f = mk({ credAlways: true });
  const first = await f.runner.start("o/r#issue#1");
  await f.untilTerminal(first.run.id);
  const before = f.log.filter((x) => x[0] === "sent").length;
  f.runner.resume(first.run.id);
  await f.untilTerminal(first.run.id);   // 同一 run 再达终态
  const prompts = f.log.filter((x) => x[0] === "sent").map((x) => x[1]);
  assert.match(prompts[before], /上一轮尝试未能完成[^\n]*credentials-service/);   // 续跑首轮
});

test("并发满：第三条入队 queued 不占槽；槽位释放 FIFO 晋升（议题二 Q2-A）", async () => {
  const f = mk({ hang: true });   // 两条 hang 占满 2 槽
  f.store.cands["o/r#issue#3"] = { key: "o/r#issue#3", repo: "o/r", type: "issue", number: 3, title: "t3", stage: "triaged", triage: { validity: "high", urgency: "P1", action: "start", reason: "r" }, currentRunId: null, history: [], delivery: null };
  const s1 = await f.runner.start("o/r#issue#1");
  const s2 = await f.runner.start("o/r#issue#2");
  const s3 = await f.runner.start("o/r#issue#3");
  assert.equal(f.store.getRun(s3.run.id).status, "queued", "第三条入队 queued");
  assert.equal(f.store.listRuns().filter((r) => r.status === "building").length, 2, "queued 不占 building 槽");
  await f.runner.stop(s1.run.id, { reason: "user", final: "held" });   // 释放槽位 → promote FIFO
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(f.store.getRun(s3.run.id).status, "building", "queued 自动晋升 building");
});

test("queued 出队：stop 排队 run → 回 triaged 不开工（议题二 B5）", async () => {
  const f = mk({ hang: true });
  f.store.cands["o/r#issue#3"] = { key: "o/r#issue#3", repo: "o/r", type: "issue", number: 3, title: "t3", stage: "triaged", triage: { validity: "high", urgency: "P1", action: "start", reason: "r" }, currentRunId: null, history: [], delivery: null };
  await f.runner.start("o/r#issue#1");   // hang 占槽 1
  await f.runner.start("o/r#issue#2");   // hang 占槽 2 → 槽满
  const s3 = await f.runner.start("o/r#issue#3");
  assert.equal(f.store.getRun(s3.run.id).status, "queued", "前置：槽满第三条入队");
  await f.runner.stop(s3.run.id, { reason: "user", final: "held" });
  assert.equal(f.store.getRun(s3.run.id).status, "stopped", "queued stop → stopped");
  assert.equal(f.store.cands["o/r#issue#3"].stage, "triaged", "出队回等你定");
});

test("resume 撞并发满 → 入队 queued → 槽释放晋升续跑（议题二裁决② + N-B resumed 语义）（评审 R2-C）", async () => {
  const f = mk({ hang: true });
  f.store.cands["o/r#issue#3"] = { key: "o/r#issue#3", repo: "o/r", type: "issue", number: 3, title: "t3", stage: "triaged", triage: { validity: "high", urgency: "P1", action: "start", reason: "r" }, currentRunId: null, history: [], delivery: null };
  const s1 = await f.runner.start("o/r#issue#1");
  await f.runner.start("o/r#issue#2");   // 两 hang 占满 2 槽
  const fr = f.store.startAttempt({ key: "o/r#issue#3", repo: "o/r", branch: "dsh-l/issue-3" });
  f.store.patchRun(fr.id, { status: "failed", error: "ci-exhausted", rounds: 2, ci: { state: "failure", log: "ci-log-boom" }, history: [{ event: "runner-error", detail: "boom-回喂标记" }] });
  f.runner.resume(fr.id);   // 撞并发满
  assert.equal(f.store.getRun(fr.id).status, "queued", "resume 撞满入队（裁决②，不再 429）");
  const note = String(f.store.cands["o/r#issue#3"].history.at(-1).detail).split("|").slice(1).join("|").trim();
  assert.equal(note, "再试一次", "入队续跑的阶段备注恰为「再试一次」——health 的人工事件判据整段匹配，带括注会让排队续跑漏计人工、无人值守完成多算（2026-12-03 议题二引入）");
  const sents = () => f.log.filter((x) => x[0] === "sent").map((x) => x[1]);
  const sentBefore = sents().length;
  await f.runner.stop(s1.run.id, {});
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(f.store.getRun(fr.id).status, "building", "槽释放后 promote 晋升续跑");
  assert.ok(sents().length > sentBefore, "晋升后派发了续跑轮");
  const allSent = sents().join("\n");
  assert.ok(allSent.includes("boom-回喂标记") || allSent.includes("ci-log-boom"), "N-B resumed=true：失败回喂进续跑首轮 prompt（R1-15/R3）");
});

test("回合终态 fail-closed：turn/end reason=error(QUOTA) → failed model-quota，不 commit/push/开 PR；history 有 turn.end（共识 Q7——此前任何 turn/end 都当成功）", async () => {
  const f = mk({ endKind: "error" });
  const { run } = await f.runner.start("o/r#issue#1");
  assert.equal(await f.untilTerminal(run.id), "failed");
  assert.equal(f.store.getRun(run.id).error, "model-quota");
  assert.ok(!f.calls.exec.some((c) => c.startsWith("git commit") || c.startsWith("git push") || c.includes("pr create")), "半截文本不落地、不开 PR");
  assert.ok(f.store.getRun(run.id).history.some((h) => h.event === "turn.end" && h.detail === "error:QUOTA"), "D68 实证行");
  assert.ok(f.log.some((x) => x[0] === "emit" && x[1] === "it-failed" && x[3] === "model-quota"), "通知带具体码");
});

test("回合终态：aborted 无 stop → failed agent-interrupted；blocked / max-tokens → model-no-reply", async () => {
  const a = mk({ endKind: "aborted" });
  const ra = await a.runner.start("o/r#issue#1");
  assert.equal(await a.untilTerminal(ra.run.id), "failed");
  assert.equal(a.store.getRun(ra.run.id).error, "agent-interrupted");
  for (const kind of ["blocked", "max-tokens"]) {
    const f = mk({ endKind: kind });
    const { run } = await f.runner.start("o/r#issue#1");
    assert.equal(await f.untilTerminal(run.id), "failed");
    assert.equal(f.store.getRun(run.id).error, "model-no-reply", kind);
  }
});

test("让它停下 = 真取消宿主回合：hang 轮 stop 后 cancel 收 { kind: 'hook' }（此前不取消——agent 继续改托管克隆，「再试一次」即双写者）", async () => {
  const h = mk({ hang: true, turnTimeoutMs: 60_000 });
  const { run } = await h.runner.start("o/r#issue#1");
  await new Promise((r) => setImmediate(r));
  await h.runner.stop(run.id, { reason: "user", final: "held" });
  assert.equal(h.calls.cancels.length, 1, "stop 取消了在飞回合");
  assert.equal(h.calls.cancels[0].cause.kind, "hook");
  assert.match(h.calls.cancels[0].cause.reason, /stopped/);
});

test("回合超时 = 先取消再拒绝：failed agent-timeout，cancel 恰一次", async () => {
  const h = mk({ hang: true, turnTimeoutMs: 40 });
  const { run } = await h.runner.start("o/r#issue#1");
  assert.equal(await h.untilTerminal(run.id), "failed");
  assert.equal(h.store.getRun(run.id).error, "agent-timeout");
  assert.deepEqual(h.calls.cancels.map((x) => x.cause.kind), ["hook"]);
});
