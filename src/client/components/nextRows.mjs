import { errorText, formatDuration, formatRelative, gateWaitInfo, runDirName, upstreamGone } from "../logic.mjs";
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
  if (render) render(detail, item, ctx);
  else if (ctx.rowActions) ctx.rowActions(detail, item.candidate);
  stampActionKeys(detail, item.candidate.key);   // A-7：渲染之后打稳定键——登记的渲染器与 rowActions 兜底两个分支都盖到
  return undefined;
}

// A-7 稳定导航键（design-v2 §21 补充 A-7）：展开区 / 行上动作按钮的 navKey 用候选键做前缀（row-action:<key>:<i>），
// 重绘后 paint 的 navKey 焦点复位（P1-2 恢复块）能按同键找回元素。分派层生成，卡片函数不动；
// 只给还没有 navKey 的按钮 / 下拉 / 输入框赋号（行标题 row-title: 与勾选框 row-check: 不动），paint 的 assignNavKeys 用 ??= 不会再覆盖。
export function stampActionKeys(rootEl, key) {
  let i = 0;
  const stamp = (n) => {
    for (const b of n.children ?? []) {
      const tag = String(b.tagName).toUpperCase();
      if ((tag === "BUTTON" || tag === "SELECT" || tag === "INPUT") && !b.dataset.navKey) b.dataset.navKey = "row-action:" + key + ":" + i++;
      stamp(b);
    }
  };
  stamp(rootEl);
}

