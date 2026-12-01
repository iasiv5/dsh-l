import test from "node:test";
import assert from "node:assert/strict";

// 客户端渲染回归（评审执行产出反馈轮）：凭据卡句柄化（常驻骨架 + 类切换）后的钉子——
// ① full/compact 两形态代表性状态渲染不抛且节点齐备；② **UI 开关零 DOM 重建**（堆叠回归钉：mount 子节点数恒定）；
// ③ 失败态就地呈现（errKeyFor 映射）；④ renderLoginGate 首次 draw 不抛、静默补验、connect 链路、authorized→onConnected。

// ── 最小 DOM stub（父链 remove/切换 class 支持完整语义） ──
// P2 retro #3：style 走「写读一致」Proxy——cssText 解析进 decls（读 display/color 等不再得 undefined）、
// 直接赋值回写 raw；placeholder/id 补 getter 对（P0 实测：写后读 undefined 的桩陷阱整类消除）。
const mkStyle = () => {
  const decls = {};
  let raw = "";
  return new Proxy({}, {
    get(_, k) {
      if (typeof k === "symbol") return undefined;
      if (k === "cssText") return raw;
      return decls[k] ?? "";
    },
    set(_, k, v) {
      v = String(v ?? "");
      if (k === "cssText") {
        raw = v;
        for (const d of v.split(";")) {
          const i = d.indexOf(":");
          if (i > 0) decls[d.slice(0, i).trim()] = d.slice(i + 1).trim();
        }
      } else {
        decls[k] = v;
        raw = Object.entries(decls).map(([kk, vv]) => kk + ":" + vv).join(";");
      }
      return true;
    },
  });
};
class FakeElement {
  constructor(tag) { this.tagName = tag; this.children = []; this.attrs = {}; this._text = ""; this.onclick = null; this.type = ""; this.dataset = {}; this.disabled = false; this.checked = false; this.style = mkStyle(); this._parent = null; this.isConnected = true; }   // isConnected 供 success-turn 卸载语义检查（评审 N1）
  get classList() {
    const self = this;
    const names = () => String(self.attrs.class ?? "").split(/\s+/).filter(Boolean);
    return {
      add: (...cs) => { self.attrs.class = [...new Set([...names(), ...cs])].join(" "); },
      remove: (...cs) => { self.attrs.class = names().filter((c) => !cs.includes(c)).join(" "); },
      toggle: (c, force) => { const has = names().includes(c); const want = force === undefined ? !has : Boolean(force); if (want && !has) self.attrs.class = [...names(), c].join(" "); else if (!want && has) self.attrs.class = names().filter((x) => x !== c).join(" "); },
      contains: (c) => names().includes(c),
    };
  }
  set className(v) { this.attrs.class = v; }
  get className() { return this.attrs.class ?? ""; }
  set textContent(v) { this._text = String(v); this.children = []; }
  get textContent() { return this.children.length ? this.children.map((c) => c.textContent).join("") : this._text; }
  set innerHTML(v) { this._text = String(v); this.children = []; this._html = String(v); }
  get innerHTML() { return this._html ?? ""; }
  get firstElementChild() { return this.children[0] ?? null; }
  append(...ns) { for (const n of ns) { if (n == null) continue; n._parent = this; this.children.push(n); } }
  prepend(n) { if (n != null) { n._parent = this; this.children.unshift(n); } }
  insertBefore(n, ref) { if (n == null) return n; n._parent = this; const i = ref ? this.children.indexOf(ref) : -1; if (i < 0) this.children.push(n); else this.children.splice(i, 0, n); return n; }
  addEventListener(k, fn) { (this._listeners ??= []).push([k, fn]); }   // P1 起记账（keynav 挂载断言用）；原 no-op 加法升级
  removeEventListener(k, fn) { this._listeners = (this._listeners ?? []).filter(([kk, ff]) => kk !== k || ff !== fn); }   // P1-1/S5：dispose 对称断言用
  remove() { if (this._parent) this._parent.children = this._parent.children.filter((c) => c !== this); }
  setAttribute(k, v) { this.attrs[k] = v; }
  getAttribute(k) { return this.attrs[k] ?? null; }
  set title(v) { this.attrs.title = v; }
  get title() { return this.attrs.title ?? ""; }
  set id(v) { this.attrs.id = v; }
  get id() { return this.attrs.id ?? ""; }
  set placeholder(v) { this.attrs.placeholder = v; }
  get placeholder() { return this.attrs.placeholder ?? ""; }   // P2 retro #3：写读一致
  set href(v) { this.attrs.href = v; }
  get href() { return this.attrs.href ?? ""; }
  focus() { this.focusCalls = (this.focusCalls ?? 0) + 1; }   // P1 起计数（焦点保留断言用）
}
Object.defineProperty(globalThis, "document", { value: { createElement: (tag) => new FakeElement(tag) }, configurable: true, writable: true });
Object.defineProperty(globalThis, "navigator", { value: { clipboard: { writeText: async () => {} } }, configurable: true, writable: true });

const { renderConnectionCard } = await import("../src/client/components/connectionCard.mjs");
const { zhCN } = await import("../src/client/locale/zh-CN.mjs");
const t = (key) => key.split(".").reduce((o, k) => (o && typeof o === "object" ? o[k] : undefined), zhCN) ?? key;

const READY = { gates: { ghInstalled: true, ghLogin: true, credentialOk: true }, viewerLogin: "iasiv5", credential: { configured: true, source: "device-flow", scopes: ["repo", "read:org"], verifiedAt: new Date().toISOString(), healthy: true, ghWrittenByUs: true, rateLimitedUntil: null }, install: { phase: "idle" }, device: { phase: "idle" } };
const FRESH = { gates: { ghInstalled: false, ghLogin: false, credentialOk: false }, viewerLogin: null, credential: { configured: false, source: null, scopes: null, verifiedAt: null, healthy: true, ghWrittenByUs: false, rateLimitedUntil: null }, install: { phase: "idle" }, device: { phase: "idle" } };
const PENDING = { ...FRESH, gates: { ghInstalled: true, ghLogin: false, credentialOk: false }, device: { phase: "pending", userCode: "ABCD-1234", verificationUri: "https://github.com/login/device" } };

const find = (node, pred, out = []) => { for (const c of node.children ?? []) { if (pred(c)) out.push(c); find(c, pred, out); } return out; };
const byClass = (root, cls) => find(root, (n) => typeof n.className === "string" && n.className.split(/\s+/).includes(cls));
const click = (n) => n.onclick({ preventDefault() {} });

test("connectionCard full：ready 态渲染不抛，CTA=进入工作台，kv 门禁行辅助齐备", () => {
  const mount = new FakeElement("div");
  assert.doesNotThrow(() => renderConnectionCard(mount, { t, status: READY, mode: "full", on: {} }));
  assert.ok(byClass(mount, "gate")[0], "article.gate 在场（ui-probe 锚）");
  const cta = byClass(mount, "cta")[0];
  assert.ok(cta && cta.textContent.includes("iasiv5") && cta.textContent.includes(t("auth.enterBtn")));
  assert.equal(byClass(mount, "gateRow").length, 3);
  assert.equal(byClass(mount, "kv").length, 1);
  assert.equal(byClass(mount, "auxAct").length, 2);   // round-2 决策点精简：更换令牌 + 删除凭证（重新校验归头部图标钮）
});

test("connectionCard full：fresh 态单门禁行收敛 + 安装 CTA + 注脚；pending 态码框 + 互切（2026-11-20 简报 + round-2）", () => {
  const mount = new FakeElement("div");
  renderConnectionCard(mount, { t, status: FRESH, mode: "full", on: {} });
  assert.equal(byClass(mount, "method").length, 0);   // 双方法区已删（round-2 单主行动，评审 Q4）
  assert.equal(byClass(mount, "connectZone").length, 0);
  const rows = byClass(mount, "gateRow");
  assert.equal(rows.length, 3);
  assert.notEqual(rows[0].style.display, "none");   // 只留 gh CLI 一行
  assert.equal(rows[1].style.display, "none");
  assert.equal(rows[2].style.display, "none");
  assert.equal(byClass(mount, "kv")[0].style.display, "none");
  assert.ok(byClass(mount, "cta")[0].textContent.includes(t("cred.installCta")));
  assert.ok(byClass(mount, "note").some((n) => n.textContent.includes(t("cred.installManual"))));
  const m2 = new FakeElement("div");
  renderConnectionCard(m2, { t, status: PENDING, mode: "full", on: {} });
  assert.ok(byClass(m2, "gateCode")[0].textContent.includes("ABCD-1234"));
  assert.ok(byClass(m2, "switchLink").length >= 1);
});

test("connectionCard full：陈旧 verifiedAt 幽灵态收敛——kv/aux/双方法区隐藏、单行+安装 CTA（2026-11-20 简报）", () => {
  const GHOST = { gates: { ghInstalled: false, ghLogin: false, credentialOk: false }, viewerLogin: null, credential: { configured: false, source: "gh-login-state", scopes: ["gist", "read:org", "repo"], verifiedAt: new Date().toISOString(), healthy: true, ghWrittenByUs: false, rateLimitedUntil: null }, install: { phase: "idle" }, device: { phase: "idle" } };
  const mount = new FakeElement("div");
  renderConnectionCard(mount, { t, status: GHOST, mode: "full", on: {} });
  assert.equal(byClass(mount, "kv")[0].style.display, "none");
  assert.equal(byClass(mount, "aux")[0].style.display, "none");
  assert.equal(byClass(mount, "connectZone").length, 0);   // 双方法区已删（round-2）
  assert.ok(byClass(mount, "badge")[0].textContent.includes(t("cred.badgeUnset")));
  assert.ok(byClass(mount, "credSub")[0].textContent.includes(t("cred.subNoGh")));
  assert.ok(byClass(mount, "cta")[0].textContent.includes(t("cred.installCta")));
});

test("connectionCard round-2（gh-as-source）：gate1 版本展示 + CTA 分派收窄 + PAT 唯一入口在 aux", () => {
  const mk = (status) => { const m = new FakeElement("div"); renderConnectionCard(m, { t, status, mode: "full", on: {} }); return m; };
  const baseCred = (over = {}) => ({ configured: false, source: null, scopes: null, verifiedAt: null, healthy: true, ghWrittenByUs: false, rateLimitedUntil: null, ...over });
  const GH = { gates: { ghInstalled: true, ghLogin: false, credentialOk: false, ghVersion: "2.105.0" }, viewerLogin: null, credential: baseCred(), install: { phase: "idle" }, device: { phase: "idle" } };
  const m1 = mk(GH);
  assert.ok(byClass(m1, "gateRow")[0].textContent.includes("v2.105.0"));   // gate1 带版本
  assert.ok(byClass(m1, "cta")[0].textContent.includes(t("cred.connectBtn")));   // 未就绪 → 连接 GitHub
  const aux1 = byClass(m1, "auxAct").filter((n) => n.textContent.includes(t("cred.patBtn")));
  assert.equal(aux1.length, 1);   // gh 已装未登录：PAT 唯一入口在 aux
  const BROKEN = { ...GH, viewerLogin: "o", gates: { ghInstalled: true, ghLogin: true, credentialOk: false, ghVersion: "2.105.0" }, credential: baseCred({ configured: true, source: "device-flow", scopes: ["repo"], verifiedAt: "2026-11-01T00:00:00Z", healthy: false, ghWrittenByUs: true }) };
  assert.ok(byClass(mk(BROKEN), "cta")[0].textContent.includes(t("cred.reauthCta")));   // 曾就绪后失效 → 重新授权
  const SCOPEMISS = { ...GH, viewerLogin: "o", gates: { ghInstalled: true, ghLogin: true, credentialOk: false, ghVersion: "2.105.0" }, credential: baseCred({ configured: true, source: "manual-pat", scopes: ["gist"], verifiedAt: "2026-11-01T00:00:00Z", healthy: true }) };
  assert.ok(byClass(mk(SCOPEMISS), "cta")[0].textContent.includes(t("cred.connectBtn")));   // scope 未达（从未就绪）→ 连接 GitHub（评审 Q1 收窄）
});

test("connectionCard full：setConnectError 就地呈现 device-start 错误映射（2026-11-20 静默失败修复）", () => {
  const mount = new FakeElement("div");
  const handle = renderConnectionCard(mount, { t, status: READY, mode: "full", on: {} });
  handle.setConnectError("device-start-failed: github device code 404");
  const err = byClass(mount, "err")[0];
  assert.equal(err.style.display, "");
  assert.ok(err.textContent.includes(t("cred.errDeviceStart")));
  handle.setConnectError(null);
  assert.equal(byClass(mount, "err")[0].style.display, "none");
});

test("connectionCard polish：gates aria-live + 同值不写 + 过期倒计时 + PAT 可见性切换", () => {
  const mount = new FakeElement("div");
  const EXP = { gates: { ghInstalled: true, ghLogin: true, credentialOk: false, ghVersion: "2.105.0" }, viewerLogin: "o", credential: { configured: false, source: null, scopes: null, verifiedAt: null, healthy: true, ghWrittenByUs: false, rateLimitedUntil: null }, install: { phase: "idle" }, device: { phase: "pending", userCode: "ZZZZ-YYYY", verificationUri: "https://github.com/login/device", expiresAt: new Date(Date.now() + 10 * 60000).toISOString() } };
  const h = renderConnectionCard(mount, { t, status: EXP, mode: "full", on: {} });
  const gates = byClass(mount, "gates")[0];
  assert.equal(gates.getAttribute("aria-live"), "polite");
  assert.equal(gates.getAttribute("role"), "status");
  const expLine = byClass(mount, "deviceExpires")[0];
  assert.ok(expLine.textContent.includes("分钟后过期"));
  h.setPatOpen(true);
  const input = byClass(mount, "patInput")[0];
  const toggle = byClass(mount, "patToggle")[0];
  assert.equal(input.type, "password");
  toggle.onclick({ preventDefault() {} });
  assert.equal(input.type, "text");
  assert.ok(toggle.textContent.includes(t("cred.patHide")));
  toggle.onclick({ preventDefault() {} });
  assert.equal(input.type, "password");
  // 同值不写哨兵（评审 Q10）：同值二次 update 不重写文本节点
  const st = byClass(mount, "gateRow")[0].children[2];
  const kidsRef = st.children;
  h.update(EXP);
  assert.ok(st.children === kidsRef);   // 守卫跳过重写 → children 数组引用不变
  // 四失败路径固化（评审 Q16）
  const broken = mkErr("expired");   // 设备码过期
  function mkErr(kind) {
    const base = { gates: { ghInstalled: true, ghLogin: true, credentialOk: false, ghVersion: null }, viewerLogin: "o", credential: { configured: true, source: "device-flow", scopes: ["repo", "read:org"], verifiedAt: new Date().toISOString(), healthy: true, ghWrittenByUs: true, rateLimitedUntil: null }, install: { phase: "idle" }, device: { phase: "idle" } };
    if (kind === "expired") base.device = { phase: "expired" };
    if (kind === "failed") base.device = { phase: "failed", error: "boom" };
    if (kind === "installFailed") { base.gates.ghInstalled = false; base.install = { phase: "failed" }; }
    const m = new FakeElement("div");
    renderConnectionCard(m, { t, status: base, mode: "full", on: {} });
    return m;
  }
  assert.ok(byClass(mkErr("expired"), "gateRow")[2].textContent.includes(t("auth.deviceExpired")));
  assert.ok(byClass(mkErr("failed"), "gateRow")[2].textContent.includes(t("auth.deviceFailed")));
  assert.ok(byClass(mkErr("installFailed"), "note").some((n) => n.textContent.includes(t("cred.installFailed"))));
  const mhMount = new FakeElement("div");
  const mh = renderConnectionCard(mhMount, { t, status: { ...READY, gates: { ghInstalled: true, ghLogin: true, credentialOk: false } }, mode: "full", on: {} });
  mh.setConnectError("gh-handoff-failed: x");
  assert.ok(byClass(mhMount, "err").some((n) => n.textContent.includes(t("cred.errHandoff"))));   // "err" 类同时命中 bad 行红点（round-2 stCls），按文本断言
});

test("connectionCard polish：bad 行红点 + ready aux 决策点 4（评审 Q5/Q6）", () => {
  const BROKEN = { gates: { ghInstalled: true, ghLogin: true, credentialOk: false, ghVersion: null }, viewerLogin: "o", credential: { configured: true, source: "device-flow", scopes: ["repo", "read:org"], verifiedAt: new Date().toISOString(), healthy: false, ghWrittenByUs: true, rateLimitedUntil: null }, install: { phase: "idle" }, device: { phase: "idle" } };
  const m = new FakeElement("div");
  renderConnectionCard(m, { t, status: BROKEN, mode: "full", on: {} });
  const rows = byClass(m, "gateRow");
  assert.equal(rows[2].children[0].className, "dot err");   // bad 行红点（stCls err）
  const aux = byClass(m, "auxAct").filter((n) => n.style.display !== "none");
  assert.equal(aux.length, 2);   // 更换令牌 + 删除凭证（重新校验已归头部图标钮）
  assert.equal(byClass(m, "recheck").length, 1);   // 头部图标钮在场 → 可交互控件全口径 CTA+图标+aux2 = 4（评审 R1-7 计数断言）
  assert.equal(aux.some((n) => n.textContent.includes(t("cred.recheck"))), false);
});

test("renderLoginGate success-turn 编排（gh-as-source 峰值）：轮询 authorized → 定影 → onConnected 尾触发；卸载不触发；reduced-motion 瞬切", async () => {
  const timers = [];
  const realST = globalThis.setTimeout, realCT = globalThis.clearTimeout;
  globalThis.setTimeout = (fn, ms) => { const t = { fn, ms }; timers.push(t); return t; };
  globalThis.clearTimeout = (t) => { const i = timers.indexOf(t); if (i >= 0) timers.splice(i, 1); };
  const { renderLoginGate } = await import("../src/client/components/loginGate.mjs");
  const { api } = await import("../src/client/api.mjs");
  const origAuth = api.auth, origDeviceStatus = api.deviceStatus, origBind = api.bind;
  const AUTHORIZED = { gates: { ghInstalled: true, ghLogin: true, credentialOk: true, ghVersion: "2.105.0" }, viewerLogin: "iasiv5", credential: { configured: true, source: "device-flow", scopes: ["repo", "read:org"], verifiedAt: new Date().toISOString(), healthy: true, ghWrittenByUs: true, rateLimitedUntil: null }, install: { phase: "idle" }, device: { phase: "authorized", login: "iasiv5" } };
  const PENDING = { gates: { ghInstalled: true, ghLogin: true, credentialOk: false, ghVersion: null }, viewerLogin: "iasiv5", credential: { configured: false, source: null, scopes: null, verifiedAt: null, healthy: true, ghWrittenByUs: false, rateLimitedUntil: null }, install: { phase: "idle" }, device: { phase: "pending", userCode: "AB12-CD34", verificationUri: "https://github.com/login/device" } };
  api.auth = async () => AUTHORIZED;
  api.deviceStatus = async () => ({ phase: "authorized", login: "iasiv5" });
  api.bind = async () => ({ account: "iasiv5" });
  try {
    // ① 轮询发现 authorized → 依次转绿编排（150ms staged→终态+success-turn）→ 650ms 尾触发 onConnected（评审 R1-1 补实现）
    let connected = 0;
    const shadow = new FakeElement("shadow-root"); shadow.host = new FakeElement("div");
    renderLoginGate(shadow, { t, status: PENDING, onConnected: () => { connected++; } });
    const poll = timers.find((t) => t.ms === 4000);
    timers.splice(timers.indexOf(poll), 1);   // 摘除已触发 poll，防陈旧重放（评审 Q2 测试卫生）
    await poll.fn();
    const gate = byClass(shadow, "gate")[0];
    assert.equal(gate.classList.contains("success-turn"), false);   // staged 期间未定影
    const rows = byClass(shadow, "gateRow");
    assert.ok(rows[1].textContent.includes("等待你在 GitHub 确认授权"));   // staged（authorizing 真实中间态）g2 呈等待
    assert.ok(rows[2].textContent.includes("令牌有效"));   // 凭据已校验 → g3 先绿（deriveView 既有语义）
    const stage2 = timers.find((t) => t.ms === 150);
    assert.ok(stage2, "150ms staged 步进已挂");
    timers.splice(timers.indexOf(stage2), 1);
    await stage2.fn();   // 终态全绿 + success-turn 定影
    assert.ok(gate.classList.contains("success-turn"));   // 定影类在场
    assert.equal(connected, 0);   // 编排期间不触发
    const hold = timers.find((t) => t.ms === 650);
    assert.ok(hold, "650ms hold 已挂");
    await hold.fn();
    assert.equal(connected, 1);   // 编排尾触发

    // ② 卸载语义：isConnected=false → 编排步进与 hold 均不 onConnected
    let connected2 = 0;
    const shadow2 = new FakeElement("shadow-root"); shadow2.host = new FakeElement("div");
    renderLoginGate(shadow2, { t, status: PENDING, onConnected: () => { connected2++; } });
    const poll2 = timers.find((t) => t.ms === 4000);
    timers.splice(timers.indexOf(poll2), 1);
    await poll2.fn();
    shadow2.isConnected = false;   // 卸载
    const stage2b = timers.find((t) => t.ms === 150);
    await stage2b.fn();   // 步进守卫：!isConnected → return
    const hold2 = timers.find((t) => t.ms === 650);
    await hold2.fn();   // hold 守卫：!isConnected → 不 onConnected
    assert.equal(connected2, 0);

    // ③ reduced-motion → 瞬切（无 staged/hold、立即 onConnected）
    globalThis.matchMedia = () => ({ matches: true });
    let connected3 = 0;
    const shadow3 = new FakeElement("shadow-root"); shadow3.host = new FakeElement("div"); shadow3.mark = "S3";
    renderLoginGate(shadow3, { t, status: PENDING, onConnected: () => { connected3++; } });
    const poll3 = timers.find((t) => t.ms === 4000);
    timers.splice(timers.indexOf(poll3), 1);
    await poll3.fn();
    await new Promise((r) => realST(r, 0));   // success-turn 测试作用域内 realST=真实时钟（桩前捕获）
    assert.equal(connected3, 1);
    assert.equal(byClass(shadow3, "gate")[0].classList.contains("success-turn"), false);
  } finally {
    api.auth = origAuth; api.deviceStatus = origDeviceStatus; api.bind = origBind;
    delete globalThis.matchMedia;
    globalThis.setTimeout = realST; globalThis.clearTimeout = realCT;
  }
});

test("connectionCard 句柄开关：patOpen/confirmDelete 类切换零重建（堆叠回归钉）", () => {
  const mount = new FakeElement("div");
  const handle = renderConnectionCard(mount, { t, status: READY, mode: "full", on: {} });
  const childCount = () => mount.children.length;
  assert.equal(childCount(), 1);
  handle.setPatOpen(true);
  assert.equal(childCount(), 1, "零重建：mount 子节点数恒定");
  assert.ok(byClass(mount, "patForm")[0].classList.contains("open"));
  handle.setPatOpen(false);
  handle.setConfirmDelete(true);
  assert.equal(childCount(), 1);
  const confirm = byClass(mount, "patForm").find((n) => n.textContent.includes(t("cred.deleteConfirmTitle")));
  assert.ok(confirm, "删除确认浮层在");
  const check = find(confirm, (n) => n.tagName === "input")[0];
  assert.equal(check.checked, true);          // ghWrittenByUs=true → 预勾
  assert.equal(check.disabled, false);
});

test("connectionCard 失败态就地呈现：patSave 抛错 → errForm 显示映射文案（六前缀）", async () => {
  const cases = [
    ["credential-format", t("cred.errFormat")],
    ["credential-invalid", t("cred.errInvalid")],
    ["credential-verify-failed: net", t("cred.errVerifyFailed")],
    ["token-invalid", t("cred.errTokenInvalid")],
    ["rate-limited:120", t("cred.errRateLimited")],
  ];
  for (const [thrown, expect] of cases) {
    const mount = new FakeElement("div");
    const handle = renderConnectionCard(mount, { t, status: { ...READY, gates: { ghInstalled: true, ghLogin: true, credentialOk: false } }, mode: "full", on: { patSave: async () => { throw new Error(thrown); } } });
    handle.setPatOpen(true);
    const form = byClass(mount, "patForm").find((n) => n.textContent.includes(t("cred.patTitle")));
    find(form, (n) => n.tagName === "input")[0].value = "ghp_test";   // 模拟用户输入（空值会被格式守卫早退）
    const save = byClass(form, "patSave")[0];
    await click(save);
    await new Promise((r) => setTimeout(r, 0));
    const errs = byClass(mount, "errForm").filter((n) => n.textContent === expect);
    assert.equal(errs.length, 1, thrown + " 应呈现映射文案");
  }
  // gh-not-ours：删除确认抛错 → 确认浮层内呈现
  const mount = new FakeElement("div");
  const handle = renderConnectionCard(mount, { t, status: READY, mode: "full", on: { deleteConfirmed: async () => { throw new Error("gh-not-ours"); } } });
  handle.setConfirmDelete(true);
  const confirm = byClass(mount, "patForm").find((n) => n.textContent.includes(t("cred.deleteConfirmTitle")));
  await click(byClass(confirm, "patSave")[0]);
  await new Promise((r) => setTimeout(r, 0));
  assert.ok(byClass(mount, "errForm").some((n) => n.textContent === t("cred.errGhNotOurs")), "gh-not-ours 就地呈现");
});

test("connectionCard 防自动填充钉：挂载时密码框不进 DOM；展开后 readonly+new-password（2026-11-20 root 回填根因）", () => {
  // full 卡：setPatOpen(true) 前后
  const mount = new FakeElement("div");
  const handle = renderConnectionCard(mount, { t, status: READY, mode: "full", on: {} });
  assert.ok(!byClass(mount, "patForm").some((n) => n.textContent.includes(t("cred.patTitle"))), "挂载时 PAT 表单不进 DOM（密码框不唤醒 PM）");
  handle.setPatOpen(true);
  const form = byClass(mount, "patForm").find((n) => n.textContent.includes(t("cred.patTitle")));
  assert.ok(form && form.classList.contains("open"), "展开后 PAT 表单在 DOM 且 open");
  const pat = find(form, (n) => n.tagName === "input")[0];
  assert.equal(pat.readOnly, true, "密码框 readonly（PM 跳过）");
  assert.equal(pat.autocomplete, "new-password", "new-password 抑制已存凭据回填");
  handle.setPatOpen(false);
  assert.ok(!form.classList.contains("open"), "收起后 open 摘除；节点保留");
  // compact 卡：patBtn2 点击路径同样懒挂载
  const m2 = new FakeElement("div");
  renderConnectionCard(m2, { t, status: READY, mode: "compact", on: {} });
  assert.ok(!byClass(m2, "patForm").some((n) => n.textContent.includes(t("cred.patTitle"))), "compact 挂载时 PAT 表单不进 DOM");
  const patBtn = byClass(m2, "auxAct").find((n) => n.textContent.includes(t("cred.patBtn")));
  click(patBtn);
  const form2 = byClass(m2, "patForm").find((n) => n.textContent.includes(t("cred.patTitle")));
  assert.ok(form2 && form2.classList.contains("open"), "compact 点击更换令牌后 PAT 表单进 DOM 且 open");
  const pat2 = find(form2, (n) => n.tagName === "input")[0];
  assert.equal(pat2.readOnly, true);
  assert.equal(pat2.autocomplete, "new-password");
});

test("connectionCard compact：ready/fresh 两态渲染与辅助按钮可用性", () => {
  const m1 = new FakeElement("div");
  assert.doesNotThrow(() => renderConnectionCard(m1, { t, status: READY, mode: "compact", on: {} }));
  assert.ok(byClass(m1, "credCompact")[0]);
  const visible1 = byClass(m1, "auxAct").filter((n) => n.style.display !== "none");
  assert.equal(visible1.length, 3);
  const m2 = new FakeElement("div");
  renderConnectionCard(m2, { t, status: FRESH, mode: "compact", on: {} });
  const visible2 = byClass(m2, "auxAct").filter((n) => n.style.display !== "none");
  assert.equal(visible2.length, 1);   // 未校验 → 只显重新校验（更换/删除隐藏）
});

test("renderLoginGate：gh 登录未校验态挂载即静默校验 → CTA 变进入工作台（用户反馈修复）", async () => {
  const timers = [];
  const realSetTimeout = globalThis.setTimeout;
  globalThis.setTimeout = (fn, ms) => { timers.push({ fn, ms }); return timers.length; };
  const realClearTimeout = globalThis.clearTimeout;
  globalThis.clearTimeout = () => {};
  const { renderLoginGate } = await import("../src/client/components/loginGate.mjs");
  const { api } = await import("../src/client/api.mjs");
  const origAuth = api.auth, origVerify = api.verifyCredential, origBind = api.bind;
  const UNVERIFIED = { gates: { ghInstalled: true, ghLogin: true, credentialOk: false }, viewerLogin: "iasiv5", credential: { configured: false, source: null, scopes: null, verifiedAt: null, healthy: true, ghWrittenByUs: false, rateLimitedUntil: null }, install: { phase: "idle" }, device: { phase: "idle" } };
  let verifyCalled = 0;
  api.verifyCredential = async () => { verifyCalled++; return { login: "iasiv5", scopes: ["repo", "read:org"], fineGrained: false, verifiedAt: new Date().toISOString() }; };
  api.auth = async () => READY;
  api.bind = async () => ({ account: "iasiv5" });
  try {
    const shadow = new FakeElement("shadow-root"); shadow.host = new FakeElement("div");
    renderLoginGate(shadow, { t, status: UNVERIFIED, onConnected: () => {} });
    for (let i = 0; i < 6; i++) await new Promise((r) => realSetTimeout(r, 0));
    assert.equal(verifyCalled, 1, "挂载即补校验一次");
    const cta = byClass(shadow, "cta")[0];
    assert.ok(cta && cta.textContent.includes(t("auth.enterBtn")), "校验成功后 CTA=进入工作台");
  } finally {
    api.verifyCredential = origVerify; api.auth = origAuth; api.bind = origBind;
    globalThis.setTimeout = realSetTimeout; globalThis.clearTimeout = realClearTimeout;
  }
});

test("renderLoginGate：挂载即见残留 authorized（进程内残留）→ 不触发 onConnected（2026-11-20 一跳一跳缺陷防线）", async () => {
  const timers = [];
  const realSetTimeout = globalThis.setTimeout;
  globalThis.setTimeout = (fn, ms) => { timers.push({ fn, ms }); return timers.length; };
  const realClearTimeout = globalThis.clearTimeout;
  globalThis.clearTimeout = () => {};
  const { renderLoginGate } = await import("../src/client/components/loginGate.mjs");
  const { api } = await import("../src/client/api.mjs");
  const origAuth = api.auth;
  api.auth = async () => ({ ...READY, device: { phase: "authorized", login: "iasiv5" } });
  let connected = 0;
  try {
    const shadow = new FakeElement("shadow-root"); shadow.host = new FakeElement("div");
    renderLoginGate(shadow, { t, status: { ...READY, device: { phase: "authorized", login: "iasiv5" } }, onConnected: () => { connected++; } });
    for (let i = 0; i < 6; i++) await new Promise((r) => realSetTimeout(r, 0));
    assert.equal(connected, 0);   // 挂载即 authorized = 进程内残留态，不得自动续走（否则门禁↔reload 循环）
  } finally {
    api.auth = origAuth;
    globalThis.setTimeout = realSetTimeout; globalThis.clearTimeout = realClearTimeout;
  }
});

test("renderLoginGate：点击连接 GitHub → deviceStart → 码框渲染 + 轮询挂载（用户报告路径复现）", async () => {
  const timers = [];
  const realSetTimeout = globalThis.setTimeout;
  globalThis.setTimeout = (fn, ms) => { timers.push({ fn, ms }); return timers.length; };
  const realClearTimeout = globalThis.clearTimeout;
  globalThis.clearTimeout = () => {};
  const { renderLoginGate } = await import("../src/client/components/loginGate.mjs");
  const { api } = await import("../src/client/api.mjs");
  const origAuth = api.auth, origDeviceStart = api.deviceStart, origDeviceStatus = api.deviceStatus;
  const UNVERIFIED = { gates: { ghInstalled: true, ghLogin: true, credentialOk: false }, viewerLogin: "iasiv5", credential: { configured: false, source: null, scopes: null, verifiedAt: null, healthy: true, ghWrittenByUs: false, rateLimitedUntil: null }, install: { phase: "idle" }, device: { phase: "idle" } };
  const PENDING_DEVICE = { phase: "pending", userCode: "ABCD-1234", verificationUri: "https://github.com/login/device", expiresAt: new Date(Date.now() + 600000).toISOString() };
  api.deviceStart = async () => PENDING_DEVICE;
  api.deviceStatus = async () => PENDING_DEVICE;
  api.auth = async () => ({ ...UNVERIFIED, device: PENDING_DEVICE });
  try {
    const shadow = new FakeElement("shadow-root"); shadow.host = new FakeElement("div");
    assert.doesNotThrow(() => renderLoginGate(shadow, { t, status: UNVERIFIED, onConnected: () => {} }));
    const cta = byClass(shadow, "cta")[0];
    assert.ok(cta && cta.textContent.includes(t("cred.connectBtn")));
    timers.length = 0;
    assert.doesNotThrow(() => cta.onclick({ preventDefault() {} }));
    for (let i = 0; i < 8; i++) await new Promise((r) => realSetTimeout(r, 0));
    assert.ok(byClass(shadow, "gateCode")[0], "pending 码框渲染");
    assert.ok(byClass(shadow, "switchLink").length >= 1);
    assert.ok(timers.length >= 1, "轮询 timer 挂上");
  } finally {
    api.deviceStart = origDeviceStart; api.deviceStatus = origDeviceStatus; api.auth = origAuth;
    globalThis.setTimeout = realSetTimeout; globalThis.clearTimeout = realClearTimeout;
  }
});

