import test from "node:test";
import assert from "node:assert/strict";
import { classifyRunFailure, classifyHistoryDetail } from "../src/loop/codes.mjs";

const CRED = 'cannot get required service "credentials" in inactive context';

test("classifyRunFailure：只认字符串已知码集合", () => {
  assert.equal(classifyRunFailure({ code: "cmd-timeout" }, ""), "cmd-timeout");
  assert.equal(classifyRunFailure({ code: "agent-timeout" }, ""), "agent-timeout");
  assert.equal(classifyRunFailure({ code: "push-guard" }, ""), "push-guard");
});

test("classifyRunFailure：真 promisify(execFile) 非零退出 code 是数字——不透传，走 detail", () => {
  assert.equal(classifyRunFailure({ code: 1, stderr: CRED }, CRED), "credentials-service");
  assert.equal(classifyRunFailure({ code: 1 }, "nothing recognizable"), "runner-error");
  assert.equal(classifyRunFailure({ code: "ERR_CHILD_PROCESS_STDIO_MAXBUFFER" }, ""), "runner-error");   // 另一类病，不冒充 cmd-timeout
});

test("classifyRunFailure：超时被杀形态（killed && signal）归 cmd-timeout；外部 SIGKILL（killed=false）不算", () => {
  assert.equal(classifyRunFailure({ killed: true, signal: "SIGKILL", code: null }, ""), "cmd-timeout");
  assert.equal(classifyRunFailure({ killed: false, signal: "SIGKILL", code: null }, ""), "runner-error");
});

test("classifyRunFailure：无 code 时按 detail 归码", () => {
  assert.equal(classifyRunFailure(new Error("Command failed"), CRED), "credentials-service");
  assert.equal(classifyRunFailure(new Error("anything"), "nothing"), "runner-error");
});

test("classifyHistoryDetail：history 详情串归码（存量 run.error=null 的回填通道）", () => {
  assert.equal(classifyHistoryDetail(CRED), "credentials-service");
  assert.equal(classifyHistoryDetail("! [rejected] dsh-l/issue-1 (non-fast-forward)"), "git-push-nonff");
  assert.equal(classifyHistoryDetail("Unknown tool: submit"), "tools-restrict");
  assert.equal(classifyHistoryDetail(""), "runner-error");
});
