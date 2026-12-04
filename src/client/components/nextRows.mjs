import { errorText, formatDuration, formatRelative, upstreamGone } from "../logic.mjs";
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
  // 组头（2026-12-04 分区改版）：点 + 组名 + 计数胶囊，开组（h3）与折叠组（summary）共用同一块 nxghead——
  // 吸顶成带的样式在 workbench.mjs 的 CSS 层统一，这里只管结构。textContent 由「组名」「计数」两段组成。
  const groupHead = (g) => {
    const head = el("span", "nxghead");
    head.append(
      stateDotEl(GROUP_STATE[g.id], t),
      el("span", "nxglabel", nextGroupLabel(g.id, t)),
      el("span", "nxgcount", String(g.items.length)),
    );
    return head;
  };
  const renderItems = (host, items) => {
    for (const item of items) {
      const rowEl = renderRow(host, item.candidate, t, { ...row(item), actions: detail(item) });
      decorate?.(rowEl, item);
    }
  };
  for (const g of groups) {
    if (g.items.length === 0) continue;   // 空组不画标题
    if (FOLDED.has(g.id)) {
      const fold = el("details", "nxfold");
      fold.dataset.group = g.id;
      const sum = el("summary");
      sum.append(groupHead(g));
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
    h3.append(groupHead(g));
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
  stampActionKeys(rowEl, item.candidate.key);   // A-7：行上的补充也打稳定键
}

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
    btn(t("next.wontDo"), () => go(async () => { await api.workEnd(c.key); await api.stage(c.key, "held", ""); }, { announce: t("announce.drop") })),
  );
  more.append(moreActs);
  detail.append(acts, more);
}

DETAIL_RENDERERS.session = renderSessionDetail;

// 「确认已发版」不再是一张卡：已交付且还没确认发版的行，行尾一枚可点的标记，点了走 /dsh-l/release/confirm（路由不变）；
// 已确认的换成一枚不可点的「已发版」。行是折叠的、没有展开区可放错误行，所以失败把人话写回标记本身。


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
  // 「开始」（D66）：开工之后这一块换成一句结果。
  const holdBtn = btn(t("next.card.holdBtn"), () => decideHere("hold"));
  const dropBtn = btn(t("next.card.dropBtn"), () => decideHere("drop"));
  const startCtl = renderStartControl(decide, { c, ctx, onStarted: (node) => { detail.insertBefore(node, decide); decide.remove(); }, holdBtn, dropBtn });
  decide.append(startCtl.split);
  detail.append(decide, startCtl.dir);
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


