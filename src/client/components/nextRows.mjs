import { errorText, formatDuration, formatRelative, gateWaitInfo } from "../logic.mjs";
import { stateDotEl } from "./stateDot.mjs";
import { renderRow } from "./candidateRow.mjs";
import { withPending } from "./uiFeedback.mjs";

// 新清单分组（design-v2 §21；A1 第一批）：清单按「下一步谁动」归组后的界面。数据来自 logic.mjs 的 nextGroups。
// 折叠行一律仍由 renderRow 渲染（candidateRow.mjs 本批不动）：行上的补充经 decorateNextRow 追加，展开区经 nextDetail 分派。
// 旧标签页与「等你定」行的旧展开区（actions.mjs）本批不动。

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
};

// 组名走静态字面量键（不新增动态前缀）；行里的 groups.* 是旧标签页的词，两套并存、不混用。
export function nextGroupLabel(id, t) {
  switch (id) {
    case "check": return t("next.check");
    case "decide": return t("next.decide");
    case "working": return t("next.working");
    case "done": return t("next.done");
    case "shelved": return t("next.shelved");
    default: return id;
  }
}

// 分组标题的六态点：复用 stateDotEl，不新造状态色。
const GROUP_STATE = { check: "gating", decide: "idle", working: "running", done: "done", shelved: "idle" };
const FOLDED = new Set(["done", "shelved"]);   // 做完了、先不做的：各折成一行

// 清单渲染入口：groups = nextGroups(...) 的输出。row(item) 给 renderRow 的选项，detail(item) 给展开区回调，
// decorate(rowEl, item) 往折叠行上补东西；三者都由 workbench.mjs 的调用点注入，本函数不碰闭包状态。
export function renderNextList(container, groups, { t, foldOpen = {}, row, detail, decorate = null } = {}) {
  const renderItems = (host, items) => {
    for (const item of items) {
      const rowEl = renderRow(host, item.candidate, t, { ...row(item), actions: detail(item) });
      decorate?.(rowEl, item);
    }
  };
  for (const g of groups) {
    if (g.items.length === 0) continue;   // 空组不画标题
    const title = nextGroupLabel(g.id, t) + " · " + g.items.length;
    if (FOLDED.has(g.id)) {
      const fold = el("details", "nxfold");
      fold.dataset.group = g.id;
      const sum = el("summary");
      sum.append(stateDotEl(GROUP_STATE[g.id], t), el("span", null, title));
      fold.append(sum);
      fold.open = Boolean(foldOpen[g.id]);
      fold.ontoggle = () => { foldOpen[g.id] = fold.open; };   // paint 全量重建后保留开合
      renderItems(fold, g.items);
      container.append(fold);
      continue;
    }
    const sec = el("section", "group nxgroup");
    sec.dataset.group = g.id;
    const h3 = el("h3");
    h3.append(stateDotEl(GROUP_STATE[g.id], t), el("span", null, title));
    sec.append(h3);
    renderItems(sec, g.items);
    container.append(sec);
  }
}

// 展开区分派（给第二批的接缝）：按条目的 kind 找登记的渲染函数——等你看、在做的走本文件登记的新函数；
// 没登记的 kind（decide / done / shelved）走旧 rowActions（actions.mjs）。第二批把「等你定」的新展开区登记进来即可。
const DETAIL_RENDERERS = {};
export function nextDetail(detail, item, ctx) {
  const render = DETAIL_RENDERERS[item.kind];
  if (render) return render(detail, item, ctx);
  if (ctx.rowActions) return ctx.rowActions(detail, item.candidate);
  return undefined;
}

// 折叠行上的补充（不改 candidateRow.mjs）：同样按 kind 登记。
const ROW_DECORATORS = {};
export function decorateNextRow(rowEl, item, ctx) {
  ROW_DECORATORS[item.kind]?.(rowEl, item, ctx);
}

// ── 等你看（一）：停在交付前的放行卡 ──
// 搬自 review.mjs 的 gate 卡：四行解释 + 备注 + 三个按钮，文案键原样复用，不另写一套。
// ctx = { t, view, api, runs, templates, rowActions, openWorkSession, nowMs }，由 workbench.mjs 的调用点组装。

const nodeTypeLabel = (type, t) => {
  switch (type) {
    case "agent": return t("nodeType.agent");
    case "script": return t("nodeType.script");
    case "gate": return t("nodeType.gate");
    default: return type;
  }
};

const btn = (label, fn, disabled = false) => {
  const b = el("button", null, label);
  b.type = "button";
  b.disabled = disabled;
  b.onclick = withPending(b, fn);
  return b;
};

const line = (parent, cls, text) => {
  const d = el("div", cls, text);
  parent.append(d);
  return d;
};

