// stage 枚举客户端镜像（issue #3 单一真源同步位）：与 src/store.mjs 的 STAGES / MANUAL_STAGES 一字不差——
// client 不能 import store.mjs（其依赖 node:fs，会破坏 client bundle），故此处保留字面量数组；
// 改枚举须双侧同步，test/stage-parity.test.mjs 两侧比对钉住一致性。
export const STAGES = ["inbox", "triaged", "building", "review", "shipped", "closed", "held"];
export const MANUAL_STAGES = STAGES.filter((s) => s !== "building" && s !== "shipped");

// 清单分组（呈现序，成员 ⊆ STAGES 镜像；第二位 dim=视觉弱化）
const GROUPS = [
  ["inbox", false], ["triaged", false], ["review", false],
  ["building", true], ["shipped", true], ["closed", true],
];
const bucketOf = (stage) => {
  if (stage === "inbox" || stage === "triaged" || stage === "review" || stage === "shipped") return stage;
  if (stage === "building" || stage === "verifying") return "building";
  return "closed";
};

export function groupCandidates(list, t) {
  const groups = GROUPS.map(([id, dim]) => ({ id, label: t("groups." + id), dim, items: [] }));
  const byId = Object.fromEntries(groups.map((g) => [g.id, g]));
  for (const c of list ?? []) byId[bucketOf(c.stage)].items.push(c);
  return groups;
}

export function filterCandidates(list, { type = "all", repo = "all", urgency = "all", stage = "all" } = {}) {
  return (list ?? []).filter((c) =>
    (type === "all" || c.type === type)
    && (repo === "all" || c.repo === repo)
    && (urgency === "all" || (c.triage?.urgency ?? "") === urgency)
    && (stage === "all" || bucketOf(c.stage) === stage));   // P1-3：stage 维度（bucketOf 归桶，与清单分组同口径）
}

// facet 计数（P1-3）：type/repo/urgency 按原值，stage 按 bucketOf 归桶；仅计出现过的键。
export function facetCounts(list) {
  const out = { type: {}, urgency: {}, repo: {}, stage: {} };
  for (const c of list ?? []) {
    out.type[c.type] = (out.type[c.type] ?? 0) + 1;
    const u = c.triage?.urgency;
    if (u) out.urgency[u] = (out.urgency[u] ?? 0) + 1;
    if (c.repo) out.repo[c.repo] = (out.repo[c.repo] ?? 0) + 1;
    const b = bucketOf(c.stage);
    out.stage[b] = (out.stage[b] ?? 0) + 1;
  }
  return out;
}

export function pickTriageBatch(list, filters = {}) {
  return filterCandidates(list, { type: filters.type ?? "all", repo: filters.repo ?? "all", urgency: "all" })
    .filter((c) => c.stage === "inbox").slice(0, 10).map((c) => c.key);
}


// 可开工阶段（design-v2 §20 第 19、28 条）：待拍板或已分诊。取消执行后候选回已分诊，可直接再次开工；
// 「暂无待拍板候选」的引导文案随之退场（开工按钮出现在每一个可开工行上）。
// v5（issue #3 清场）：待拍板阶段退役，可开工 = 已分诊（服务端 triaged-only 同口径）；重试态由调用方另行判断。
export const startable = (c) => c?.stage === "triaged";
// 执行目录名的客户端镜像（design-v2 §20 第 28 条）：与 src/engine/workspace.mjs 的 sanitizeKey 同构——非 A-Za-z0-9._- 一律换 _。
export const runDirName = (key) => String(key ?? "").replace(/[^A-Za-z0-9._-]/g, "_");

export function stageCounts(list) {
  const all = list ?? [];
  const n = (pred) => all.filter(pred).length;
  return {
    ingest: all.length,
    backlog: n((c) => c.stage === "inbox"),
    triage: n((c) => Boolean(c.triage)),
    feedback: n((c) => c.stage === "review"),
    build: n((c) => c.stage === "building"),
    verify: n((c) => c.stage === "verifying"),
    ship: n((c) => c.stage === "shipped"),
  };
}

const modelValueOf = (sel) => (sel ? sel.provider + "\n" + sel.model : "");

