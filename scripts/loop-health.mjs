#!/usr/bin/env node
// 用法：node scripts/loop-health.mjs [store.json 路径]
// 缺省读在役档；输出 computeLoopHealth 的 JSON（交付数/无人值守/分桶，按失败 run 数计）。
// P0 Task 12（2026-12-03）：十连测归因表的基线重出工具；UI 零消费（评审 Linus：n 小不上仪表）。
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { computeLoopHealth } from "../src/loop/health.mjs";

const arg = process.argv[2];
const path = arg ?? join(homedir(), ".dsh", "profiles", "web", "data", "dsh-l", "store.json");
const doc = JSON.parse(readFileSync(path, "utf8"));
const health = computeLoopHealth(Object.values(doc.candidates ?? {}), Object.values(doc.runs ?? {}));
console.log(JSON.stringify(health, null, 1));