test("renderLoginGate：installing 轮询中三关全绿 → 自动续走 bind+onConnected（评审 S5）", async () => {
  const timers = [];
  const realSetTimeout = globalThis.setTimeout;
  globalThis.setTimeout = (fn, ms) => { timers.push({ fn, ms }); return timers.length; };
  const realClearTimeout = globalThis.clearTimeout;
  globalThis.clearTimeout = () => {};
  const { renderLoginGate } = await import("../src/client/components/loginGate.mjs");
  const { api } = await import("../src/client/api.mjs");
  const origAuth = api.auth, origBind = api.bind;
  const INSTALLING = { ...FRESH, install: { phase: "installing" } };
  api.auth = async () => READY;
  api.bind = async () => ({ account: "iasiv5" });
  try {
    const shadow = new FakeElement("shadow-root"); shadow.host = new FakeElement("div");
    let connected = 0;
    renderLoginGate(shadow, { t, status: INSTALLING, onConnected: () => { connected++; } });
    assert.ok(timers.length >= 1);
    await timers[0].fn();
    assert.ok(connected >= 1);
  } finally {
    api.auth = origAuth; api.bind = origBind;
    globalThis.setTimeout = realSetTimeout; globalThis.clearTimeout = realClearTimeout;
  }
});

// ---- 开工会话（Work Session）Task 8：工作区选择器 ----

const candidateForPicker = () => ({ key: "o/r#issue#1", repo: "o/r", type: "issue", number: 1, title: "t" });

test("pickWorkspace：三选项渲染 + 本地默认 null + 取消 undefined + 托管 managed", async () => {
  const { pickWorkspace } = await import("../src/client/components/actions.mjs");
  const c = candidateForPicker();
  const shadow = new FakeElement("shadow-root");
  let pickCalls = 0;
  const p1 = pickWorkspace(shadow, { t, candidate: c, ui: { pickDirectory: async () => { pickCalls++; return "/picked"; } }, status: async () => ({ exists: true, isRepo: true, dirty: false, branch: "main" }) });
  const buttons = () => (shadow.children[0]?.children[0]?.children ?? []).filter((n) => String(n.tagName).toUpperCase() === "BUTTON").map((b) => b.textContent);
  const labels = buttons();
  assert.ok(labels.some((x) => x.includes(t("work.pickLocal"))));
  assert.ok(labels.some((x) => x.includes(t("work.pickBrowse"))));
  assert.ok(labels.some((x) => x.includes(t("work.pickManaged"))));
  assert.ok(labels.some((x) => x.includes(t("work.pickCancel"))));
  // 本地默认：立即 resolve null（服务端默认解析），对话框收起
  shadow.children[0].children[0].children.filter((n) => String(n.tagName).toUpperCase() === "BUTTON").find((b) => b.textContent.includes(t("work.pickLocal"))).onclick();
  assert.equal(await p1, null);
  const shadow2 = new FakeElement("shadow-root");
  const p2 = pickWorkspace(shadow2, { t, candidate: c, ui: {}, status: async () => ({ exists: false }) });
  shadow2.children[0].children[0].children.filter((n) => String(n.tagName).toUpperCase() === "BUTTON").find((b) => b.textContent.includes(t("work.pickCancel"))).onclick();
  assert.equal(await p2, undefined);   // 收敛 M2 Task 13：取消 = undefined（null 留给「本地默认检出」）
  const shadow3 = new FakeElement("shadow-root");
  const p3 = pickWorkspace(shadow3, { t, candidate: c, ui: {}, status: async () => ({ exists: false }) });
  shadow3.children[0].children[0].children.filter((n) => String(n.tagName).toUpperCase() === "BUTTON").find((b) => b.textContent.includes(t("work.pickManaged"))).onclick();
  assert.equal(await p3, "managed");
});

test("pickWorkspace：选择目录 → 脏态警示行 + confirm 双分支", async () => {
  const { pickWorkspace } = await import("../src/client/components/actions.mjs");
  const c = candidateForPicker();
  const statusCalls = [];
  const status = async (cwd) => { statusCalls.push(cwd); return { exists: true, isRepo: true, dirty: true, branch: "dev" }; };
  // confirm(true) → resolve cwd
  const shadow = new FakeElement("shadow-root");
  const confirms = [];
  const p1 = pickWorkspace(shadow, { t, candidate: c, ui: { pickDirectory: async () => "/picked/dir" }, status, confirm: (msg) => { confirms.push(msg); return true; } });
  const btns = () => shadow.children[0].children[0].children.filter((n) => String(n.tagName).toUpperCase() === "BUTTON");
  btns().find((b) => b.textContent.includes(t("work.pickBrowse"))).onclick();
  await new Promise((r) => setTimeout(r, 10));   // 宏等待：pickDir 两次 await 后 setButtons（微任务计数跨环境不齐）
  assert.deepEqual(statusCalls, ["/picked/dir"]);
  btns().find((b) => b.textContent.includes(t("work.pickProceed"))).onclick();
  await new Promise((r) => setTimeout(r, 10));
  assert.ok(confirms[0] && confirms[0].includes(t("work.dirtyHint")), "确认文案含脏态警示");
  assert.equal(await p1, "/picked/dir");
  // confirm(false) → resolve undefined（收敛 M2 Task 13：null 留给「本地默认检出」）
  const shadow2 = new FakeElement("shadow-root");
  const p2 = pickWorkspace(shadow2, { t, candidate: c, ui: { pickDirectory: async () => "/picked/dir" }, status, confirm: async () => false });
  const btns2 = () => shadow2.children[0].children[0].children.filter((n) => String(n.tagName).toUpperCase() === "BUTTON");
  btns2().find((b) => b.textContent.includes(t("work.pickBrowse"))).onclick();
  await new Promise((r) => setTimeout(r, 10));
  btns2().find((b) => b.textContent.includes(t("work.pickProceed"))).onclick();
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(await p2, undefined);   // 收敛 M2 Task 13：脏态确认框的「否」= undefined
  // 评审实施 I5：脏态分支的另两个取消出口也必须是 undefined——回退成 null 会把明确的取消变成「本地默认检出」
  const drive = async (shadow) => {
    const p = pickWorkspace(shadow, { t, candidate: c, ui: { pickDirectory: async () => "/picked/dir" }, status, confirm: async () => true });
    const btns = () => shadow.children[0].children[0].children.filter((n) => String(n.tagName).toUpperCase() === "BUTTON");
    btns().find((b) => b.textContent.includes(t("work.pickBrowse"))).onclick();
    await new Promise((r) => setTimeout(r, 10));
    return { p, btns };
  };
  const dirty3 = await drive(new FakeElement("shadow-root"));
  dirty3.btns().find((b) => b.textContent.includes(t("work.pickCancel"))).onclick();
  assert.equal(await dirty3.p, undefined, "脏态下点「取消」= undefined");
  const shadow4 = new FakeElement("shadow-root");
  const dirty4 = await drive(shadow4);
  shadow4.children[0].onclick({ target: shadow4.children[0] });
  assert.equal(await dirty4.p, undefined, "脏态下点遮罩 = undefined");
});

// ---- 开工会话（Work Session）Task 12：renderSessionsView（合并/徽章/兜底/空态） ----

// ---- 开工会话（Work Session）评审 impl#O1/O2：missing 行交付语义钉例 + 交付失败就地反馈 ----

// ---- 开工会话（Work Session）评审计划外建议②：gating+活跃行 → 只出「打开会话」，不再弹选择器后忽略 ----

test("rowActions：gating 且已有活跃 work 行 → 打开会话在、我来开不渲染（复用入口去重）", async () => {
  const { installActions } = await import("../src/client/components/actions.mjs");
  const hooks = installActions({ getLang: () => "zh-CN", openWorkSession: () => true, pickDirectory: null, sessionsFeed: () => [] });
  const detail = new FakeElement("div");
  const c = { key: "o/r#issue#1", repo: "o/r", type: "issue", number: 1, title: "t", stage: "gating",
    gates: { G1: null, G2: null, G3: null }, taskPackage: null, work: { sessionId: "dsh-l:work-x", cwd: "/w", approvalPolicy: null, updatedAt: 1 },
    triage: null, labels: [], history: [], meta: {}, pull: null };
  hooks.rowActions(detail, c, { t, view: { reload: async () => {}, shadow: new FakeElement("shadow") }, lang: "zh-CN" });
  const text = detail.textContent;
  assert.ok(text.includes(t("work.openBtn")), "打开会话在");
  // 收敛 M2 Task 14：整行文本断言改按钮域——行内「人工推翻」的下拉里有「开工」选项（recommendedActions.start），startBtn 改值后整行恒含该词
  assert.equal(find(detail, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent.includes(t("work.startBtn"))).length, 0, "开工按钮不渲染（避免弹选择器后被复用快路径忽略）");
});

test("rowActions：gating 无活跃行 → 开工在（fresh 正常入口不受影响）", async () => {
  const { installActions } = await import("../src/client/components/actions.mjs");
  const hooks = installActions({ getLang: () => "zh-CN", openWorkSession: () => true, pickDirectory: null, sessionsFeed: () => [] });
  const detail = new FakeElement("div");
  const c = { key: "o/r#issue#2", repo: "o/r", type: "issue", number: 2, title: "t", stage: "gating",
    gates: { G1: null, G2: null, G3: null }, taskPackage: null, work: null,
    triage: null, labels: [], history: [], meta: {}, pull: null };
  hooks.rowActions(detail, c, { t, view: { reload: async () => {}, shadow: new FakeElement("shadow") }, lang: "zh-CN" });
  assert.ok(detail.textContent.includes(t("work.startBtn")), "fresh 我来开在");
});

// ---- 移动触控 UX（2026-11-22 计划）：Task 2/3/4 断言 ----

const mkCandidate = (stage, work = null, g1 = null) => ({
  key: "o/r#issue#1", repo: "o/r", type: "issue", number: 1, title: "t",
  stage, gates: { G1: g1, G2: null, G3: null }, taskPackage: null, work,
  triage: null, labels: [], history: [], meta: {}, pull: null,
});

const rowBtnTexts = (detail) => [...detail.children].filter((n) => String(n.tagName).toUpperCase() === "DIV" && n.className.includes("ux-narrow")).flatMap((n) => [...n.children[0].children].filter((x) => String(x.tagName).toUpperCase() === "BUTTON").map((b) => b.textContent));

test("rowActions 状态映射：待拍板=开工；活跃行=打开会话唯一；重试态=开工（A-6：自动执行已删）", async () => {
  const { installActions } = await import("../src/client/components/actions.mjs");
  const hooks = installActions({ getLang: () => "zh-CN", openWorkSession: () => true, pickDirectory: null, sessionsFeed: () => [] });
  const view = { reload: async () => {}, shadow: new FakeElement("shadow") };
  // 待拍板 fresh
  let detail = new FakeElement("div");
  hooks.rowActions(detail, mkCandidate("gating"), { t, view, lang: "zh-CN" });
  let btns = rowBtnTexts(detail);
  assert.ok(btns.some((x) => x.includes(t("work.startBtn"))), "待拍板有开工");
  assert.equal(btns.some((x) => x.includes("G1 ")), false, "G1 放行 / 驳回按钮对不再渲染");
  assert.ok(!btns.some((x) => x.includes(t("work.openBtn"))), "无活跃行无打开会话");
  // 有活跃行（任意 stage）→ 打开会话唯一
  detail = new FakeElement("div");
  hooks.rowActions(detail, mkCandidate("building", { sessionId: "dsh-l:work-x", cwd: "/w" }), { t, view, lang: "zh-CN" });
  btns = rowBtnTexts(detail);
  assert.ok(btns.some((x) => x.includes(t("work.openBtn"))), "活跃行有打开会话");
  assert.ok(!btns.some((x) => x.includes(t("work.startBtn"))), "活跃行无我来开（互斥）");
  // 重试态：building + G1 pass + 无活跃行 → 我来开
  detail = new FakeElement("div");
  hooks.rowActions(detail, mkCandidate("building", null, { decision: "pass", note: "", via: "workbench-ui", at: "t" }), { t, view, lang: "zh-CN" });
  btns = rowBtnTexts(detail);
  assert.ok(btns.some((x) => x.includes(t("work.startBtn"))), "重试态有开工");
});

test("rowActions 开工路径映射（disc Task 1）：inbox/held/closed/shipped 首位=移到 待拍板；triaged 首位=开工；building/gating 不含", async () => {
  const { installActions } = await import("../src/client/components/actions.mjs");
  const hooks = installActions({ getLang: () => "zh-CN", openWorkSession: () => true, pickDirectory: null, sessionsFeed: () => [] });
  const view = { reload: async () => {}, shadow: new FakeElement("shadow") };
  const firstBtn = (stage) => {
    const d = new FakeElement("div");
    hooks.rowActions(d, mkCandidate(stage), { t, view, lang: "zh-CN" });
    const narrow = [...d.children].find((n) => n.className.includes("ux-narrow"));
    const primary = [...narrow.children].find((n) => n.className.includes("primary-actions"));
    const btns = [...primary.children].filter((x) => String(x.tagName).toUpperCase() === "BUTTON").map((b) => b.textContent);
    return { first: btns[0] ?? null, hasMove: btns.some((x) => x.includes(t("groups.gating")) && x.includes(t("actions.moveTo"))) };
  };
  for (const st of ["inbox", "held", "closed", "shipped"]) {
    const r = firstBtn(st);
    assert.equal(r.first, t("actions.moveTo") + " " + t("groups.gating"), st + " 首位应为移到 待拍板");
  }
  assert.equal(firstBtn("triaged").first, t("work.startBtn"), "triaged 首位=开工（design-v2 §20 第 28 条：已分诊可直接开工）");
  const rb = firstBtn("building");
  assert.equal(rb.hasMove, false, "building 不含移到 待拍板（disc#1）");
  const rg = firstBtn("gating");
  assert.equal(rg.hasMove, false, "gating 不含移到 待拍板（我来开已是主动作）");
});

test("rowActions 窄视口结构：details 折叠人工推翻 + stage-chips 组", async () => {
  const { installActions } = await import("../src/client/components/actions.mjs");
  const hooks = installActions({ getLang: () => "zh-CN", openWorkSession: () => true, pickDirectory: null, sessionsFeed: () => [] });
  const detail = new FakeElement("div");
  hooks.rowActions(detail, mkCandidate("gating"), { t, view: { reload: async () => {}, shadow: new FakeElement("shadow") }, lang: "zh-CN" });
  const narrow = [...detail.children].find((n) => n.className.includes("ux-narrow"));
  assert.ok(narrow, "ux-narrow 容器在");
  const detailsEl = [...narrow.children].find((n) => String(n.tagName).toUpperCase() === "DETAILS");
  assert.ok(detailsEl, "人工推翻收进 details");
  const sum = detailsEl.children.find((n) => String(n.tagName).toUpperCase() === "SUMMARY");
  assert.ok(sum && sum.textContent.includes(t("actions.overrideGroup")), "summary 为折叠摘要键");
  const chips = [...narrow.children].find((n) => n.className.includes("stage-chips"));
  assert.equal(chips.children.filter((x) => String(x.tagName).toUpperCase() === "BUTTON").length, 4, "阶段迁移 4 chips");
});

test("样式表触控层断言：:active 反馈 + 44px + 16px 表单 + :host 滚动修复（P0）", async () => {
  const fs = await import("node:fs");
  const src = fs.readFileSync(new URL("../src/client/components/workbench.mjs", import.meta.url), "utf8");
  const a = src.indexOf("const CSS = [");
  const b = src.indexOf("].join(", a);
  const joined = eval(src.slice(src.indexOf("[", a), b) + "]");
  const j = joined.join("\n");
  assert.ok(j.includes("button:active:not(:disabled){opacity:.72}"), ":active 触压反馈");
  assert.ok(j.includes("min-height:44px"), "44px 触控下限");
  assert.ok(j.includes("font-size:16px"), "iOS 表单 16px");
  assert.ok(j.includes("touch-action:manipulation"), "防双击缩放");
  assert.ok(j.includes(":host{overflow-y:auto !important}"), "P0 滚动修复（含 !important——React 内联 overflow:hidden 压制级联）");
});

test("header 单字态：三按钮 data-short 单字态 + aria-label 全文（Task 2）", async () => {
  const { installActions } = await import("../src/client/components/actions.mjs");
  const hooks = installActions({ getLang: () => "zh-CN", openWorkSession: () => true, pickDirectory: null, sessionsFeed: () => [] });
  const header = new FakeElement("header");
  hooks.header(header, { t, state: { settings: { intervalMinutes: 0 } }, view: { reload: async () => {}, shadow: new FakeElement("shadow") } });
  const btns = [...header.children].filter((n) => String(n.tagName).toUpperCase() === "BUTTON");
  const setBtn = btns.find((b) => (b.getAttribute("aria-label") || "").includes(t("settings.title")));
  assert.ok(setBtn, "设置按钮有 aria-label 全文");
  assert.equal(setBtn.dataset.short, t("settings.title").slice(0, 1), "设置按钮 data-short 单字（窄视口 ::after 用）");
  const fs = await import("node:fs");
  const wb = fs.readFileSync(new URL("../src/client/components/workbench.mjs", import.meta.url), "utf8");
  assert.ok((wb.match(/dataset\.short/g) || []).length >= 2, "刷新/退出已带 data-short（workbench 侧静态断言）");
});

test("candidateRow：chevron 随展开切换 + region/labelledby + 行高亮类", async () => {
  const { renderRow } = await import("../src/client/components/candidateRow.mjs");
  const c = { key: "o/r#issue#1", repo: "o/r", type: "issue", number: 1, title: "t", triage: { reason: "r", urgency: "P1", validity: "high", action: "start" } };
  const root = new FakeElement("div");
  const row = renderRow(root, c, t, { expanded: false, onToggle: () => {} });
  assert.equal(row.className.includes("rowActive"), false, "收起态无高亮类");
  const chev1 = row.children.find((n) => n.className === "ux-chev");
  assert.ok(chev1 && chev1.textContent === "▸", "收起 chevron ▸");
  const root2 = new FakeElement("div");
  renderRow(root2, c, t, { expanded: true, onToggle: () => {} });
  const row2 = root2.children[0];
  assert.ok(row2.className.includes("rowActive"), "展开态高亮类");
  assert.equal(row2.children.find((n) => n.className === "ux-chev").textContent, "▾", "展开 chevron ▾");
  const detail = root2.children.find((n) => n.className === "detail");
  assert.equal(detail.getAttribute("role"), "region", "detail role=region");
  assert.equal(detail.getAttribute("aria-labelledby"), row2.children.find((n) => String(n.tagName).toUpperCase() === "BUTTON").id, "labelledby 指向行标题");
});

test("rolesTab 对话框归位 Shadow DOM：新增角色弹层挂 container、canvas 语义底色（P0-5a）", async () => {
  const { renderRolesTab } = await import("../src/client/components/rolesTab.mjs");
  const container = new FakeElement("div");
  renderRolesTab(container, { t, workflow: { templates: [] }, view: { reload: async () => {} } });
  const newBtn = find(container, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("roles.new"))[0];
  assert.ok(newBtn, "新增角色按钮在场");
  newBtn.onclick();
  const overlay = byClass(container, "rtOverlay")[0];
  assert.ok(overlay, "对话框挂载于 container 子树（Shadow DOM 内，不落 document.body）");
  assert.ok(String(overlay.style.cssText).includes("position:fixed"), "遮罩保持 fixed 定位");
  const box = overlay.children[0];
  assert.ok(box && String(box.style.cssText).includes("background:canvas"), "卡底色走 canvas 语义 token（无浅色硬编码兜底）");
});

test("设置面板文案全部走 i18n（P0-5b）：actions.mjs 无硬编码中文回潮 + 双字典四键齐备", async () => {
  const fs = await import("node:fs");
  const src = fs.readFileSync(new URL("../src/client/components/actions.mjs", import.meta.url), "utf8");
  for (const literal of ["并发上限（1–4）", "默认模型：", "（加载中）", "（宿主未配置）"]) {
    assert.ok(!src.includes(literal), "硬编码字面量应删除: " + literal);
  }
  const { zhCN } = await import("../src/client/locale/zh-CN.mjs");
  const { en } = await import("../src/client/locale/en.mjs");
  const flat = (d, p = "") => Object.entries(d).flatMap(([k, v]) => (typeof v === "string" ? [p + k] : flat(v, p + k + ".")));
  const zhKeys = flat(zhCN); const enKeys = flat(en);
  for (const key of ["settings.concurrency", "settings.hostDefault", "settings.hostDefaultLoading", "settings.hostDefaultNone"]) {
    assert.ok(zhKeys.includes(key) && enKeys.includes(key), "双字典缺键: " + key);
  }
});

test("candidateRow：六态状态点 + 元数据脚注（P0-2/P0-6）", async () => {
  const { renderRow } = await import("../src/client/components/candidateRow.mjs");
  const mk = (over = {}) => ({ key: "o/r#issue#1", repo: "o/r", type: "issue", number: 1, title: "t", stage: "triaged", triage: { urgency: "P1", validity: "high", action: "start", reason: "r" }, ...over });
  const dotOf = (root) => find(root, (n) => typeof n.className === "string" && String(n.className).includes("stdot"))[0];
  const root1 = new FakeElement("div");
  renderRow(root1, mk(), t, { expanded: false, onToggle: () => {}, run: { status: "failed" }, seen: true });
  const dot1 = dotOf(root1);
  assert.ok(dot1 && String(dot1.className).includes("st-failed"), "failed run → st-failed");
  assert.equal(dot1.title, t("stateDot.failed"));
  const root2 = new FakeElement("div");
  renderRow(root2, mk({ stage: "building" }), t, { expanded: false, onToggle: () => {}, run: { status: "succeeded" }, seen: false });
  assert.ok(String(dotOf(root2).className).includes("st-unread"), "终态未读 → st-unread");
  const root3 = new FakeElement("div");
  renderRow(root3, mk({ meta: { ageDays: 3, comments: 4, reactionsTotal: 2 } }), t, { expanded: false, onToggle: () => {}, run: null, seen: false });
  const meta3 = find(root3, (n) => n.className === "rowmeta")[0];
  assert.ok(meta3, "脚注在场");
  assert.ok(meta3.textContent.includes("3d") && meta3.textContent.includes("💬4") && meta3.textContent.includes("▲2"), "脚注含年龄/评论/反应");
  const root4 = new FakeElement("div");
  renderRow(root4, mk({ type: "pull", pull: { draft: true, headRef: "x" }, meta: { ageDays: 1 } }), t, { expanded: false, onToggle: () => {} });
  assert.ok(find(root4, (n) => n.className === "rowmeta")[0].textContent.includes(t("candidate.draft")), "PR 草稿段");
  const root5 = new FakeElement("div");
  renderRow(root5, mk(), t, { expanded: false, onToggle: () => {} });
  const foot5 = find(root5, (n) => n.className === "rowmeta")[0];   // D9 之后第二行恒在：没有 meta 时只有那句话，前面不带分隔点
  assert.equal(foot5.textContent, "它说该做 · 真问题 · 很急");
  const root6 = new FakeElement("div");
  renderRow(root6, mk({ stage: "shipped" }), t, { expanded: false, onToggle: () => {} });
  assert.ok(String(dotOf(root6).className).includes("st-gating"), "shipped 未确认发版 → st-gating");
  const root7 = new FakeElement("div");
  renderRow(root7, mk({ stage: "building" }), t, { expanded: false, onToggle: () => {}, run: { status: "succeeded" }, seen: true });
  assert.ok(!String(dotOf(root7).className).includes("st-unread"), "seen:true 后非 unread（rev-impl S1 断言补全）");
});

test("candidateRow：delivery.prNumber → 脚注出『PR #n · 待合并』链接；merged → 已合并", async () => {
  const { renderRow } = await import("../src/client/components/candidateRow.mjs");
  const mk = (over = {}) => ({ key: "o/r#issue#1", repo: "o/r", type: "issue", number: 1, title: "t", stage: "shipped", triage: null, ...over });
  const root = new FakeElement("div");
  renderRow(root, mk({ delivery: { prNumber: 81, prUrl: "https://github.com/o/r/pull/81", merged: false, mergedAt: null }, meta: { ageDays: 3 } }), t, { expanded: false, onToggle: () => {} });
  const meta = find(root, (n) => n.className === "rowmeta")[0];
  assert.ok(meta.textContent.includes("PR #81"), "脚注含 PR 号");
  assert.ok(meta.textContent.includes(t("delivery.pending")), "待合并标记");
  const link = find(meta, (n) => String(n.tagName).toUpperCase() === "A")[0];
  assert.ok(link, "链接在场");
  assert.equal(link.href, "https://github.com/o/r/pull/81");
  assert.equal(link.target, "_blank"); assert.equal(link.rel, "noopener");
  const root2 = new FakeElement("div");
  renderRow(root2, mk({ delivery: { prNumber: 81, prUrl: "u", merged: true, mergedAt: "t" } }), t, { expanded: false, onToggle: () => {} });
  assert.ok(find(root2, (n) => n.className === "rowmeta")[0].textContent.includes(t("delivery.merged")), "已合并标记");
});


test("rowActions 吞错就地呈现：stage 失败写 errLine 且不被重绘抹除，成功清除（P0-5c/rev-impl B1）", async () => {
  const { installActions } = await import("../src/client/components/actions.mjs");
  let fail = true;
  let reloads = 0;
  const hooks = installActions({
    getLang: () => "zh-CN", openWorkSession: () => true, pickDirectory: null, sessionsFeed: () => [],
    deps: { api: { stage: async () => { if (fail) throw new Error("boom"); return {}; } } },
  });
  const view = { reload: async () => { reloads++; }, shadow: new FakeElement("shadow") };
  const d = new FakeElement("div");
  hooks.rowActions(d, mkCandidate("triaged"), { t, view, lang: "zh-CN" });
  const settle = () => new Promise((r) => setTimeout(r, 0));
  const errLine = () => find(d, (n) => n.className === "rowerr")[0];
  assert.ok(errLine(), "errLine 就位（detail 顶部）");
  assert.equal(errLine().style.display, "none", "初始不可见");
  const narrow = [...d.children].find((n) => n.className.includes("ux-narrow"));
  const chipsRow = [...narrow.children].find((n) => n.className.includes("stage-chips"));
  const moveBtn = [...chipsRow.children].find((b) => b.textContent.includes(t("groups.gating")));
  moveBtn.onclick();
  await settle();
  assert.equal(errLine().style.display, "block", "失败后可见");
  assert.ok(errLine().textContent.includes(t("errors.actionFailed")) && errLine().textContent.includes("boom"), "错误文案=操作失败+消息");
  assert.equal(reloads, 0, "失败不触发重绘（重绘会立即抹掉错误行，rev-impl B1）");
  fail = false;
  moveBtn.onclick();
  await settle();
  assert.equal(errLine().style.display, "none", "成功后清除");
  assert.equal(reloads, 1, "成功路径仍走 reload 刷新");
});

test("bar「分诊待分诊」按钮（P-16）：文字带 inbox 计数、没 inbox 时禁用、点击交给 view.triageInbox（与自动读共用 busy 闸与结果行）", async () => {
  const { installActions } = await import("../src/client/components/actions.mjs");
  const handed = [];
  const hooks = installActions({ getLang: () => "zh-CN", openWorkSession: () => true, pickDirectory: null, sessionsFeed: () => [], deps: { api: { triage: async () => { throw new Error("不该直接调 api.triage"); } } } });
  const bar = new FakeElement("div");
  hooks.bar(bar, { t, state: { candidates: [{ key: "o/r#issue#1", stage: "inbox", type: "issue", repo: "o/r", triage: null }] }, filters: { type: "all", repo: "all", urgency: "all" }, view: { reload: async () => {}, triageInbox: async () => { handed.push(1); } } });
  const batchBtn = find(bar, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent.includes(t("actions.triageBatch")))[0];
  assert.equal(batchBtn.textContent, t("actions.triageBatch") + " (1)", "文字带 inbox 计数");
  batchBtn.onclick();
  await new Promise((r) => setTimeout(r, 0));
  assert.deepEqual(handed, [1], "点击交给 view.triageInbox（不直接调 api.triage）");
  const bar2 = new FakeElement("div");
  hooks.bar(bar2, { t, state: { candidates: [] }, filters: { type: "all", repo: "all", urgency: "all" }, view: { reload: async () => {}, triageInbox: async () => {} } });
  assert.equal(find(bar2, (n) => String(n.tagName).toUpperCase() === "BUTTON")[0].disabled, true, "没 inbox 时禁用");
});

test("过滤升级：type 计数 chips + stage 下拉 + 清除含 stage（P1-3/P1-6/S4；A-6：顶部管线删，strip 联动随删）", async () => {
  const { mountWorkbench } = await import("../src/client/components/workbench.mjs");
  const { installActions } = await import("../src/client/components/actions.mjs");
  const c1 = { key: "o/r#issue#1", repo: "o/r", type: "issue", number: 1, title: "t1", stage: "inbox", triage: null };
  const c2 = { key: "o/r#pull#2", repo: "o/r", type: "pull", number: 2, title: "t2", stage: "triaged", triage: null };
  const mkStub = (candidates) => ({
    state: async () => ({ auth: { account: "iasiv5", login: "iasiv5", credential: { configured: true, healthy: true, verifiedAt: null, rateLimitedUntil: null } }, watch: { repos: ["o/r"] }, snapshots: { lastIngestAt: null, perRepo: {} }, settings: { intervalMinutes: 0 }, candidates, runs: [], workflow: { templates: [{ id: "loop-v1", name: "Loop v1", nodes: [{ id: "g1", name: "G1", type: "gate" }, { id: "build", name: "build", type: "agent" }] }] }, ingestLog: [] }),
    auth: async () => ({ gates: { ghInstalled: true, ghLogin: true, credentialOk: true }, viewerLogin: "iasiv5", credential: { configured: true, healthy: true, verifiedAt: null, rateLimitedUntil: null } }),
    workSessions: async () => ({ items: [] }),
    refresh: async () => ({ authenticated: true }),
  });
  const settle = () => new Promise((r) => setTimeout(r, 5));
  const mkShadow = () => { const s = new FakeElement("shadow"); s.host = new FakeElement("host"); return s; };
  const shadow = mkShadow();
  const apiStub = mkStub([c1, c2]);
  mountWorkbench(shadow, { getLang: () => "zh-CN", build: "t", deps: { api: apiStub }, extend: installActions({ getLang: () => "zh-CN", openWorkSession: () => true, pickDirectory: null, sessionsFeed: () => [], deps: { api: apiStub } }) });   // strip/bar 钩子经 extend 渲染
  await settle();
  const rows = () => find(shadow, (n) => n.className === "row");
  // type 计数 chips
  const chips = find(shadow, (n) => typeof n.className === "string" && String(n.className).includes("typechip"));
  assert.equal(chips.length, 3, "三枚 type chips");
  assert.ok(chips[0].textContent.includes("2") && chips[1].textContent.includes("1") && chips[2].textContent.includes("1"), "计数正确");
  chips[2].onclick();
  await settle();
  assert.equal(rows().length, 1, "PR chip 过滤后只剩 1 行");
  chips[0].onclick();
  await settle();
  assert.equal(rows().length, 2, "全部 chip 复位");
  // stage 下拉
  const stageSel = find(shadow, (n) => String(n.tagName).toUpperCase() === "SELECT" && n.getAttribute("aria-label") === t("filters.stage"))[0];
  assert.ok(stageSel, "stage 下拉在场");
  stageSel.value = "triaged";
  stageSel.onchange();
  await settle();
  assert.equal(rows().length, 1, "stage=triaged 剩 1 行");
  // 清除过滤纳入 stage（S4）
  const urgencySel = find(shadow, (n) => String(n.tagName).toUpperCase() === "SELECT" && n.getAttribute("aria-label") === t("filters.urgency"))[0];
  urgencySel.value = "P0";
  urgencySel.onchange();
  await settle();
  const emptyBox = find(shadow, (n) => n.className === "empty")[0];
  const clearBtn = find(emptyBox, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("emptyStates.clearFilters"))[0];
  clearBtn.onclick();
  await settle();
  const stageSel2 = find(shadow, (n) => String(n.tagName).toUpperCase() === "SELECT" && n.getAttribute("aria-label") === t("filters.stage"))[0];
  assert.equal(stageSel2.value, "all", "清除过滤复位 stage");
  assert.equal(rows().length, 2, "清除后全量");
});

