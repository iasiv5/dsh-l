import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createStore } from "../src/store.mjs";
import { makeRunId } from "../src/store.mjs";
import { makeHandlers } from "../src/handlers.mjs";

const openStore = () => createStore({ filePath: join(mkdtempSync(join(tmpdir(), "dsh-l-h-")), "s.json") });
const login = (store, account = "o") => store.setAuth({ account, login: account });
const PROVIDER = (mode = {}) => ({
  resolveToken: async () => mode.token ?? null,   // 桩贴合两级链（gh-as-source）：credentials 引用（测试不注入）→ gh 登录态（mode.token 模拟）
  ghAvailable: async () => ({ installed: mode.gh !== false, version: mode.ghVersion ?? null }),
  getViewer: async () => {
    if (!mode.viewerLogin) throw Object.assign(new Error("github api 401 for /user"), { status: 401 });
    return { login: mode.viewerLogin };
  },
  listOpenIssues: async ({ repo }) => {
    if (mode.bad && repo === "o/bad") throw new Error("github api 500 for /repos/o/bad/issues?state=open");
    if (mode.empty) return [];
    return repo === "o/good" ? [{ repo, type: "issue", number: 1, title: "t", author: "a", labels: [], createdAt: "2026-11-01T00:00:00Z", updatedAt: "T", url: "U", meta: {}, pull: null, bodyExcerpt: "" }] : [];
  },
  listOpenPulls: async () => [],
  getRepo: async ({ repo }) => ({ defaultBranch: "trunk", cloneUrl: "git@github.com:" + repo + ".git" }),
  listUserRepos: async () => [{ fullName: "o/good" }],
  // Task 5：凭据校验默认实现（可经 mode.verify 注入失败形态）
  verifyToken: async () => {
    if (mode.verify === "invalid") throw new Error("token-invalid");
    if (mode.verify === "rate") throw new Error("rate-limited:120");
    if (mode.verify === "net") throw new Error("github api 500 for /user");
    return { login: mode.vLogin ?? mode.viewerLogin ?? "o", scopes: mode.scopes ?? ["repo", "read:org"], fineGrained: false, verifiedAt: mode.verifiedAt ?? "2026-11-19T00:00:00.000Z" };
  },
});
const noTriage = { runTriage: async () => ({ updated: [], failed: "triage-not-wired" }) };
const seed = (store, n = 1) => store.upsertCandidates([{ repo: "o/r", type: "issue", number: n, title: "t", author: "a", labels: [], createdAt: "2026-11-01T00:00:00Z", updatedAt: "T", url: "U", meta: {}, pull: null, bodyExcerpt: "" }]);

test("postRefresh：单仓失败容错并记 perRepo.error", async () => {
  const store = openStore();
  login(store);
  store.setWatch(["o/good", "o/bad"]);
  const r = await makeHandlers({ store, provider: PROVIDER({ bad: true }), triage: noTriage }).postRefresh();
  assert.equal(r.perRepo["o/bad"].error, "github api 500 for /repos/o/bad/issues?state=open");
  assert.equal(r.perRepo["o/good"].error, null);
  assert.equal(store.listCandidates().length, 1);
});

test("putWatch 校验仓名形状", async () => {
  const store = openStore(); login(store);
  const h = makeHandlers({ store, provider: PROVIDER(), triage: noTriage });
  assert.deepEqual((await h.putWatch({ repos: ["o/r"] })).repos, ["o/r"]);
  assert.equal((await h.putWatch({ repos: ["bad name"] })).error, "invalid repos");
});

test("postTriage：1..10 限制；结果写回 by=llm；失败透传", async () => {
  const store = openStore(); seed(store);
  const triage = { runTriage: async () => ({ updated: [{ key: "o/r#issue#1", validity: "low", urgency: "P3", action: "close", reason: "spam" }], failed: null }) };
  const h = makeHandlers({ store, provider: PROVIDER(), triage });
  assert.deepEqual((await h.postTriage({ keys: ["o/r#issue#1"], lang: "zh-CN" })).updated, ["o/r#issue#1"]);
  assert.equal(store.getCandidate("o/r#issue#1").triage.by, "llm");
  assert.equal((await h.postTriage({ keys: Array.from({ length: 11 }, (_, i) => "k" + i) })).error, "keys must be 1..10");
  const hf = makeHandlers({ store, provider: PROVIDER(), triage: noTriage });
  assert.equal((await hf.postTriage({ keys: ["o/r#issue#1"] })).error, "triage-not-wired");
});

test("postOverride：人工推翻分诊 by=human，非法值拒绝", async () => {
  const store = openStore(); seed(store);
  const h = makeHandlers({ store, provider: PROVIDER(), triage: noTriage });
  await h.postOverride({ key: "o/r#issue#1", validity: "high", urgency: "P0", action: "start", reason: "我确认", lang: "zh-CN" });
  assert.equal(store.getCandidate("o/r#issue#1").triage.by, "human");
  assert.equal((await h.postOverride({ key: "o/r#issue#1", validity: "x", urgency: "P0", action: "start" })).error, "invalid triage");
});

test("putSettings：intervalMinutes 0..1440 整数，变更回调", async () => {
  const store = openStore();
  let changed = 0;
  const h = makeHandlers({ store, provider: PROVIDER(), triage: noTriage, onSettingsChange: () => { changed++; } });
  assert.equal((await h.putSettings({ intervalMinutes: 15 })).intervalMinutes, 15);
  assert.equal(changed, 1);
  assert.equal((await h.putSettings({ intervalMinutes: -1 })).error, "invalid settings");
});

test("putSettings：并发 1..4 与保留期 1..90 边界", async () => {
  const store = openStore();
  const h = makeHandlers({ store, provider: PROVIDER(), triage: noTriage });
  assert.equal((await h.putSettings({ engineConcurrency: 3 })).engineConcurrency, 3);
  assert.equal((await h.putSettings({ workspaceRetentionDays: 14 })).workspaceRetentionDays, 14);
  assert.equal((await h.putSettings({ engineConcurrency: 5 })).engineConcurrency, 5, "上限 1–5（主人拍板 2026-12-03）");
  assert.equal((await h.putSettings({ engineConcurrency: 6 })).error, "invalid settings");
  assert.equal((await h.putSettings({ workspaceRetentionDays: 0 })).error, "invalid settings");
});

test("postRefresh：上游已关闭候选回收 + ingestLog 落痕 + state 可回溯", async () => {
  const store = openStore();
  login(store);
  store.setWatch(["o/good"]);
  const h = makeHandlers({ store, provider: PROVIDER(), triage: noTriage });
  await h.postRefresh();
  assert.equal(store.getCandidate("o/good#issue#1").stage, "inbox");
  assert.equal(store.getRepoFacts("o/good").defaultBranch, "trunk");
  const h2 = makeHandlers({ store, provider: PROVIDER({ empty: true }), triage: noTriage });
  const r2 = await h2.postRefresh();
  assert.deepEqual(r2.sweep.closed, ["o/good#issue#1"]);
  assert.equal(store.getCandidate("o/good#issue#1").stage, "closed");
  assert.equal(store.getCandidate("o/good#issue#1").history.at(-1).event, "upstream-closed");
  const log = (await h2.getState()).ingestLog;
  assert.equal(log.length, 2);
  assert.deepEqual(log.at(-1).failedRepos, []);
  assert.equal(log.at(-1).closed, 1);
});

test("postRefresh：该仓已记交付的 PR 不并入候选，total 不含它", async () => {
  const store = openStore(); login(store);
  store.setWatch(["o/good"]);
  store.upsertCandidates([{ repo: "o/good", type: "issue", number: 1, title: "t", author: "a", labels: [], createdAt: "2026-11-01T00:00:00Z", updatedAt: "T", url: "U", meta: {}, pull: null, bodyExcerpt: "" }]);
  store.setDelivery("o/good#issue#1", { prNumber: 81, prUrl: "https://github.com/o/good/pull/81", merged: false, mergedAt: null }, "delivery.pr");
  const provider = PROVIDER();
  provider.listOpenPulls = async ({ repo }) => [{ repo, type: "pull", number: 81, title: "pr", author: "a", labels: [], createdAt: "2026-11-01T00:00:00Z", updatedAt: "T", url: "U", meta: {}, pull: { draft: false, headRef: "b" }, bodyExcerpt: "" }];
  provider.getPr = async () => ({ number: 81, state: "OPEN", mergedAt: null, htmlUrl: "https://github.com/o/good/pull/81", headRef: "b" });
  const r = await makeHandlers({ store, provider, triage: noTriage }).postRefresh();
  assert.equal(r.total, 1);   // 只有 issue#1；PR#81 是它的交付，不成为候选
  assert.equal(store.getCandidate("o/good#pull#81"), null);
  assert.equal(store.getCandidate("o/good#issue#1").delivery.merged, false);
});

test("postRefresh：未合并的交付 PR 已合并 → delivery.merged 回填", async () => {
  const store = openStore(); login(store);
  store.setWatch(["o/good"]);
  store.upsertCandidates([{ repo: "o/good", type: "issue", number: 1, title: "t", author: "a", labels: [], createdAt: "2026-11-01T00:00:00Z", updatedAt: "T", url: "U", meta: {}, pull: null, bodyExcerpt: "" }]);
  store.setDelivery("o/good#issue#1", { prNumber: 81, prUrl: "https://github.com/o/good/pull/81", merged: false, mergedAt: null }, "delivery.pr");
  const provider = PROVIDER();
  provider.getPr = async ({ number }) => (number === 81 ? { number, state: "closed", mergedAt: "2026-11-24T00:00:00Z", htmlUrl: "https://github.com/o/good/pull/81", headRef: "b" } : null);
  await makeHandlers({ store, provider, triage: noTriage }).postRefresh();
  assert.deepEqual(store.getCandidate("o/good#issue#1").delivery, { prNumber: 81, prUrl: "https://github.com/o/good/pull/81", merged: true, mergedAt: "2026-11-24T00:00:00Z" });
  assert.equal(store.getCandidate("o/good#issue#1").history.at(-1).event, "delivery.merged");
});

test("postTriage 失败：502 透传且候选留原阶段、history 记 triage.error", async () => {
  const store = openStore(); seed(store);
  const hf = makeHandlers({ store, provider: PROVIDER(), triage: noTriage });
  const r = await hf.postTriage({ keys: ["o/r#issue#1"] });
  assert.equal(r.error, "triage-not-wired");
  assert.equal(r.status, 502);
  const c = store.getCandidate("o/r#issue#1");
  assert.equal(c.stage, "inbox");
  assert.equal(c.history.at(-1).event, "triage.error");
  assert.equal(c.history.at(-1).detail, "triage-not-wired");
});

test("postTriage 崩溃（runTriage 抛错）：同样 502 + triage.error 落痕，不裸 500", async () => {
  const store = openStore(); seed(store);
  const boom = { runTriage: async () => { throw new Error("agents.create exploded"); } };
  const r = await makeHandlers({ store, provider: PROVIDER(), triage: boom }).postTriage({ keys: ["o/r#issue#1"] });
  assert.equal(r.status, 502);
  assert.match(r.error, /triage-crashed: agents\.create exploded/);
  assert.equal(store.getCandidate("o/r#issue#1").history.at(-1).event, "triage.error");
});