// 折叠行上的补充（不改 candidateRow.mjs）：同样按 kind 登记。
const ROW_DECORATORS = {};
export function decorateNextRow(rowEl, item, ctx) {
  ROW_DECORATORS[item.kind]?.(rowEl, item, ctx);
  stampActionKeys(rowEl, item.candidate.key);   // A-7：行上的补充（发版标记）也打稳定键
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
  // A-7（design-v2 §21 补充 D44）：announce 是结果句；播报放在重绘之后——重绘会重建朗读区，在 fn 里播会被抹掉。reload:false 的动作也播报。
  return async (fn, { reload = true, announce = null } = {}) => {   // reload:false 留给「结果就地一句」的动作（先放着、不做、记下）
    try {
      await fn();
      if (reload) await ctx.view.reload();
      if (announce) ctx.announce?.(announce);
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
  if (upstreamGone(item.candidate)) {
    // 上游已关闭：这次执行没有放行的意义，只给取消执行——引擎把执行标成已取消、候选回已分诊，下次刷新被回收进先不做的。
    detail.append(el("span", "chip nxgone", t("sessions.badgeGone")));
    const only = el("div", "nxacts");
    only.append(btn(t("actions.cancelRun"), () => go(() => api.runCancel(r.id, "user"), { announce: t("announce.cancel") })));
    detail.append(only);
    return;
  }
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
  // C Task 7（design-v2 §21 C-3/C-4）：三问——改了什么 / 怎么验的 / 可以这样试；上次驳回回显；按钮下后果句
  const stats = r.nodeStatuses ?? [];
  // P-25：取闸门之前最后一个「带收尾行」的 agent 节点（DEVFLOW_LITE 的 implement 晚于 design、早于评审）；都没有收尾行时退回最后一个有文字的 agent 节点
  const agentsWith = stats.filter((n) => n.type === "agent" && n.lastText);
  const buildNode = [...agentsWith].reverse().find((n) => /^可以这样试：/m.test(String(n.lastText))) ?? agentsWith.at(-1) ?? null;
  const lastText = String(buildNode?.lastText ?? "");
  if (lastText) line(detail, "nxline", lastText.split("\n").filter((l) => !/^可以这样试：/.test(l)).join(" "));
  const tryLine = lastText.split("\n").find((l) => /^可以这样试：/.test(l));
  if (tryLine) line(detail, "nxline nxtry", tryLine);
  const verifyNode = stats.find((n) => n.id === "verify") ?? null;
  if (verifyNode && ["succeeded", "failed"].includes(verifyNode.status)) {
    const passed = verifyNode.status === "succeeded";
    const testLine = el("div", "nxline nxtest");
    testLine.append(el("span", null, t("next.card.howTested").replace("{result}", passed ? t("next.card.testPassed") : t("next.card.testFailed"))));
    const testOut = el("details", "nxtestout");
    testOut.append(el("summary", null, t("next.card.testOutput")));
    testOut.append(el("code", null, (verifyNode.artifacts ?? []).join("\n").slice(0, 800) || "—"));
    testLine.append(testOut);
    detail.append(testLine);
  }
  const diffNode = stats.find((n) => n.id === "diff-stat") ?? null;
  if (diffNode) {
    const files = String((diffNode.artifacts ?? []).join("\n")).split("\n---\n")[0].split("\n").filter((l) => l.trim());   // P-43：数量按行计（投影侧 diff-stat 首条放宽到 4000）
    const filesWrap = el("div", "nxline nxfiles");
    filesWrap.append(el("span", null, t("next.card.changedFiles") + " · " + files.length));
    const list = el("details", "nxfilelist");
    list.append(el("summary", null, t("next.card.changedFiles")));
    list.append(el("code", null, files.join("\n").slice(0, 4000)));
    filesWrap.append(list);
    detail.append(filesWrap);
  }
  if (r.rejectNote) line(detail, "nxline nxreject", t("next.card.lastReject").replace("{note}", r.rejectNote));
  line(detail, "nxline nxgateeffect", t("next.card.gateEffect"));
  const note = el("input", "nxnote");
  note.type = "text";
  note.placeholder = t("review.notePlaceholder");
  detail.append(note);
  const acts = el("div", "nxacts");
  const rejectBtn = btn(t("review.rejectBtn"), () => go(() => api.runGate(r.id, r.waitingGate, "reject", note.value ?? ""), { announce: t("announce.reject") }));
  // P-28/D27：要改必须写一句——备注为空时按钮不可点（路由 / 引擎同样拦截，三层防御）
  const syncReject = () => { rejectBtn.disabled = !String(note.value ?? "").trim(); };
  note.oninput = syncReject; syncReject();
  acts.append(
    btn(t("review.passBtn"), () => go(() => api.runGate(r.id, r.waitingGate, "pass", note.value ?? ""), { announce: t("announce.pass") })),
    rejectBtn,
    btn(t("actions.cancelRun"), () => go(() => api.runCancel(r.id, "user"), { announce: t("announce.cancel") })),
  );
  detail.append(acts);
}

// ── 等你看（二）：失败区 ──
// 搬自 review.mjs 的 failed 分区：错误原文 + 每个失败节点一个「重试该节点」+「取消执行」，A1 照现状搬（新文案是之后 C 那份的事）。
// 对已失败的执行点「取消执行」有意义：引擎把这次执行标成已取消，阶段回到可再次开工的已分诊（engine.cancelRun → syncStage）。
function renderFailedDetail(detail, item, ctx) {
  const { t, api } = ctx;
  const r = item.run;
  const c = item.candidate;
  const go = rowAct(detail, ctx);
  // C Task 6（design-v2 §21 C-1/C-5）：错误行=码翻人话；原文进「更多」细节（P-40：script-failed 按节点区分文案）
  const raw = (r.errorDetail ?? null) ?? (r.error ?? null);
  let human = r.error ? (errorText(r.error, t) ?? t("errors.generic")) : t("errors.generic");
  if (r.error === "script-failed") {
    const bad = (r.failedNodeIds ?? [])[0] ?? "";
    const name = (r.nodeStatuses ?? []).find((n) => n.id === bad)?.name ?? bad;
    human = /^(verify|test)$/.test(bad) ? t("errors.codes.script-failed") : t("next.fail.scriptOther").replace("{node}", name || bad);
  }
  line(detail, "nxline nxerrtext", human).style.color = "color-mix(in srgb,#d1242f 85%,currentColor)";
  const rawText = String(raw ?? "") !== String(r.error ?? "") ? String(raw ?? "") : (r.nodeStatuses ?? []).map((n) => n.errorDetail ?? n.error).filter(Boolean).join("\n");
  let more = null;
  if (rawText) {
    more = el("details", "nxmore");
    more.append(el("summary", null, t("actions.more")));
    more.append(el("code", "nxerrdetail", String(rawText).slice(0, 800)));
    detail.append(more);
  }
  // 三按钮（O20）：额度/限流→晚点再试；次数用完→归已分诊再从头新开（不让主人看到「次数已用完」）；上下文超长重试无用→不出再试一次，主按钮就是我来做
  const firstBad = (r.failedNodeIds ?? []).concat(r.cancelledNodeIds ?? [])[0] ?? "";
  const tryAgain = async () => {
    try { await api.runRetry(r.id, firstBad); } catch (e) {
      if (String(e?.message ?? e) === "attempt-exhausted") { await api.stage(c.key, "triaged", ""); await api.runStart(c.key, ""); return; }
      throw e;
    }
  };
  const quota = r.error === "model-quota" || r.error === "model-rate-limited";
  const mine = async () => { await api.runDismiss(c.key, r.id); await ctx.startWork?.(c, { t, view: ctx.view, lang: ctx.lang ?? "zh-CN" }); };   // P-24：dismiss（执行留档）→ 开工会话
  const acts = el("div", "nxacts");
  if (r.error !== "model-context-overflow") acts.append(btn(quota ? t("next.fail.retryLater") : t("next.fail.retry"), () => go(tryAgain, { announce: t("announce.retry") })));   // A2 D44：操作结果进朗读区
  acts.append(btn(t("next.fail.mine"), () => go(mine, { announce: t("announce.done") })));
  acts.append(btn(t("next.fail.drop"), () => go(async () => {
    await api.runDismiss(c.key, r.id);
    await api.stage(c.key, "closed", "");   // P-23：归 closed（不做）；closed 不因新回复回「等你定」
    const outcome = el("div", "nxoutcome");
    outcome.append(el("span", null, t("next.fail.dropped")));
    outcome.append(btn(t("next.card.undo"), () => go(async () => { await api.stage(c.key, "triaged", ""); }, { announce: t("announce.undo") })));   // 撤销：回已分诊并重载
    detail.insertBefore(outcome, acts);
    acts.remove();
    more?.remove();
  }, { reload: false, announce: t("announce.drop") })));
  detail.append(acts);
}

// 折叠行上的一句状态：追加在行尾（candidateRow.mjs 不动）。
const appendStatus = (rowEl, text) => {
  if (text) rowEl.append(el("span", "chip nxstatus", text));
};
ROW_DECORATORS.decide = (rowEl, item, ctx) => {
  if (item.run?.cancelReason === "blocked-by-gate") appendStatus(rowEl, ctx.t("next.stopped.row"));   // C Task 6（C-2）
};
ROW_DECORATORS.gate = (rowEl, item, ctx) => {

  if (upstreamGone(item.candidate)) { appendStatus(rowEl, ctx.t("sessions.badgeGone")); return; }   // 上游已关闭：行尾不写「待你放行」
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
  acts.append(btn(t("next.stop"), () => go(() => api.runCancel(r.id, "user"), { announce: t("announce.cancel") })));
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
    btn(t("next.deliver"), () => go(() => api.workDeliver(c.key, ""), { announce: t("announce.deliver") })),
    btn(t("next.wontDo"), () => go(async () => { await api.workEnd(c.key); await api.stage(c.key, "held", ""); }, { announce: t("announce.drop") })),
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
      ctx.announce?.(ctx.t("announce.release"));
    } catch (e) {
      mark.textContent = errorText(e, t) ?? (t("errors.actionFailed") + " (" + (e?.message ?? e) + ")");
      mark.classList.add("is-error");
    }
  });
  mark.className = "nxrelease";
  rowEl.append(mark);
};