export function settingsPatch(initial, form) {
  const patch = { intervalMinutes: form.intervalMinutes };
  // M8 T1/评审问题2：engineConcurrency 透传（未变不提交——与 triageModel 同款幂等语义）
  if (form.engineConcurrency !== undefined && form.engineConcurrency !== initial.engineConcurrency) {
    patch.engineConcurrency = form.engineConcurrency;
  }
  if (form.modelValue === modelValueOf(initial.triageModel)) return patch;
  if (form.modelValue === "") return { ...patch, triageModel: null };
  const cut = form.modelValue.indexOf("\n");
  return { ...patch, triageModel: { provider: form.modelValue.slice(0, cut), model: form.modelValue.slice(cut + 1) } };
}

// 开工会话三键的表单增量（Task 6）：与前键同幂等语义——未变不提交（API 设过的 effort 不被 UI 无意抹除）。
export function workSessionSettingsPatch(initial, form, base = {}) {
  const patch = { ...base };
  if (form.workModelValue !== undefined && form.workModelValue !== modelValueOf(initial.workSessionModel)) {
    if (form.workModelValue === "") patch.workSessionModel = null;
    else {
      const cut = form.workModelValue.indexOf("\n");
      patch.workSessionModel = { provider: form.workModelValue.slice(0, cut), model: form.workModelValue.slice(cut + 1) };
    }
  }
  if (form.workPreset !== undefined && form.workPreset !== (initial.workSessionPreset ?? "")) {
    patch.workSessionPreset = form.workPreset === "" ? null : form.workPreset;
  }
  if (form.workPolicy !== undefined && form.workPolicy !== (initial.workSessionApprovalPolicy ?? "")) {
    patch.workSessionApprovalPolicy = form.workPolicy === "" ? null : form.workPolicy;
  }
  return patch;
}

// 工作流条数据（design-v2 §8）：前环 4 chip 复用 stageCounts 计数口径；环内段取首个模板的节点 meta，
// 按 runs 摘要的 currentNodeIds 计在途数（count>0 才亮，评审 R1-15/R2-2）；无 workflow meta 时 fallback=true。
export function stripCells({ candidates, workflow, runs = [] } = {}) {
  const counts = stageCounts(candidates);
  const pre = [["ingest", counts.ingest], ["backlog", counts.backlog], ["triage", counts.triage], ["feedback", counts.feedback]]
    .map(([key, count]) => ({ key, count }));
  // M7/§18.6 最小形：按「当前活跃 run 的 templateId」匹配管线（无活跃 run 回退 templates[0]；
  // 多模板并发降级首活跃 run——演进注记见 §16-8）；在途计数限同模板 run（跨模板 nodeId 撞名不串）。
  const runsArr = runs ?? [];
  const active = runsArr.find((r) => ["running", "waiting"].includes(r.status));
  const templates = workflow?.templates ?? [];
  const template = templates.find((tpl) => tpl.id === active?.templateId) ?? templates[0];
  const inFlight = (nodeId) => runsArr.filter((r) => (r.templateId ?? templates[0]?.id) === template?.id && (r.currentNodeIds ?? []).includes(nodeId)).length;
  const loop = (template?.nodes ?? []).map((n) => {
    const count = inFlight(n.id);
    return { id: n.id, name: n.name, type: n.type, count, dim: count === 0 };
  });
  return { pre, loop, fallback: !workflow?.templates?.length };
}

// 行内 run 区块数据（design-v2 §12.6）：按候选 currentRunId 取 runs 摘要；未命中/无 run 返回 null。
export function runBlock(candidate, runs = []) {
  if (!candidate?.currentRunId) return null;
  return (runs ?? []).find((r) => r.id === candidate.currentRunId) ?? null;
}

// 侧栏角标/页头 chip 文案（design-v2 §13.2）：i18n 模板由调用方注入（logic 层零 i18n 依赖）。
export function badgeLabel({ count, label, template }) {
  return count > 0 ? String(template).replace("{n}", String(count)) + " · " + label : label;
}

// 角色 tab 行卡数据组装（design-v2 §14.4/M4）：uses = workflow.templates 全部模板 agent 节点 roleId 计数。
// query 为搜索过滤（匹配 name/id/description）；数据源为 meta 投影（roleId 在位，script 不出）。

