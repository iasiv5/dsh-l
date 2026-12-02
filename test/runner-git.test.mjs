// ---- retro C：runner git 交互的边界场景（真 repo fixture，不 mock——stdout/stderr 流归属只有真 git 会告诉你）----
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

const git = (...args) => execFileSync("git", args, { stdio: ["ignore", "pipe", "pipe"] }).toString();
const sandbox = () => mkdtempSync(join(tmpdir(), "dshl-git-"));

test("git 空仓 commit：'nothing to commit' 落在 stdout（不在 stderr）——runner 的空轮判定必须三处都查", () => {
  const dir = sandbox();
  try {
    git("init", "-b", "main", join(dir, "r"));
    const w = join(dir, "r");
    const opts = { cwd: w, stdio: ["ignore", "pipe", "pipe"] };
    git("-C", w, "config", "user.email", "t@t"); git("-C", w, "config", "user.name", "t");
    let err = null;
    try { execFileSync("git", ["commit", "-m", "empty"], { ...opts, allowUncovered: true }); } catch (e) { err = e; }
    assert.ok(err, "空仓 commit 必失败");
    assert.match(String(err.stdout ?? ""), /nothing to commit/, "stdout 携带 nothing to commit");
    assert.equal(String(err.stderr ?? "").includes("nothing to commit"), false, "stderr 不携带（实证：只查 stderr 会漏）");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("分叉 push：本地与远端同分支不同根 → non-fast-forward 拒绝（push-guard 之外的第二道实证）", () => {
  const dir = sandbox();
  try {
    // 远端 bare
    const remote = join(dir, "remote.git");
    git("init", "--bare", "-b", "main", remote);
    // 第一段历史：origin/main 有 commit A
    const a = join(dir, "a");
    git("clone", remote, a);
    git("-C", a, "config", "user.email", "t@t"); git("-C", a, "config", "user.name", "t");
    writeFileSync(join(a, "f.txt"), "A");
    git("-C", a, "add", "-A"); git("-C", a, "commit", "-m", "A"); git("-C", a, "push", "origin", "main");
    // 第二段历史：无共同祖先的独立 root（模拟工作区删除后重新 clone 出同支新历史）
    const b = join(dir, "b");
    git("init", "-b", "main", b);
    git("-C", b, "config", "user.email", "t@t"); git("-C", b, "config", "user.name", "t");
    writeFileSync(join(b, "g.txt"), "B");
    git("-C", b, "add", "-A"); git("-C", b, "commit", "-m", "B");
    git("-C", b, "remote", "add", "origin", remote);
    let err = null;
    try { execFileSync("git", ["-C", b, "push", "-u", "origin", "main"], { stdio: ["ignore", "pipe", "pipe"] }); } catch (e) { err = e; }
    assert.ok(err, "分叉 push 必被拒");
    const blob = String(err.stderr ?? "") + String(err.stdout ?? "");
    assert.match(blob, /rejected|non-fast-forward|fetch first/i, "拒绝语义在场");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