// ── 「开始」与目录行（design-v2 §22 D66：做完问我与档位选择器撤下，只剩我来做；「它做」随 G 带着 PR 回来）──
// 点开始 = 我来做，走 installActions 的钩子 ctx.startWork（Task 12）：按仓库记住的目录、首次弹选择器、托管克隆、
// 重试态 another、workspace-not-found 回落，全在那条路径里；这里不另写。settings.autonomy 键留在 store（D76），界面不再读写。
function renderStartControl(host, { c, ctx, onStarted, holdBtn, dropBtn }) {
  const { t, api, lang } = ctx;
  let outcome = null;
  let pick;                      // 这一次的目录去向：换了目录才有（D17）
  const isItDoable = c.type === "issue" && c.stage === "triaged";   // D88：只有 triaged issue 可「它做」
  let dirOpen = false;           // 目录行点开没有
  let dirToken = 0;              // 目录探测的回合：晚到的结果不覆盖新状态
  const dir = el("div", "nxdirline");   // 目录行：开始按钮正下方一行
  const probeCache = new Map();  // 目录探测的结果（这一次展开期间有效）：点开目录行不重复探测
  const split = el("span", "split nxsplit");
  let picked = null;             // 开工选项（议题一）：null=未展开 / "menu"=选项展开 / "human"=HITL / "auto"=HOTL
  const drawButtons = () => {
    split.innerHTML = "";
    if (!picked) {
      split.append(btn(t("next.start.go"), () => { picked = "menu"; draw(); }));
      if (holdBtn) split.append(holdBtn);
      if (dropBtn) split.append(dropBtn);
    } else if (picked === "menu") {
      // 主人草图（2026-12-03 第 2 轮验收）：两枚同款描边按钮竖排（全称带 Human In/On The Loop），撤销独立按钮右侧居中；
      // 一次只做一个决定：先放着/不做在菜单态整行让位。
      const menu = el("div", "nxstartmenu");
      const col = el("div", "nxstartcol");
      const mkOpt = (titleKey, subKey, fn) => {   // 三段结构：标题段定宽右对齐 → 上下两个 · 精确对齐（主人草图精修）
        const b = el("button");
        b.type = "button";
        b.append(el("b", "nxoptt", t(titleKey)), el("span", "nxdot", "·"), el("span", null, t(subKey)));
        b.onclick = withPending(b, fn);
        return b;
      };
      col.append(mkOpt("next.start.humanT", "next.start.humanS", async () => {
        picked = "human"; draw();
        // 议题一规格：手动开始弹出选择目录的窗口（相关条件在弹窗内——记住的目录/托管/本地/换个目录）；取消不开工
        const chosen = await ctx.pickDir?.(c, { t, view: ctx.view });
        if (chosen === undefined) { picked = null; drawButtons(); return; }
        pick = chosen; draw(); begin();
      }));
      if (isItDoable) col.append(mkOpt("next.start.autoT", "next.start.autoS", () => { picked = "auto"; draw(); doIt(); }));   // HOTL：实话屏门控在 doIt 内
      const cancel = btn(t("next.start.cancel"), () => { picked = null; drawButtons(); });
      menu.append(col, cancel);
      split.append(menu);
    }
    // picked==="human"/"auto"：按钮区清空——结果由 outcome/chip 接管
  };
  const begin = async () => {
    const r = await ctx.startWork(c, { t, view: ctx.view, lang, pick });   // 选择器被取消返回 undefined：什么都不做
    if (r === undefined) return;
    if (r?.ok && r.sessionId) {
      if (!r.reused && !ctx.openWorkSession?.(r.sessionId)) chip(host, t("work.openPending"));
      finish();
    } else if (r?.error) {
      const human = errorText(r.error, t);
      chip(host, t("work.startFailed") + (human ? "：" + human : " (" + r.error + ")"), true);
    }
  };
  // 「它做」（§23 D80/D90）：实话屏一次 → run/start；无人值守到草稿 PR。响应 noCi → 就地一句话（D83 软核对）。
  const doIt = async () => {
    if (!ctx.settings?.agentTruthAcked) {
      // 必须把 view（含 shadow）传给实话屏：否则弹层兜底挂到 document（shadow 外无样式不可见），
      // finished 永不 resolve → doIt 无声挂起 →「它做」点了没反应（2026-12-03 首次试跑实录，评审章程外的真实用户回报）。
      const ok = await ctx.showTruthScreen?.(ctx.view);
      if (!ok) return;   // 关掉 = 不开工
    }
    const r = await api.runStart(c.key);
    if (r?.ok) {
      const done = el("div", "nxoutcome nxacts");
      done.append(el("b", null, r.queued ? t("it.queuedStart") : t("it.started")));   // 议题二：排队开工播「已排队」不冒充已开工（评审 Q-EX-3⑤）
      if (r.noCi) done.append(el("span", "chip muted", t("it.noci")));
      outcome = done;
      onStarted(done);
      ctx.announce?.(r.queued ? t("it.queuedStart") : t("it.started"));   // 议题二：排队播「已排队」（评审 R2-B）
      draw();
    } else {
      chip(host, t("work.startFailed") + " (" + (r?.error ?? "?") + ")", true);
    }
  };
  // 开工之后：这一块换成一句结果；结果进朗读区（D44）。不重绘：会话在侧栏打开与这里并行，旧「我来做」路径就不重绘，保持。
  const finish = () => {
    const done = el("div", "nxoutcome nxacts");
    done.append(el("b", null, t("next.start.started")));
    outcome = done;
    onStarted(done);
    ctx.announce?.(t("announce.done"));
    draw();
  };
  // 目录行（D17）：开始按钮正下方一行，可点。我来做 → 你的目录，目录名加重，重名（两个监看仓的仓名一样）时直接出完整路径，
  // 点开是完整路径加「换个目录」。还没选、找不到了升级成带底色的块，点了沿用现有的选目录流程；
  // 不管它就点「开始」，仍由 startWork 那条路径兜底（首次弹选择器、目录没了回落）。
  const drawDir = () => {
    dir.innerHTML = "";
    if (outcome) return;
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
    if (outcome) return;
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
    drawButtons();
    if (picked === "human") drawDir(); else dir.innerHTML = "";   // 目录行只属于「我来做」（议题一）
  };
  draw();
  return { split, dir };
}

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

