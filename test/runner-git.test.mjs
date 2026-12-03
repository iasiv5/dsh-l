// ---- retro C：runner git 交互的边界场景（真 repo fixture，不 mock——stdout/stderr 流归属只有真 git 会告诉你）----
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

// 2026-12-03 事故守卫：本文件的 git 调用必须落在自建沙箱。若在 git hook 环境下运行
//（hook 注入的 GIT_DIR 在 worktree 下是绝对路径，盖过 -C 的仓库发现），夹具会被劫持到真仓——
// 曾在 t0-stopgap 造出 empty/A/B 三个 junk commit。检测到即快速失败并指认正确入口。
if (process.env.GIT_DIR) {
  throw new Error("runner-git 检测到 GIT_DIR（git hook 环境）：沙箱 git 调用会被劫持到真仓。请经 .githooks/pre-commit 的 env -u 入口跑测试，勿在 hook 环境裸跑本套件");
}
// 环境侧同一防线：无论谁调用本文件，git 子进程一律拿不到 hook 注入的仓库指向。
const GIT_ENV = { ...process.env };
for (const k of ["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE", "GIT_OBJECT_DIRECTORY", "GIT_ALTERNATE_OBJECT_DIRECTORIES"]) delete GIT_ENV[k];

const git = (...args) => execFileSync("git", args, { stdio: ["ignore", "pipe", "pipe"], env: GIT_ENV }).toString();
const sandbox = () => mkdtempSync(join(tmpdir(), "dshl-git-"));

test("git 空仓 commit：'nothing to commit' 落在 stdout（不在 stderr）——runner 的空轮判定必须三处都查", () => {
  const dir = sandbox();
  try {
    git("init", "-b", "main", join(dir, "r"));
    const w = join(dir, "r");
    const opts = { cwd: w, stdio: ["ignore", "pipe", "pipe"] };
    git("-C", w, "config", "user.email", "t@t"); git("-C", w, "config", "user.name", "t");
    let err = null;
    try { execFileSync("git", ["commit", "-m", "empty"], { ...opts, env: GIT_ENV, allowUncovered: true }); } catch (e) { err = e; }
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
    try { execFileSync("git", ["-C", b, "push", "-u", "origin", "main"], { stdio: ["ignore", "pipe", "pipe"], env: GIT_ENV }); } catch (e) { err = e; }
    assert.ok(err, "分叉 push 必被拒");
    const blob = String(err.stderr ?? "") + String(err.stdout ?? "");
    assert.match(blob, /rejected|non-fast-forward|fetch first/i, "拒绝语义在场");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