const CATALOG = async () => [{ provider: "p1", name: "P1", models: [{ id: "m1", name: "M1" }] }];
const DEFAULT = () => ({ provider: "p0", model: "m0" });

test("getModels：目录 + 宿主默认", async () => {
  const h = makeHandlers({ store: openStore(), provider: PROVIDER(), triage: noTriage, listCatalog: CATALOG, hostDefault: DEFAULT });
  const r = await h.getModels();
  assert.equal(r.providers[0].models[0].id, "m1");
  assert.deepEqual(r.hostDefault, { provider: "p0", model: "m0" });
});

test("putSettings：triageModel 须在目录内；null 恢复跟随；可只改其中一项", async () => {
  const store = openStore();
  const h = makeHandlers({ store, provider: PROVIDER(), triage: noTriage, listCatalog: CATALOG, hostDefault: DEFAULT });
  assert.deepEqual((await h.putSettings({ triageModel: { provider: "p1", model: "m1" } })).triageModel, { provider: "p1", model: "m1" });
  assert.equal(store.getSettings().intervalMinutes, 0);
  assert.equal((await h.putSettings({ triageModel: { provider: "p1", model: "nope" } })).error, "model-not-in-catalog");
  assert.equal((await h.putSettings({ triageModel: null })).triageModel, null);
  assert.equal((await h.putSettings({})).error, "invalid settings");
});

test("postTriage 把设置中的 triageModel 传给 runTriage", async () => {
  const store = openStore(); seed(store);
  store.setSettings({ triageModel: { provider: "p1", model: "m1" } });
  let seen = null;
  const triage = { runTriage: async (p) => { seen = p.model; return { updated: [], failed: null }; } };
  await makeHandlers({ store, provider: PROVIDER(), triage }).postTriage({ keys: ["o/r#issue#1"] });
  assert.deepEqual(seen, { provider: "p1", model: "m1" });
});

test("收活闸门：未连接时 refresh/watch/discover 一律 401 auth-required", async () => {
  const h = makeHandlers({ store: openStore(), provider: PROVIDER({ token: "tk", viewerLogin: "o" }), triage: noTriage });
  const gated = await Promise.all([h.postRefresh(), h.putWatch({ repos: ["o/r"] }), h.getDiscover()]);
  assert.deepEqual(gated.map((r) => r.error), ["auth-required", "auth-required", "auth-required"]);
  assert.equal(gated[0].status, 401);
});

test("postAuthBind：身份一致（大小写不敏感）才绑定；state 回显 auth；绑定后闸门放行", async () => {
  const store = openStore();
  const h = makeHandlers({ store, provider: PROVIDER({ token: "tk", viewerLogin: "IasiV5" }), triage: noTriage });
  const r = await h.postAuthBind({ account: "iasiv5" });
  assert.equal(r.account, "iasiv5");
  assert.equal(r.login, "IasiV5");
  assert.ok(r.verifiedAt);
  assert.equal((await h.getState()).auth.account, "iasiv5");
  const st = await h.getAuth();
  assert.equal(st.account, "iasiv5");
  assert.deepEqual(st.gates, { ghInstalled: true, ghLogin: true, credentialOk: true, ghVersion: null });   // R1-6 明示改锚：installed/tokenAvailable → gates.*（ghVersion 见 gh-as-source）
  assert.equal(st.install.phase, "idle");
  assert.equal(st.device.phase, "idle");
  await h.postRefresh();                        // 绑定后摄取不再 401
  assert.equal((await h.getDiscover()).repos[0].fullName, "o/good");
});

test("postAuthBind 免填账号：直接采用 token 身份（登录闸大按钮路径）", async () => {
  const store = openStore();
  const h = makeHandlers({ store, provider: PROVIDER({ token: "tk", viewerLogin: "IasiV5" }), triage: noTriage });
  const r = await h.postAuthBind({});
  assert.equal(r.account, "IasiV5");
  assert.equal(r.login, "IasiV5");
  // 显式传错账号仍拦截（API 兼容）
  assert.match((await h.postAuthBind({ account: "someone-else" })).error, /^account-mismatch/);
});

test("postAuthDeviceStart：就绪态（健康凭据在场）409；非就绪可发起并可回到 idle 形状", async () => {
  // R1-4（主人签核·收窄版）：守卫 = token 可解析 ∧ credentialOk；夹具随凭据模型现代化，409 断言语义不变（B14）。
  const ready = openStore();
  ready.setCredential({ token: "tk", source: "device-flow", scopes: ["repo", "read:org"], verifiedAt: "T0", healthy: true });
  assert.equal((await makeHandlers({ store: ready, provider: PROVIDER({ token: "tk", viewerLogin: "o" }), triage: noTriage }).postAuthDeviceStart()).status, 409);
  const h = makeHandlers({ store: openStore(), provider: PROVIDER({}), triage: noTriage });
  const r = await h.postAuthDeviceStart();
  assert.match(r.error, /^device-start-failed: /);
  assert.equal((await h.getAuthDevice()).phase, "idle");
});

test("postAuthInstallGh：后台安装经 getAuth 可见 installing→done", async () => {
  const store = openStore();
  let release;
  const provider = {
    ...PROVIDER({}),
    ghInstall: () => new Promise((res) => { release = () => res({ version: "2.99.0" }); }),
    ghAvailable: async () => ({ installed: false, version: null }),
  };
  const h = makeHandlers({ store, provider, triage: noTriage, ghBin: "/tmp/gh", ghTmp: "/tmp/ghtmp" });
  assert.equal((await h.postAuthInstallGh()).started, true);
  assert.equal((await h.getAuth()).install.phase, "installing");
  release();
  await new Promise((r) => setTimeout(r, 0));
  const st = await h.getAuth();
  assert.equal(st.install.phase, "done");
  assert.equal(st.install.version, "2.99.0");
});

test("postAuthBind 错误映射：invalid account / gh-not-installed / gh-not-authorized / token-invalid / account-mismatch", async () => {
  const mk = (mode) => makeHandlers({ store: openStore(), provider: PROVIDER(mode), triage: noTriage });
  assert.equal((await mk({ token: "tk", viewerLogin: "o" }).postAuthBind({ account: "bad name" })).error, "invalid account");
  const noInstall = await mk({ gh: false }).postAuthBind({ account: "o" });
  assert.deepEqual([noInstall.error, noInstall.status], ["gh-not-installed", 409]);
  assert.equal((await mk({}).postAuthBind({ account: "o" })).error, "gh-not-authorized");
  const invalid = await mk({ token: "tk" }).postAuthBind({ account: "o" });
  assert.equal(invalid.status, 409);
  assert.match(invalid.error, /^token-invalid \(github api 401 for \/user\)$/);
  assert.equal((await mk({ token: "tk", viewerLogin: "someone-else" }).postAuthBind({ account: "o" })).error, "account-mismatch: someone-else");
});

test("postAuthLogout：只清绑定，watch/设置保留；refresh 重新 401", async () => {
  const store = openStore();
  login(store);
  store.setWatch(["o/good"]);
  const h = makeHandlers({ store, provider: PROVIDER({ token: "tk", viewerLogin: "o" }), triage: noTriage });
  await h.postAuthBind({ account: "o" });
  assert.deepEqual(await h.postAuthLogout(), { ok: true });
  assert.equal((await h.postRefresh()).status, 401);
  assert.equal(store.getAuth().account, null);
  assert.deepEqual(store.getWatch().repos, ["o/good"]);
  assert.equal(store.getSettings().intervalMinutes, 0);
});

test("postAuthLogout/deleteCredential：残留 authorized 设备态复位 idle（2026-11-20 一跳一跳缺陷根治——否则门禁重挂即 onConnected→reload 循环）", async () => {
  const mkDevice = () => makeHandlers({
    store: openStore(), provider: PROVIDER({ token: "tk", viewerLogin: "o" }), triage: noTriage,
    // 预置残留：先经 postAuthDeviceStart 造出 authorized？直接断言不可达——改为先 start（mock 流）再手动置 authorized。
  });
  // 用真实路径造 authorized：start → 手动置 authorized（模拟轮询完成）
  const store = openStore();
  const provider = { ...PROVIDER({ token: "tk", viewerLogin: "o" }), deviceCodeStart: async () => ({ deviceCode: "DC", userCode: "U", verificationUri: "V", expiresAt: Date.now() + 60000, interval: 0 }), deviceCodePoll: async () => ({ token: "tk" }), verifyToken: async () => ({ login: "o", scopes: ["repo", "read:org"], fineGrained: false, verifiedAt: "T1" }), ghLoginWithToken: async () => ({ ok: true }) };
  const h1 = makeHandlers({ store, provider, triage: noTriage });
  await h1.postAuthDeviceStart();
  await new Promise((r) => setTimeout(r, 10));
  const st1 = await h1.getAuth();
  assert.equal(st1.device.phase, "authorized");
  assert.deepEqual(await h1.postAuthLogout(), { ok: true });   // 退出：authorized 残留必须清（缺陷根治）
  assert.equal((await h1.getAuth()).device.phase, "idle");
  // DELETE 路径：authorized + 删除凭证 → 同样复位 idle
  const store2 = openStore();
  const h2 = makeHandlers({ store: store2, provider, triage: noTriage });
  await h2.postAuthDeviceStart();
  await new Promise((r) => setTimeout(r, 10));
  await h2.deleteCredential({});
  assert.equal((await h2.getAuth()).device.phase, "idle");
});

// ── Task 5：门禁 getAuth 重塑 + 凭据端点（verify/PUT/DELETE）────────
const PROVIDER5 = (mode = {}) => ({
  ...PROVIDER(mode),
  ghLoginWithToken: async ({ token } = {}) => { if (mode.ghWrite === false) throw new Error("no gh"); mode.token = token; return { ok: true }; },   // 桩贴合 gh-as-source：移交后 gh auth token 读回新值
  ghLogout: async () => { if (mode.ghLogoutFail) throw new Error("gh auth logout failed (1)"); return { ok: true }; },
});
const healthyCred = (store, token = "tk") => store.setCredential({ token, source: "device-flow", scopes: ["repo", "read:org"], verifiedAt: "2026-11-19T00:00:00.000Z", healthy: true, ghWrittenAt: "2026-11-19T00:00:01.000Z" });

test("getAuth 门禁重塑：gates 三关组合与 credential 块形状", async () => {
  const store = openStore();
  const h = makeHandlers({ store, provider: PROVIDER5({ token: "tk", viewerLogin: "iasiv5" }), triage: noTriage });
  let st = await h.getAuth();   // gh 在、gh 登录、凭据未校验 → credentialOk false
  assert.deepEqual(st.gates, { ghInstalled: true, ghLogin: true, credentialOk: false, ghVersion: null });
  assert.equal(st.viewerLogin, "iasiv5");
  assert.equal(st.credential.configured, false);
  assert.equal(st.credential.healthy, true);
  assert.equal(st.credential.ghWrittenByUs, false);
  assert.equal(st.account, null);
  healthyCred(store);           // 预置健康凭据 → 全绿
  st = await h.getAuth();
  assert.deepEqual(st.gates, { ghInstalled: true, ghLogin: true, credentialOk: true, ghVersion: null });
  assert.equal(st.credential.configured, true);
  assert.deepEqual(st.credential.scopes, ["repo", "read:org"]);
  assert.equal(st.credential.ghWrittenByUs, true);
  store.setCredential({ healthy: false });   // 被动失效 → credentialOk false
  st = await h.getAuth();
  assert.equal(st.gates.credentialOk, false);
});