// 待我确认聚合（design-v2 §13.5）：gate 等待 + failed 分区 + G3 待发版。
// 角标口径（D5）：count = gate 等待数 + 待发版数——failed 不计入（失败走清单行内与飞书推送）。
// flagged 排除（评审 R5-b / §13.5 括号口径）：上游消失（upstream-gone 留痕）的候选不计入 gate 等待。
export function needsReview({ candidates, runs = [] } = {}) {
  const reviewItems = [];
  const failedRuns = (runs ?? []).filter((r) => r.status === "failed");
  const reviewKeys = new Set();
  for (const it of nextGroups({ candidates, runs }).find((g) => g.id === "check")?.items ?? []) {
    reviewKeys.add(it.candidate.key);
    if (it.kind === "review") reviewItems.push(it.run);
  }
  const releaseList = (candidates ?? []).filter((c) => c.stage === "review" && c.delivery?.prNumber && !c.delivery?.merged);
  return { reviewItems, failedRuns, releaseList, count: reviewKeys.size };
}

// 看板列（design-v2 §13.6）：6 列与清单分组同构（bucketOf）；卡片 movable 仅白名单
// stage（building/verifying 禁手工迁移，v1 postStage 校验沿用）；run 状态由调用方经 runBlock 在行内承载。
export function kanbanColumns({ candidates } = {}) {
  const movableStages = new Set(["inbox", "triaged", "held", "closed"]);   // D67+D78：shipped 只能由 PR 证明；building/review 由 runner 写
  const columns = [["inbox", false], ["triaged", false], ["review", false], ["building", false], ["shipped", false], ["closed", false]]   // 成员与 GROUPS/STAGES 镜像同步（issue #3）
    .map(([id, dim]) => ({ id, dim, cards: [], movable: false }));
  const byId = Object.fromEntries(columns.map((col) => [col.id, col]));
  for (const c of candidates ?? []) {
    const col = byId[bucketOf(c.stage)];
    if (col) col.cards.push({ ...c, movable: movableStages.has(c.stage) });
  }
  return { columns };
}

// ---- P0 UI/UX 升级纯函数（docs/plans/2026-11-22-p0-uiux-upgrade-implementation-plan.md Task 3）----

// 六态判定（P0-2 契约 §7，v5 改名）：优先级 failed > review > unread > running > done > idle；seen 为布尔
// （workbench 持有 seenRuns 集合，调用处换算，logic 层不收集合）。review 态统一承载「运行完待拍板 /
// waiting run / 待发版」来源——与 needsReview 收件箱口径互补。原「待拍板」态值随阶段退役更名 review。
export function candidateState({ candidate, run = null, seen = false } = {}) {
  if (candidate?.stage === "shipped" || candidate?.delivery?.merged) return "done";   // 已合并优先于 run 终态（首例交付实录回归）
  if (run?.status === "failed") return "failed";
  if (run?.status === "building" || run?.status === "ci-wait") return seen ? "running" : "unread";
  if (candidate?.stage === "review" || run?.status === "review") return "review";
  if (candidate?.stage === "building") return seen ? "running" : "unread";
  return "idle";
}
// 会话行六态（P0-2）：孤儿行（item=null，summary 兜底行）仅认 summary.running，其余 idle。
// 契约注记（rev-impl S2）：不区分 item.kind——kind="run" 的行停在闸门（stage=review）同样呈现
// 「待你处理」，属对计划 §7「work 门」的有意泛化，测试钉死该语义。
export function sessionState(item, summary = null) {
  if (summary?.running) return "running";
  const stage = item?.candidate?.stage;
  if (stage === "building" || stage === "verifying") return "running";
  if (stage === "review") return "review";
  if (stage === "shipped") return "done";
  return "idle";
}

// 正向推进链（P0-1，v5 收敛）：手工仅 inbox→triaged 一跳；triaged 之后由 runner/PR 证明推进（issue #3 清场）。
export function advanceStageOf(stage) {
  if (stage === "inbox") return "triaged";
  return null;
}

// 行内元数据脚注年龄段（P0-6）：纯数字逻辑，无文案 i18n；缺失（null/undefined/空串/非数值）返回空段。
export function formatAge(ageDays) {
  if (ageDays === null || ageDays === undefined || ageDays === "") return "";
  const n = Number(ageDays);
  if (!Number.isFinite(n)) return "";
  return n < 1 ? "<1d" : Math.round(n) + "d";
}