// 行内动作骨架：返回 go(fn)。成功后重载；失败把人话写进置顶的错误行、不重载（重载会立刻抹掉错误行）——
// 与 actions.mjs 的 go、review.mjs 的 act 同款；api 是 workbench.mjs 里注入的那个 seam。
const rowAct = (detail, ctx) => {
  const errLine = el("small", "rowerr");
  errLine.style.cssText = "color:color-mix(in srgb,#d1242f 85%,currentColor);font-size:12px;display:none";
  detail.prepend(errLine);
  return async (fn) => {
    try {
      await fn();
      await ctx.view.reload();
    } catch (e) {
      errLine.textContent = errorText(e, ctx.t) ?? (ctx.t("errors.actionFailed") + " (" + (e?.message ?? e) + ")");
      errLine.style.display = "block";
    }
  };
};

function renderGateDetail(detail, item, ctx) {
  const { t, api, templates = [], nowMs = null } = ctx;
  const r = item.run;
  const go = rowAct(detail, ctx);
  const tpl = templates.find((x) => x.id === r.templateId) ?? null;
  const info = gateWaitInfo({ run: r, template: tpl });
  const gateLabel = t("gates." + (r.waitingGateId ?? (r.waitingGate ?? "").toUpperCase()));
  const waited = formatDuration(r.waitingSince && nowMs ? nowMs - Date.parse(r.waitingSince) : NaN);
  if (waited) line(detail, "nxline", t("review.waited").replace("{d}", waited));
  line(detail, "nxline", info.upstreamNames.length > 0
    ? t("review.gateWait").replace("{nodes}", info.upstreamNames.join(", ")).replace("{gate}", gateLabel)
    : t("review.gateWaitGeneric").replace("{gate}", gateLabel));
  if (info.nextNames.length > 0) {
    line(detail, "nxline", t("review.gatePassEffect").replace("{next}", info.nextNames.join(" → ")));
    if (info.nextNodes.length > 0) {
      const nodes = el("div", "nxnodes");
      for (const n of info.nextNodes) {
        const one = el("div", "nxnode");
        one.append(el("span", "nxnodename", n.name), el("span", "chip", nodeTypeLabel(n.type, t)));
        nodes.append(one);
      }
      detail.append(nodes);
    }
  }
  line(detail, "nxline", t("review.gateRejectGeneric"));
  const note = el("input", "nxnote");
  note.type = "text";
  note.placeholder = t("review.notePlaceholder");
  detail.append(note);
  const acts = el("div", "nxacts");
  acts.append(
    btn(t("review.passBtn"), () => go(() => api.runGate(r.id, r.waitingGate, "pass", note.value ?? ""))),
    btn(t("review.rejectBtn"), () => go(() => api.runGate(r.id, r.waitingGate, "reject", note.value ?? ""))),
    btn(t("actions.cancelRun"), () => go(() => api.runCancel(r.id, "user"))),
  );
  detail.append(acts);
}

// ── 等你看（二）：失败区 ──
// 搬自 review.mjs 的 failed 分区：错误原文 + 每个失败节点一个「重试该节点」+「取消执行」，A1 照现状搬（新文案是之后 C 那份的事）。
// 对已失败的执行点「取消执行」有意义：引擎把这次执行标成已取消，阶段回到可再次开工的已分诊（engine.cancelRun → syncStage）。
function renderFailedDetail(detail, item, ctx) {
  const { t, api } = ctx;
  const r = item.run;
  const go = rowAct(detail, ctx);
  if (r.error) line(detail, "nxline nxerrtext", r.error).style.color = "color-mix(in srgb,#d1242f 85%,currentColor)";
  const acts = el("div", "nxacts");
  for (const nid of r.failedNodeIds ?? []) acts.append(btn(t("actions.retryRun") + " " + nid, () => go(() => api.runRetry(r.id, nid))));
  acts.append(btn(t("actions.cancelRun"), () => go(() => api.runCancel(r.id, "user"))));
  detail.append(acts);
}

// 折叠行上的一句状态：追加在行尾（candidateRow.mjs 不动）。
const appendStatus = (rowEl, text) => {
  if (text) rowEl.append(el("span", "chip nxstatus", text));
};
ROW_DECORATORS.gate = (rowEl, item, ctx) => {
  const waited = formatDuration(item.run.waitingSince && ctx.nowMs ? ctx.nowMs - Date.parse(item.run.waitingSince) : NaN);
  appendStatus(rowEl, ctx.t("run.status.waiting") + (waited ? " · " + ctx.t("review.waited").replace("{d}", waited) : ""));
};
ROW_DECORATORS.failed = (rowEl, item, ctx) => {
  appendStatus(rowEl, ctx.t("run.status.failed") + (item.run.error ? " · " + String(item.run.error).slice(0, 80) : ""));
};