function renderFailedDetail(detail, item, ctx) {
  const { t, api } = ctx;
  const r = item.run;
  const c = item.candidate;
  const go = rowAct(detail, ctx);
  // C Task 6（design-v2 §21 C-1/C-5）：错误行=码翻人话；原文进「更多」细节（P-40：script-failed 按节点区分文案）
  // 直线形状（§23）：码在 r.error；原文 = run.ci.log（CI 失败日志）优先，回落 error 本身
  const raw = r.ci?.log ?? r.error ?? null;
  let human = r.error ? (errorText(r.error, t) ?? t("errors.generic")) : t("errors.generic");
  line(detail, "nxline nxerrtext", human).style.color = "color-mix(in srgb,#d1242f 85%,currentColor)";
  const rawText = raw !== r.error ? raw : null;
  let more = null;
  if (rawText) {
    more = el("details", "nxmore");
    more.append(el("summary", null, t("actions.more")));
    more.append(el("code", "nxerrdetail", String(rawText).slice(0, 800)));
    detail.append(more);
  }
  // 三按钮（O20）：额度/限流→晚点再试；次数用完→归已分诊再从头新开（不让主人看到「次数已用完」）；上下文超长重试无用→不出再试一次，主按钮就是我来做
  const tryAgain = async () => { await api.runRetry(r.id); };   // D84：断点续跑（复用分支/PR，round 重置至多一轮）
  const quota = r.error === "model-quota" || r.error === "model-rate-limited";
  const mine = async () => { await api.runCancel(r.id, "handover", "held"); await ctx.startWork?.(c, { t, view: ctx.view, lang: ctx.lang ?? "zh-CN" }); };   // D84：先收掉直线再开工ss（执行留档）→ 开工会话
  const acts = el("div", "nxacts");
  if (r.error !== "model-context-overflow") acts.append(btn(quota ? t("next.fail.retryLater") : t("next.fail.retry"), () => go(tryAgain, { announce: t("announce.retry") })));   // A2 D44：操作结果进朗读区
  acts.append(btn(t("next.fail.mine"), () => go(mine, { announce: t("announce.done") })));
  acts.append(btn(t("next.fail.drop"), () => go(async () => {
    await api.runCancel(r.id, "drop", "closed");   // D84：不要了 = stop 终态 closed（关 PR 删分支）；closed 不因新回复回「等你定」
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
ROW_DECORATORS.decide = (rowEl, item, ctx) => {};   // D78：等你定行无附加状态
ROW_DECORATORS.failed = (rowEl, item, ctx) => {
  appendStatus(rowEl, ctx.t("run.status.failed") + (item.run.error ? " · " + String(item.run.error).slice(0, 80) : ""));
};


DETAIL_RENDERERS.failed = renderFailedDetail;

// ── 在做的（一）：它在做 ──
// 进度一句取自 run 摘要的在途节点（currentNodeIds，按模板节点名显示）；克隆中还没有在途节点，沿用「工作区克隆中」。
// 会话入口沿用清单行原有的做法：按候选汇总全部执行（新→旧）的会话，逐个「打开 · 节点名」。
export function progressText(run, t) {
  if (run?.status === "queued") return t("it.queuedLine");   // 议题二：排队中（位次省略——FIFO 顺序由组内 startedAt 排序呈现）
  if (run?.rounds !== undefined) return run.rounds > 1 ? t("next.progressRounds").replace("{n}", String(run.rounds)) : t("next.progressWorking");   // 直线形状（§23）；文案走词典（曾硬编码中文——英文用户看到中文）
  const names = (run?.currentNodeIds ?? []).map((id) => run.nodeStatuses?.find((n) => n.id === id)?.name ?? id);
  if (names.length === 0) return run?.status === "running" ? t("run.workspaceCloning") : "";
  return t("next.progress").replace("{nodes}", names.join(" / "));
}

const chip = (host, text) => {
  host.append(el("span", "chip", text));
};

function renderRunDetail(detail, item, ctx) {
  const { t, api } = ctx;
  const r = item.run ?? {};
  line(detail, "nxline", progressText(r, t));
  const acts = el("div", "nxacts");
  acts.append(btn(t("next.stop"), () => go2(detail, ctx, () => api.runCancel(r.id, "user"), t("announce.cancel"))));
  detail.append(acts);
}
function go2(detail, ctx, fn, announce) {
  const errLine = el("small", "rowerr");
  errLine.style.cssText = "color:color-mix(in srgb,#d1242f 85%,currentColor);font-size:12px;display:none";
  detail.prepend(errLine);
  return (async () => {
    try { await fn(); ctx.view.reload(); ctx.announce?.(announce); }
    catch (e) { errLine.style.display = "block"; errLine.textContent = errorText(e?.message, ctx.t) ?? (ctx.t("errors.actionFailed") + " (" + (e?.message ?? e) + ")"); }
  })();
}

// ── 等你看（review）：草稿 PR 开好——链接 · CI 徽标 · 一句提示；转正式 / 关闭都在 GitHub 上做（D69）──
function renderReviewDetail(detail, item, ctx) {
  const { t } = ctx;
  const run = item.run ?? {};
  const line = el("div", "nxline");
  const prLink = el("a", "nxorigin", "PR #" + (run.pr?.number ?? "?") + " · " + t("review.openPr"));
  prLink.href = run.pr?.url ?? "#";
  prLink.target = "_blank";
  prLink.rel = "noopener";
  line.append(prLink);
  const ciText = { success: t("ci.ok"), failure: t("ci.bad"), pending: t("ci.wait"), none: t("ci.none"), error: t("ci.bad"), stopped: t("ci.wait"), timeout: t("ci.wait") }[run.ci?.state] ?? t("ci.wait");   // 顶层 ci 组
  line.append(el("span", "chip", "CI " + ciText));
  detail.append(line);
  if (run.ci?.log) {
    const details = el("details", "nxmore");
    details.append(el("summary", null, t("ci.logMore")));
    details.append(el("code", "nxerrdetail", String(run.ci.log).slice(0, 4000)));
    detail.append(details);
  }
  detail.append(el("p", "nxline", t("review.hintGitHub")));
}

DETAIL_RENDERERS.run = renderRunDetail;
DETAIL_RENDERERS.review = renderReviewDetail;

ROW_DECORATORS.run = (rowEl, item, ctx) => {
  appendStatus(rowEl, progressText(item.run, ctx.t));   // 直线：轮次进度句
};
ROW_DECORATORS.session = (rowEl, item, ctx) => {
  const ago = item.candidate.work?.createdAt ? formatRelative(Date.parse(item.candidate.work.createdAt), ctx.nowMs) : "";
  appendStatus(rowEl, ago ? ctx.t("next.openedAgo").replace("{t}", ago) : "");
};
ROW_DECORATORS.review = (rowEl, item, ctx) => {
  const run = item.run ?? {};
  const ci = { success: "✓", failure: "✗", pending: "…", none: "—", error: "✗", stopped: "…", timeout: "…" }[run.ci?.state] ?? "…";
  appendStatus(rowEl, ctx.t("next.review.row").replace("{n}", run.pr?.number ?? "?").replace("{ci}", ci));
};

DETAIL_RENDERERS.decide = renderDecideDetail;   // 登记：等你定的行从此走新的展开区，不再走旧 rowActions