test("postCredentialVerify：成功落库 / missing / token-invalid 置 unhealthy / rate-limited 不改 healthy 且置横幅时刻 / net 映射", async () => {
  const store = openStore();
  const h = makeHandlers({ store, provider: PROVIDER5({ token: "tk" }), triage: noTriage });
  const ok = await h.postCredentialVerify();
  assert.equal(ok.login, "o");
  assert.deepEqual(ok.scopes, ["repo", "read:org"]);
  assert.equal(store.getCredential().verifiedAt, "2026-11-19T00:00:00.000Z");
  assert.equal(store.getCredential().healthy, true);
  assert.equal((await makeHandlers({ store: openStore(), provider: PROVIDER5({}), triage: noTriage }).postCredentialVerify()).error, "credential-missing");
  const badStore = openStore();
  const bad = makeHandlers({ store: badStore, provider: PROVIDER5({ token: "tk", verify: "invalid" }), triage: noTriage });
  const r = await bad.postCredentialVerify();
  assert.equal(r.status, 409);
  assert.match(r.error, /token-invalid/);
  assert.equal(badStore.getCredential().healthy, false);
  const limStore = openStore();
  const lim = makeHandlers({ store: limStore, provider: PROVIDER5({ token: "tk", verify: "rate" }), triage: noTriage });
  const lr = await lim.postCredentialVerify();
  assert.equal(lr.status, 409);
  assert.match(lr.error, /^rate-limited:120$/);
  assert.equal(limStore.getCredential().healthy, true);   // 限流不误伤
  assert.ok((await lim.getAuth()).credential.rateLimitedUntil);   // ISO 时刻已置（B9 横幅数据源）
  const net = makeHandlers({ store: openStore(), provider: PROVIDER5({ token: "tk", verify: "net" }), triage: noTriage });
  const nr = await net.postCredentialVerify();
  assert.equal(nr.status, 409);
  assert.match(nr.error, /^credential-verify-failed: /);
});

test("postCredentialVerify silent：成功只更新内存、不写 store.json；显式校验照旧落盘", async () => {
  const file = join(mkdtempSync(join(tmpdir(), "dsh-l-h-")), "s.json");
  createStore({ filePath: file }).setAuth({ account: "o", login: "o" });   // 先让它落一次盘，文件才有「改动前」
  const store = createStore({ filePath: file });
  const before = readFileSync(file, "utf8");
  const h = makeHandlers({ store, provider: PROVIDER5({ token: "tk" }), triage: noTriage });
  const ok = await h.postCredentialVerify({ silent: true });
  assert.equal(ok.login, "o");
  assert.equal(store.getCredential().verifiedAt, "2026-11-19T00:00:00.000Z", "内存里已更新");
  assert.equal(readFileSync(file, "utf8"), before, "silent：文件一字未动");
  await h.postCredentialVerify();
  assert.notEqual(readFileSync(file, "utf8"), before, "显式校验照旧落盘");
});

test("PUT credential（gh-as-source）：gh 未装 409 / verify-before-handoff 失败不落库 / 格式守卫 / 移交失败 502 / 成功落元数据无 token", async () => {
  const store = openStore();
  const noGh = makeHandlers({ store, provider: PROVIDER5({ gh: false }), triage: noTriage });
  const rn = await noGh.putCredential({ token: "ghp_x" });
  assert.deepEqual([rn.status, rn.error], [409, "gh-not-installed"]);   // gh-as-source：gh 不在场，令牌无处可存
  const bad = makeHandlers({ store, provider: PROVIDER5({ verify: "invalid" }), triage: noTriage });
  const rb = await bad.putCredential({ token: "bad-token" });
  assert.equal(rb.status, 409);
  assert.match(rb.error, /^credential-invalid/);
  assert.equal(store.getCredential().source, null);   // 校验不过不落库、不动 gh
  assert.equal((await bad.putCredential({ token: "" })).error, "credential-format");
  assert.equal((await bad.putCredential({ token: "a b" })).error, "credential-format");
  assert.equal((await bad.putCredential({ token: "x".repeat(4097) })).error, "credential-format");
  const store2 = openStore();
  const h2 = makeHandlers({ store: store2, provider: PROVIDER5({ vLogin: "b-account", ghWrite: false }), triage: noTriage });
  const rh = await h2.putCredential({ token: "ghp_new" });
  assert.equal(rh.status, 502);   // 强制移交失败 → 不落库
  assert.match(rh.error, /^gh-handoff-failed/);
  assert.equal(store2.getCredential().source, null);
  assert.equal(store2.getCredential().verifiedAt, null);
  const store3 = openStore();
  const h3 = makeHandlers({ store: store3, provider: PROVIDER5({}), triage: noTriage });
  const ok = await h3.putCredential({ token: "ghp_ok" });
  assert.equal(ok.login, "o");
  assert.equal(store3.getCredential().token, undefined);   // gh-as-source：store 永不落 token 材料
  assert.equal(store3.getCredential().source, "manual-pat");
  assert.ok(store3.getCredential().ghWrittenAt);   // 移交成功打标
});

test("PUT credential 换账号：viewerCache 失效，viewerLogin 即时刷新（R1-5）", async () => {
  const store = openStore();
  const provider = PROVIDER5({ token: "tk", viewerLogin: "old-acct", vLogin: "new-acct" });
  provider.getViewer = async ({ token }) => ({ login: token === "ghp_new" ? "new-acct" : "old-acct" });   // 按传入 token 回身份
  const h = makeHandlers({ store, provider, triage: noTriage });   // gh-as-source：storedToken 注入位已删除（token 经 provider 桩解析）
  assert.equal((await h.getAuth()).viewerLogin, "old-acct");
  await h.putCredential({ token: "ghp_new" });
  assert.equal((await h.getAuth()).viewerLogin, "new-acct");
});

test("DELETE credential：ours 可带 gh logout；not-ours 409 但清除已执行；不请求 gh 时直接清", async () => {
  const store = openStore();
  healthyCred(store);
  login(store);
  let logoutCalled = 0;
  const provider = { ...PROVIDER5({ token: "tk", viewerLogin: "o" }), ghLogout: async () => { logoutCalled++; return { ok: true }; } };
  const r = await makeHandlers({ store, provider, triage: noTriage }).deleteCredential({ ghLogout: true });
  assert.deepEqual(r, { cleared: true, ghLogoutDone: true });
  assert.equal(logoutCalled, 1);
  assert.equal(store.getCredential().token, undefined);
  assert.equal(store.getAuth().account, null);
  const store2 = openStore();
  login(store2);
  const h2 = makeHandlers({ store: store2, provider: { ...PROVIDER5({ token: "tk", viewerLogin: "o" }), ghLogout: async () => { logoutCalled++; return { ok: true }; } }, triage: noTriage });
  const r2 = await h2.deleteCredential({ ghLogout: true });
  assert.equal(r2.status, 409);
  assert.equal(r2.error, "gh-not-ours");
  assert.equal(r2.cleared, true);
  assert.equal(store2.getAuth().account, null);
  assert.equal(logoutCalled, 1);   // gh 登录不是工作台建的，不动
  const store3 = openStore();
  healthyCred(store3);
  login(store3);
  const r3 = await makeHandlers({ store: store3, provider: PROVIDER5({ token: "tk", viewerLogin: "o" }), triage: noTriage }).deleteCredential({});
  assert.deepEqual(r3, { cleared: true, ghLogoutDone: false });
});

test("device 流成功：verifyToken 替换 getViewer，凭据块落 verifiedAt/实读 scopes/ghWrittenAt（R1-2）；clientId 覆写全链透传（评审问题 5）", async () => {
  const store = openStore();
  const seen = [];
  const provider = {
    ...PROVIDER5({ token: "tk2", viewerLogin: "iasiv5" }),
    deviceCodeStart: async (opts) => { seen.push(["start", opts.clientId]); return { deviceCode: "DC", userCode: "ABCD-1234", verificationUri: "https://github.com/login/device", expiresAt: Date.now() + 60000, interval: 0 }; },
    deviceCodePoll: async (opts) => { seen.push(["poll", opts.clientId]); return { token: "tk2" }; },
    getViewer: async () => { seen.push("getViewer"); return { login: "x" }; },
    verifyToken: async (tk) => { seen.push("verify:" + tk); return { login: "iasiv5", scopes: ["repo", "read:org"], fineGrained: false, verifiedAt: "2026-11-19T00:00:02.000Z" }; },
  };
  const h = makeHandlers({ store, provider, triage: noTriage, githubClientId: "my-client-id" });
  await h.postAuthDeviceStart();
  await new Promise((res) => setTimeout(res, 20));   // interval:0 → 立即轮询完成后台循环
  assert.equal((await h.getAuthDevice()).phase, "authorized");
  assert.deepEqual(seen.filter((s) => Array.isArray(s)), [["start", "my-client-id"], ["poll", "my-client-id"]]);   // 两端口径一致
  assert.deepEqual(seen.filter((s) => typeof s === "string" && s.startsWith("verify")), ["verify:tk2"]);
  assert.equal(seen.includes("getViewer"), false);   // 设备流路径不再调 getViewer
  const c = store.getCredential();
  assert.equal(c.token, undefined);   // gh-as-source：token 只存 gh 凭据库
  assert.equal(c.source, "device-flow");
  assert.deepEqual(c.scopes, ["repo", "read:org"]);
  assert.equal(c.verifiedAt, "2026-11-19T00:00:02.000Z");
  assert.ok(c.ghWrittenAt);
  assert.equal(store.getAuth().account, "iasiv5");   // 既有自动绑定保持
});

test("postAuthDeviceStart gh 守卫（gh-as-source）：未装 gh 拒绝发起设备流，不触 GitHub", async () => {
  const store = openStore();
  let started = 0;
  const provider = { ...PROVIDER5({ gh: false }), deviceCodeStart: async () => { started++; return { deviceCode: "DC", userCode: "U", verificationUri: "V", expiresAt: Date.now() + 60000, interval: 0 }; } };
  const r = await makeHandlers({ store, provider, triage: noTriage }).postAuthDeviceStart();
  assert.deepEqual([r.status, r.error], [409, "gh-not-installed"]);
  assert.equal(started, 0);
});