// ── 等你定：展开区三块——它的理由、你定、更多（design-v2 §21 D11、D18） ──
// Task 13 立起函数但不登记；Task 14 补上「开始 │ … ▾」与目录行之后才登记进 DETAIL_RENDERERS.decide（先立后破）。
// 这里的 api 是 workbench.mjs 注入的那个 seam；lang 给人工推翻用。

const sel = (pairs, value) => {
  const s = el("select");
  for (const [v, text] of pairs) { const o = el("option", null, text); o.value = v; s.append(o); }
  s.value = value;
  return s;
};
const copy = (obj) => navigator.clipboard?.writeText(JSON.stringify(obj, null, 2)).catch(() => {});

// 建议对应的那个决定词（与行上那句人话同一套词）：start 该做、hold 与等反馈 先放着、close 不用做。
// 键都写成静态字面量：i18n 守护只认括号里直接一个字面量的写法，条件表达式里的键它查不到，写错了也不红。
const decisionWords = (verb, t) => (verb === "hold"
  ? { label: t("next.card.held"), word: t("next.say.hold") }
  : { label: t("next.card.dropped"), word: t("next.say.close") });
const adviceWord = (triage, t) => (triage?.action === "start" ? t("next.say.start") : triage?.action === "close" ? t("next.say.close") : t("next.say.hold"));

