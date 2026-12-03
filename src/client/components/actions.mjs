import { api } from "../api.mjs";
import { makeT } from "../i18n.mjs";
import { pickTriageBatch, workSessionSettingsPatch, runBlock, startable, errorText } from "../logic.mjs";
import { renderRunDetail } from "./runDetail.mjs";
import { withPending } from "./uiFeedback.mjs";
import { openRepoPicker } from "./repoPicker.mjs";

// 设置面板（design-v2 §22 D72）：只放要主人拍板的事。首屏「通知」（飞书 webhook：保存 / 发一条试试，测试前自动保存——评审 Q5-C）；
// 「更多设置」折叠里只有一组「开工对话」——点「我来做」时开的那个对话用哪个模型 / 预设 / 工具调用怎么审批；底部一个「保存」。
// 档位选择器（D66）、目录表、并发 / 保留天数 / 刷新间隔 / 分诊模型、角色页全部撤出界面；store 键与路由不动（D75 / D76）。
// deps.api 是 seam（design-lint R4）：models / putSettings / 飞书都从它取。
export function openSettings(shadow, { t, current = {}, onSaved, deps = {} } = {}) {
  const a = deps.api ?? api;
  current = current ?? {};
  const overlay = document.createElement("div");
  overlay.className = "settingsoverlay";
  const dialog = document.createElement("div");
  dialog.className = "settings";
  dialog.setAttribute("role", "dialog");
  dialog.setAttribute("aria-label", t("settings.title"));
  dialog.tabIndex = -1;
  const title = document.createElement("h3");
  title.textContent = t("settings.title");
  const err = document.createElement("div");
  err.className = "settingserr";
  const close = () => overlay.remove();
  const group = (heading) => {
    const s = document.createElement("section");
    s.className = "setgroup";
    if (heading) { const h = document.createElement("h4"); h.textContent = heading; s.append(h); }
    return s;
  };
  const row = (labelText, control, hint = null, id = null) => {
    const r = document.createElement("div");
    r.className = "setrow";
    const l = document.createElement("label");
    l.textContent = labelText;
    if (id) { l.htmlFor = id; control.id = id; }
    r.append(l, control);
    if (hint) { const h = document.createElement("p"); h.className = "sethint"; h.textContent = hint; r.append(h); }
    return r;
  };
  dialog.append(title);

  // ── 首屏：通知 ──
  const notify = group(t("settings2.notifyTitle"));
  const notifyHint = document.createElement("p");
  notifyHint.className = "setsub";
  notifyHint.textContent = current.webhookConfigured ? t("feishu.configured") : t("feishu.hint");   // 主人反馈：已配置状态可见
  notify.append(notifyHint);
  const feishuInput = document.createElement("input");
  feishuInput.className = "feishuinput";
  feishuInput.type = "url";
  feishuInput.placeholder = current.webhookConfigured ? t("feishu.placeholderConfigured") : "https://open.feishu.cn/open-apis/bot/v2/hook/…";
  feishuInput.setAttribute("aria-label", t("feishu.url"));
  const feishuMsg = document.createElement("span");
  feishuMsg.className = "feishumsg";
  const feishuCheck = () => {   // 主人反馈 2026-12-03：空/格式错的输入先给人话，不再裸抛服务端 "invalid webhook"
    const v = feishuInput.value.trim();
    const PREFIX = "https://open.feishu.cn/open-apis/bot/v2/hook/";
    if (!v) return t("feishu.needUrl");
    if (!v.startsWith(PREFIX) || !v.slice(PREFIX.length).trim()) return t("feishu.badPrefix");
    return null;
  };
  const feishuSave = async () => { await a.putFeishuWebhook(feishuInput.value.trim()); feishuMsg.textContent = t("feishu.saveOk"); feishuMsg.classList.remove("iserr"); };
  const feishuFail = (m) => { feishuMsg.textContent = m; feishuMsg.classList.add("iserr"); };
  const feishuRow = document.createElement("div");
  feishuRow.className = "feishurow";
  const feishuSaveBtn = btn(t("feishu.save"), async () => {
    feishuMsg.textContent = ""; feishuMsg.classList.remove("iserr");
    const bad = feishuCheck(); if (bad) { feishuFail(bad); return; }
    try { await feishuSave(); } catch (e) { feishuFail(e.message); }
  });
  feishuSaveBtn.className = "feishuprimary";   // 层级：保存为主、测试为次（评审 craft：操作主次可扫）
  feishuRow.append(
    feishuSaveBtn,
    btn(t("feishu.test"), async () => {
      feishuMsg.textContent = ""; feishuMsg.classList.remove("iserr");
      if (!feishuInput.value.trim() && current.webhookConfigured) {   // 已配置且没填新地址：直接测已存的（主人反馈）
        try { const r = await a.feishuTest(); feishuMsg.textContent = r.sent ? t("feishu.testOk") : t("feishu.testFail"); } catch (e) { feishuFail(e.message); }
        return;
      }
      const bad = feishuCheck(); if (bad) { feishuFail(bad); return; }
      try { await feishuSave(); } catch (e) { feishuFail(e.message); return; }
      try { const r = await a.feishuTest(); feishuMsg.textContent = r.sent ? t("feishu.testOk") : t("feishu.testFail"); } catch (e) { feishuFail(e.message); }
    }),
    feishuMsg,
  );
  notify.append(feishuInput, feishuRow);
  dialog.append(notify);

  // ── 更多设置 › 开工对话 ──
  const more = document.createElement("details");
  more.className = "more";
  const moreSum = document.createElement("summary");
  moreSum.textContent = t("settings2.more");
  more.append(moreSum);
  const work = group(t("settings2.workTitle"));
  const workSub = document.createElement("p");
  workSub.className = "setsub";
  workSub.textContent = t("settings2.workSub");
  work.append(workSub);
  // 模型下拉：跟随默认（括号里写默认是谁）+ 目录分组 + 目录外回落项；宿主目录里的空分组不渲染。
  const valueOf = (sel) => (sel ? sel.provider + "\n" + sel.model : "");
  const makeModelSelect = (ariaLabel, initial) => {
    const s = document.createElement("select");
    s.setAttribute("aria-label", ariaLabel);
    const fill = (providers, hostDefault) => {
      s.innerHTML = "";
      const follow = document.createElement("option");
      follow.value = "";
      follow.textContent = t("settings.followDefault") + "（" + (hostDefault ? hostDefault.provider + " / " + hostDefault.model : "—") + "）";
      s.append(follow);
      let listed = false;
      for (const p of providers) {
        if (!p.models?.length) continue;
        const og = document.createElement("optgroup");
        og.label = p.name || p.provider;
        for (const m of p.models) {
          const o = document.createElement("option");
          o.value = p.provider + "\n" + m.id;
          o.textContent = m.name || m.id;
          if (initial && p.provider === initial.provider && m.id === initial.model) listed = true;
          og.append(o);
        }
        s.append(og);
      }
      if (initial && !listed) {
        const o = document.createElement("option");
        o.value = valueOf(initial);
        o.textContent = initial.provider + " / " + initial.model + " " + t("settings.notInCatalog");
        s.append(o);
      }
      s.value = valueOf(initial);
    };
    fill([], null);
    return { select: s, fill };
  };
  // 三个下拉的无障碍名带组名（静态字面量键——动态拼接会撞 i18n 前缀白名单守护）
  const modelObj = makeModelSelect(t("settings2.workTitle") + " · " + t("settings2.labelModel"), current.workSessionModel ?? null);
  const presetSel = document.createElement("select");
  presetSel.setAttribute("aria-label", t("settings2.workTitle") + " · " + t("settings2.labelPreset"));
  const fillPresets = (presets, currentPreset) => {
    presetSel.innerHTML = "";
    const follow = document.createElement("option");
    follow.value = "";
    follow.textContent = t("settings.followDefault");
    presetSel.append(follow);
    for (const p of presets) { const o = document.createElement("option"); o.value = p; o.textContent = p; presetSel.append(o); }
    if (currentPreset && !presets.includes(currentPreset)) {
      const o = document.createElement("option");
      o.value = currentPreset;
      o.textContent = currentPreset + " " + t("settings.notInCatalog");
      presetSel.append(o);
    }
    presetSel.value = currentPreset ?? "";
  };
  fillPresets([], current.workSessionPreset ?? null);
  const policySel = sel([
    ["", t("settings.followDefault")],
    ["ask", t("settings.policyAsk")],
    ["never", t("settings.policyNever")],
  ], current.workSessionApprovalPolicy ?? "");
  policySel.setAttribute("aria-label", t("settings2.workTitle") + " · " + t("settings2.labelPolicy"));
  work.append(
    row(t("settings2.labelModel"), modelObj.select, null, "dshl-work-model"),
    row(t("settings2.labelPreset"), presetSel, null, "dshl-work-preset"),
    row(t("settings2.labelPolicy"), policySel, t("settings2.policyHint"), "dshl-work-policy"),
  );
  more.append(work);

  // 议题二#5：并发上限复位进面板（engineConcurrency 全链路已在——存储/校验/runner 活消费；12-01 蒸馏撤出的 UI 复位）
  const auto = group(t("settings2.autoTitle"));
  const concInput = document.createElement("input");
  concInput.type = "number";
  concInput.min = "1";
  concInput.max = "5";   // 议题二#5 主人拍板：1–5
  concInput.value = String(current.engineConcurrency ?? 2);
  auto.append(row(t("settings2.concurrent"), concInput, t("settings2.concurrentHint"), "dshl-work-concurrent"));
  more.append(auto);
  dialog.append(more, err);

  // 保存：开工对话三键，同一份 putSettings；'never' 二次确认（Q16a）保留。
  const save = document.createElement("button");
  save.type = "button";
  save.className = "save";
  save.textContent = t("settings.save");
  save.onclick = async () => {
    save.disabled = true;
    err.style.display = "none";
    try {
      const patch = workSessionSettingsPatch(current, { workModelValue: modelObj.select.value, workPreset: presetSel.value, workPolicy: policySel.value, engineConcurrency: concInput.value === "" ? undefined : Number(concInput.value) });
      if (patch.workSessionApprovalPolicy === "never" && (current.workSessionApprovalPolicy ?? null) !== "never") {
        if (!window.confirm(t("settings.policyNeverConfirm"))) { save.disabled = false; return; }
      }
      await a.putSettings(patch);
      overlay.remove(); onSaved?.();
    } catch (e) {
      err.textContent = e.message;
      err.style.display = "block";
    } finally { save.disabled = false; }
  };
  dialog.append(save);
  overlay.append(dialog);
  shadow.append(overlay);
  overlay.onclick = (e) => { if (e.target === overlay) close(); };
  overlay.onkeydown = (e) => { if (e.key === "Escape") close(); };
  a.models().then((r) => { modelObj.fill(r.providers, r.hostDefault); fillPresets(r.presets ?? [], current.workSessionPreset ?? null); }).catch(() => {});
  dialog.focus();
}