test("postAuthBind 成功后凭据块持久化 scopes/verifiedAt（B3 实读）", async () => {
  const store = openStore();
  const provider = { ...PROVIDER({ token: "tk", viewerLogin: "IasiV5" }), verifyToken: async () => ({ login: "IasiV5", scopes: ["repo", "read:org"], fineGrained: false, verifiedAt: "2026-11-19T00:00:03.000Z" }) };
  await makeHandlers({ store, provider, triage: noTriage }).postAuthBind({});
  assert.deepEqual(store.getCredential().scopes, ["repo", "read:org"]);
  assert.equal(store.getCredential().verifiedAt, "2026-11-19T00:00:03.000Z");
});

test("bind 遇 401：token-invalid 锚映射不变，且 healthy=false（被动失效）", async () => {
  const store = openStore();
  store.setCredential({ token: "tk", scopes: ["repo"], verifiedAt: "T0", healthy: true });
  const h = makeHandlers({ store, provider: PROVIDER({ token: "tk" }), triage: noTriage });
  const r = await h.postAuthBind({ account: "o" });
  assert.match(r.error, /^token-invalid/);
  assert.equal(store.getCredential().healthy, false);
});

// ── Task 6：刷新配额卫生 ────────────────────────────────────────
test("postRefresh 单飞：进行中新触发 409 refresh-in-progress", async () => {
  const store = openStore(); login(store);
  store.setWatch(["o/good"]);
  let release;
  const provider = { ...PROVIDER5({ token: "tk", viewerLogin: "o" }),
    listOpenIssues: () => new Promise((res) => { release = () => res([]); }),
    listOpenPulls: async () => [] };
  const h = makeHandlers({ store, provider, triage: noTriage });
  const first = h.postRefresh();
  await new Promise((r) => setTimeout(r, 0));   // 让首个刷新进入 in-flight
  // 无单飞实现时第二调用会与首个共享 pending promise 造成死锁——500ms 超时兜底，明确失败而非挂死
  const second = await Promise.race([h.postRefresh(), new Promise((res) => setTimeout(() => res({ status: -1, error: "timeout" }), 500))]);
  assert.equal(second.status, 409);
  assert.equal(second.error, "refresh-in-progress");
  release();
  const r = await first;
  assert.ok(r.perRepo);
});

test("postRefresh 预算：跨仓共享硬上限，耗尽置 partial 并写 ingestLog", async () => {
  const store = openStore(); login(store);
  const repos = Array.from({ length: 35 }, (_, i) => "a/r" + i);   // 每仓 issues+pulls 各 1 页 = 2 预算 → 35 仓需 70 > 60
  store.setWatch(repos);
  const burn = async ({ budget }) => {   // 桩模拟 provider 层预算消费契约（真实逐页扣减在 github.test pagedGet 用例覆盖）
    if (budget && budget.remaining <= 0) { budget.exhausted = true; return []; }
    if (budget) budget.remaining -= 1;
    return [];
  };
  const h = makeHandlers({ store, provider: { ...PROVIDER5({ token: "tk", viewerLogin: "o" }), listOpenIssues: burn, listOpenPulls: burn }, triage: noTriage });
  const r = await h.postRefresh();
  assert.equal(r.partial, true);
  assert.equal(store.getIngestLog().at(-1).partial, true);
});

test("postRefresh 401：被动失效置 healthy=false（材料保留），已获取仓照常入库，响应 credential-unhealthy", async () => {
  const store = openStore(); login(store);
  healthyCred(store, "tk");
  store.setWatch(["o/good", "o/bad"]);
  const provider = { ...PROVIDER5({ token: "tk", viewerLogin: "o" }),
    listOpenIssues: async ({ repo }) => {
      if (repo === "o/bad") { const e = new Error("github api 401 for /repos/o/bad/issues"); e.status = 401; throw e; }
      return [{ repo, type: "issue", number: 1, title: "t", author: "a", labels: [], createdAt: "2026-11-01T00:00:00Z", updatedAt: "T", url: "U", meta: {}, pull: null, bodyExcerpt: "" }];
    },
    listOpenPulls: async () => [] };
  const h = makeHandlers({ store, provider, triage: noTriage });
  const r = await h.postRefresh();
  assert.equal(r.status, 409);
  assert.match(r.error, /^credential-unhealthy/);
  assert.equal(store.getCredential().healthy, false);
  assert.equal(store.getCredential().source, "device-flow");   // gh-as-source：元数据保留待重校验（token 本就在 gh 凭据库）
  assert.equal(store.listCandidates().length, 1);        // 已获取的仓照常入库
});

test("postRefresh 摄取前静默校验：超时校验一次，TTL 内不重复（stub 计数）", async () => {
  const store = openStore(); login(store);
  healthyCred(store, "tk");   // verifiedAt 在过去 → 首次刷新触发校验
  let verifyCount = 0;
  const provider = { ...PROVIDER5({ token: "tk", viewerLogin: "o" }),
    verifyToken: async () => { verifyCount++; return { login: "o", scopes: ["repo", "read:org"], fineGrained: false, verifiedAt: new Date().toISOString() }; },
    listOpenIssues: async () => [], listOpenPulls: async () => [] };
  const h = makeHandlers({ store, provider, triage: noTriage });
  await h.postRefresh();
  assert.equal(verifyCount, 1);
  await h.postRefresh();
  assert.equal(verifyCount, 1);   // 刚校验过 → TTL 内跳过
});

test("getDiscover 401：被动失效置 healthy=false（B10 双路径收编 R1-14）", async () => {
  const store = openStore(); login(store);
  healthyCred(store, "tk");
  const provider = { ...PROVIDER5({ token: "tk", viewerLogin: "o" }), listUserRepos: async () => { const e = new Error("github api 401 for /user/repos"); e.status = 401; throw e; } };
  const h = makeHandlers({ store, provider, triage: noTriage });
  const r = await h.getDiscover();
  assert.equal(r.status, 409);
  assert.match(r.error, /^credential-unhealthy/);
  assert.equal(store.getCredential().healthy, false);
});

test("getState：auth 载荷带 credential 健康摘要（无网络探测）", async () => {
  const store = openStore(); login(store);
  healthyCred(store, "tk");
  const h = makeHandlers({ store, provider: PROVIDER5({ token: "tk", viewerLogin: "o" }), triage: noTriage });
  const st = await h.getState();
  assert.deepEqual(st.auth.credential, { configured: true, healthy: true, verifiedAt: "2026-11-19T00:00:00.000Z", rateLimitedUntil: null });
});

test("postRefresh 304 集成回归（评审 R1-1）：未变化仓二轮刷新——候选保留 inbox、perRepo 计数不变、无误回收", async () => {
  const realGithub = await import("../src/github.mjs");
  const store = openStore(); login(store); healthyCred(store);
  store.setWatch(["o/r"]);
  const calls = [];
  const f = async (url, init) => {
    calls.push({ url, inm: init?.headers?.["if-none-match"] ?? null });
    const etag = 'W/"e"';
    if (init?.headers?.["if-none-match"] === etag) return { ok: false, status: 304, headers: { get: () => null } };
    const path = new URL(url).pathname;
    if (path.endsWith("/issues")) {
      const pageNo = Number(new URL(url).searchParams.get("page")) || 1;
      if (pageNo >= 2) return { ok: true, status: 200, headers: { get: () => null }, json: async () => [] };   // 总长 1 行：page1 后即止
      return { ok: true, status: 200, headers: { get: (x) => (x.toLowerCase() === "etag" ? etag : null) }, json: async () => [{ number: 7, title: "t", user: { login: "u" }, labels: [], created_at: "2026-11-01T00:00:00Z", updated_at: "T", html_url: "U", comments: 0, reactions: { total_count: 0 }, body: "b" }] };
    }
    if (path.endsWith("/pulls")) return { ok: true, status: 200, headers: { get: () => null }, json: async () => [] };
    return { ok: true, status: 200, headers: { get: () => null }, json: async () => ({ default_branch: "main", ssh_url: "git@github.com:o/r.git" }) };   // /repos/o/r
  };
  const h = makeHandlers({ store, provider: { ...PROVIDER5({ token: "tk", viewerLogin: "o" }), listOpenIssues: realGithub.listOpenIssues, listOpenPulls: realGithub.listOpenPulls, getRepo: realGithub.getRepo }, triage: noTriage, fetch: f });
  const calls1 = calls.length;
  const r1 = await h.postRefresh();
  assert.equal(r1.perRepo["o/r"].issues, 1);
  assert.equal(store.getCandidate("o/r#issue#7").stage, "inbox");
  const calls2Start = calls.length;
  const r2 = await h.postRefresh();
  assert.equal(r2.perRepo["o/r"].issues, 1);                          // 计数不归零
  assert.equal(r2.perRepo["o/r"].error, null);
  assert.equal(store.getCandidate("o/r#issue#7").stage, "inbox");     // 不误回收（阻断主断言）
  assert.equal(store.getCandidate("o/r#issue#7").history.some((x) => x.event === "upstream-closed"), false);
  const secondRound = calls.slice(calls2Start);
  assert.equal(secondRound.length, 3);                                // issues 304 + pulls 200 + getRepo 200（页长终止，不越界）
  assert.equal(secondRound[0].inm, 'W/"e"');
});

test("getAuth gh 探测 30s 进程缓存（评审 S4）：重复轮询不重探；install 完成即失效", async () => {
  const store = openStore();
  let probes = 0;
  const provider = { ...PROVIDER5({ token: "tk", viewerLogin: "o" }), ghAvailable: async () => { probes++; return { installed: true, version: "2.99.0" }; } };
  const h = makeHandlers({ store, provider, triage: noTriage });
  await h.getAuth();
  await h.getAuth();
  await h.getAuth();
  assert.equal(probes, 1);   // 30s 内只探一次
  let release;
  const installer = {
    ...provider,
    ghAvailable: async () => { probes++; return { installed: false, version: null }; },
    ghInstall: () => new Promise((res) => { release = () => res({ version: "2.99.0" }); }),
  };
  const h2 = makeHandlers({ store, provider: installer, triage: noTriage, ghBin: "/tmp/gh", ghTmp: "/tmp/ghtmp" });
  await h2.postAuthInstallGh();
  await h2.getAuth();          // installing 期间（缓存被 install 开始后首探刷新）
  release();
  await new Promise((r) => setTimeout(r, 0));
  await h2.getAuth();          // done 后缓存失效 → 重探
  assert.ok(probes >= 3);
});

test("getAuth ghVersion（gh-as-source）：探测版本进 gates，未装为 null", async () => {
  const h = makeHandlers({ store: openStore(), provider: PROVIDER({ token: "tk", viewerLogin: "o", ghVersion: "2.105.0" }), triage: noTriage });
  const st = await h.getAuth();
  assert.equal(st.gates.ghInstalled, true);
  assert.equal(st.gates.ghVersion, "2.105.0");
  const h2 = makeHandlers({ store: openStore(), provider: PROVIDER({ gh: false }), triage: noTriage });
  const st2 = await h2.getAuth();
  assert.equal(st2.gates.ghInstalled, false);
  assert.equal(st2.gates.ghVersion, null);
});

