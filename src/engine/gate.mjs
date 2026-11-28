// 命令闸门（design-v2 §21「一条环与放手」D61，止血期口径）。只管引擎节点的会话——会话号形如
// dsh-l:run:<runId>:<nodeId>:<attempt>（src/engine/executor.mjs 的 runAgentNode；续跑再带 :resume<seq>）。
// 「我来做」开的对话、分诊会话、主人自己的会话，会话号不是这个形状，一律不经过这里。
// 本文件是纯函数：不碰宿主、不读 store；判定的输入只有会话号、工具名与参数。
export const GATE_CODE = "blocked-by-gate";

// 节点号里不能带冒号：带冒号的节点解析不出来，按「受管但认不出归属」处理（isGateSession 仍为真，见下）。
const RUN_SESSION = /^dsh-l:run:([^:]+):([^:]+):(\d+)(?::resume(\d+))?$/;

// 暂免的节点（D61）：开 PR 那一步今天仍是模型会话在跑 git push 与 gh pr create（src/workflows/builtin.mjs 的 mr-open），
// 换成固定程序之前不拦它；其余节点照拦。
export const GATE_EXEMPT_NODES = ["mr-open"];

export function parseRunSession(sessionId) {
  const m = RUN_SESSION.exec(String(sessionId ?? ""));
  if (!m) return null;
  return { runId: m[1], nodeId: m[2], attempt: Number(m[3]), resumeSeq: m[4] === undefined ? null : Number(m[4]) };
}

// 受闸门管的会话：带引擎前缀的都受管（解析不出也受管，fail-closed），只有暂免节点例外。
export function isGateSession(sessionId) {
  const id = String(sessionId ?? "");
  if (!id.startsWith("dsh-l:run:")) return false;
  const parsed = parseRunSession(id);
  return !(parsed && GATE_EXEMPT_NODES.includes(parsed.nodeId));
}

// ---- 判定：默认拒绝，下面每一条都是挣来的放行 ----

// 放行的工具名。read / write / edit / apply_patch / glob / grep 是 build、design、implement、review 节点改代码的本职；
// 它们的路径范围由宿主文件工具自己约束，闸门看不到各字段的路径语义，不假装挡住了。
// todo_write 只往会话事件里写它自己的清单（dsh-tool-todo 的 execute 只调 session.append），不碰文件、不起进程、不出网。
const ALLOW_TOOLS = new Set(["bash", "read", "write", "edit", "apply_patch", "glob", "grep", "todo_write"]);

// 首个程序直接放行的一档：列目录、读文本、建目录、空文件。
const PLAIN_PROGRAMS = new Set(["ls", "cat", "head", "tail", "wc", "pwd", "echo", "mkdir", "touch", "grep", "find", "sort", "uniq", "which"]);

// 首个程序加子命令才放行的一档。git 的 push / fetch / pull / tag / remote / clone / config 不在表里，即拒绝。
// 装依赖放行，是因为现状就是模型自己在 build 会话里装、而且要出网；换成引擎用固定程序预装之后收回（属于之后的计划）。
const SUBCOMMANDS = {
  git: ["status", "diff", "log", "show", "add", "commit"],
  npm: ["install", "ci", "test", "run"],
  pnpm: ["install", "test", "run"],
  yarn: ["install", "test", "run"],
};

// 「<包管理器> run」后面只认这几个脚本名（跑测试与构建检查类）。
const RUN_SCRIPTS = new Set(["test", "build", "lint", "typecheck"]);

// 单条简单命令：这些字符一概不放行。闸门不解析引号，引号里的也不放行（宁可多拦，不做半套语法分析）。
// `$` 整个不放行：`$(` 之外，`${…}` 与 `$VAR` 的展开结果闸门也看不到。
const UNSAFE = /[;|&$`<>\r\n]/;

// 路径尽力口径：只约束看得见的字面量。展开、软链，以及放行的程序自己读到哪里，这里管不到。
const outsideDir = (tok) => tok.startsWith("/") || tok.startsWith("~") || tok === ".." || tok.startsWith("../") || tok.includes("/../");

const deny = (why) => ({ ok: false, code: GATE_CODE, reason: GATE_CODE + ": " + why });

export function judgeCommand(command) {
  const cmd = String(command ?? "");
  if (cmd.trim() === "") return deny("命令是空的");
  if (UNSAFE.test(cmd)) return deny("只放行单条简单命令：不得含 ; | & $ 反引号 > < 或换行");
  const [program, ...rest] = cmd.trim().split(/\s+/);
  if (program.includes("/")) return deny("程序只写名字，不写路径：" + program);
  if (rest.some(outsideDir)) return deny("命令里不得出现执行目录以外的路径：/ 开头、~ 开头、.. 段");
  if (PLAIN_PROGRAMS.has(program)) return { ok: true };
  const subs = SUBCOMMANDS[program];
  if (!subs) return deny("程序不在放行表里：" + program);
  const sub = rest[0];
  if (sub === undefined || !subs.includes(sub)) return deny(program + " 的这个子命令不放行：" + (sub ?? "缺"));
  if (sub === "run" && !RUN_SCRIPTS.has(rest[1])) return deny(program + " run 只放行这几个脚本：" + [...RUN_SCRIPTS].join(" "));
  return { ok: true };
}

export function judgeToolCall({ name, args } = {}) {
  const tool = String(name ?? "");
  if (!ALLOW_TOOLS.has(tool)) return deny("工具不在放行清单里：" + (tool || "缺"));
  if (tool !== "bash") return { ok: true };
  const a = args && typeof args === "object" ? args : {};
  if (a.sandbox_permissions !== undefined) return deny("不得申请更大的权限（sandbox_permissions）");
  if (a.workdir !== undefined && (typeof a.workdir !== "string" || outsideDir(a.workdir))) return deny("workdir 只能是执行目录内的相对路径");
  return judgeCommand(a.command);
}