export function renderDecideDetail(detail, item, ctx) {
  const { t, api, lang } = ctx;
  const c = item.candidate;
  const go = rowAct(detail, ctx);
  // ① 它的理由：理由在左，「在 GitHub 上看原帖」在右（地址是 candidate.url）
  const reason = el("div", "nxreason");
  reason.append(el("p", "reason", c.triage?.reason ?? t("next.say.unread")));
  if (c.url) {
    const origin = el("a", "nxorigin", t("next.card.viewOrigin"));
    origin.href = c.url;
    origin.target = "_blank";
    origin.rel = "noopener";
    reason.append(origin);
  }
  detail.append(reason);
  // ② 你定：先放着、不做。一键、无确认；结果就地一句、可撤销（D13）；与建议不同才问一句可选的为什么（D16）。
  //   先放着走现有的阶段接口，备注记下当时的评论数（watch:<n>）——之后刷新评论数变多，这条回已分诊（D14）。不做不记，不回来。
  const decideHere = (verb) => go(async () => {
    const stage = verb === "hold" ? "held" : "closed";
    const note = verb === "hold" ? "watch:" + (c.meta?.comments ?? 0) : "";
    await api.stage(c.key, stage, note);
    const outcome = el("div", "nxoutcome");
    const words = decisionWords(verb, t);
    outcome.append(el("b", null, words.label));
    outcome.append(btn(t("next.card.undo"), () => go(async () => { await api.stage(c.key, c.stage, ""); }, { announce: t("announce.undo") })));   // 撤销把阶段改回去
    if (adviceWord(c.triage, t) !== words.word) {   // 与建议不同才问（D16）
      const why = el("div", "nxwhy nxacts");
      const input = el("input");
      input.type = "text";
      input.placeholder = t("next.card.whyPlaceholder");
      why.append(el("span", null, t("next.card.why")), input, btn(t("next.card.noteWhy"), () => go(async () => {
        await api.stage(c.key, stage, [note, "why:" + input.value].filter(Boolean).join(" | "));   // 理由走同一个阶段备注留痕
        outcome.insertBefore(el("span", null, t("next.card.noted")), why);
        why.remove();
      }, { reload: false, announce: t("announce.noted") })));
      outcome.append(why);
    }
    detail.insertBefore(outcome, decide);
    decide.remove();
    // 判据 8（键盘走完「展开、先放着、撤销」焦点不丢）：focus 必须在插入文档之后调用——未连接的元素上 focus() 是 no-op，
    // 焦点会丢在 body 上。FakeElement 桩不查连接性，这一条靠真 DOM 才验得出，写实现时不要把这两行挪回插入之前。
    // 系统性焦点管理归 A2（D44），这里只保这一处不丢。
    [...outcome.children].filter((n) => String(n.tagName).toUpperCase() === "BUTTON").at(-1).focus();
  }, { reload: false, announce: verb === "hold" ? t("announce.hold") : t("announce.drop") });   // 先放着 / 不做各读各的句子
  const decide = el("div", "nxdecide nxacts");
  // 「开始 │ … ▾」与就地两问（D12、D20–D23）：开工之后这一块换成一句结果。
  // C Task 6（C-2/P-22）：被全停的执行——展开区顶部「继续」（免计次重派）
  if (item.run?.cancelReason === "blocked-by-gate") {
    const stopped = el("div", "nxline nxstopped");
    stopped.append(el("span", null, t("next.stopped.row")));
    stopped.append(btn(t("next.fail.continue"), () => go(() => api.runResume(item.run.id), { announce: t("announce.resumed") })));   // A2 D44：操作结果进朗读区
    detail.append(stopped);
  }
  const startCtl = renderStartControl(decide, { c, ctx, go, onStarted: (node) => { detail.insertBefore(node, decide); decide.remove(); } });
  decide.append(
    startCtl.split,
    btn(t("next.card.holdBtn"), () => decideHere("hold")),
    btn(t("next.card.dropBtn"), () => decideHere("drop")),
  );
  detail.append(decide, startCtl.dir, startCtl.ask);
  // ③ 更多：标题只写「更多」，里面是旧 rowActions 的三样——改它的判断、复制任务包、查看历史（D18）
  const more = el("details", "override-box nxmore");
  more.append(el("summary", null, t("actions.more")));
  const tr = c.triage ?? { validity: "medium", urgency: "P2", action: "hold", reason: "" };
  const v = sel(["high", "medium", "low"].map((x) => [x, t("validity." + x)]), tr.validity);
  const u = sel(["P0", "P1", "P2", "P3"].map((x) => [x, t("urgency." + x)]), tr.urgency);
  const actSel = sel(["start", "feedback", "close", "hold"].map((x) => [x, t("recommendedActions." + x)]), tr.action);
  const reasonInput = el("input");
  reasonInput.value = tr.reason ?? "";
  reasonInput.placeholder = t("actions.reason");
  const override = el("div", "nxacts nxoverride");
  override.append(v, u, actSel, reasonInput, btn(t("actions.override"), () => go(() => api.override({ key: c.key, validity: v.value, urgency: u.value, action: actSel.value, reason: reasonInput.value, lang }), { announce: t("announce.override") })));
  more.append(override);
  if (c.taskPackage) {
    const pack = el("div", "nxacts");
    pack.append(btn(t("actions.copyPackage"), () => copy(c.taskPackage)));
    more.append(pack);
  }
  const hist = el("details", "nxhist");
  hist.append(el("summary", null, t("next.card.history")));
  const events = [...(c.history ?? [])].slice(-8).reverse();   // 照 peek 的「最近动态」：最近 8 条，新的在前
  if (events.length === 0) hist.append(el("div", "nxline", "—"));
  for (const h of events) {
    const one = el("div", "nxhistrow");
    one.append(el("span", "nxhistat", h.at ?? ""), el("span", "chip", h.event ?? ""));
    if (h.detail) one.append(el("span", "nxhistdetail", h.detail));
    hist.append(one);
  }
  more.append(hist);
  detail.append(more);
}