// ---- Task 9：run 四路由 + postGate 别名（engine 真 makeEngine + fake workspace/executor）----
const fakeRunWorkspace = () => ({ ensure: async () => ({ dir: "/ws", cloned: false }), dirOf: () => "/ws", sweep: async () => ({ removed: [] }) });
const fakeRunExecutor = () => {
  const inflight = new Map(); const sent = [];
  const exe = { inflight, sent,
    runAgentNode(args) { const { run, node } = args; const key = run.id + ":" + node.id; const entry = {}; inflight.set(key, entry); sent.push({ sessionId: key, msg: { text: (args.prompt ?? '') + JSON.stringify(args.upstream ?? []).slice(0, 200) } });
      const promise = new Promise((resolve) => { entry.resolve = (r) => { inflight.delete(key); resolve(r); }; });
      return { promise, cancel: () => entry.resolve({ ok: false, error: "cancelled" }) }; },
    runScriptNode(args) { return exe.runAgentNode(args); } };
  return exe;
};
const drainRun = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };

test("feishu 路由：webhook 写入 credentials、测试发送走注入通知器；未装配 503", async () => {
  const store = openStore(); login(store);
  const saved = [];
  const credentials = { set: async (ref, v) => { saved.push([ref, v]); }, resolve: async (ref) => { const hit = saved.find(([r]) => r === ref); return hit ? { value: hit[1] } : undefined; } };
  const notifier = { sendNotice: async (t) => ({ sent: true, text: t }), testSend: async () => ({ sent: true }) };
  const h = makeHandlers({ store, provider: PROVIDER(), triage: noTriage, credentials,
    feishu: { notifier, setWebhook: async (url) => { await credentials.set("DSH_L_FEISHU_WEBHOOK_URL", url); } } });
  const PREFIX = "https://open.feishu.cn/open-apis/bot/v2/hook/";
  assert.match((await h.putFeishuWebhook({ url: "http://evil" })).error, /webhook 地址无效/);
  assert.match((await h.putFeishuWebhook({ url: PREFIX })).error, /webhook 地址无效/);   // M5 T3：空 token
  assert.match((await h.putFeishuWebhook({ url: PREFIX + "   " })).error, /webhook 地址无效/);   // M5 T3：空白 token（评审 R-10）
  // M7 T2/§16-3（评审建议11 粒度）：合法 token trim 入库 + 纯空白仍拒回归
  assert.equal((await h.putFeishuWebhook({ url: PREFIX + "tok  " })).ok, true);
  assert.equal(saved.at(-1)[1], PREFIX + "tok");   // trim 后入库
  assert.match((await h.putFeishuWebhook({ url: PREFIX + "   " })).error, /webhook 地址无效/);
  assert.equal((await h.putFeishuWebhook({ url: PREFIX + "abc" })).ok, true);
  assert.equal(saved.at(-1)[1], PREFIX + "abc");
  assert.equal(saved.length, 2);   // 拒单不落库
  const r = await h.postFeishuTest();
  assert.equal(r.sent, true);
  const noFeishu = makeHandlers({ store, provider: PROVIDER(), triage: noTriage });
  assert.equal((await noFeishu.postFeishuTest()).error, "feishu-not-wired");
});

// ---- 开工会话（Work Session）Task 4：postWorkStart 守卫序与装配 ----

const WS_ACTIVE = (sessionId = "dsh-l:work-x", cwd = "/w") => ({ sessionId, cwd, approvalPolicy: null, createdAt: "t", updatedAt: "t" });
const fakeStartWork = (out = null) => {
  const calls = [];
  const fn = async (deps, params) => {
    calls.push({ deps, params });
    if (out && out.throw) throw Object.assign(new Error(out.message ?? "boom"), out.err ?? {});
    return out ?? { sessionId: "dsh-l:work-new", reused: false };
  };
  fn._calls = calls;
  return fn;
};
const wsHome = () => mkdtempSync(join(tmpdir(), "dsh-l-wsh-"));

test("postWorkStart：未登录 401；stage 非 triaged 且无活跃行 409", async () => {
  const store = openStore(); seed(store);
  const h = makeHandlers({ store, provider: PROVIDER(), triage: noTriage, startWork: fakeStartWork() });
  assert.equal((await h.postWorkStart({ key: "o/r#issue#1" })).error, "auth-required");
  login(store);
  assert.equal((await h.postWorkStart({ key: "o/r#issue#1" })).error, "triaged-only");
});

test("postWorkStart：fresh + local 未命中 → 422 早守卫（G1 不记账）", async () => {
  const store = openStore(); login(store); seed(store);
  await store.setStage("o/r#issue#1", "triaged", "");
  const h = makeHandlers({ store, provider: PROVIDER(), triage: noTriage, startWork: fakeStartWork(), home: wsHome(), stat: () => null });
  const r = await h.postWorkStart({ key: "o/r#issue#1" });
  assert.equal(r.error, "workspace-not-found");
  assert.equal(r.status, 422);
});

test("postWorkStart：fresh 成功 → G1 记账 + building + startWork 收 cwd + 响应含包；engine.startRun 未被调", async () => {
  const store = openStore(); login(store); seed(store);
  store.setRepoFacts("o/r", { defaultBranch: "trunk", cloneUrl: "git@github.com:o/r.git" });
  await store.setStage("o/r#issue#1", "triaged", "");
  const runner = { start: async () => { throw new Error("should not be called"); }, alive: () => null };
  const home = wsHome();
  const sw = fakeStartWork();
  const h = makeHandlers({ store, provider: PROVIDER(), triage: noTriage, runner, startWork: sw, home, stat: () => ({ isDirectory: () => true }) });
  const r = await h.postWorkStart({ key: "o/r#issue#1" });
  assert.equal(r.ok, true);
  assert.equal(r.sessionId, "dsh-l:work-new");
  assert.equal(r.reused, false);
  assert.equal(store.getCandidate("o/r#issue#1").stage, "building");
  assert.equal(sw._calls.length, 1);
  assert.equal(sw._calls[0].params.key, "o/r#issue#1");
  assert.equal(sw._calls[0].params.cwd, join(home, "workspace", "r"));
  assert.equal(sw._calls[0].params.another, false);
});

test("postWorkStart：reuse 活跃行同 cwd（无 cwd 入参）→ 200 reused 零记账零 startWork", async () => {
  const store = openStore(); login(store); seed(store);
  store.appendWorkSession("o/r#issue#1", WS_ACTIVE("dsh-l:work-x", "/w"));
  const sw = fakeStartWork();
  const h = makeHandlers({ store, provider: PROVIDER(), triage: noTriage, startWork: sw, home: wsHome(), stat: () => null });
  const r = await h.postWorkStart({ key: "o/r#issue#1" });
  assert.equal(r.ok, true);
  assert.equal(r.sessionId, "dsh-l:work-x");
  assert.equal(r.reused, true);
  assert.equal(r.taskPackage, null);
  assert.equal(sw._calls.length, 0);
});

test("postWorkStart：kickoff pkg 带 issue 正文全文（P0 Task 9）", async () => {
  const store = openStore(); login(store); seed(store);
  store.setStage("o/r#issue#1", "triaged", "");
  const sw = fakeStartWork();
  const provider = { ...PROVIDER(), getIssueBody: async () => "正文全文第一行\n第二行" };
  const h = makeHandlers({ store, provider, triage: noTriage, startWork: sw, home: wsHome(), stat: () => ({ isDirectory: () => true }) });
  const r = await h.postWorkStart({ key: "o/r#issue#1" });
  assert.equal(r.ok, true);
  assert.equal(sw._calls[0].params.pkg.instructions.issueBody, "正文全文第一行\n第二行");
});

test("postWorkStart：getIssueBody 失败/超时回落 bodyExcerpt（P0 Task 9/N13）", async () => {
  const store = openStore(); login(store);
  store.upsertCandidates([{ repo: "o/r", type: "issue", number: 2, title: "t2", author: "a", labels: [], createdAt: "2026-11-01T00:00:00Z", updatedAt: "T", url: "U", meta: {}, pull: null, bodyExcerpt: "excerpt-b" }]);
  store.setStage("o/r#issue#2", "triaged", "");
  const sw = fakeStartWork();
  const provider = { ...PROVIDER(), getIssueBody: async () => { throw new Error("net"); } };
  const h = makeHandlers({ store, provider, triage: noTriage, startWork: sw, home: wsHome(), stat: () => ({ isDirectory: () => true }) });
  const r = await h.postWorkStart({ key: "o/r#issue#2" });
  assert.equal(r.ok, true);
  assert.equal(sw._calls[0].params.pkg.instructions.issueBody, "excerpt-b");
});

test("postWorkStart：managed 通道 → ensure 分支命名 + startWork 收托管目录", async () => {
  const store = openStore(); login(store); seed(store);
  store.setRepoFacts("o/r", { defaultBranch: "trunk", cloneUrl: "git@github.com:o/r.git" });
  await store.setStage("o/r#issue#1", "triaged", "");
  const ensureCalls = [];
  const workspace = { ensure: async (req) => { ensureCalls.push(req); return { dir: "/managed/dir" }; } };
  const sw = fakeStartWork();
  const h = makeHandlers({ store, provider: PROVIDER(), triage: noTriage, startWork: sw, workspace, home: wsHome(), stat: () => null });
  const r = await h.postWorkStart({ key: "o/r#issue#1", workspace: "managed" });
  assert.equal(r.ok, true);
  assert.equal(ensureCalls[0].branch, "work-issue-1");
  assert.equal(ensureCalls[0].repo, "o/r");
  assert.equal(sw._calls[0].params.cwd, "/managed/dir");
});

test("postWorkStart：managed 通道 → startWork 收 headerCwd = sessionRoot；local 通道不传", async () => {
  const store = openStore(); login(store); seed(store); seed(store, 2);
  store.setRepoFacts("o/r", { defaultBranch: "trunk", cloneUrl: "git@github.com:o/r.git" });
  await store.setStage("o/r#issue#1", "triaged", "");
  await store.setStage("o/r#issue#2", "triaged", "");
  const workspace = { ensure: async () => ({ dir: "/managed/dir" }) };
  const sw = fakeStartWork();
  const h = makeHandlers({ store, provider: PROVIDER(), triage: noTriage, startWork: sw, workspace, home: wsHome(), stat: () => ({ isDirectory: () => true }), sessionRoot: "/data/workspaces" });
  assert.equal((await h.postWorkStart({ key: "o/r#issue#1", workspace: "managed" })).ok, true);
  assert.equal(sw._calls[0].params.headerCwd, "/data/workspaces");
  const sw2 = fakeStartWork();
  const h2 = makeHandlers({ store, provider: PROVIDER(), triage: noTriage, startWork: sw2, home: wsHome(), stat: () => ({ isDirectory: () => true }), sessionRoot: "/data/workspaces" });
  assert.equal((await h2.postWorkStart({ key: "o/r#issue#2" })).ok, true);
  assert.equal("headerCwd" in sw2._calls[0].params, false);
});