test("pinned filters：保存/应用/删除/跨 mount 持久（P1-3 后半）", async () => {
  const { mountWorkbench } = await import("../src/client/components/workbench.mjs");
  const c1 = { key: "o/r#issue#1", repo: "o/r", type: "issue", number: 1, title: "t1", stage: "inbox", triage: { urgency: "P0" } };
  const storage = (() => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; })();
  const apiStub = {
    state: async () => ({ auth: { account: "iasiv5", login: "iasiv5", credential: { configured: true, healthy: true, verifiedAt: null, rateLimitedUntil: null } }, watch: { repos: ["o/r"] }, snapshots: { lastIngestAt: null, perRepo: {} }, settings: { intervalMinutes: 0 }, candidates: [c1], runs: [], workflow: { templates: [] }, ingestLog: [] }),
    auth: async () => ({ gates: { ghInstalled: true, ghLogin: true, credentialOk: true }, viewerLogin: "iasiv5", credential: { configured: true, healthy: true, verifiedAt: null, rateLimitedUntil: null } }),
    workSessions: async () => ({ items: [] }),
    refresh: async () => ({ authenticated: true }),
  };
  const settle = () => new Promise((r) => setTimeout(r, 5));
  const mkShadow = () => { const s = new FakeElement("shadow"); s.host = new FakeElement("host"); return s; };
  const shadow = mkShadow();
  mountWorkbench(shadow, { getLang: () => "zh-CN", build: "t", deps: { api: apiStub }, storage });
  await settle();
  const saveBtn = () => find(shadow, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("filters.saveCurrent"))[0];
  assert.ok(saveBtn(), "存为常用按钮在场");
  assert.equal(saveBtn().disabled, true, "默认过滤时禁用");
  const urgencySel = find(shadow, (n) => String(n.tagName).toUpperCase() === "SELECT" && n.getAttribute("aria-label") === t("filters.urgency"))[0];
  urgencySel.value = "P0";
  urgencySel.onchange();
  await settle();
  assert.equal(saveBtn().disabled, false, "有过滤后可存");
  saveBtn().onclick();
  await settle();
  const pinChips = () => find(shadow, (n) => typeof n.className === "string" && String(n.className).includes("pinchip"));
  assert.equal(pinChips().length, 1, "pin chip 出现");
  assert.ok(pinChips()[0].textContent.includes(t("urgency.P0")), "label 含紧急度");
  // 应用
  urgencySel.value = "all";
  urgencySel.onchange();
  await settle();
  pinChips()[0].onclick();
  await settle();
  const urgencySel2 = find(shadow, (n) => String(n.tagName).toUpperCase() === "SELECT" && n.getAttribute("aria-label") === t("filters.urgency"))[0];   // paint 全量重建，需重查
  assert.equal(urgencySel2.value, "P0", "点 pin 应用过滤");
  // 删除
  const rm = find(shadow, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("filters.pinRemove"))[0];
  rm.onclick();
  await settle();
  assert.equal(pinChips().length, 0, "删除后 pin 消失");
  // 持久：重新保存 → 新 mount 同 storage 仍在
  urgencySel.value = "P0";
  urgencySel.onchange();
  await settle();
  saveBtn().onclick();
  await settle();
  const shadow2 = mkShadow();
  mountWorkbench(shadow2, { getLang: () => "zh-CN", build: "t", deps: { api: apiStub }, storage });
  await settle();
  assert.equal(find(shadow2, (n) => typeof n.className === "string" && String(n.className).includes("pinchip")).length, 1, "跨 mount 持久");
});

test("runDetail 节点/历史两槽位：静态键标签/倒序/空态（P1-5）", async () => {
  const { renderRunDetail } = await import("../src/client/components/runDetail.mjs");
  const run = {
    id: "run-1", status: "running",
    nodeStatuses: [
      { id: "g1", name: "G1", type: "gate", status: "succeeded", error: null },
      { id: "build", name: "build", type: "agent", status: "failed", error: "boom" },
      { id: "verify", name: "verify", type: "script", status: "pending", error: null },
    ],
    history: [{ at: "t1", event: "e1", detail: "" }, { at: "t2", event: "e2", detail: "d2" }],
  };
  const wrap = new FakeElement("div");
  renderRunDetail(wrap, { t, run });
  assert.deepEqual(find(wrap, (n) => n.className === "rvnname").map((n) => n.textContent), ["G1", "build", "verify"]);
  assert.ok(wrap.textContent.includes(t("run.status.succeeded")), "白名单态走 run.status.* 静态键");
  assert.ok(wrap.textContent.includes(t("nodeState.pending")), "pending 走 nodeState.* 静态键（B2）");
  assert.ok(wrap.textContent.includes("boom"), "failed error 文本在场");
  const histTab = find(wrap, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("run.tabHistory"))[0];
  histTab.onclick();
  assert.ok(wrap.textContent.indexOf("e2") !== -1 && wrap.textContent.indexOf("e2") < wrap.textContent.indexOf("e1"), "历史倒序（新事件在前）");
  assert.ok(wrap.textContent.includes("d2"), "detail 呈现");
  const wrap2 = new FakeElement("div");
  renderRunDetail(wrap2, { t, run: { nodeStatuses: [], history: [] } });
  find(wrap2, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("run.tabHistory"))[0].onclick();
  assert.ok(wrap2.textContent.includes(t("run.emptyHistory")), "空历史文案");
});

test("actions runRow 详情 toggle 展开/收起（P1-5）", async () => {
  const { installActions } = await import("../src/client/components/actions.mjs");
  const hooks = installActions({ getLang: () => "zh-CN", openWorkSession: () => true, pickDirectory: null, sessionsFeed: () => [] });
  const state = { candidates: [{ ...mkCandidate("building"), currentRunId: "run-1" }], runs: [{ id: "run-1", candidateKey: "o/r#issue#1", status: "running", waitingGate: null, waitingGateId: null, currentNodeIds: ["build"], failedNodeIds: [], cancelledNodeIds: [], models: {}, templateId: "loop-v1", error: null, waitingSince: null, history: [{ at: "t1", event: "e1", detail: "" }], nodeStatuses: [{ id: "build", name: "build", type: "agent", status: "running", error: null }] }], workflow: { templates: [] } };
  const stripEl = new FakeElement("div");
  hooks.strip(stripEl, { t, state });   // lastRuns 数据源（rowActions runBlock 依赖）
  const d = new FakeElement("div");
  hooks.rowActions(d, { ...mkCandidate("building"), currentRunId: "run-1" }, { t, view: { reload: async () => {} }, lang: "zh-CN" });
  const detailBtn = find(d, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("run.detail"))[0];
  assert.ok(detailBtn, "详情 toggle 按钮在场");
  assert.equal(find(d, (n) => n.className === "rundetail").length, 0, "初始收起");
  const settle = () => new Promise((r) => setTimeout(r, 0));   // withPending 异步恢复间隙（真实点击天然存在）
  detailBtn.onclick();
  await settle();
  const panel = find(d, (n) => n.className === "rundetail")[0];
  assert.ok(panel && panel.textContent.includes("build"), "展开渲染节点视图");
  assert.notEqual(panel._parent.style.display, "none", "展开可见");
  detailBtn.onclick();
  await settle();
  assert.equal(panel._parent.style.display, "none", "再点收起（toggle 在外层 detailWrap）");
});

test("rowActions run 行：按候选汇总全部 run 的会话（run 新→旧），逐个成「打开 · 节点名」按钮，点击走 openWorkSession", async () => {
  const opened = [];
  const { installActions } = await import("../src/client/components/actions.mjs");
  const hooks = installActions({ getLang: () => "zh-CN", openWorkSession: (id) => { opened.push(id); return true; }, pickDirectory: null, sessionsFeed: () => [] });
  const run = { id: "run-1", candidateKey: "o/r#issue#1", status: "waiting", waitingGate: "g2", waitingGateId: "G2", currentNodeIds: ["g2"], failedNodeIds: [], cancelledNodeIds: [], models: {}, templateId: "loop-v1", error: null, waitingSince: null, history: [], nodeStatuses: [],
    sessions: [{ nodeId: "mr-open", nodeName: "发起 MR", sessionId: "dsh-l:run-1:mr-open:2" }, { nodeId: "build", nodeName: "build", sessionId: "dsh-l:run-1:build:2" }] };
  const runOld = { ...run, id: "run-0", status: "failed", sessions: [{ nodeId: "verify", nodeName: "verify", sessionId: "dsh-l:run-0:verify:2" }, { nodeId: "build", nodeName: "build", sessionId: "dsh-l:run-1:build:2" }] };   // 末项与 run 重复，钉去重
  hooks.strip(new FakeElement("div"), { t, state: { candidates: [], runs: [runOld, run], workflow: { templates: [] } } });
  const d = new FakeElement("div");
  hooks.rowActions(d, { ...mkCandidate("gating"), currentRunId: "run-1" }, { t, view: { reload: async () => {} }, lang: "zh-CN" });
  const btns = find(d, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent.startsWith(t("sessions.open") + " · "));
  assert.deepEqual(btns.map((b) => b.textContent), ["打开 · 发起 MR", "打开 · build", "打开 · verify"]);
  btns[1].onclick();
  await new Promise((r) => setTimeout(r, 0));
  assert.deepEqual(opened, ["dsh-l:run-1:build:2"]);
});

test("withPending：pending 态 + 失败原位恢复（P1-2）", async () => {
  const { withPending } = await import("../src/client/components/uiFeedback.mjs");
  const b = new FakeElement("button");
  let fail = true;
  const p = withPending(b, async () => { if (fail) throw new Error("x"); });
  const done = p();
  assert.equal(b.disabled, true, "执行即禁用");
  assert.equal(b.dataset.pending, "1", "pending 标记");
  await done.catch(() => {});
  assert.equal(b.disabled, false, "失败原位恢复（不重绘路径）");
  assert.equal(b.dataset.pending, "", "pending 标记清除");
  fail = false;
  await p();
  assert.equal(b.disabled, false, "成功后亦恢复");
});

test("paint 保留滚动位置与焦点（P1-2）", async () => {
  const { mountWorkbench } = await import("../src/client/components/workbench.mjs");
  const cand = { key: "o/r#issue#1", repo: "o/r", type: "issue", number: 1, title: "t", stage: "inbox", triage: null };
  const apiStub = {
    state: async () => ({ auth: { account: "iasiv5", login: "iasiv5", credential: { configured: true, healthy: true, verifiedAt: null, rateLimitedUntil: null } }, watch: { repos: ["o/r"] }, snapshots: { lastIngestAt: null, perRepo: {} }, settings: { intervalMinutes: 0 }, candidates: [cand], runs: [], workflow: { templates: [] }, ingestLog: [] }),
    auth: async () => ({ gates: { ghInstalled: true, ghLogin: true, credentialOk: true }, viewerLogin: "iasiv5", credential: { configured: true, healthy: true, verifiedAt: null, rateLimitedUntil: null } }),
    workSessions: async () => ({ items: [] }),
    refresh: async () => ({ authenticated: true }),
  };
  const settle = () => new Promise((r) => setTimeout(r, 5));
  const shadow = new FakeElement("shadow"); shadow.host = new FakeElement("host");
  mountWorkbench(shadow, { getLang: () => "zh-CN", build: "t", deps: { api: apiStub } });
  await settle();
  const mainEl = find(shadow, (n) => String(n.tagName).toUpperCase() === "MAIN")[0];
  mainEl.scrollTop = 88;
  const rowTitle = find(shadow, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.className === "title")[0];
  shadow.activeElement = rowTitle;   // 模拟焦点在行标题（真实 DOM 由 shadow.activeElement 提供）
  const oldKey = rowTitle.dataset.navKey;
  assert.ok(oldKey, "paint 已为可交互元素标 navKey");
  const urgencySel = find(shadow, (n) => String(n.tagName).toUpperCase() === "SELECT" && n.getAttribute("aria-label") === t("filters.urgency"))[0];
  urgencySel.value = "all";
  urgencySel.onchange();
  await settle();
  const mainEl2 = find(shadow, (n) => String(n.tagName).toUpperCase() === "MAIN")[0];
  assert.notEqual(mainEl2, mainEl, "paint 重建了 main");
  assert.equal(mainEl2.scrollTop, 88, "滚动位置保留");
  const newTitle = find(shadow, (n) => n.dataset?.navKey === oldKey)[0];
  assert.ok(newTitle && newTitle !== rowTitle, "新树存在同 navKey 元素");
  assert.ok((newTitle.focusCalls ?? 0) >= 1, "焦点恢复（focus 被调）");
});