DETAIL_RENDERERS.gate = renderGateDetail;
DETAIL_RENDERERS.failed = renderFailedDetail;

// ── 在做的（一）：它在做 ──
// 进度一句取自 run 摘要的在途节点（currentNodeIds，按模板节点名显示）；克隆中还没有在途节点，沿用「工作区克隆中」。
// 会话入口沿用清单行原有的做法：按候选汇总全部执行（新→旧）的会话，逐个「打开 · 节点名」。
export function progressText(run, t) {
  const names = (run?.currentNodeIds ?? []).map((id) => run.nodeStatuses?.find((n) => n.id === id)?.name ?? id);
  if (names.length === 0) return run?.status === "running" ? t("run.workspaceCloning") : "";
  return t("next.progress").replace("{nodes}", names.join(" / "));
}

const chip = (host, text) => {
  host.append(el("span", "chip", text));
};

function renderRunDetail(detail, item, ctx) {
  const { t, api, runs = [], openWorkSession } = ctx;
  const r = item.run;
  const go = rowAct(detail, ctx);
  line(detail, "nxline", progressText(r, t));
  const acts = el("div", "nxacts");
  const seen = new Set();
  const runsOf = runs.filter((x) => x.candidateKey === item.candidate.key).sort((x, y) => (x.id < y.id ? 1 : -1));   // run-<epochMs>-…：id 字典序即时间序
  for (const s of runsOf.flatMap((x) => x.sessions ?? [])) {
    if (!s?.sessionId || seen.has(s.sessionId)) continue;
    seen.add(s.sessionId);
    acts.append(btn(t("sessions.open") + " · " + (s.nodeName ?? s.nodeId), () => { if (!openWorkSession?.(s.sessionId)) chip(acts, t("sessions.badgeMissing")); }));
  }
  acts.append(btn(t("next.stop"), () => go(() => api.runCancel(r.id, "user"))));
  detail.append(acts);
}

// ── 在做的（二）：你在做 ──
// 没有存活执行、但有活跃的开工会话（candidate.work，即 store.getWorkSession 的活跃行）。
// 「更多」里两件事：「交付了」走 /dsh-l/work/deliver（阶段到已交付）；「不做了」先结束会话（/dsh-l/work/end），
// 再把阶段移到先不做的（/dsh-l/candidate/stage，held）——结束失败就停在第一步，错误行写人话。
function renderSessionDetail(detail, item, ctx) {
  const { t, api, openWorkSession } = ctx;
  const c = item.candidate;
  const go = rowAct(detail, ctx);
  const acts = el("div", "nxacts");
  acts.append(btn(t("next.openTalk"), () => { if (!openWorkSession?.(c.work?.sessionId)) chip(acts, t("sessions.badgeMissing")); }));
  const more = el("details", "override-box nxmore");
  more.append(el("summary", null, t("actions.more")));
  const moreActs = el("div", "nxacts");
  moreActs.append(
    btn(t("next.deliver"), () => go(() => api.workDeliver(c.key, ""))),
    btn(t("next.wontDo"), () => go(async () => { await api.workEnd(c.key); await api.stage(c.key, "held", ""); })),
  );
  more.append(moreActs);
  detail.append(acts, more);
}

ROW_DECORATORS.run = (rowEl, item, ctx) => {
  appendStatus(rowEl, progressText(item.run, ctx.t));
};
ROW_DECORATORS.session = (rowEl, item, ctx) => {
  const ago = item.candidate.work?.createdAt ? formatRelative(Date.parse(item.candidate.work.createdAt), ctx.nowMs) : "";
  appendStatus(rowEl, ago ? ctx.t("next.openedAgo").replace("{t}", ago) : "");
};

DETAIL_RENDERERS.run = renderRunDetail;
DETAIL_RENDERERS.session = renderSessionDetail;

// ── 做完了行上的发版标记 ──
// 「确认已发版」不再是一张卡：已交付且还没确认发版的行，行尾一枚可点的标记，点了走 /dsh-l/release/confirm（路由不变）；
// 已确认的换成一枚不可点的「已发版」。行是折叠的、没有展开区可放错误行，所以失败把人话写回标记本身。
ROW_DECORATORS.done = (rowEl, item, ctx) => {
  const { t, api, view } = ctx;
  const c = item.candidate;
  if (c.release?.confirmedAt) {
    rowEl.append(el("span", "chip nxrelease", t("next.released")));
    return;
  }
  const mark = btn(t("review.confirm"), async () => {
    try {
      await api.releaseConfirm(c.key, "");
      await view.reload();
    } catch (e) {
      mark.textContent = errorText(e, t) ?? (t("errors.actionFailed") + " (" + (e?.message ?? e) + ")");
      mark.classList.add("is-error");
    }
  });
  mark.className = "nxrelease";
  rowEl.append(mark);
};
