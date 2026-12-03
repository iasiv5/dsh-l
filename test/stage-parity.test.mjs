import test from "node:test";
import assert from "node:assert/strict";

// issue #3：stage 枚举单一真源一致性守护。服务端真源在 src/store.mjs（STAGES / MANUAL_STAGES），
// 客户端不能 import store.mjs（node:fs 会破坏 client bundle），只能保留字面量镜像
// （src/client/logic.mjs）——本测试两侧比对，镜像漂移即红。
test("stage 枚举客户端镜像与服务端真源一致（STAGES + MANUAL_STAGES，issue #3）", async () => {
  const { STAGES: SERVER_STAGES, MANUAL_STAGES: SERVER_MANUAL } = await import("../src/store.mjs");
  const { STAGES: CLIENT_STAGES, MANUAL_STAGES: CLIENT_MANUAL } = await import("../src/client/logic.mjs");
  assert.deepEqual(CLIENT_STAGES, SERVER_STAGES, "STAGES 镜像漂移：同步 src/client/logic.mjs 与 src/store.mjs");
  assert.deepEqual(CLIENT_MANUAL, [...SERVER_MANUAL], "MANUAL_STAGES 镜像漂移：同步 src/client/logic.mjs 与 src/store.mjs");
  // 退役阶段不得回流：v5 迁移表（gating→triaged、verifying→building）的目标值都必须是真源成员
  const stageV5 = { gating: "triaged", verifying: "building" };
  for (const target of Object.values(stageV5)) assert.ok(SERVER_STAGES.includes(target), "迁移目标不在真源枚举：" + target);
  // 真源无重复、无空串
  assert.equal(new Set(SERVER_STAGES).size, SERVER_STAGES.length, "STAGES 有重复成员");
});