const btn = (text, onClick, disabled = false) => {
  const b = document.createElement("button");
  b.type = "button"; b.textContent = text; b.disabled = disabled; b.onclick = withPending(b, onClick);   // P1-2：pending 态包装
  return b;
};
const sel = (pairs, value) => {
  const s = document.createElement("select");
  for (const [v, text] of pairs) { const o = document.createElement("option"); o.value = v; o.textContent = text; s.append(o); }
  s.value = value;
  return s;
};
const row = () => { const d = document.createElement("div"); d.style.cssText = "display:flex;gap:6px;flex-wrap:wrap;align-items:center"; return d; };
const copy = (obj) => navigator.clipboard?.writeText(JSON.stringify(obj, null, 2)).catch(() => {});

// 工作区选择器（Task 8，GLOSSARY「开工会话」工作区三来源）：本地默认（服务端解析）｜选择目录（uiWorkspace
// pickDirectory + 脏态警示不阻止，评审 Q10）｜托管克隆（workspace:"managed"）。
// 返回值（收敛 M2 Task 13）：undefined＝取消或点遮罩，什么都不做；null＝「本地默认检出」（服务端解析目录并写记忆）；
// "managed"＝托管克隆；字符串＝所选目录。确认框注入可测；活体走原生 confirm。
// 去向提示（design-v2 §20 第 14、28 条）：三个选项各一行「会话将出现在哪」，未登记的目录显示「未分组」。
export function pickWorkspace(shadow, { t, candidate, ui = {}, status = async () => ({ exists: false, isRepo: false, dirty: false, branch: null, workspaceTitle: null }), confirm = (msg) => Boolean(globalThis.confirm?.(msg)), defaultDir = null, note: initialNote = null } = {}) {
  return new Promise((resolve) => {
    const overlay = document.createElement("div");
    overlay.style.cssText = "position:absolute;inset:0;z-index:70;display:flex;align-items:flex-start;justify-content:center;padding-top:18vh;background:color-mix(in srgb,canvas 55%,transparent)";
    const dialog = document.createElement("div");
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-label", t("work.pickTitle"));
    dialog.style.cssText = "width:min(400px,92%);display:flex;flex-direction:column;gap:10px;padding:16px;border-radius:10px;background:canvas;color:canvastext;border:1px solid color-mix(in srgb,currentColor 18%,transparent)";
    const title = document.createElement("h3");
    title.style.margin = "0";
    title.textContent = t("work.pickTitle");
    const sub = document.createElement("div");
    sub.style.cssText = "font-size:12.5px;opacity:.75";
    sub.textContent = candidate.repo + "#" + candidate.number + " · " + (candidate.title ?? "");
    const note = document.createElement("div");
    note.style.cssText = "font-size:12.5px;display:none";
    const appears = document.createElement("div");   // 所选目录的去向（脏态确认步骤里与警示行并列）
    appears.className = "wtip";
    appears.style.display = "none";
    const hints = document.createElement("div");   // 三行去向提示
    const localLine = document.createElement("div");
    localLine.className = "wtip";
    const pickLine = document.createElement("div");
    pickLine.className = "wtip";
    pickLine.textContent = t("work.appearsPick");
    const managedLine = document.createElement("div");
    managedLine.className = "wtip";
    managedLine.textContent = t("work.appearsManaged");
    hints.append(localLine, pickLine, managedLine);
    let done = false;
    let browseDisabled = false;   // 点了「选择目录」却没拿到目录 = 本环境不支持 → 本轮隐藏（主人反馈：死按钮点了没反应）
    const finish = (v) => { if (done) return; done = true; overlay.remove(); resolve(v); };
    let currentButtons = [];
    const setButtons = (...bs) => { for (const b of currentButtons) b.remove(); currentButtons = bs; dialog.append(...bs); };
    const showMain = () => {
      note.style.display = "none";
      appears.style.display = "none";
      const bs = [btn(t("work.pickLocal"), () => finish(null))];
      if (ui.pickDirectory && !browseDisabled) bs.push(btn(t("work.pickBrowse"), () => { pickDir(); }));   // 宿主无能力或点了无产出 → 本轮隐藏
      bs.push(btn(t("work.pickManaged"), () => finish("managed")), btn(t("work.pickCancel"), () => finish(undefined)));
      setButtons(...bs);
    };
    const pickDir = async () => {
      let cwd = null;
      try { cwd = await ui.pickDirectory?.() ?? null; } catch { cwd = null; }
      if (!cwd) {   // 没产出目录：环境不支持（宿主无能力或静默失败）→ 本轮隐藏 + 人话 + 记忆（之后刷新/重开不再出现）
        browseDisabled = true;
        try { localStorage.setItem("dshl-pickdir-dead", "1"); } catch {}
        note.textContent = t("work.pickUnavailable");
        note.style.display = "block";
        showMain();
        return;
      }
      let st = null;
      try { st = await status(cwd); } catch { st = null; }
      appears.textContent = t("work.appearsAt").replace("{where}", st?.workspaceTitle ?? t("work.ungrouped"));
      appears.style.display = "block";
      if (st?.dirty) {
        note.textContent = t("work.dirtyHint") + (st.branch ? " · " + st.branch : "");
        note.style.display = "block";
        setButtons(
          btn(t("work.pickProceed"), async () => {
            let ok = true;
            try { ok = await confirm(note.textContent + " " + appears.textContent); } catch { ok = false; }
            finish(ok ? cwd : undefined);
          }),
          btn(t("work.pickCancel"), () => finish(undefined)),
        );
      } else {
        finish(cwd);
      }
    };
    overlay.onclick = (e) => { if (e && e.target === overlay) finish(undefined); };
    dialog.append(title, sub, hints, note, appears);
    if (initialNote) { note.textContent = initialNote; note.style.display = "block"; }
    overlay.append(dialog);
    shadow.append(overlay);
    showMain();
    // 本地默认检出的去向异步补上，不阻塞选择（defaultDir = GET /dsh-l/work/default-dir）。
    Promise.resolve().then(() => defaultDir?.(candidate.repo)).then((r) => {
      if (done) return;
      localLine.textContent = r?.exists
        ? t("work.appearsDefault").replace("{dir}", r.cwd).replace("{where}", r.workspaceTitle ?? t("work.ungrouped"))
        : t("work.pickLocalFailed");
    }).catch(() => { if (!done) localLine.textContent = t("work.pickLocalFailed"); });
  });
}
// 「我来做」的一条开工路径（收敛 M2 Task 13/14；A1 第二批抽成共用件：rowActions 的「开工」「更多 › 换个目录开工」与新清单的
// 「开始 │ 我来做」同走这里，逻辑一行没改）。pick 是明确去向（"managed" 托管克隆 / 选好的目录 / null 本地默认检出）→ 直接去；
// 没给 pick → 按仓库记住的目录：记住托管 → 托管；记住目录 → 直接去，目录没了（workspace-not-found）回落选择器并说明；都没记 → 弹选择器。
// 选择器被取消返回 undefined（调用方什么都不做）。重试态靠 another 过阶段守卫。返回 workStart 的原始结果。
export async function startWork(candidate, { t, view, lang, api, pickDirectory, state, pick }) {
  const opts = { t, candidate, ui: { pickDirectory }, status: (cwd) => api.workspaceStatus(cwd), defaultDir: (repo) => api.workDefaultDir(repo) };
  const another = candidate.stage === "building" && Boolean(candidate.currentRunId);   // D78：重试态=failed attempt 存在（ gates 已退役，另一处 aliveFailed 走 runs）
  const fire = (where) => (where === "managed"
    ? api.workStart(candidate.key, null, another, lang, "managed")
    : api.workStart(candidate.key, where, another, lang));
  if (pick !== undefined) return fire(pick);
  const remembered = state?.settings?.workDirs?.[candidate.repo];
  if (remembered === "managed") return fire("managed");
  if (typeof remembered === "string" && remembered) {
    try {
      return await fire(remembered);
    } catch (e) {
      if (String(e?.message ?? e) !== "workspace-not-found") throw e;   // 记住的目录已不存在 → 回落选择器并说明
      const again = await pickWorkspace(view.shadow, { ...opts, note: t("work.dirGone") });
      return again === undefined ? undefined : fire(again);
    }
  }
  const chosen = await pickWorkspace(view.shadow, opts);
  return chosen === undefined ? undefined : fire(chosen);
}