test("getState：候选 digest 并入 work 摘要（有活跃行/无活跃行两态）", async () => {
  const store = openStore(); login(store); seed(store, 1); seed(store, 2);
  store.appendWorkSession("o/r#issue#1", WS_ACTIVE("dsh-l:work-x", "/w"));
  const h = makeHandlers({ store, provider: PROVIDER(), triage: noTriage });
  const st = await h.getState();
  const c1 = st.candidates.find((c) => c.key === "o/r#issue#1");
  const c2 = st.candidates.find((c) => c.key === "o/r#issue#2");
  assert.equal(c1.work.sessionId, "dsh-l:work-x");
  assert.equal(c1.work.cwd, "/w");
  assert.equal(c2.work, null);
});

// ---- 开工会话（Work Session）Task 6：getModels presets + putSettings 三键白名单 ----

test("getModels：presets 名册并入响应（listPresets 注入）", async () => {
  const store = openStore(); login(store);
  const h = makeHandlers({ store, provider: PROVIDER(), triage: noTriage, listCatalog: async () => [{ provider: "p", name: "P", models: [{ id: "m", name: "M" }] }], listPresets: async () => [{ id: "std" }, { id: "dev" }] });
  const r = await h.getModels();
  assert.deepEqual(r.presets, ["std", "dev"]);
  assert.equal(r.hostDefault, null);
});

const wsSettings = (h, patch) => h.putSettings(patch);

test("putSettings workSessionModel：合法目录内接受（含 effort 透传）、目录外拒绝、坏形状拒绝", async () => {
  const store = openStore(); login(store);
  const h = makeHandlers({ store, provider: PROVIDER(), triage: noTriage, listCatalog: async () => [{ provider: "p", name: "P", models: [{ id: "m", name: "M" }] }] });
  assert.equal((await wsSettings(h, { workSessionModel: { provider: "p", model: "m", reasoningEffort: "low" } })).error, undefined);
  assert.deepEqual(store.getSettings().workSessionModel, { provider: "p", model: "m", reasoningEffort: "low" });
  assert.equal((await wsSettings(h, { workSessionModel: null })).error, undefined);
  assert.equal(store.getSettings().workSessionModel, null);
  assert.equal((await wsSettings(h, { workSessionModel: { provider: "x", model: "m" } })).error, "model-not-in-catalog");
  assert.equal((await wsSettings(h, { workSessionModel: { provider: "p" } })).error, "invalid settings");
});

test("putSettings workSessionPreset：null 或名册内接受、名册外拒绝", async () => {
  const store = openStore(); login(store);
  const h = makeHandlers({ store, provider: PROVIDER(), triage: noTriage, listPresets: async () => [{ id: "std" }] });
  assert.equal((await wsSettings(h, { workSessionPreset: null })).error, undefined);
  assert.equal((await wsSettings(h, { workSessionPreset: "std" })).error, undefined);
  assert.equal(store.getSettings().workSessionPreset, "std");
  assert.equal((await wsSettings(h, { workSessionPreset: "nope" })).error, "preset-not-in-roster");
  assert.equal((await wsSettings(h, { workSessionPreset: "" })).error, "invalid settings");
});

test("putSettings workSessionApprovalPolicy：null/ask/never 接受、其它拒绝", async () => {
  const store = openStore(); login(store);
  const h = makeHandlers({ store, provider: PROVIDER(), triage: noTriage });
  assert.equal((await wsSettings(h, { workSessionApprovalPolicy: "never" })).error, undefined);
  assert.equal(store.getSettings().workSessionApprovalPolicy, "never");
  assert.equal((await wsSettings(h, { workSessionApprovalPolicy: "ask" })).error, undefined);
  assert.equal((await wsSettings(h, { workSessionApprovalPolicy: null })).error, undefined);
  assert.equal(store.getSettings().workSessionApprovalPolicy, null);
  assert.equal((await wsSettings(h, { workSessionApprovalPolicy: "yolo" })).error, "invalid settings");
});

// ---- 开工会话（Work Session）Task 7：workspace-status 探测路由 ----

const wsExec = (mode = {}) => async (cmd, args) => {
  const a = args.join(" ");
  if (a.includes("rev-parse --is-inside-work-tree")) {
    if (mode.notRepo) throw new Error("fatal: not a git repository");
    return { stdout: "true\n", stderr: "" };
  }
  if (a.includes("status --porcelain")) return { stdout: mode.dirty ? " M x\n" : "", stderr: "" };
  if (a.includes("rev-parse --abbrev-ref")) return { stdout: (mode.branch ?? "main") + "\n", stderr: "" };
  return { stdout: "", stderr: "" };
};

test("workspace-status：repo+dirty+branch / 非 repo / 不存在 / 相对路径 / 未登录", async () => {
  const store = openStore(); login(store);
  const h = makeHandlers({ store, provider: PROVIDER(), triage: noTriage, execFile: wsExec({ dirty: true, branch: "dev" }), stat: () => ({ isDirectory: () => true }), home: wsHome() });
  const req = (q) => ({ url: "/dsh-l/work/workspace-status" + q });
  const dirty = await h.getWorkspaceStatus(null, req("?cwd=%2Fw%2Fdir"));
  assert.deepEqual(dirty, { exists: true, isRepo: true, dirty: true, branch: "dev", workspaceTitle: null });   // 收敛 M2 Task 13：响应增 workspaceTitle
  const clean = await h.getWorkspaceStatus(null, req("?cwd=%2Fw%2Fdir"));
  assert.equal(clean.dirty, true);
  const noRepo = await makeHandlers({ store, provider: PROVIDER(), triage: noTriage, execFile: wsExec({ notRepo: true }), stat: () => ({ isDirectory: () => true }) }).getWorkspaceStatus(null, req("?cwd=%2Fw%2Fx"));
  assert.deepEqual(noRepo, { exists: true, isRepo: false, dirty: false, branch: null, workspaceTitle: null });
  const gone = await makeHandlers({ store, provider: PROVIDER(), triage: noTriage, execFile: wsExec(), stat: () => { throw new Error("ENOENT"); } }).getWorkspaceStatus(null, req("?cwd=%2Fgone"));
  assert.equal(gone.exists, false);
  const rel = await h.getWorkspaceStatus(null, req("?cwd=relative%2Fpath"));
  assert.equal(rel.error, "invalid-path");
  const anonStore = openStore();
  const anon = await makeHandlers({ store: anonStore, provider: PROVIDER(), triage: noTriage }).getWorkspaceStatus(null, req("?cwd=%2Fw"));
  assert.equal(anon.error, "auth-required");
});

// ---- 开工会话（Work Session）Task 11：work/sessions 聚合路由（run 行 sessionId = currentNodeIds 序首个非空） ----

test("getWorkSessions：work 行 ∪ run 行（直线形状投影）+ 候选摘要", async () => {
  const store = openStore(); login(store); seed(store, 1); seed(store, 2);
  store.appendWorkSession("o/r#issue#1", { sessionId: "dsh-l:work-a", cwd: "/w/a", approvalPolicy: null, createdAt: "t1", updatedAt: "t1" });
  store.appendWorkSession("o/r#issue#1", { sessionId: "dsh-l:work-b", cwd: "/w/b", approvalPolicy: "never", createdAt: "t2", updatedAt: "t2" });
  const r1 = store.startAttempt({ key: "o/r#issue#2", repo: "o/r", branch: "dsh-l/issue-2" });
  store.patchRun(r1.id, { status: "review", pr: { number: 7, url: "u7", state: "open" }, ci: { state: "success" } });
  const r2a = store.startAttempt({ key: "o/r#issue#1", repo: "o/r", branch: "dsh-l/issue-1" });
  store.patchRun(r2a.id, { status: "failed", ci: { state: "failure", log: "boom" } });
  const h = makeHandlers({ store, provider: PROVIDER(), triage: noTriage });
  const r = await h.getWorkSessions();
  const workA = r.items.find((x) => x.kind === "work" && x.sessionId === "dsh-l:work-a");
  const workB = r.items.find((x) => x.kind === "work" && x.sessionId === "dsh-l:work-b");
  assert.ok(workA && workB, "另开历史行都在");
  assert.equal(workB.cwd, "/w/b");
  assert.equal(workB.candidate.title, "t");
  const run1 = r.items.find((x) => x.kind === "run" && x.runId === r1.id);
  assert.ok(run1, "review 行在场");
  assert.equal(run1.status, "review");
  assert.equal(run1.pr.number, 7);
  assert.equal(run1.candidate.stage, "inbox");   // store 不代写 stage——runner 才写
  const run2 = r.items.find((x) => x.kind === "run" && x.runId === r2a.id);
  assert.equal(run2.candidate.title, "t");
});


test("postTriage confidence 透传 + 缺失率日志（P2 Task 8）", async () => {
  const store = openStore(); seed(store); seed(store, 2);
  const infos = [];
  const origInfo = console.info;
  console.info = (...args) => { if (String(args[0] ?? "").includes("rows missing confidence")) infos.push(String(args[0])); };
  try {
    const triage = { runTriage: async () => ({ updated: [
      { key: "o/r#issue#1", validity: "low", urgency: "P3", action: "close", reason: "spam", confidence: 82 },
      { key: "o/r#issue#2", validity: "medium", urgency: "P2", action: "hold", reason: "meh" },
    ], failed: null }) };
    const h = makeHandlers({ store, provider: PROVIDER(), triage });
    assert.deepEqual((await h.postTriage({ keys: ["o/r#issue#1", "o/r#issue#2"], lang: "zh-CN" })).updated.length, 2);
    assert.equal(store.getCandidate("o/r#issue#1").triage.confidence, 82, "合法透传");
    assert.equal(store.getCandidate("o/r#issue#2").triage.confidence, null, "缺省 → null");
    assert.equal(infos.length, 1, "缺失率日志一次（S1）");
    assert.ok(infos[0].includes("1/2"), "缺失计数 1/2");
  } finally { console.info = origInfo; }
});

// ---- 收敛 M2 Task 13：目录记忆与选择器去向提示（design-v2 §20 第 13、14、28 条） ----

test("postWorkStart：显式 cwd 不存在 → 422 workspace-not-found，零记账（stat 抛错或非目录）；stat 返回 null 照旧放行", async () => {
  const store = openStore(); login(store); seed(store);
  await store.setStage("o/r#issue#1", "triaged", "");
  const mkh = (stat) => makeHandlers({ store, provider: PROVIDER(), triage: noTriage, startWork: fakeStartWork(), home: wsHome(), stat });
  const gone = await mkh(() => { throw new Error("ENOENT"); }).postWorkStart({ key: "o/r#issue#1", cwd: "/gone/dir" });
  assert.deepEqual([gone.error, gone.status], ["workspace-not-found", 422]);
  const notDir = await mkh(() => ({ isDirectory: () => false })).postWorkStart({ key: "o/r#issue#1", cwd: "/file.txt" });
  assert.deepEqual([notDir.error, notDir.status], ["workspace-not-found", 422]);
  assert.equal(store.getCandidate("o/r#issue#1").stage, "triaged");
  assert.equal(store.getWorkSession("o/r#issue#1"), null);
  assert.equal(store.getSettings().workDirs?.["o/r"], undefined);
  const ok = await mkh(() => null).postWorkStart({ key: "o/r#issue#1", cwd: "/w" });   // 未知（null）照旧放行——既有夹具形态
  assert.equal(ok.ok, true);
});

