import test from "node:test";
import assert from "node:assert/strict";
import { computeLoopHealth } from "../src/loop/health.mjs";

const cand = (over = {}) => ({ key: "o/r#issue#1", history: [], delivery: null, ...over });

test("交付数=merged 候选数；开出未合并不算", () => {
  const h = computeLoopHealth(
    [cand({ delivery: { prNumber: 1, merged: true } }), cand({ key: "o/r#issue#2", delivery: { prNumber: 2, merged: false } })],
    []
  );
  assert.equal(h.delivered, 1);
});

test("无人值守：到过 review 且零人工事件；「点再试一次接着来」是系统事件不算人工", () => {
  const clean = cand({ key: "a", delivery: { prNumber: 1 }, history: [{ event: "stage", detail: "building | 它做" }, { event: "stage", detail: "review | 草稿 PR #1 开好，CI 绿" }] });
  const recovered = cand({ key: "b", delivery: { prNumber: 2 }, history: [{ event: "stage", detail: "building | 宿主重启打断了它的会话，点再试一次接着来" }, { event: "stage", detail: "review | 草稿 PR #2 开好，CI 绿" }] });
  const retried = cand({ key: "c", delivery: { prNumber: 3 }, history: [{ event: "stage", detail: "building | 再试一次" }, { event: "stage", detail: "review | 草稿 PR #3 开好，CI 绿" }] });
  const never = cand({ key: "d", history: [{ event: "stage", detail: "building | 它做" }] });
  const h = computeLoopHealth([clean, recovered, retried, never], [
    { key: "a", status: "review", error: null, history: [] },
    { key: "b", status: "review", error: null, history: [] },
    { key: "c", status: "review", error: null, history: [] },
    { key: "d", status: "failed", error: null, history: [] },
  ]);
  assert.equal(h.unattended, 2);
});

test("分桶：run.error 优先，null 时按最近一条 runner-error 回填，未知归 runner-error", () => {
  const runs = [
    { key: "a", status: "failed", error: "cmd-timeout", history: [] },
    { key: "b", status: "failed", error: null, history: [{ event: "runner-error", detail: 'cannot get required service "credentials" in inactive context' }] },
    { key: "c", status: "failed", error: null, history: [{ event: "runner-error", detail: "! [rejected] dsh-l/issue-1 (non-fast-forward)" }] },
    { key: "d", status: "failed", error: null, history: [{ event: "runner-error", detail: "Unknown tool: submit" }] },
    { key: "e", status: "failed", error: null, history: [{ event: "runner-error", detail: "old failure" }, { event: "runner-error", detail: "nothing recognizable" }] },
  ];
  const h = computeLoopHealth([], runs);
  assert.deepEqual(h.buckets, { "cmd-timeout": 1, "credentials-service": 1, "git-push-nonff": 1, "tools-restrict": 1, "runner-error": 1 });
  assert.deepEqual(h.runs, { total: 5, failed: 5, review: 0 });
});

test("非 failed 的 run 不进分桶", () => {
  const h = computeLoopHealth([], [{ key: "x", status: "review", error: "cmd-timeout", history: [] }]);
  assert.deepEqual(h.buckets, {});
});