// 闸门等待解释（P0-3）：waitingGate 前后节点按模板定义序推导——线性内置模板精确，用户非线性模板近似。
// gateId 取 run.waitingGateId（metaOf 投影无 gateId 字段）；不做 rejectTarget 解析（meta 无该字段），
// 驳回后果由调用方走通用文案。
export function gateWaitInfo({ run, template } = {}) {
  const nodes = template?.nodes ?? [];
  const gateId = run?.waitingGateId ?? null;
  const i = nodes.findIndex((n) => n.id === (run?.waitingGate ?? null));
  if (i < 0) return { gateId, upstreamNames: [], nextNames: [] };
  const blocked = new Set([...(run?.failedNodeIds ?? []), ...(run?.cancelledNodeIds ?? [])]);
  const upstreamNames = nodes.slice(0, i).filter((n) => n.type !== "gate" && !blocked.has(n.id)).map((n) => n.name ?? n.id);
  const nextNames = nodes.slice(i + 1).filter((n) => n.type !== "gate").map((n) => n.name ?? n.id);
  const nextNodes = nodes.slice(i + 1).filter((n) => n.type !== "gate").map((n) => ({ name: n.name ?? n.id, type: n.type }));   // P2 Task 5：逐节点 staged 列表
  return { gateId, upstreamNames, nextNames, nextNodes };
}

// 候选键美化（P0-3）：owner/repo#type#number → owner/repo#number；畸形键原样返回。
export function prettyKey(key) {
  const m = typeof key === "string" ? key.match(/^(.+)#(?:issue|pull)#(\d+)$/) : null;
  return m ? m[1] + "#" + m[2] : key;
}

// 时长档位（P1 小债 D）：纯数字逻辑，无文案 i18n；非法输入返回空段。<90s 归 1m。
export function formatDuration(ms) {
  const n = Number(ms);
  if (!Number.isFinite(n)) return "";
  if (n < 90_000) return "1m";
  const m = n / 60_000;
  if (m < 60) return Math.round(m) + "m";
  const h = n / 3_600_000;
  if (h < 24) return Math.round(h) + "h";
  return Math.round(n / 86_400_000) + "d";
}

// 相对时间（P1-4）：delta = now - updatedAt，负值钳 0；复用时长档位，调用方以 sessions.ago 模板包裹。
export function formatRelative(updatedAtMs, nowMs) {
  const a = Number(updatedAtMs);
  const b = Number(nowMs);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return "";
  return formatDuration(Math.max(0, b - a));
}

// 闸门等待排序（P1 小债 D）：waitingSince 升序（最久优先），缺省沉底且保持原序（稳定排序）。
// P2 Task 1：畸形时间串（Date.parse→NaN）守卫，视为缺省沉底。
export function sortGateRunsByWait(runs) {
  return [...(runs ?? [])].sort((a, b) => {
    const pa = Date.parse(a?.waitingSince ?? "");
    const pb = Date.parse(b?.waitingSince ?? "");
    const ta = Number.isFinite(pa) ? pa : Infinity;
    const tb = Number.isFinite(pb) ? pb : Infinity;
    if (!Number.isFinite(ta) && !Number.isFinite(tb)) return 0;
    return ta - tb;
  });
}

// ---- P2 Task 6：卡住检测（client 合成——running 且距上次更新超阈值；无第四态色，警示 chip 承载）----
export const STALL_MS = 15 * 60_000;

export function stalledOf(updatedAt, nowMs) {
  const a = Number(updatedAt);
  const b = Number(nowMs);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return false;
  return b - a > STALL_MS;
}

// ---- P1-3 后半：pinned filters 本地持久化（键固定；storage 注入，缺失降级会话内存）----
const PIN_KEY = "dsh-l.pinnedFilters.v1";
let memoryStore = null;
const memoryStorage = () => (memoryStore ??= (() => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
})());

export function loadPins(storage) {
  const st = storage ?? memoryStorage();
  let raw = null;
  try { raw = st.getItem(PIN_KEY); } catch { return []; }
  if (!raw) return [];
  try { const v = JSON.parse(raw); return Array.isArray(v) ? v : []; } catch { return []; }
}

export function savePins(storage, pins) {
  const st = storage ?? memoryStorage();
  try { st.setItem(PIN_KEY, JSON.stringify(pins ?? [])); } catch { /* 尽力而为：配额/隐私模式静默降级 */ }
  return pins ?? [];
}

export function makePinId() {
  return "pin-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6);
}
  // 错误码人话（收敛收口 C3，评审 K21 I16）：服务端 fail(code) 的码经词典 errors.codes.<码> 翻译；未收录返回 null，
  // 由调用点回落到「<动作失败> (码)」——未收录的可能是网络错误或宿主新增的码，带前缀比裸码信息多。
  export function errorText(error, t) {
    const code = String(error?.message ?? error ?? "").trim();
    if (!code) return null;
    const text = t("errors.codes." + code);
    return text === "errors.codes." + code ? null : text;
  }

