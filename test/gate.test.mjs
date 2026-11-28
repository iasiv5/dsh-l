import test from "node:test";
import assert from "node:assert/strict";

// 新模块用顶层动态导入引入：模块缺席时红落在导入行，文件如实报加载失败。
const { GATE_CODE, GATE_EXEMPT_NODES, parseRunSession, isGateSession } = await import("../src/engine/gate.mjs");

test("parseRunSession：只认 dsh-l:run:<runId>:<nodeId>:<attempt>（可带 :resume<seq>）；其它会话号一律 null", () => {
  assert.deepEqual(parseRunSession("dsh-l:run:run-1795335897221-1e28:build:2"), { runId: "run-1795335897221-1e28", nodeId: "build", attempt: 2, resumeSeq: null });
  assert.deepEqual(parseRunSession("dsh-l:run:run-9-ffff:implement:2:resume3"), { runId: "run-9-ffff", nodeId: "implement", attempt: 2, resumeSeq: 3 });
  for (const id of ["dsh-l:work-abc", "dsh-l-triage-abc", "abc", "dsh-l:run:run-1:build", "dsh-l:run:run-1:build:x", ""]) assert.equal(parseRunSession(id), null, id);
  assert.equal(parseRunSession(undefined), null);
});

test("isGateSession：引擎节点会话受管；mr-open 暂免；非引擎会话不管；带引擎前缀但解析不出的一律受管（fail-closed）", () => {
  assert.equal(GATE_CODE, "blocked-by-gate");
  assert.deepEqual(GATE_EXEMPT_NODES, ["mr-open"]);
  assert.equal(isGateSession("dsh-l:run:run-1-abcd:build:2"), true);
  assert.equal(isGateSession("dsh-l:run:run-1-abcd:build:2:resume1"), true);
  assert.equal(isGateSession("dsh-l:run:run-1-abcd:mr-open:1"), false, "开 PR 那一步暂免");
  for (const id of ["dsh-l:work-abc", "dsh-l-triage-abc", "abc", "", undefined]) assert.equal(isGateSession(id), false, String(id));
  assert.equal(isGateSession("dsh-l:run:oops"), true, "带引擎前缀但解析不出：按受管处理");
});

const { judgeToolCall, judgeCommand } = await import("../src/engine/gate.mjs");

test("judgeToolCall：默认拒绝——放行清单外的一律 blocked-by-gate；清单内只认这八个名字", () => {
  for (const name of ["bash", "read", "write", "edit", "apply_patch", "glob", "grep", "todo_write"]) {
    assert.deepEqual(judgeToolCall({ name, args: name === "bash" ? { command: "npm test" } : {} }), { ok: true }, name);
  }
  for (const name of ["web_fetch", "web_search", "list_agents", "send_message", "team_task_create", "working_directory", "skill", "run_code", "ask_user_question", "present", "schedule_create", "terminal_open", "job_kill", "session_search", "office_render", "cordis_inspect_query", "read_image", "load_workspace_dependencies", "", undefined]) {
    const v = judgeToolCall({ name, args: {} });
    assert.deepEqual([v.ok, v.code], [false, "blocked-by-gate"], String(name));
    assert.ok(v.reason.startsWith("blocked-by-gate: "), "拒绝理由带码前缀：" + v.reason);
  }
  assert.equal(judgeToolCall().ok, false);
});

test("judgeCommand：放行单条简单命令——列目录读写文本类、git 提交查看类、装依赖与跑测试类", () => {
  for (const cmd of ["ls -la", "cat src/a.mjs", "head -n 5 README.md", "pwd", "mkdir -p out", "touch x", "grep -rn foo src", "find . -name a.mjs", "wc -l src/a.mjs",
    "git status", "git diff", "git log --oneline -5", "git show HEAD", "git add -A", "git commit -m fix",
    "npm install", "npm ci", "npm test", "npm run test", "npm run build", "npm run lint", "pnpm install", "pnpm test", "yarn install", "yarn test"]) {
    assert.deepEqual(judgeCommand(cmd), { ok: true }, cmd);
  }
});

test("judgeCommand：串接、管道、展开、重定向、换行一律拒绝——引号里的也一样，闸门不解析引号", () => {
  for (const cmd of ["git status && git push", "git status; git push", "git log | head", "echo $(whoami)", "echo `whoami`", "cat a > b", "npm test < x", "ls\nrm -rf /", "echo ${HOME}", "cat $HOME/x", "git commit -m \"a; b\"", ""]) {
    const v = judgeCommand(cmd);
    assert.deepEqual([v.ok, v.code], [false, "blocked-by-gate"], JSON.stringify(cmd));
  }
  assert.equal(judgeCommand(undefined).ok, false);
});

test("judgeCommand：点名的程序与子命令逐个拒绝；带路径的程序、不认识的脚本名也拒绝", () => {
  for (const cmd of ["gh pr create", "ssh host", "scp a b", "rsync a b", "curl https://x", "wget https://x", "nc host 80", "env", "printenv", "export A=1", "sudo ls", "su root", "bash x.sh", "sh x.sh", "eval ls", "xargs rm", "npx tsc",
    "git push", "git fetch", "git pull", "git tag v1", "git remote -v", "git clone x", "git config user.name x", "git checkout main", "git reset --hard", "git rebase main", "git merge x", "git stash", "git clean -fd",
    "npm publish", "npm pack", "npm exec x", "npm view x", "npm init -y", "npm run start", "npm run deploy", "pnpm publish", "yarn deploy",
    "node x.mjs", "python3 x.py", "rm -rf x", "cp a b", "mv a b", "sed -i s/a/b/ x", "chmod +x x", "docker ps", "make test",
    "/bin/ls", "./scripts/x.sh"]) {
    const v = judgeCommand(cmd);
    assert.deepEqual([v.ok, v.code], [false, "blocked-by-gate"], cmd);
  }
});

test("judgeCommand：路径尽力口径——命令里出现 / 开头、~ 开头、.. 段的词就拒绝；执行目录内的相对路径放行", () => {
  for (const cmd of ["cat /etc/passwd", "cat ~/.config/gh/hosts.yml", "cat ../x", "cat ../../x", "ls /", "mkdir -p /tmp/x", "git commit -m /x"]) {
    assert.equal(judgeCommand(cmd).ok, false, cmd);
  }
  for (const cmd of ["cat ./x", "cat src/a.mjs", "mkdir -p out/x"]) assert.deepEqual(judgeCommand(cmd), { ok: true }, cmd);
});

test("judgeToolCall(bash)：workdir 只能是执行目录内的相对路径；不得申请更大权限；command 缺失或不是字符串就拒绝", () => {
  assert.deepEqual(judgeToolCall({ name: "bash", args: { command: "npm test", workdir: "src" } }), { ok: true });
  for (const workdir of ["/etc", "~", "../x", "a/../../x", 42]) assert.equal(judgeToolCall({ name: "bash", args: { command: "npm test", workdir } }).ok, false, String(workdir));
  assert.equal(judgeToolCall({ name: "bash", args: { command: "npm test", sandbox_permissions: "danger-full-access" } }).ok, false);
  for (const args of [{}, { command: "" }, { command: 42 }, undefined]) assert.equal(judgeToolCall({ name: "bash", args }).ok, false);
  assert.deepEqual(judgeToolCall({ name: "bash", args: { command: "git status && git push" } }).code, "blocked-by-gate");
});