test("多选 + 批量动作：勾选/批量关闭/批量推翻统一理由/部分失败保留勾选（P1-7/B4）", async () => {
  const { mountWorkbench } = await import("../src/client/components/workbench.mjs");
  const { installActions } = await import("../src/client/components/actions.mjs");
  const c1 = { key: "o/r#issue#1", repo: "o/r", type: "issue", number: 1, title: "t1", stage: "triaged", triage: null };
  const c2 = { key: "o/r#issue#2", repo: "o/r", type: "issue", number: 2, title: "t2", stage: "triaged", triage: null };
  const calls = [];
  let failKey = null;
  let stateCalls = 0;   // B4/S4：reload 语义间谍——view.reload 必经 api.state 重取
  const apiStub = {
    state: async () => { stateCalls++; return { auth: { account: "iasiv5", login: "iasiv5", credential: { configured: true, healthy: true, verifiedAt: null, rateLimitedUntil: null } }, watch: { repos: ["o/r"] }, snapshots: { lastIngestAt: null, perRepo: {} }, settings: { intervalMinutes: 0 }, candidates: [c1, c2], runs: [], workflow: { templates: [] }, ingestLog: [] }; },
    auth: async () => ({ gates: { ghInstalled: true, ghLogin: true, credentialOk: true }, viewerLogin: "iasiv5", credential: { configured: true, healthy: true, verifiedAt: null, rateLimitedUntil: null } }),
    workSessions: async () => ({ items: [] }),
    refresh: async () => ({ authenticated: true }),
    stage: async (key, stage, note) => { if (key === failKey) throw new Error("boom"); calls.push(["stage", key, stage]); return {}; },
    override: async (payload) => { if (payload.key === failKey) throw new Error("boom"); calls.push(["override", payload]); return {}; },
  };
  const settle = () => new Promise((r) => setTimeout(r, 5));
  const shadow = new FakeElement("shadow"); shadow.host = new FakeElement("host");
  mountWorkbench(shadow, { getLang: () => "zh-CN", build: "t", deps: { api: apiStub }, extend: installActions({ getLang: () => "zh-CN", openWorkSession: () => true, pickDirectory: null, sessionsFeed: () => [], deps: { api: apiStub } }) });
  await settle();
  find(shadow, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("batch2.more"))[0].onclick();   // A2（A-4）：批量模式默认关，先开
  await settle();
  const checks = find(shadow, (n) => String(n.getAttribute("role")) === "checkbox");
  assert.equal(checks.length, 2, "两行复选框");
  assert.equal(find(shadow, (n) => n.className === "batchbar").length, 0, "空选择无批量栏");
  checks[0].onclick();
  checks[1].onclick();
  await settle();
  const batchBar = find(shadow, (n) => n.className === "batchbar")[0];
  assert.ok(batchBar && batchBar.textContent.includes(t("batch.selected").replace("{n}", "2")), "批量栏出现含计数");
  // 批量关闭（全成功 → reload + 清勾选）
  find(batchBar, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("batch2.drop"))[0].onclick();   // A2（A-4）：「关闭所选」并入「不做所选」
  await settle();
  assert.equal(calls.filter((x) => x[0] === "stage").length, 2, "逐 key stage");
  assert.ok(calls.filter((x) => x[0] === "stage").every((x) => x[2] === "closed"), "目标阶段 closed");
  assert.equal(find(shadow, (n) => n.className === "batchbar").length, 0, "成功后批量栏消失（清勾选 + reload）");
  assert.ok(stateCalls > 0, "全成功路径 reload（api.state 重取）");
  // 批量推翻（全成功）：reason 草稿清空（计划 §6 契约，rev-impl-p1 S2）
  const checks3 = find(shadow, (n) => String(n.getAttribute("role")) === "checkbox");
  checks3[0].onclick(); checks3[1].onclick();
  await settle();
  find(shadow, (n) => n.className === "batchbar")[0].children.find((n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("batch.override")).onclick();
  await settle();
  const reasonFull = find(shadow, (n) => n.className === "batchreason")[0];
  reasonFull.value = "草稿1";
  reasonFull.oninput?.();
  find(shadow, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("actions.override"))[0].onclick();
  await settle();
  // 重开表单验证草稿已清空（rev-impl-p1 S2 双向钉死）：重新勾选 → 开表单 → reason 为空
  const checks4 = find(shadow, (n) => String(n.getAttribute("role")) === "checkbox");
  checks4[0].onclick(); checks4[1].onclick();
  await settle();
  find(shadow, (n) => n.className === "batchbar")[0].children.find((n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("batch.override")).onclick();
  await settle();
  const reasonAfterFull = find(shadow, (n) => n.className === "batchreason")[0];
  assert.equal(reasonAfterFull.value, "", "全成后重开表单草稿已清空（rev-impl-p1 S2 双向钉死）");
  find(shadow, (n) => n.className === "batchbar")[0].children.find((n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("batch.override")).onclick();   // 收起
  await settle();
  // 批量推翻（部分失败：c2 失败）——reopen 步骤已选中 c1/c2，直接复用现有选择集
  failKey = "o/r#issue#2";
  const batchBar2 = find(shadow, (n) => n.className === "batchbar")[0];
  find(batchBar2, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("batch.override"))[0].onclick();
  await settle();
  const reason = find(shadow, (n) => n.className === "batchreason")[0];
  reason.value = "统一理由";
  reason.oninput?.();   // 真实打字逐键触发 oninput 写回闭包态
  const stateCallsBefore = stateCalls;
  const ovBefore = calls.filter((x) => x[0] === "override").length;
  const submit = find(shadow, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("actions.override"))[0];
  submit.onclick();
  await settle();
  assert.equal(stateCalls, stateCallsBefore, "部分失败不 reload（view.reload 必经 api.state 重取，B4/S4）");
  const ovCalls = calls.filter((x) => x[0] === "override").slice(ovBefore);   // 基线差值：仅本批
  assert.equal(ovCalls.length, 1, "逐 key override（stub 对失败键抛错前不记账，成功键=1）");
  assert.equal(ovCalls[0][1].key, "o/r#issue#1", "成功键正确");
  assert.ok(ovCalls.every((x) => x[1].reason === "统一理由"), "统一理由随包提交");
  const noticeEl = find(shadow, (n) => n.className === "error")[0];
  assert.ok(noticeEl && noticeEl.textContent.includes(t("batch.done").replace("{ok}", "1").replace("{fail}", "1")), "部分失败汇总 notice");
  const checksAfter = find(shadow, (n) => String(n.getAttribute("role")) === "checkbox");
  assert.equal(checksAfter.find((n) => n.dataset.key === "o/r#issue#1").getAttribute("aria-checked"), "false", "成功键移出选择集");
  assert.equal(checksAfter.find((n) => n.dataset.key === "o/r#issue#2").getAttribute("aria-checked"), "true", "失败键保留勾选（原位重试，B4）");
  const reasonKept = find(shadow, (n) => n.className === "batchreason")[0];
  assert.equal(reasonKept.value, "统一理由", "部分失败草稿保留（闭包态）");
});

test("keynav 键位分派纯逻辑：j/k 钳位/Enter/x/?/typing 忽略/修饰键忽略/pd 仅消费；数字键不再消费（P1-1；A-6）", async () => {
  const { createKeyHandler } = await import("../src/client/components/keynav.mjs");
  const ev = (key, over = {}) => ({ key, ctrlKey: false, metaKey: false, altKey: false, target: { tagName: "DIV" }, preventDefaultCalls: 0, preventDefault() { this.preventDefaultCalls++; }, ...over });
  let cursor = -1;
  const rowActions = []; const selects = []; let helped = 0;
  const handler = createKeyHandler({
    getCursor: () => cursor, setCursor: (i) => { cursor = i; },
    getRowCount: () => 3, rowAction: (i) => rowActions.push(i), rowSelect: (i) => selects.push(i), onHelp: () => { helped++; },
  });
  handler(ev("j")); handler(ev("j")); handler(ev("j"));
  assert.equal(cursor, 2, "j 下移并钳到末行");
  handler(ev("k"));
  assert.equal(cursor, 1, "k 上移");
  handler(ev("Enter"));
  assert.deepEqual(rowActions, [1], "Enter 展开当前行");
  handler(ev(" "));
  assert.deepEqual(rowActions, [1, 1], "Space 同展开");
  handler(ev("x"));
  assert.deepEqual(selects, [1], "x 勾选当前行");
  const e4 = ev("3");
  handler(e4);
  assert.equal(e4.preventDefaultCalls, 0, "数字键不再消费（A-6：tabSwitch 已删）");
  handler(ev("?"));
  assert.equal(helped, 1, "? 打开帮助");
  handler(ev("j", { target: { tagName: "INPUT" } }));
  assert.equal(cursor, 1, "输入焦点内忽略");
  handler(ev("j", { ctrlKey: true }));
  assert.equal(cursor, 1, "修饰键忽略");
  const e2 = ev("z");
  handler(e2);
  assert.equal(e2.preventDefaultCalls, 0, "未消费键不 preventDefault");
  const e3 = ev("j");
  handler(e3);
  assert.equal(e3.preventDefaultCalls, 1, "消费键 preventDefault");
});

test("openHelp 浮层：标题/键位行/关闭（P1-1）", async () => {
  const { openHelp } = await import("../src/client/components/keynav.mjs");
  const anchor = new FakeElement("div");
  const inst = openHelp(anchor, t);
  const dlg = anchor.children.find((n) => String(n.className).includes("kbdhelp"));
  assert.ok(dlg && String(dlg.style.cssText).includes("position:fixed"), "浮层 fixed");
  assert.ok(dlg.textContent.includes(t("kbd.title")) && dlg.textContent.includes(t("kbd.jk")), "标题与键位行在场");
  const closeBtn = find(dlg, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("kbd.close"))[0];
  closeBtn.onclick();
  assert.equal(anchor.children.find((n) => String(n.className).includes("kbdhelp")), undefined, "关闭即移除");
  // 28px 判例已由 design-lint 内联 min-height 全量规则覆盖（P2 retro #2）
});

test("workbench 键盘接线：host keydown 安装 + dispose 对称（P1-1/S5）", async () => {
  const { mountWorkbench } = await import("../src/client/components/workbench.mjs");
  const cand = { key: "o/r#issue#1", repo: "o/r", type: "issue", number: 1, title: "t", stage: "inbox", triage: null };
  const apiStub = {
    state: async () => ({ auth: { account: "iasiv5", login: "iasiv5", credential: { configured: true, healthy: true, verifiedAt: null, rateLimitedUntil: null } }, watch: { repos: ["o/r"] }, snapshots: { lastIngestAt: null, perRepo: {} }, settings: { intervalMinutes: 0 }, candidates: [cand], runs: [], workflow: { templates: [] }, ingestLog: [] }),
    auth: async () => ({ gates: { ghInstalled: true, ghLogin: true, credentialOk: true }, viewerLogin: "iasiv5", credential: { configured: true, healthy: true, verifiedAt: null, rateLimitedUntil: null } }),
    workSessions: async () => ({ items: [] }),
    refresh: async () => ({ authenticated: true }),
  };
  const shadow = new FakeElement("shadow"); shadow.host = new FakeElement("host");
  const view = mountWorkbench(shadow, { getLang: () => "zh-CN", build: "t", deps: { api: apiStub } });
  await new Promise((r) => setTimeout(r, 5));
  assert.ok((shadow._listeners ?? []).some(([k]) => k === "keydown"), "keydown 监听安装于 shadow 根（rev-impl-p1 B1：不挂 host）");
  assert.ok(!(shadow.host._listeners ?? []).some(([k]) => k === "keydown"), "host 上不挂 keydown（重定向击穿 typing 守卫）");
  view.dispose();
  assert.ok(!(shadow._listeners ?? []).some(([k]) => k === "keydown"), "dispose 对称移除（S5）");
});

test("motion token + reduced-motion 对账（P1-8/S12；A-6：tab 指示条随标签页删）", async () => {
  const { mountWorkbench } = await import("../src/client/components/workbench.mjs");
  const cand = { key: "o/r#issue#1", repo: "o/r", type: "issue", number: 1, title: "t", stage: "inbox", triage: null };
  const apiStub = {
    state: async () => ({ auth: { account: "iasiv5", login: "iasiv5", credential: { configured: true, healthy: true, verifiedAt: null, rateLimitedUntil: null } }, watch: { repos: ["o/r"] }, snapshots: { lastIngestAt: null, perRepo: {} }, settings: { intervalMinutes: 0 }, candidates: [cand], runs: [], workflow: { templates: [] }, ingestLog: [] }),
    auth: async () => ({ gates: { ghInstalled: true, ghLogin: true, credentialOk: true }, viewerLogin: "iasiv5", credential: { configured: true, healthy: true, verifiedAt: null, rateLimitedUntil: null } }),
    workSessions: async () => ({ items: [] }),
    refresh: async () => ({ authenticated: true }),
  };
  const shadow = new FakeElement("shadow"); shadow.host = new FakeElement("host");
  mountWorkbench(shadow, { getLang: () => "zh-CN", build: "t", deps: { api: apiStub } });
  await new Promise((r) => setTimeout(r, 5));
  const styleEl = find(shadow, (n) => String(n.tagName).toUpperCase() === "STYLE")[0];
  assert.ok(styleEl, "style 在场");
  const css = String(styleEl.textContent ?? "");
  assert.ok(css.includes("--dshl-dur-1") && css.includes("--dshl-dur-2") && css.includes("--dshl-ease"), "motion token 在场");
  assert.ok(css.includes("prefers-reduced-motion:reduce"), "reduced-motion 对账块在场");
  assert.ok(css.includes("--dshl-dur-1:0s") && css.includes("--dshl-dur-2:0s"), "reduced 块三 token 置 0s（B2 红线，断言升格）");
  assert.equal(css.includes("tabindicator"), false, "指示条样式随标签页删");
});

test("keynav 空行守卫：j/k 在 rowCount=0 时不动不消费（P2 Task 1）", async () => {
  const { createKeyHandler } = await import("../src/client/components/keynav.mjs");
  const ev = (key) => ({ key, ctrlKey: false, metaKey: false, altKey: false, target: { tagName: "DIV" }, preventDefaultCalls: 0, preventDefault() { this.preventDefaultCalls++; } });
  let cursor = -1;
  const handler = createKeyHandler({ getCursor: () => cursor, setCursor: (i) => { cursor = i; }, getRowCount: () => 0 });
  const ej = ev("j"); handler(ej);
  assert.equal(cursor, -1, "空行 j 不移动"); assert.equal(ej.preventDefaultCalls, 0, "空行 j 不消费");
  const ek = ev("k"); handler(ek);
  assert.equal(cursor, -1, "空行 k 不移动"); assert.equal(ek.preventDefaultCalls, 0, "空行 k 不消费");
});

test("批量表单闭包态 + crimson 清偿 + 死基建移除 + navKey 候选键（P2 Task 1）", async () => {
  const { mountWorkbench } = await import("../src/client/components/workbench.mjs");
  const { installActions } = await import("../src/client/components/actions.mjs");
  // 静态防回潮断言已收敛至 test/design-lint.test.mjs（P2 retro #2）
  const c1 = { key: "o/r#issue#1", repo: "o/r", type: "issue", number: 1, title: "t1", stage: "triaged", triage: null };
  const c2 = { key: "o/r#issue#2", repo: "o/r", type: "issue", number: 2, title: "t2", stage: "triaged", triage: null };
  const c3 = { key: "o/r#issue#3", repo: "o/r", type: "issue", number: 3, title: "t3", stage: "triaged", triage: null };
  const apiStub = {
    state: async () => ({ auth: { account: "iasiv5", login: "iasiv5", credential: { configured: true, healthy: true, verifiedAt: null, rateLimitedUntil: null } }, watch: { repos: ["o/r"] }, snapshots: { lastIngestAt: null, perRepo: {} }, settings: { intervalMinutes: 0 }, candidates: [c1, c2, c3], runs: [], workflow: { templates: [] }, ingestLog: [] }),
    auth: async () => ({ gates: { ghInstalled: true, ghLogin: true, credentialOk: true }, viewerLogin: "iasiv5", credential: { configured: true, healthy: true, verifiedAt: null, rateLimitedUntil: null } }),
    workSessions: async () => ({ items: [] }),
    refresh: async () => ({ authenticated: true }),
  };
  const settle = () => new Promise((r) => setTimeout(r, 5));
  const shadow = new FakeElement("shadow"); shadow.host = new FakeElement("host");
  mountWorkbench(shadow, { getLang: () => "zh-CN", build: "t", deps: { api: apiStub }, extend: installActions({ getLang: () => "zh-CN", openWorkSession: () => true, pickDirectory: null, sessionsFeed: () => [], deps: { api: apiStub } }) });
  await settle();
  find(shadow, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("batch2.more"))[0].onclick();   // A2（A-4）：批量模式默认关，先开
  await settle();
  // navKey 候选键收紧（S1）
  const rowTitle = find(shadow, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.className === "title")[0];
  assert.ok(String(rowTitle.dataset.navKey ?? "").startsWith("row-title:"), "title navKey=候选键派生");
  const chk0 = find(shadow, (n) => String(n.getAttribute("role")) === "checkbox")[0];
  assert.ok(String(chk0.dataset.navKey ?? "").startsWith("row-check:"), "checkbox navKey=候选键派生");
  // 批量表单闭包态：填 reason → 勾第三行触发 paint → reason 保留
  const checks = find(shadow, (n) => String(n.getAttribute("role")) === "checkbox");
  checks[0].onclick(); checks[1].onclick();
  await settle();
  find(shadow, (n) => n.className === "batchbar")[0].children.find((n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("batch.override")).onclick();
  await settle();
  const reason = find(shadow, (n) => n.className === "batchreason")[0];
  reason.value = "草稿理由";
  reason.oninput?.();
  const checks2 = find(shadow, (n) => String(n.getAttribute("role")) === "checkbox");
  checks2[2].onclick();   // 第三行勾选 → paint
  await settle();
  const reasonAfter = find(shadow, (n) => n.className === "batchreason")[0];
  assert.equal(reasonAfter.value, "草稿理由", "reason 跨 paint 保留（闭包态 S2）");
});

test("palette：过滤/键盘导航/执行/Esc/空态（P2-1）", async () => {
  const { openPalette } = await import("../src/client/components/commandPalette.mjs");
  const anchor = new FakeElement("div");
  const runs = [];
  const onCloseCalls = [];
  const actions = [
    { id: "tab-list", label: "清单", run: () => runs.push("tab-list") },
    { id: "tab-board", label: "看板", run: () => runs.push("tab-board") },
    { id: "refresh", label: "刷新候选", run: () => runs.push("refresh") },
  ];
  openPalette(anchor, { t, actions, onClose: () => onCloseCalls.push(1) });
  const dlg = () => anchor.children.find((n) => String(n.className).includes("palette"));
  assert.ok(dlg(), "面板挂载");
  const input = () => find(dlg(), (n) => String(n.tagName).toUpperCase() === "INPUT")[0];
  assert.equal(input().attrs.placeholder, t("palette.placeholder"), "placeholder（桩无 getter，读 attrs）");
  assert.equal(find(dlg(), (n) => String(n.className).includes("paletteitem")).length, 3, "全量列表");
  // 过滤
  input().value = "看";
  input().oninput?.();
  const filtered = find(dlg(), (n) => String(n.className).includes("paletteitem"));
  assert.equal(filtered.length, 1, "子串过滤");
  assert.ok(filtered[0].textContent.includes("看板"));
  input().value = "";
  input().oninput?.();
  // 键盘导航
  const kd = (key) => { const e = { key, stopPropagationCalls: 0, preventDefault() {}, stopPropagation() { this.stopPropagationCalls++; } }; input().onkeydown?.(e); return e; };
  const active = () => find(dlg(), (n) => String(n.className).includes("paletteitem is-active"))[0];
  assert.ok(active().textContent.includes("清单"), "初始高亮第一项");
  kd("ArrowDown");
  assert.ok(active().textContent.includes("看板"), "↓ 到第二项");
  kd("ArrowDown");
  assert.ok(active().textContent.includes("刷新候选"), "↓ 到第三项");
  kd("Enter");
  assert.deepEqual(runs, ["refresh"], "Enter 执行高亮项");
  assert.equal(dlg(), undefined, "执行后关闭");
  assert.equal(onCloseCalls.length, 1, "onClose 回调");
  // Esc 关闭 + stopPropagation 不泄给 keynav
  openPalette(anchor, { t, actions, onClose: () => {} });
  const e3 = kd("Escape");
  assert.ok(e3.stopPropagationCalls >= 1, "Esc stopPropagation");
  assert.equal(dlg(), undefined, "Esc 关闭");
  // 空态
  openPalette(anchor, { t, actions, onClose: () => {} });
  input().value = "zzz";
  input().oninput?.();
  assert.ok(dlg().textContent.includes(t("palette.empty")), "空匹配文案");
  dlg().remove();
  // 内联 min-height/font-size 防回潮已收敛至 design-lint（P2 retro #2）
});

test("workbench ⌘K 接线：typing 内可开/截获先于 keynav/paint 重置（P2-1/S4/S5）", async () => {
  const { mountWorkbench } = await import("../src/client/components/workbench.mjs");
  const cand = { key: "o/r#issue#1", repo: "o/r", type: "issue", number: 1, title: "t", stage: "inbox", triage: null };
  const apiStub = {
    state: async () => ({ auth: { account: "iasiv5", login: "iasiv5", credential: { configured: true, healthy: true, verifiedAt: null, rateLimitedUntil: null } }, watch: { repos: ["o/r"] }, snapshots: { lastIngestAt: null, perRepo: {} }, settings: { intervalMinutes: 0 }, candidates: [cand], runs: [], workflow: { templates: [] }, ingestLog: [] }),
    auth: async () => ({ gates: { ghInstalled: true, ghLogin: true, credentialOk: true }, viewerLogin: "iasiv5", credential: { configured: true, healthy: true, verifiedAt: null, rateLimitedUntil: null } }),
    workSessions: async () => ({ items: [] }),
    refresh: async () => ({ authenticated: true }),
  };
  const shadow = new FakeElement("shadow"); shadow.host = new FakeElement("host");
  mountWorkbench(shadow, { getLang: () => "zh-CN", build: "t", deps: { api: apiStub } });
  await new Promise((r) => setTimeout(r, 5));
  const keydownHandlers = () => (shadow._listeners ?? []).filter(([k]) => k === "keydown").map(([, fn]) => fn);
  assert.equal(keydownHandlers().length, 1, "单 keydown 监听（S4：截获在 guard 体内）");
  const dispatch = (e) => { for (const fn of keydownHandlers()) fn(e); return e; };
  // typing 焦点内 ⌘K 可开
  const e1 = dispatch({ key: "k", ctrlKey: true, metaKey: false, altKey: false, target: { tagName: "INPUT" }, preventDefault() {}, stopPropagation() {} });
  assert.equal(e1.preventDefaultCalls ?? 0, 0, "事件对象无计数字段时容错");
  assert.ok(find(shadow, (n) => String(n.className).includes("palette")).length >= 1, "typing 内 ⌘K 打开面板");
  // 再按 ⌘K 关闭（toggle）
  dispatch({ key: "k", ctrlKey: true, target: { tagName: "DIV" }, preventDefault() {}, stopPropagation() {} });
  assert.equal(find(shadow, (n) => String(n.className).includes("palette")).length, 0, "toggle 关闭");
  // paint 重置开启态（S5）：开面板 → 触发 reload 型 paint → 面板被重绘抹掉且再按 ⌘K 是「开」而非「关」
  dispatch({ key: "k", ctrlKey: true, target: { tagName: "DIV" }, preventDefault() {}, stopPropagation() {} });
  assert.ok(find(shadow, (n) => String(n.className).includes("palette")).length >= 1, "面板开着");
  shadow.dispatchEvent && null;
  const urgencySel = find(shadow, (n) => String(n.tagName).toUpperCase() === "SELECT" && n.getAttribute("aria-label") === t("filters.urgency"))[0];
  urgencySel.value = "P0";
  urgencySel.onchange();   // 触发 paint（面板 DOM 随重绘消失）
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(find(shadow, (n) => String(n.className).includes("palette")).length, 0, "paint 后面板 DOM 消失");
  const e4 = dispatch({ key: "k", ctrlKey: true, target: { tagName: "DIV" }, preventDefault() {}, stopPropagation() {} });
  assert.ok(find(shadow, (n) => String(n.className).includes("palette")).length >= 1, "paint 后 ⌘K 语义为开（幂等不翻转错位，S5）");
  e4.preventDefault && e4.preventDefault();
});

test("keynav onPeek 分派 + 帮助键位行含 p（P2-6）", async () => {
  const { createKeyHandler, openHelp } = await import("../src/client/components/keynav.mjs");
  let peeked = -1;
  const handler = createKeyHandler({ getCursor: () => 1, getRowCount: () => 3, onPeek: (i) => { peeked = i; } });
  const e = { key: "p", ctrlKey: false, metaKey: false, altKey: false, target: { tagName: "DIV" }, preventDefault() {} };
  handler(e);
  assert.equal(peeked, 1, "p 分派当前游标行");
  const anchor = new FakeElement("div");
  openHelp(anchor, t);
  assert.ok(anchor.textContent.includes(t("kbd.peek")), "帮助键位行含 p");
});

test("peek：p 键浮层内容/j 联动/Esc 关闭（P2-6 前半）", async () => {
  const { mountWorkbench } = await import("../src/client/components/workbench.mjs");
  const cand = { key: "o/r#issue#1", repo: "o/r", type: "issue", number: 1, title: "长标题", stage: "triaged", triage: { validity: "high", urgency: "P1", action: "start", reason: "复现清晰", by: "llm", at: "t0" }, meta: { ageDays: 3, comments: 4, reactionsTotal: 2 }, gates: { G1: null, G2: null, G3: null }, history: [{ at: "h1", event: "ingested", detail: "" }, { at: "h2", event: "triaged.llm", detail: "P1" }], taskPackage: null };
  const cand2 = { key: "o/r#pull#2", repo: "o/r", type: "pull", number: 2, title: "t2", stage: "triaged", triage: null, meta: {}, gates: { G1: null, G2: null, G3: null }, history: [], taskPackage: { version: 2 } };
  const apiStub = {
    state: async () => ({ auth: { account: "iasiv5", login: "iasiv5", credential: { configured: true, healthy: true, verifiedAt: null, rateLimitedUntil: null } }, watch: { repos: ["o/r"] }, snapshots: { lastIngestAt: null, perRepo: {} }, settings: { intervalMinutes: 0 }, candidates: [cand, cand2], runs: [], workflow: { templates: [] }, ingestLog: [] }),
    auth: async () => ({ gates: { ghInstalled: true, ghLogin: true, credentialOk: true }, viewerLogin: "iasiv5", credential: { configured: true, healthy: true, verifiedAt: null, rateLimitedUntil: null } }),
    workSessions: async () => ({ items: [] }),
    refresh: async () => ({ authenticated: true }),
  };
  const shadow = new FakeElement("shadow"); shadow.host = new FakeElement("host");
  mountWorkbench(shadow, { getLang: () => "zh-CN", build: "t", deps: { api: apiStub } });
  await new Promise((r) => setTimeout(r, 5));
  const dispatch = (e) => { for (const fn of (shadow._listeners ?? []).filter(([k]) => k === "keydown").map(([, fn]) => fn)) fn(e); };
  dispatch({ key: "j", target: { tagName: "DIV" } });   // 游标 → 第 0 行
  dispatch({ key: "p", target: { tagName: "DIV" } });   // Peek
  const peek = () => find(shadow, (n) => String(n.className).includes("peekoverlay"))[0];
  assert.ok(peek(), "浮层在场");
  assert.ok(peek().textContent.includes(t("peek.title")), "面板标题（S1 死键转消费）");
  assert.ok(peek().textContent.includes("o/r#1") && peek().textContent.includes("长标题"), "标题全文");
  assert.ok(peek().textContent.includes("复现清晰"), "分诊理由");
  assert.ok(peek().textContent.includes(t("peek.history")) && peek().textContent.includes("triaged.llm"), "history 区与事件");
  assert.ok(peek().textContent.includes(t("peek.gates")), "闸门区");
  assert.ok(peek().textContent.includes(t("peek.package")) && peek().textContent.includes(t("peek.none")), "任务包未生成标注");
  // j 联动：跟随第二候选
  dispatch({ key: "j", target: { tagName: "DIV" } });
  assert.ok(peek().textContent.includes("t2"), "j 后 peek 跟随第二候选");
  // Esc 关闭
  dispatch({ key: "Escape", target: { tagName: "DIV" } });
  assert.equal(peek(), undefined, "Esc 关闭");
});

test("runDetail 工件槽：有工件可切/全空 disabled（P2 Task 4）", async () => {
  const { renderRunDetail } = await import("../src/client/components/runDetail.mjs");
  const run = { nodeStatuses: [{ id: "verify", name: "verify", type: "script", status: "succeeded", error: null, artifacts: ["http://pr.link", "stdout tail"] }], history: [] };
  const wrap = new FakeElement("div");
  renderRunDetail(wrap, { t, run });
  const artTab = find(wrap, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("run.tabArtifacts"))[0];
  assert.ok(artTab && !artTab.disabled, "工件 tab 可用");
  artTab.onclick();
  assert.ok(wrap.textContent.includes("http://pr.link") && wrap.textContent.includes("stdout tail"), "工件内容呈现");
  assert.ok(find(wrap, (n) => String(n.tagName).toUpperCase() === "PRE").length >= 1, "pre-wrap 呈现");
  const wrap2 = new FakeElement("div");
  renderRunDetail(wrap2, { t, run: { nodeStatuses: [{ id: "build", name: "build", type: "agent", status: "running", error: null, artifacts: [] }], history: [] } });
  const artTab2 = find(wrap2, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("run.tabArtifacts"))[0];
  assert.equal(artTab2.disabled, true, "全空工件 tab disabled");
  assert.equal(artTab2.title, t("run.emptyArtifacts"), "disabled title 说明");
});

test("角色创建向导：三步/预设起步/预填/保存/取消不落库（P2 Task 7）", async () => {
  const { renderRolesTab } = await import("../src/client/components/rolesTab.mjs");
  const upserts = [];
  const apiStub = {
    rolesList: async () => ({ roles: [] }),
    rolesUpsert: async (role) => { upserts.push(role); return {}; },
    rolesDelete: async () => {},
  };
  const settle = () => new Promise((r) => setTimeout(r, 0));
  const container = new FakeElement("div");
  renderRolesTab(container, { t, workflow: { templates: [] }, view: { reload: async () => {} }, deps: { api: apiStub } });
  await settle();
  const newBtn = find(container, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("roles.new"))[0];
  newBtn.onclick();
  await settle();
  const dlg = () => find(container, (n) => String(n.className).includes("rtOverlay"))[0];
  // step1：五内置预设 + 空白起步
  const presetCards = find(dlg(), (n) => n.className === "wzpreset");
  assert.equal(presetCards.length, 6, "五内置预设 + 空白起步");
  // 选预设 → step2 预填
  const devCard = presetCards.find((c) => c.textContent.includes("devflow-developer"));
  devCard.onclick();
  await settle();
  const idInput = find(dlg(), (n) => n.className === "wzid")[0];
  assert.equal(idInput.value, "devflow-developer-copy", "roleId 预填 -copy");
  const nameInput = find(dlg(), (n) => n.className === "wzname")[0];
  assert.ok(nameInput.value.includes("开发者") && nameInput.value.includes(t("wizard.copySuffix")), "name 预填+副本后缀");
  find(dlg(), (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("wizard.next"))[0].onclick();
  await settle();
  // step3 prompt 预填 + 回顾
  const promptInput = find(dlg(), (n) => n.className === "wzprompt")[0];
  assert.ok(promptInput.value.includes("按方案实现代码"), "prompt 预填预设");
  assert.ok(dlg().textContent.includes("devflow-developer-copy"), "回顾含 roleId");
  // 保存落库
  find(dlg(), (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("roles.save"))[0].onclick();
  await settle();
  assert.equal(upserts.length, 1, "保存一次");
  assert.equal(upserts[0].id, "devflow-developer-copy");
  assert.ok(upserts[0].prompt.includes("按方案实现代码"));
  assert.equal(upserts[0].executionPolicy, "ask", "policy 沿预设");
  // 取消不落库
  newBtn.onclick();
  await settle();
  const blankCard = find(dlg(), (n) => n.className === "wzpreset" && n.textContent.includes(t("wizard.blank")))[0];
  blankCard.onclick();
  await settle();
  find(dlg(), (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("roles.cancel"))[0].onclick();
  await settle();
  assert.equal(upserts.length, 1, "取消不落库");
  assert.equal(dlg(), undefined, "向导已关闭");
});

test("candidateRow 行第二行：一句人话「它说该做 · 真问题 · 很急」，百分比不上行；等反馈并进先放着，理由里看不出在等谁时补「等对方回复」；没读过的写「它还没读」，有新回复的写在最前（design-v2 §21 D9、D14、D15；原「置信 chip」用例按 D9 作废）", async () => {
  const { renderRow, sayLine } = await import("../src/client/components/candidateRow.mjs");
  const mk = (over = {}) => ({ key: "o/r#issue#1", repo: "o/r", type: "issue", number: 1, title: "t", stage: "triaged", triage: null, history: [], ...over });
  assert.equal(sayLine(mk({ triage: { validity: "high", urgency: "P1", action: "start", reason: "", confidence: 92 } }), t), "它说该做 · 真问题 · 很急");
  assert.equal(sayLine(mk({ triage: { validity: "medium", urgency: "P2", action: "hold", reason: "改动面太大" } }), t), "它说先放着 · 等对方回复 · 拿不准 · 一般", "建议先放着而理由里看不出在等谁：补一句");
  assert.equal(sayLine(mk({ triage: { validity: "high", urgency: "P2", action: "hold", reason: "等维护者回复" } }), t), "它说先放着 · 真问题 · 一般", "理由里看得出在等谁：不补");
  assert.equal(sayLine(mk({ triage: { validity: "high", urgency: "P2", action: "feedback", reason: "需要更多日志" } }), t), "它说先放着 · 等对方回复 · 真问题 · 一般", "等反馈并进先放着，一定是在等谁");
  assert.equal(sayLine(mk({ triage: { validity: "low", urgency: "P3", action: "close", reason: "重复了" } }), t), "它说不用做 · 像是假的 · 不急");
  assert.equal(sayLine(mk({ type: "pull", triage: { validity: "low", urgency: "P0", action: "start", reason: "" } }), t), "它说该做 · 有问题 · 很急", "PR 的 low 是有问题");
  assert.equal(sayLine(mk(), t), "它还没读");
  assert.equal(sayLine(mk({ history: [{ event: "stage", detail: "triaged | replied:5" }] }), t), "有新回复了 · 它还没读", "没读过的候选也可以有新回复");
  assert.equal(sayLine(mk({ triage: { validity: "high", urgency: "P1", action: "start", reason: "" }, history: [{ event: "stage", detail: "triaged | replied:5" }] }), t), "有新回复了 · 它说该做 · 真问题 · 很急");
  const root = new FakeElement("div");
  renderRow(root, mk({ triage: { validity: "high", urgency: "P1", action: "start", reason: "", confidence: 87 } }), t, { expanded: false, onToggle: () => {} });
  assert.ok(root.textContent.includes("它说该做 · 真问题 · 很急"), "行上是一句人话");
  assert.ok(!root.textContent.includes("87") && !root.textContent.includes(t("triage.confidence").replace("{n}", "")), "百分比不上行");
  assert.equal(find(root, (n) => typeof n.className === "string" && /^chip (u-|v-|muted)/.test(n.className)).length, 0, "旧的紧急度、可信度、建议动作、未评 chip 不再出现在行上");
  assert.equal(byClass(root, "says")[0].textContent, "它说该做 · 真问题 · 很急");
});

test("FakeElement 写读一致：cssText 解析与 placeholder getter（P2 retro #3）", () => {
  const n = new FakeElement("div");
  n.style.cssText = "display:none;color:color-mix(in srgb,#d1242f 85%,currentColor)";
  assert.equal(n.style.display, "none", "cssText 声明可按属性读回");
  assert.ok(n.style.color.includes("color-mix"), "复合值保留");
  n.style.opacity = ".55";
  assert.equal(n.style.opacity, ".55", "直接赋值读回");
  n.setAttribute("placeholder", "abc");
  assert.equal(n.getAttribute("placeholder"), "abc");
});

test("mkStart：有记忆目录 → 不弹选择器直接 workStart；managed → workspace:managed；重试态 → another:true；422 → 回落选择器；选择器 null → 本地默认，undefined → 不调用", async () => {
  const { installActions } = await import("../src/client/components/actions.mjs");
  const calls = [];
  const api = {
    workStart: async (key, cwd, another, lang, workspace) => {
      calls.push({ key, cwd, another, lang, workspace });
      if (cwd === "/gone") throw new Error("workspace-not-found");   // api.json 的错误形态：Error(body.error)
      return { ok: true, sessionId: "dsh-l:work-n", reused: false };
    },
    workspaceStatus: async () => ({ exists: true, isRepo: true, dirty: false, branch: null, workspaceTitle: null }),
    workDefaultDir: async () => ({ repo: "o/r", cwd: null, exists: false, workspaceTitle: null }),
  };
  const hooks = installActions({ getLang: () => "zh-CN", openWorkSession: () => true, pickDirectory: null, sessionsFeed: () => [], deps: { api } });
  const view = { reload: async () => {}, shadow: new FakeElement("shadow") };
  const settle = () => new Promise((r) => setTimeout(r, 10));
  const startBtn = (detail) => find(detail, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("work.startBtn"))[0];
  const run = async (workDirs, cand) => {
    hooks.strip(new FakeElement("div"), { t, state: { candidates: [], runs: [], workflow: { templates: [] }, settings: { workDirs } } });
    const d = new FakeElement("div");
    hooks.rowActions(d, cand, { t, view, lang: "zh-CN" });
    const b = startBtn(d);
    assert.ok(b, "开工按钮在场");
    const pending = b.onclick();   // 不直接 await：红态下若误弹选择器，挂起的是无 timer 的 promise，不会拖住进程
    await settle();
    return { d, pending, shadow: view.shadow };
  };
  // 1) 有记忆目录：不弹选择器，直接带目录调用
  let r = await run({ "o/r": "/home/u/workspace/r" }, mkCandidate("gating"));
  assert.deepEqual(calls.pop(), { key: "o/r#issue#1", cwd: "/home/u/workspace/r", another: false, lang: "zh-CN", workspace: undefined });
  assert.equal(r.shadow.children.length, 0, "有记忆目录不弹选择器");
  // 2) 记忆为 managed
  r = await run({ "o/r": "managed" }, mkCandidate("gating"));
  assert.deepEqual(calls.pop(), { key: "o/r#issue#1", cwd: null, another: false, lang: "zh-CN", workspace: "managed" });
  // 3) 重试态（building + G1 pass，无活跃行）→ another:true
  r = await run({ "o/r": "/home/u/workspace/r" }, mkCandidate("building", null, { decision: "pass", note: "", via: "workbench-ui", at: "t" }));
  assert.equal(calls.pop().another, true);
  // 4) 记住的目录已不存在（422 workspace-not-found）→ 回落选择器并说明原因；取消 → 不再调用
  r = await run({ "o/r": "/gone" }, mkCandidate("gating"));
  assert.equal(calls.length, 1);   // 只有那次失败的调用
  await settle();
  assert.ok(view.shadow.textContent.includes(t("work.dirGone")), "回落选择器并显示原因");
  find(view.shadow, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent.includes(t("work.pickCancel")))[0].onclick();
  await r.pending;
  assert.equal(calls.length, 1, "取消后不再调用");
});

test("pickWorkspace：去向提示三行（defaultDir 注入；未命中显示未命中；托管克隆显示 DSH Loop Forge；取消收尾返回 undefined）", async () => {
  const { pickWorkspace } = await import("../src/client/components/actions.mjs");
  const c = candidateForPicker();
  const settle = () => new Promise((r) => setTimeout(r, 10));
  const cancelOf = (shadow) => find(shadow, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent.includes(t("work.pickCancel")))[0];
  const shadow = new FakeElement("shadow-root");
  const p = pickWorkspace(shadow, { t, candidate: c, ui: {}, status: async () => ({ exists: true, workspaceTitle: "r" }), defaultDir: async () => ({ repo: "o/r", cwd: "/home/u/workspace/r", exists: true, workspaceTitle: null }) });
  await settle();
  const text = shadow.textContent;
  assert.ok(text.includes(t("work.appearsDefault").replace("{dir}", "/home/u/workspace/r").replace("{where}", t("work.ungrouped"))), "本地默认行：未登记 → 未分组");
  assert.ok(text.includes(t("work.appearsPick")), "选择目录行");
  assert.ok(text.includes(t("work.appearsManaged")), "托管克隆行");
  cancelOf(shadow).onclick();
  assert.equal(await p, undefined);
  const shadow2 = new FakeElement("shadow-root");
  const p2 = pickWorkspace(shadow2, { t, candidate: c, ui: {}, status: async () => ({ exists: false }), defaultDir: async () => ({ repo: "o/r", cwd: null, exists: false, workspaceTitle: null }) });
  await settle();
  assert.ok(shadow2.textContent.includes(t("work.pickLocalFailed")), "未命中有说明");
  find(shadow2, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent.includes(t("work.pickManaged")))[0].onclick();
  assert.equal(await p2, "managed");
});

test("rowActions：可开工行出「开工」，PR 行也有，任何行都没有「自动执行」；G1 放行与驳回按钮不再渲染（A-6）", async () => {
  const { installActions } = await import("../src/client/components/actions.mjs");
  const hooks = installActions({ getLang: () => "zh-CN", openWorkSession: () => true, pickDirectory: null, sessionsFeed: () => [] });
  const view = { reload: async () => {}, shadow: new FakeElement("shadow") };
  hooks.strip(new FakeElement("div"), { t, state: { candidates: [], runs: [], workflow: { templates: [] }, settings: { workDirs: {} }, paths: { workspacesDir: "/data/workspaces" } } });
  const allBtns = (cand) => { const d = new FakeElement("div"); hooks.rowActions(d, cand, { t, view, lang: "zh-CN" }); return find(d, (n) => String(n.tagName).toUpperCase() === "BUTTON").map((b) => b.textContent); };
  const issue = allBtns(mkCandidate("triaged"));
  assert.ok(issue.some((x) => x === t("work.startBtn")), "已分诊 issue 有开工");
  const pr = allBtns({ ...mkCandidate("triaged"), type: "pull" });
  assert.ok(pr.some((x) => x === t("work.startBtn")), "PR 有开工");
  assert.ok(!pr.some((x) => x.includes("G1 ")), "G1 按钮对不再渲染");
  assert.ok(allBtns(mkCandidate("inbox")).every((x) => x !== t("work.startBtn")), "未分诊无开工");
  assert.equal([...issue, ...pr].some((x) => x === "自动执行"), false, "任何行都没有「自动执行」（键已删，按字面查）");
});

test("存活执行行：无开工与自动执行，只有打开会话与取消执行，无 G1 按钮对", async () => {
  const { installActions } = await import("../src/client/components/actions.mjs");
  const hooks = installActions({ getLang: () => "zh-CN", openWorkSession: () => true, pickDirectory: null, sessionsFeed: () => [] });
  const view = { reload: async () => {}, shadow: new FakeElement("shadow") };
  const run = { id: "run-1", candidateKey: "o/r#issue#1", status: "waiting", waitingGate: "g2", waitingGateId: "G2", currentNodeIds: ["g2"], failedNodeIds: [], cancelledNodeIds: [], models: {}, templateId: "loop-v1", error: null, waitingSince: null, history: [], nodeStatuses: [],
    sessions: [{ nodeId: "build", nodeName: "build", sessionId: "dsh-l:run-1:build:2" }] };
  hooks.strip(new FakeElement("div"), { t, state: { candidates: [], runs: [run], workflow: { templates: [] } } });
  const d = new FakeElement("div");
  hooks.rowActions(d, { ...mkCandidate("gating"), currentRunId: "run-1" }, { t, view, lang: "zh-CN" });
  const texts = find(d, (n) => String(n.tagName).toUpperCase() === "BUTTON").map((b) => b.textContent);
  assert.ok(!texts.some((x) => x === t("work.startBtn")), "无开工（design-v2 §20 第 19 条）");
  assert.ok(!texts.some((x) => x === t("work.autoRun")), "无自动执行");
  assert.ok(texts.some((x) => x.startsWith(t("sessions.open") + " · ")), "有打开会话");
  assert.ok(texts.includes(t("actions.cancelRun")), "有取消执行");
  assert.ok(!texts.some((x) => x.includes("G1 ")), "无 G1 按钮对");
});

test("更多折叠：可开工或有会话时在场；『换个目录开工…』在；存活执行或已有会话时『另开会话』在并调 workStart(key, <记住的非托管目录或 null>, true, lang)", async () => {
  const { installActions } = await import("../src/client/components/actions.mjs");
  const calls = [];
  const api = { workStart: async (...args) => { calls.push(args); return { ok: true, sessionId: "dsh-l:work-n", reused: false }; } };
  const hooks = installActions({ getLang: () => "zh-CN", openWorkSession: () => true, pickDirectory: null, sessionsFeed: () => [], deps: { api } });
  const view = { reload: async () => {}, shadow: new FakeElement("shadow") };
  const settle = () => new Promise((r) => setTimeout(r, 10));
  // 定位按 summary 文案找「更多」：行内本就有「人工推翻」的 <details class="override-box">，按 DETAILS 计数会得 2
  const moreOf = (d) => find(d, (n) => String(n.tagName).toUpperCase() === "DETAILS" && (n.children[0]?.textContent ?? "") === t("actions.more"))[0];
  const btnIn = (root, text) => find(root, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === text)[0];
  // inbox：不可开工（building + G1 pass 是重试态，可开工，不能当「不可开工」样例）、无会话 → 无「更多」
  hooks.strip(new FakeElement("div"), { t, state: { candidates: [], runs: [], workflow: { templates: [] }, settings: { workDirs: {} } } });
  let d = new FakeElement("div");
  hooks.rowActions(d, mkCandidate("inbox"), { t, view, lang: "zh-CN" });
  assert.equal(moreOf(d), undefined, "inbox 行无「更多」");
  // gating（可开工）：有「更多」与「换个目录开工…」，无「另开会话」
  d = new FakeElement("div");
  hooks.rowActions(d, mkCandidate("gating"), { t, view, lang: "zh-CN" });
  let more = moreOf(d);
  assert.ok(more, "可开工行有「更多」");
  assert.ok(btnIn(more, t("work.changeDir")), "有换个目录开工");
  assert.equal(btnIn(more, t("sessions.another")), undefined, "无会话时无另开");
  // 换个目录：无视记忆，直接弹选择器；取消 → 不调用
  btnIn(more, t("work.changeDir")).onclick(); await settle();
  assert.ok(view.shadow.children.length > 0, "弹选择器");
  find(view.shadow, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent.includes(t("work.pickCancel")))[0].onclick(); await settle();
  assert.equal(calls.length, 0, "取消不调用");
  // 存活执行 + 记住的非托管目录 → 另开：workStart(key, dir, true, lang)
  const run = { id: "run-1", candidateKey: "o/r#issue#1", status: "waiting", waitingGate: "g2", waitingGateId: "G2", currentNodeIds: ["g2"], failedNodeIds: [], cancelledNodeIds: [], models: {}, templateId: "loop-v1", error: null, waitingSince: null, history: [], nodeStatuses: [], sessions: [] };
  hooks.strip(new FakeElement("div"), { t, state: { candidates: [], runs: [run], workflow: { templates: [] }, settings: { workDirs: { "o/r": "/home/u/workspace/r" } } } });
  d = new FakeElement("div");
  hooks.rowActions(d, { ...mkCandidate("gating"), currentRunId: "run-1" }, { t, view, lang: "zh-CN" });
  more = moreOf(d);
  assert.ok(more, "存活执行行有「更多」");
  assert.equal(btnIn(more, t("work.changeDir")), undefined, "存活执行无换目录开工");
  btnIn(more, t("sessions.another")).onclick(); await settle();
  assert.deepEqual(calls.pop(), ["o/r#issue#1", "/home/u/workspace/r", true, "zh-CN"]);
  // 无记忆 → 另开不出现（服务端对空目录会回退到用户的本地检出、审批 never；前端不给这个入口——评审 M9 / 第 5 轮，主人 2026-11-24 定：隐藏）
  hooks.strip(new FakeElement("div"), { t, state: { candidates: [], runs: [run], workflow: { templates: [] }, settings: { workDirs: {} } } });
  d = new FakeElement("div");
  hooks.rowActions(d, { ...mkCandidate("gating"), currentRunId: "run-1" }, { t, view, lang: "zh-CN" });
  assert.equal(find(d, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("sessions.another")).length, 0, "无记忆不出现另开");
  assert.equal(calls.length, 0, "无记忆也不发起调用");
});

test("另开的目录守卫（评审 M9 / 第 5 轮，主人 2026-11-24 定：隐藏）：记住托管 → 行内无另开；startAnother(key, null) 不发起调用（会话页部分随 A-6 删）", async () => {
  const { installActions } = await import("../src/client/components/actions.mjs");
  const calls = [];
  const api = { workStart: async (...args) => { calls.push(args); return { ok: true, sessionId: "dsh-l:work-n", reused: false }; } };
  const hooks = installActions({ getLang: () => "zh-CN", openWorkSession: () => true, pickDirectory: null, sessionsFeed: () => [], deps: { api } });
  const view = { reload: async () => {}, shadow: new FakeElement("shadow") };
  const run = { id: "run-1", candidateKey: "o/r#issue#1", status: "waiting", waitingGate: "g2", waitingGateId: "G2", currentNodeIds: ["g2"], failedNodeIds: [], cancelledNodeIds: [], models: {}, templateId: "loop-v1", error: null, waitingSince: null, history: [], nodeStatuses: [], sessions: [] };
  // 记住托管、存活执行 → 行内无另开
  hooks.strip(new FakeElement("div"), { t, state: { candidates: [], runs: [run], workflow: { templates: [] }, settings: { workDirs: { "o/r": "managed" } } } });
  const d = new FakeElement("div");
  hooks.rowActions(d, { ...mkCandidate("gating"), currentRunId: "run-1" }, { t, view, lang: "zh-CN" });
  assert.equal(find(d, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("sessions.another")).length, 0, "记住托管 → 无另开");
  // startAnother：无目录不发起调用；有目录照常发起
  hooks.startAnother("o/r#issue#1", null);
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(calls.length, 0, "startAnother(key, null) 不调用");
  hooks.startAnother("o/r#issue#1", "/home/u/workspace/r");
  await new Promise((r) => setTimeout(r, 0));
  assert.deepEqual(calls.pop(), ["o/r#issue#1", "/home/u/workspace/r", true, "zh-CN"]);
});

test("startAnother 把错误响应转成文案、成功返回 null（评审 K21 I15；会话页随 A-6 删，钩子留作已记录的死代码）", async () => {
  const { installActions } = await import("../src/client/components/actions.mjs");
  const api = { workStart: async () => ({ error: "managed-dir-explicit", status: 409 }) };
  const hooks = installActions({ getLang: () => "zh-CN", openWorkSession: () => true, pickDirectory: null, sessionsFeed: () => [], deps: { api } });
  const failed = await hooks.startAnother("o/r#issue#9", "/home/u/workspace/r");
    assert.equal(failed, t("sessions.anotherFailed") + "：" + t("errors.codes.managed-dir-explicit"), "错误响应转成文案（收录的码翻译，收敛收口 C3）");
  const api2 = { workStart: async () => ({ ok: true, sessionId: "dsh-l:work-n", reused: false }) };
  const hooks2 = installActions({ getLang: () => "zh-CN", openWorkSession: () => true, pickDirectory: null, sessionsFeed: () => [], deps: { api: api2 } });
  assert.equal(await hooks2.startAnother("o/r#issue#9", "/home/u/workspace/r"), null, "成功返回 null（行内无痕）");
});
  test("candidateRow：delivery.closed → 脚注出『PR #n · 已关闭』；merged 仍为『已合并』（收敛收口 C1）", async () => {
    const { renderRow } = await import("../src/client/components/candidateRow.mjs");
    const mk = (delivery) => ({ key: "o/r#issue#1", repo: "o/r", type: "issue", number: 1, title: "t", stage: "shipped", triage: null, delivery });
    const closed = new FakeElement("div");
    renderRow(closed, mk({ prNumber: 81, prUrl: "u", merged: false, mergedAt: null, closed: true, closedAt: "t" }), t, { expanded: false, onToggle: () => {} });
    assert.ok(find(closed, (n) => n.className === "rowmeta")[0].textContent.includes("PR #81") && find(closed, (n) => n.className === "rowmeta")[0].textContent.includes(t("delivery.closed")), "已关闭标记");
    const merged = new FakeElement("div");
    renderRow(merged, mk({ prNumber: 81, prUrl: "u", merged: true, mergedAt: "t", closed: false, closedAt: null }), t, { expanded: false, onToggle: () => {} });
    assert.ok(find(merged, (n) => n.className === "rowmeta")[0].textContent.includes(t("delivery.merged")), "已合并不变");
  });
test("「更多」里的「结束会话」：有活跃开工会话时出现；点击调 workEnd(key)（收敛收口 C2）", async () => {
  const { installActions } = await import("../src/client/components/actions.mjs");
  const calls = [];
  const api = { workEnd: async (key) => { calls.push(key); return { ok: true, sessionId: "dsh-l:work-a" }; } };
  const hooks = installActions({ getLang: () => "zh-CN", openWorkSession: () => true, pickDirectory: null, sessionsFeed: () => [], deps: { api } });
  const view = { reload: async () => {}, shadow: new FakeElement("shadow") };
  const d = new FakeElement("div");
  hooks.rowActions(d, mkCandidate("building", { sessionId: "dsh-l:work-a", cwd: "/w" }), { t, view, lang: "zh-CN" });
  const more = find(d, (n) => String(n.tagName).toUpperCase() === "DETAILS" && (n.children[0]?.textContent ?? "") === t("actions.more"))[0];
  assert.ok(more, "有活跃会话 → 有「更多」");
  const endBtn = find(more, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("work.endSession"))[0];
  assert.ok(endBtn, "有「结束会话」");
  endBtn.onclick(); await new Promise((r) => setTimeout(r, 10));
  assert.deepEqual(calls, ["o/r#issue#1"]);
  // 无活跃会话 → 无「结束会话」
  const d2 = new FakeElement("div");
  hooks.rowActions(d2, mkCandidate("triaged"), { t, view, lang: "zh-CN" });
  assert.equal(find(d2, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("work.endSession")).length, 0);
});
  test("动作失败：收录的错误码显示人话；未收录的码保持「操作失败 (码)」；开工与另开失败同样翻译（收敛收口 C3）", async () => {
    const { installActions } = await import("../src/client/components/actions.mjs");
    const mkHooks = (api) => installActions({ getLang: () => "zh-CN", openWorkSession: () => true, pickDirectory: null, sessionsFeed: () => [], deps: { api } });
    const settle = () => new Promise((r) => setTimeout(r, 10));
    // 1) 行内迁移失败：收录的码 → 人话，不带原码括注
    const known = new Error("managed-dir-explicit"); known.status = 409;
    const h1 = mkHooks({ stage: async () => { throw known; } });
    const d1 = new FakeElement("div");
    h1.rowActions(d1, mkCandidate("triaged"), { t, view: { reload: async () => {}, shadow: new FakeElement("shadow") }, lang: "zh-CN" });
    find(d1, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("actions.moveTo") + " " + t("groups.closed"))[0].onclick(); await settle();
    const e1 = find(d1, (n) => n.className === "rowerr")[0].textContent;
    assert.ok(e1.includes(t("errors.codes.managed-dir-explicit")) && !e1.includes("(managed-dir-explicit)"), "收录的码显示人话：" + e1);
    // 2) 未收录的码 → 回落「操作失败 (码)」
    const h2 = mkHooks({ stage: async () => { throw new Error("boom"); } });
    const d2 = new FakeElement("div");
    h2.rowActions(d2, mkCandidate("triaged"), { t, view: { reload: async () => {}, shadow: new FakeElement("shadow") }, lang: "zh-CN" });
    find(d2, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("actions.moveTo") + " " + t("groups.closed"))[0].onclick(); await settle();
    const e2 = find(d2, (n) => n.className === "rowerr")[0].textContent;
    assert.ok(e2.includes(t("errors.actionFailed")) && e2.includes("(boom)"), "未收录回落旧格式：" + e2);
    // 3) 行内「开工」失败（workStart 的码）同样翻译
    const h3 = mkHooks({ workStart: async () => ({ error: "work-cwd-conflict", status: 409 }) });
    hooks_strip_dir(h3, { "o/r": "/home/u/workspace/r" });
    const d3 = new FakeElement("div");
    h3.rowActions(d3, mkCandidate("gating"), { t, view: { reload: async () => {}, shadow: new FakeElement("shadow") }, lang: "zh-CN" });
    find(d3, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("work.startBtn"))[0].onclick(); await settle();
    const e3 = d3.textContent;
    assert.ok(e3.includes(t("work.startFailed") + "：" + t("errors.codes.work-cwd-conflict")) && !e3.includes("(work-cwd-conflict)"), "开工失败翻译（动作失败：人话）：" + e3);
    // 4) startAnother：收录 → 「另开会话失败：<人话>」；未收录 → 「另开会话失败 (码)」；t 缺省安全
    const h4 = mkHooks({ workStart: async () => ({ error: "managed-dir-explicit", status: 409 }) });
    assert.equal(await h4.startAnother("o/r#issue#9", "/w"), t("sessions.anotherFailed") + "：" + t("errors.codes.managed-dir-explicit"));
    const h5 = mkHooks({ workStart: async () => ({ error: "boom", status: 500 }) });
    assert.equal(await h5.startAnother("o/r#issue#9", "/w"), t("sessions.anotherFailed") + " (boom)");
  });
  function hooks_strip_dir(hooks, workDirs) { hooks.strip(new FakeElement("div"), { t, state: { candidates: [], runs: [], workflow: { templates: [] }, settings: { workDirs } } }); }

test("重试失败：retry-requires-failed 的用户可见文案含「或已取消」（条件本就包含已取消的节点，评审 closeout-impl S-5③）", async () => {
  const { installActions } = await import("../src/client/components/actions.mjs");
  const err = new Error("retry-requires-failed"); err.status = 409;
  const hooks = installActions({ getLang: () => "zh-CN", openWorkSession: () => true, pickDirectory: null, sessionsFeed: () => [], deps: { api: { runRetry: async () => { throw err; } } } });
  const run = { id: "run-1", candidateKey: "o/r#issue#1", status: "failed", waitingGateId: null, currentNodeIds: [], failedNodeIds: ["build"], cancelledNodeIds: [], models: {}, templateId: "loop-v1", error: null, waitingSince: null, history: [], nodeStatuses: [], sessions: [] };
  hooks.strip(new FakeElement("div"), { t, state: { candidates: [], runs: [run], workflow: { templates: [] } } });
  const d = new FakeElement("div");
  hooks.rowActions(d, { ...mkCandidate("building"), currentRunId: "run-1" }, { t, view: { reload: async () => {}, shadow: new FakeElement("shadow") }, lang: "zh-CN" });
  const retry = find(d, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("actions.retryRun"))[0];
  assert.ok(retry, "重试按钮在场");
  retry.onclick(); await new Promise((r) => setTimeout(r, 10));
  const line = find(d, (n) => n.className === "rowerr")[0].textContent;
  // 期望写字面内容，不经 t() 取——经 t() 取等于拿词典和自己比，恒真（执行方第一次就写成了恒真，变异下仍绿）
  assert.ok(line.includes("只能重试失败或已取消的节点"), "文案须点明「或已取消」——条件本就包含已取消的节点：" + line);
  assert.ok(!line.includes("(retry-requires-failed)"), "不显示原码括注");
});

test("nextRows renderNextList：次序 等你看→在做的（空的等你定不画标题）；做完了/先不做的各折成一行并记住开合；折叠行仍走 renderRow，decorate 逐行被调（design-v2 §21，A1 第一批）", async () => {
  const { renderNextList } = await import("../src/client/components/nextRows.mjs");
  const cand = (key, stage) => ({ key, repo: "o/r", type: "issue", number: 1, title: "T " + key, stage, triage: null });
  const groups = [
    { id: "check", items: [{ kind: "gate", candidate: cand("g", "building"), run: { id: "run-g", status: "waiting" } }] },
    { id: "decide", items: [] },
    { id: "working", items: [{ kind: "run", candidate: cand("w", "building"), run: { id: "run-w", status: "running" } }] },
    { id: "done", items: [{ kind: "done", candidate: cand("d", "shipped"), run: null }] },
    { id: "shelved", items: [{ kind: "shelved", candidate: cand("s", "held"), run: null }, { kind: "shelved", candidate: cand("s2", "closed"), run: null }] },
  ];
  assert.equal(t("next.check"), "等你看");
  assert.equal(t("next.shelved"), "先不做的");
  const root = new FakeElement("div");
  const decorated = [];
  const details = [];
  const foldOpen = { done: true, shelved: false };
  renderNextList(root, groups, {
    t,
    foldOpen,
    row: (item) => ({ expanded: item.candidate.key === "w", onToggle: () => {} }),
    detail: (item) => (detailEl) => details.push([item.candidate.key, detailEl]),
    decorate: (rowEl, item) => decorated.push([rowEl, item.candidate.key]),
  });
  const secs = root.children.filter((n) => n.className === "group nxgroup");
  assert.deepEqual(secs.map((s) => s.dataset.group), ["check", "working"], "空组不出 section，次序照 groups");
  const h3 = (s) => s.children[0];
  assert.ok(h3(secs[0]).textContent.includes("等你看") && h3(secs[0]).textContent.includes("1"), "等你看标题带计数");
  assert.equal(byClass(h3(secs[0]), "st-gating").length, 1, "等你看标题带六态点 gating");
  assert.ok(h3(secs[1]).textContent.includes("在做的") && byClass(h3(secs[1]), "st-running").length === 1, "在做的标题带 running 点");
  const folds = root.children.filter((n) => n.className === "nxfold");
  assert.deepEqual(folds.map((f) => [f.dataset.group, f.open]), [["done", true], ["shelved", false]], "折叠行按 foldOpen 还原开合");
  const summary = (f) => f.children.find((n) => String(n.tagName).toUpperCase() === "SUMMARY");
  assert.ok(summary(folds[0]).textContent.includes("做完了") && summary(folds[0]).textContent.includes("1"), "做完了折叠行带计数");
  assert.ok(summary(folds[1]).textContent.includes("先不做的") && summary(folds[1]).textContent.includes("2"), "先不做的折叠行带计数");
  folds[1].open = true;
  folds[1].ontoggle();
  assert.deepEqual(foldOpen, { done: true, shelved: true }, "开合写回 foldOpen（paint 全量重建后保留）");
  const rows = find(root, (n) => String(n.className).split(/\s+/).includes("row") && n.dataset.key);
  assert.deepEqual(rows.map((r) => r.dataset.key), ["g", "w", "d", "s", "s2"], "五行都是 renderRow 的行");
  const det = byClass(secs[1], "detail");
  assert.equal(det.length, 1, "展开区由 detail 回调渲染");
  assert.deepEqual(details, [["w", det[0]]], "detail 回调收到展开区元素与对应条目");
  assert.deepEqual(decorated.map((x) => x[1]), ["g", "w", "d", "s", "s2"], "每行都过 decorate");
  assert.equal(decorated[0][0], rows[0], "decorate 收到行元素");
});

test("nextRows nextDetail / decorateNextRow：没登记的 kind（做完了 / 先不做的）走旧 rowActions；没有 rowActions 时什么都不画（登记后的接缝）", async () => {
  const { nextDetail, decorateNextRow } = await import("../src/client/components/nextRows.mjs");
  const calls = [];
  const detail = new FakeElement("div");
  const cand = { key: "o/r#issue#1" };
  nextDetail(detail, { kind: "shelved", candidate: cand }, { rowActions: (d, c) => calls.push([d, c]) });
  assert.deepEqual(calls, [[detail, cand]], "先不走的走旧 rowActions（等你定已在 Task 14 登记新展开区）");
  const bare = new FakeElement("div");
  nextDetail(bare, { kind: "done", candidate: cand }, {});
  assert.equal(bare.children.length, 0, "没有 rowActions 时展开区为空");
  const row = new FakeElement("div");
  decorateNextRow(row, { kind: "shelved", candidate: cand }, {});
  assert.equal(row.children.length, 0, "没登记的 kind 不往行上追加东西");
});

test("nextRows 放行卡：搬自待我确认页——已等时长、上游与闸门、放行后继续（逐节点带类型）、驳回后果、备注随动作留痕；放行/驳回/取消执行各调对应路由；失败就地写人话、不重载（design-v2 §21 D25，A1 第一批）", async () => {
  const { nextDetail } = await import("../src/client/components/nextRows.mjs");
  const NOW = Date.parse("2026-11-27T02:00:00Z");
  const templates = [{ id: "loop-v1", nodes: [
    { id: "g1", name: "G1", type: "gate" }, { id: "build", name: "build", type: "agent" }, { id: "verify", name: "verify", type: "script" },
    { id: "g2", name: "G2", type: "gate" }, { id: "mr-open", name: "发起 MR", type: "agent" }, { id: "deliver", name: "交付汇总", type: "script" },
  ] }];
  const run = { id: "run-g", candidateKey: "o/r#issue#7", templateId: "loop-v1", status: "waiting", waitingGate: "g2", waitingGateId: "G2", waitingSince: "2026-11-27T00:00:00Z", currentNodeIds: ["g2"], failedNodeIds: [], nodeStatuses: [] };   // templateId 是 state.runs 摘要自带的（summarizeRun）：缺了就找不到模板，卡片退到通用解释
  const cand = { key: "o/r#issue#7", repo: "o/r", number: 7, title: "t" };
  const calls = [];
  const reloads = [];
  const api = {
    runGate: async (...args) => { calls.push(["runGate", ...args]); return { ok: true }; },
    runCancel: async (...args) => { calls.push(["runCancel", ...args]); return { ok: true }; },
  };
  const ctx = { t, api, templates, runs: [], nowMs: NOW, view: { reload: async () => { reloads.push(1); } } };
  const button = (root, label) => find(root, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === label)[0];
  const settle = () => new Promise((r) => setTimeout(r, 5));
  const detail = new FakeElement("div");
  nextDetail(detail, { kind: "gate", candidate: cand, run }, ctx);
  const text = detail.textContent;
  assert.ok(text.includes(t("review.waited").replace("{d}", "2h")), "已等 2 小时");
  assert.ok(text.includes(t("review.gateWait").replace("{nodes}", "build, verify").replace("{gate}", t("gates.G2"))), "上游完成了什么、停在哪道闸");
  assert.ok(text.includes(t("review.gatePassEffect").replace("{next}", "发起 MR → 交付汇总")), "放行后继续什么");
  assert.equal(byClass(detail, "nxnode").length, 2, "逐节点两行");
  assert.equal(byClass(detail, "nxnode")[0].children[1].textContent, t("nodeType.agent"), "节点类型标签");
  assert.ok(text.includes(t("review.gateRejectGeneric")), "驳回后果");
  const note = byClass(detail, "nxnote")[0];
  assert.equal(note.placeholder, t("review.notePlaceholder"));
  note.value = "LGTM"; note.oninput();   // P-28：要改按钮随备注非空启用（FakeElement 不自动触发 input）
  click(button(detail, t("review.passBtn")));
  await settle();
  assert.deepEqual(calls, [["runGate", "run-g", "g2", "pass", "LGTM"]], "放行：runId、闸门节点、决定、备注");
  assert.equal(reloads.length, 1, "成功后重载一次");
  click(button(detail, t("review.rejectBtn")));
  await settle();
  assert.deepEqual(calls[1], ["runGate", "run-g", "g2", "reject", "LGTM"], "驳回带备注");
  click(button(detail, t("actions.cancelRun")));
  await settle();
  assert.deepEqual(calls[2], ["runCancel", "run-g", "user"], "取消执行");
  const failing = { runGate: async () => { throw new Error("run-already-active"); } };
  const detail2 = new FakeElement("div");
  nextDetail(detail2, { kind: "gate", candidate: cand, run }, { ...ctx, api: failing });
  click(button(detail2, t("review.passBtn")));
  await settle();
  assert.equal(reloads.length, 3, "失败不重载");
  const err = byClass(detail2, "rowerr")[0];
  assert.equal(err.textContent, t("errors.codes.run-already-active"), "收录的码写人话");
  assert.equal(err.style.display, "block");
  assert.equal(detail2.children[0], err, "错误行置顶");
});

test("nextRows 失败区（C 重写后）：码翻人话在卡上、原文进「更多」；折叠行上放行卡与失败卡各一句状态（design-v2 §21 C-1；A1 旧形状被本计划替换）", async () => {
  const { nextDetail, decorateNextRow } = await import("../src/client/components/nextRows.mjs");
  const NOW = Date.parse("2026-11-27T02:00:00Z");
  const api = { runRetry: async () => ({ ok: true }), runCancel: async () => ({ ok: true }) };
  const ctx = { t, api, templates: [], runs: [], nowMs: NOW, view: { reload: async () => {} } };
  const cand = { key: "o/r#issue#8", repo: "o/r", number: 8, title: "t" };
  const run = { id: "run-f", status: "failed", error: "script-failed", errorDetail: "exit 1: 存在未提交改动", failedNodeIds: ["verify"], cancelledNodeIds: [], nodeStatuses: [] };
  const detail = new FakeElement("div");
  nextDetail(detail, { kind: "failed", candidate: cand, run }, ctx);
  assert.ok(detail.textContent.includes("它自己跑的测试没通过"), "码翻人话在卡上");
  assert.equal(byClass(detail, "nxerrdetail")[0].textContent.includes("exit 1: 存在未提交改动"), true, "原文进更多细节");
  const gateRow = new FakeElement("div");
  decorateNextRow(gateRow, { kind: "gate", candidate: cand, run: { id: "run-g", status: "waiting", waitingSince: "2026-11-27T00:00:00Z" } }, ctx);
  assert.equal(byClass(gateRow, "nxstatus")[0].textContent, t("run.status.waiting") + " · " + t("review.waited").replace("{d}", "2h"), "放行卡：待你放行 · 已等多久");
  const failedRow = new FakeElement("div");
  decorateNextRow(failedRow, { kind: "failed", candidate: cand, run }, ctx);
  assert.equal(byClass(failedRow, "nxstatus")[0].textContent, t("run.status.failed") + " · script-failed", "失败卡：失败 · 码");
});

test("nextRows 它在做：进度一句取自在途节点（克隆中显示克隆中）；按候选汇总各执行的会话成「打开 · 节点名」，点开走 openWorkSession；「让它停下」走取消执行（design-v2 §21 D5，A1 第一批）", async () => {
  const { nextDetail, decorateNextRow, progressText } = await import("../src/client/components/nextRows.mjs");
  const calls = [];
  const opened = [];
  const api = { runCancel: async (...args) => { calls.push(["runCancel", ...args]); return { ok: true }; } };
  const ctx = { t, api, templates: [], runs: [   // run 的 id 形如 run-<epochMs>-…：字典序即时间序，新的 id 要排在旧的之后
    { id: "run-1700000000000-old", candidateKey: "o/r#issue#9", sessions: [{ nodeId: "build", nodeName: "build", sessionId: "dsh-l:run-old-build" }] },
    { id: "run-1700000000001-new", candidateKey: "o/r#issue#9", sessions: [{ nodeId: "build", nodeName: "build", sessionId: "dsh-l:run-new-build" }, { nodeId: "verify", nodeName: "verify", sessionId: "dsh-l:run-old-build" }] },
  ], nowMs: 0, view: { reload: async () => {} }, openWorkSession: (id) => { opened.push(id); return true; } };
  const cand = { key: "o/r#issue#9", repo: "o/r", number: 9, title: "t" };
  const nodeStatuses = [{ id: "build", name: "build", type: "agent" }, { id: "verify", name: "verify", type: "script" }];
  const run = { id: "run-1700000000001-new", candidateKey: "o/r#issue#9", status: "running", currentNodeIds: ["build"], nodeStatuses };
  const button = (root, label) => find(root, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === label)[0];
  const settle = () => new Promise((r) => setTimeout(r, 5));
  const detail = new FakeElement("div");
  nextDetail(detail, { kind: "run", candidate: cand, run }, ctx);
  assert.equal(byClass(detail, "nxline")[0].textContent, "正在做：build", "进度一句");
  assert.deepEqual(find(detail, (n) => String(n.tagName).toUpperCase() === "BUTTON").map((n) => n.textContent), ["打开 · build", "打开 · verify", "让它停下"], "会话按执行新→旧、同一会话去重；最后是停下");
  click(button(detail, "打开 · build"));
  assert.deepEqual(opened, ["dsh-l:run-new-build"], "打开会话走 openWorkSession");
  click(button(detail, "让它停下"));
  await settle();
  assert.deepEqual(calls, [["runCancel", "run-1700000000001-new", "user"]], "让它停下 = 取消执行");
  assert.equal(progressText({ status: "running", currentNodeIds: [], nodeStatuses: [] }, t), t("run.workspaceCloning"), "克隆中：没有在途节点");
  assert.equal(progressText({ status: "running", currentNodeIds: ["verify", "build"], nodeStatuses }, t), "正在做：verify / build", "多个在途节点按次序列出");
  const row = new FakeElement("div");
  decorateNextRow(row, { kind: "run", candidate: cand, run }, ctx);
  assert.equal(byClass(row, "nxstatus")[0].textContent, "正在做：build", "折叠行上也是这一句");
  const gone = new FakeElement("div");
  nextDetail(gone, { kind: "run", candidate: cand, run }, { ...ctx, openWorkSession: () => false });
  click(button(gone, "打开 · build"));
  assert.equal(byClass(gone, "chip")[0].textContent, t("sessions.badgeMissing"), "会话不在列表：就地一枚 chip");
});

test("nextRows 你在做：「打开对话」走 openWorkSession(candidate.work.sessionId)；「更多」里「交付了」走 work/deliver，「不做了」先结束会话再把阶段移到先不做的；行上写「上次打开 …」（design-v2 §21 D5，A1 第一批）", async () => {
  const { nextDetail, decorateNextRow } = await import("../src/client/components/nextRows.mjs");
  const NOW = Date.parse("2026-11-29T12:00:00Z");
  const calls = [];
  const opened = [];
  const api = {
    workDeliver: async (...args) => { calls.push(["workDeliver", ...args]); return { ok: true }; },
    workEnd: async (...args) => { calls.push(["workEnd", ...args]); return { ok: true }; },
    stage: async (...args) => { calls.push(["stage", ...args]); return { ok: true }; },
  };
  const ctx = { t, api, runs: [], nowMs: NOW, view: { reload: async () => {} }, openWorkSession: (id) => { opened.push(id); return true; } };
  const work = { sessionId: "dsh-l:work-1", cwd: "/w", approvalPolicy: null, createdAt: "2026-11-26T12:00:00Z", updatedAt: "2026-11-26T12:00:00Z" };
  const cand = { key: "o/r#issue#10", repo: "o/r", number: 10, title: "t", work };   // candidate.work = store.getWorkSession 的活跃行
  const button = (root, label) => find(root, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === label)[0];
  const settle = () => new Promise((r) => setTimeout(r, 5));
  const detail = new FakeElement("div");
  nextDetail(detail, { kind: "session", candidate: cand, run: null }, ctx);
  click(button(detail, "打开对话"));
  assert.deepEqual(opened, ["dsh-l:work-1"]);
  assert.equal(byClass(detail, "nxmore")[0].children[0].textContent, t("actions.more"), "「更多」标题只写「更多」");
  click(button(detail, "交付了"));
  await settle();
  assert.deepEqual(calls, [["workDeliver", "o/r#issue#10", ""]]);
  click(button(detail, "不做了"));
  await settle();
  assert.deepEqual(calls.slice(1), [["workEnd", "o/r#issue#10"], ["stage", "o/r#issue#10", "held", ""]], "先结束会话，再把阶段移到先不做的");
  const failing = { ...api, workEnd: async () => { throw new Error("no-work-session"); } };
  const reloads = [];
  const d2 = new FakeElement("div");
  nextDetail(d2, { kind: "session", candidate: cand, run: null }, { ...ctx, api: failing, view: { reload: async () => { reloads.push(1); } } });
  click(button(d2, "不做了"));
  await settle();
  assert.equal(reloads.length, 0, "结束会话失败：不重载");
  assert.equal(byClass(d2, "rowerr")[0].textContent, t("errors.codes.no-work-session"), "错误行写人话");
  assert.equal(calls.length, 3, "结束失败后不再移阶段");
  const row = new FakeElement("div");
  decorateNextRow(row, { kind: "session", candidate: cand, run: null }, ctx);
  assert.equal(byClass(row, "nxstatus")[0].textContent, "上次打开 3d", "nowMs 减 work.createdAt = 3 天");
  const noWork = new FakeElement("div");
  decorateNextRow(noWork, { kind: "session", candidate: { key: "x", work: null }, run: null }, ctx);
  assert.equal(byClass(noWork, "nxstatus").length, 0, "没有 createdAt 就不写");
});

test("nextRows 发版标记：做完了的行上，没确认发版是一枚可点的「确认已发版」，点了走 release/confirm；已确认是一枚不可点的「已发版」；失败把人话写回标记（design-v2 §21 D25，A1 第一批）", async () => {
  const { decorateNextRow } = await import("../src/client/components/nextRows.mjs");
  const calls = [];
  const reloads = [];
  const api = { releaseConfirm: async (...args) => { calls.push(["releaseConfirm", ...args]); return { ok: true }; } };
  const ctx = { t, api, runs: [], nowMs: 0, view: { reload: async () => { reloads.push(1); } } };
  const settle = () => new Promise((r) => setTimeout(r, 5));
  const pending = new FakeElement("div");
  decorateNextRow(pending, { kind: "done", candidate: { key: "o/r#issue#11", stage: "shipped" }, run: null }, ctx);
  const mark = pending.children.find((n) => n.className === "nxrelease");
  assert.equal(String(mark.tagName).toUpperCase(), "BUTTON", "没确认发版：可点的标记是按钮");
  assert.equal(mark.textContent, t("review.confirm"), "沿用「确认已发版」");
  click(mark);
  await settle();
  assert.deepEqual(calls, [["releaseConfirm", "o/r#issue#11", ""]], "路由与参数不变：key、空备注");
  assert.equal(reloads.length, 1, "成功后重载");
  assert.equal(t("next.released"), "已发版");
  const done = new FakeElement("div");
  decorateNextRow(done, { kind: "done", candidate: { key: "o/r#issue#12", stage: "shipped", release: { confirmedAt: "2026-11-26T00:00:00Z", note: "" } }, run: null }, ctx);
  assert.equal(done.children.length, 1, "已确认：行尾只多一枚");
  assert.equal(String(done.children[0].tagName).toUpperCase(), "SPAN", "已确认：不可点");
  assert.equal(done.children[0].textContent, "已发版");
  const failing = { releaseConfirm: async () => { throw new Error("release-already-confirmed"); } };
  const bad = new FakeElement("div");
  decorateNextRow(bad, { kind: "done", candidate: { key: "o/r#issue#13", stage: "shipped" }, run: null }, { ...ctx, api: failing });
  click(bad.children[0]);
  await settle();
  assert.equal(bad.children[0].textContent, t("errors.codes.release-already-confirmed"), "失败：人话写回标记本身");
  assert.equal(reloads.length, 1, "失败不重载");
});

test("workbench 清单改按「下一步谁动」分组：等你看→等你定→在做的，做完了/先不做的各折成一行；侧栏角标只算前两组（页头跳转 chip 与五个旧标签页随 A-6 删）；只有等你定的行走旧 rowActions（design-v2 §21 D2/D6/D25，A1 第一批）", async () => {
  const { mountWorkbench } = await import("../src/client/components/workbench.mjs");
  const { badge } = await import("../src/client/badge.mjs");
  const mkRun = (id, candidateKey, status, extra = {}) => ({ id, candidateKey, status, waitingGate: "g2", waitingGateId: "G2", currentNodeIds: [], failedNodeIds: [], cancelledNodeIds: [], models: {}, templateId: "loop-v1", error: null, waitingSince: null, history: [], nodeStatuses: [], sessions: [], ...extra });
  const cand = (n, stage, over = {}) => ({ key: `o/r#issue#${n}`, repo: "o/r", type: "issue", number: n, title: "T" + n, stage, triage: null, currentRunId: null, gates: {}, history: [], ...over });
  const c = {
    gate: cand(1, "building", { currentRunId: "run-g" }),
    failed: cand(2, "held", { currentRunId: "run-f" }),
    triaged: cand(3, "triaged"),
    running: cand(4, "building", { currentRunId: "run-r" }),
    mine: cand(5, "building", { work: { sessionId: "dsh-l:work-5", cwd: "/w", approvalPolicy: null, createdAt: "2026-11-26T00:00:00Z", updatedAt: "2026-11-26T00:00:00Z" } }),
    done: cand(6, "shipped"),
    shelved: cand(7, "held"),
  };
  const runs = [
    mkRun("run-g", c.gate.key, "waiting", { currentNodeIds: ["g2"], waitingSince: "2026-11-26T00:00:00Z" }),
    mkRun("run-f", c.failed.key, "failed", { failedNodeIds: ["verify"], error: "boom" }),
    mkRun("run-r", c.running.key, "running", { currentNodeIds: ["build"], nodeStatuses: [{ id: "build", name: "build", type: "agent" }] }),
  ];
  const calls = [];
  const credential = { configured: true, healthy: true, verifiedAt: null, rateLimitedUntil: null };
  const apiStub = {
    state: async () => ({ auth: { account: "iasiv5", login: "iasiv5", credential }, watch: { repos: ["o/r"] }, snapshots: { lastIngestAt: null, perRepo: {} }, settings: { intervalMinutes: 0 }, candidates: Object.values(c), runs, workflow: { templates: [{ id: "loop-v1", nodes: [{ id: "g1", name: "G1", type: "gate" }, { id: "build", name: "build", type: "agent" }, { id: "verify", name: "verify", type: "script" }, { id: "g2", name: "G2", type: "gate" }, { id: "deliver", name: "交付汇总", type: "script" }] }] }, ingestLog: [] }),
    auth: async () => ({ gates: { ghInstalled: true, ghLogin: true, credentialOk: true }, viewerLogin: "iasiv5", credential }),
    workSessions: async () => ({ items: [] }),
    refresh: async () => ({ authenticated: true }),
    runGate: async (...args) => { calls.push(["runGate", ...args]); return { ok: true }; },
  };
  const legacy = [];   // 旧 rowActions（actions.mjs）被调用的记录
  const extend = {
    rowActions: (detail, cand2) => { legacy.push(cand2.key); const mark = new FakeElement("div"); mark.className = "legacy"; detail.append(mark); },   // FakeElement 只收 tag，类名要另设
    openWorkSession: () => true,
  };
  const settle = () => new Promise((r) => setTimeout(r, 5));
  const shadow = (() => { const s = new FakeElement("shadow"); s.host = new FakeElement("host"); return s; })();
  mountWorkbench(shadow, { getLang: () => "zh-CN", build: "t", deps: { api: apiStub }, extend });
  await settle();
  const secs = () => find(shadow, (n) => n.className === "group nxgroup");
  assert.deepEqual(secs().map((s) => s.dataset.group), ["check", "decide", "working"], "三个不折叠的组，次序固定");
  assert.deepEqual(secs().map((s) => s.children[0].textContent), ["等你看 · 2", "等你定 · 1", "在做的 · 2"], "标题 = 组名 · 计数");
  const folds = () => find(shadow, (n) => n.className === "nxfold");
  assert.deepEqual(folds().map((f) => [f.dataset.group, f.children[0].textContent]), [["done", "做完了 · 1"], ["shelved", "先不做的 · 1"]], "做完了、先不做的各折成一行");
  const rows = () => find(shadow, (n) => typeof n.className === "string" && n.className.split(/\s+/).includes("row") && n.dataset.key);
  assert.deepEqual(rows().map((r) => r.dataset.key), ["o/r#issue#2", "o/r#issue#1", "o/r#issue#3", "o/r#issue#4", "o/r#issue#5", "o/r#issue#6", "o/r#issue#7"], "七条候选各出现一次，次序跟组走；等你看里失败卡排在放行卡前面（D26）");
  assert.equal(find(shadow, (n) => String(n.tagName).toUpperCase() === "H3" && /^(待分诊|已分诊|待拍板|进行中|已交付) · /.test(n.textContent)).length, 0, "清单里不再有旧的六个阶段标题");
  assert.equal(badge.count, 3, "侧栏角标 = 等你看 2 + 等你定 1");
  assert.equal(find(shadow, (n) => String(n.tagName).toUpperCase() === "BUTTON" && typeof n.textContent === "string" && n.textContent.startsWith("待确认")).length, 0, "页头不再有待确认跳转 chip（A-6）");
  const open = (key) => { find(shadow, (n) => n.dataset.navKey === "row-title:" + key)[0].onclick(); };
  const detailOf = (key) => { const row = rows().find((r) => r.dataset.key === key); const sib = row._parent.children; const det = sib[sib.indexOf(row) + 1]; assert.equal(det.className, "detail", key + " 的展开区紧跟其行"); return det; };
  const buttons = (root) => find(root, (n) => String(n.tagName).toUpperCase() === "BUTTON").map((n) => n.textContent);
  const clickBtn = (root, label) => find(root, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === label)[0].onclick();
  open("o/r#issue#1");
  assert.deepEqual(buttons(detailOf("o/r#issue#1")), [t("review.passBtn"), t("review.rejectBtn"), t("actions.cancelRun")], "停在交付前的卡：三个按钮都在清单里");
  clickBtn(detailOf("o/r#issue#1"), t("review.passBtn"));
  await settle();
  assert.deepEqual(calls, [["runGate", "run-g", "g2", "pass", ""]], "点「放行」走 /dsh-l/run/gate");
  open("o/r#issue#2");
  assert.deepEqual(buttons(detailOf("o/r#issue#2")).slice(0, 3), ["再试一次", "我来做", "不要了"], "失败卡三按钮在等你看（C Task 6）");
  open("o/r#issue#3");
  assert.deepEqual(buttons(detailOf("o/r#issue#3")).filter((x) => ["开始", "先放着", "不做"].includes(x)), ["开始", "先放着", "不做"], "等你定出开始、先放着、不做（新展开区）");
  assert.deepEqual(legacy, [], "没有哪一行再调旧 rowActions（等你定也已登记新展开区）");
  assert.equal(byClass(detailOf("o/r#issue#3"), "legacy").length, 0, "等你定的行走新展开区");
  open("o/r#issue#4");
  assert.deepEqual(buttons(detailOf("o/r#issue#4")), ["让它停下"], "它在做");
  open("o/r#issue#5");
  assert.deepEqual(buttons(detailOf("o/r#issue#5")), ["打开对话", "交付了", "不做了"], "你在做");
  const rowText = (key) => rows().find((r) => r.dataset.key === key).textContent;
  assert.ok(rowText("o/r#issue#1").includes(t("run.status.waiting")), "放行卡行尾有「待你放行」");
  assert.ok(rowText("o/r#issue#4").includes("正在做：build"), "它在做行尾有进度");
  assert.ok(rowText("o/r#issue#5").includes("上次打开 "), "你在做行尾有「上次打开」");
  assert.equal(byClass(rows().find((r) => r.dataset.key === "o/r#issue#6"), "nxrelease")[0]?.textContent, t("review.confirm"), "做完了行上有发版标记");
  assert.equal(byClass(rows().find((r) => r.dataset.key === "o/r#issue#7"), "nxrelease").length, 0, "先不做的行上没有");
  assert.deepEqual([...new Set(legacy)], [], "没有任何行走旧 rowActions（登记之后）；展开着的行每次全量重绘会再调 rowActions，按去重后的集合比");
});

test("workbench 折叠行：展开「做完了」后经过两次全量重绘，开合不丢；没有候选的组连标题都不画（design-v2 §21 D2，A1 第一批）", async () => {
  const { mountWorkbench } = await import("../src/client/components/workbench.mjs");
  const credential = { configured: true, healthy: true, verifiedAt: null, rateLimitedUntil: null };
  const apiStub = {
    state: async () => ({ auth: { account: "iasiv5", login: "iasiv5", credential }, watch: { repos: ["o/r"] }, snapshots: { lastIngestAt: null, perRepo: {} }, settings: { intervalMinutes: 0 }, candidates: [
      { key: "o/r#issue#1", repo: "o/r", type: "issue", number: 1, title: "t1", stage: "triaged", triage: null, currentRunId: null, gates: {}, history: [] },
      { key: "o/r#pull#2", repo: "o/r", type: "pull", number: 2, title: "t2", stage: "shipped", triage: null, currentRunId: null, gates: {}, history: [] },
    ], runs: [], workflow: { templates: [] }, ingestLog: [] }),
    auth: async () => ({ gates: { ghInstalled: true, ghLogin: true, credentialOk: true }, viewerLogin: "iasiv5", credential }),
    workSessions: async () => ({ items: [] }),
    refresh: async () => ({ authenticated: true }),
  };
  const settle = () => new Promise((r) => setTimeout(r, 5));
  const shadow = (() => { const s = new FakeElement("shadow"); s.host = new FakeElement("host"); return s; })();
  mountWorkbench(shadow, { getLang: () => "zh-CN", build: "t", deps: { api: apiStub } });
  await settle();
  const fold = () => find(shadow, (n) => n.className === "nxfold")[0];
  assert.equal(fold().open, false, "默认折叠");
  fold().open = true;
  fold().ontoggle();
  const chip = (label) => find(shadow, (n) => typeof n.className === "string" && n.className.includes("typechip") && n.textContent.startsWith(label))[0];
  chip(t("filters.pullRequests")).onclick();   // 一次全量重绘
  chip(t("filters.all")).onclick();            // 再一次
  assert.equal(fold().open, true, "两次重绘后仍是展开的");
  assert.deepEqual(find(shadow, (n) => n.className === "group nxgroup").map((s) => s.dataset.group), ["decide"], "只有等你定有候选：等你看、在做的连标题都不画");
});

test("nextRows 放行卡遇上游已关闭：卡上带「上游已关闭」标记，只给「取消执行」；行尾也写上游已关闭，不写待你放行；没有这条留痕的卡照旧（A1 第一批补钉）", async () => {
  const { nextDetail, decorateNextRow } = await import("../src/client/components/nextRows.mjs");
  const calls = [];
  const ctx = { t, api: { runCancel: async (...args) => { calls.push(["runCancel", ...args]); return { ok: true }; } }, templates: [], runs: [], nowMs: 0, view: { reload: async () => {} } };
  const run = { id: "run-g", status: "waiting", waitingGate: "g2", waitingGateId: "G2", waitingSince: null, failedNodeIds: [], nodeStatuses: [] };
  const cand = { key: "o/r#issue#7", repo: "o/r", number: 7, title: "t", history: [{ at: "2026-11-20T00:00:00Z", event: "upstream-gone", detail: "" }] };   // 上游回收的留痕：只提示、不代作主
  const detail = new FakeElement("div");
  nextDetail(detail, { kind: "gate", candidate: cand, run }, ctx);
  assert.deepEqual(find(detail, (n) => String(n.tagName).toUpperCase() === "BUTTON").map((n) => n.textContent), [t("actions.cancelRun")], "上游已关，放行没有意义：只给取消执行");
  assert.equal(byClass(detail, "nxgone")[0].textContent, t("sessions.badgeGone"), "带出现有的「上游已关闭」标记");
  click(find(detail, (n) => String(n.tagName).toUpperCase() === "BUTTON")[0]);
  await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual(calls, [["runCancel", "run-g", "user"]]);
  const row = new FakeElement("div");
  decorateNextRow(row, { kind: "gate", candidate: cand, run }, ctx);
  assert.equal(byClass(row, "nxstatus")[0].textContent, t("sessions.badgeGone"), "行尾写上游已关闭");
  const plain = new FakeElement("div");
  nextDetail(plain, { kind: "gate", candidate: { ...cand, history: [] }, run }, ctx);
  assert.equal(byClass(plain, "nxgone").length, 0, "没有这条留痕的卡不带标记");
  assert.deepEqual(find(plain, (n) => String(n.tagName).toUpperCase() === "BUTTON").map((n) => n.textContent), [t("review.passBtn"), t("review.rejectBtn"), t("actions.cancelRun")], "三个按钮照旧");
});


test("nextRows 等你定展开区三块：它的理由（带「在 GitHub 上看原帖」）、你定（先放着记下评论数、不做；结果就地一句、可撤销、与建议不同才问为什么）、更多（改它的判断、复制任务包、查看历史）；这一步还不登记（design-v2 §21 D11、D13、D16、D18）", async () => {
  const { renderDecideDetail, nextDetail } = await import("../src/client/components/nextRows.mjs");
  const calls = [];
  const reloads = [];
  const api = {
    stage: async (...args) => { calls.push(["stage", ...args]); return { ok: true }; },
    override: async (...args) => { calls.push(["override", ...args]); return { ok: true }; },
  };
  const ctx = { t, api, lang: "zh-CN", runs: [], nowMs: 0, view: { reload: async () => { reloads.push(1); } } };
  const cand = { key: "o/r#issue#3", repo: "o/r", number: 3, title: "t", url: "https://github.com/o/r/issues/3", stage: "triaged", meta: { comments: 4 }, triage: { validity: "high", urgency: "P1", action: "start", reason: "日志齐全" }, taskPackage: { v: 1 }, history: [{ at: "2026-11-20T00:00:00Z", event: "ingested", detail: "" }] };
  const detail = new FakeElement("div");
  renderDecideDetail(detail, { kind: "decide", candidate: cand, run: null }, ctx);
  const button = (root, label) => find(root, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === label)[0];
  const settle = () => new Promise((r) => setTimeout(r, 5));
  assert.ok(detail.textContent.includes("日志齐全"), "它的理由");
  assert.equal(byClass(detail, "nxorigin")[0].textContent, "在 GitHub 上看原帖");
  assert.equal(byClass(detail, "nxorigin")[0].href, cand.url, "原帖地址用 candidate.url");
  const more = byClass(detail, "nxmore")[0];
  assert.equal(more.children[0].textContent, t("actions.more"), "「更多」标题只写「更多」");
  assert.ok(button(more, t("actions.copyPackage")) && button(more, t("actions.override")), "复制任务包、改它的判断都在更多里");
  assert.equal(byClass(more, "nxhist")[0].children[0].textContent, "查看历史");
  assert.equal(byClass(more, "nxhistrow").length, 1, "历史照 peek 的最近动态：最近 8 条，新的在前");
  find(more, (n) => String(n.tagName).toUpperCase() === "SELECT")[0].value = "low";
  click(button(more, t("actions.override")));
  await settle();
  assert.deepEqual(calls[0], ["override", { key: "o/r#issue#3", validity: "low", urgency: "P1", action: "start", reason: "日志齐全", lang: "zh-CN" }], "改它的判断照旧走人工推翻");
  assert.equal(reloads.length, 1, "人工判断成功后重载");
  click(button(detail, "先放着"));
  await settle();
  assert.deepEqual(calls[1], ["stage", "o/r#issue#3", "held", "watch:4"], "先放着：阶段备注记下当时的评论数（D14）");
  assert.equal(reloads.length, 1, "先放着后不重载，结果就地一句");
  const outcome = byClass(detail, "nxoutcome")[0];
  assert.ok(outcome.textContent.includes("已先放着") && button(outcome, "撤销"), "结果就地一句 + 撤销");
  assert.equal(byClass(detail, "nxwhy").length, 1, "与建议（该做）不同：出现可选的「为什么」");
  assert.ok((outcome.children.find((n) => String(n.tagName).toUpperCase() === "BUTTON") ?? {}).focusCalls >= 1, "焦点交给撤销按钮（§21 A1 判据 8：焦点不丢）");
  assert.equal(outcome._parent, detail, "撤销按钮已插入文档；钉住插入行为本身——focus 的时机（插入之后）桩验不出，靠实现处注释与本计划实机核验第 8 步的键盘走查守护");
  find(outcome, (n) => String(n.tagName).toUpperCase() === "INPUT")[0].value = "我先忙别的";
  click(button(outcome, "记下"));
  await settle();
  assert.deepEqual(calls[2], ["stage", "o/r#issue#3", "held", "watch:4 | why:我先忙别的"], "理由走同一个阶段备注留痕");
  assert.ok(byClass(detail, "nxoutcome")[0].textContent.includes("记下了"), "点完写「记下了」");
  assert.equal(reloads.length, 1, "记下后也不重载");
  click(button(byClass(detail, "nxoutcome")[0], "撤销"));
  await settle();
  assert.deepEqual(calls[3], ["stage", "o/r#issue#3", "triaged", ""], "撤销把阶段改回去");
  assert.equal(reloads.length, 2, "撤销后重载");
  const detail2 = new FakeElement("div");
  const cand2 = { ...cand, key: "o/r#issue#4", triage: { validity: "low", urgency: "P3", action: "close", reason: "重复了" }, taskPackage: null };
  renderDecideDetail(detail2, { kind: "decide", candidate: cand2, run: null }, ctx);
  assert.equal(button(detail2, "复制任务包"), undefined, "没有任务包就不出复制");
  click(button(detail2, "不做"));
  await settle();
  assert.deepEqual(calls[4], ["stage", "o/r#issue#4", "closed", ""], "不做：不记评论数，不回来");
  assert.equal(byClass(detail2, "nxwhy").length, 0, "与建议一致：不问为什么");
  assert.ok(byClass(detail2, "nxoutcome")[0].textContent.includes("撤销"), "不做也能撤销");
  const legacy = [];
  nextDetail(new FakeElement("div"), { kind: "decide", candidate: cand, run: null }, { ...ctx, rowActions: (d, c2) => legacy.push(c2.key) });
  assert.deepEqual(legacy, [], "Task 14 已登记：等你定的行走新的展开区，不再调旧 rowActions");
});


test("installActions.startWork：与新清单共用的一条开工路径——没给去向照记忆（托管 / 记住的目录 / 目录没了回落选择器 / 都没记弹选择器），给了去向直接去；取消返回 undefined；重试态带 another（design-v2 §21 D17：搬而不是写）", async () => {
  const { installActions } = await import("../src/client/components/actions.mjs");
  const calls = [];
  const api = {
    workStart: async (key, cwd, another, lang, workspace) => {
      calls.push({ key, cwd, another, lang, workspace });
      if (cwd === "/gone") throw new Error("workspace-not-found");   // api.json 的错误形态：Error(body.error)
      if (cwd === "/busy") return { ok: false, error: "work-cwd-conflict" };
      return { ok: true, sessionId: "dsh-l:work-n", reused: false };
    },
    workDefaultDir: async () => ({ exists: false }),
  };
  const hooks = installActions({ getLang: () => "zh-CN", openWorkSession: () => true, pickDirectory: null, sessionsFeed: () => [], deps: { api } });
  const view = { reload: async () => {}, shadow: new FakeElement("shadow") };
  const settle = () => new Promise((r) => setTimeout(r, 10));
  const mk = (repo, over = {}) => ({ key: repo + "#issue#1", repo, type: "issue", number: 1, title: "t", stage: "triaged", gates: {}, ...over });
  hooks.strip(new FakeElement("div"), { t, state: { candidates: [], runs: [], workflow: { templates: [] }, settings: { workDirs: { "o/managed": "managed", "o/gone": "/gone" } } } });
  const button = (label) => find(view.shadow, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === label)[0];
  assert.equal((await hooks.startWork(mk("o/managed"), { t, view, lang: "zh-CN" })).ok, true);
  assert.deepEqual(calls[0], { key: "o/managed#issue#1", cwd: null, another: false, lang: "zh-CN", workspace: "managed" }, "记住托管 → 托管克隆");
  const gone = hooks.startWork(mk("o/gone"), { t, view, lang: "zh-CN" });   // 不 await：它要等人点选择器
  await settle();
  assert.deepEqual(calls[1], { key: "o/gone#issue#1", cwd: "/gone", another: false, lang: "zh-CN", workspace: undefined }, "记住目录 → 直接去");
  assert.equal(view.shadow.children.length, 1, "目录没了 → 回落并弹了选择器");
  click(button(t("work.pickCancel")));
  assert.equal(await gone, undefined, "取消：返回 undefined");
  assert.equal(calls.length, 2, "取消后不再发起");
  assert.equal((await hooks.startWork(mk("o/none"), { t, view, lang: "zh-CN", pick: "/picked" })).ok, true);
  assert.deepEqual(calls[2], { key: "o/none#issue#1", cwd: "/picked", another: false, lang: "zh-CN", workspace: undefined }, "给了去向：直接去，不看记忆、不弹选择器");
  assert.equal(view.shadow.children.length, 0, "给去向时不弹选择器");
  const none = hooks.startWork(mk("o/none"), { t, view, lang: "zh-CN" });   // 同样不 await
  await settle();
  assert.equal(view.shadow.children.length, 1, "都没记 → 弹选择器");
  click(button(t("work.pickLocal")));
  assert.equal((await none).ok, true);
  assert.deepEqual(calls[3], { key: "o/none#issue#1", cwd: null, another: false, lang: "zh-CN", workspace: undefined }, "选本地默认检出 → cwd 为空、不是托管");
  await hooks.startWork(mk("o/retry", { stage: "building", gates: { G1: { decision: "pass" } } }), { t, view, lang: "zh-CN", pick: "/picked" });
  assert.equal(calls[4].another, true, "重试态：靠 another 过阶段守卫");
  assert.deepEqual(await hooks.startWork(mk("o/busy"), { t, view, lang: "zh-CN", pick: "/busy" }), { ok: false, error: "work-cwd-conflict" }, "失败结果原样交回调用方显示");
});


test("nextRows「开始 │ … ▾」：没选档位时第二格写「还没选…」，点开始就地问两个问题，答完点开始即开工并写「记住了…· 改」，改清掉重问；选了档位第二格写明这次谁做，▾ 只改这一次；PR 行只有我来做；登记进 DETAIL_RENDERERS（design-v2 §21 D12、D20–D23）", async () => {
  const { renderDecideDetail, nextDetail } = await import("../src/client/components/nextRows.mjs");
  const calls = [];
  const reloads = [];
  const api = {
    stage: async () => ({ ok: true }),
    putSettings: async (patch) => { calls.push(["putSettings", patch]); return {}; },
    runStart: async (...args) => { calls.push(["runStart", ...args]); return { runId: "run-1" }; },
  };
  const started = [];
  const mkCtx = (autonomy) => ({ t, api, lang: "zh-CN", runs: [], nowMs: 0, settings: { autonomy }, view: { reload: async () => { reloads.push(1); } }, openWorkSession: () => true, startWork: async (c, o) => { started.push([c.key, o.lang, o.pick]); return { ok: true, sessionId: "dsh-l:work-1", reused: false }; } });
  const mk = (over = {}) => ({ key: "o/r#issue#3", repo: "o/r", type: "issue", number: 3, title: "t", url: "u", stage: "triaged", triage: { validity: "high", urgency: "P1", action: "start", reason: "r" }, history: [], ...over });
  const button = (root, label) => find(root, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === label)[0];
  const radio = (root, value) => find(root, (n) => n.type === "radio" && n.value === value)[0];
  const settle = () => new Promise((r) => setTimeout(r, 5));
  // 还没选档位（settings.autonomy 为 null）
  const d1 = new FakeElement("div");
  renderDecideDetail(d1, { kind: "decide", candidate: mk(), run: null }, mkCtx(null));
  assert.equal(byClass(d1, "nxsplit2")[0].textContent, "还没选：它来做，还是你来做 ›", "第二格写「还没选…」，不替人默认");
  click(button(d1, "开始"));
  assert.equal(byClass(d1, "nxq").length, 2, "点开始就地问两个问题");
  assert.equal(byClass(d1, "nxsplit2")[0].getAttribute("aria-expanded"), "true");
  assert.equal(find(d1, (n) => n.type === "radio")[0].checked, false, "谁来做不预选");
  radio(d1, "me").onchange();
  assert.equal(byClass(d1, "nxsplit2")[0].textContent, "我来做 ▾", "答了谁来做，第二格跟着写明");
  assert.deepEqual(started, [], "只答了问题还没开工");
  click(button(byClass(d1, "nxask")[0], "开始"));
  await settle();
  assert.deepEqual(started, [["o/r#issue#3", "zh-CN", undefined]], "答完点开始即开工：我来做走 startWork");
  assert.deepEqual(calls[0], ["putSettings", { autonomy: "me" }], "没选过档位的，答完顺手记住");
  assert.ok(byClass(d1, "nxoutcome")[0].textContent.includes("记住了，以后都这样") && button(byClass(d1, "nxoutcome")[0], "改"), "写「记住了，以后都这样 · 改」");
  assert.equal(button(d1, "先放着"), undefined, "开工后这一行不再有先放着");
  assert.equal(button(d1, "开始"), undefined, "也不再有开始");
  click(button(byClass(d1, "nxoutcome")[0], "改"));
  await settle();
  assert.deepEqual(calls[1], ["putSettings", { autonomy: null }], "改：清掉记住的值");
  assert.equal(byClass(d1, "nxq").length, 2, "重新问");
  radio(d1, "ask").onchange();
  click(button(byClass(d1, "nxask")[0], "开始"));
  await settle();
  assert.deepEqual(calls[2], ["runStart", "o/r#issue#3", ""], "它来做：建执行");
  assert.deepEqual(calls[3], ["putSettings", { autonomy: "ask" }], "也记住");
  assert.equal(reloads.length, 1, "它做完问我：建完执行重载，这一行进「在做的」");
  // 选了档位：第二格写明这次谁做；▾ 只改这一次
  const d2 = new FakeElement("div");
  renderDecideDetail(d2, { kind: "decide", candidate: mk(), run: null }, mkCtx("ask"));
  assert.equal(byClass(d2, "nxsplit2")[0].textContent, "它做完问我 ▾");
  click(byClass(d2, "nxsplit2")[0]);
  assert.equal(byClass(d2, "nxq").length, 2, "▾ 点开就地问");
  radio(d2, "me").onchange();
  assert.equal(byClass(d2, "nxsplit2")[0].textContent, "我来做 ▾", "▾ 只改这一次");
  assert.equal(byClass(d2, "nxq").length, 0, "选完收起");
  click(button(d2, "开始"));
  await settle();
  assert.deepEqual(started.at(-1), ["o/r#issue#3", "zh-CN", undefined], "按改过的这一次开工");
  assert.equal(calls.length, 4, "选过档位的，▾ 只改这一次，不动全局");
  // PR 行只有我来做
  const d3 = new FakeElement("div");
  renderDecideDetail(d3, { kind: "decide", candidate: mk({ key: "o/r#pull#5", type: "pull" }), run: null }, mkCtx("ask"));
  assert.equal(byClass(d3, "nxsplit2")[0].textContent, "PR 只能你自己做", "第二格写 PR 只能你自己做");
  assert.equal(find(d3, (n) => n.type === "radio" && n.value === "ask").length, 0, "不出现它来做");
  click(button(d3, "开始"));
  await settle();
  assert.equal(started.at(-1)[0], "o/r#pull#5", "PR 也走我来做");
  assert.equal(calls.length, 4, "PR 不写全局档位");
  // 登记：nextDetail 对 decide 不再走旧 rowActions
  const legacy = [];
  const mounted = new FakeElement("div");
  nextDetail(mounted, { kind: "decide", candidate: mk(), run: null }, { ...mkCtx("me"), rowActions: (d, c2) => legacy.push(c2.key) });
  assert.deepEqual(legacy, [], "登记之后等你定的行不再走旧 rowActions");
  assert.ok(byClass(mounted, "nxsplit")[0], "走的是新的展开区");
});


test("nextRows 目录行（design-v2 §21 D17）：它做完问我写「在一份独立拷贝里改，不动你的目录 ›」，点开才出完整路径；我来做写「在你的 <仓名> 里改 ›」且目录名加重，重名时直接出完整路径，点开是完整路径加「换个目录」；还没选、找不到了升级成带底色的块，点了沿用选目录流程；换的目录只对这一次生效", async () => {
  const { renderDecideDetail } = await import("../src/client/components/nextRows.mjs");
  const started = [];
  const picks = [];
  const mk = (over = {}) => ({ key: "o/r#issue#3", repo: "o/r", type: "issue", number: 3, title: "t", url: "u", stage: "triaged", triage: null, history: [], ...over });
  const mkCtx = (over = {}) => ({ t, api: { stage: async () => ({ ok: true }), putSettings: async () => ({}), runStart: async () => ({ runId: "r" }), workspaceStatus: async (cwd) => ({ exists: cwd !== "/gone" }) }, lang: "zh-CN", runs: [], nowMs: 0, view: { reload: async () => {} }, openWorkSession: () => true, paths: { workspacesDir: "/w" }, repos: ["o/r"],
    settings: { autonomy: "ask", workDirs: {} }, startWork: async (c, o) => { started.push(o.pick); return { ok: true, sessionId: "s", reused: false }; }, pickDir: async (c) => { picks.push(c.key); return "/picked"; }, ...over });
  const button = (root, label) => find(root, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent.includes(label))[0];
  const dirText = (root) => byClass(root, "nxdir")[0].textContent;
  const settle = () => new Promise((r) => setTimeout(r, 5));
  // 它做完问我：独立拷贝
  const d1 = new FakeElement("div");
  renderDecideDetail(d1, { kind: "decide", candidate: mk(), run: null }, mkCtx());
  assert.equal(dirText(d1), "在一份独立拷贝里改，不动你的目录 ›");
  assert.equal(byClass(d1, "nxdirfull").length, 0, "完整路径不直接出现");
  click(byClass(d1, "nxdir")[0]);
  assert.equal(byClass(d1, "nxdirfull")[0].textContent, "/w/o_r_issue_3", "点开才出完整路径");
  assert.equal(picks.length, 0, "独立拷贝不用选");
  // 我来做：记住的目录在
  const d2 = new FakeElement("div");
  renderDecideDetail(d2, { kind: "decide", candidate: mk(), run: null }, mkCtx({ settings: { autonomy: "me", workDirs: { "o/r": "/home/u/proj/dsh-m" } } }));
  await settle();
  assert.equal(dirText(d2), "在你的 dsh-m 里改 ›");
  assert.equal(find(byClass(d2, "nxdir")[0], (n) => n.tagName === "b")[0].textContent, "dsh-m", "目录名加重");
  click(byClass(d2, "nxdir")[0]);
  assert.equal(byClass(d2, "nxdirfull")[0].textContent, "/home/u/proj/dsh-m");
  assert.ok(button(d2, "换个目录"), "点开有「换个目录」");
  click(button(d2, "换个目录"));
  await settle();
  assert.equal(dirText(d2), "在你的 picked 里改 ›", "换的目录马上显示出来");
  click(button(d2, "开始"));
  await settle();
  assert.deepEqual(started, ["/picked"], "换的目录只对这一次生效：开工时带上去");
  // 重名：两个监看仓的仓名一样，直接出完整路径
  const d3 = new FakeElement("div");
  renderDecideDetail(d3, { kind: "decide", candidate: mk(), run: null }, mkCtx({ repos: ["o/r", "x/r"], settings: { autonomy: "me", workDirs: { "o/r": "/home/u/proj/dsh-m" } } }));
  await settle();
  assert.equal(dirText(d3), "在你的 /home/u/proj/dsh-m 里改 ›", "重名时直接出完整路径");
  // 找不到了：带底色的块，点了沿用选目录
  const d4 = new FakeElement("div");
  renderDecideDetail(d4, { kind: "decide", candidate: mk(), run: null }, mkCtx({ settings: { autonomy: "me", workDirs: { "o/r": "/gone" } } }));
  await settle();
  assert.ok(byClass(d4, "is-warn")[0].textContent.includes("目录找不到了"), "找不到了升级成带底色的块");
  assert.equal(byClass(d4, "nxdir").length, 0);
  click(byClass(d4, "is-warn")[0]);
  await settle();
  assert.equal(dirText(d4), "在你的 picked 里改 ›");
  // 还没选
  const d5 = new FakeElement("div");
  renderDecideDetail(d5, { kind: "decide", candidate: mk(), run: null }, mkCtx({ settings: { autonomy: "me", workDirs: {} } }));
  assert.ok(byClass(d5, "is-warn")[0].textContent.includes("还没选目录"));
  click(byClass(d5, "is-warn")[0]);
  await settle();
  assert.equal(picks.length, 3, "换个目录与两个带底色的块，三次都走了现有的选目录流程");
});


test("workbench 等你定的行走新展开区：行第二行是一句人话；展开后是理由、「开始 │ 它做完问我 ▾」、先放着、不做、目录行、更多；点开始调 run/start；旧 rowActions 不再被调（design-v2 §21 D9、D11、D12、D17，A1 第二批接线）", async () => {
  const { mountWorkbench } = await import("../src/client/components/workbench.mjs");
  const { installActions } = await import("../src/client/components/actions.mjs");
  const calls = [];
  const credential = { configured: true, healthy: true, verifiedAt: null, rateLimitedUntil: null };
  const apiStub = {
    state: async () => ({ auth: { account: "iasiv5", login: "iasiv5", credential }, watch: { repos: ["o/r"] }, snapshots: { lastIngestAt: null, perRepo: {} }, settings: { intervalMinutes: 0, autonomy: "ask", workDirs: {} }, paths: { workspacesDir: "/w" }, candidates: [
      { key: "o/r#issue#1", repo: "o/r", type: "issue", number: 1, title: "t1", url: "https://github.com/o/r/issues/1", stage: "triaged", triage: { validity: "high", urgency: "P1", action: "start", reason: "日志齐全", confidence: 90 }, currentRunId: null, gates: {}, history: [], meta: { comments: 2 } },
    ], runs: [], workflow: { templates: [] }, ingestLog: [] }),
    auth: async () => ({ gates: { ghInstalled: true, ghLogin: true, credentialOk: true }, viewerLogin: "iasiv5", credential }),
    workSessions: async () => ({ items: [] }),
    refresh: async () => ({ authenticated: true }),
    runStart: async (...args) => { calls.push(["runStart", ...args]); return { runId: "run-1" }; },
  };
  const settle = () => new Promise((r) => setTimeout(r, 5));
  const shadow = (() => { const s = new FakeElement("shadow"); s.host = new FakeElement("host"); return s; })();
  mountWorkbench(shadow, { getLang: () => "zh-CN", build: "t", deps: { api: apiStub }, extend: installActions({ getLang: () => "zh-CN", openWorkSession: () => true, pickDirectory: null, sessionsFeed: () => [], deps: { api: apiStub } }) });
  await settle();
  const title = () => find(shadow, (n) => n.dataset.navKey === "row-title:o/r#issue#1")[0];
  assert.ok(title().textContent.includes("它说该做 · 真问题 · 很急"), "行第二行是一句人话：" + title().textContent);
  assert.ok(!title().textContent.includes("90"), "百分比不上行");
  click(title());   // 展开
  const row = find(shadow, (n) => typeof n.className === "string" && n.className.split(/\s+/).includes("row") && n.dataset.key === "o/r#issue#1")[0];
  const detail = row._parent.children[row._parent.children.indexOf(row) + 1];
  assert.equal(detail.className, "detail");
  const buttons = find(detail, (n) => String(n.tagName).toUpperCase() === "BUTTON").map((n) => n.textContent);
  assert.deepEqual(buttons.slice(0, 4), ["开始", "它做完问我 ▾", "先放着", "不做"], "分开的按钮读的是全局档位 settings.autonomy");
  assert.ok(detail.textContent.includes("日志齐全"), "它的理由");
  assert.equal(byClass(detail, "nxorigin")[0].href, "https://github.com/o/r/issues/1", "在 GitHub 上看原帖");
  assert.equal(byClass(detail, "nxdir")[0].textContent, "在一份独立拷贝里改，不动你的目录 ›", "目录行读的是 state.paths");
  assert.equal(byClass(detail, "nxmore")[0].children[0].textContent, "更多");
  click(find(detail, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === "开始")[0]);
  await settle();
  assert.deepEqual(calls, [["runStart", "o/r#issue#1", ""]], "它做完问我：点开始调 run/start");
});

test("自动读（design-v2 §21 补充 A-1/A-2）：刷新成功后读一批 inbox（最多 10 条，语言跟随界面）；读的时候清单顶部「正在读 N 条…」；挂载的 reload 不触发；读不完留「再读 10 条」、点了再读一批", async () => {
  const { mountWorkbench } = await import("../src/client/components/workbench.mjs");
  const calls = [];
  const credential = { configured: true, healthy: true, verifiedAt: null, rateLimitedUntil: null };
  let n = 0;
  const cand = () => ({ key: "o/r#issue#" + (++n), repo: "o/r", type: "issue", number: n, title: "T" + n, stage: "inbox", triage: null, currentRunId: null, gates: {}, history: [] });
  let inbox = Array.from({ length: 12 }, cand);   // 12 条 inbox：一批最多 10，剩 2 条 → 「再读 10 条」
  let release = null;   // 放行 triage 桩：读的途中先断言「正在读」
  const apiStub = {
    state: async () => ({ auth: { account: "iasiv5", login: "iasiv5", credential }, watch: { repos: ["o/r"] }, snapshots: { lastIngestAt: null, perRepo: {} }, settings: { intervalMinutes: 0 }, candidates: [...inbox, { ...cand(), stage: "triaged" }], runs: [], workflow: { templates: [] }, ingestLog: [] }),
    auth: async () => ({ gates: { ghInstalled: true, ghLogin: true, credentialOk: true }, viewerLogin: "iasiv5", credential }),
    workSessions: async () => ({ items: [] }),
    refresh: async () => ({ authenticated: true }),
    triage: async (...args) => {
      calls.push(["triage", ...args]);
      await new Promise((r) => { release = r; });
      const keys = args[0];
      inbox = inbox.filter((c) => !keys.includes(c.key));   // 读过的离开 inbox（服务端把阶段改成已分诊）
      return { updated: keys };
    },
  };
  const settle = () => new Promise((r) => setTimeout(r, 8));
  const shadow = (() => { const s = new FakeElement("shadow"); s.host = new FakeElement("host"); return s; })();
  mountWorkbench(shadow, { getLang: () => "zh-CN", build: "t", deps: { api: apiStub } });
  await settle();
  assert.equal(calls.length, 0, "挂载的 reload 不触发自动读");
  assert.equal(find(shadow, (n) => typeof n.className === "string" && n.className.includes("readline")).length, 0, "没刷新前没有读的提示行、也没有「再读 10 条」");
  const refreshBtn = find(shadow, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("refresh"))[0];
  refreshBtn.onclick();
  await settle();
  assert.equal(calls.length, 1, "刷新成功后自动调分诊");
  assert.equal(calls[0][1].length, 10, "一批最多 10 条");
  assert.equal(calls[0][2], "zh-CN", "语言跟随界面");
  const doing = find(shadow, (n) => typeof n.className === "string" && n.className.split(/\s+/).includes("readline"))[0];
  assert.equal(doing.textContent, t("read.doing").replace("{n}", "10"), "读的时候清单顶部「正在读 10 条…」");
  release();
  await settle();
  assert.equal(find(shadow, (n) => typeof n.className === "string" && n.className.split(/\s+/).includes("readline") && n.textContent.includes(t("read.doing").split("{n}")[0])).length, 0, "读完后「正在读」行消失");
  const moreBtn = find(shadow, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("read.more"))[0];
  assert.ok(moreBtn, "读不完 → 「再读 10 条」按钮在场");
  moreBtn.onclick();
  await settle();
  assert.equal(calls.length, 2, "点了再读 → 第二批");
  assert.equal(calls[1][1].length, 2, "第二批是剩下的 inbox（本例 2 条）");
  release();
  await settle();
  assert.equal(find(shadow, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("read.more")).length, 0, "inbox 读完后不再出「再读 10 条」");
});

test("自动读空响应（P-53）：服务端 200 但 updated 为空当作读完了——不留「再读 10 条」，也不算失败", async () => {
  const { mountWorkbench } = await import("../src/client/components/workbench.mjs");
  const credential = { configured: true, healthy: true, verifiedAt: null, rateLimitedUntil: null };
  const cand = { key: "o/r#issue#1", repo: "o/r", type: "issue", number: 1, title: "t", stage: "inbox", triage: null, currentRunId: null, gates: {}, history: [] };
  const apiStub = {
    state: async () => ({ auth: { account: "iasiv5", login: "iasiv5", credential }, watch: { repos: ["o/r"] }, snapshots: { lastIngestAt: null, perRepo: {} }, settings: { intervalMinutes: 0 }, candidates: [cand], runs: [], workflow: { templates: [] }, ingestLog: [] }),
    auth: async () => ({ gates: { ghInstalled: true, ghLogin: true, credentialOk: true }, viewerLogin: "iasiv5", credential }),
    workSessions: async () => ({ items: [] }),
    refresh: async () => ({ authenticated: true }),
    triage: async () => ({ updated: [] }),
  };
  const settle = () => new Promise((r) => setTimeout(r, 8));
  const shadow = (() => { const s = new FakeElement("shadow"); s.host = new FakeElement("host"); return s; })();
  mountWorkbench(shadow, { getLang: () => "zh-CN", build: "t", deps: { api: apiStub } });
  await settle();
  find(shadow, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("refresh"))[0].onclick();
  await settle();
  assert.equal(find(shadow, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("read.more")).length, 0, "空响应当作读完了：不留「再读 10 条」（inbox 里那条还在也不留）");
  assert.equal(find(shadow, (n) => typeof n.className === "string" && n.className.includes("readline")).length, 0, "空响应不是失败：没有读的提示行");
});

test("自动读失败与 busy 闸（design-v2 §21 补充 A-1；P-53）：读失败就地一行「它没读成，稍后再试」带重试、原因只进 console；点重试再读一批；读的途中再刷（⌘K、仓库选择器保存后同走 view.refresh）与点「分诊待分诊」都不重复分诊", async () => {
  const { mountWorkbench } = await import("../src/client/components/workbench.mjs");
  const { installActions } = await import("../src/client/components/actions.mjs");
  const calls = [];
  const credential = { configured: true, healthy: true, verifiedAt: null, rateLimitedUntil: null };
  const cand = { key: "o/r#issue#1", repo: "o/r", type: "issue", number: 1, title: "t", stage: "inbox", triage: null, currentRunId: null, gates: {}, history: [] };
  let fail = true;
  let release = null;
  const warnings = [];
  const origWarn = console.warn;
  console.warn = (...args) => { warnings.push(args.map(String).join(" ")); };
  const apiStub = {
    state: async () => ({ auth: { account: "iasiv5", login: "iasiv5", credential }, watch: { repos: ["o/r"] }, snapshots: { lastIngestAt: null, perRepo: {} }, settings: { intervalMinutes: 0 }, candidates: [cand], runs: [], workflow: { templates: [] }, ingestLog: [] }),
    auth: async () => ({ gates: { ghInstalled: true, ghLogin: true, credentialOk: true }, viewerLogin: "iasiv5", credential }),
    workSessions: async () => ({ items: [] }),
    refresh: async () => ({ authenticated: true }),
    triage: async (...args) => { calls.push(["triage", ...args]); if (fail) throw new Error("timeout"); await new Promise((r) => { release = r; }); return { updated: args[0] }; },
  };
  try {
    const settle = () => new Promise((r) => setTimeout(r, 8));
    const shadow = (() => { const s = new FakeElement("shadow"); s.host = new FakeElement("host"); return s; })();
    const view = mountWorkbench(shadow, { getLang: () => "zh-CN", build: "t", deps: { api: apiStub }, extend: installActions({ getLang: () => "zh-CN", openWorkSession: () => true, pickDirectory: null, sessionsFeed: () => [], deps: { api: apiStub } }) });
    await settle();
    const barBtn = () => find(shadow, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("actions.triageBatch") + " (1)")[0];
    assert.ok(barBtn(), "筛选条「分诊待分诊 (1)」按钮在场、计数是 inbox 条数（P-16）");
    view.refresh();   // 页头刷新、⌘K 刷新、仓库选择器保存后都走这一个入口
    await settle();
    assert.equal(calls.length, 1, "刷新后读一批（这批失败）");
    const failLine = find(shadow, (n) => typeof n.className === "string" && n.className.split(/\s+/).includes("readline-fail"))[0];
    assert.ok(failLine && failLine.children[0].textContent === t("read.failed"), "读失败就地一行「它没读成，稍后再试」");
    assert.ok(warnings.some((w) => w.includes("auto-triage failed") && w.includes("timeout")), "原因只进 console");
    const retryBtn = find(failLine, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("read.retry"))[0];
    assert.ok(retryBtn, "带重试按钮（界面给下一步）");
    fail = false;
    retryBtn.onclick();
    await settle();
    assert.equal(calls.length, 2, "点重试 → 再读一批");
    assert.equal(find(shadow, (n) => typeof n.className === "string" && n.className.includes("readline-fail")).length, 0, "重试后失败行消失");
    release();
    await settle();
    view.refresh();   // 第三批在读（triage 桩挂在 release 上）
    await settle();
    assert.equal(calls.length, 3, "再刷读一批");
    view.refresh();   // 读的途中再刷
    barBtn().onclick();   // 读的途中点「分诊待分诊」
    await settle();
    assert.equal(calls.length, 3, "busy 闸：同一批 keys 不重复分诊");
    release();
    await settle();
  } finally { console.warn = origWarn; }
});

test("首句说明与空状态（design-v2 §21 补充 A-2/A-3）：从没读过=首句（列表非空也出）；读的时候首句让位给「正在读 N 条…」；读完清空=「都清完了」+刷新；没选仓库=引导+「从我的账号选」；筛选为空=清除筛选", async () => {
  const { mountWorkbench } = await import("../src/client/components/workbench.mjs");
  const credential = { configured: true, healthy: true, verifiedAt: null, rateLimitedUntil: null };
  const cand = (stage, triage = null) => ({ key: "o/r#issue#" + Math.random().toString(36).slice(2, 6), repo: "o/r", type: "issue", number: 1, title: "t", stage, triage, currentRunId: null, gates: {}, history: [] });
  const mkApi = (candidates, watchRepos, triage = async () => ({ updated: [] })) => ({
    state: async () => ({ auth: { account: "iasiv5", login: "iasiv5", credential }, watch: { repos: watchRepos }, snapshots: { lastIngestAt: null, perRepo: {} }, settings: { intervalMinutes: 0 }, candidates, runs: [], workflow: { templates: [] }, ingestLog: [] }),
    auth: async () => ({ gates: { ghInstalled: true, ghLogin: true, credentialOk: true }, viewerLogin: "iasiv5", credential }),
    workSessions: async () => ({ items: [] }),
    refresh: async () => ({ authenticated: true }),
    triage,
  });
  const settle = () => new Promise((r) => setTimeout(r, 8));
  const mount = async (api) => { const s = new FakeElement("shadow"); s.host = new FakeElement("host"); mountWorkbench(s, { getLang: () => "zh-CN", build: "t", deps: { api } }); await settle(); return s; };
  const intro = (s) => find(s, (n) => typeof n.className === "string" && n.className.split(/\s+/).includes("introline"))[0];
  const empties = (s) => find(s, (n) => n.className === "empty");
  const readlines = (s) => find(s, (n) => typeof n.className === "string" && n.className.split(/\s+/).includes("readline"));
  // ① 从没读过：候选有、全部没有 triage → 首句说明（列表非空也出——首句跟「从没读过」走，不跟空列表走）
  const s1 = await mount(mkApi([cand("inbox"), cand("triaged")], ["o/r"]));
  assert.ok(intro(s1) && intro(s1).textContent === t("intro.neverRead"), "从没读过 → 首句说明");
  assert.equal(empties(s1).length, 0, "列表非空：不出空态块");
  // ② 读的时候：首句让位给「正在读 N 条…」（A-2）
  let release = null;
  const s1b = await mount(mkApi([cand("inbox")], ["o/r"], async () => { await new Promise((r) => { release = r; }); return { updated: [] }; }));
  assert.ok(intro(s1b), "读之前首句在场");
  find(s1b, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("refresh"))[0].onclick();
  await settle();
  assert.equal(intro(s1b), undefined, "读的时候首句不在");
  assert.equal(readlines(s1b).length, 1, "读的时候只有一行「正在读」");
  assert.equal(readlines(s1b)[0].textContent, t("read.doing").replace("{n}", "1"), "读的时候是「正在读 1 条…」");
  release();
  await settle();
  assert.ok(intro(s1b), "读完（空响应当作读完）首句回来");
  // ③ 读完清空：候选一个不剩 → 「都清完了」+ 刷新按钮；不出首句
  const s2 = await mount(mkApi([], ["o/r"]));
  assert.equal(intro(s2), undefined, "没有候选：不出首句");
  assert.equal(empties(s2).length, 1, "都清完了：空态块");
  assert.ok(empties(s2)[0].textContent.includes(t("emptyStates.allDone")), "「都清完了」");
  assert.equal(find(empties(s2)[0], (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("refresh")).length, 1, "空态里的刷新按钮");
  // ④ 没选仓库：一个仓库都没监看 → 引导 + 从我的账号选（点了开仓库选择器）
  const s3 = await mount(mkApi([], []));
  assert.equal(empties(s3).length, 1, "没选仓库：空态块");
  assert.ok(empties(s3)[0].textContent.includes(t("emptyStates.noWatch")), "引导句");
  const pick = find(empties(s3)[0], (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("emptyStates.pickRepos"))[0];
  assert.ok(pick, "「从我的账号选」按钮");
  pick.onclick();
  assert.equal(find(s3, (n) => String(n.tagName).toUpperCase() === "DIV" && n.getAttribute("role") === "dialog" && n.getAttribute("aria-label") === t("repoPicker.title")).length, 1, "点了开仓库选择器");
  // ⑤ 筛选为空：有候选但被筛选掉 → 清除筛选
  const s4 = await mount(mkApi([cand("triaged", { validity: "high", urgency: "P1", action: "start", reason: "r" })], ["o/r"]));
  assert.equal(intro(s4), undefined, "读过的候选：不出首句");
  find(s4, (n) => typeof n.className === "string" && n.className.split(/\s+/).includes("typechip") && n.textContent.startsWith(t("filters.pullRequests")))[0].onclick();
  await settle();
  assert.equal(empties(s4).length, 1, "筛选为空：空态块");
  assert.ok(empties(s4)[0].textContent.includes(t("emptyStates.filtered")), "「这个筛选下没有。」");
  find(empties(s4)[0], (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("emptyStates.clearFilters"))[0].onclick();
  await settle();
  assert.equal(empties(s4).length, 0, "清除筛选后空态消失");
});

test("设置面板重做（design-v2 §21 补充 A-5）：首屏「放手到哪一步」三档（读写 autonomy）+「通知」行（测试前先保存）；「高级」折叠含目录表（改/删走 /dsh-l/settings/workdir）、保留天数（1–90 校验）、两枚模型（经 seam 取目录，保存写真实选项）、角色整块挂载；全部在点保存之前断言（保存成功会关面板）", async () => {
  const { openSettings } = await import("../src/client/components/actions.mjs");
  const { renderRolesTab } = await import("../src/client/components/rolesTab.mjs");
  const calls = [];
  const api = {
    models: async () => ({ providers: [{ provider: "prov", name: "P", models: [{ id: "glm-5", name: "GLM 5" }, { id: "glm-4", name: "GLM 4" }] }], hostDefault: { provider: "prov", model: "glm-4" }, presets: ["fast"] }),
    putSettings: async (patch) => { calls.push(["putSettings", patch]); return { ok: true }; },
    postSettingsWorkdir: async (patch) => { calls.push(["workdir", patch]); return { ok: true }; },
    putFeishuWebhook: async (url) => { calls.push(["feishu.put", url]); return { ok: true }; },
    feishuTest: async () => { calls.push(["feishu.test"]); return { sent: true }; },
    rolesList: async () => ({ roles: [] }),
  };
  const t2 = (key) => key.split(".").reduce((o, k) => (o && typeof o === "object" ? o[k] : undefined), zhCN) ?? key;
  const current = { intervalMinutes: 0, autonomy: "ask", engineConcurrency: 2, workspaceRetentionDays: 7, workDirs: { "o/r": "/w/r" }, workSessionModel: null, workSessionPreset: null, workSessionApprovalPolicy: null, triageModel: null };
  const mount = new FakeElement("div");
  let saved = 0;
  const workflow = { templates: [] };
  openSettings(mount, {
    t: t2, current,
    onSaved: () => { saved++; },
    pickDirectory: async () => "/picked",
    workflow,
    view: { reload: async () => {} },
    deps: { api },
    renderRoles: (box) => renderRolesTab(box, { t: t2, workflow, view: { reload: async () => {} }, deps: { api } }),
  });
  await new Promise((r) => setTimeout(r, 5));   // 等 models 桩落进下拉
  const wait = () => new Promise((r) => setTimeout(r, 5));
  const byCls = (c) => find(mount, (n) => typeof n.className === "string" && n.className.split(/\s+/).includes(c));
  const btnByText = (root, text) => find(root, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === text)[0];
  // 首屏一：放手到哪一步 segmented（三档；当前值回显 settings.autonomy）
  const dial = byCls("dialseg")[0];
  assert.ok(dial, "放手到哪一步 segmented 在场");
  const dialRadios = find(dial, (n) => n.type === "radio");
  assert.deepEqual(dialRadios.map((r) => r.value), ["me", "ask", "none"], "三档：我来做 / 做完问我 / 还没选");
  assert.equal(dialRadios.find((r) => r.value === "ask").checked, true, "当前档位回显");
  assert.equal(byCls("dialnote")[0].textContent, t2("settings2.dialAsk"), "档位说明跟当前值");
  dialRadios.find((r) => r.value === "me").onchange();
  assert.equal(byCls("dialnote")[0].textContent, t2("settings2.dialMe"), "换档后说明跟着换");
  // 首屏二：通知行（飞书 webhook：测试前先保存，再发测试）
  const feishuInput = byCls("feishuinput")[0];
  assert.ok(feishuInput, "通知行：webhook 输入在场");
  feishuInput.value = " https://hook.example/x ";
  btnByText(mount, t2("feishu.test")).onclick();
  await wait();
  assert.deepEqual(calls.find((x) => x[0] === "feishu.put"), ["feishu.put", "https://hook.example/x"], "测试前先保存（去首尾空白）");
  assert.ok(calls.some((x) => x[0] === "feishu.test"), "再发测试消息");
  // 高级折叠：目录表（改 → 选目录；删 → cwd:null）、保留天数、模型、角色——都在点保存之前
  const adv = find(mount, (n) => String(n.tagName).toUpperCase() === "DETAILS" && typeof n.className === "string" && n.className.split(/\s+/).includes("advanced"))[0];
  assert.ok(adv, "高级折叠 details 在场");
  const dirRow = () => byCls("dirrow").find((n) => n.textContent.includes("o/r"));
  assert.ok(dirRow() && dirRow().textContent.includes("/w/r"), "目录表行在场（仓名 + 目录）");
  btnByText(dirRow(), t2("settings2.dirChange")).onclick();
  await wait();
  assert.deepEqual(calls.find((x) => x[0] === "workdir"), ["workdir", { repo: "o/r", cwd: "/picked" }], "换目录走新路由");
  assert.ok(dirRow().textContent.includes("/picked"), "换后表里是新目录");
  btnByText(dirRow(), t2("settings2.dirDelete")).onclick();
  await wait();
  assert.deepEqual(calls.filter((x) => x[0] === "workdir").at(-1), ["workdir", { repo: "o/r", cwd: null }], "删目录走新路由（显式 null）");
  assert.equal(byCls("dirrow").length, 0, "删后表里没有这一行");
  const retention = byCls("retention")[0];
  assert.ok(retention && String(retention.value) === "7", "保留天数输入在场、回显当前值");
  const triageSel = find(adv, (n) => String(n.tagName).toUpperCase() === "SELECT" && n.getAttribute("aria-label") === t2("settings.triageModel"))[0];
  assert.ok(triageSel && triageSel.value === "", "分诊模型下拉在场：没选过 → 跟随宿主默认");
  assert.equal(find(triageSel, (n) => String(n.tagName).toUpperCase() === "OPTION").length, 3, "下拉装进了 seam 给的目录（跟随默认 + 两个模型）");
  triageSel.value = "prov\nglm-5";
  assert.ok(byCls("rolestab")[0], "角色整块挂载在场");
  // 保留天数越界：就地报错、不保存
  retention.value = "0";
  btnByText(mount, t2("settings.save")).onclick();
  await wait();
  assert.equal(calls.filter((x) => x[0] === "putSettings").length, 0, "越界不提交");
  assert.equal(byCls("settingserr")[0].textContent, t2("settings2.retentionRange"), "越界就地一句");
  assert.equal(mount.children.length, 1, "面板没关");
  // 保存：autonomy / 保留天数 / 所选模型写进同一份 putSettings；成功关面板并 onSaved
  retention.value = "30";
  btnByText(mount, t2("settings.save")).onclick();
  await wait();
  const patch = calls.find((x) => x[0] === "putSettings")[1];
  assert.equal(patch.autonomy, "me", "保存写 autonomy");
  assert.equal(patch.workspaceRetentionDays, 30, "保存写保留天数");
  assert.deepEqual(patch.triageModel, { provider: "prov", model: "glm-5" }, "保存写所选模型（旧实现永远置空，现在是真实选项——缺陷修复）");
  assert.equal(saved, 1, "保存成功 onSaved");
  assert.equal(mount.children.length, 0, "保存成功关面板");
});

test("批量处理（design-v2 §21 补充 A-4）：默认关；开了只有等你定的行出勾选框；x 键只在批量模式生效、只勾有勾选框的行；勾了才出批量条（先放着所选带 watch 备注 / 不做所选 / 批量改它的判断；「移到 待拍板」已删）与「退出批量」", async () => {
  const { mountWorkbench } = await import("../src/client/components/workbench.mjs");
  const calls = [];
  const credential = { configured: true, healthy: true, verifiedAt: null, rateLimitedUntil: null };
  const cand = (n, stage, over = {}) => ({ key: `o/r#issue#${n}`, repo: "o/r", type: "issue", number: n, title: "T" + n, stage, triage: null, currentRunId: null, gates: {}, history: [], meta: { comments: 4 }, ...over });
  const candidates = [cand(1, "triaged"), cand(2, "triaged"), cand(3, "building", { currentRunId: "run-r" }), cand(4, "held", { currentRunId: "run-f" })];
  const runs = [
    { id: "run-r", candidateKey: "o/r#issue#3", status: "running", currentNodeIds: [], failedNodeIds: [], cancelledNodeIds: [], models: {}, templateId: "loop-v1", error: null, waitingSince: null, history: [], nodeStatuses: [], sessions: [] },
    { id: "run-f", candidateKey: "o/r#issue#4", status: "failed", currentNodeIds: [], failedNodeIds: ["verify"], cancelledNodeIds: [], models: {}, templateId: "loop-v1", error: "boom", waitingSince: null, history: [], nodeStatuses: [], sessions: [] },
  ];
  const apiStub = {
    state: async () => ({ auth: { account: "iasiv5", login: "iasiv5", credential }, watch: { repos: ["o/r"] }, snapshots: { lastIngestAt: null, perRepo: {} }, settings: { intervalMinutes: 0 }, candidates, runs, workflow: { templates: [] }, ingestLog: [] }),
    auth: async () => ({ gates: { ghInstalled: true, ghLogin: true, credentialOk: true }, viewerLogin: "iasiv5", credential }),
    workSessions: async () => ({ items: [] }),
    refresh: async () => ({ authenticated: true }),
    stage: async (...args) => { calls.push(["stage", ...args]); return { ok: true }; },
    override: async (...args) => { calls.push(["override", ...args]); return { ok: true }; },
  };
  const settle = () => new Promise((r) => setTimeout(r, 8));
  const shadow = (() => { const s = new FakeElement("shadow"); s.host = new FakeElement("host"); return s; })();
  mountWorkbench(shadow, { getLang: () => "zh-CN", build: "t", deps: { api: apiStub } });
  await settle();
  const checkboxes = () => find(shadow, (n) => n.getAttribute?.("role") === "checkbox");
  const checked = () => checkboxes().filter((n) => n.getAttribute("aria-checked") === "true").map((n) => n.dataset.key);
  const batchBar = () => find(shadow, (n) => n.className === "batchbar")[0];
  const toggle = () => find(shadow, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("batch2.more"))[0];
  const dispatch = (key) => { for (const fn of (shadow._listeners ?? []).filter(([k]) => k === "keydown").map(([, fn]) => fn)) fn({ key, target: { tagName: "DIV" } }); };
  // 默认关：没有勾选框；此时按 x 什么都不发生
  assert.equal(checkboxes().length, 0, "默认关：没有勾选框");
  dispatch("x");
  await settle();
  assert.equal(checkboxes().length, 0, "非批量模式按 x：没有勾选框");
  assert.equal(batchBar(), undefined, "非批量模式按 x：不出批量条");
  // 开批量：开关在场、aria-pressed 跟状态；只有等你定的两行出勾选框（等你看 / 在做的没有）
  assert.ok(toggle(), "批量开关在场");
  assert.equal(toggle().getAttribute("aria-pressed"), "false", "关着：aria-pressed=false");
  toggle().onclick();
  await settle();
  assert.equal(toggle().getAttribute("aria-pressed"), "true", "开了：aria-pressed=true");
  assert.deepEqual(checkboxes().map((n) => n.dataset.key), ["o/r#issue#1", "o/r#issue#2"], "只有等你定的两行出勾选框（在做 / 等你看不出）");
  // x 键只在批量模式生效，且只勾有勾选框的行：游标 0 = 等你看那行（没勾选框）→ 无事；游标 1、2 = 等你定 → 勾上
  dispatch("j");   // 游标 → 第 0 行（等你看）
  dispatch("x");
  await settle();
  assert.deepEqual(checked(), [], "x 在没勾选框的行上无效");
  assert.equal(batchBar(), undefined, "没勾选不出批量条");
  dispatch("j");   // 游标 → 第 1 行（等你定 #1）
  dispatch("x");
  await settle();
  assert.deepEqual(checked(), ["o/r#issue#1"], "x 勾上等你定的行");
  assert.ok(batchBar(), "勾了才出批量条");
  assert.equal(find(batchBar(), (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("batch2.exit")).length, 1, "有勾选才有「退出批量」");
  dispatch("j");   // 游标 → 第 2 行（等你定 #2）
  dispatch("x");
  await settle();
  assert.deepEqual(checked(), ["o/r#issue#1", "o/r#issue#2"], "x 勾上第二行");
  assert.ok(batchBar().textContent.includes(t("batch.selected").replace("{n}", "2")), "批量条计数");
  // 三动作在场、「移到 待拍板」已删
  const barBtn = (text) => find(batchBar(), (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === text)[0];
  assert.ok(barBtn(t("batch2.hold")) && barBtn(t("batch2.drop")) && barBtn(t("batch.override")), "先放着所选 / 不做所选 / 批量改它的判断");
  assert.equal(find(batchBar(), (n) => typeof n.textContent === "string" && n.textContent.includes(t("actions.moveTo") + " " + t("groups.gating"))).length, 0, "「移到 待拍板」已删");
  assert.equal(find(batchBar(), (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("batch.close")).length, 0, "「关闭所选」不再（并入「不做所选」）");
  // 先放着所选：阶段备注带评论数（与单行先放着同一写法）；全成 → 清勾选 + reload，批量模式仍开着
  barBtn(t("batch2.hold")).onclick();
  await settle();
  assert.deepEqual(calls, [["stage", "o/r#issue#1", "held", "watch:4"], ["stage", "o/r#issue#2", "held", "watch:4"]], "先放着所选：held + watch:<评论数>");
  assert.equal(batchBar(), undefined, "全成后批量条消失（清勾选）");
  assert.deepEqual(checked(), [], "勾选清空");
  assert.equal(checkboxes().length, 2, "批量模式仍开着：勾选框保留");
  // 不做所选：stage closed
  checkboxes()[0].onclick();
  await settle();
  find(batchBar(), (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("batch2.drop"))[0].onclick();
  await settle();
  assert.deepEqual(calls.at(-1), ["stage", "o/r#issue#1", "closed", ""], "不做所选：closed");
  // 退出批量：关开关、清勾选；之后 x 又无效
  checkboxes()[1].onclick();
  await settle();
  find(batchBar(), (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("batch2.exit"))[0].onclick();
  await settle();
  assert.equal(checkboxes().length, 0, "退出批量：勾选框没了");
  dispatch("x");
  await settle();
  assert.equal(checkboxes().length, 0, "退出后按 x 无效");
});

test("首屏筛选收敛（design-v2 §21 D7）：筛选条直接子级只有 type chips + 仓库下拉 + 「更多筛选」折叠；阶段、紧急度两个下拉与批量开关都在折叠里（全页恰一个「更多筛选」，页头无独立批量 chip）；两个下拉仍生效；折叠开合跨重绘保留", async () => {
  const { mountWorkbench } = await import("../src/client/components/workbench.mjs");
  const credential = { configured: true, healthy: true, verifiedAt: null, rateLimitedUntil: null };
  const cand = (n, stage) => ({ key: `o/r#issue#${n}`, repo: "o/r", type: "issue", number: n, title: "t" + n, stage, triage: null, currentRunId: null, gates: {}, history: [] });
  const apiStub = {
    state: async () => ({ auth: { account: "iasiv5", login: "iasiv5", credential }, watch: { repos: ["o/r"] }, snapshots: { lastIngestAt: null, perRepo: {} }, settings: { intervalMinutes: 0 }, candidates: [cand(1, "triaged"), cand(2, "inbox")], runs: [], workflow: { templates: [] }, ingestLog: [] }),
    auth: async () => ({ gates: { ghInstalled: true, ghLogin: true, credentialOk: true }, viewerLogin: "iasiv5", credential }),
    workSessions: async () => ({ items: [] }),
    refresh: async () => ({ authenticated: true }),
  };
  const settle = () => new Promise((r) => setTimeout(r, 8));
  const shadow = (() => { const s = new FakeElement("shadow"); s.host = new FakeElement("host"); return s; })();
  mountWorkbench(shadow, { getLang: () => "zh-CN", build: "t", deps: { api: apiStub } });
  await settle();
  const bar = () => find(shadow, (n) => n.className === "bar")[0];
  const mf = () => find(shadow, (n) => String(n.tagName).toUpperCase() === "DETAILS" && typeof n.className === "string" && n.className.split(/\s+/).includes("morefilter"));
  const rows = () => find(shadow, (n) => n.className === "row");
  // 首屏直接子级：type chips + 仓库下拉 + 更多筛选；没有阶段/紧急度下拉
  const directSelects = bar().children.filter((n) => String(n.tagName).toUpperCase() === "SELECT");
  assert.equal(directSelects.length, 1, "首屏直接子级只有仓库下拉（现状 3 个 select 直接在 bar 里）");
  assert.equal(directSelects[0].getAttribute("aria-label"), t("filters.repo"), "且是仓库下拉");
  assert.equal(mf().length, 1, "全页恰一个「更多筛选」折叠");
  assert.equal(mf()[0].children[0].textContent, t("filters.more"), "折叠标题「更多筛选」");
  // 折叠里：阶段、紧急度两个下拉 + 批量开关
  const hiddenSelects = find(mf()[0], (n) => String(n.tagName).toUpperCase() === "SELECT");
  assert.deepEqual(hiddenSelects.map((n) => n.getAttribute("aria-label")), [t("filters.stage"), t("filters.urgency")], "折叠里两个下拉（阶段 + 紧急度）");
  assert.ok(find(mf()[0], (n) => typeof n.className === "string" && n.className.split(/\s+/).includes("batchtoggle"))[0], "批量开关也在折叠里");
  assert.equal(find(shadow, (n) => String(n.tagName).toUpperCase() === "HEADER")[0].children.filter((n) => typeof n.className === "string" && n.className.includes("batchtoggle")).length, 0, "页头无独立批量 chip");
  // 两个下拉仍生效
  hiddenSelects[0].value = "inbox";
  hiddenSelects[0].onchange();
  await settle();
  assert.equal(rows().length, 1, "阶段下拉仍生效（只剩 inbox 那行）");
  // 折叠开合跨重绘保留（与做完了/先不做的折叠同一做法）
  assert.equal(mf()[0].open, false, "默认合着");
  mf()[0].open = true;
  mf()[0].ontoggle();
  find(shadow, (n) => typeof n.className === "string" && n.className.split(/\s+/).includes("typechip"))[0].onclick();   // 任意一次重绘
  await settle();
  assert.equal(mf()[0].open, true, "重绘后仍开着");
});

test("单视图（design-v2 §21 补充 A-6）：只有清单——标签条、顶部管线、看板列、页头「待确认」跳转 chip 都不在；⌘K 面板只剩刷新与帮助（切页项已删）；数字键无动作；Peek 保留", async () => {
  const { mountWorkbench } = await import("../src/client/components/workbench.mjs");
  const credential = { configured: true, healthy: true, verifiedAt: null, rateLimitedUntil: null };
  const cand = { key: "o/r#issue#1", repo: "o/r", type: "issue", number: 1, title: "t", stage: "triaged", triage: { validity: "high", urgency: "P1", action: "start", reason: "r" }, currentRunId: null, gates: {}, history: [] };
  const apiStub = {
    state: async () => ({ auth: { account: "iasiv5", login: "iasiv5", credential }, watch: { repos: ["o/r"] }, snapshots: { lastIngestAt: null, perRepo: {} }, settings: { intervalMinutes: 0 }, candidates: [cand], runs: [], workflow: { templates: [] }, ingestLog: [] }),
    auth: async () => ({ gates: { ghInstalled: true, ghLogin: true, credentialOk: true }, viewerLogin: "iasiv5", credential }),
    workSessions: async () => ({ items: [] }),
    refresh: async () => ({ authenticated: true }),
  };
  const settle = () => new Promise((r) => setTimeout(r, 8));
  const shadow = (() => { const s = new FakeElement("shadow"); s.host = new FakeElement("host"); return s; })();
  mountWorkbench(shadow, { getLang: () => "zh-CN", build: "t", deps: { api: apiStub } });
  await settle();
  const dispatch = (e) => { for (const fn of (shadow._listeners ?? []).filter(([k]) => k === "keydown").map(([, fn]) => fn)) fn({ target: { tagName: "DIV" }, preventDefault() {}, ...e }); };
  assert.equal(find(shadow, (n) => typeof n.className === "string" && n.className.split(/\s+/).includes("tabsbar")).length, 0, "标签条不在");
  assert.equal(find(shadow, (n) => n.className === "strip").length, 0, "顶部管线不在");
  assert.equal(find(shadow, (n) => typeof n.className === "string" && n.className.split(/\s+/).includes("kbcol")).length, 0, "看板列不在");
  assert.equal(find(shadow, (n) => String(n.tagName).toUpperCase() === "BUTTON" && typeof n.textContent === "string" && n.textContent.startsWith(t("badge.pending").split(" ")[0])).length, 0, "页头「待确认」跳转 chip 不在");
  assert.equal(find(shadow, (n) => n.className === "row").length, 1, "清单行在场");
  // ⌘K：面板只剩 刷新 与 帮助（切页项已删）
  dispatch({ key: "k", ctrlKey: true });
  const items = () => find(shadow, (n) => typeof n.className === "string" && n.className.split(/\s+/).includes("paletteitem"));
  assert.deepEqual(items().map((n) => n.textContent), [t("refresh"), t("kbd.title")], "⌘K 面板里没有切页项");
  dispatch({ key: "Escape" });
  assert.equal(items().length, 0, "Esc 关面板");
  // 数字键：无动作（清单原样、不抛）
  dispatch({ key: "1" });
  dispatch({ key: "5" });
  assert.equal(find(shadow, (n) => n.className === "row").length, 1, "数字键后清单原样");
  // Peek 保留：p 键出预览浮层
  dispatch({ key: "j" });
  dispatch({ key: "p" });
  assert.ok(find(shadow, (n) => String(n.className).includes("peekoverlay"))[0], "Peek 保留");
});

test("焦点与朗读区（design-v2 §21 补充 A-7）：朗读区常驻（aria-live=polite，整页恰一个）；焦点在行标题上重绘 → 新树的同键标题被 focus；展开区动作按钮带稳定导航键 row-action:<key>:<i>、重绘后不变；点「开始」后重绘完成、朗读区才写结果", async () => {
  const { mountWorkbench } = await import("../src/client/components/workbench.mjs");
  const calls = [];
  const credential = { configured: true, healthy: true, verifiedAt: null, rateLimitedUntil: null };
  const cand = (n, stage) => ({ key: `o/r#issue#${n}`, repo: "o/r", type: "issue", number: n, title: "T" + n, stage, triage: { validity: "high", urgency: "P1", action: "start", reason: "r" }, currentRunId: null, gates: {}, history: [], url: "https://github.com/o/r/issues/" + n });
  const apiStub = {
    state: async () => ({ auth: { account: "iasiv5", login: "iasiv5", credential }, watch: { repos: ["o/r"] }, snapshots: { lastIngestAt: null, perRepo: {} }, settings: { intervalMinutes: 0, autonomy: "ask" }, paths: { workspacesDir: "/w" }, candidates: [cand(1, "triaged")], runs: [], workflow: { templates: [] }, ingestLog: [] }),
    auth: async () => ({ gates: { ghInstalled: true, ghLogin: true, credentialOk: true }, viewerLogin: "iasiv5", credential }),
    workSessions: async () => ({ items: [] }),
    refresh: async () => ({ authenticated: true }),
    runStart: async (...args) => { calls.push(["runStart", ...args]); return { runId: "run-1" }; },
  };
  const settle = () => new Promise((r) => setTimeout(r, 8));
  const shadow = (() => { const s = new FakeElement("shadow"); s.host = new FakeElement("host"); return s; })();
  mountWorkbench(shadow, { getLang: () => "zh-CN", build: "t", deps: { api: apiStub } });
  await settle();
  // 朗读区常驻：role=status、aria-live=polite，整页恰一个
  const live = () => find(shadow, (n) => n.getAttribute?.("aria-live") === "polite");
  assert.equal(live().length, 1, "朗读区在场（aria-live=polite）");
  assert.equal(live()[0].getAttribute("role"), "status", "role=status");
  // 焦点在行标题上重绘 → 新树的同键标题被 focus（P1-2 恢复块 + 稳定键）
  const title = () => find(shadow, (n) => n.dataset.navKey === "row-title:o/r#issue#1")[0];
  const first = title();
  shadow.activeElement = first;   // 模拟焦点在行标题（真实 DOM 由 shadow.activeElement 提供）
  find(shadow, (n) => typeof n.className === "string" && n.className.split(/\s+/).includes("typechip"))[0].onclick();   // 任意一次重绘
  await settle();
  const second = title();
  assert.ok(second !== first && (second.focusCalls ?? 0) >= 1, "重绘后焦点回同一行标题（新树的同键元素被 focus）");
  // 展开：动作按钮带稳定导航键，序号从 0 起连续
  second.onclick();
  await settle();
  const detail = () => find(shadow, (n) => n.className === "detail")[0];
  const actionKeys = () => { const out = []; const walk = (n) => { for (const c of n.children ?? []) { if (typeof c.dataset?.navKey === "string" && c.dataset.navKey.startsWith("row-action:o/r#issue#1:")) out.push(c.dataset.navKey); walk(c); } }; walk(detail()); return out; };
  assert.ok(actionKeys().length >= 3, "动作按钮稳定导航键（row-action:<key>:<i>）：" + actionKeys().join(","));
  assert.deepEqual(actionKeys(), actionKeys().map((k, i) => "row-action:o/r#issue#1:" + i), "序号从 0 起连续");
  const before = actionKeys();
  find(shadow, (n) => typeof n.className === "string" && n.className.split(/\s+/).includes("typechip"))[0].onclick();   // 再重绘一次
  await settle();
  assert.deepEqual(actionKeys(), before, "重绘后导航键不变");
  // 点开始（它做完问我）→ run/start → 重绘之后朗读区才写结果
  assert.equal(live()[0].textContent, "", "动作前朗读区为空");
  find(detail(), (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("next.start.go"))[0].onclick();
  await settle();
  assert.deepEqual(calls, [["runStart", "o/r#issue#1", ""]], "它做完问我：点开始调 run/start");
  assert.equal(live()[0].textContent, t("announce.done"), "动作结果写入朗读区（重绘之后写，没被重绘抹掉）：" + live()[0].textContent);
});

test("朗读区逐动作（design-v2 §21 补充 A-7；D44）：每个动作读出各自的句子，播报在重绘之后；reload:false 的先放着 / 不做 / 记下也播报；三处「取消执行」都读同一句；发版标记自己也播报", async () => {
  const { nextDetail, decorateNextRow } = await import("../src/client/components/nextRows.mjs");
  const said = []; const order = [];
  const mkApi = (over = {}) => ({ runGate: async () => {}, runCancel: async () => {}, runRetry: async () => {}, workDeliver: async () => {}, workEnd: async () => {}, stage: async () => {}, override: async () => {}, runStart: async () => ({ runId: "r" }), putSettings: async () => {}, releaseConfirm: async () => {}, ...over });
  const mkView = () => ({ reload: async () => { order.push("reload"); } });
  const mkAnnounce = () => (m) => { order.push("announce:" + m); said.push(m); };
  const ctx = (api, extra = {}) => ({ t, lang: "zh-CN", api, runs: [], templates: [], nowMs: Date.now(), view: mkView(), announce: mkAnnounce(), settings: { autonomy: "ask" }, paths: {}, repos: [], startWork: async () => undefined, ...extra });
  const cand = (over = {}) => ({ key: "o/r#issue#1", repo: "o/r", type: "issue", number: 1, title: "T", stage: "building", triage: { validity: "high", urgency: "P1", action: "start", reason: "r" }, meta: { comments: 2 }, history: [], gates: {}, currentRunId: "run-1", url: "https://github.com/o/r/issues/1", ...over });
  const run = { id: "run-1", candidateKey: "o/r#issue#1", status: "waiting", waitingGate: "g2", waitingGateId: "G2", currentNodeIds: ["g2"], failedNodeIds: [], cancelledNodeIds: [], models: {}, templateId: "loop-v1", error: null, waitingSince: null, history: [], nodeStatuses: [], sessions: [] };
  const btn = (root, text) => find(root, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === text)[0];
  const render = (item, api = mkApi()) => { const d = new FakeElement("div"); nextDetail(d, item, ctx(api)); return d; };
  const wait = () => new Promise((r) => setTimeout(r, 8));
  const gate = { kind: "gate", candidate: cand(), run };
  // 放行卡：放行 / 驳回 / 取消执行 → 先 reload 再播报各自的句子
  btn(render(gate), t("review.passBtn")).onclick(); await wait();
  assert.deepEqual(order.splice(0), ["reload", "announce:" + t("announce.pass")], "放行：先重绘再播报");
  // C Task 7（P-28）：要改必须写一句——备注为空时按钮禁点；先填备注并触发 oninput 再点
  { const d = render(gate); const note = byClass(d, "nxnote")[0]; note.value = "把日志打全"; note.oninput(); btn(d, t("review.rejectBtn")).onclick(); }
  await wait();
  assert.deepEqual(order.splice(0), ["reload", "announce:" + t("announce.reject")], "驳回");
  btn(render(gate), t("actions.cancelRun")).onclick(); await wait();
  assert.deepEqual(order.splice(0), ["reload", "announce:" + t("announce.cancel")], "放行卡的取消执行");
  // 上游已关闭的卡：只有取消执行，也读同一句
  btn(render({ kind: "gate", candidate: cand({ history: [{ at: "h1", event: "upstream-gone", detail: "" }] }), run }), t("actions.cancelRun")).onclick(); await wait();
  assert.deepEqual(order.splice(0), ["reload", "announce:" + t("announce.cancel")], "上游已关闭卡的取消执行");
  // 失败区：再试一次（C Task 6：失败卡三按钮取代「重试该节点」+「取消执行」；播报仍读「已重试」）
  btn(render({ kind: "failed", candidate: cand({ stage: "held" }), run: { ...run, status: "failed", failedNodeIds: ["verify"], error: "boom" } }), t("next.fail.retry")).onclick(); await wait();
  assert.deepEqual(order.splice(0), ["reload", "announce:" + t("announce.retry")], "再试一次");
  // 在做：让它停下
  btn(render({ kind: "run", candidate: cand(), run: { ...run, status: "running", waitingGate: null, waitingGateId: null, currentNodeIds: [] } }), t("next.stop")).onclick(); await wait();
  assert.deepEqual(order.splice(0), ["reload", "announce:" + t("announce.cancel")], "让它停下");
  // 你在做：交付了 / 不做了
  const session = { kind: "session", candidate: cand({ work: { sessionId: "s1", cwd: "/w", createdAt: new Date().toISOString() } }), run: null };
  btn(render(session), t("next.deliver")).onclick(); await wait();
  assert.deepEqual(order.splice(0), ["reload", "announce:" + t("announce.deliver")], "交付了");
  btn(render(session), t("next.wontDo")).onclick(); await wait();
  assert.deepEqual(order.splice(0), ["reload", "announce:" + t("announce.drop")], "不做了");
  // 等你定：先放着 / 撤销 / 记下 / 不做 / 保存人工判断 / 开始
  const decide = { kind: "decide", candidate: cand({ stage: "triaged" }), run: null };
  let d = render(decide);
  btn(d, t("next.card.holdBtn")).onclick(); await wait();
  assert.deepEqual(order.splice(0), ["announce:" + t("announce.hold")], "先放着：reload:false 也播报");
  btn(d, t("next.card.noteWhy")).onclick(); await wait();
  assert.deepEqual(order.splice(0), ["announce:" + t("announce.noted")], "记下：reload:false 也播报");
  btn(d, t("next.card.undo")).onclick(); await wait();
  assert.deepEqual(order.splice(0), ["reload", "announce:" + t("announce.undo")], "撤销");
  btn(render(decide), t("next.card.dropBtn")).onclick(); await wait();
  assert.deepEqual(order.splice(0), ["announce:" + t("announce.drop")], "不做：reload:false 也播报");
  btn(render(decide), t("actions.override")).onclick(); await wait();
  assert.deepEqual(order.splice(0), ["reload", "announce:" + t("announce.override")], "保存人工判断");
  btn(render(decide), t("next.start.go")).onclick(); await wait();
  assert.deepEqual(order.splice(0), ["reload", "announce:" + t("announce.done")], "开始（它做完问我）");
  // 做完了行上的发版标记不走 go，自己也播报
  const row = new FakeElement("div");
  decorateNextRow(row, { kind: "done", candidate: cand({ stage: "shipped", currentRunId: null }), run: null }, { t, api: mkApi(), view: mkView(), announce: mkAnnounce(), nowMs: Date.now() });
  find(row, (n) => n.className === "nxrelease")[0].onclick(); await wait();
  assert.deepEqual(order.splice(0), ["reload", "announce:" + t("announce.release")], "确认已发版");
  assert.deepEqual([...new Set(said)].sort(), ["announce.pass", "announce.reject", "announce.cancel", "announce.retry", "announce.deliver", "announce.drop", "announce.hold", "announce.undo", "announce.noted", "announce.override", "announce.done", "announce.release"].map(t).sort(), "十二个句子都读到过");
});

test("rowActions 执行错误 chip 接人话（K0 留给界面的顺手件）：收录的码显示人话，未收录的保持原串", async () => {
  const { installActions } = await import("../src/client/components/actions.mjs");
  const hooks = installActions({ getLang: () => "zh-CN", openWorkSession: () => true, pickDirectory: null, sessionsFeed: () => [], deps: { api: {} } });
  const view = { reload: async () => {}, shadow: new FakeElement("shadow") };
  const mk = (error) => {
    hooks.strip(new FakeElement("div"), { t, state: { candidates: [], runs: [{ id: "run-1", candidateKey: "o/r#issue#1", status: "failed", waitingGate: null, waitingGateId: null, currentNodeIds: [], failedNodeIds: ["build"], cancelledNodeIds: [], models: {}, templateId: "loop-v1", error, waitingSince: null, history: [], nodeStatuses: [], sessions: [] }], workflow: { templates: [] }, settings: { workDirs: {} } } });
    const d = new FakeElement("div");
    hooks.rowActions(d, { ...mkCandidate("building"), currentRunId: "run-1" }, { t, view, lang: "zh-CN" });
    return find(d, (n) => n.className === "chip" && String(n.style.color).includes("color-mix"))[0];
  };
  assert.equal(mk("blocked-by-gate").textContent, t("errors.codes.blocked-by-gate"), "收录的码 → 人话");
  assert.equal(mk("weird-code").textContent, "weird-code", "未收录的码保持原串");
});
// ---- C 计划 Task 6：失败卡三按钮与被全停行（design-v2 §21 C-1/C-2；P-22/P-23/P-24/P-26）----
test("nextRows 失败卡：普通码→再试一次（次数用完自动从头新开）；额度/限流码→晚点再试；登录码→再试一次 + 去哪登录的句子；上下文超长→我来做；我来做=dismiss 再开工会话；不要了=dismiss+closed 可撤销", async () => {
  const { nextDetail } = await import("../src/client/components/nextRows.mjs");
  const calls = []; const started = []; const said = [];
  const api = {
    runRetry: async (...a) => { calls.push(["runRetry", ...a]); return { ok: true }; },
    runDismiss: async (...a) => { calls.push(["runDismiss", ...a]); return { ok: true }; },
    runStart: async (...a) => { calls.push(["runStart", ...a]); return { runId: "r2" }; },
    stage: async (...a) => { calls.push(["stage", ...a]); return { ok: true }; },
    verifyCredential: async () => { calls.push(["verifyCredential"]); return { ok: true }; },
  };
  const ctx = { t, api, lang: "zh-CN", runs: [], nowMs: 0, view: { reload: async () => {} }, announce: (m) => said.push(m), startWork: async (c) => { started.push(c.key); return { ok: true, sessionId: "s", reused: false }; } };   // announce：A2 朗读区（D44）
  const button = (root, label) => find(root, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === label)[0];
  const settle = () => new Promise((r) => setTimeout(r, 5));
  const mk = (error) => ({ id: "run-f", candidateKey: "o/r#issue#20", status: "failed", error, errorDetail: "exit 1: x", failedNodeIds: ["verify"], cancelledNodeIds: [], nodeStatuses: [{ id: "verify", name: "verify", type: "script", status: "failed", error, errorDetail: "exit 1: x", lastText: "", artifacts: [] }] });
  const cand = { key: "o/r#issue#20", repo: "o/r", stage: "held" };
  const d1 = new FakeElement("div");
  nextDetail(d1, { kind: "failed", candidate: cand, run: mk("script-failed") }, ctx);
  assert.ok(button(d1, "再试一次") && button(d1, "我来做") && button(d1, "不要了"), "三按钮");
  click(button(d1, "再试一次")); await settle();
  assert.deepEqual(calls[0], ["runRetry", "run-f", "verify"], "再试一次 = 重试首个失败节点");
  assert.equal(said.at(-1), t("announce.retry"), "再试一次播报「已重试」（A2 D44）");
  const exhausted = { runRetry: async () => { throw new Error("attempt-exhausted"); }, stage: async (...a) => { calls.push(["stage", ...a]); return { ok: true }; }, runStart: async (...a) => { calls.push(["runStart", ...a]); return { runId: "r2" }; } };
  const d2 = new FakeElement("div");
  nextDetail(d2, { kind: "failed", candidate: cand, run: mk("script-failed") }, { ...ctx, api: exhausted });
  click(button(d2, "再试一次")); await settle();
  assert.deepEqual(calls.slice(1), [["stage", "o/r#issue#20", "triaged", ""], ["runStart", "o/r#issue#20", ""]], "次数用完：归已分诊再从头新开");
  assert.equal(d2.children[0].style.display, "none", "不露出「次数已用完」");
  for (const code of ["model-quota", "model-rate-limited"]) {
    const d3 = new FakeElement("div");
    nextDetail(d3, { kind: "failed", candidate: cand, run: mk(code) }, ctx);
    assert.ok(button(d3, "晚点再试"), code + " 的按钮文案");
    assert.equal(button(d3, "再试一次"), undefined);
  }
  // 登录码（P-26）：卡上一句告诉人去 DSH 模型设置里重新登录；不出「重新校验」（那把钥匙校验的是 GitHub 令牌），主按钮仍是再试一次
  const d4 = new FakeElement("div");
  nextDetail(d4, { kind: "failed", candidate: cand, run: mk("model-login-required") }, ctx);
  assert.ok(d4.textContent.includes("模型的登录过期了。到 DSH 的模型设置里重新登录，再回来重试"), "登录码：句子告诉人去哪重新登录");
  assert.ok(button(d4, "再试一次") && !button(d4, "重新校验"), "登录码：主按钮仍是再试一次，不出重新校验");
  const n4 = calls.length;
  click(button(d4, "再试一次")); await settle();
  assert.deepEqual(calls.slice(n4), [["runRetry", "run-f", "verify"]], "登录码点再试一次 = 重试首个失败节点");
  assert.equal(calls.some((x) => x[0] === "verifyCredential"), false, "不走凭据校验");
  // 上下文超长：重试无用，主按钮就是我来做，不出再试一次
  const d7 = new FakeElement("div");
  nextDetail(d7, { kind: "failed", candidate: cand, run: mk("model-context-overflow") }, ctx);
  assert.ok(button(d7, "我来做") && !button(d7, "再试一次") && button(d7, "不要了"), "上下文超长：我来做 + 不要了，没有再试一次");
  click(button(d7, "我来做")); await settle();
  assert.deepEqual(calls.at(-1), ["runDismiss", "o/r#issue#20", "run-f"], "上下文超长点我来做 = 先收掉失败执行");
  assert.equal(said.at(-1), t("announce.done"), "我来做播报「已开工」（A2 D44）");
  assert.deepEqual(started, ["o/r#issue#20"], "再开工会话");
  const d5 = new FakeElement("div");
  nextDetail(d5, { kind: "failed", candidate: cand, run: mk("script-failed") }, ctx);
  click(button(d5, "我来做")); await settle();
  assert.deepEqual(started, ["o/r#issue#20", "o/r#issue#20"], "再来一次：再开工会话");
  assert.equal(calls.some((x) => x[0] === "runCancel"), false, "不再走取消执行（P-24）");
  const n = calls.length;
  const d6 = new FakeElement("div");
  nextDetail(d6, { kind: "failed", candidate: cand, run: mk("script-failed") }, ctx);
  click(button(d6, "不要了")); await settle();
  assert.deepEqual(calls.slice(n), [["runDismiss", "o/r#issue#20", "run-f"], ["stage", "o/r#issue#20", "closed", ""]], "不要了 = dismiss + closed（P-23）");
  assert.ok(d6.textContent.includes("已不要了"), "就地一句");
  assert.equal(said.at(-1), t("announce.drop"), "不要了播报「已定为不做」（reload:false 也播报，A2 D44）");
  click(button(d6, "撤销")); await settle();
  assert.deepEqual(calls.at(-1), ["stage", "o/r#issue#20", "triaged", ""], "撤销回已分诊");
  assert.equal(said.at(-1), t("announce.undo"), "撤销播报「已撤销」");
});

test("nextRows 失败卡 P-40：script-failed 按节点区分——verify/test 说测试没通过，其它脚本节点说「它有一步没跑过：<节点名>」；未归码原始串兜 generic", async () => {
  const { nextDetail } = await import("../src/client/components/nextRows.mjs");
  const api = { runRetry: async () => ({ ok: true }) };
  const ctx = { t, api, templates: [], runs: [], nowMs: 0, view: { reload: async () => {} } };
  const cand = { key: "o/r#issue#9", repo: "o/r", stage: "held" };
  const mk = (nodeId, name, error = "script-failed", errorDetail = "exit 1: x") => ({ id: "run-p40", status: "failed", error, errorDetail, failedNodeIds: [nodeId], cancelledNodeIds: [], nodeStatuses: [{ id: nodeId, name, type: "script", status: "failed", error, errorDetail, lastText: "", artifacts: [] }] });
  const text = (run) => { const d = new FakeElement("div"); nextDetail(d, { kind: "failed", candidate: cand, run }, ctx); return d.textContent; };
  assert.ok(text(mk("verify", "verify")).includes("它自己跑的测试没通过"), "测试脚本节点说测试没通过");
  assert.ok(text(mk("deliver", "交付汇总")).includes("它有一步没跑过：交付汇总"), "其它脚本节点说一步没跑过");
  assert.equal(text(mk("deliver", "交付汇总")).includes("它自己跑的测试没通过"), false);
  assert.ok(text(mk("build", "build", "some-legacy-raw", null)).includes("它没做成，原因记在更多里"), "未归码的原始串兜底 generic（C-5）");
});

test("nextRows 被全停行：run.cancelReason=blocked-by-gate → 行尾「被全停了…」+ 展开区「继续」走 runResume（C-2/P-22）", async () => {
  const { nextDetail, decorateNextRow } = await import("../src/client/components/nextRows.mjs");
  const calls = []; const said = [];
  const api = { runResume: async (...a) => { calls.push(["runResume", ...a]); return { ok: true }; } };
  const ctx = { t, api, lang: "zh-CN", runs: [], nowMs: 0, view: { reload: async () => {} }, announce: (m) => said.push(m) };   // announce：A2 朗读区（D44）
  const cand = { key: "o/r#issue#21", repo: "o/r", stage: "triaged" };
  const run = { id: "run-s", candidateKey: cand.key, status: "cancelled", cancelReason: "blocked-by-gate", failedNodeIds: [], cancelledNodeIds: ["build"], nodeStatuses: [{ id: "build", name: "build", type: "agent", status: "cancelled", error: null, errorDetail: null, lastText: null, artifacts: [] }] };
  const row = new FakeElement("div");
  decorateNextRow(row, { kind: "decide", candidate: cand, run }, ctx);
  assert.equal(byClass(row, "nxstatus").at(-1).textContent, "被全停了：另一条活想做不被允许的事", "行尾一句");
  const detail = new FakeElement("div");
  nextDetail(detail, { kind: "decide", candidate: cand, run }, { ...ctx, rowActions: () => {} });
  const cont = find(detail, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === "继续")[0];
  assert.ok(cont, "「继续」在场");
  click(cont);
  await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual(calls, [["runResume", "run-s"]], "继续 = 免计次重派（P-22），不走 runRetry");
  assert.equal(said.at(-1), t("announce.resumed"), "继续播报「已继续」（A2 D44）");
});
// ---- C 计划 Task 7：gate 卡三问 + 后果句 + 回显 + P-25 取节点 + P-43 长清单 + P-28 按钮（design-v2 §21 C-3/C-4/D27）----
test("nextRows gate 卡三问：改了什么（lastText）、怎么验的（它自己跑的测试：通过/没通过，输出点开）、改动清单（数量，点开清单）、可以这样试、按钮下后果句、上次驳回回显", async () => {
  const { nextDetail } = await import("../src/client/components/nextRows.mjs");
  const NOW = Date.parse("2026-11-27T02:00:00Z");
  const api = { runGate: async () => ({ ok: true }), runCancel: async () => ({ ok: true }) };
  const templates = [{ id: "loop-v1", nodes: [
    { id: "g1", name: "G1", type: "gate" }, { id: "build", name: "build", type: "agent" }, { id: "verify", name: "verify", type: "script" },
    { id: "diff-stat", name: "改动清单", type: "script" }, { id: "g2", name: "G2", type: "gate" }, { id: "mr-open", name: "发起 MR", type: "agent" }, { id: "deliver", name: "交付汇总", type: "script" },
  ] }];
  const run = { id: "run-g", candidateKey: "o/r#issue#7", templateId: "loop-v1", status: "waiting", waitingGate: "g2", waitingGateId: "G2", waitingSince: "2026-11-27T00:00:00Z", currentNodeIds: ["g2"], failedNodeIds: [], rejectNote: "把日志打全",
    nodeStatuses: [
      { id: "build", name: "build", type: "agent", status: "succeeded", error: null, errorDetail: null, lastText: "改了胶囊刷新逻辑。\n可以这样试：打开盯盘页看刷新", artifacts: [] },
      { id: "verify", name: "verify", type: "script", status: "succeeded", error: null, errorDetail: null, lastText: null, artifacts: ["42 passing"] },
      { id: "diff-stat", name: "改动清单", type: "script", status: "succeeded", error: null, errorDetail: null, lastText: null, artifacts: ["src/client.ts M", "src/util.ts M", "---", "2 files changed"] },
    ] };
  const ctx = { t, api, templates, runs: [], nowMs: NOW, view: { reload: async () => {} } };
  const cand = { key: "o/r#issue#7", repo: "o/r", number: 7, title: "t" };
  const detail = new FakeElement("div");
  nextDetail(detail, { kind: "gate", candidate: cand, run }, ctx);
  const text = detail.textContent;
  assert.ok(text.includes("改了胶囊刷新逻辑。"), "改了什么=模型收尾文字");
  assert.ok(text.includes("可以这样试：打开盯盘页看刷新"), "你可以这样试：…");
  assert.ok(text.includes("它自己跑的测试：通过"), "怎么验的署名");
  const out = byClass(detail, "nxtestout")[0];
  assert.ok(out && out.textContent.includes("42 passing"), "测试输出点开才看");
  assert.ok(text.includes("改动清单 · 2"), "改动清单先显示数量");
  const list = byClass(detail, "nxfilelist")[0];
  assert.ok(list && list.textContent.includes("src/client.ts M"), "点开看清单");
  assert.ok(text.includes("推送后改动会上 GitHub，合并还是你来。"), "按钮下后果句");
  assert.ok(text.includes("你上次说要改：把日志打全"), "上次驳回回显");
  const failRun = { ...run, nodeStatuses: run.nodeStatuses.map((n) => n.id === "verify" ? { ...n, status: "failed", error: "script-failed", errorDetail: "exit 1", artifacts: ["1 failing"] } : n) };
  const d2 = new FakeElement("div");
  nextDetail(d2, { kind: "gate", candidate: cand, run: failRun }, ctx);
  assert.ok(d2.textContent.includes("它自己跑的测试：没通过"), "没通过署名");
  const d3 = new FakeElement("div");
  nextDetail(d3, { kind: "gate", candidate: cand, run: { ...run, rejectNote: null } }, ctx);
  assert.equal(d3.textContent.includes("你上次说要改："), false, "无驳回不回显");
  const d4 = new FakeElement("div");
  nextDetail(d4, { kind: "gate", candidate: cand, run: { ...run, nodeStatuses: run.nodeStatuses.map((n) => n.id === "verify" ? { ...n, status: "pending" } : n) } }, ctx);
  assert.equal(d4.textContent.includes("它自己跑的测试"), false, "没跑过测试不出这一行");
});

test("nextRows gate 卡 P-25：取闸门前最后一个带收尾行的 agent 节点（DEVFLOW_LITE 取 implement，不是 design、也不是更晚的评审）；都没有收尾行时退回最后一个有文字的 agent 节点", async () => {
  const { nextDetail } = await import("../src/client/components/nextRows.mjs");
  const api = { runGate: async () => ({ ok: true }), runCancel: async () => ({ ok: true }) };
  const templates = [{ id: "devflow-lite", nodes: [
    { id: "requirement", name: "需求", type: "gate" }, { id: "design", name: "设计", type: "agent" }, { id: "implement", name: "实现", type: "agent" }, { id: "review", name: "评审", type: "agent" }, { id: "test", name: "测试", type: "script" }, { id: "diff-stat", name: "改动清单", type: "script" }, { id: "g2", name: "G2", type: "gate" },
  ] }];
  const ns = [
    { id: "design", name: "设计", type: "agent", status: "succeeded", error: null, errorDetail: null, lastText: "方案：分三步。", artifacts: [] },
    { id: "implement", name: "实现", type: "agent", status: "succeeded", error: null, errorDetail: null, lastText: "实现了三步。\n可以这样试：跑一次启动脚本", artifacts: [] },
    { id: "review", name: "评审", type: "agent", status: "succeeded", error: null, errorDetail: null, lastText: "评审通过。", artifacts: [] },
  ];
  const run = { id: "run-d", candidateKey: "o/r#issue#7", templateId: "devflow-lite", status: "waiting", waitingGate: "g2", waitingGateId: "G2", waitingSince: "2026-11-27T00:00:00Z", currentNodeIds: ["g2"], failedNodeIds: [], rejectNote: null, nodeStatuses: ns };
  const ctx = { t, api, templates, runs: [], nowMs: 0, view: { reload: async () => {} } };
  const cand = { key: "o/r#issue#7", repo: "o/r", number: 7, title: "t" };
  const detail = new FakeElement("div");
  nextDetail(detail, { kind: "gate", candidate: cand, run }, ctx);
  assert.ok(detail.textContent.includes("实现了三步。"), "取带收尾行的 implement");
  assert.ok(detail.textContent.includes("可以这样试：跑一次启动脚本"));
  assert.equal(detail.textContent.includes("评审通过。"), false, "更晚但没收尾行的评审节点不取");
  assert.equal(detail.textContent.includes("方案：分三步。"), false, "更早的 design 不取");
  const noTry = { ...run, nodeStatuses: ns.map((n) => n.id === "implement" ? { ...n, lastText: "实现了三步。" } : n) };
  const d2 = new FakeElement("div");
  nextDetail(d2, { kind: "gate", candidate: cand, run: noTry }, ctx);
  assert.ok(d2.textContent.includes("评审通过。"), "都没有收尾行：退回最后一个有文字的 agent 节点");
  assert.equal(d2.textContent.includes("可以这样试"), false);
});

test("nextRows gate 卡 P-43：改动清单 40 条路径（合计超过旧的 500 截断线、在放宽后的 4000 之内）数量仍是 40", async () => {
  const { nextDetail } = await import("../src/client/components/nextRows.mjs");
  const files = Array.from({ length: 40 }, (_, i) => "src/client/components/deeply/nested/module-" + i + ".mjs M");   // 每条 ≈50 字符，合计 ≈2k
  const run = { id: "run-g", candidateKey: "o/r#issue#7", templateId: "loop-v1", status: "waiting", waitingGate: "g2", waitingGateId: "G2", waitingSince: "2026-11-27T00:00:00Z", currentNodeIds: ["g2"], failedNodeIds: [], rejectNote: null,
    nodeStatuses: [{ id: "diff-stat", name: "改动清单", type: "script", status: "succeeded", error: null, errorDetail: null, lastText: null, artifacts: [files.join("\n")] }] };
  const ctx = { t, api: { runGate: async () => ({ ok: true }), runCancel: async () => ({ ok: true }) }, templates: [{ id: "loop-v1", nodes: [] }], runs: [], nowMs: 0, view: { reload: async () => {} } };
  const detail = new FakeElement("div");
  nextDetail(detail, { kind: "gate", candidate: { key: "o/r#issue#7", repo: "o/r", number: 7, title: "t" }, run }, ctx);
  assert.ok(detail.textContent.includes("改动清单 · 40"), "数量按行计，不受 500 截断影响");
});

test("nextRows gate 卡 P-28：要改按钮备注为空（含只有空白）时禁点，输入后启用；禁点时点击不触达路由；放行不受影响", async () => {
  const { nextDetail } = await import("../src/client/components/nextRows.mjs");
  const calls = [];
  const api = { runGate: async (...a) => { calls.push(a); return { ok: true }; }, runCancel: async () => ({ ok: true }) };
  const ctx = { t, api, templates: [{ id: "loop-v1", nodes: [] }], runs: [], nowMs: 0, view: { reload: async () => {} } };
  const detail = new FakeElement("div");
  nextDetail(detail, { kind: "gate", candidate: { key: "o/r#issue#7", repo: "o/r", number: 7, title: "t" }, run: { id: "run-g", candidateKey: "o/r#issue#7", status: "waiting", waitingGate: "g2", waitingGateId: "G2", waitingSince: "2026-11-27T00:00:00Z", currentNodeIds: ["g2"], failedNodeIds: [], rejectNote: null, nodeStatuses: [] } }, ctx);
  const button = (label) => find(detail, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === label)[0];
  const reject = button(t("review.rejectBtn"));
  assert.equal(reject.disabled, true, "备注为空：要改禁点");
  click(reject); await new Promise((r) => setTimeout(r, 5));
  assert.equal(calls.length, 0, "禁点时不触达路由");
  const note = byClass(detail, "nxnote")[0];
  note.value = "把日志打全"; note.oninput();
  assert.equal(reject.disabled, false, "输入后启用");
  click(reject); await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual(calls[0], ["run-g", "g2", "reject", "把日志打全"]);
  note.value = "   "; note.oninput();
  assert.equal(reject.disabled, true, "只有空白也算没写");
  assert.equal(button(t("review.passBtn")).disabled, false, "放行不受备注影响");
});