// ---- 新清单分组（design-v2 §21；A1 第一批）：清单按「下一步谁动」归组，展示层派生，stage 枚举不动 ----
// needsReview 是旧「待我确认」页的口径（闸门等待 + 待发版），本函数不改它。
// 次序固定：check（等你看）→ decide（等你定）→ working（在做的）→ done（做完了）→ shelved（先不做的）；
// 空组照常返回，画不画标题由渲染层定。每条的 kind：check 下 failed（失败，排最上面）/ gate（停在闸门等你点头），
// working 下 run（它在做）/ session（你在做）；其余三组与组名相同。判定自上而下命中即止：
//   存活执行（waiting / running）优先于阶段——等你看 / 在做的；
//   已交付 → 做完了；已关闭 → 先不做的（主人关掉的，即使当前执行失败也不再催）；
//   当前执行失败 → 等你看（失败后引擎把阶段落到 held，所以要先于 held 判）；
//   building / verifying 且有活跃开工会话（candidate.work，store.getWorkSession）→ 在做的（你在做）；
//   挂起 → 先不做的；其余（inbox / triaged / 没有执行的候选 / 取消后的重试态）→ 等你定。
export const NEXT_GROUP_ORDER = ["check", "decide", "working", "done", "shelved"];

export function nextGroups({ candidates, runs = [] } = {}) {
  const out = Object.fromEntries(NEXT_GROUP_ORDER.map((id) => [id, []]));
  for (const cand of candidates ?? []) {
    const run = runBlock(cand, runs);
    const stage = cand?.stage;
    const put = (group, kind) => out[group].push({ kind, candidate: cand, run });
    if (stage === "shipped" || cand?.delivery?.merged) { put("done", "done"); continue; }   // 已合并永远出等你看（首例交付实录回归：run 终态 review 会把 merged 行永久钉回等你看）
    if (stage === "review" || run?.status === "review") { put("check", "review"); continue; }   // D69：草稿 PR 等你看
    if (run?.status === "building" || run?.status === "ci-wait") { put("working", "run"); continue; }   // R3-4：ci-wait 在做的
    if (stage === "closed") { put("shelved", "shelved"); continue; }
    if (run?.status === "failed") { put("check", "failed"); continue; }
    if ((stage === "building" || stage === "verifying") && cand?.work) { put("working", "session"); continue; }
    if (stage === "held") { put("shelved", "shelved"); continue; }
    put("decide", "decide");
  }
  // 等你看：失败在最上面（D26），闸门卡最久等待优先（沿用待我确认页的排序）；在做的：它在做在前、你在做在后。其余保持候选原序。
  // 等你看次序（§23）：failed 失败卡最上（D26 语义沿用），review（草稿 PR 等你看）次之；gate/闸门卡已退役。
  out.check = [...out.check.filter((it) => it.kind === "failed"), ...out.check.filter((it) => it.kind === "review")];
  out.working = [...out.working.filter((it) => it.kind === "run"), ...out.working.filter((it) => it.kind === "session")];
  return NEXT_GROUP_ORDER.map((id) => ({ id, items: out[id] }));
}

// 角标与页头计数（D6）：只算 等你看 + 等你定。待发版不再计入（「确认已发版」降为做完了行上的标记，D25）。
export function nextCount({ candidates, runs = [] } = {}) {
  const groups = nextGroups({ candidates, runs });
  const n = (id) => groups.find((g) => g.id === id).items.length;
  const check = n("check");
  const decide = n("decide");
  return { check, decide, count: check + decide };
}

// 上游关闭的留痕（GLOSSARY「上游关闭」）：sweepUpstream 对已拍板、在途的候选不代作主，只在 history 追加一次 upstream-gone。
// 放行卡据此带出「上游已关闭」标记并只给取消执行（A1 第一批补钉）。
export const upstreamGone = (candidate) => (candidate?.history ?? []).some((h) => h.event === "upstream-gone");

// 自动读（design-v2 §21 补充 A-1）：inbox 总数——「再读 10 条」在不在的依据（pickTriageBatch 给的是这一批的 10 条）。
export function triageRemaining(list) {
  return (list ?? []).filter((c) => c?.stage === "inbox").length;
}