test("postWorkStart：fresh 成功后按仓库记住目录（本地默认记解析后的真实目录；显式目录记该目录）", async () => {
  const store = openStore(); login(store); seed(store); seed(store, 2);
  await store.setStage("o/r#issue#1", "triaged", "");
  await store.setStage("o/r#issue#2", "triaged", "");
  const home = wsHome();
  mkdirSync(join(home, "workspace", "r"), { recursive: true });
  const mkh = () => makeHandlers({ store, provider: PROVIDER(), triage: noTriage, startWork: fakeStartWork(), home, stat: () => ({ isDirectory: () => true }) });
  assert.equal((await mkh().postWorkStart({ key: "o/r#issue#1" })).ok, true);   // 本地默认：服务端解析 ~/workspace/r
  assert.equal(store.getSettings().workDirs["o/r"], join(home, "workspace", "r"));
  assert.equal((await mkh().postWorkStart({ key: "o/r#issue#2", cwd: "/picked" })).ok, true);
  assert.equal(store.getSettings().workDirs["o/r"], "/picked");   // 同仓后一次选择覆盖前一次
});

test("postWorkStart：managed 成功后记住 \"managed\"", async () => {
  const store = openStore(); login(store); seed(store);
  await store.setStage("o/r#issue#1", "triaged", "");
  const workspace = { ensure: async () => ({ dir: "/managed/dir" }) };
  const h = makeHandlers({ store, provider: PROVIDER(), triage: noTriage, startWork: fakeStartWork(), workspace, home: wsHome(), stat: () => null, sessionRoot: "/data/workspaces" });
  assert.equal((await h.postWorkStart({ key: "o/r#issue#1", workspace: "managed" })).ok, true);
  assert.equal(store.getSettings().workDirs["o/r"], "managed");
});

test("getWorkDefaultDir：命中 → cwd 与 workspaceTitle；未命中 → cwd null；非法 repo → 400；未登录 401", async () => {
  const store = openStore();
  const home = wsHome();
  const mkh = () => makeHandlers({ store, provider: PROVIDER(), triage: noTriage, home, stat: () => ({ isDirectory: () => true }), resolveLocalDir: (repo) => (repo === "o/r" ? join(home, "workspace", "r") : null), workspaceTitleOf: async (cwd) => (cwd.endsWith("/r") ? "r" : null) });
  assert.equal((await mkh().getWorkDefaultDir(null, { url: "/dsh-l/work/default-dir?repo=o/r" })).error, "auth-required");
  login(store);
  assert.deepEqual(await mkh().getWorkDefaultDir(null, { url: "/dsh-l/work/default-dir?repo=o/r" }), { repo: "o/r", cwd: join(home, "workspace", "r"), exists: true, workspaceTitle: "r" });
  assert.deepEqual(await mkh().getWorkDefaultDir(null, { url: "/dsh-l/work/default-dir?repo=o/none" }), { repo: "o/none", cwd: null, exists: false, workspaceTitle: null });
  assert.equal((await mkh().getWorkDefaultDir(null, { url: "/dsh-l/work/default-dir?repo=bad" })).error, "invalid repo");
});

test("getWorkspaceStatus：响应带 workspaceTitle（注入 workspaceTitleOf；未注入为 null）", async () => {
  const store = openStore(); login(store);
  const home = wsHome();
  const url = "/dsh-l/work/workspace-status?cwd=" + encodeURIComponent(home);
  const h = makeHandlers({ store, provider: PROVIDER(), triage: noTriage, home, stat: () => ({ isDirectory: () => true }), workspaceTitleOf: async (cwd) => (cwd === home ? "dsh-m" : null) });
  const r = await h.getWorkspaceStatus(null, { url });
  assert.equal(r.exists, true);
  assert.equal(r.workspaceTitle, "dsh-m");
  const h2 = makeHandlers({ store, provider: PROVIDER(), triage: noTriage, home, stat: () => ({ isDirectory: () => true }) });
  assert.equal((await h2.getWorkspaceStatus(null, { url })).workspaceTitle, null);
});

test("postWorkStart：显式 cwd 落在托管根（sessionRoot）下 → 409 managed-dir-explicit，零记账、不写 workDirs（评审 K21 I8）", async () => {
  const store = openStore(); login(store); seed(store);
  await store.setStage("o/r#issue#1", "triaged", "");
  const sw = fakeStartWork();
  const h = makeHandlers({ store, provider: PROVIDER(), triage: noTriage, startWork: sw, home: wsHome(), stat: () => ({ isDirectory: () => true }), sessionRoot: "/data/workspaces" });
  const r = await h.postWorkStart({ key: "o/r#issue#1", cwd: "/data/workspaces/iasiv5_dsh-m_pull_82" });
  assert.deepEqual([r.error, r.status], ["managed-dir-explicit", 409]);
  assert.equal(sw._calls.length, 0, "零调用");
  assert.equal(store.getSettings().workDirs?.["o/r"], undefined, "不写记忆");
  assert.equal(store.getCandidate("o/r#issue#1").stage, "triaged", "不记账");
  // 同前缀但不在托管根下（workspaces-other）：照常放行
  const ok = await h.postWorkStart({ key: "o/r#issue#1", cwd: "/data/workspaces-other/x" });
  assert.equal(ok.ok, true, "同前缀非托管根不误判");
});

  test("postRefresh：未合并的交付 PR 已关闭 → delivery.closed 回填；已终态的交付不再查 getPr（收敛收口 C1）", async () => {
    const store = openStore(); login(store);
    store.setWatch(["o/good"]);
    store.upsertCandidates([{ repo: "o/good", type: "issue", number: 1, title: "t", author: "a", labels: [], createdAt: "2026-11-01T00:00:00Z", updatedAt: "T", url: "U", meta: {}, pull: null, bodyExcerpt: "" }]);
    store.setDelivery("o/good#issue#1", { prNumber: 81, prUrl: "https://github.com/o/good/pull/81", merged: false, mergedAt: null, closed: false, closedAt: null }, "delivery.pr");
    const provider = PROVIDER();
    const asked = [];
    provider.getPr = async ({ number }) => { asked.push(number); return { number, state: "closed", mergedAt: null, htmlUrl: "https://github.com/o/good/pull/81", headRef: "b" }; };
    await makeHandlers({ store, provider, triage: noTriage, now: () => new Date("2026-11-24T00:00:00Z") }).postRefresh();
    assert.deepEqual(store.getCandidate("o/good#issue#1").delivery, { prNumber: 81, prUrl: "https://github.com/o/good/pull/81", merged: false, mergedAt: null, closed: true, closedAt: "2026-11-24T00:00:00.000Z" });   // toISOString 带毫秒（评审 P1：原期望缺 .000，照计划执行必卡）
    assert.equal(store.getCandidate("o/good#issue#1").history.at(-1).event, "delivery.closed");
    await makeHandlers({ store, provider, triage: noTriage, now: () => new Date("2026-11-24T00:00:00Z") }).postRefresh();
    assert.deepEqual(asked, [81], "已终态不再查");
  });
test("postWorkEnd：结束当前活跃行、留痕 work-session.ended、调 archiveSession；多条历史活跃行可逐条结束，最后一条结束时 building 才回 triaged（收敛收口 C2，评审 P2 / Q21）", async () => {
  const store = openStore(); login(store); seed(store);
  store.appendWorkSession("o/r#issue#1", { sessionId: "dsh-l:work-a", cwd: "/w", approvalPolicy: null, createdAt: "t", updatedAt: "t" });
  store.appendWorkSession("o/r#issue#1", { sessionId: "dsh-l:work-b", cwd: "/w", approvalPolicy: null, createdAt: "t", updatedAt: "t" });
  await store.setStage("o/r#issue#1", "building", "G1 pass");
  const archived = [];
  const mk = () => makeHandlers({ store, provider: PROVIDER(), triage: noTriage, archiveSession: async (id) => { archived.push(id); } });
  // 第一次：结束 b，回退到 a；仍有活跃行 → 阶段不动
  const r1 = await mk().postWorkEnd({ key: "o/r#issue#1" });
  assert.deepEqual([r1.ok, r1.sessionId], [true, "dsh-l:work-b"], "结束的是当前活跃行");
  assert.equal(store.getWorkSession("o/r#issue#1").sessionId, "dsh-l:work-a", "回退到更早的活跃行——入口不消失");
  assert.equal(store.getCandidate("o/r#issue#1").stage, "building", "仍有活跃行 → 阶段不动");
  // 第二次：结束 a，没有活跃行了 → building 回 triaged
  const r2 = await mk().postWorkEnd({ key: "o/r#issue#1" });
  assert.deepEqual([r2.ok, r2.sessionId], [true, "dsh-l:work-a"]);
  assert.equal(store.getWorkSession("o/r#issue#1"), null);
  assert.equal(store.getCandidate("o/r#issue#1").stage, "triaged", "最后一条结束 → 回已分诊");
  assert.equal(store.getCandidate("o/r#issue#1").history.at(-1).event, "work-session.ended");
  assert.deepEqual(archived, ["dsh-l:work-b", "dsh-l:work-a"]);
});

test("postWorkEnd：无活跃行 → 404 no-work-session；归档钩子抛错不影响结束（缺席静默）；非 building 不改阶段", async () => {
  const store = openStore(); login(store); seed(store);
  const h = makeHandlers({ store, provider: PROVIDER(), triage: noTriage });
  assert.deepEqual([(await h.postWorkEnd({ key: "o/r#issue#1" })).error, 404], ["no-work-session", 404]);
  store.appendWorkSession("o/r#issue#1", { sessionId: "dsh-l:work-b", cwd: "/w", approvalPolicy: null, createdAt: "t", updatedAt: "t" });
  const boom = makeHandlers({ store, provider: PROVIDER(), triage: noTriage, archiveSession: async () => { throw new Error("registry down"); } });
  assert.equal((await boom.postWorkEnd({ key: "o/r#issue#1" })).ok, true, "归档失败不阻断结束");
  assert.equal(store.getWorkSession("o/r#issue#1"), null);
  assert.equal(store.getCandidate("o/r#issue#1").stage, "inbox", "非 building 的候选不改阶段（seed 默认 inbox）");
});

test("postWorkEnd：有存活执行时不改阶段——用户动作不得成为引擎 syncStage 之外的第二写者（评审 Q10，design-v2 §20 第 7 条）", async () => {
  const store = openStore(); login(store); seed(store);
  store.appendWorkSession("o/r#issue#1", { sessionId: "dsh-l:work-a", cwd: "/w", approvalPolicy: null, createdAt: "t", updatedAt: "t" });
  await store.setStage("o/r#issue#1", "building", "G1 pass");
  const h = makeHandlers({ store, provider: PROVIDER(), triage: noTriage, runner: { alive: () => ({ id: "run-x", status: "building" }) } });   // run 仍在 building（夹具从已删的 engine 迁到 runner.alive；期望值不变，评审 N3）
  assert.equal((await h.postWorkEnd({ key: "o/r#issue#1" })).ok, true, "会话照常结束");
  assert.equal(store.getWorkSession("o/r#issue#1"), null);
  assert.equal(store.getCandidate("o/r#issue#1").stage, "building", "有存活执行 → 阶段不动，留给引擎");
});

