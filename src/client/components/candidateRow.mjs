import { candidateState, formatAge } from "../logic.mjs";
import { stateDotEl } from "./stateDot.mjs";

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
};

// 行内元数据脚注（P0-6）：年龄/评论/反应/PR 草稿，至少一段在场才渲染（返回 null = 不出脚注行）。
// 看板卡（kanban.mjs）复用同一实现，禁止两处各写一份（计划 Task 4 接口契约）。
export function metaFootnote(candidate, t) {
  const segs = [];
  const age = formatAge(candidate?.meta?.ageDays);
  if (age) segs.push(age);
  const comments = candidate?.meta?.comments;
  if (comments !== null && comments !== undefined) segs.push("💬" + comments);
  const reactions = candidate?.meta?.reactionsTotal;
  if (reactions !== null && reactions !== undefined) segs.push("▲" + reactions);
  if (candidate?.type === "pull" && candidate?.pull?.draft) segs.push(t("candidate.draft"));
  // 交付标记（design-v2 §20 第 30 条）：引擎开的 PR 记在来源候选上——「PR #n · 待合并 / 已合并」，链到该 PR。
  const d = candidate?.delivery;
  const hasPr = Boolean(d?.prNumber);
  if (segs.length === 0 && !hasPr) return null;
  const foot = el("span", "rowmeta");
  if (segs.length > 0) foot.append(el("span", null, segs.join(" · ")));   // 文本放进子节点：第二行后面还要接一句人话（D9），行元素保持纯子节点
  if (hasPr) {
    const link = document.createElement("a");   // 变量名避开 a（design-lint 的 seam 遮蔽规则）
    link.href = String(d.prUrl ?? "#");
    link.target = "_blank";
    link.rel = "noopener";
    link.textContent = (segs.length ? " · " : "") + "PR #" + d.prNumber + " · " + (d.merged ? t("delivery.merged") : d.closed ? t("delivery.closed") : t("delivery.pending"));
    foot.append(link);
  }
  return foot;
}

export function renderRow(container, candidate, t, { expanded = false, onToggle, actions, run = null, seen = false, selectable = false, selected = false, onToggleSelect = null, onCheckboxEl = null } = {}) {
  const row = el("div", "row" + (expanded ? " rowActive" : ""));   // rowActive 仅 coarse 层着色（桌面红线）
  row.dataset.key = candidate.key;   // P2-6：Peek/j-K 游标定位的数据键
  row.append(stateDotEl(candidateState({ candidate, run, seen }), t));   // P0-2：六态点在行首
  if (selectable) {
    // P1-7：多选复选框（插入位钉死：六态点之后、type badge 之前——rev-plan S9）
    const chk = el("button", "rowcheck");
    chk.type = "button";
    chk.setAttribute("role", "checkbox");
    chk.setAttribute("aria-checked", String(!!selected));
    chk.setAttribute("aria-label", candidate.key);
    chk.dataset.key = candidate.key;
    chk.dataset.navKey = "row-check:" + candidate.key;   // P2 Task 1（S1）：候选键派生 navKey
    chk.onclick = () => onToggleSelect?.(candidate.key);
    onCheckboxEl?.(chk);
    row.append(chk);
  }
  row.append(el("span", "badge " + candidate.type, candidate.type === "pull" ? "PR" : "Issue"));
  const title = el("button", "title", candidate.repo + "#" + candidate.number + "  " + candidate.title);
  title.type = "button";
  title.setAttribute("aria-expanded", String(expanded));
  title.dataset.navKey = "row-title:" + candidate.key;   // P2 Task 1（S1）：候选键派生 navKey（assignNavKeys ??= 保留）
  const foot = metaFootnote(candidate, t) ?? el("span", "rowmeta");
  if (foot.children.length > 0) foot.append(el("span", null, " · "));
  foot.append(el("span", "says", sayLine(candidate, t)));   // 行第二行是一句人话（design-v2 §21 D9、D15）；脚注为标题按钮内第二行（display:block）
  title.append(foot);
  title.onclick = () => onToggle?.(candidate.key);
  row.append(title);
  // P5 展开可见性：chevron 仅 coarse 层显示（桌面红线；▾/▸ 字面量，无新 locale 键）
  row.append(el("span", "ux-chev", expanded ? "▾" : "▸"));
  // 分诊结论并进第二行的那句话（sayLine）：不再另出紧急度、可信度、建议动作、置信四枚 chip（design-v2 §21 D9：百分比不上行）。
  container.append(row);
  if (expanded) {
    const detail = el("div", "detail");
    detail.setAttribute("role", "region");   // R1-12：展开区可访问性
    const titleId = "dsh-l-rowtitle-" + String(candidate.key).replace(/[^A-Za-z0-9_-]/g, "_");
    title.id = titleId;
    detail.setAttribute("aria-labelledby", titleId);
    if (candidate.triage?.reason) detail.append(el("p", "reason", candidate.triage.reason));
    actions?.(detail, candidate);
    container.append(detail);
  }
  return row;
}


// 行第二行的人话（design-v2 §21 D9、D15）：「它说该做 · 真问题 · 很急」。
// 映射：可信度 high 真问题、medium 拿不准、low 对 Issue 是像是假的、对 PR 是有问题；
// 紧急度 P0 与 P1 很急、P2 一般、P3 不急；建议 start 该做、hold 与等反馈（feedback）都是先放着、close 不用做（O7）。
// 建议先放着、而理由里看不出在等谁时，固定补「等对方回复」——不改分诊提示词，只在界面上补。
// 没读过的候选写「它还没读」（D4 落地前的过渡）；最近一条阶段留痕是 replied（Task 10）的，最前面写「有新回复了」（D14）。
const WAITING_WORDS = ["等", "回复", "反馈", "回应", "wait", "await", "reply", "respons", "feedback", "maintainer"];
const validityWord = (validity, type, t) => {
  switch (validity) {
    case "high": return t("next.say.high");
    case "medium": return t("next.say.medium");
    case "low": return type === "pull" ? t("next.say.lowPr") : t("next.say.lowIssue");
    default: return "";
  }
};
const urgencyWord = (urgency, t) => {
  switch (urgency) {
    case "P0":
    case "P1": return t("next.say.urgent");
    case "P2": return t("next.say.normal");
    case "P3": return t("next.say.canWait");
    default: return "";
  }
};

export function sayLine(candidate, t) {
  const last = [...(candidate?.history ?? [])].reverse().find((h) => h.event === "stage");
  const replied = /^triaged \| replied:/.test(last?.detail ?? "") ? t("next.say.replied") : "";
  const tri = candidate?.triage;
  if (!tri) return replied ? replied + " · " + t("next.say.unread") : t("next.say.unread");
  let line = t("next.say.prefix") + (tri.action === "start" ? t("next.say.start") : tri.action === "close" ? t("next.say.close") : t("next.say.hold"));
  if (tri.action === "feedback" || (tri.action === "hold" && !WAITING_WORDS.some((w) => String(tri.reason ?? "").toLowerCase().includes(w)))) {
    line += " · " + t("next.say.waiting");
  }
  return (replied ? replied + " · " : "") + line + " · " + validityWord(tri.validity, candidate?.type, t) + " · " + urgencyWord(tri.urgency, t);
}