export function installActions({ getLang, openWorkSession = () => false, pickDirectory = null, sessionsFeed = null, deps = {} } = {}) {
  const a = deps.api ?? api;   // deps seam（计划 §3-10）：覆盖受测路径（rowActions/bar/startAnother），openSettings 等未受测路径维持模块 api
  let lastRuns = [];   // strip 钩子先于行渲染被调（workbench 组装顺序），行内 run 区块由此取 runs 摘要
  let lastState = null;   // 收敛 M2 Task 13：settings.workDirs（目录记忆）与 paths（确认条执行目录）的数据源
  return {
    // Task 12：会话板块 hooks——openWorkSession（导航）、sessionsFeed（sessions.list 投影）、startAnother（另开）。
    openWorkSession,
    sessionsFeed: () => (sessionsFeed ? sessionsFeed() : []),
    // 新清单「开始 │ 我来做」的入口（A1 第二批）：与 rowActions 的「开工」同一条路径；api 与目录记忆取这里的 seam 与 strip 钩子记下的 state。
    startWork: (candidate, opts) => startWork(candidate, { api: a, pickDirectory, state: lastState, ...opts }),
    // 实话屏（§23 D80/D90）：首次点「它做」的一次性知情确认；「知道了」写 agentTruthAcked 并返回 true。
    showTruthScreen: async (view2) => {
      const t = makeT(getLang());   // 评审 P0 交付实录：闭包无 t，实话屏一弹即 ReferenceError——「它做」点了没反应的真正根因
      const shadow = (view2 ?? {}).shadow;
      const overlay = document.createElement("div");
      overlay.className = "truthscreen";
      const card = document.createElement("div");
      card.setAttribute("role", "dialog");
      card.setAttribute("aria-label", t("it.truth.title"));
      card.tabIndex = -1;
      const h = document.createElement("h3"); h.textContent = t("it.truth.title");
      const body = document.createElement("div"); body.className = "truthbody";
      for (const key of ["it.truth.l1", "it.truth.l2", "it.truth.l3"]) { const pEl = document.createElement("p"); pEl.textContent = t(key); body.append(pEl); }
      const okB = btn(t("it.truth.ok"), async () => {
        try { await a.putSettings({ agentTruthAcked: true }); } catch {}
        close(); done(true);
      });
      okB.className = "save";
      const close = () => overlay.remove();
      let done;
      const finished = new Promise((res) => { done = res; });
      card.append(h, body, okB);
      overlay.append(card);
      overlay.onclick = (e) => { if (e.target === overlay) { close(); done(false); } };
      (shadow ?? document).append ? (shadow ?? document).append(overlay) : null;
      card.focus();
      return finished;
    },
    // 新清单目录行的「换个目录」（A1 第二批）：直接弹选择器，无视记忆。
    pickDir: (candidate, opts) => pickWorkspace(opts.view.shadow, { t: opts.t, candidate, ui: { pickDirectory }, status: (cwd) => api.workspaceStatus(cwd), defaultDir: (repo) => a.workDefaultDir(repo) }),
    // 无目录不发起（不得回退到本地检出）；有目录照常另开。
    startAnother: async (key, cwd, t) => {
      if (!cwd) return null;   // 无目录不发起（不得回退到本地检出）
      const r = await a.workStart(key, cwd, true, getLang());
      if (r?.ok) return null;
      const tt = t ?? makeT(getLang());   // t 缺省时用当前语言兜底——不传 t 也要能翻译，而不是回落括注（评审第 3 轮红一）
      const head = tt("sessions.anotherFailed");   // 走兜底后的 tt，不传 t 也不中英混排（评审 Q25）。须在 tt 定义之后——const 有暂时性死区，先写 head 会报 Cannot access tt before initialization（执行方自检实测）
      const human = errorText(r?.error, tt);
      return human ? head + "：" + human : head + " (" + String(r?.error ?? "unknown") + ")";
    },
    header(header, { t, state, view }) {
      // A2 设置面板（design-v2 §22 D72）：只放要主人拍板的事；deps 同一个 seam。
      const b = btn(t("settings.title"), () => openSettings(view.shadow, { t, current: { ...(state?.settings ?? {}), webhookConfigured: state?.webhookConfigured ?? false }, onSaved: () => view.reload(), deps: { api: a } }));
      b.setAttribute("aria-label", t("settings.title"));
      b.dataset.short = t("settings.title").slice(0, 1);
      header.append(b);
    },
    // 收活板块的仓源管理入口：勾选/取消监看仓在对话框内完成，保存后立即刷新摄取。
    intake(container, { t, state, view }) {
      container.append(btn(t("watchedRepos"), () => openRepoPicker(view.shadow, { t, current: state?.watch?.repos ?? [], onSaved: () => view.refresh() })));
    },
    // A-6 之后顶部管线删了；这个钩子只剩数据源一件事：paint 时 workbench 把 state 交过来，rowActions 的 runBlock 与
    // startWork 的目录记忆从这里取。钩子名与签名不动（既有用例靠它喂 lastRuns / lastState），container 收下不用。
    strip(container, { state } = {}) {
      lastRuns = state?.runs ?? [];
      lastState = state ?? null;
    },
    bar(bar, { t, state, filters, view }) {
      // A2（design-v2 §21 补充 A-1；评审 P-16/P-53）：手动「让它读」接到 workbench 的 runRead——
      // 与自动读、刷新共用同一个 busy 闸，结果行（正在读 / 读失败带重试 / 再读 10 条）也是同一套。
      const keys = pickTriageBatch(state?.candidates ?? [], filters);
      bar.append(btn(t("actions.triageBatch") + " (" + keys.length + ")", () => view.triageInbox(), keys.length === 0));
    },
    rowActions(detail, c, { t, view, lang }) {
      const errLine = document.createElement("small");
      errLine.className = "rowerr";   // P0-5c：行内错误就地呈现位（吞错路径统一走 go）
      errLine.style.cssText = "color:color-mix(in srgb,#d1242f 85%,currentColor);font-size:12px";
      errLine.style.display = "none";
      detail.prepend(errLine);
      const go = async (fn) => {
        try { await fn(); errLine.textContent = ""; errLine.style.display = "none"; await view.reload(); }
        catch (e) { errLine.textContent = errorText(e, t) ?? (t("errors.actionFailed") + " (" + (e?.message ?? e) + ")"); errLine.style.display = "block"; }   // 失败不 reload：全量重绘会立即抹掉错误行（rev-impl B1；与 kanban 同构——失败未改服务端状态）
      };
      const tr = c.triage ?? { validity: "medium", urgency: "P2", action: "hold", reason: "" };
      const v = sel(["high", "medium", "low"].map((x) => [x, t("validity." + x)]), tr.validity);
      const u = sel(["P0", "P1", "P2", "P3"].map((x) => [x, t("urgency." + x)]), tr.urgency);
      const actSel = sel(["start", "feedback", "close", "hold"].map((x) => [x, t("recommendedActions." + x)]), tr.action);   // 原名 a——与 deps seam 变量撞名遮蔽（Task 9 实测揪出）
      const reason = document.createElement("input");
      reason.value = tr.reason ?? "";
      reason.placeholder = t("actions.reason");
      // ── 人工推翻 + 阶段迁移（桌面既有行，ux-wide；窄视口由 ux-narrow 折叠/chips 接管——评审 Task 3 双渲染）──
      const override = row();
      override.className += " ux-wide";
      override.append(v, u, actSel, reason, btn(t("actions.override"), () => go(() => a.override({ key: c.key, validity: v.value, urgency: u.value, action: actSel.value, reason: reason.value, lang }))));
      const stages = row();
      stages.className += " ux-wide";
      for (const s of ["triaged", "gating", "held", "closed"]) {
        const label = s === "held" ? t("recommendedActions.hold") : t("groups." + s);
        stages.append(btn(t("actions.moveTo") + " " + label, () => go(() => a.stage(c.key, s, "")), c.stage === s));
      }
      const runInfo = runBlock(c, lastRuns);
      // 开工会话双入口（GLOSSARY「开工会话」）按钮工厂：桌面行与窄视口主动作行各自实例化（桌面像素零变化红线）。
      // 打开会话（有活跃行）/我来开（fresh：gating 未放行；重试态：G1 pass + building 且无活跃行——评审 R3-2）。
      const workChip = (target, text, warn = false) => {
        const chip = document.createElement("span");
        chip.className = "chip";
        chip.style.opacity = warn ? "1" : ".8";
        if (warn) chip.style.color = "color-mix(in srgb,#d1242f 85%,currentColor)";
        chip.textContent = text;
        target.append(chip);
      };
      const mkOpen = (target) => btn(t("work.openBtn"), () => {
        if (!openWorkSession(c.work.sessionId)) workChip(target, t("work.openPending"));
      });
      // 收敛 M2 Task 13（design-v2 §20 第 13、28 条）：按仓库记住的目录一键直达；首次或目录失效才弹选择器。
      // 开工路径本身在 startWork（文件头，A1 第二批抽出，与新清单的「开始 │ 我来做」共用）；这里只管结果怎么显示。
      const pickOpts = (extra = {}) => ({ t, candidate: c, ui: { pickDirectory }, status: (cwd) => api.workspaceStatus(cwd), defaultDir: (repo) => a.workDefaultDir(repo), ...extra });
      // startIn：pick 是明确去向就去那里（undefined＝没给，照记忆走）；选择器返回值：null＝本地默认检出；"managed"＝托管克隆；字符串＝所选目录。
      const startIn = (target, pick) => async () => {
        const r = await startWork(c, { t, view, lang, api: a, pickDirectory, state: lastState, pick });
        if (r?.ok && r.sessionId) {
          if (!r.reused && !openWorkSession(r.sessionId)) workChip(target, t("work.openPending"));
        } else if (r?.error) {
          const failedOpen = errorText(r.error, t);
          workChip(target, failedOpen ? t("work.startFailed") + "：" + failedOpen : t("work.startFailed") + " (" + r.error + ")", true);
        }
      };
      const mkStart = (target) => btn(t("work.startBtn"), () => go(() => startIn(target)()));
      // 「开工」按钮下的小字：记住的目录 / 托管克隆 / 首次提示。
      const startDirTip = () => {
        const remembered = lastState?.settings?.workDirs?.[c.repo];
        const tip = document.createElement("span");
        tip.className = "wtip";
        tip.textContent = remembered === "managed" ? t("work.dirManaged")
          : (typeof remembered === "string" && remembered ? t("work.dirMemory").replace("{dir}", remembered) : t("work.dirFirst"));
        return tip;
      };
      const workRow = row();
      workRow.className += " ux-wide";
      if (c.work?.sessionId) workRow.append(mkOpen(workRow));
      // 收敛 M2 Task 14（design-v2 §20 第 19、28 条）：可开工 = 待拍板 / 已分诊，或重试态（building + G1 pass + 无活跃行）；
      // 有存活执行（running / waiting）或已有会话则不出「开工」。A-6：「自动执行」确认条与它的按钮已删——「开始 │ 它做完问我」是它做完问你的唯一入口。
      const runAlive = Boolean(runInfo && ["running", "waiting"].includes(runInfo.status));
      const retryReady = Boolean(c.currentRunId) && c.stage === "building" && !c.work;
      const freshReady = startable(c) && !c.work?.sessionId && !runAlive;
      const canStart = !c.work?.sessionId && !runAlive && (freshReady || retryReady);
      if (canStart) { workRow.append(mkStart(workRow)); workRow.append(startDirTip()); }
      if (workRow.children.length > 0) detail.append(workRow);
      // 「更多」折叠（design-v2 §20 第 19、28 条；里程碑 3 再整体收敛行内动作）：换个目录开工 / 另开会话。
      // 行内 <details>，不用浮层（operate.md：overlay 会被滚动容器裁切）。
      // 另开只用「已记住的本地目录」（B13「仅限本地目录」）。托管记忆或无记录时不给入口：服务端对空目录会回退到
      // 用户的本地检出（审批 never），前端不替用户做这个选择（评审 M9 / 第 5 轮，主人 2026-11-24 定：隐藏）。
      const rememberedDir = lastState?.settings?.workDirs?.[c.repo];
      const anotherDir = typeof rememberedDir === "string" && rememberedDir && rememberedDir !== "managed" ? rememberedDir : null;
      const canAnother = Boolean(anotherDir) && (Boolean(c.work?.sessionId) || runAlive);
      if (canStart || canAnother || c.work?.sessionId) {
        const more = document.createElement("details");
        more.className = "override-box";
        const moreSum = document.createElement("summary");
        moreSum.textContent = t("actions.more");
        more.append(moreSum);
        if (canStart) more.append(btn(t("work.changeDir"), () => go(async () => {
          const chosen = await pickWorkspace(view.shadow, pickOpts());   // 换个目录开工：无视记忆，直接弹选择器
          if (chosen !== undefined) await startIn(more, chosen)();        // 取消就什么都不做
        })));
        if (c.work?.sessionId) {
          more.append(btn(t("work.endSession"), () => go(async () => { await a.workEnd(c.key); })));
        }
        if (canAnother) {
          more.append(btn(t("sessions.another"), () => go(async () => {
            const r = await a.workStart(c.key, anotherDir, true, lang);
            if (r?.ok && r.sessionId) {
              if (!r.reused && !openWorkSession(r.sessionId)) workChip(more, t("work.openPending"));
            } else if (r?.error) {
              const failedAnother = errorText(r.error, t);
              workChip(more, failedAnother ? t("work.startFailed") + "：" + failedAnother : t("work.startFailed") + " (" + r.error + ")", true);
            }
          })));
        }
        detail.append(more);
      }
      // ── 窄视口编排（ux-narrow：主动作行/阶段 chips/折叠人工推翻；桌面 display:none，像素零变化）──
      const uxNarrow = document.createElement("div");
      uxNarrow.className = "ux-narrow";
      const uxPrimary = row(); uxPrimary.className = "primary-actions";
      // 开工路径可发现性（disc 评审）：白名单源阶段 → 首位「移到 待拍板」（gating 态不插——我来开已是主动作；
      // building/verifying 排除——禁手工迁移口径 + 开工成功产生的 building 行不得出现首位按钮）。
      if (["inbox", "held", "closed", "shipped"].includes(c.stage)) {   // 收敛 M2 Task 14：已分诊可直接开工，不再需要先「移到 待拍板」
        uxPrimary.append(btn(t("actions.moveTo") + " " + t("groups.gating"), () => go(() => a.stage(c.key, "gating", ""))));
      }
      if (c.work?.sessionId) uxPrimary.append(mkOpen(uxPrimary));
      if (canStart) { uxPrimary.append(mkStart(uxPrimary)); uxPrimary.append(startDirTip()); }
      if (c.taskPackage) uxPrimary.append(btn(t("actions.copyPackage"), () => copy(c.taskPackage)));
      const uxChips = row(); uxChips.className = "stage-chips";
      for (const s of ["triaged", "gating", "held", "closed"]) {
        const label = s === "held" ? t("recommendedActions.hold") : t("groups." + s);
        uxChips.append(btn(t("actions.moveTo") + " " + label, () => go(() => a.stage(c.key, s, "")), c.stage === s));
      }
      const details = document.createElement("details");
      details.className = "override-box";
      const sum = document.createElement("summary");
      sum.textContent = t("actions.overrideGroup");
      details.append(sum);
      const uxOverride = row();
      const v2 = sel(["high", "medium", "low"].map((x) => [x, t("validity." + x)]), tr.validity);
      const u2 = sel(["P0", "P1", "P2", "P3"].map((x) => [x, t("urgency." + x)]), tr.urgency);
      const a2 = sel(["start", "feedback", "close", "hold"].map((x) => [x, t("recommendedActions." + x)]), tr.action);
      const reason2 = document.createElement("input");
      reason2.value = tr.reason ?? "";
      reason2.placeholder = t("actions.reason");
      uxOverride.append(v2, u2, a2, reason2, btn(t("actions.override"), () => go(() => a.override({ key: c.key, validity: v2.value, urgency: u2.value, action: a2.value, reason: reason2.value, lang }))));
      details.append(uxOverride);
      uxNarrow.append(uxPrimary, uxChips, details);
      detail.append(uxNarrow);
      if (runInfo) {
        const runRow = row();
        const st = document.createElement("span");
        st.className = "chip";
        st.textContent = t("run.status." + runInfo.status) + ((runInfo.currentNodeIds ?? []).length ? " · " + runInfo.currentNodeIds.join("/") : "");
        runRow.append(st);
        // 收敛 M1 Task 8（design-v2 §20 第 23 条行内部分）：按候选汇总全部 run 的会话（run 新→旧），逐个给「打开」入口。
        const runsOf = lastRuns.filter((r) => r.candidateKey === c.key).sort((x, y) => (x.id < y.id ? 1 : -1));   // run-<epochMs>-…：id 字典序即时间序
        const seenSessions = new Set();
        for (const s of runsOf.flatMap((r) => r.sessions ?? [])) {
          if (!s?.sessionId || seenSessions.has(s.sessionId)) continue;
          seenSessions.add(s.sessionId);
          runRow.append(btn(t("sessions.open") + " · " + (s.nodeName ?? s.nodeId), () => {
            if (!openWorkSession(s.sessionId)) workChip(runRow, t("sessions.badgeMissing"));   // 「不在会话列表」：未同步与已归档两种情况都如实；「另开」随 §20-19（里程碑 2）
          }));
        }
        if (runInfo.status === "running" && (runInfo.currentNodeIds ?? []).length === 0) {
          const cl = document.createElement("span"); cl.className = "chip"; cl.style.opacity = ".7"; cl.textContent = t("run.workspaceCloning");
          runRow.append(cl);
        }
        if (runInfo.error) { const err = document.createElement("span"); err.className = "chip"; err.style.color = "color-mix(in srgb,#d1242f 85%,currentColor)"; err.textContent = errorText(runInfo.error, t) ?? runInfo.error; runRow.append(err); }
        runRow.append(
          btn(t("actions.retryRun"), () => go(() => a.runRetry(runInfo.id)), runInfo.status !== "failed"),   // M7/§18.3：数据源扩 cancelled（retryNode 已支持——M2 R1-9）；failedNodeIds 沿 M2 产出评审问题 1
          btn(t("actions.cancelRun"), () => go(() => a.runCancel(runInfo.id, "user")), !(runInfo.status === "running" || runInfo.status === "waiting")),
        );
        const detailWrap = document.createElement("div");   // P1-5：run 详情两槽位（节点/历史）
        detailWrap.style.display = "none";
        runRow.append(btn(t("run.detail"), () => {
          const open = detailWrap.style.display !== "none";
          detailWrap.style.display = open ? "none" : "";
          if (!open && detailWrap.children.length === 0) renderRunDetail(detailWrap, { t, run: runInfo });
        }));
        detail.append(runRow);
        detail.append(detailWrap);
      }
      const hint = document.createElement("small");
      hint.textContent = t("gateV1Hint");
      detail.append(override, stages, hint);
    },
  };
}