// ── 「开始 │ … ▾」与就地两问（design-v2 §21 D12、D20–D23） ──
// 第一格是这一条的动作，第二格是这一次谁来做，▾ 只改这一次。全局档位是 settings.autonomy：null 还没选、me 我来做、ask 做完问我
//（这一批只有这三档）。没选时第二格写「还没选：它来做，还是你来做」，不替人默认；点「开始」就地问两个问题，答完点「开始」即开工，
// 并写「记住了，以后都这样 · 改」；「改」清掉记住的值并重新问。PR 行只有我来做（D23），不出现它来做。
// 我来做走的 startWork 是 installActions 的钩子（Task 12）：按仓库记住的目录、首次弹选择器、托管克隆、重试态 another、
// workspace-not-found 回落，全在那条路径里；这里不另写。它做完问我走 /dsh-l/run/start，建完执行重载，这一行进「在做的」。
function renderStartControl(host, { c, ctx, go, onStarted }) {
  const { t, api, lang } = ctx;
  const isPr = c.type === "pull";
  let who = null;                 // 这一次谁来做（▾ 改的）
  let asking = false;             // 就地两问开着
  let remember = false;           // 这一回答完要不要顺手记住全局档位
  let outcome = null;
  let pick;                      // 这一次的目录去向：换了目录才有（D17）
  let dirOpen = false;           // 目录行点开没有
  let dirToken = 0;              // 目录探测的回合：晚到的结果不覆盖新状态
  const dir = el("div", "nxdirline");   // 目录行：开始按钮正下方一行
  const probeCache = new Map();  // 目录探测的结果（这一次展开期间有效）：点开目录行不重复探测
  const mode = () => (isPr ? "me" : who ?? ctx.settings?.autonomy ?? null);
  const second = el("button", "nxsplit2");
  second.type = "button";
  second.disabled = isPr;         // PR 没有可改的：第二格只是一句说明
  second.onclick = () => { remember = remember || mode() === null; asking = !asking; draw(); };
  const split = el("span", "split nxsplit");
  split.append(btn(t("next.start.go"), () => begin()), second);
  const ask = el("div", "nxask");
  const begin = () => {
    if (mode() === null) { remember = true; asking = true; draw(); return; }   // 没选档位：先问
    if (asking) { asking = false; draw(); return; }                            // 问着的时候再点「开始」：收起
    return startNow(mode());
  };
  const startNow = async (m) => {
    if (m === "ask") return go(async () => { await api.runStart(c.key, ""); await finish(m); }, { announce: t("announce.done") });   // 建完执行重载
    const r = await ctx.startWork(c, { t, view: ctx.view, lang, pick });                            // 选择器被取消返回 undefined：什么都不做
    if (r === undefined) return;
    if (r?.ok && r.sessionId) {
      if (!r.reused && !ctx.openWorkSession?.(r.sessionId)) chip(host, t("work.openPending"));
      await finish(m);
    } else if (r?.error) {
      const human = errorText(r.error, t);
      chip(host, t("work.startFailed") + (human ? "：" + human : " (" + r.error + ")"), true);
    }
  };
  // 开工之后：这一块换成一句结果。没选过档位的，顺手把档位记住并写「记住了，以后都这样 · 改」。
  const finish = async (m) => {
    asking = false;
    const done = el("div", "nxoutcome nxacts");
    done.append(el("b", null, t("next.start.started")));
    if (remember && !isPr) {
      remember = false;
      try {
        await api.putSettings({ autonomy: m });
        done.append(el("span", null, t("next.start.remembered")), btn(t("next.start.change"), forget));
      } catch (e) {
        chip(done, errorText(e, t) ?? (t("errors.actionFailed") + " (" + (e?.message ?? e) + ")"), true);
      }
    }
    outcome = done;
    onStarted(done);
    draw();
  };
  const forget = async () => {   // 改：清掉记住的值，重新问
    try {
      await api.putSettings({ autonomy: null });
    } catch (e) {
      chip(outcome ?? ask, errorText(e, t) ?? (t("errors.actionFailed") + " (" + (e?.message ?? e) + ")"), true);
      return;
    }
    who = null;
    outcome?.remove();
    outcome = null;
    remember = true;
    asking = true;
    draw();
  };
  // 目录行（D17）：开始按钮正下方一行，可点。它做完问我 → 独立拷贝，点开才出完整路径；我来做 → 你的目录，目录名加重，
  // 重名（两个监看仓的仓名一样）时直接出完整路径，点开是完整路径加「换个目录」。还没选、找不到了升级成带底色的块，
  // 点了沿用现有的选目录流程；不管它就点「开始」，仍由 startWork 那条路径兜底（首次弹选择器、目录没了回落）。
  const drawDir = () => {
    dir.innerHTML = "";
    const m = mode();
    if (outcome || m === null) return;
    if (m === "ask") {
      dir.append(dirLine([el("span", null, t("next.dir.copy"))], () => { dirOpen = !dirOpen; drawDir(); }));
      if (dirOpen) dir.append(el("code", "nxdirfull", (ctx.paths?.workspacesDir ?? "…/workspaces") + "/" + runDirName(c.key)));
      return;
    }
    const where = pick !== undefined ? pick : ctx.settings?.workDirs?.[c.repo];
    if (where === undefined) { dir.append(warnBox(t("next.dir.unset"), t("next.dir.unsetNote"))); return; }
    if (where === "managed") { dir.append(dirLine([el("span", null, t("next.dir.managed"))], () => {})); return; }
    if (where === null) { dir.append(dirLine([el("span", null, t("next.dir.local"))], () => {})); return; }
    if (probeCache.has(where)) { drawPlace(probeCache.get(where)); return; }
    const token = ++dirToken;
    api.workspaceStatus(where)
      .then((st) => { if (token !== dirToken) return; probeCache.set(where, st?.exists === true); dir.innerHTML = ""; drawPlace(probeCache.get(where)); })
      .catch(() => { if (token !== dirToken) return; probeCache.set(where, false); dir.innerHTML = ""; drawPlace(false); });
  };
  const drawPlace = (exists) => {
    if (outcome || mode() === null) return;
    const where = pick !== undefined ? pick : ctx.settings?.workDirs?.[c.repo];
    const sameName = (ctx.repos ?? []).filter((r) => r.split("/").pop() === c.repo.split("/").pop()).length > 1;
    if (typeof where !== "string" || !exists) { dir.append(warnBox(t("next.dir.gone"), t("next.dir.goneNote"))); return; }
    const full = where.replace(/\/+$/, "");
    const name = sameName ? full : full.split("/").pop();
    const [pre, post] = t("next.dir.in").split("{name}");
    dir.append(dirLine([el("span", null, pre), el("b", null, name), el("span", null, post)], () => { dirOpen = !dirOpen; drawDir(); }));
    if (dirOpen) {
      const opened = el("div", "nxdiropen");
      opened.append(el("code", "nxdirfull", full), btn(t("next.dir.change"), choose));
      dir.append(opened);
    }
  };
  const dirLine = (parts, onClick) => {
    const b = el("button", "nxdir");
    b.type = "button";
    b.append(...parts);
    b.onclick = onClick;
    return b;
  };
  const warnBox = (title, note) => {
    const b = el("button", "nxdirbox is-warn");
    b.type = "button";
    b.append(el("b", null, title), el("span", null, note));
    b.onclick = choose;
    return b;
  };
  const choose = async () => {   // 换目录：沿用现有的选目录流程；取消不改
    const chosen = await ctx.pickDir(c, { t, view: ctx.view });
    if (chosen === undefined) return;
    pick = chosen;
    dirOpen = false;
    drawDir();
  };
  const draw = () => {
    const m = mode();
    second.textContent = isPr ? t("next.start.prOnly")
      : (m === "me" ? t("next.start.meShort") : m === "ask" ? t("next.start.askShort") : t("next.start.unset")) + (m === null ? "" : " ▾");   // 没选的那句自带 ›，不再叠 ▾
    second.setAttribute("aria-expanded", String(asking));
    ask.innerHTML = "";
    drawDir();
    if (!asking) return;
    const q1 = el("div", "nxq");
    q1.append(el("span", "optl", t("next.start.who")));
    const radios = el("span", "radios");
    if (!isPr) radios.append(radioFor("ask"));
    radios.append(radioFor("me"));
    q1.append(radios);
    ask.append(q1);
    if (!isPr) {   // 做到哪一步：只有它来做时出现；这一批只有「做完问我」
      const q2 = el("div", "nxq");
      q2.append(el("span", "optl", t("next.start.howFar")));
      const seg = el("fieldset", "seg");
      const one = el("label");
      const input = el("input");
      input.type = "radio";
      input.name = "how-" + c.key;
      input.checked = true;
      one.append(input, el("span", null, t("next.start.ask")));
      seg.append(one);
      q2.append(seg);
      ask.append(q2, el("p", "oseq", t("next.start.askNote")));
    }
    ask.append(btn(t("next.start.go"), () => startNow(mode())));   // 答完在这里点开始
  };
  const radioFor = (value) => {
    const label = el("label", "radio");
    const input = el("input");
    input.type = "radio";
    input.name = "who-" + c.key;
    input.value = value;
    input.onchange = () => {
      who = value;
      if (!remember) asking = false;   // ▾ 改的：选完就收起；没选档位那一路要等人点开始
      draw();
    };
    label.append(input, el("span", null, value === "ask" ? t("next.start.it") : t("next.start.me")));
    return label;
  };
  draw();
  return { split, ask, dir };
}

DETAIL_RENDERERS.decide = renderDecideDetail;   // 登记：等你定的行从此走新的展开区，不再走旧 rowActions