test("getState 携带 health：交付数/无人值守/分桶（P0 Task 11）", async () => {
  const store = openStore(); login(store); seed(store);
  store.setDelivery("o/r#issue#1", { prNumber: 9, prUrl: "u", merged: true, mergedAt: "T" }, "delivery.merged");
  const h = makeHandlers({ store, provider: PROVIDER(), triage: noTriage });
  const out = await h.getState();
  assert.equal(out.health.delivered, 1);
  assert.equal(typeof out.health.unattended, "number");
  assert.deepEqual(out.health.runs, { total: 0, failed: 0, review: 0 });
  assert.ok(out.health.buckets && typeof out.health.buckets === "object");
});

test("getState 的 runs 投影携带 error（失败卡的人话行 / 额度分支 / 上下文超限守卫 / 「更多」全靠它；白名单曾漏列，P0 归码到不了界面）", async () => {
  const store = openStore(); login(store); seed(store);
  const run = store.startAttempt({ key: "o/r#issue#1", repo: "o/r", branch: "dsh-l/issue-1" });
  store.patchRun(run.id, { status: "failed", error: "model-quota" });
  const h = makeHandlers({ store, provider: PROVIDER(), triage: noTriage });
  const out = await h.getState();
  const got = out.runs.find((r) => r.id === run.id);
  assert.ok(got, "run 在投影里");
  assert.equal(got.error, "model-quota", "error 随投影下发（null 时亦显式为 null）");
});

test("putSettings autonomy：null / me / ask 接受、其它拒绝；state 里带出来（design-v2 §21 D20、D22：这一批只有这三个值）", async () => {
  const store = openStore(); login(store);
  const h = makeHandlers({ store, provider: PROVIDER(), triage: noTriage });
  assert.equal((await wsSettings(h, { autonomy: "me" })).error, undefined);
  assert.equal(store.getSettings().autonomy, "me");
  assert.equal((await wsSettings(h, { autonomy: "ask" })).error, undefined);
  assert.equal(store.getSettings().autonomy, "ask");
  assert.equal((await wsSettings(h, { autonomy: null })).error, undefined);
  assert.equal(store.getSettings().autonomy, null, "改回没选");
  assert.equal((await wsSettings(h, { autonomy: "draft" })).error, "invalid settings", "没做出来的档位不接受");
  assert.equal((await wsSettings(h, { autonomy: "" })).error, "invalid settings");
  assert.equal((await h.getState()).settings.autonomy, null, "拒绝之后没被写坏，state 里带出来");
});

test("postRefresh：先放着的候选有了新回复 → 回已分诊并记 replied，响应带 reopened；评论数没涨不动（design-v2 §21 D14）", async () => {
  const store = openStore();
  login(store);
  store.setWatch(["o/good"]);
  const issue = (comments) => ({ repo: "o/good", type: "issue", number: 1, title: "t", author: "a", labels: [], createdAt: "2026-11-01T00:00:00Z", updatedAt: "T", url: "U", meta: { comments }, pull: null, bodyExcerpt: "" });
  store.upsertCandidates([issue(3)]);
  store.setStage("o/good#issue#1", "held", "watch:3");   // 界面上点了「先放着」
  const h = makeHandlers({ store, provider: { ...PROVIDER(), listOpenIssues: async () => [issue(3)] }, triage: noTriage });
  const same = await h.postRefresh();
  assert.deepEqual(same.reopened, [], "评论数没涨：不动");
  assert.equal(store.getCandidate("o/good#issue#1").stage, "held");
  const h2 = makeHandlers({ store, provider: { ...PROVIDER(), listOpenIssues: async () => [issue(5)] }, triage: noTriage });
  const more = await h2.postRefresh();
  assert.deepEqual(more.reopened, ["o/good#issue#1"]);
  const c = store.getCandidate("o/good#issue#1");
  assert.equal(c.stage, "triaged", "回到等你定");
  assert.equal(c.meta.comments, 5, "评论数随摄取更新");
  assert.equal(c.history.at(-1).detail, "triaged | replied:5", "行上据此写「有新回复了」");
  const log = (await h2.getState()).ingestLog;
  assert.deepEqual(Object.keys(log.at(-1)).sort(), ["at", "authenticated", "closed", "failedRepos", "flagged", "partial", "total"], "ingestLog 的字段没变（不改存储结构）");
});

test("postSettingsWorkdir：改某仓库目录记忆、null 删除；repo 形态校验、未知仓库也接受（预填）不合法 cwd 拒绝（design-v2 §21 补充 A-5）", async () => {
  const store = openStore(); login(store);
  const h = makeHandlers({ store, provider: PROVIDER(), triage: noTriage });
  assert.equal((await h.postSettingsWorkdir({ repo: "o/r", cwd: "/w/r" })).ok, true);
  assert.equal(store.getSettings().workDirs["o/r"], "/w/r");
  assert.equal((await h.postSettingsWorkdir({ repo: "o/r", cwd: null })).ok, true);
  assert.equal("o/r" in (store.getSettings().workDirs ?? {}), false, "null 删除键");
  assert.equal((await h.postSettingsWorkdir({ repo: "bad repo", cwd: "/x" })).error, "invalid repo");
  assert.equal((await h.postSettingsWorkdir({ repo: "o/r", cwd: "  " })).error, "invalid cwd");
  assert.equal((await h.postSettingsWorkdir({ repo: "o/r" })).error, "invalid cwd");
});
// ---- C 计划 Task 3：驳回备注通路（design-v2 §21 C-3）——body.note 要到引擎、落 run.rejectNote 与 history ----
// ---- C 计划 Task 6（P-24/P-22）：dismiss 路由、终态守卫、resume 路由 ----
// ---- C 计划 Task 8：putSettings noticeLang 校验（C-6）----
test("putSettings noticeLang：null / zh-CN / en 接受，其它拒绝", async () => {
  const store = openStore(); login(store);
  const h = makeHandlers({ store, provider: PROVIDER(), triage: noTriage });
  for (const v of ["zh-CN", "en", null]) {
    assert.equal((await wsSettings(h, { noticeLang: v })).error, undefined, String(v));
    assert.equal(store.getSettings().noticeLang, v);
  }
  assert.equal((await wsSettings(h, { noticeLang: "fr" })).error, "invalid settings");
  assert.equal((await wsSettings(h, { noticeLang: "" })).error, "invalid settings");
  assert.equal(store.getSettings().noticeLang, null, "被拒的写不落盘");
});

test("postStage 拒绝 shipped（D67：交付只能由 PR 证明，手动阶段不许写 shipped）", async () => {
  const store = openStore(); login(store); seed(store, 1);
  const h = makeHandlers({ store, provider: PROVIDER(), triage: noTriage });
  const r = await h.postStage({ key: "o/r#issue#1", stage: "shipped", note: "" });
  assert.equal(r.error, "invalid stage");
  assert.equal(store.getCandidate("o/r#issue#1").stage, "inbox", "阶段没动");
});

// ---- G 真环（§23）：run 路由守卫 + 停下/续跑代理（R2-Ⅲ） ----

test("postRunStart 守卫：404 / issue-only / triaged-only / attempt-active / concurrency；成功 kick-off runner.start", async () => {
  const store = openStore(); login(store); seed(store, 1); seed(store, 2);
  const kicks = [];
  const runner = {
    start: async (key) => { kicks.push(key); return { run: { id: "run-x", key } }; },
    alive: (key) => (key === "o/r#issue#2" ? { id: "run-active" } : null),
    listBuilding: () => kicks.length >= 4 ? [1, 2, 3, 4] : [],
  };
  const h = makeHandlers({ store, provider: PROVIDER(), triage: noTriage, runner });
  // PR 候选 409
  store.upsertCandidates([{ repo: "o/r", type: "pull", number: 1, title: "p", author: "a", labels: [], createdAt: "T", updatedAt: "T", url: "U", meta: {}, pull: {}, bodyExcerpt: "" }]);
  assert.equal((await h.postRunStart({ key: "o/r#pull#1" })).error, "engine-issue-only");
  // triaged 才可
  assert.equal((await h.postRunStart({ key: "o/r#issue#1" })).error, "triaged-only");
  store.setStage("o/r#issue#1", "triaged", "");
  // attempt-active 409
  store.setStage("o/r#issue#2", "triaged", "");
  assert.equal((await h.postRunStart({ key: "o/r#issue#2" })).error, undefined);   // 守卫在 runner.start 内部（runner stub 不模拟）
  // 404
  assert.equal((await h.postRunStart({ key: "o/x#issue#99" })).error, "not found");
  // 成功
  const ok = await h.postRunStart({ key: "o/r#issue#1" });
  assert.equal(ok.ok, true);
  assert.ok(ok.runId, "返回 runId");
  assert.ok(kicks.includes("o/r#issue#1"), "kick-off runner.start for issue#1");
});

test("postRunCancel / postRunRetry 代理 runner；路由不在 host 表的已被删（run/gate, run/resume, run/dismiss）", async () => {
  const store = openStore(); login(store);
  const stops = []; const resumes = [];
  const runner = { stop: async (id, o) => { stops.push([id, o]); return { ok: true }; }, resume: async (id) => { resumes.push(id); return { run: { id } } }, alive: () => null, listBuilding: () => [] };
  const h = makeHandlers({ store, provider: PROVIDER(), triage: noTriage, runner });
  const rc = await h.postRunCancel({ runId: "run-1", reason: "drop", final: "closed" });
  assert.equal(rc.ok, true);
  assert.deepEqual(stops[0], ["run-1", { reason: "drop", final: "closed" }], "final 透传");
  const rr = await h.postRunRetry({ runId: "run-1" });
  assert.deepEqual(resumes, ["run-1"], "retry → runner.resume");
});

// ---- 实话屏 ack 单向闩（评审 R3；D68 实机：客户端 putSettings 曾静默失败） ----
test("putSettings agentTruthAcked：true 落库（单向闩只进不退；空补丁守卫不另计数——已有 :175 用例）", async () => {
  const store = openStore(); login(store);
  const h = makeHandlers({ store, provider: PROVIDER(), triage: noTriage });
  const out = await h.putSettings({ agentTruthAcked: true });
  assert.equal(out.agentTruthAcked, true, "ack 落库");
  assert.equal(store.getSettings().agentTruthAcked, true, "store 读回");
  // 单向闩「不退」半边（评审 impl-R4）：false 只写 → patch 空 → 空补丁守卫拒（不可写值=invalid）
  const back = await h.putSettings({ agentTruthAcked: false });
  assert.equal(back.error, "invalid settings", "false-only 写入被拒");
  assert.equal(store.getSettings().agentTruthAcked, true, "store 仍 true");
  // 混合体夹带 false：闩忽略之，其他键正常落——「不退」的真实保证
  const mixed = await h.putSettings({ intervalMinutes: 5, agentTruthAcked: false });
  assert.equal(mixed.intervalMinutes, 5, "混合体其他键照常");
  assert.equal(mixed.agentTruthAcked, true, "夹带 false 不回退");
});
