window.__ModuleLoader__.load({
	id: "dsh-l",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name2 in all)
    __defProp(target, name2, { get: all[name2], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/client/index.mjs
var index_exports = {};
__export(index_exports, {
  PANEL_KEY: () => PANEL_KEY,
  apply: () => apply,
  inject: () => inject,
  isPlugin: () => isPlugin,
  name: () => name
});
module.exports = __toCommonJS(index_exports);

// src/client/locale/zh-CN.mjs
var zhCN = {
  panelLabel: "DSH Loop Forge",
  refresh: "\u5237\u65B0",
  refreshing: "\u5237\u65B0\u4E2D\u2026",
  watchedRepos: "\u76D1\u770B\u4ED3\u5E93",
  sections: { intake: "\u6536\u6D3B" },
  intake: { repos: "\u4E2A\u76D1\u770B\u4ED3", none: "\u8FD8\u6CA1\u6709\u76D1\u770B\u4EFB\u4F55\u4ED3\u5E93" },
  auth: {
    loading: "\u6B63\u5728\u8FDE\u63A5\u5DE5\u4F5C\u53F0\u2026",
    loginTitle: "\u8FDE\u63A5\u4EE3\u7801\u5E93\uFF0C\u8BA9 Agent \u81EA\u4E3B\u4EA4\u4ED8",
    // 金句 B 修订（2026-11-20 用户删「你的」），品牌区只留大标题
    deviceNote: "\u65E0\u9700\u624B\u52A8\u8F93\u5165\u7528\u6237\u540D\u2014\u2014\u6388\u6743\u5B8C\u6210\u540E\u81EA\u52A8\u8FDB\u5165\u5DE5\u4F5C\u53F0\u3002",
    deviceExpiresIn: "\u7EA6 {n} \u5206\u949F\u540E\u8FC7\u671F",
    deviceExpired: "\u6388\u6743\u7801\u5DF2\u8FC7\u671F\uFF0C\u8BF7\u91CD\u65B0\u53D1\u8D77\u6388\u6743",
    deviceFailed: "\u6388\u6743\u5931\u8D25",
    enterBtn: "\u8FDB\u5165\u5DE5\u4F5C\u53F0",
    connected: "\u5DF2\u8FDE\u63A5",
    logout: "\u9000\u51FA",
    logoutHint: "\u9000\u51FA\u53EA\u89E3\u9664\u5DE5\u4F5C\u53F0\u7ED1\u5B9A\uFF0C\u4E0D\u5F71\u54CD\u672C\u673A gh \u767B\u5F55\u6001\uFF1B\u9700\u5F7B\u5E95\u64A4\u9500\u65F6\u5728\u7EC8\u7AEF\u6267\u884C gh auth logout\u3002"
  },
  // cred.*（登录门禁改造 Task 8）：授权卡/门禁行/凭据 kv/双方法/横幅的全部文案。
  // 约束（评审 R1-11）：组件内一律静态字面量键（状态→键映射写在组件内），禁止动态拼接键名的组合键写法。
  cred: {
    cardTitle: "GitHub \u4ED3\u5E93\u6388\u6743",
    badgeUnset: "\u672A\u914D\u7F6E",
    badgeOk: "\u5DF2\u914D\u7F6E",
    badgeBusy: "\u6821\u9A8C\u4E2D",
    badgeErr: "\u6709\u9519\u8BEF",
    badgeLimited: "\u9650\u6D41\u4E2D",
    subUnset: "\u8BBE\u5907\u6D41\u6388\u6743 \xB7 \u65E0\u9700\u590D\u5236\u4EE4\u724C",
    subNoGh: "\u5148\u5B89\u88C5 gh CLI\uFF0C\u518D\u8FDE\u63A5 GitHub",
    subInstalling: "\u6B63\u5728\u540E\u53F0\u5B89\u88C5 gh CLI\u2026",
    subPat: "\u8BBF\u95EE\u4EE4\u724C \xB7 \u6821\u9A8C\u540E\u4FDD\u5B58",
    subOk: "\u4E2A\u4EBA\u8BBF\u95EE\u4EE4\u724C \xB7 \u4EE4\u724C\u6709\u6548",
    subDevice: "\u8BBE\u5907\u6D41\u6388\u6743 \xB7 \u7B49\u5F85\u786E\u8BA4",
    subErr: "\u51ED\u636E\u6821\u9A8C\u672A\u901A\u8FC7",
    subLimited: "\u51ED\u636E\u5065\u5EB7 \xB7 \u4E3B\u9650\u6D41\u751F\u6548",
    subFlowOk: "\u8BBE\u5907\u6D41\u6388\u6743 \xB7 \u4EE4\u724C\u6709\u6548",
    gate1: "gh CLI",
    gate2: "gh \u767B\u5F55",
    gate3: "\u51ED\u636E\u6821\u9A8C",
    g1Ok: "\u5DF2\u5B89\u88C5",
    g1Bad: "\u672A\u5B89\u88C5",
    g1Wait: "\u6B63\u5728\u540E\u53F0\u5B89\u88C5\u2026",
    g2Ok: "\u5DF2\u767B\u5F55",
    g2Bad: "\u672A\u767B\u5F55",
    g2Wait: "\u7B49\u5F85 gh CLI \u5C31\u7EEA",
    g3WaitDevice: "\u7B49\u5F85\u4F60\u5728 GitHub \u786E\u8BA4\u6388\u6743",
    g3WaitAuto: "\u6388\u6743\u540E\u81EA\u52A8\u6821\u9A8C",
    g3WaitVerify: "\u7B49\u5F85 gh \u767B\u5F55\u4E0E\u51ED\u636E\u6821\u9A8C",
    g3WaitHanding: "\u6388\u6743\u6210\u529F\uFF0C\u6B63\u5728\u6821\u9A8C\u51ED\u636E\u2026",
    g3BadInvalid: "\u4EE4\u724C\u5DF2\u5931\u6548\uFF08\u8BF7\u91CD\u65B0\u6388\u6743\uFF09",
    g3Ok: "\u4EE4\u724C\u6709\u6548",
    g3BadUnset: "\u672A\u63D0\u4F9B\u5DE5\u4F5C\u53F0\u51ED\u636E",
    g3BadScope: "\u4EE4\u724C\u7F3A\u5C11 repo \u6743\u9650\uFF08classic \u987B\u542B repo\uFF0C\u6216\u6539\u7528\u7EC6\u7C92\u5EA6\u4EE4\u724C\uFF09",
    g3OkLimited: "\u51ED\u636E\u6709\u6548 \xB7 \u9650\u6D41\u975E\u51ED\u636E\u95EE\u9898",
    kvSource: "\u6765\u6E90",
    kvScopes: "\u6743\u9650",
    kvChecked: "\u6700\u8FD1\u6821\u9A8C",
    kvUsed: "\u7528\u4E8E",
    kvUsedValue: "\u6444\u53D6\u5019\u9009\u3001\u53D1\u73B0\u4ED3\u5E93\u3001\u6267\u884C\u73AF\u514B\u9686\u4E0E\u4EA4\u4ED8\u63A8\u9001\u3002",
    srcDeviceFlow: "GitHub \u6388\u6743\uFF08\u8BBE\u5907\u6D41\uFF09\xB7 \u4EE4\u724C\u5B58\u4E8E gh \u51ED\u636E\u5E93",
    srcPat: "\u4E2A\u4EBA\u8BBF\u95EE\u4EE4\u724C\uFF08\u624B\u52A8\uFF09\xB7 \u4EE4\u724C\u5B58\u4E8E gh \u51ED\u636E\u5E93",
    srcGh: "\u672C\u673A gh \u767B\u5F55\u6001\uFF08\u5DE5\u4F5C\u53F0\u5916\u5EFA\u7ACB\uFF09",
    scopeFineGrained: "\u7EC6\u7C92\u5EA6\u4EE4\u724C \xB7 \u6743\u9650\u6309\u4ED3\u5E93\u5224\u5B9A",
    checkedValid: "\u4EE4\u724C\u6709\u6548",
    checkedNever: "\u5C1A\u672A\u6821\u9A8C",
    checkedBroken: "\u7F3A\u5C11\u6743\u9650",
    checkedJustNow: "\u521A\u521A",
    checkedAgoSuffix: "\u5206\u949F\u524D",
    connectBtn: "\u8FDE\u63A5 GitHub",
    patBtn: "\u4F7F\u7528\u8BBF\u95EE\u4EE4\u724C",
    switchToPat: "\u6539\u7528\u8BBF\u95EE\u4EE4\u724C",
    switchToDevice: "\u6539\u7528\u8BBE\u5907\u6D41\u6388\u6743",
    deviceWaiting: "\u7B49\u5F85\u4F60\u5728 GitHub \u5B8C\u6210\u6388\u6743\u2026",
    copy: "\u590D\u5236",
    patTitle: "\u8BBF\u95EE\u4EE4\u724C\uFF08PAT\uFF09",
    patPlaceholder: "ghp_\xB7\xB7\xB7\xB7 \u6216 github_pat_\xB7\xB7\xB7\xB7",
    patShow: "\u663E\u793A",
    patHide: "\u9690\u85CF",
    patSave: "\u6821\u9A8C\u5E76\u4FDD\u5B58",
    patCancel: "\u53D6\u6D88",
    patHint: "\u6821\u9A8C\u901A\u8FC7\u5E76\u79FB\u4EA4 gh \u51ED\u636E\u5E93\u540E\u624D\u4F1A\u4FDD\u5B58\uFF08gh \u672A\u88C5\u65F6\u65E0\u6CD5\u4FDD\u5B58\uFF09\uFF1Bclassic \u4EE4\u724C\u9700\u542B repo\u3001read:org\uFF0C\u7EC6\u7C92\u5EA6\u4EE4\u724C\u6309\u4ED3\u5E93\u6388\u6743\u3002\u4FDD\u5B58\u540E\u4F1A\u8986\u76D6\u73B0\u6709\u51ED\u636E\u3002",
    deleteBtn: "\u5220\u9664\u51ED\u8BC1",
    recheck: "\u91CD\u65B0\u6821\u9A8C",
    patReplace: "\u66F4\u6362\u8BBF\u95EE\u4EE4\u724C",
    deleteConfirmTitle: "\u5220\u9664 GitHub \u4ED3\u5E93\u6388\u6743\uFF1F",
    deleteGhLogout: "\u540C\u65F6\u9000\u51FA\u672C\u673A gh \u767B\u5F55",
    deleteGhLogoutHint: "\u4EC5\u5F53\u6B64 gh \u767B\u5F55\u7531\u5DE5\u4F5C\u53F0\u521B\u5EFA\u65F6\u53EF\u9009",
    deleteConfirm: "\u786E\u8BA4\u5220\u9664",
    deleteCancel: "\u53D6\u6D88",
    errTokenInvalid: "token \u6821\u9A8C\u672A\u901A\u8FC7\uFF08\u53EF\u80FD\u5DF2\u5931\u6548\uFF09\uFF1A\u8BF7\u91CD\u65B0\u6388\u6743\u3002",
    errRateLimited: "GitHub \u9650\u6D41\u4E2D\uFF1A\u7A0D\u540E\u81EA\u52A8\u6062\u590D\uFF0C\u65E0\u9700\u91CD\u65B0\u6388\u6743\u3002",
    errInvalid: "\u4EE4\u724C\u6821\u9A8C\u672A\u901A\u8FC7\uFF1A\u8BF7\u68C0\u67E5\u540E\u91CD\u8BD5\u3002",
    errFormat: "\u4EE4\u724C\u683C\u5F0F\u4E0D\u6B63\u786E\uFF1A1-4096 \u4E2A\u5B57\u7B26\u4E14\u4E0D\u542B\u7A7A\u767D\u3002",
    errMissing: "\u5C1A\u672A\u63D0\u4F9B\u5DE5\u4F5C\u53F0\u51ED\u636E\u3002",
    errUnhealthy: "\u51ED\u636E\u5DF2\u5931\u6548\uFF1A\u8BF7\u91CD\u65B0\u8FDE\u63A5\u3002",
    errVerifyFailed: "\u6821\u9A8C\u6682\u65F6\u5931\u8D25\uFF08\u7F51\u7EDC\u5F02\u5E38\uFF09\uFF1A\u7A0D\u540E\u91CD\u8BD5\uFF0C\u4EE4\u724C\u672C\u8EAB\u672A\u5FC5\u6709\u95EE\u9898\u3002",
    errDeviceStart: "\u8BBE\u5907\u6D41\u53D1\u8D77\u5931\u8D25\uFF1AGitHub \u672A\u63A5\u53D7\u6388\u6743\u8BF7\u6C42\uFF08\u7F51\u7EDC\u5F02\u5E38\u6216\u914D\u7F6E\u95EE\u9898\uFF09\u3002\u8BF7\u7A0D\u540E\u91CD\u8BD5\uFF1B\u6301\u7EED\u5931\u8D25\u53EF\u6539\u7528\u8BBF\u95EE\u4EE4\u724C\u3002",
    errGhMissing: "gh CLI \u672A\u5B89\u88C5\uFF1A\u8BF7\u5148\u5B89\u88C5 gh CLI\uFF0C\u518D\u8FDE\u63A5 GitHub \u6216\u4F7F\u7528\u8BBF\u95EE\u4EE4\u724C\u3002",
    errHandoff: "\u4EE4\u724C\u79FB\u4EA4 gh \u51ED\u636E\u5E93\u5931\u8D25\uFF1A\u672A\u4FDD\u5B58\u4EFB\u4F55\u51ED\u636E\u3002\u8BF7\u91CD\u8BD5\uFF1B\u6301\u7EED\u5931\u8D25\u8BF7\u68C0\u67E5 gh \u53EF\u7528\u6027\u3002",
    errGhNotOurs: "\u672C\u673A gh \u767B\u5F55\u975E\u5DE5\u4F5C\u53F0\u521B\u5EFA\uFF0C\u672A\u505A\u6539\u52A8\uFF1B\u5DE5\u4F5C\u53F0\u51ED\u636E\u5DF2\u6E05\u9664\u3002",
    bannerUnhealthy: "\u8FDE\u63A5\u53D7\u635F\uFF1A\u51ED\u636E\u6821\u9A8C\u672A\u901A\u8FC7\uFF0C\u4FEE\u590D\u540E\u624D\u80FD\u7EE7\u7EED\u6444\u53D6\u3002",
    bannerLimited: "GitHub \u4E3B\u9650\u6D41\u4E2D\uFF1A\u6444\u53D6\u6682\u505C\uFF0C\u6062\u590D\u540E\u81EA\u52A8\u7EE7\u7EED\uFF0C\u65E0\u9700\u91CD\u65B0\u6388\u6743\u3002",
    bannerRecheck: "\u91CD\u65B0\u6821\u9A8C",
    compactTitle: "\u8FDE\u63A5\u72B6\u6001",
    enterBtn: "\u8FDB\u5165\u5DE5\u4F5C\u53F0",
    installCta: "\u4E00\u952E\u5B89\u88C5 gh CLI",
    installingCta: "\u6B63\u5728\u540E\u53F0\u5B89\u88C5 gh CLI\u2026",
    reauthCta: "\u91CD\u65B0\u6388\u6743 \xB7 \u8FDE\u63A5 GitHub",
    footNote: "\u51ED\u636E\u4EC5\u5B58\u672C\u673A\uFF1B\u9000\u51FA\u53EA\u89E3\u9664\u7ED1\u5B9A\uFF0C\u4E0D\u5F71\u54CD gh \u767B\u5F55\u6001\u3002",
    installNote: "\u4E00\u952E\u5B89\u88C5\uFF1A\u5B98\u65B9\u53D1\u5E03\u6E90\u4E0B\u8F7D\uFF08\u7EA6 15MB\uFF09\u88C5\u5165\u63D2\u4EF6\u79C1\u6709\u76EE\u5F55\uFF0C\u65E0\u9700 root\u3002",
    installManual: "\u6216\u624B\u52A8\u5B89\u88C5\uFF1Abrew install gh \xB7 winget install GitHub.cli \xB7 sudo apt install gh\uFF0C\u88C5\u5B8C\u81EA\u52A8\u68C0\u6D4B\u3002",
    installFailed: "gh CLI \u5B89\u88C5\u5931\u8D25"
  },
  repoPicker: {
    title: "\u9009\u62E9\u8981\u76D1\u770B\u7684\u4ED3\u5E93",
    discover: "\u4ECE\u6211\u7684 GitHub \u8D26\u53F7\u53D1\u73B0",
    addManually: "\u624B\u52A8\u6DFB\u52A0 owner/repo",
    save: "\u4FDD\u5B58"
  },
  groups: {
    inbox: "\u5F85\u5206\u8BCA",
    triaged: "\u5DF2\u5206\u8BCA",
    gating: "\u5F85\u62CD\u677F",
    building: "\u8FDB\u884C\u4E2D",
    shipped: "\u5DF2\u4EA4\u4ED8",
    closed: "\u5DF2\u5173\u95ED / \u6302\u8D77"
  },
  stats: {
    delivered: "\u4EA4\u4ED8",
    unattended: "\u65E0\u4EBA\u503C\u5B88"
  },
  filters: {
    all: "\u5168\u90E8",
    issues: "Issue",
    pullRequests: "PR",
    repo: "\u4ED3\u5E93",
    urgency: "\u7D27\u6025\u5EA6",
    stage: "\u9636\u6BB5",
    more: "\u66F4\u591A\u7B5B\u9009",
    saveCurrent: "\u5B58\u4E3A\u5E38\u7528",
    pins: "\u5E38\u7528\u8FC7\u6EE4",
    pinRemove: "\u5220"
  },
  urgency: { P0: "P0 \u7ACB\u5373", P1: "P1 \u9AD8", P2: "P2 \u4E2D", P3: "P3 \u4F4E" },
  validity: { high: "\u53EF\u4FE1", medium: "\u5B58\u7591", low: "\u4E0D\u53EF\u4FE1", none: "\u672A\u8BC4" },
  recommendedActions: { start: "\u5F00\u5DE5", feedback: "\u7B49\u53CD\u9988", close: "\u5173\u95ED", hold: "\u6302\u8D77" },
  gates: { G1: "\u5F00\u5DE5\u524D", G2: "\u4EA4\u4ED8\u524D", G3: "\u53D1\u7248\u524D" },
  triage: { confidence: "\u7F6E\u4FE1 {n}" },
  emptyStates: {
    allDone: "\u90FD\u6E05\u5B8C\u4E86\u3002\u6709\u65B0 Issue\uFF0C\u5237\u65B0\u4E00\u4E0B\u5B83\u5C31\u8BFB\u3002",
    noWatch: "\u9009\u51E0\u4E2A\u4F60\u8981\u76EF\u7684\u4ED3\u5E93\uFF0C\u5B83\u5E2E\u4F60\u770B\u7740\u3002",
    pickRepos: "\u4ECE\u6211\u7684\u8D26\u53F7\u9009",
    filtered: "\u5F53\u524D\u8FC7\u6EE4\u4E0B\u6CA1\u6709\u5019\u9009\u3002",
    clearFilters: "\u6E05\u9664\u8FC7\u6EE4"
  },
  intro: { neverRead: "\u5B83\u628A\u4F60\u76EF\u7684\u4ED3\u5E93\u91CC\u65B0\u7684 Issue \u8BFB\u4E00\u904D\uFF0C\u544A\u8BC9\u4F60\u54EA\u4E9B\u503C\u5F97\u505A\u3002" },
  errors: {
    refreshFailed: "\u5237\u65B0\u5931\u8D25\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002",
    noToken: "\u672A\u627E\u5230 GitHub \u51ED\u636E\uFF1A\u8BF7\u914D\u7F6E token\uFF0C\u6216\u5728\u672C\u673A\u767B\u5F55 gh\u3002",
    actionFailed: "\u64CD\u4F5C\u5931\u8D25",
    codes: {
      "gate-requires-gating": "\u8FD9\u4E2A\u5019\u9009\u73B0\u5728\u4E0D\u80FD\u8FD9\u4E48\u64CD\u4F5C\uFF1A\u8981\u5148\u5206\u8BCA\uFF0C\u6216\u7B49\u5B83\u4E0D\u518D\u8FDB\u884C\u4E2D",
      "engine-issue-only": "\u81EA\u52A8\u6267\u884C\u53EA\u670D\u52A1 issue\uFF0CPR \u8BF7\u7528\u300C\u5F00\u5DE5\u300D",
      "run-already-active": "\u8FD9\u4E2A\u5019\u9009\u5DF2\u6709\u6267\u884C\u5728\u8FDB\u884C\uFF0C\u5148\u53D6\u6D88\u6216\u7B49\u5B83\u7ED3\u675F",
      "workspace-not-found": "\u76EE\u5F55\u4E0D\u5B58\u5728\uFF0C\u8BF7\u91CD\u65B0\u9009\u62E9",
      "managed-dir-explicit": "\u6258\u7BA1\u514B\u9686\u8BF7\u7528\u300C\u6258\u7BA1\u514B\u9686\u300D\u6309\u94AE\u8FDB\u5165\uFF0C\u4E0D\u8981\u624B\u586B\u8DEF\u5F84",
      "work-cwd-conflict": "\u8FD9\u4E2A\u5019\u9009\u5DF2\u6709\u4E00\u4E2A\u5728\u4E0D\u540C\u76EE\u5F55\u7684\u5F00\u5DE5\u4F1A\u8BDD\uFF0C\u5148\u7ED3\u675F\u5B83\u6216\u7528\u300C\u53E6\u5F00\u300D",
      "no-work-session": "\u8FD9\u4E2A\u5019\u9009\u6CA1\u6709\u8FDB\u884C\u4E2D\u7684\u5F00\u5DE5\u4F1A\u8BDD",
      "engine-not-wired": "\u5F15\u64CE\u672A\u63A5\u5165\uFF0C\u8FD9\u662F\u90E8\u7F72\u95EE\u9898",
      "work-not-wired": "\u5F00\u5DE5\u4F1A\u8BDD\u672A\u63A5\u5165\uFF0C\u8FD9\u662F\u90E8\u7F72\u95EE\u9898",
      "gh-not-installed": "\u672C\u673A\u6CA1\u6709 gh\uFF0C\u8BF7\u5148\u5B89\u88C5\u5E76\u767B\u5F55",
      "gh-not-authorized": "gh \u8FD8\u6CA1\u767B\u5F55\uFF0C\u8BF7\u5148 gh auth login",
      "gh-not-ours": "\u672C\u673A gh \u767B\u5F55\u4E0D\u662F\u5DE5\u4F5C\u53F0\u521B\u5EFA\u7684\uFF0C\u5DE5\u4F5C\u53F0\u4E0D\u4EE3\u4E3A\u767B\u51FA",
      "credential-unhealthy": "GitHub \u51ED\u636E\u5931\u6548\uFF0C\u8BF7\u91CD\u65B0\u6821\u9A8C\u6216\u66F4\u6362 token",
      "credential-missing": "\u6CA1\u6709\u53EF\u7528\u7684 GitHub \u51ED\u636E",
      "credential-invalid": "GitHub \u4E0D\u63A5\u53D7\u8FD9\u4E2A token\uFF0C\u8BF7\u66F4\u6362\u540E\u91CD\u8BD5",
      "credential-format": "\u51ED\u636E\u683C\u5F0F\u65E0\u6548\uFF0C\u8BF7\u91CD\u65B0\u586B\u5199",
      "token-invalid": "token \u65E0\u6548",
      "auth-required": "\u8BF7\u5148\u8FDE\u63A5 GitHub",
      "already-authorized": "\u5DF2\u7ECF\u8FDE\u63A5\uFF0C\u4E0D\u9700\u8981\u91CD\u590D\u8FDE\u63A5",
      "model-not-in-catalog": "\u6A21\u578B\u4E0D\u5728\u76EE\u5F55\u91CC\uFF0C\u8BF7\u91CD\u65B0\u9009\u62E9",
      "preset-not-in-roster": "\u9884\u8BBE\u4E0D\u5728\u540D\u518C\u91CC\uFF0C\u8BF7\u91CD\u65B0\u9009\u62E9",
      "release-requires-shipped": "\u53EA\u6709\u5DF2\u4EA4\u4ED8\u7684\u5019\u9009\u53EF\u4EE5\u786E\u8BA4\u53D1\u7248",
      "release-already-confirmed": "\u8FD9\u6B21\u4EA4\u4ED8\u5DF2\u7ECF\u786E\u8BA4\u8FC7\u53D1\u7248",
      "refresh-in-progress": "\u6B63\u5728\u5237\u65B0\uFF0C\u8BF7\u7A0D\u5019",
      "feishu-not-wired": "\u98DE\u4E66\u672A\u63A5\u5165",
      "invalid-path": "\u8DEF\u5F84\u65E0\u6548",
      "gate-not-available-in-v1": "\u8FD9\u4E00\u7248\u8FD8\u6CA1\u6709\u8FD9\u9053\u95F8\u95E8",
      "candidate-not-found": "\u5019\u9009\u4E0D\u5B58\u5728\uFF0C\u8BF7\u5237\u65B0\u6E05\u5355",
      "kickoff-failed": "\u5F00\u5DE5\u6D88\u606F\u6CA1\u53D1\u51FA\u53BB\uFF0C\u4F1A\u8BDD\u5DF2\u56DE\u6EDA\uFF0C\u8BF7\u91CD\u8BD5",
      "retry-requires-failed-or-cancelled": "\u53EA\u80FD\u91CD\u8BD5\u5931\u8D25\u6216\u5DF2\u53D6\u6D88\u7684\u8282\u70B9",
      "retry-requires-failed": "\u53EA\u80FD\u91CD\u8BD5\u5931\u8D25\u6216\u5DF2\u53D6\u6D88\u7684\u8282\u70B9",
      "attempt-exhausted": "\u91CD\u8BD5\u6B21\u6570\u5DF2\u7528\u5B8C",
      "blocked-by-gate": "\u5B83\u60F3\u8FD0\u884C\u4E00\u6761\u4E0D\u88AB\u5141\u8BB8\u7684\u547D\u4EE4\uFF0C\u5DF2\u88AB\u62E6\u4E0B\uFF0C\u5176\u5B83\u7684\u6D3B\u4E5F\u90FD\u505C\u4E86",
      "agent-timeout": "\u5B83\u505A\u8FD9\u4EF6\u4E8B\u8D85\u65F6\u4E86\uFF0C\u505C\u4E86\u4E0B\u6765",
      "model-quota": "\u6A21\u578B\u989D\u5EA6\u7528\u5B8C\u4E86\uFF0C\u7B49\u989D\u5EA6\u6062\u590D\u518D\u8BD5",
      "model-rate-limited": "\u6A21\u578B\u9650\u6D41\u4E2D\uFF0C\u7A0D\u7B49\u7247\u523B\u518D\u8BD5",
      "model-no-reply": "\u6A21\u578B\u6CA1\u8BF4\u5B8C\u5C31\u505C\u4E86\uFF0C\u518D\u8BD5\u4E00\u6B21",
      "clone-failed": "\u8FD9\u4E2A\u4ED3\u5E93\u5B83\u62C9\u4E0D\u4E0B\u6765\uFF0C\u68C0\u67E5\u4ED3\u5E93\u540E\u91CD\u8BD5",
      "script-failed": "\u5B83\u81EA\u5DF1\u8DD1\u7684\u6D4B\u8BD5\u6CA1\u901A\u8FC7\uFF0C\u6539\u5B8C\u4F1A\u518D\u8DD1",
      "ci-exhausted": "CI \u4E09\u8F6E\u90FD\u6CA1\u8FC7\uFF0C\u5148\u505C\u4E86\u7B49\u4F60",
      "no-changes": "\u5B83\u770B\u5B8C\u8BF4\u4E0D\u7528\u6539\u2014\u2014\u4E0A\u4E00\u8F6E\u7684\u4FEE\u590D\u53EF\u80FD\u8FD8\u5728\u5206\u652F\u4E0A",
      "ci-error": "CI \u72B6\u6001\u6CA1\u67E5\u5230\uFF0C\u5148\u505C\u4E86",
      "push-guard": "\u5B83\u60F3\u505A\u4E0D\u88AB\u5141\u8BB8\u7684\u6539\u52A8\uFF0C\u88AB\u62E6\u4E0B\u4E86",
      "runner-error": "\u5B83\u6CA1\u505A\u6210\uFF0C\u5148\u505C\u4E86",
      "agent-interrupted": "\u5BBF\u4E3B\u91CD\u542F\u6253\u65AD\u4E86\u5B83\u7684\u4F1A\u8BDD\uFF0C\u70B9\u518D\u8BD5\u4E00\u6B21\u63A5\u7740\u6765",
      "script-timeout": "\u5B83\u8DD1\u6D4B\u8BD5\u8D85\u65F6\u4E86\uFF0C\u505C\u4E86\u4E0B\u6765",
      "triage-parse-failed": "\u5B83\u6CA1\u6309\u683C\u5F0F\u56DE\u8BDD\uFF0C\u8BFB\u4E0D\u51FA\u7ED3\u8BBA",
      "gate-note-required": "\u8981\u6539\u5F97\u5199\u4E00\u53E5\uFF1A\u4F60\u60F3\u8BA9\u5B83\u6539\u4EC0\u4E48",
      "model-login-required": "\u6A21\u578B\u7684\u767B\u5F55\u8FC7\u671F\u4E86\u3002\u5230 DSH \u7684\u6A21\u578B\u8BBE\u7F6E\u91CC\u91CD\u65B0\u767B\u5F55\uFF0C\u518D\u56DE\u6765\u91CD\u8BD5",
      "model-context-overflow": "\u8FD9\u6B21\u8981\u8BFB\u7684\u4E1C\u897F\u592A\u957F\u4E86\uFF0C\u5B83\u6CA1\u505A\u5B8C",
      "stopped": "\u8FD9\u4E00\u6B65\u88AB\u505C\u4E86",
      "run-already-terminal": "\u8FD9\u6B21\u6267\u884C\u5DF2\u7ECF\u7ED3\u675F\u4E86\uFF0C\u4E0D\u7528\u518D\u6536",
      "credentials-service": "\u51ED\u636E\u670D\u52A1\u4E0D\u53EF\u7528\uFF0C\u7A0D\u540E\u518D\u8BD5",
      "cmd-timeout": "\u6709\u4E00\u6761\u547D\u4EE4\u8D85\u65F6\uFF0C\u5DF2\u505C",
      "tools-restrict": "\u5DE5\u5177\u88AB\u9650\u5236\uFF0C\u65E0\u6CD5\u7EE7\u7EED",
      "session-exists": "\u5DF2\u6709\u4E00\u4E2A\u5F00\u5DE5\u5BF9\u8BDD\u5728\u8FDB\u884C",
      "world-contract": "\u5185\u90E8\u5951\u7EA6\u9519\u8BEF",
      "git-push-nonff": "\u63A8\u9001\u88AB\u62D2\uFF08\u8FDC\u7AEF\u6709\u65B0\u63D0\u4EA4\uFF09",
      "pr-create": "\u5F00\u8349\u7A3F PR \u5931\u8D25",
      "candidate-gone": "\u8FD9\u6761\u5019\u9009\u5DF2\u7ECF\u4E0D\u5728\u6E05\u5355\u91CC"
    },
    generic: "\u5B83\u6CA1\u505A\u6210\uFF0C\u539F\u56E0\u8BB0\u5728\u66F4\u591A\u91CC"
  },
  meta: { lastRefreshAt: "\u4E0A\u6B21\u5237\u65B0" },
  stateDot: { running: "\u6267\u884C\u4E2D", gating: "\u5F85\u4F60\u5904\u7406", unread: "\u6709\u672A\u770B\u7ED3\u679C", done: "\u5DF2\u5B8C\u6210", failed: "\u5931\u8D25", idle: "\u5E38\u89C4" },
  candidate: { draft: "\u8349\u7A3F" },
  sessions: { badgeGone: "\u4E0A\u6E38\u5DF2\u5173\u95ED", badgeMissing: "\u4E0D\u5728\u4F1A\u8BDD\u5217\u8868", open: "\u6253\u5F00", another: "\u53E6\u5F00\u4F1A\u8BDD", anotherFailed: "\u53E6\u5F00\u4F1A\u8BDD\u5931\u8D25" },
  review: { openPr: "\u5728 GitHub \u4E0A\u6253\u5F00 PR", hintGitHub: "\u770B\u5B8C\u5728 GitHub \u4E0A\u8F6C\u6B63\u5F0F\u6216\u5173\u95ED\u2014\u2014\u5408\u5E76\u6C38\u8FDC\u7531\u4F60\u51B3\u5B9A\u3002" },
  feishu: { url: "WebHook \u5730\u5740", save: "\u4FDD\u5B58\u5730\u5740", saveOk: "WebHook \u5DF2\u4FDD\u5B58", test: "\u53D1\u4E00\u6761\u8BD5\u8BD5", testOk: "\u6D4B\u8BD5\u6D88\u606F\u5DF2\u53D1\u9001", testFail: "\u6D4B\u8BD5\u53D1\u9001\u5931\u8D25", hint: "\u7C98\u8D34\u7FA4\u673A\u5668\u4EBA\u7684 WebHook \u5730\u5740\uFF08\u5F53\u524D\u652F\u6301\u98DE\u4E66\u7FA4\u673A\u5668\u4EBA\uFF1A\u7FA4\u8BBE\u7F6E \u2192 \u7FA4\u673A\u5668\u4EBA \u2192 \u6DFB\u52A0\u81EA\u5B9A\u4E49\u673A\u5668\u4EBA \u540E\u590D\u5236\uFF09", configured: "\u5DF2\u914D\u7F6E \xB7 \u53EF\u76F4\u63A5\u300C\u53D1\u4E00\u6761\u8BD5\u8BD5\u300D\u9A8C\u8BC1\uFF1B\u7C98\u8D34\u65B0\u5730\u5740\u53EF\u66FF\u6362", placeholderConfigured: "\u5DF2\u914D\u7F6E \u2014\u2014 \u7C98\u8D34\u65B0\u5730\u5740\u53EF\u66FF\u6362", needUrl: "\u8BF7\u5148\u7C98\u8D34 WebHook \u5730\u5740\u518D\u64CD\u4F5C", badPrefix: "\u5730\u5740\u987B\u4EE5 https://open.feishu.cn/open-apis/bot/v2/hook/ \u5F00\u5934" },
  badge: { pending: "\u5F85\u786E\u8BA4 ({n})" },
  delivery: { pending: "\u5F85\u5408\u5E76", merged: "\u5DF2\u5408\u5E76", closed: "\u5DF2\u5173\u95ED" },
  notices: { reviewReady: "\u8349\u7A3F PR #{pr} \u5F00\u597D\u4E86\uFF0C\u7B49\u4F60\u770B\u4E00\u773C\uFF1A{title}", itFailed: "\u5B83\u6CA1\u505A\u6210\uFF08{reason}\uFF09\uFF1A{title}" },
  read: { doing: "\u6B63\u5728\u8BFB {n} \u6761\u2026", failed: "\u5B83\u6CA1\u8BFB\u6210\uFF0C\u7A0D\u540E\u518D\u8BD5", retry: "\u91CD\u8BD5", more: "\u518D\u8BFB 10 \u6761" },
  it: { do: "\u5B83\u505A \xB7 \u81EA\u52A8\u5230\u8349\u7A3F PR\uFF08HOTL\uFF09", started: "\u5DF2\u5F00\u5DE5\uFF08\u65E0\u4EBA\u503C\u5B88\u4E2D\uFF0CPR \u5F00\u597D\u540E\u8FDB\u7B49\u4F60\u770B\uFF09", queuedStart: "\u5DF2\u6392\u961F\uFF08\u5E76\u53D1\u69FD\u7A7A\u51FA\u540E\u81EA\u52A8\u5F00\u5DE5\uFF09", queuedLine: "\u6392\u961F\u4E2D \xB7 \u7A7A\u51FA\u69FD\u4F4D\u81EA\u52A8\u5F00\u5DE5", noci: "\u8FD9\u4E2A\u4ED3\u6CA1\u6709 CI\uFF0C\u6539\u5B8C\u6CA1\u4EBA\u9A8C\uFF0C\u8349\u7A3F\u76F4\u63A5\u7B49\u4F60", truth: { title: "\u653E\u624B\u7ED9\u5B83\u4E4B\u524D\uFF0C\u5148\u8BF4\u5B9E\u8BDD", l1: "\u5B83\u53EA\u5728\u4E00\u4EFD\u6258\u7BA1\u514B\u9686\u91CC\u6539\u6587\u4EF6\uFF0C\u4E0D\u5728\u4F60\u7535\u8111\u4E0A\u8FD0\u884C\u4EFB\u4F55\u4E1C\u897F\u3002", l2: "\u6539\u5B8C\u5B83\u4F1A\u81EA\u5DF1\u5F00\u4E00\u5F20\u8349\u7A3F PR\u2014\u2014\u522B\u4EBA\u770B\u5F97\u5230\uFF0C\u7F72\u540D\u662F\u4F60\u3002", l3: "CI \u66FF\u5B83\u9A8C\u8BC1\uFF1B\u5408\u5E76\u6C38\u8FDC\u7531\u4F60\u51B3\u5B9A\u3002", ok: "\u77E5\u9053\u4E86" } },
  ci: { ok: "\u7EFF", bad: "\u7EA2", wait: "\u6B63\u5728\u8DD1", none: "\u8BE5\u4ED3\u6CA1\u6709 CI", logMore: "CI \u5931\u8D25\u65E5\u5FD7" },
  next: {
    review: { row: "\u7B49\u4F60\u770B\uFF1APR #{n} \xB7 CI {ci}" },
    check: "\u7B49\u4F60\u770B",
    decide: "\u7B49\u4F60\u5B9A",
    working: "\u5728\u505A\u7684",
    done: "\u505A\u5B8C\u4E86",
    shelved: "\u5148\u4E0D\u505A\u7684",
    fail: { retry: "\u518D\u8BD5\u4E00\u6B21", retryLater: "\u665A\u70B9\u518D\u8BD5", mine: "\u6211\u6765\u505A", drop: "\u4E0D\u8981\u4E86", dropped: "\u5DF2\u4E0D\u8981\u4E86 \xB7 \u64A4\u9500", continue: "\u7EE7\u7EED", scriptOther: "\u5B83\u6709\u4E00\u6B65\u6CA1\u8DD1\u8FC7\uFF1A{node}" },
    stopped: { row: "\u88AB\u5168\u505C\u4E86\uFF1A\u53E6\u4E00\u6761\u6D3B\u60F3\u505A\u4E0D\u88AB\u5141\u8BB8\u7684\u4E8B" },
    progress: "\u6B63\u5728\u505A\uFF1A{nodes}",
    progressWorking: "\u6B63\u5728\u505A",
    progressRounds: "\u6B63\u5728\u505A\uFF1A\u7B2C {n} \u8F6E",
    stop: "\u8BA9\u5B83\u505C\u4E0B",
    openTalk: "\u6253\u5F00\u5BF9\u8BDD",
    openedAgo: "\u4E0A\u6B21\u6253\u5F00 {t}",
    wontDo: "\u4E0D\u505A\u4E86",
    say: { prefix: "\u5B83\u8BF4", start: "\u8BE5\u505A", hold: "\u5148\u653E\u7740", close: "\u4E0D\u7528\u505A", high: "\u771F\u95EE\u9898", medium: "\u62FF\u4E0D\u51C6", lowIssue: "\u50CF\u662F\u5047\u7684", lowPr: "\u6709\u95EE\u9898", urgent: "\u5F88\u6025", normal: "\u4E00\u822C", canWait: "\u4E0D\u6025", waiting: "\u7B49\u5BF9\u65B9\u56DE\u590D", unread: "\u5B83\u8FD8\u6CA1\u8BFB", replied: "\u6709\u65B0\u56DE\u590D\u4E86" },
    card: { viewOrigin: "\u5728 GitHub \u4E0A\u770B\u539F\u5E16", history: "\u67E5\u770B\u5386\u53F2", holdBtn: "\u5148\u653E\u7740", dropBtn: "\u4E0D\u505A", held: "\u5DF2\u5148\u653E\u7740", dropped: "\u5DF2\u5B9A\u4E3A\u4E0D\u505A", undo: "\u64A4\u9500", why: "\u4E3A\u4EC0\u4E48\uFF1F", whyPlaceholder: "\u53EF\u9009\u3002\u7559\u4E00\u53E5\uFF0C\u5E2E\u5B83\u4E0B\u6B21\u5224\u5F97\u51C6", noteWhy: "\u8BB0\u4E0B", noted: "\u8BB0\u4E0B\u4E86", lastReject: "\u4F60\u4E0A\u6B21\u8BF4\u8981\u6539\uFF1A{note}", howTested: "\u5B83\u81EA\u5DF1\u8DD1\u7684\u6D4B\u8BD5\uFF1A{result}", testPassed: "\u901A\u8FC7", testFailed: "\u6CA1\u901A\u8FC7", testOutput: "\u6D4B\u8BD5\u8F93\u51FA", changedFiles: "\u6539\u52A8\u6E05\u5355", gateEffect: "\u63A8\u9001\u540E\u6539\u52A8\u4F1A\u4E0A GitHub\uFF0C\u5408\u5E76\u8FD8\u662F\u4F60\u6765\u3002" },
    start: { go: "\u5F00\u5DE5", humanT: "\u6211\u6765\u505A", humanS: "\u5BF9\u8BDD\u5F00\u5DE5 Human In The Loop", autoT: "\u5B83\u6765\u505A", autoS: "\u65E0\u4EBA\u503C\u5B88 Human On The Loop", cancel: "\u64A4\u9500", started: "\u5DF2\u5F00\u5DE5\uFF0C\u5BF9\u8BDD\u5728\u4FA7\u680F\u6253\u5F00" },
    // 我来做（HITL）的收尾句——与 it.started（它做）是两句话；曾误贴无人值守文案（en 一直是此义）
    dir: { managed: "\u5728\u4E00\u4EFD\u6258\u7BA1\u514B\u9686\u91CC\u6539", local: "\u5728\u672C\u5730\u9ED8\u8BA4\u68C0\u51FA\u91CC\u6539", in: "\u5728\u4F60\u7684 {name} \u91CC\u6539 \u203A", change: "\u6362\u4E2A\u76EE\u5F55", unset: "\u8FD8\u6CA1\u9009\u76EE\u5F55", unsetNote: "\u70B9\u4E00\u4E0B\u9009\u4E00\u4E2A\uFF1B\u4E0D\u9009\u7684\u8BDD\uFF0C\u70B9\u300C\u5F00\u5DE5\u300D\u65F6\u4F1A\u8BF7\u4F60\u9009", gone: "\u76EE\u5F55\u627E\u4E0D\u5230\u4E86", goneNote: "\u91CD\u65B0\u9009\u4E00\u4E2A\uFF1B\u4E0D\u7BA1\u5B83\u7684\u8BDD\uFF0C\u70B9\u300C\u5F00\u5DE5\u300D\u65F6\u4F1A\u518D\u8BF7\u4F60\u9009" }
  },
  batch: { selected: "\u5DF2\u9009 {n}", override: "\u6279\u91CF\u6539\u5B83\u7684\u5224\u65AD", reasonPlaceholder: "\u7EDF\u4E00\u7406\u7531\uFF08by:human \u7559\u75D5\uFF09", done: "\u5B8C\u6210 {ok}\uFF0C\u5931\u8D25 {fail}", formValidity: "\u771F\u5B9E\u6027", formUrgency: "\u7D27\u6025\u5EA6", formAction: "\u5EFA\u8BAE\u52A8\u4F5C" },
  batch2: { more: "\u6279\u91CF", exit: "\u9000\u51FA\u6279\u91CF", hold: "\u5148\u653E\u7740\u6240\u9009", drop: "\u4E0D\u505A\u6240\u9009" },
  actions: { more: "\u66F4\u591A", triageBatch: "\u8BA9\u5B83\u8BFB", override: "\u4FDD\u5B58\u4EBA\u5DE5\u5224\u65AD", overrideGroup: "\u4EBA\u5DE5\u63A8\u7FFB\uFF08\u8BDA\u5B9E\u7559\u75D5 by:human\uFF09", reason: "\u7406\u7531", moveTo: "\u79FB\u5230", pass: "\u653E\u884C", reject: "\u9A73\u56DE", copyPackage: "\u590D\u5236\u4EFB\u52A1\u5305", cancelRun: "\u53D6\u6D88\u6267\u884C", retryRun: "\u91CD\u8BD5\u8BE5\u8282\u70B9" },
  run: {
    status: { running: "\u6267\u884C\u4E2D", waiting: "\u5F85\u4F60\u653E\u884C", succeeded: "\u5DF2\u4EA4\u4ED8", failed: "\u5931\u8D25", cancelled: "\u5DF2\u53D6\u6D88" },
    workspaceCloning: "\u5DE5\u4F5C\u533A\u514B\u9686\u4E2D",
    tabNodes: "\u8282\u70B9",
    tabHistory: "\u5386\u53F2",
    tabArtifacts: "\u5DE5\u4EF6",
    emptyArtifacts: "\u6682\u65E0\u5DE5\u4EF6",
    detail: "\u8BE6\u60C5",
    emptyHistory: "\u6682\u65E0\u5386\u53F2\u4E8B\u4EF6"
  },
  nodeState: { pending: "\u5F85\u8C03\u5EA6", ready: "\u5C31\u7EEA", skipped: "\u5DF2\u8DF3\u8FC7" },
  wizard: { stepStart: "\u9009\u62E9\u8D77\u70B9", stepIdentity: "\u89D2\u8272\u8EAB\u4EFD", stepReview: "\u786E\u8BA4\u4E0E\u4FDD\u5B58", blank: "\u7A7A\u767D\u8D77\u6B65", copySuffix: "\uFF08\u526F\u672C\uFF09", next: "\u4E0B\u4E00\u6B65", back: "\u4E0A\u4E00\u6B65" },
  palette: { title: "\u547D\u4EE4\u9762\u677F", placeholder: "\u8F93\u5165\u4EE5\u7B5B\u9009\u52A8\u4F5C\u2026", empty: "\u6CA1\u6709\u5339\u914D\u7684\u52A8\u4F5C" },
  peek: { title: "\u5019\u9009\u9884\u89C8", close: "\u5173\u95ED", history: "\u6700\u8FD1\u52A8\u6001", gates: "\u95F8\u95E8", package: "\u4EFB\u52A1\u5305", none: "\u672A\u751F\u6210" },
  nodeType: { agent: "agent \u8282\u70B9", script: "script \u8282\u70B9", gate: "\u4EBA\u5DE5\u95F8\u95E8" },
  kbd: { title: "\u952E\u76D8\u5FEB\u6377\u952E", jk: "j / k\uFF1A\u4E0A\u4E0B\u79FB\u52A8", enter: "Enter / Space\uFF1A\u5C55\u5F00\u6216\u6536\u8D77", x: "x\uFF1A\u52FE\u9009\u5F53\u524D\u884C", peek: "p\uFF1A\u9884\u89C8\u5F53\u524D\u884C", help: "?\uFF1A\u672C\u5E2E\u52A9", close: "\u5173\u95ED" },
  gateV1Hint: "\u6267\u884C\u73AF v2\uFF1AG1/G2 \u4EBA\u5DE5\u653E\u884C\uFF1BG3 \u53D1\u7248\u95F8\u4E8E\u540E\u7EED\u7248\u672C\u5F00\u653E",
  work: {
    startBtn: "\u5F00\u5DE5",
    // 收敛 M2 Task 14：主按钮文案（等于「我来开」）
    openBtn: "\u6253\u5F00\u4F1A\u8BDD",
    openPending: "\u4F1A\u8BDD\u4ECD\u5728\u5217\u8868\u540C\u6B65\u4E2D\uFF0C\u7A0D\u540E\u4ECE\u4F1A\u8BDD\u5217\u8868\u6253\u5F00\u3002",
    startFailed: "\u5F00\u5DE5\u5931\u8D25",
    endSession: "\u7ED3\u675F\u4F1A\u8BDD",
    pickTitle: "\u9009\u62E9\u5F00\u5DE5\u5DE5\u4F5C\u533A",
    pickLocal: "\u672C\u5730\u9ED8\u8BA4\u68C0\u51FA\uFF08~/workspace/\u4ED3\u76EE\u5F55\uFF09",
    pickBrowse: "\u9009\u62E9\u76EE\u5F55\u2026",
    pickManaged: "\u6258\u7BA1\u514B\u9686\uFF08dsh-l \u6570\u636E\u76EE\u5F55\uFF0C\u6309\u5019\u9009\u5F00\u5206\u652F\uFF09",
    pickCancel: "\u53D6\u6D88",
    pickUnavailable: "\u5F53\u524D\u73AF\u5883\u4E0D\u652F\u6301\u76EE\u5F55\u9009\u62E9\u2014\u2014\u8BF7\u7528\u300C\u672C\u5730\u9ED8\u8BA4\u68C0\u51FA\u300D\u6216\u300C\u6258\u7BA1\u514B\u9686\u300D",
    pickProceed: "\u4ECD\u8981\u5728\u6B64\u76EE\u5F55\u5F00\u5DE5",
    dirtyHint: "\u8BE5\u76EE\u5F55\u6709\u672A\u63D0\u4EA4\u6539\u52A8\u2014\u2014\u4E0D\u4F1A\u88AB\u52A8\u5230\uFF0C\u4F46\u5F00\u5DE5\u524D\u8BF7\u81EA\u884C\u786E\u8BA4\u3002",
    pickBrowseFailed: "\u76EE\u5F55\u9009\u62E9\u4E0D\u53EF\u7528\uFF0C\u8BF7\u6539\u7528\u5176\u5B83\u65B9\u5F0F\u3002",
    dirMemory: "\u5F00\u5DE5\u76EE\u5F55\uFF1A{dir}",
    dirFirst: "\u9996\u6B21\u5F00\u5DE5\uFF0C\u5148\u9009\u76EE\u5F55",
    dirManaged: "\u6258\u7BA1\u514B\u9686",
    dirGone: "\u8BB0\u4F4F\u7684\u76EE\u5F55\u5DF2\u4E0D\u5B58\u5728\uFF0C\u8BF7\u91CD\u65B0\u9009\u62E9",
    pickLocalFailed: "\u672C\u5730\u9ED8\u8BA4\u68C0\u51FA\u672A\u547D\u4E2D\uFF08~/workspace/<\u4ED3\u540D> \u4E0D\u5B58\u5728\uFF09",
    appearsDefault: "\u672C\u5730\u9ED8\u8BA4\u68C0\u51FA {dir}\uFF1A\u4F1A\u8BDD\u5C06\u51FA\u73B0\u5728 {where}",
    appearsPick: "\u9009\u62E9\u76EE\u5F55\u2026\uFF1A\u9009\u597D\u540E\u663E\u793A\u4F1A\u8BDD\u5C06\u51FA\u73B0\u5728\u54EA",
    appearsManaged: "\u6258\u7BA1\u514B\u9686\uFF1A\u4F1A\u8BDD\u5C06\u51FA\u73B0\u5728 DSH Loop Forge",
    appearsAt: "\u4F1A\u8BDD\u5C06\u51FA\u73B0\u5728 {where}",
    ungrouped: "\u672A\u5206\u7EC4",
    changeDir: "\u6362\u4E2A\u76EE\u5F55\u5F00\u5DE5\u2026"
  },
  settings: { title: "\u8BBE\u7F6E", save: "\u4FDD\u5B58", followDefault: "\u8DDF\u968F\u9ED8\u8BA4", notInCatalog: "\uFF08\u4E0D\u5728\u76EE\u5F55\u4E2D\uFF09", policyAsk: "\u6BCF\u6B21\u5148\u95EE\u6211", policyNever: "\u81EA\u52A8\u653E\u884C", policyNeverConfirm: "\u8BBE\u4E3A\u300C\u81EA\u52A8\u653E\u884C\u300D\u540E\uFF0C\u65B0\u5F00\u5DE5\u4F1A\u8BDD\u5185\u7684\u5DE5\u5177\u8C03\u7528\u5C06\u4E0D\u518D\u9010\u6761\u8BE2\u95EE\u3001\u81EA\u52A8\u6267\u884C\u3002\u786E\u8BA4\u4FDD\u5B58\uFF1F" },
  settings2: { notifyTitle: "WebHook \u901A\u77E5", more: "\u66F4\u591A\u8BBE\u7F6E", workTitle: "\u5F00\u5DE5\u5BF9\u8BDD", workSub: "\u70B9\u300C\u6211\u6765\u505A\u300D\u65F6\u5F00\u7684\u90A3\u4E2A\u5BF9\u8BDD", labelModel: "\u6A21\u578B", labelPreset: "\u9884\u8BBE", labelPolicy: "\u5DE5\u5177\u8C03\u7528", policyHint: "\u5B83\u6539\u6587\u4EF6\u3001\u8DD1\u547D\u4EE4\u524D\u8981\u4E0D\u8981\u5148\u95EE\u4F60", autoTitle: "\u5B83\u505A \xB7 \u81EA\u52A8\u6267\u884C", concurrent: "\u540C\u65F6\u81EA\u52A8\u6267\u884C\u4E0A\u9650\uFF081\u20135\uFF09", concurrentHint: "\u6392\u961F\u4E2D\u7684\u4EFB\u52A1\u5728\u69FD\u4F4D\u7A7A\u51FA\u540E\u81EA\u52A8\u5F00\u5DE5" },
  announce: { done: "\u5DF2\u5F00\u5DE5", pass: "\u5DF2\u653E\u884C", reject: "\u5DF2\u9A73\u56DE", cancel: "\u5DF2\u53D6\u6D88\u6267\u884C", retry: "\u5DF2\u91CD\u8BD5", hold: "\u5DF2\u5148\u653E\u7740", drop: "\u5DF2\u5B9A\u4E3A\u4E0D\u505A", undo: "\u5DF2\u64A4\u9500", noted: "\u8BB0\u4E0B\u4E86", override: "\u5DF2\u6539\u5224\u65AD", release: "\u5DF2\u786E\u8BA4\u53D1\u7248", resumed: "\u5DF2\u7EE7\u7EED" }
};

// src/client/locale/en.mjs
var en = {
  panelLabel: "DSH Loop Forge",
  refresh: "Refresh",
  refreshing: "Refreshing\u2026",
  watchedRepos: "Watched repos",
  sections: { intake: "Intake" },
  intake: { repos: "watched repos", none: "No repositories watched yet" },
  auth: {
    loading: "Connecting the workbench\u2026",
    loginTitle: "Connect code repositories and let agents deliver autonomously",
    deviceNote: "No username typing required \u2014 you enter the workbench automatically once authorized.",
    deviceExpiresIn: "expires in ~{n} min",
    deviceExpired: "The device code expired. Start the authorization again.",
    deviceFailed: "Authorization failed",
    enterBtn: "Enter workbench",
    connected: "Connected",
    logout: "Sign out",
    logoutHint: "Signing out only unbinds the workbench; the local gh login stays. Run gh auth logout in a terminal to revoke it fully."
  },
  // cred.* (Task 8): authorization card / gate rows / credential kv / dual methods / degraded banner.
  // Constraint (review R1-11): always static literal keys in components (state→key maps live in the component), never build key names by concatenation.
  cred: {
    cardTitle: "GitHub repository authorization",
    badgeUnset: "Not set up",
    badgeOk: "Configured",
    badgeBusy: "Verifying",
    badgeErr: "Error",
    badgeLimited: "Rate limited",
    subUnset: "Device-flow authorization \xB7 no token copying",
    subNoGh: "Install gh CLI first, then connect GitHub",
    subInstalling: "Installing gh CLI in the background\u2026",
    subPat: "Access token \xB7 verified before saving",
    subOk: "Personal access token \xB7 valid",
    subDevice: "Device-flow authorization \xB7 awaiting confirmation",
    subErr: "Credential verification failed",
    subLimited: "Credential healthy \xB7 primary rate limit in effect",
    subFlowOk: "Device-flow authorization \xB7 token valid",
    gate1: "gh CLI",
    gate2: "gh sign-in",
    gate3: "Credential check",
    g1Ok: "installed",
    g1Bad: "not installed",
    g1Wait: "installing in the background\u2026",
    g2Ok: "signed in",
    g2Bad: "not signed in",
    g2Wait: "waiting for gh CLI",
    g3WaitDevice: "waiting for your confirmation on GitHub",
    g3WaitAuto: "verified automatically after authorization",
    g3WaitVerify: "waiting for gh sign-in and credential check",
    g3WaitHanding: "authorized \u2014 verifying the credential\u2026",
    g3BadInvalid: "token broken (authorize again)",
    g3Ok: "token valid",
    g3BadUnset: "no workbench credential provided",
    g3BadScope: "token lacks the repo scope (classic tokens need repo, or use a fine-grained token)",
    g3OkLimited: "credential valid \xB7 rate limit is not a credential problem",
    kvSource: "Source",
    kvScopes: "Scopes",
    kvChecked: "Last checked",
    kvUsed: "Used for",
    kvUsedValue: "Ingesting candidates, discovering repositories, executor clone and delivery push.",
    srcDeviceFlow: "GitHub authorization (device flow) \xB7 token lives in the gh credential store",
    srcPat: "Personal access token (manual) \xB7 token lives in the gh credential store",
    srcGh: "Local gh sign-in (created outside the workbench)",
    scopeFineGrained: "Fine-grained token \xB7 permissions judged per repository",
    checkedValid: "token valid",
    checkedNever: "not verified yet",
    checkedBroken: "missing scopes",
    checkedJustNow: "just now",
    checkedAgoSuffix: "min ago",
    connectBtn: "Connect GitHub",
    patBtn: "Use access token",
    switchToPat: "Switch to access token",
    switchToDevice: "Switch to device flow",
    deviceWaiting: "Waiting for you to authorize on GitHub\u2026",
    copy: "Copy",
    patTitle: "Access token (PAT)",
    patPlaceholder: "ghp_\xB7\xB7\xB7\xB7 or github_pat_\xB7\xB7\xB7\xB7",
    patShow: "Show",
    patHide: "Hide",
    patSave: "Verify & save",
    patCancel: "Cancel",
    patHint: "Saved only after verification and hand-off to the gh credential store (needs gh installed); classic tokens need repo and read:org, fine-grained authorize per repository. Saving overwrites your existing credential.",
    deleteBtn: "Delete credential",
    recheck: "Re-verify",
    patReplace: "Replace access token",
    deleteConfirmTitle: "Delete the GitHub repository authorization?",
    deleteGhLogout: "Also sign out of local gh",
    deleteGhLogoutHint: "only selectable when this gh login was created by the workbench",
    deleteConfirm: "Delete",
    deleteCancel: "Cancel",
    errTokenInvalid: "Token verification failed (possibly expired): authorize again.",
    errRateLimited: "GitHub rate limited: will recover automatically, no re-authorization needed.",
    errInvalid: "Token verification failed: check it and retry.",
    errFormat: "Invalid token format: 1-4096 characters, no whitespace.",
    errMissing: "No workbench credential provided yet.",
    errUnhealthy: "Credential is broken: reconnect to fix.",
    errVerifyFailed: "Verification temporarily failed (network): retry later \u2014 the token itself may be fine.",
    errDeviceStart: "Device flow failed to start: GitHub rejected the request (network or configuration issue). Retry later; if it persists, use an access token instead.",
    errGhMissing: "gh CLI is not installed: install gh CLI before connecting GitHub or using an access token.",
    errHandoff: "Failed to hand the token to the gh credential store: nothing was saved. Retry; if it persists, check gh availability.",
    errGhNotOurs: "The local gh sign-in was not created by the workbench and was left untouched; the workbench credential was removed.",
    bannerUnhealthy: "Connection broken: credential verification failed, fix it before ingesting again.",
    bannerLimited: "GitHub primary rate limit: ingestion paused, resumes automatically \u2014 no re-authorization needed.",
    bannerRecheck: "Re-verify",
    compactTitle: "Connection",
    enterBtn: "Enter workbench",
    installCta: "Install gh CLI for me",
    installingCta: "Installing gh CLI in the background\u2026",
    reauthCta: "Re-authorize \xB7 Connect GitHub",
    footNote: "Credentials stay on this machine; signing out only unbinds and never touches your gh login.",
    installNote: "One-click install: downloaded from the official release (about 15MB) into the plugin's private directory, no root.",
    installManual: "Or install manually: brew install gh \xB7 winget install GitHub.cli \xB7 sudo apt install gh \u2014 detected automatically once done.",
    installFailed: "gh CLI install failed"
  },
  repoPicker: {
    title: "Choose repositories to watch",
    discover: "Discover from my GitHub account",
    addManually: "Add owner/repo manually",
    save: "Save"
  },
  groups: {
    inbox: "Inbox",
    triaged: "Triaged",
    gating: "Awaiting decision",
    building: "In progress",
    shipped: "Shipped",
    closed: "Closed & held"
  },
  stats: {
    delivered: "Delivered",
    unattended: "Unattended"
  },
  filters: {
    all: "All",
    issues: "Issues",
    pullRequests: "PRs",
    repo: "Repository",
    urgency: "Urgency",
    stage: "Stage",
    more: "More filters",
    saveCurrent: "Save as pinned",
    pins: "Pinned filters",
    pinRemove: "Remove"
  },
  urgency: { P0: "P0 now", P1: "P1 high", P2: "P2 medium", P3: "P3 low" },
  validity: { high: "credible", medium: "doubtful", low: "not credible", none: "unrated" },
  recommendedActions: { start: "start", feedback: "await feedback", close: "close", hold: "hold" },
  gates: { G1: "before build", G2: "before ship", G3: "before release" },
  triage: { confidence: "Confidence {n}" },
  emptyStates: {
    allDone: "All clear. Refresh and it will read any new issues.",
    noWatch: "Pick a few repos to watch, and it will keep an eye on them.",
    pickRepos: "Pick from my account",
    filtered: "No candidates match the current filters.",
    clearFilters: "Clear filters"
  },
  intro: { neverRead: "It reads the new issues in the repos you watch and tells you which ones are worth doing." },
  errors: {
    refreshFailed: "Refresh failed. Please retry later.",
    noToken: "No GitHub credential found: configure a token or sign in to gh on this machine.",
    actionFailed: "Action failed",
    codes: {
      "gate-requires-gating": "This candidate cannot do that right now: triage it first, or wait until it is no longer in progress",
      "engine-issue-only": "Automatic runs serve issues only; for a PR use Start work",
      "run-already-active": "This candidate already has a run in progress \u2014 cancel it or wait",
      "workspace-not-found": "That directory does not exist \u2014 pick again",
      "managed-dir-explicit": "Use the Managed clone button to enter a managed clone; do not type its path",
      "work-cwd-conflict": "This candidate already has a work session in a different directory \u2014 end it or use Start another",
      "no-work-session": "This candidate has no work session in progress",
      "engine-not-wired": "The engine is not wired \u2014 this is a deployment problem",
      "work-not-wired": "Work sessions are not wired \u2014 this is a deployment problem",
      "gh-not-installed": "gh is not installed here \u2014 install it and sign in",
      "gh-not-authorized": "gh is not signed in \u2014 run gh auth login first",
      "gh-not-ours": "The local gh sign-in was not created by the workbench, so the workbench does not log it out",
      "credential-unhealthy": "The GitHub credential is unhealthy \u2014 re-verify it or replace the token",
      "credential-missing": "No usable GitHub credential",
      "credential-invalid": "GitHub rejected this token \u2014 replace it and try again",
      "credential-format": "The credential is malformed \u2014 enter it again",
      "token-invalid": "The token is invalid",
      "auth-required": "Connect GitHub first",
      "already-authorized": "Already connected \u2014 no need to connect again",
      "model-not-in-catalog": "That model is not in the catalog \u2014 pick again",
      "preset-not-in-roster": "That preset is not in the roster \u2014 pick again",
      "release-requires-shipped": "Only a delivered candidate can confirm a release",
      "release-already-confirmed": "The release for this delivery was already confirmed",
      "refresh-in-progress": "Refreshing \u2014 please wait",
      "feishu-not-wired": "Feishu is not wired",
      "invalid-path": "Invalid path",
      "gate-not-available-in-v1": "This gate is not available in this version yet",
      "candidate-not-found": "Candidate not found \u2014 refresh the list",
      "kickoff-failed": "The kickoff message could not be sent; the session was rolled back \u2014 try again",
      "retry-requires-failed-or-cancelled": "Only a failed or cancelled node can be retried",
      "retry-requires-failed": "Only a failed or cancelled node can be retried",
      "attempt-exhausted": "No retries left",
      "blocked-by-gate": "It tried to run a command that is not allowed; that command was blocked and every other run was stopped too",
      "agent-timeout": "It ran out of time and stopped",
      "model-quota": "Model quota is used up \u2014 try again after it resets",
      "model-rate-limited": "Model is rate-limited \u2014 try again shortly",
      "model-no-reply": "The model stopped mid-answer \u2014 try again",
      "clone-failed": "It could not clone this repository \u2014 check the repo and retry",
      "script-failed": "Its own test run failed \u2014 it will fix and re-run",
      "ci-exhausted": "CI failed three rounds; it stopped and waits for you",
      "no-changes": "It looked and decided no changes were needed \u2014 the previous fix may still be on the branch",
      "ci-error": "Couldn't read CI status; it stopped",
      "push-guard": "It tried something not allowed and was blocked",
      "runner-error": "It didn't make it; stopped and waits",
      "agent-interrupted": "The host restart interrupted its session; hit retry to continue",
      "script-timeout": "Its test run timed out and stopped",
      "triage-parse-failed": "It replied in an unreadable format \u2014 no verdict",
      "gate-note-required": "Changing requires a note: say what you want changed",
      "model-login-required": "The model sign-in expired. Sign in again in DSH's model settings, then come back and retry",
      "model-context-overflow": "Too much to read this time \u2014 it didn't finish",
      "stopped": "This step was stopped",
      "run-already-terminal": "This run already finished \u2014 nothing to dismiss",
      "credentials-service": "Credentials service unavailable, try later",
      "cmd-timeout": "A command timed out",
      "tools-restrict": "Tools were restricted",
      "session-exists": "A work session is already open",
      "world-contract": "Internal contract error",
      "git-push-nonff": "Push rejected (remote moved ahead)",
      "pr-create": "Failed to open the draft PR",
      "candidate-gone": "This candidate is no longer on the list"
    },
    generic: "It didn't finish \u2014 the reason is in More"
  },
  meta: { lastRefreshAt: "Last refresh" },
  stateDot: { running: "Running", gating: "Needs you", unread: "Unseen results", done: "Done", failed: "Failed", idle: "Idle" },
  candidate: { draft: "draft" },
  sessions: { badgeGone: "Upstream closed", badgeMissing: "Not in session list", open: "Open", another: "Start another", anotherFailed: "Start another failed" },
  review: { openPr: "Open the PR on GitHub", hintGitHub: "When you have looked, mark it ready or close it on GitHub \u2014 merging is always your call." },
  feishu: { url: "WebHook URL", save: "Save address", saveOk: "Webhook saved", test: "Send a test", testOk: "Test message sent", testFail: "Test send failed", hint: "Paste the webhook URL of a Feishu group bot (group settings \u2192 bots \u2192 add a custom bot, then copy)", needUrl: "Paste the webhook URL first", badPrefix: "The URL must start with https://open.feishu.cn/open-apis/bot/v2/hook/", hint: "Paste the webhook URL of a group bot (currently Feishu group bots: group settings \u2192 bots \u2192 add a custom bot, then copy)", configured: "Configured \u2014 you can send a test directly; paste a new URL to replace", placeholderConfigured: "Configured \u2014 paste a new URL to replace", needUrl: "Paste the WebHook URL first", badPrefix: "The URL must start with https://open.feishu.cn/open-apis/bot/v2/hook/" },
  badge: { pending: "Pending ({n})" },
  delivery: { pending: "Awaiting merge", merged: "Merged", closed: "Closed" },
  notices: { reviewReady: "Draft PR #{pr} is ready for your eyes: {title}", itFailed: "It didn't make it ({reason}): {title}" },
  read: { doing: "Reading {n}\u2026", failed: "It couldn't read them \u2014 try again later", retry: "Retry", more: "Read 10 more" },
  it: { do: "It does it \xB7 auto to draft PR (HOTL)", started: "Started (unattended \u2014 the draft PR lands in Awaiting you)", queuedStart: "Queued (starts automatically when a slot frees up)", queuedLine: "Queued \xB7 starts when a slot frees", noci: "This repo has no CI \u2014 nothing will verify it; the draft waits for you", truth: { title: "Honest words before you let go", l1: "It only edits files inside a managed clone; it runs nothing on your machine.", l2: "When done it opens a draft PR \u2014 public, authored as you.", l3: "CI verifies it; merging is always your call.", ok: "Got it" } },
  ci: { ok: "green", bad: "red", wait: "running", none: "no CI in this repo", logMore: "CI failure log" },
  next: {
    review: { row: "Needs you: PR #{n} \xB7 CI {ci}" },
    check: "Check",
    decide: "Decide",
    working: "Working",
    done: "Done",
    shelved: "Shelved",
    fail: { retry: "Try again", retryLater: "Try later", mine: "I'll do it", drop: "Discard", dropped: "Discarded \xB7 Undo", continue: "Resume", scriptOther: "One step didn't run: {node}" },
    stopped: { row: "Stopped: another task tried something not allowed" },
    progress: "Working on: {nodes}",
    progressWorking: "Working",
    progressRounds: "Working \xB7 round {n}",
    stop: "Stop it",
    openTalk: "Open the conversation",
    openedAgo: "Last opened {t}",
    wontDo: "Won't do",
    say: { prefix: "It says ", start: "do it", hold: "later", close: "skip", high: "real", medium: "unsure", lowIssue: "looks fake", lowPr: "has problems", urgent: "urgent", normal: "normal", canWait: "can wait", waiting: "waiting on them", unread: "Not read yet", replied: "New replies" },
    card: { viewOrigin: "View the original on GitHub", history: "History", holdBtn: "Later", dropBtn: "Won't do", held: "Shelved for now", dropped: "Marked as won't do", undo: "Undo", why: "Why?", whyPlaceholder: "Optional. One line helps it judge better next time", noteWhy: "Save", noted: "Saved", lastReject: "You asked to change: {note}", howTested: "Its own test run: {result}", testPassed: "passing", testFailed: "failing", testOutput: "Test output", changedFiles: "Changed files", gateEffect: "After this, the changes go to GitHub \u2014 merging is still yours." },
    start: { go: "Start work", humanT: "I'll do it", humanS: "kick off in a conversation Human In The Loop", autoT: "It'll do it", autoS: "unattended Human On The Loop", cancel: "Undo", started: "Started \u2014 the conversation opens in the sidebar" },
    dir: { managed: "It works in a managed clone", local: "It works in the default local checkout", in: "It works in your {name} \u203A", change: "Pick a different directory", unset: "No directory chosen yet", unsetNote: "Click to pick one; otherwise you'll be asked when you press Start work", gone: "Directory not found", goneNote: "Pick another one; otherwise you'll be asked again when you press Start work" }
  },
  batch: { selected: "Selected {n}", override: "Change its judgment", reasonPlaceholder: "Shared reason (recorded as by:human)", done: "{ok} done, {fail} failed", formValidity: "Validity", formUrgency: "Urgency", formAction: "Action" },
  batch2: { more: "Batch", exit: "Leave batch mode", hold: "Shelve selected", drop: "Won't do selected" },
  actions: { more: "More", triageBatch: "Have it read", override: "Save my judgment", overrideGroup: "Manual override (recorded as by:human)", reason: "Reason", moveTo: "Move to", pass: "Pass", reject: "Reject", copyPackage: "Copy task package", cancelRun: "Cancel run", retryRun: "Retry node" },
  run: {
    status: { running: "Running", waiting: "Waiting for you", succeeded: "Delivered", failed: "Failed", cancelled: "Cancelled" },
    workspaceCloning: "Cloning workspace",
    tabNodes: "Nodes",
    tabHistory: "History",
    tabArtifacts: "Artifacts",
    emptyArtifacts: "No artifacts",
    detail: "Details",
    emptyHistory: "No history events"
  },
  nodeState: { pending: "Pending", ready: "Ready", skipped: "Skipped" },
  wizard: { stepStart: "Choose a starting point", stepIdentity: "Role identity", stepReview: "Review and save", blank: "Start blank", copySuffix: " (copy)", next: "Next", back: "Back" },
  palette: { title: "Command palette", placeholder: "Type to filter actions\u2026", empty: "No matching actions" },
  peek: { title: "Candidate preview", close: "Close", history: "Recent activity", gates: "Gates", package: "Task package", none: "Not created" },
  nodeType: { agent: "agent node", script: "script node", gate: "human gate" },
  kbd: { title: "Keyboard shortcuts", jk: "j / k: move up/down", enter: "Enter / Space: expand or collapse", x: "x: toggle row selection", peek: "p: preview current row", help: "?: this help", close: "Close" },
  gateV1Hint: "Loop v2: G1/G2 human gates; the G3 release gate opens later",
  work: {
    startBtn: "Start work",
    // 收敛 M2 Task 14: primary action (start it yourself)
    openBtn: "Open session",
    openPending: "Session is still syncing into the list \u2014 open it from the session list shortly.",
    startFailed: "Start failed",
    endSession: "End session",
    pickTitle: "Pick a workspace to start in",
    pickLocal: "Local default checkout (~/workspace/<repo>)",
    pickBrowse: "Choose directory\u2026",
    pickManaged: "Managed clone (dsh-l data dir, branch per candidate)",
    pickCancel: "Cancel",
    pickUnavailable: "Directory picking is not available in this environment \u2014 use the local checkout or a managed clone",
    pickProceed: "Start in this directory anyway",
    dirtyHint: "This directory has uncommitted changes \u2014 dsh-l will not touch them, but please double-check before starting.",
    pickBrowseFailed: "Directory picker unavailable \u2014 use another option.",
    dirMemory: "Starts in: {dir}",
    dirFirst: "First start: pick a directory",
    dirManaged: "Managed clone",
    dirGone: "The remembered directory no longer exists \u2014 pick again",
    pickLocalFailed: "Local default checkout not found (~/workspace/<repo> does not exist)",
    appearsDefault: "Local default checkout {dir}: the session appears under {where}",
    appearsPick: "Pick a directory\u2026: its workspace shows after you pick",
    appearsManaged: "Managed clone: the session appears under DSH Loop Forge",
    appearsAt: "The session appears under {where}",
    ungrouped: "Ungrouped",
    changeDir: "Start in another directory\u2026"
  },
  settings: { title: "Settings", save: "Save", followDefault: "Follow default", notInCatalog: "(not in catalog)", policyAsk: "Ask me first", policyNever: "Auto-approve", policyNeverConfirm: 'With "Auto-approve", tool calls in newly created work sessions run without per-call confirmation. Save anyway?' },
  settings2: { notifyTitle: "Webhook", more: "More settings", workTitle: "Work session", workSub: "The conversation that opens when you pick \u201CI\u2019ll do it\u201D", labelModel: "Model", labelPreset: "Preset", labelPolicy: "Tool calls", policyHint: "Whether it asks you before editing files or running commands", autoTitle: "It does it \xB7 automation", concurrent: "Concurrent automation limit (1\u20135)", concurrentHint: "Queued tasks start automatically when a slot frees" },
  announce: { done: "Started", pass: "Approved", reject: "Rejected", cancel: "Run cancelled", retry: "Retried", hold: "Shelved", drop: "Marked as won't do", undo: "Undone", noted: "Saved", override: "Judgment updated", release: "Release confirmed", resumed: "Resumed" }
};

// src/client/i18n.mjs
var flatten = (d, p = "") => Object.fromEntries(Object.entries(d).flatMap(([k, v]) => typeof v === "string" ? [[p + k, v]] : Object.entries(flatten(v, p + k + "."))));
var TABLES = { "zh-CN": flatten(zhCN), en: flatten(en) };
function normalizeLang(value) {
  return typeof value === "string" && /^en\b/i.test(value) ? "en" : "zh-CN";
}
function makeT(lang) {
  const table = TABLES[lang] ?? TABLES["zh-CN"];
  return (key) => table[key] ?? key;
}
function createLangSource(ctx, nav = globalThis.navigator) {
  let lang = normalizeLang(nav?.language);
  const subscribers = /* @__PURE__ */ new Set();
  const set = (value) => {
    const next = normalizeLang(value);
    if (next === lang) return;
    lang = next;
    for (const fn of subscribers) fn(lang);
  };
  if (typeof ctx?.inject === "function") {
    ctx.inject(["locale"], (c) => {
      set(c.locale.getSnapshot().active);
      c.on("locale/change", (snap) => set(snap.active));
    });
  }
  return {
    get: () => lang,
    subscribe(fn) {
      subscribers.add(fn);
      return () => subscribers.delete(fn);
    }
  };
}
function bindNoticeLang(lang, { write, onChange = () => {
} } = {}) {
  write(lang.get());
  return lang.subscribe((l) => {
    onChange(l);
    write(l);
  });
}

// src/client/api.mjs
var json = async (res) => {
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(body.error ?? "http " + res.status), { status: res.status });
  return body;
};
var get = (path) => fetch(path, { credentials: "same-origin" }).then(json);
var send = (path, body, method = "POST") => fetch(path, {
  method,
  credentials: "same-origin",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body ?? {})
}).then(json);
var api = {
  state: () => get("dsh-l/state"),
  auth: () => get("dsh-l/auth"),
  bind: (account) => send("dsh-l/auth/bind", account ? { account } : {}),
  logout: () => send("dsh-l/auth/logout", {}),
  installGh: () => send("dsh-l/auth/install-gh", {}),
  deviceStart: () => send("dsh-l/auth/device", {}),
  deviceStatus: () => get("dsh-l/auth/device"),
  verifyCredential: (silent = false) => send("dsh-l/credential/verify", silent ? { silent: true } : {}),
  putCredential: (token) => send("dsh-l/credential", { token }, "PUT"),
  deleteCredential: (ghLogout) => send("dsh-l/credential", { ghLogout }, "DELETE"),
  refresh: () => send("dsh-l/refresh", {}),
  putWatch: (repos) => send("dsh-l/watch", { repos }, "PUT"),
  discover: () => get("dsh-l/discover"),
  models: () => get("dsh-l/models"),
  triage: (keys, lang) => send("dsh-l/triage", { keys, lang }),
  override: (payload) => send("dsh-l/candidate/override", payload),
  stage: (key, stage, note) => send("dsh-l/candidate/stage", { key, stage, note }),
  runStart: (key, note = "") => send("dsh-l/run/start", { key, note }),
  runCancel: (runId, reason = "user", final = "held") => send("dsh-l/run/cancel", { runId, reason, final }),
  runRetry: (runId) => send("dsh-l/run/retry", { runId }),
  workStart: (key, cwd = null, another = false, lang = "zh-CN", workspace = null) => send("dsh-l/work/start", { key, cwd, another, lang, workspace: workspace ?? void 0 }),
  workspaceStatus: (cwd) => get("dsh-l/work/workspace-status?cwd=" + encodeURIComponent(cwd)),
  workDefaultDir: (repo) => get("dsh-l/work/default-dir?repo=" + encodeURIComponent(repo)),
  workSessions: () => get("dsh-l/work/sessions"),
  workEnd: (key) => send("dsh-l/work/end", { key }),
  feishuTest: () => send("dsh-l/feishu/test", {}),
  putFeishuWebhook: (url) => send("dsh-l/feishu/webhook", { url }, "PUT"),
  settings: () => get("dsh-l/settings"),
  putSettings: (patch) => send("dsh-l/settings", patch, "PUT"),
  postSettingsWorkdir: (patch) => send("dsh-l/settings/workdir", patch)
};

// src/client/badge.mjs
var badge = { count: 0 };

// src/client/keyboard-shim.mjs
function installKeyboardPrototypeShim() {
  if (typeof Event === "undefined") return false;
  const proto = Event.prototype;
  if (Object.getOwnPropertyDescriptor(proto, "key")) return false;
  Object.defineProperty(proto, "key", {
    get() {
      return "Unidentified";
    },
    // W3C UI Events：无法识别的按键标准值 → 宿主处理器安全早退
    set(v) {
      Object.defineProperty(this, "key", { value: v, writable: true, configurable: true });
    },
    configurable: true
  });
  Object.defineProperty(proto, "isComposing", { get() {
    return false;
  }, configurable: true });
  Object.defineProperty(proto, "repeat", { get() {
    return false;
  }, configurable: true });
  Object.defineProperty(proto, "getModifierState", { value: () => false, configurable: true, writable: true });
  return true;
}

// src/client/logic.mjs
var bucketOf = (stage) => {
  if (stage === "inbox" || stage === "triaged" || stage === "gating" || stage === "shipped") return stage;
  if (stage === "building" || stage === "verifying") return "building";
  return "closed";
};
function filterCandidates(list, { type = "all", repo = "all", urgency = "all", stage = "all" } = {}) {
  return (list ?? []).filter((c) => (type === "all" || c.type === type) && (repo === "all" || c.repo === repo) && (urgency === "all" || (c.triage?.urgency ?? "") === urgency) && (stage === "all" || bucketOf(c.stage) === stage));
}
function facetCounts(list) {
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
function pickTriageBatch(list, filters = {}) {
  return filterCandidates(list, { type: filters.type ?? "all", repo: filters.repo ?? "all", urgency: "all" }).filter((c) => c.stage === "inbox").slice(0, 10).map((c) => c.key);
}
var startable = (c) => c?.stage === "gating" || c?.stage === "triaged";
var modelValueOf = (sel3) => sel3 ? sel3.provider + "\n" + sel3.model : "";
function workSessionSettingsPatch(initial, form, base = {}) {
  const patch = { ...base };
  if (form.workModelValue !== void 0 && form.workModelValue !== modelValueOf(initial.workSessionModel)) {
    if (form.workModelValue === "") patch.workSessionModel = null;
    else {
      const cut = form.workModelValue.indexOf("\n");
      patch.workSessionModel = { provider: form.workModelValue.slice(0, cut), model: form.workModelValue.slice(cut + 1) };
    }
  }
  if (form.workPreset !== void 0 && form.workPreset !== (initial.workSessionPreset ?? "")) {
    patch.workSessionPreset = form.workPreset === "" ? null : form.workPreset;
  }
  if (form.workPolicy !== void 0 && form.workPolicy !== (initial.workSessionApprovalPolicy ?? "")) {
    patch.workSessionApprovalPolicy = form.workPolicy === "" ? null : form.workPolicy;
  }
  if (form.engineConcurrency !== void 0 && form.engineConcurrency !== initial.engineConcurrency) {
    patch.engineConcurrency = form.engineConcurrency;
  }
  return patch;
}
function runBlock(candidate, runs = []) {
  if (!candidate?.currentRunId) return null;
  return (runs ?? []).find((r) => r.id === candidate.currentRunId) ?? null;
}
function candidateState({ candidate, run = null, seen = false } = {}) {
  if (candidate?.stage === "shipped" || candidate?.delivery?.merged) return "done";
  if (run?.status === "failed") return "failed";
  if (run?.status === "building" || run?.status === "ci-wait") return seen ? "running" : "unread";
  if (candidate?.stage === "review" || run?.status === "review") return "gating";
  if (candidate?.stage === "building") return seen ? "running" : "unread";
  return "idle";
}
function formatAge(ageDays) {
  if (ageDays === null || ageDays === void 0 || ageDays === "") return "";
  const n = Number(ageDays);
  if (!Number.isFinite(n)) return "";
  return n < 1 ? "<1d" : Math.round(n) + "d";
}
function prettyKey(key) {
  const m = typeof key === "string" ? key.match(/^(.+)#(?:issue|pull)#(\d+)$/) : null;
  return m ? m[1] + "#" + m[2] : key;
}
function formatDuration(ms) {
  const n = Number(ms);
  if (!Number.isFinite(n)) return "";
  if (n < 9e4) return "1m";
  const m = n / 6e4;
  if (m < 60) return Math.round(m) + "m";
  const h2 = n / 36e5;
  if (h2 < 24) return Math.round(h2) + "h";
  return Math.round(n / 864e5) + "d";
}
function formatRelative(updatedAtMs, nowMs) {
  const a = Number(updatedAtMs);
  const b = Number(nowMs);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return "";
  return formatDuration(Math.max(0, b - a));
}
var STALL_MS = 15 * 6e4;
var PIN_KEY = "dsh-l.pinnedFilters.v1";
var memoryStore = null;
var memoryStorage = () => memoryStore ??= /* @__PURE__ */ (() => {
  const m = /* @__PURE__ */ new Map();
  return { getItem: (k) => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
})();
function loadPins(storage) {
  const st = storage ?? memoryStorage();
  let raw = null;
  try {
    raw = st.getItem(PIN_KEY);
  } catch {
    return [];
  }
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
function savePins(storage, pins) {
  const st = storage ?? memoryStorage();
  try {
    st.setItem(PIN_KEY, JSON.stringify(pins ?? []));
  } catch {
  }
  return pins ?? [];
}
function makePinId() {
  return "pin-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6);
}
function errorText(error, t) {
  const code = String(error?.message ?? error ?? "").trim();
  if (!code) return null;
  const text = t("errors.codes." + code);
  return text === "errors.codes." + code ? null : text;
}
var NEXT_GROUP_ORDER = ["check", "decide", "working", "done", "shelved"];
function nextGroups({ candidates, runs = [] } = {}) {
  const out = Object.fromEntries(NEXT_GROUP_ORDER.map((id) => [id, []]));
  for (const cand of candidates ?? []) {
    const run = runBlock(cand, runs);
    const stage = cand?.stage;
    const put = (group, kind) => out[group].push({ kind, candidate: cand, run });
    if (stage === "shipped" || cand?.delivery?.merged) {
      put("done", "done");
      continue;
    }
    if (stage === "review" || run?.status === "review") {
      put("check", "review");
      continue;
    }
    if (run?.status === "queued") {
      put("working", "run");
      continue;
    }
    if (run?.status === "building" || run?.status === "ci-wait") {
      put("working", "run");
      continue;
    }
    if (stage === "closed") {
      put("shelved", "shelved");
      continue;
    }
    if (run?.status === "failed") {
      put("check", "failed");
      continue;
    }
    if ((stage === "building" || stage === "verifying") && cand?.work) {
      put("working", "session");
      continue;
    }
    if (stage === "held") {
      put("shelved", "shelved");
      continue;
    }
    put("decide", "decide");
  }
  out.check = [...out.check.filter((it) => it.kind === "failed"), ...out.check.filter((it) => it.kind === "review")];
  out.working = [...out.working.filter((it) => it.kind === "run"), ...out.working.filter((it) => it.kind === "session")];
  return NEXT_GROUP_ORDER.map((id) => ({ id, items: out[id] }));
}
function nextCount({ candidates, runs = [] } = {}) {
  const groups = nextGroups({ candidates, runs });
  const n = (id) => groups.find((g) => g.id === id).items.length;
  const check = n("check");
  const decide = n("decide");
  return { check, decide, count: check + decide };
}
function triageRemaining(list) {
  return (list ?? []).filter((c) => c?.stage === "inbox").length;
}

// src/client/components/stateDot.mjs
function stateDotEl(state, t) {
  const el9 = document.createElement("span");
  const s = ["running", "gating", "unread", "done", "failed", "idle"].includes(state) ? state : "idle";
  el9.className = "stdot st-" + s;
  switch (s) {
    case "running":
      el9.title = t("stateDot.running");
      break;
    case "gating":
      el9.title = t("stateDot.gating");
      break;
    case "unread":
      el9.title = t("stateDot.unread");
      break;
    case "done":
      el9.title = t("stateDot.done");
      break;
    case "failed":
      el9.title = t("stateDot.failed");
      break;
    default:
      el9.title = t("stateDot.idle");
  }
  return el9;
}

// src/client/components/candidateRow.mjs
var el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== void 0) n.textContent = text;
  return n;
};
function metaFootnote(candidate, t) {
  const segs = [];
  const age = formatAge(candidate?.meta?.ageDays);
  if (age) segs.push(age);
  const comments = candidate?.meta?.comments;
  if (comments !== null && comments !== void 0) segs.push("\u{1F4AC}" + comments);
  const reactions = candidate?.meta?.reactionsTotal;
  if (reactions !== null && reactions !== void 0) segs.push("\u25B2" + reactions);
  if (candidate?.type === "pull" && candidate?.pull?.draft) segs.push(t("candidate.draft"));
  const d = candidate?.delivery;
  const hasPr = Boolean(d?.prNumber);
  if (segs.length === 0 && !hasPr) return null;
  const foot = el("span", "rowmeta");
  if (segs.length > 0) foot.append(el("span", null, segs.join(" \xB7 ")));
  if (hasPr) {
    const link = document.createElement("a");
    link.href = String(d.prUrl ?? "#");
    link.target = "_blank";
    link.rel = "noopener";
    link.textContent = (segs.length ? " \xB7 " : "") + "PR #" + d.prNumber + " \xB7 " + (d.merged ? t("delivery.merged") : d.closed ? t("delivery.closed") : t("delivery.pending"));
    foot.append(link);
  }
  return foot;
}
function renderRow(container, candidate, t, { expanded = false, onToggle, actions, run = null, seen = false, selectable = false, selected = false, onToggleSelect = null, onCheckboxEl = null } = {}) {
  const row2 = el("div", "row" + (expanded ? " rowActive" : ""));
  row2.dataset.key = candidate.key;
  row2.append(stateDotEl(candidateState({ candidate, run, seen }), t));
  if (selectable) {
    const chk = el("button", "rowcheck");
    chk.type = "button";
    chk.setAttribute("role", "checkbox");
    chk.setAttribute("aria-checked", String(!!selected));
    chk.setAttribute("aria-label", candidate.key);
    chk.dataset.key = candidate.key;
    chk.dataset.navKey = "row-check:" + candidate.key;
    chk.onclick = () => onToggleSelect?.(candidate.key);
    onCheckboxEl?.(chk);
    row2.append(chk);
  }
  row2.append(el("span", "badge " + candidate.type, candidate.type === "pull" ? "PR" : "Issue"));
  const title = el("button", "title", candidate.repo + "#" + candidate.number + "  " + candidate.title);
  title.type = "button";
  title.setAttribute("aria-expanded", String(expanded));
  title.dataset.navKey = "row-title:" + candidate.key;
  const foot = metaFootnote(candidate, t) ?? el("span", "rowmeta");
  if (foot.children.length > 0) foot.append(el("span", null, " \xB7 "));
  foot.append(el("span", "says", sayLine(candidate, t)));
  title.append(foot);
  title.onclick = () => onToggle?.(candidate.key);
  row2.append(title);
  row2.append(el("span", "ux-chev", expanded ? "\u25BE" : "\u25B8"));
  container.append(row2);
  if (expanded) {
    const detail = el("div", "detail");
    detail.setAttribute("role", "region");
    const titleId = "dsh-l-rowtitle-" + String(candidate.key).replace(/[^A-Za-z0-9_-]/g, "_");
    title.id = titleId;
    detail.setAttribute("aria-labelledby", titleId);
    actions?.(detail, candidate);
    container.append(detail);
  }
  return row2;
}
var WAITING_WORDS = ["\u7B49", "\u56DE\u590D", "\u53CD\u9988", "\u56DE\u5E94", "wait", "await", "reply", "respons", "feedback", "maintainer"];
var validityWord = (validity, type, t) => {
  switch (validity) {
    case "high":
      return t("next.say.high");
    case "medium":
      return t("next.say.medium");
    case "low":
      return type === "pull" ? t("next.say.lowPr") : t("next.say.lowIssue");
    default:
      return "";
  }
};
var urgencyWord = (urgency, t) => {
  switch (urgency) {
    case "P0":
    case "P1":
      return t("next.say.urgent");
    case "P2":
      return t("next.say.normal");
    case "P3":
      return t("next.say.canWait");
    default:
      return "";
  }
};
function sayLine(candidate, t) {
  const last = [...candidate?.history ?? []].reverse().find((h2) => h2.event === "stage");
  const replied = /^triaged \| replied:/.test(last?.detail ?? "") ? t("next.say.replied") : "";
  const tri = candidate?.triage;
  if (!tri) return replied ? replied + " \xB7 " + t("next.say.unread") : t("next.say.unread");
  let line2 = t("next.say.prefix") + (tri.action === "start" ? t("next.say.start") : tri.action === "close" ? t("next.say.close") : t("next.say.hold"));
  if (tri.action === "feedback" || tri.action === "hold" && !WAITING_WORDS.some((w) => String(tri.reason ?? "").toLowerCase().includes(w))) {
    line2 += " \xB7 " + t("next.say.waiting");
  }
  return (replied ? replied + " \xB7 " : "") + line2 + " \xB7 " + validityWord(tri.validity, candidate?.type, t) + " \xB7 " + urgencyWord(tri.urgency, t);
}

// src/client/components/uiFeedback.mjs
function withPending(btn3, fn) {
  return async (...args) => {
    if (btn3.disabled) return;
    btn3.disabled = true;
    btn3.dataset.pending = "1";
    btn3.style.opacity = ".55";
    try {
      return await fn(...args);
    } finally {
      btn3.dataset.pending = "";
      btn3.style.opacity = "";
      if (btn3.isConnected !== false) btn3.disabled = false;
    }
  };
}

// src/client/components/nextRows.mjs
var el2 = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== void 0) n.textContent = text;
  return n;
};
function nextGroupLabel(id, t) {
  switch (id) {
    case "check":
      return t("next.check");
    case "decide":
      return t("next.decide");
    case "working":
      return t("next.working");
    case "done":
      return t("next.done");
    case "shelved":
      return t("next.shelved");
    default:
      return id;
  }
}
var GROUP_STATE = { check: "gating", decide: "idle", working: "running", done: "done", shelved: "idle" };
var FOLDED = /* @__PURE__ */ new Set(["done", "shelved"]);
function renderNextList(container, groups, { t, foldOpen = {}, row: row2, detail, decorate = null } = {}) {
  const groupHead = (g) => {
    const head = el2("span", "nxghead");
    head.append(
      stateDotEl(GROUP_STATE[g.id], t),
      el2("span", "nxglabel", nextGroupLabel(g.id, t)),
      el2("span", "nxgcount", String(g.items.length))
    );
    return head;
  };
  const renderItems = (host, items) => {
    for (const item of items) {
      const rowEl = renderRow(host, item.candidate, t, { ...row2(item), actions: detail(item) });
      decorate?.(rowEl, item);
    }
  };
  for (const g of groups) {
    if (g.items.length === 0) continue;
    if (FOLDED.has(g.id)) {
      const fold = el2("details", "nxfold");
      fold.dataset.group = g.id;
      const sum = el2("summary");
      sum.append(groupHead(g));
      fold.append(sum);
      fold.open = Boolean(foldOpen[g.id]);
      fold.ontoggle = () => {
        foldOpen[g.id] = fold.open;
      };
      renderItems(fold, g.items);
      container.append(fold);
      continue;
    }
    const sec = el2("section", "group nxgroup");
    sec.dataset.group = g.id;
    const h3 = el2("h3");
    h3.append(groupHead(g));
    sec.append(h3);
    renderItems(sec, g.items);
    container.append(sec);
  }
}
var DETAIL_RENDERERS = {};
function nextDetail(detail, item, ctx) {
  const render = DETAIL_RENDERERS[item.kind];
  if (render) render(detail, item, ctx);
  else if (ctx.rowActions) ctx.rowActions(detail, item.candidate);
  stampActionKeys(detail, item.candidate.key);
  return void 0;
}
function stampActionKeys(rootEl, key) {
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
var ROW_DECORATORS = {};
function decorateNextRow(rowEl, item, ctx) {
  ROW_DECORATORS[item.kind]?.(rowEl, item, ctx);
  stampActionKeys(rowEl, item.candidate.key);
}
function renderSessionDetail(detail, item, ctx) {
  const { t, api: api2, openWorkSession } = ctx;
  const c = item.candidate;
  const go = rowAct(detail, ctx);
  const acts = el2("div", "nxacts");
  acts.append(btn(t("next.openTalk"), () => {
    if (!openWorkSession?.(c.work?.sessionId)) chip(acts, t("sessions.badgeMissing"));
  }));
  const more = el2("details", "override-box nxmore");
  more.append(el2("summary", null, t("actions.more")));
  const moreActs = el2("div", "nxacts");
  moreActs.append(
    btn(t("next.wontDo"), () => go(async () => {
      await api2.workEnd(c.key);
      await api2.stage(c.key, "held", "");
    }, { announce: t("announce.drop") }))
  );
  more.append(moreActs);
  detail.append(acts, more);
}
DETAIL_RENDERERS.session = renderSessionDetail;
var sel = (pairs, value) => {
  const s = el2("select");
  for (const [v, text] of pairs) {
    const o = el2("option", null, text);
    o.value = v;
    s.append(o);
  }
  s.value = value;
  return s;
};
var copy = (obj) => navigator.clipboard?.writeText(JSON.stringify(obj, null, 2)).catch(() => {
});
var decisionWords = (verb, t) => verb === "hold" ? { label: t("next.card.held"), word: t("next.say.hold") } : { label: t("next.card.dropped"), word: t("next.say.close") };
var adviceWord = (triage, t) => triage?.action === "start" ? t("next.say.start") : triage?.action === "close" ? t("next.say.close") : t("next.say.hold");
function renderDecideDetail(detail, item, ctx) {
  const { t, api: api2, lang } = ctx;
  const c = item.candidate;
  const go = rowAct(detail, ctx);
  const reason = el2("div", "nxreason");
  reason.append(el2("p", "reason", c.triage?.reason ?? t("next.say.unread")));
  if (c.url) {
    const origin = el2("a", "nxorigin", t("next.card.viewOrigin"));
    origin.href = c.url;
    origin.target = "_blank";
    origin.rel = "noopener";
    reason.append(origin);
  }
  detail.append(reason);
  const decideHere = (verb) => go(async () => {
    const stage = verb === "hold" ? "held" : "closed";
    const note = verb === "hold" ? "watch:" + (c.meta?.comments ?? 0) : "";
    await api2.stage(c.key, stage, note);
    const outcome = el2("div", "nxoutcome");
    const words = decisionWords(verb, t);
    outcome.append(el2("b", null, words.label));
    outcome.append(btn(t("next.card.undo"), () => go(async () => {
      await api2.stage(c.key, c.stage, "");
    }, { announce: t("announce.undo") })));
    if (adviceWord(c.triage, t) !== words.word) {
      const why = el2("div", "nxwhy nxacts");
      const input = el2("input");
      input.type = "text";
      input.placeholder = t("next.card.whyPlaceholder");
      why.append(el2("span", null, t("next.card.why")), input, btn(t("next.card.noteWhy"), () => go(async () => {
        await api2.stage(c.key, stage, [note, "why:" + input.value].filter(Boolean).join(" | "));
        outcome.insertBefore(el2("span", null, t("next.card.noted")), why);
        why.remove();
      }, { reload: false, announce: t("announce.noted") })));
      outcome.append(why);
    }
    detail.insertBefore(outcome, decide);
    decide.remove();
    [...outcome.children].filter((n) => String(n.tagName).toUpperCase() === "BUTTON").at(-1).focus();
  }, { reload: false, announce: verb === "hold" ? t("announce.hold") : t("announce.drop") });
  const decide = el2("div", "nxdecide nxacts");
  const holdBtn = btn(t("next.card.holdBtn"), () => decideHere("hold"));
  const dropBtn = btn(t("next.card.dropBtn"), () => decideHere("drop"));
  const startCtl = renderStartControl(decide, { c, ctx, onStarted: (node) => {
    detail.insertBefore(node, decide);
    decide.remove();
  }, holdBtn, dropBtn });
  decide.append(startCtl.split);
  detail.append(decide, startCtl.dir);
  const more = el2("details", "override-box nxmore");
  more.append(el2("summary", null, t("actions.more")));
  const tr = c.triage ?? { validity: "medium", urgency: "P2", action: "hold", reason: "" };
  const v = sel(["high", "medium", "low"].map((x) => [x, t("validity." + x)]), tr.validity);
  const u = sel(["P0", "P1", "P2", "P3"].map((x) => [x, t("urgency." + x)]), tr.urgency);
  const actSel = sel(["start", "feedback", "close", "hold"].map((x) => [x, t("recommendedActions." + x)]), tr.action);
  const reasonInput = el2("input");
  reasonInput.value = tr.reason ?? "";
  reasonInput.placeholder = t("actions.reason");
  const override = el2("div", "nxacts nxoverride");
  override.append(v, u, actSel, reasonInput, btn(t("actions.override"), () => go(() => api2.override({ key: c.key, validity: v.value, urgency: u.value, action: actSel.value, reason: reasonInput.value, lang }), { announce: t("announce.override") })));
  more.append(override);
  if (c.taskPackage) {
    const pack = el2("div", "nxacts");
    pack.append(btn(t("actions.copyPackage"), () => copy(c.taskPackage)));
    more.append(pack);
  }
  const hist = el2("details", "nxhist");
  hist.append(el2("summary", null, t("next.card.history")));
  const events = [...c.history ?? []].slice(-8).reverse();
  if (events.length === 0) hist.append(el2("div", "nxline", "\u2014"));
  for (const h2 of events) {
    const one = el2("div", "nxhistrow");
    one.append(el2("span", "nxhistat", h2.at ?? ""), el2("span", "chip", h2.event ?? ""));
    if (h2.detail) one.append(el2("span", "nxhistdetail", h2.detail));
    hist.append(one);
  }
  more.append(hist);
  detail.append(more);
}
function renderStartControl(host, { c, ctx, onStarted, holdBtn, dropBtn }) {
  const { t, api: api2, lang } = ctx;
  let outcome = null;
  let pick;
  const isItDoable = c.type === "issue" && c.stage === "triaged";
  let dirOpen = false;
  let dirToken = 0;
  const dir = el2("div", "nxdirline");
  const probeCache = /* @__PURE__ */ new Map();
  const split = el2("span", "split nxsplit");
  let picked = null;
  const drawButtons = () => {
    split.innerHTML = "";
    if (!picked) {
      split.append(btn(t("next.start.go"), () => {
        picked = "menu";
        draw();
      }));
      if (holdBtn) split.append(holdBtn);
      if (dropBtn) split.append(dropBtn);
    } else if (picked === "menu") {
      const menu = el2("div", "nxstartmenu");
      const col = el2("div", "nxstartcol");
      const mkOpt = (titleKey, subKey, fn) => {
        const b = el2("button");
        b.type = "button";
        b.append(el2("b", "nxoptt", t(titleKey)), el2("span", "nxdot", "\xB7"), el2("span", null, t(subKey)));
        b.onclick = withPending(b, fn);
        return b;
      };
      col.append(mkOpt("next.start.humanT", "next.start.humanS", async () => {
        picked = "human";
        draw();
        const chosen = await ctx.pickDir?.(c, { t, view: ctx.view });
        if (chosen === void 0) {
          picked = null;
          drawButtons();
          return;
        }
        pick = chosen;
        draw();
        begin();
      }));
      if (isItDoable) col.append(mkOpt("next.start.autoT", "next.start.autoS", () => {
        picked = "auto";
        draw();
        doIt();
      }));
      const cancel = btn(t("next.start.cancel"), () => {
        picked = null;
        drawButtons();
      });
      menu.append(col, cancel);
      split.append(menu);
    }
  };
  const begin = async () => {
    const r = await ctx.startWork(c, { t, view: ctx.view, lang, pick });
    if (r === void 0) return;
    if (r?.ok && r.sessionId) {
      if (!r.reused && !ctx.openWorkSession?.(r.sessionId)) chip(host, t("work.openPending"));
      finish();
    } else if (r?.error) {
      const human = errorText(r.error, t);
      chip(host, t("work.startFailed") + (human ? "\uFF1A" + human : " (" + r.error + ")"), true);
    }
  };
  const doIt = async () => {
    if (!ctx.settings?.agentTruthAcked) {
      const ok = await ctx.showTruthScreen?.(ctx.view);
      if (!ok) return;
    }
    const r = await api2.runStart(c.key);
    if (r?.ok) {
      const done = el2("div", "nxoutcome nxacts");
      done.append(el2("b", null, r.queued ? t("it.queuedStart") : t("it.started")));
      if (r.noCi) done.append(el2("span", "chip muted", t("it.noci")));
      outcome = done;
      onStarted(done);
      ctx.announce?.(r.queued ? t("it.queuedStart") : t("it.started"));
      draw();
    } else {
      chip(host, t("work.startFailed") + " (" + (r?.error ?? "?") + ")", true);
    }
  };
  const finish = () => {
    const done = el2("div", "nxoutcome nxacts");
    done.append(el2("b", null, t("next.start.started")));
    outcome = done;
    onStarted(done);
    ctx.announce?.(t("announce.done"));
    draw();
  };
  const drawDir = () => {
    dir.innerHTML = "";
    if (outcome) return;
    const where = pick !== void 0 ? pick : ctx.settings?.workDirs?.[c.repo];
    if (where === void 0) {
      dir.append(warnBox(t("next.dir.unset"), t("next.dir.unsetNote")));
      return;
    }
    if (where === "managed") {
      dir.append(dirLine([el2("span", null, t("next.dir.managed"))], () => {
      }));
      return;
    }
    if (where === null) {
      dir.append(dirLine([el2("span", null, t("next.dir.local"))], () => {
      }));
      return;
    }
    if (probeCache.has(where)) {
      drawPlace(probeCache.get(where));
      return;
    }
    const token = ++dirToken;
    api2.workspaceStatus(where).then((st) => {
      if (token !== dirToken) return;
      probeCache.set(where, st?.exists === true);
      dir.innerHTML = "";
      drawPlace(probeCache.get(where));
    }).catch(() => {
      if (token !== dirToken) return;
      probeCache.set(where, false);
      dir.innerHTML = "";
      drawPlace(false);
    });
  };
  const drawPlace = (exists) => {
    if (outcome) return;
    const where = pick !== void 0 ? pick : ctx.settings?.workDirs?.[c.repo];
    const sameName = (ctx.repos ?? []).filter((r) => r.split("/").pop() === c.repo.split("/").pop()).length > 1;
    if (typeof where !== "string" || !exists) {
      dir.append(warnBox(t("next.dir.gone"), t("next.dir.goneNote")));
      return;
    }
    const full = where.replace(/\/+$/, "");
    const name2 = sameName ? full : full.split("/").pop();
    const [pre, post] = t("next.dir.in").split("{name}");
    dir.append(dirLine([el2("span", null, pre), el2("b", null, name2), el2("span", null, post)], () => {
      dirOpen = !dirOpen;
      drawDir();
    }));
    if (dirOpen) {
      const opened = el2("div", "nxdiropen");
      opened.append(el2("code", "nxdirfull", full), btn(t("next.dir.change"), choose));
      dir.append(opened);
    }
  };
  const dirLine = (parts, onClick) => {
    const b = el2("button", "nxdir");
    b.type = "button";
    b.append(...parts);
    b.onclick = onClick;
    return b;
  };
  const warnBox = (title, note) => {
    const b = el2("button", "nxdirbox is-warn");
    b.type = "button";
    b.append(el2("b", null, title), el2("span", null, note));
    b.onclick = choose;
    return b;
  };
  const choose = async () => {
    const chosen = await ctx.pickDir(c, { t, view: ctx.view });
    if (chosen === void 0) return;
    pick = chosen;
    dirOpen = false;
    drawDir();
  };
  const draw = () => {
    drawButtons();
    if (picked === "human") drawDir();
    else dir.innerHTML = "";
  };
  draw();
  return { split, dir };
}
var btn = (label, fn, disabled = false) => {
  const b = el2("button", null, label);
  b.type = "button";
  b.disabled = disabled;
  b.onclick = withPending(b, fn);
  return b;
};
var line = (parent, cls, text) => {
  const d = el2("div", cls, text);
  parent.append(d);
  return d;
};
var rowAct = (detail, ctx) => {
  const errLine = el2("small", "rowerr");
  errLine.style.cssText = "color:color-mix(in srgb,#d1242f 85%,currentColor);font-size:12px;display:none";
  detail.prepend(errLine);
  return async (fn, { reload = true, announce = null } = {}) => {
    try {
      await fn();
      if (reload) await ctx.view.reload();
      if (announce) ctx.announce?.(announce);
    } catch (e) {
      errLine.textContent = errorText(e, ctx.t) ?? ctx.t("errors.actionFailed") + " (" + (e?.message ?? e) + ")";
      errLine.style.display = "block";
    }
  };
};
function renderFailedDetail(detail, item, ctx) {
  const { t, api: api2 } = ctx;
  const r = item.run;
  const c = item.candidate;
  const go = rowAct(detail, ctx);
  const raw = r.ci?.log ?? r.error ?? null;
  let human = r.error ? errorText(r.error, t) ?? t("errors.generic") : t("errors.generic");
  line(detail, "nxline nxerrtext", human).style.color = "color-mix(in srgb,#d1242f 85%,currentColor)";
  const rawText = raw !== r.error ? raw : null;
  let more = null;
  if (rawText) {
    more = el2("details", "nxmore");
    more.append(el2("summary", null, t("actions.more")));
    more.append(el2("code", "nxerrdetail", String(rawText).slice(0, 800)));
    detail.append(more);
  }
  const tryAgain = async () => {
    await api2.runRetry(r.id);
  };
  const quota = r.error === "model-quota" || r.error === "model-rate-limited";
  const mine = async () => {
    await api2.runCancel(r.id, "handover", "held");
    await ctx.startWork?.(c, { t, view: ctx.view, lang: ctx.lang ?? "zh-CN" });
  };
  const acts = el2("div", "nxacts");
  if (r.error !== "model-context-overflow") acts.append(btn(quota ? t("next.fail.retryLater") : t("next.fail.retry"), () => go(tryAgain, { announce: t("announce.retry") })));
  acts.append(btn(t("next.fail.mine"), () => go(mine, { announce: t("announce.done") })));
  acts.append(btn(t("next.fail.drop"), () => go(async () => {
    await api2.runCancel(r.id, "drop", "closed");
    const outcome = el2("div", "nxoutcome");
    outcome.append(el2("span", null, t("next.fail.dropped")));
    outcome.append(btn(t("next.card.undo"), () => go(async () => {
      await api2.stage(c.key, "triaged", "");
    }, { announce: t("announce.undo") })));
    detail.insertBefore(outcome, acts);
    acts.remove();
    more?.remove();
  }, { reload: false, announce: t("announce.drop") })));
  detail.append(acts);
}
var appendStatus = (rowEl, text) => {
  if (text) rowEl.append(el2("span", "chip nxstatus", text));
};
ROW_DECORATORS.decide = (rowEl, item, ctx) => {
};
ROW_DECORATORS.failed = (rowEl, item, ctx) => {
  appendStatus(rowEl, ctx.t("run.status.failed") + (item.run.error ? " \xB7 " + String(item.run.error).slice(0, 80) : ""));
};
DETAIL_RENDERERS.failed = renderFailedDetail;
function progressText(run, t) {
  if (run?.status === "queued") return t("it.queuedLine");
  if (run?.rounds !== void 0) return run.rounds > 1 ? t("next.progressRounds").replace("{n}", String(run.rounds)) : t("next.progressWorking");
  const names = (run?.currentNodeIds ?? []).map((id) => run.nodeStatuses?.find((n) => n.id === id)?.name ?? id);
  if (names.length === 0) return run?.status === "running" ? t("run.workspaceCloning") : "";
  return t("next.progress").replace("{nodes}", names.join(" / "));
}
var chip = (host, text) => {
  host.append(el2("span", "chip", text));
};
function renderRunDetail(detail, item, ctx) {
  const { t, api: api2 } = ctx;
  const r = item.run ?? {};
  line(detail, "nxline", progressText(r, t));
  const acts = el2("div", "nxacts");
  acts.append(btn(t("next.stop"), () => go2(detail, ctx, () => api2.runCancel(r.id, "user"), t("announce.cancel"))));
  detail.append(acts);
}
function go2(detail, ctx, fn, announce) {
  const errLine = el2("small", "rowerr");
  errLine.style.cssText = "color:color-mix(in srgb,#d1242f 85%,currentColor);font-size:12px;display:none";
  detail.prepend(errLine);
  return (async () => {
    try {
      await fn();
      ctx.view.reload();
      ctx.announce?.(announce);
    } catch (e) {
      errLine.style.display = "block";
      errLine.textContent = errorText(e?.message, ctx.t) ?? ctx.t("errors.actionFailed") + " (" + (e?.message ?? e) + ")";
    }
  })();
}
function renderReviewDetail(detail, item, ctx) {
  const { t } = ctx;
  const run = item.run ?? {};
  const line2 = el2("div", "nxline");
  const prLink = el2("a", "nxorigin", "PR #" + (run.pr?.number ?? "?") + " \xB7 " + t("review.openPr"));
  prLink.href = run.pr?.url ?? "#";
  prLink.target = "_blank";
  prLink.rel = "noopener";
  line2.append(prLink);
  const ciText = { success: t("ci.ok"), failure: t("ci.bad"), pending: t("ci.wait"), none: t("ci.none"), error: t("ci.bad"), stopped: t("ci.wait"), timeout: t("ci.wait") }[run.ci?.state] ?? t("ci.wait");
  line2.append(el2("span", "chip", "CI " + ciText));
  detail.append(line2);
  if (run.ci?.log) {
    const details = el2("details", "nxmore");
    details.append(el2("summary", null, t("ci.logMore")));
    details.append(el2("code", "nxerrdetail", String(run.ci.log).slice(0, 4e3)));
    detail.append(details);
  }
  detail.append(el2("p", "nxline", t("review.hintGitHub")));
}
DETAIL_RENDERERS.run = renderRunDetail;
DETAIL_RENDERERS.review = renderReviewDetail;
ROW_DECORATORS.run = (rowEl, item, ctx) => {
  appendStatus(rowEl, progressText(item.run, ctx.t));
};
ROW_DECORATORS.session = (rowEl, item, ctx) => {
  const ago = item.candidate.work?.createdAt ? formatRelative(Date.parse(item.candidate.work.createdAt), ctx.nowMs) : "";
  appendStatus(rowEl, ago ? ctx.t("next.openedAgo").replace("{t}", ago) : "");
};
ROW_DECORATORS.review = (rowEl, item, ctx) => {
  const run = item.run ?? {};
  const ci = { success: "\u2713", failure: "\u2717", pending: "\u2026", none: "\u2014", error: "\u2717", stopped: "\u2026", timeout: "\u2026" }[run.ci?.state] ?? "\u2026";
  appendStatus(rowEl, ctx.t("next.review.row").replace("{n}", run.pr?.number ?? "?").replace("{ci}", ci));
};
DETAIL_RENDERERS.decide = renderDecideDetail;

// src/client/components/repoPicker.mjs
var REPO_RE = /^[\w.-]+\/[\w.-]+$/;
function openRepoPicker(shadow, { t, current, onSaved }) {
  const selected = new Set(current);
  const overlay = document.createElement("div");
  overlay.style.cssText = "position:absolute;inset:0;display:flex;align-items:flex-start;justify-content:center;padding-top:10vh;background:color-mix(in srgb,canvas 55%,transparent)";
  const dialog = document.createElement("div");
  dialog.setAttribute("role", "dialog");
  dialog.setAttribute("aria-label", t("repoPicker.title"));
  dialog.style.cssText = "width:min(440px,92%);max-height:70vh;display:flex;flex-direction:column;gap:8px;padding:16px;border-radius:10px;background:canvas;color:canvastext;border:1px solid color-mix(in srgb,currentColor 18%,transparent)";
  const title = document.createElement("h3");
  title.textContent = t("repoPicker.title");
  title.style.margin = "0";
  const list = document.createElement("div");
  list.style.cssText = "overflow:auto;flex:1";
  const renderList = (names) => {
    list.innerHTML = "";
    for (const name2 of [.../* @__PURE__ */ new Set([...selected, ...names])].sort()) {
      const label = document.createElement("label");
      label.style.cssText = "display:flex;gap:8px;padding:2px 0";
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = selected.has(name2);
      cb.onchange = () => {
        if (cb.checked) selected.add(name2);
        else selected.delete(name2);
      };
      label.append(cb, document.createTextNode(name2));
      list.append(label);
    }
  };
  renderList([]);
  const discover = document.createElement("button");
  discover.type = "button";
  discover.textContent = t("repoPicker.discover");
  discover.onclick = async () => {
    discover.disabled = true;
    try {
      renderList((await api.discover()).repos.map((r) => r.fullName));
    } catch {
    } finally {
      discover.disabled = false;
    }
  };
  const input = document.createElement("input");
  input.placeholder = t("repoPicker.addManually");
  const add = document.createElement("button");
  add.type = "button";
  add.textContent = "+";
  add.onclick = () => {
    const v = input.value.trim();
    if (REPO_RE.test(v)) {
      selected.add(v);
      input.value = "";
      renderList([]);
    }
  };
  const save = document.createElement("button");
  save.type = "button";
  save.textContent = t("repoPicker.save");
  const close = () => overlay.remove();
  save.onclick = async () => {
    await api.putWatch([...selected]);
    close();
    onSaved?.();
  };
  overlay.onclick = (e) => {
    if (e.target === overlay) close();
  };
  overlay.onkeydown = (e) => {
    if (e.key === "Escape") close();
  };
  const addRow = document.createElement("div");
  addRow.style.cssText = "display:flex;gap:6px";
  addRow.append(input, add);
  const footer = document.createElement("div");
  footer.style.cssText = "display:flex;gap:6px;justify-content:space-between";
  footer.append(discover, save);
  dialog.append(title, list, addRow, footer);
  overlay.append(dialog);
  shadow.append(overlay);
  input.focus();
}

// src/client/components/connectionCard.mjs
var el3 = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== void 0) n.textContent = text;
  return n;
};
var setText = (n, v) => {
  if (n && n.textContent !== v) n.textContent = v;
};
var svg = (markup) => {
  const s = el3("span");
  s.innerHTML = markup;
  return s.firstElementChild;
};
var GH_MARK = '<svg width="20" height="20" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z"/></svg>';
var REFRESH_MARK = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M13.6 8a5.6 5.6 0 1 1-1.64-3.96"/><path d="M13.7 1.6v2.9h-2.9" stroke-linejoin="round"/></svg>';
var EYE_MARK = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
var EYE_OFF_MARK = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><path d="m1 1 22 22"/></svg>';
function guardPatInput(patInput) {
  patInput.autocomplete = "new-password";
  patInput.readOnly = true;
  const unroof = () => {
    patInput.readOnly = false;
  };
  patInput.addEventListener("mousedown", unroof, { once: true });
  patInput.addEventListener("focus", unroof, { once: true });
  patInput.addEventListener("touchstart", unroof, { once: true, passive: true });
}
var dot = (kind) => el3("span", "dot " + kind);
var agoText = (iso, t) => {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "";
  const sec = Math.max(0, Math.floor((Date.now() - ms) / 1e3));
  if (sec < 60) return t("cred.checkedJustNow");
  return Math.floor(sec / 60) + " " + t("cred.checkedAgoSuffix");
};
var errKeyFor = (t, msg) => {
  const m = String(msg ?? "");
  if (m.startsWith("credential-format")) return t("cred.errFormat");
  if (m.startsWith("credential-invalid")) return t("cred.errInvalid");
  if (m.startsWith("credential-verify-failed")) return t("cred.errVerifyFailed");
  if (m.startsWith("token-invalid")) return t("cred.errTokenInvalid");
  if (m.startsWith("rate-limited:")) return t("cred.errRateLimited");
  if (m.startsWith("gh-not-installed")) return t("cred.errGhMissing");
  if (m.startsWith("gh-handoff-failed")) return t("cred.errHandoff");
  if (m.startsWith("device-start-failed")) return t("cred.errDeviceStart");
  if (m.startsWith("gh-not-ours")) return t("cred.errGhNotOurs");
  if (m.startsWith("credential-missing")) return t("cred.errMissing");
  if (m.startsWith("credential-unhealthy")) return t("cred.errUnhealthy");
  return m ? m : null;
};
var deriveView = (t, status, ui) => {
  const g = status?.gates ?? {};
  const c = status?.credential ?? {};
  const dv = status?.device ?? {};
  const inst = status?.install ?? {};
  const installing = inst.phase === "installing";
  const hasGh = g.ghInstalled === true;
  const hasToken = g.ghLogin === true;
  const pending = dv.phase === "pending" || dv.phase === "authorizing";
  const authorizing = dv.phase === "authorizing";
  const limited = Boolean(c.rateLimitedUntil) && new Date(c.rateLimitedUntil) > /* @__PURE__ */ new Date();
  const ok = g.credentialOk === true;
  const verified = Boolean(c.verifiedAt);
  const login = status?.viewerLogin ?? null;
  const scopes = Array.isArray(c.scopes) ? c.scopes : null;
  const ghVersion = typeof g.ghVersion === "string" && g.ghVersion ? g.ghVersion : null;
  const gates = [];
  if (installing) gates.push(["wait", t("cred.g1Wait")]);
  else if (!hasGh) gates.push(["bad", t("cred.g1Bad")]);
  else gates.push(["ok", t("cred.g1Ok") + (ghVersion ? " \xB7 v" + ghVersion : "")]);
  if (pending) gates.push(["wait", t("cred.g3WaitDevice")]);
  else if (!hasToken && !hasGh) gates.push(["wait", t("cred.g2Wait")]);
  else if (!hasToken) gates.push(["bad", t("cred.g2Bad")]);
  else gates.push(["ok", login ? t("cred.g2Ok") + "\uFF08" + login + "\uFF09" : t("cred.g2Ok")]);
  if (ok) gates.push(["ok", limited ? t("cred.g3OkLimited") : t("cred.g3Ok")]);
  else if (pending) gates.push(["wait", authorizing ? t("cred.g3WaitHanding") : t("cred.g3WaitAuto")]);
  else if (dv.phase === "failed") gates.push(["bad", t("auth.deviceFailed") + (dv.error ? "\uFF08" + String(dv.error).slice(0, 80) + "\uFF09" : "")]);
  else if (dv.phase === "expired") gates.push(["bad", t("auth.deviceExpired")]);
  else if (!hasToken) gates.push(["wait", t("cred.g3WaitVerify")]);
  else if (c.healthy === false) gates.push(["bad", t("cred.g3BadInvalid")]);
  else if (!verified) gates.push(["bad", t("cred.g3BadUnset")]);
  else gates.push(["bad", t("cred.g3BadScope")]);
  let badge2, sub;
  if (limited) {
    badge2 = [t("cred.badgeLimited"), "warn"];
    sub = t("cred.subLimited");
  } else if (pending) {
    badge2 = [t("cred.badgeBusy"), "wait"];
    sub = t("cred.subDevice");
  } else if (ok) {
    badge2 = [t("cred.badgeOk"), "ok"];
    sub = c.source === "manual-pat" ? t("cred.subOk") : t("cred.subFlowOk");
  } else if (c.healthy === false && verified) {
    badge2 = [t("cred.badgeErr"), "err"];
    sub = t("cred.subErr");
  } else if (!hasGh) {
    badge2 = [t("cred.badgeUnset"), "warn"];
    sub = installing ? t("cred.subInstalling") : t("cred.subNoGh");
  } else if (ui.patOpen) {
    badge2 = [t("cred.badgeUnset"), "warn"];
    sub = t("cred.subPat");
  } else {
    badge2 = [t("cred.badgeUnset"), "warn"];
    sub = t("cred.subUnset");
  }
  let cta = null;
  if (!pending && !ui.patOpen && !ui.confirmDelete) {
    if (installing) cta = { label: t("cred.installingCta"), disabled: true, action: null };
    else if (!hasGh) cta = { label: t("cred.installCta"), disabled: false, action: "install" };
    else if (ok) cta = { label: (login ?? "GitHub") + " \xB7 " + t("auth.enterBtn"), disabled: false, action: "enter" };
    else if (limited) cta = { label: (login ?? "GitHub") + " \xB7 " + t("cred.enterBtn"), disabled: false, action: "enter" };
    else if (hasToken && c.healthy === false) cta = { label: t("cred.reauthCta"), disabled: false, action: "connect" };
    else cta = { label: t("cred.connectBtn"), disabled: false, action: "connect" };
  }
  const showKv = ok || limited;
  const sourceText = c.source === "manual-pat" ? t("cred.srcPat") : c.source === "device-flow" ? t("cred.srcDeviceFlow") : t("cred.srcGh");
  const chips = [];
  if (Array.isArray(scopes) && scopes.length === 0) chips.push([t("cred.scopeFineGrained"), false]);
  else if (Array.isArray(scopes)) {
    for (const s of scopes) chips.push([s, false]);
    if (c.healthy !== false && !scopes.includes("read:org")) chips.push(["read:org", true]);
  }
  let checked;
  if (c.healthy === false) checked = t("cred.checkedBroken");
  else if (!c.verifiedAt) checked = t("cred.checkedNever");
  else checked = t("cred.checkedValid") + " \xB7 " + agoText(c.verifiedAt, t);
  const errText = c.healthy === false && verified && !ok ? t("cred.errTokenInvalid") : verified && !ok && Array.isArray(scopes) && scopes.length > 0 ? t("cred.g3BadScope") : null;
  const warnText = limited ? t("cred.bannerLimited") : null;
  const notes = [];
  if (inst.phase === "failed") notes.push(t("cred.installFailed"));
  if (installing || !hasGh && !ui.patOpen) notes.push(t("cred.installNote"));
  if (!hasGh && !ui.patOpen) notes.push(t("cred.installManual"));
  if (pending && !authorizing) notes.push(t("auth.deviceNote"));
  if (authorizing) notes.push(t("cred.g3WaitHanding"));
  const aux = [];
  if (!pending && !ui.patOpen && !ui.confirmDelete) {
    if (ok || limited || verified && hasGh) {
      aux.push(["pat", ok ? t("cred.patReplace") : t("cred.patBtn")]);
      aux.push(["delete", t("cred.deleteBtn")]);
    } else if (hasGh) {
      aux.push(["pat", t("cred.patBtn")]);
    }
  }
  return { badge: badge2, sub, gates, cta, limited, ok, hasGh, hasToken, pending, authorizing, installing, verified, login, errText, warnText, notes, aux, showKv, sourceText, chips, checked };
};
function renderConnectionCard(parent, { t, status = null, mode = "full", on = {} }) {
  let statusNow = status;
  let patOpen = false, confirmDelete = false, patError = null, deleteError = null;
  let connectError = null;
  let ctaAction = null;
  if (mode === "compact") {
    parent.textContent = "";
    let patOpen2 = false, confirmDelete2 = false, patError2 = null, deleteError2 = null;
    let statusC = status;
    const wrap = el3("div", "credCompact");
    const badge3 = el3("span", "badge");
    const badgeDot2 = dot("warn");
    const badgeText2 = el3("span", "", "");
    badge3.append(badgeDot2, badgeText2);
    wrap.append(el3("b", "", t("cred.compactTitle")), badge3);
    const checkedSpan = el3("span");
    wrap.append(checkedSpan);
    const reBtn = el3("button", "auxAct", t("cred.recheck"));
    reBtn.type = "button";
    reBtn.onclick = (e) => {
      e.preventDefault();
      on.verify?.();
    };
    wrap.append(reBtn);
    const patBtn2 = el3("button", "auxAct", t("cred.patBtn"));
    patBtn2.type = "button";
    const delBtn = el3("button", "auxAct is-danger", t("cred.deleteBtn"));
    delBtn.type = "button";
    wrap.append(patBtn2, delBtn);
    const patForm2 = el3("div", "patForm");
    patForm2.append(el3("label", "", t("cred.patTitle")));
    const patInput2 = el3("input", "patInput");
    patInput2.type = "password";
    patInput2.placeholder = t("cred.patPlaceholder");
    guardPatInput(patInput2);
    patForm2.append(patInput2);
    const patRow2 = el3("div", "patRow");
    const patSaveBtn2 = el3("button", "patSave", t("cred.patSave"));
    patSaveBtn2.type = "button";
    const patCancelBtn2 = el3("button", "patCancel", t("cred.patCancel"));
    patCancelBtn2.type = "button";
    patRow2.append(patSaveBtn2, patCancelBtn2);
    patForm2.append(patRow2, el3("p", "patHint", t("cred.patHint")));
    const patErrLine2 = el3("p", "errForm");
    patErrLine2.style.display = "none";
    patForm2.append(patErrLine2);
    const confirmBox2 = el3("div", "patForm");
    confirmBox2.setAttribute("role", "alert");
    confirmBox2.append(el3("label", "", t("cred.deleteConfirmTitle")));
    const checkWrap = el3("label", "patHint");
    const check = el3("input");
    check.type = "checkbox";
    check.id = "credGhLogoutCompact";
    checkWrap.append(check, el3("span", "", t("cred.deleteGhLogout") + "\uFF08" + t("cred.deleteGhLogoutHint") + "\uFF09"));
    confirmBox2.append(checkWrap);
    const cRow = el3("div", "patRow");
    const cBtn = el3("button", "patSave is-danger", t("cred.deleteConfirm"));
    cBtn.type = "button";
    const cCancel = el3("button", "patCancel", t("cred.deleteCancel"));
    cCancel.type = "button";
    cRow.append(cBtn, cCancel);
    confirmBox2.append(cRow);
    const delErrLine = el3("p", "errForm");
    delErrLine.style.display = "none";
    confirmBox2.append(delErrLine);
    const applyC = () => {
      const v = deriveView(t, statusC, { patOpen: patOpen2, confirmDelete: confirmDelete2 });
      badgeDot2.className = "dot " + (v.badge[1] === "ok" ? "ok" : v.badge[1] === "err" ? "err" : "wait");
      badgeText2.textContent = v.badge[0];
      checkedSpan.textContent = t("cred.kvChecked") + ": " + (v.verified ? v.checked : t("cred.checkedNever"));
      patBtn2.style.display = v.verified ? "" : "none";
      delBtn.style.display = v.verified ? "" : "none";
      patForm2.classList.toggle("open", patOpen2);
      patErrLine2.style.display = patError2 && patOpen2 ? "" : "none";
      patErrLine2.textContent = patError2 && patOpen2 ? errKeyFor(t, patError2) : "";
      confirmBox2.classList.toggle("open", confirmDelete2);
      confirmBox2.style.display = confirmDelete2 ? "" : "none";
      check.checked = statusC?.credential?.ghWrittenByUs === true;
      check.disabled = !check.checked;
      delErrLine.style.display = deleteError2 && confirmDelete2 ? "" : "none";
      delErrLine.textContent = deleteError2 && confirmDelete2 ? errKeyFor(t, deleteError2) : "";
    };
    let patFormAttached2 = false;
    const attachPatForm2 = () => {
      if (patFormAttached2) return;
      patFormAttached2 = true;
      parent.insertBefore(patForm2, confirmBox2);
    };
    patBtn2.onclick = (e) => {
      e.preventDefault();
      attachPatForm2();
      patOpen2 = !patOpen2;
      patError2 = null;
      confirmDelete2 = false;
      applyC();
    };
    delBtn.onclick = (e) => {
      e.preventDefault();
      confirmDelete2 = !confirmDelete2;
      patOpen2 = false;
      deleteError2 = null;
      applyC();
    };
    patCancelBtn2.onclick = (e) => {
      e.preventDefault();
      patOpen2 = false;
      patError2 = null;
      applyC();
    };
    patSaveBtn2.onclick = async (e) => {
      e.preventDefault();
      const token = patInput2.value;
      if (!token) return;
      try {
        await on.patSave?.(token);
        patOpen2 = false;
        patError2 = null;
      } catch (err) {
        patError2 = String(err?.message ?? err);
      }
      applyC();
    };
    cBtn.onclick = async (e) => {
      e.preventDefault();
      try {
        await on.deleteConfirmed?.(check.checked);
        confirmDelete2 = false;
        deleteError2 = null;
      } catch (err) {
        deleteError2 = String(err?.message ?? err);
      }
      applyC();
    };
    cCancel.onclick = (e) => {
      e.preventDefault();
      confirmDelete2 = false;
      deleteError2 = null;
      applyC();
    };
    applyC();
    parent.append(wrap, confirmBox2);
    return {
      el: wrap,
      update(nextStatus) {
        statusC = nextStatus;
        applyC();
      },
      setPatOpen(v) {
        if (v) attachPatForm2();
        patOpen2 = v;
        applyC();
      },
      setConfirmDelete(v) {
        confirmDelete2 = v;
        applyC();
      },
      setPatError(msg) {
        patError2 = msg;
        applyC();
      },
      setDeleteError(msg) {
        deleteError2 = msg;
        applyC();
      }
    };
  }
  const card = el3("article", "gate");
  card.setAttribute("aria-label", t("cred.cardTitle"));
  const head = el3("div", "credHead");
  const ghMark = el3("div", "ghMark");
  ghMark.append(svg(GH_MARK));
  const who = el3("div", "credWho");
  who.append(el3("b", "", t("cred.cardTitle")));
  const subEl = el3("div", "credSub");
  who.append(subEl);
  const badge2 = el3("span", "badge");
  const badgeDot = dot("warn");
  const badgeText = el3("span", "", "");
  badge2.append(badgeDot, badgeText);
  const recheck = el3("button", "recheck");
  recheck.type = "button";
  recheck.title = t("cred.recheck");
  recheck.setAttribute("aria-label", t("cred.recheck"));
  recheck.append(svg(REFRESH_MARK));
  head.append(ghMark, who, badge2, recheck);
  card.append(head);
  const gatesBox = el3("div", "gates");
  gatesBox.setAttribute("role", "status");
  gatesBox.setAttribute("aria-live", "polite");
  const gateNames = [t("cred.gate1"), t("cred.gate2"), t("cred.gate3")];
  const gateRows = gateNames.map((name2) => {
    const row2 = el3("div", "gateRow");
    const d = dot("warn");
    const st = el3("span", "gSt");
    row2.append(d, el3("span", "gName", name2), st);
    gatesBox.append(row2);
    return { row: row2, d, st };
  });
  card.append(gatesBox);
  const kv = el3("dl", "kv");
  const kvSource = el3("dd");
  const kvChips = el3("span", "chips");
  const kvChipsBox = el3("dd");
  kvChipsBox.append(kvChips);
  const kvChecked = el3("dd");
  kv.append(el3("dt", "", t("cred.kvSource")), kvSource, el3("dt", "", t("cred.kvScopes")), kvChipsBox, el3("dt", "", t("cred.kvChecked")), kvChecked, el3("dt", "", t("cred.kvUsed")), el3("dd", "", t("cred.kvUsedValue")));
  card.append(kv);
  const codeBox = el3("div", "gateCode");
  const codeText = el3("b", "", "\xB7\xB7\xB7\xB7-\xB7\xB7\xB7\xB7");
  const copyBtn = el3("button", "", t("cred.copy"));
  copyBtn.type = "button";
  copyBtn.onclick = () => navigator.clipboard?.writeText(statusNow?.device?.userCode ?? "").catch(() => {
  });
  codeBox.append(codeText, copyBtn);
  const deviceLine = el3("p", "deviceLine");
  const deviceLink = el3("a", "", "https://github.com/login/device");
  deviceLink.href = "https://github.com/login/device";
  deviceLink.target = "_blank";
  deviceLink.rel = "noreferrer noopener";
  const deviceSwitch = el3("button", "switchLink", t("cred.switchToPat"));
  deviceSwitch.type = "button";
  const deviceExpires = el3("span", "deviceExpires");
  deviceLine.append(el3("span", "", t("cred.deviceWaiting") + " "), deviceLink, el3("span", "", " \xB7 "), deviceSwitch, deviceExpires);
  card.append(codeBox, deviceLine);
  const patForm = el3("div", "patForm");
  patForm.append(el3("label", "", t("cred.patTitle")));
  const patSwitchLine = el3("p", "patHint");
  patSwitchLine.style.margin = "0";
  const patSwitchBtn = el3("button", "switchLink", t("cred.switchToDevice"));
  patSwitchBtn.type = "button";
  patSwitchLine.append(patSwitchBtn);
  patForm.append(patSwitchLine);
  const patInput = el3("input", "patInput");
  patInput.type = "password";
  patInput.placeholder = t("cred.patPlaceholder");
  guardPatInput(patInput);
  const patWrap = el3("div", "patInputWrap");
  const eyeOn = svg(EYE_MARK);
  if (eyeOn) eyeOn.setAttribute("class", "i-on");
  const eyeOff = svg(EYE_OFF_MARK);
  if (eyeOff) eyeOff.setAttribute("class", "i-off");
  const patToggle = el3("button", "patEye");
  patToggle.type = "button";
  patToggle.title = t("cred.patShow");
  patToggle.setAttribute("aria-label", t("cred.patShow"));
  patToggle.append(eyeOn, eyeOff);
  patToggle.onclick = (e) => {
    e.preventDefault();
    const show = patInput.type === "password";
    patInput.type = show ? "text" : "password";
    patToggle.classList.toggle("is-off", show);
    const label = show ? t("cred.patHide") : t("cred.patShow");
    patToggle.title = label;
    patToggle.setAttribute("aria-label", label);
  };
  patWrap.append(patInput, patToggle);
  patForm.append(patWrap);
  const patRow = el3("div", "patRow");
  const patSaveBtn = el3("button", "patSave", t("cred.patSave"));
  patSaveBtn.type = "button";
  const patCancelBtn = el3("button", "patCancel", t("cred.patCancel"));
  patCancelBtn.type = "button";
  patRow.append(patSaveBtn, patCancelBtn);
  patForm.append(patRow, el3("p", "patHint", t("cred.patHint")));
  const patErrLine = el3("p", "errForm");
  patErrLine.style.display = "none";
  patForm.append(patErrLine);
  let patFormAttached = false;
  const attachPatForm = () => {
    if (patFormAttached) return;
    patFormAttached = true;
    card.insertBefore(patForm, errBox);
  };
  const errBox = el3("p", "err");
  errBox.style.display = "none";
  const warnBox = el3("p", "warnBox");
  warnBox.style.display = "none";
  card.append(errBox, warnBox);
  const cta = el3("button", "cta");
  cta.type = "button";
  card.append(cta);
  const auxWrap = el3("div", "aux");
  const auxPat = el3("button", "auxAct", t("cred.patBtn"));
  auxPat.type = "button";
  const auxDelete = el3("button", "auxAct is-danger", t("cred.deleteBtn"));
  auxDelete.type = "button";
  auxWrap.append(auxPat, auxDelete);
  card.append(auxWrap);
  const confirmBox = el3("div", "patForm");
  confirmBox.setAttribute("role", "alert");
  confirmBox.append(el3("label", "", t("cred.deleteConfirmTitle")));
  const confirmCheckWrap = el3("label", "patHint");
  const confirmCheck = el3("input");
  confirmCheck.type = "checkbox";
  confirmCheck.id = "credGhLogout";
  confirmCheckWrap.append(confirmCheck, el3("span", "", t("cred.deleteGhLogout")));
  confirmBox.append(confirmCheckWrap);
  const confirmRow = el3("div", "patRow");
  const confirmBtn = el3("button", "patSave is-danger", t("cred.deleteConfirm"));
  confirmBtn.type = "button";
  const confirmCancel = el3("button", "patCancel", t("cred.deleteCancel"));
  confirmCancel.type = "button";
  confirmRow.append(confirmBtn, confirmCancel);
  confirmBox.append(confirmRow);
  const confirmErrLine = el3("p", "errForm");
  confirmErrLine.style.display = "none";
  confirmBox.append(confirmErrLine);
  card.append(confirmBox);
  const notesWrap = el3("div");
  let notesSig = "";
  card.append(notesWrap);
  const setPatOpen = (v) => {
    if (v) attachPatForm();
    patOpen = v;
    if (!v) patError = null;
    confirmDelete = v ? false : confirmDelete;
    apply2();
  };
  const setConfirmDelete = (v) => {
    confirmDelete = v;
    if (v) patOpen = false;
    if (!v) deleteError = null;
    apply2();
  };
  const applyPatError = (msg) => {
    patError = msg;
    if (msg != null) patOpen = true;
    apply2();
  };
  const applyDeleteError = (msg) => {
    deleteError = msg;
    if (msg != null) confirmDelete = true;
    apply2();
  };
  deviceSwitch.onclick = (e) => {
    e.preventDefault();
    setPatOpen(true);
  };
  patSwitchBtn.onclick = (e) => {
    e.preventDefault();
    setPatOpen(false);
    on.switchToDevice?.();
  };
  patCancelBtn.onclick = (e) => {
    e.preventDefault();
    setPatOpen(false);
    on.cancelPat?.();
  };
  patSaveBtn.onclick = async (e) => {
    e.preventDefault();
    const token = patInput.value;
    if (!token) return;
    try {
      await on.patSave?.(token);
      setPatError(null);
      setPatOpen(false);
    } catch (err) {
      applyPatError(String(err?.message ?? err));
    }
  };
  auxPat.onclick = (e) => {
    e.preventDefault();
    setPatOpen(!patOpen);
  };
  auxDelete.onclick = (e) => {
    e.preventDefault();
    setConfirmDelete(true);
  };
  confirmCancel.onclick = (e) => {
    e.preventDefault();
    setConfirmDelete(false);
    on.cancelDelete?.();
  };
  confirmBtn.onclick = async (e) => {
    e.preventDefault();
    try {
      await on.deleteConfirmed?.(confirmCheck.checked);
      setConfirmDelete(false);
    } catch (err) {
      applyDeleteError(String(err?.message ?? err));
    }
  };
  recheck.onclick = (e) => {
    e.preventDefault();
    on.verify?.();
  };
  cta.onclick = (e) => {
    e.preventDefault();
    if (ctaAction) on[ctaAction]?.();
  };
  const apply2 = () => {
    const v = deriveView(t, statusNow, { patOpen, confirmDelete });
    badgeDot.className = "dot " + (v.badge[1] === "ok" ? "ok" : v.badge[1] === "err" ? "err" : "wait");
    setText(badgeText, v.badge[0]);
    setText(subEl, v.sub);
    const stCls = (s) => s === "ok" ? "ok" : s === "bad" ? "err" : "wait";
    v.gates.forEach(([state, stText], i) => {
      const r = gateRows[i];
      r.row.style.display = i === 0 || v.hasGh ? "" : "none";
      r.d.className = "dot " + stCls(state);
      setText(r.st, stText);
      r.st.classList.toggle("is-bad", state === "bad");
    });
    kv.style.display = v.showKv ? "" : "none";
    if (v.showKv) {
      kvSource.textContent = v.sourceText;
      kvChips.textContent = "";
      for (const [text, miss] of v.chips) kvChips.append(el3("span", "chip" + (miss ? " is-miss" : ""), text));
      kvChecked.textContent = v.checked;
    }
    codeBox.style.display = v.pending ? "" : "none";
    deviceLine.style.display = v.pending ? "" : "none";
    if (v.pending) {
      codeText.textContent = statusNow?.device?.userCode ?? "\xB7\xB7\xB7\xB7-\xB7\xB7\xB7\xB7";
      deviceLink.href = statusNow?.device?.verificationUri ?? "https://github.com/login/device";
      deviceLink.textContent = statusNow?.device?.verificationUri ?? "https://github.com/login/device";
      const exp = statusNow?.device?.expiresAt ? Date.parse(statusNow.device.expiresAt) : NaN;
      const mins = Number.isFinite(exp) ? Math.max(0, Math.ceil((exp - Date.now()) / 6e4)) : null;
      setText(deviceExpires, Number.isFinite(exp) ? " \xB7 " + t("auth.deviceExpiresIn").replace("{n}", String(mins)) : "");
    }
    patForm.classList.toggle("open", patOpen);
    patErrLine.style.display = patError && patOpen ? "" : "none";
    patErrLine.textContent = patError && patOpen ? errKeyFor(t, patError) : "";
    const errLine = connectError ? errKeyFor(t, connectError) : v.errText;
    errBox.style.display = errLine ? "" : "none";
    errBox.textContent = errLine ?? "";
    warnBox.style.display = v.warnText ? "" : "none";
    warnBox.textContent = v.warnText ?? "";
    if (v.cta) {
      cta.style.display = "";
      setText(cta, v.cta.label);
      cta.disabled = Boolean(v.cta.disabled);
      ctaAction = v.cta.action;
    } else {
      cta.style.display = "none";
      ctaAction = null;
    }
    auxWrap.style.display = v.aux.length > 0 ? "" : "none";
    auxPat.style.display = v.aux.some(([id]) => id === "pat") ? "" : "none";
    auxDelete.style.display = v.aux.some(([id]) => id === "delete") ? "" : "none";
    const patAux = v.aux.find(([id]) => id === "pat");
    if (patAux) auxPat.textContent = patAux[1];
    confirmBox.classList.toggle("open", confirmDelete);
    confirmBox.style.display = confirmDelete ? "" : "none";
    confirmCheck.checked = statusNow?.credential?.ghWrittenByUs === true;
    confirmCheck.disabled = !confirmCheck.checked;
    confirmErrLine.style.display = deleteError && confirmDelete ? "" : "none";
    confirmErrLine.textContent = deleteError && confirmDelete ? errKeyFor(t, deleteError) : "";
    const sig = v.notes.join("|");
    if (sig !== notesSig) {
      notesSig = sig;
      notesWrap.textContent = "";
      for (const note of v.notes) notesWrap.append(el3("p", "note", note));
    }
  };
  apply2();
  parent.append(card);
  return {
    el: card,
    update(nextStatus) {
      statusNow = nextStatus;
      apply2();
    },
    setPatOpen,
    setConfirmDelete,
    setPatError: applyPatError,
    setDeleteError: applyDeleteError,
    setConnectError(msg) {
      connectError = msg;
      apply2();
    }
  };
}

// src/client/components/loginGate.mjs
var MARK = '<svg width="27" height="27" viewBox="0 0 36 36" fill="none" aria-hidden="true"><path d="M14.41 27.87A10.5 10.5 0 0 1 13.56 8.48" stroke="url(#dshl-mk-b)" stroke-width="4" stroke-linecap="round" fill="none"/><path d="M21.59 8.13A10.5 10.5 0 0 1 22.44 27.52" stroke="url(#dshl-mk-t)" stroke-width="4" stroke-linecap="round" fill="none"/><path d="M13.42 11.98 10.8 6.36 19.18 5.87Z" fill="url(#dshl-mk-b)" stroke="url(#dshl-mk-b)" stroke-width="1.5" stroke-linejoin="round"/><path d="M22.58 24.02 25.2 29.64 16.82 30.13Z" fill="url(#dshl-mk-t)" stroke="url(#dshl-mk-t)" stroke-width="1.5" stroke-linejoin="round"/><defs><linearGradient id="dshl-mk-b" x1="9" y1="8" x2="25" y2="29" gradientUnits="userSpaceOnUse"><stop stop-color="#69B9FF"/><stop offset="1" stop-color="#324DE2"/></linearGradient><linearGradient id="dshl-mk-t" x1="22" y1="8" x2="20" y2="28" gradientUnits="userSpaceOnUse"><stop stop-color="#45E7A4"/><stop offset="1" stop-color="#05909D"/></linearGradient></defs></svg>';
var svg2 = (markup) => {
  const s = document.createElement("span");
  s.innerHTML = markup;
  return s.firstElementChild;
};
var el4 = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== void 0) n.textContent = text;
  return n;
};
var VERIFY_TTL_MS = 30 * 60 * 1e3;
function renderLoginGate(shadow, { t, status, onConnected }) {
  let local = status ?? {};
  let dead = false;
  let entered = false;
  let timer = null;
  let successTimers = [];
  const stop = () => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    successTimers.forEach(clearTimeout);
    successTimers = [];
  };
  const finishAuthorized = async (initial) => {
    if (dead) return;
    if (initial) {
      local = { ...local, device: { phase: "idle" } };
      sync(local);
      return;
    }
    try {
      local = await api.auth();
    } catch {
    }
    if (dead) return;
    const reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    const green = local?.gates?.ghInstalled && local?.gates?.ghLogin && local?.gates?.credentialOk;
    if (!green || reduced || !shadow.isConnected) {
      dead = true;
      stop();
      onConnected?.();
      return;
    }
    const staged = { ...local, device: { phase: "authorizing", login: local?.viewerLogin ?? null } };
    sync(staged);
    successTimers.push(setTimeout(() => {
      if (dead || !shadow.isConnected) return;
      sync(local);
      cardHandle?.el?.classList?.add("success-turn");
    }, 150));
    successTimers.push(setTimeout(() => {
      if (dead || !shadow.isConnected) return;
      dead = true;
      stop();
      onConnected?.();
    }, 650));
  };
  const refresh = async () => {
    try {
      local = await api.auth();
    } catch {
    }
    sync(local);
    schedule();
  };
  const enter = async () => {
    if (entered) return;
    entered = true;
    try {
      await api.bind();
      stop();
      dead = true;
      onConnected?.();
    } catch {
      entered = false;
      await refresh();
    }
  };
  const afterPatSave = async () => {
    await refresh();
    if (local?.gates?.ghInstalled && local?.gates?.ghLogin && local?.gates?.credentialOk) await enter();
  };
  const on = {
    install: async () => {
      try {
        await api.installGh();
        local = { ...local, install: { phase: "installing" } };
        sync(local);
      } catch {
      }
      schedule();
    },
    connect: async () => {
      cardHandle?.setConnectError(null);
      try {
        const d = await api.deviceStart();
        local = { ...local, device: d };
        sync(local);
        schedule();
      } catch (err) {
        cardHandle?.setConnectError(String(err?.message ?? err));
      }
      await refresh();
    },
    enter,
    verify: async () => {
      await refresh();
    },
    switchToDevice: async () => {
      await on.connect?.();
    },
    cancelPat: () => {
    },
    cancelDelete: () => {
    },
    patSave: async (token) => {
      if (!token) throw new Error("credential-format");
      await api.putCredential(token);
      await afterPatSave();
    },
    deleteConfirmed: async (ghLogout) => {
      await api.deleteCredential(ghLogout);
      await refresh();
    }
  };
  const wrap = el4("div", "gateWrap");
  const panel = el4("div", "gatePanel");
  const brand = el4("header", "brandRow");
  const mark = el4("div", "gateMark");
  mark.append(svg2(MARK));
  brand.append(mark, el4("h3", "gateTitle", t("auth.loginTitle")));
  const cardMount = el4("div");
  panel.append(brand, cardMount);
  const foot = el4("footer", "gateFoot", t("cred.footNote"));
  panel.append(foot);
  wrap.append(panel);
  shadow.append(wrap);
  const cardHandle = renderConnectionCard(cardMount, { t, status: local, mode: "full", on });
  const syncFoot = (s) => {
    const c = s?.credential ?? {};
    const limitedNow = Boolean(c.rateLimitedUntil) && new Date(c.rateLimitedUntil) > /* @__PURE__ */ new Date();
    foot.style.display = s?.gates?.credentialOk === true || c.healthy === false || limitedNow ? "" : "none";
  };
  const sync = (s) => {
    cardHandle?.update(s);
    syncFoot(s);
  };
  syncFoot(local);
  const schedule = (initial = false) => {
    stop();
    if (local?.install?.phase === "installing") {
      timer = setTimeout(async () => {
        try {
          local = await api.auth();
        } catch {
        }
        if (entered !== true && local?.gates?.ghInstalled && local?.gates?.ghLogin && local?.gates?.credentialOk) {
          await enter();
          return;
        }
        sync(local);
        schedule();
      }, 2e3);
      return;
    }
    const ph = local?.device?.phase;
    if (ph === "authorized") {
      finishAuthorized(initial);
      return;
    }
    if (ph === "pending" || ph === "authorizing") {
      timer = setTimeout(async () => {
        try {
          const d = await api.deviceStatus();
          local = { ...local, device: d };
        } catch {
        }
        if (local?.device?.phase === "authorized") {
          finishAuthorized(false);
        }
        sync(local);
        schedule();
      }, ph === "authorizing" ? 1500 : 4e3);
    }
  };
  const c0 = local?.credential ?? {};
  const g0 = local?.gates ?? {};
  const verifiedAtMs = c0.verifiedAt ? Date.parse(c0.verifiedAt) : NaN;
  const deviceActive = local?.device?.phase === "pending" || local?.device?.phase === "authorizing";
  const needVerify = g0.credentialOk && Number.isFinite(verifiedAtMs) && Date.now() - verifiedAtMs > VERIFY_TTL_MS || g0.ghLogin && !g0.credentialOk && !deviceActive;
  if (needVerify && !deviceActive) {
    api.verifyCredential(true).then(refresh).catch(() => {
    });
  }
  schedule(true);
}

// src/client/components/keynav.mjs
function createKeyHandler({ getCursor = () => -1, setCursor = () => {
}, getRowCount = () => 0, rowAction = null, rowSelect = null, onHelp = null, onPeek = null, escape = null, typingTarget = null } = {}) {
  const defaultTyping = (target) => {
    const tag = target ? String(target.tagName ?? "").toUpperCase() : "";
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || Boolean(target?.isContentEditable);
  };
  const isTyping = (target) => typingTarget ? typingTarget(target) : defaultTyping(target);
  return (e) => {
    if (!e) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const target = (typeof e.composedPath === "function" ? e.composedPath()?.[0] : null) ?? e.target ?? null;
    if (isTyping(target)) return;
    const key = e.key;
    if (key === "j" || key === "J") {
      if (getRowCount() === 0) return;
      e.preventDefault?.();
      setCursor(Math.min((getCursor() ?? -1) + 1, getRowCount() - 1));
      return;
    }
    if (key === "k" || key === "K") {
      if (getRowCount() === 0) return;
      e.preventDefault?.();
      setCursor(Math.max((getCursor() ?? 0) - 1, 0));
      return;
    }
    if (key === "Enter" || key === " ") {
      const c = getCursor();
      if (c >= 0 && c < getRowCount()) {
        e.preventDefault?.();
        rowAction?.(c);
      }
      return;
    }
    if (key === "x" || key === "X") {
      const c = getCursor();
      if (c >= 0 && c < getRowCount()) {
        e.preventDefault?.();
        rowSelect?.(c);
      }
      return;
    }
    if (key === "p" || key === "P") {
      const c = getCursor();
      if (c >= 0 && c < getRowCount()) {
        e.preventDefault?.();
        onPeek?.(c);
      }
      return;
    }
    if (key === "?") {
      e.preventDefault?.();
      onHelp?.();
      return;
    }
    if (key === "Escape") {
      escape?.();
      return;
    }
  };
}
function openHelp(anchorEl, t) {
  const dlg = document.createElement("div");
  dlg.className = "kbdhelp";
  dlg.style.cssText = "position:fixed;inset:0;z-index:70;display:flex;align-items:flex-start;justify-content:center;padding-top:10vh;background:color-mix(in srgb,canvas 55%,transparent)";
  const box = document.createElement("div");
  box.style.cssText = "background:canvas;color:canvastext;border-radius:10px;padding:16px 18px;display:flex;flex-direction:column;gap:8px;min-width:280px;max-width:90vw;font-size:13px";
  const title = document.createElement("b");
  title.textContent = t("kbd.title");
  box.append(title);
  for (const key of ["jk", "enter", "x", "peek", "help"]) {
    const row2 = document.createElement("div");
    row2.className = "kbdrow";
    switch (key) {
      case "jk":
        row2.textContent = t("kbd.jk");
        break;
      case "enter":
        row2.textContent = t("kbd.enter");
        break;
      case "x":
        row2.textContent = t("kbd.x");
        break;
      case "peek":
        row2.textContent = t("kbd.peek");
        break;
      default:
        row2.textContent = t("kbd.help");
    }
    box.append(row2);
  }
  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.textContent = t("kbd.close");
  closeBtn.style.cssText = "align-self:flex-end;padding:2px 10px";
  const close = () => dlg.remove();
  closeBtn.onclick = close;
  dlg.onclick = (e) => {
    if (e && e.target === dlg) close();
  };
  box.append(closeBtn);
  dlg.append(box);
  anchorEl.append(dlg);
  return { close };
}

// src/client/components/commandPalette.mjs
var el5 = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== void 0) n.textContent = text;
  return n;
};
function openPalette(anchorEl, { t, actions = [], onClose = () => {
} } = {}) {
  let query = "";
  let index = 0;
  const dlg = el5("div", "palette");
  dlg.style.cssText = "position:fixed;inset:0;z-index:75;display:flex;align-items:flex-start;justify-content:center;padding-top:8vh;background:color-mix(in srgb,canvas 55%,transparent)";
  const box = el5("div", "palettebox");
  box.style.cssText = "background:canvas;color:canvastext;border-radius:10px;padding:12px;display:flex;flex-direction:column;gap:6px;width:min(420px,92vw);max-width:90vw";
  const title = el5("div", "palettetitle", t("palette.title"));
  title.style.cssText = "font-weight:600;opacity:.8;font-size:12px";
  const input = el5("input", "paletteinput");
  input.placeholder = t("palette.placeholder");
  input.style.cssText = "width:100%;max-width:100%;min-height:36px;padding:6px 10px;border-radius:8px;border:1px solid color-mix(in srgb,currentColor 18%,transparent);background:color-mix(in srgb,currentColor 4%,canvas);color:inherit";
  const list = el5("div", "palettelist");
  box.append(title, input, list);
  dlg.append(box);
  const close = () => {
    dlg.remove();
    onClose();
  };
  const filtered = () => (actions ?? []).filter((a) => String(a.label ?? "").toLowerCase().includes(query.toLowerCase()));
  const paintList = () => {
    list.innerHTML = "";
    const items = filtered();
    if (index >= items.length) index = Math.max(0, items.length - 1);
    if (items.length === 0) {
      list.append(el5("div", "paletteempty", t("palette.empty")));
      return;
    }
    items.forEach((a, i) => {
      const item = el5("button", "paletteitem" + (i === index ? " is-active" : ""), a.label);
      item.type = "button";
      item.setAttribute("aria-selected", String(i === index));
      item.style.cssText = "text-align:left;padding:6px 10px;border:none;background:transparent;color:inherit;cursor:pointer" + (i === index ? ";background:color-mix(in srgb,currentColor 10%,transparent);font-weight:600" : "");
      item.onclick = () => {
        dlg.remove();
        onClose();
        a.run?.();
      };
      list.append(item);
    });
  };
  input.oninput = () => {
    query = input.value;
    index = 0;
    paintList();
  };
  input.onkeydown = (e) => {
    if (e && (e.ctrlKey || e.metaKey) && String(e.key ?? "").toLowerCase() === "k") {
      e.preventDefault?.();
      close();
      return;
    }
    e?.stopPropagation?.();
    if (!e) return;
    const items = filtered();
    if (e.key === "ArrowDown") {
      e.preventDefault?.();
      index = Math.min(index + 1, Math.max(items.length - 1, 0));
      paintList();
    } else if (e.key === "ArrowUp") {
      e.preventDefault?.();
      index = Math.max(index - 1, 0);
      paintList();
    } else if (e.key === "Enter") {
      e.preventDefault?.();
      const picked = items[index];
      if (picked) {
        dlg.remove();
        onClose();
        picked.run?.();
      }
    } else if (e.key === "Escape") {
      e.preventDefault?.();
      close();
    }
  };
  dlg.onclick = (e) => {
    if (e && e.target === dlg) close();
  };
  paintList();
  anchorEl.append(dlg);
  input.focus?.();
  return { close };
}

// src/client/components/peek.mjs
var el6 = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== void 0) n.textContent = text;
  return n;
};
function renderPeek(anchorEl, { t, candidate, onClose = () => {
} } = {}) {
  const dlg = el6("div", "peekoverlay");
  dlg.style.cssText = "position:fixed;inset:0;z-index:72;display:flex;align-items:flex-start;justify-content:center;padding-top:6vh;background:color-mix(in srgb,canvas 55%,transparent)";
  const box = el6("div", "peekbox");
  box.style.cssText = "background:canvas;color:canvastext;border-radius:12px;padding:16px 18px;display:flex;flex-direction:column;gap:10px;width:min(460px,92vw);max-width:90vw;max-height:80vh;overflow:auto";
  const close = () => {
    dlg.remove();
    onClose();
  };
  const lbl = el6("div", "peeklabel", t("peek.title"));
  lbl.style.cssText = "font-size:12px;font-weight:600;opacity:.8";
  box.append(lbl);
  const head = el6("div", "peekhead");
  head.style.cssText = "display:flex;gap:8px;align-items:center";
  head.append(el6("span", "badge " + (candidate?.type ?? "issue"), candidate?.type === "pull" ? "PR" : "Issue"));
  head.append(el6("b", "peektitle", prettyKey(candidate?.key) + "  " + (candidate?.title ?? "")));
  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.textContent = t("peek.close");
  closeBtn.style.cssText = "margin-left:auto;padding:2px 10px";
  closeBtn.onclick = close;
  head.append(closeBtn);
  box.append(head);
  const meta = metaFootnote(candidate, t);
  if (meta) {
    meta.style.opacity = ".7";
    box.append(meta);
  }
  if (candidate?.triage) {
    const tri = el6("div", "peektriage");
    tri.style.cssText = "display:flex;gap:6px;flex-wrap:wrap";
    tri.append(el6("span", "chip", t("validity." + candidate.triage.validity)));
    tri.append(el6("span", "chip", t("urgency." + candidate.triage.urgency)));
    tri.append(el6("span", "chip", t("recommendedActions." + candidate.triage.action)));
    box.append(tri);
    if (candidate.triage.reason) {
      const r = el6("p", "peekreason", candidate.triage.reason);
      r.style.cssText = "margin:0;font-size:13px;line-height:1.5";
      box.append(r);
    }
    const by = el6("div", "peekby", (candidate.triage.by ?? "") + " \xB7 " + (candidate.triage.at ?? ""));
    by.style.cssText = "font-size:11px;opacity:.6";
    box.append(by);
  }
  const histHead = el6("b", "peeksect", t("peek.history"));
  box.append(histHead);
  const hist = [...candidate?.history ?? []].slice(-8).reverse();
  if (hist.length === 0) box.append(el6("div", "peeknone", "\u2014"));
  for (const h2 of hist) {
    const row2 = el6("div", "peekhistrow");
    row2.style.cssText = "display:flex;gap:8px;align-items:baseline;flex-wrap:wrap";
    const at = el6("span", "peekhistat", h2.at ?? "");
    at.style.cssText = "opacity:.6;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11px";
    row2.append(at);
    row2.append(el6("span", "chip", h2.event ?? ""));
    if (h2.detail) {
      const dd = el6("span", "peekhistdetail", h2.detail);
      dd.style.cssText = "opacity:.75;font-size:12px";
      row2.append(dd);
    }
    box.append(row2);
  }
  box.append(el6("b", "peeksect", t("peek.gates")));
  const gatesRow = el6("div", "peekgates");
  gatesRow.style.cssText = "display:flex;gap:6px;flex-wrap:wrap";
  for (const g of ["G1", "G2", "G3"]) {
    const rec = candidate?.gates?.[g];
    const text = rec?.decision ? t("gates." + g) + " \xB7 " + rec.decision + (rec.at ? " \xB7 " + rec.at : "") : t("gates." + g) + " \xB7 \u2014";
    gatesRow.append(el6("span", "chip", text));
  }
  box.append(gatesRow);
  box.append(el6("b", "peeksect", t("peek.package")));
  box.append(el6("span", "chip", candidate?.taskPackage ? "\u2713" : t("peek.none")));
  dlg.onclick = (e) => {
    if (e && e.target === dlg) close();
  };
  dlg.append(box);
  anchorEl.append(dlg);
  return { close };
}

// src/client/components/workbench.mjs
var VERIFY_TTL_MS2 = 30 * 60 * 1e3;
var CSS = [
  ":host{--dshl-dur-1:200ms;--dshl-dur-2:220ms;--dshl-ease:cubic-bezier(.22,1,.36,1);display:flex;flex-direction:column;height:100%;font-size:14px;line-height:1.45;color:inherit}",
  // P0 滚动兜底（评审 r9 判例扩到全指针）：React 在宿主元素上的内联 overflow:hidden 会裁掉一切溢出；
  // 内层滚动链正常时宿主永不溢出，链路万一回归时宿主层仍可达。桌面此前只在内层滚动，无兜底（2026-12-04 实录）。
  ":host{overflow-y:auto !important;overscroll-behavior:contain}",
  "header{display:flex;align-items:center;gap:8px;padding:12px 16px;border-bottom:1px solid color-mix(in srgb,currentColor 14%,transparent)}",
  "h2{font-size:15px;margin:0 8px 0 0;font-weight:600}",
  "button,select,input{font:inherit;color:inherit;background:transparent;border:1px solid color-mix(in srgb,currentColor 22%,transparent);border-radius:6px;padding:3px 10px;cursor:pointer}",
  "button:hover:not(:disabled){background:color-mix(in srgb,currentColor 7%,transparent)}",
  "button:focus-visible,select:focus-visible,input:focus-visible{outline:2px solid color-mix(in srgb,currentColor 68%,transparent);outline-offset:1px}",
  "button:disabled{opacity:.45;cursor:default}",
  ".meta{margin-left:auto;font-size:12px;color:color-mix(in srgb,currentColor 68%,transparent)}",
  ".bar{display:flex;gap:8px;padding:8px 16px;flex-wrap:wrap}",
  // 清单滚动容器（P0）：surface 立起 flex 列后，main 拿到确定高度约束才会真正出内滚——
  // 旧版 surface 是 block、main 无高度约束，内容多时整面板溢出被宿主裁掉（滚不动、无滚动条的根因）。
  // overscroll-behavior:contain：滚到头不把滚轮串给宿主页面（嵌入式面板的连环滚动）。
  "main{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;padding:0 16px 24px;scrollbar-width:thin;scrollbar-color:color-mix(in srgb,currentColor 25%,transparent) transparent}",
  "main::-webkit-scrollbar{width:12px}",
  "main::-webkit-scrollbar-track{background:transparent}",
  "main::-webkit-scrollbar-thumb{background-color:color-mix(in srgb,currentColor 22%,transparent);border-radius:999px;border:3px solid transparent;background-clip:padding-box}",
  "main::-webkit-scrollbar-thumb:hover{background-color:color-mix(in srgb,currentColor 40%,transparent)}",
  ".group>h3{font-size:12px;font-weight:600;letter-spacing:.02em;margin:16px 0 4px;color:color-mix(in srgb,currentColor 72%,transparent)}",
  ".group.dim{opacity:.6}",
  ".row{display:flex;align-items:center;gap:8px;min-height:32px;border-bottom:1px solid color-mix(in srgb,currentColor 7%,transparent)}",
  ".row .title{flex:1;min-width:0;text-align:left;border:none;padding:4px 0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
  ".badge{font-size:11px;font-weight:600;padding:0 6px;border-radius:4px;border:1px solid color-mix(in srgb,currentColor 28%,transparent)}",
  ".chip{font-size:11px;padding:0 7px;border-radius:999px;border:1px solid color-mix(in srgb,currentColor 18%,transparent);white-space:nowrap}",
  ".chip.u-P0{font-weight:600;border-color:currentColor}",
  ".chip.muted{color:color-mix(in srgb,currentColor 65%,transparent)}",
  ".detail{padding:8px 0 12px 44px;display:flex;flex-direction:column;gap:8px}",
  ".detail .reason{margin:0;color:color-mix(in srgb,currentColor 75%,transparent)}",
  /* ── 新清单分组（design-v2 §21；A1 第一批）：分组头带六态点；做完了 / 先不做的 各折成一行；行内展开区的解释行、节点行、按钮行 ── */
  /* ── §21 分区改版（2026-12-04）：组头吸顶成带——点 + 组名 + 计数胶囊；开组（h3）与折叠组（summary）同一语言。
     负 margin 把带铺满 main 全宽（消化 16px 内边距），行从带下半透明穿行；上方留白 > 下方（间距纪律）。
     计数胶囊给每组一眼可见的量级； Host-Theme 合规：只走 canvas/currentColor 混合，无固定底值。 ── */
  ".nxghead{display:flex;align-items:center;gap:8px;min-width:0}",
  ".nxglabel{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
  ".nxgcount{flex:none;font-size:11px;font-weight:600;line-height:1;padding:3px 8px;border-radius:999px;border:1px solid color-mix(in srgb,currentColor 16%,transparent);background:color-mix(in srgb,currentColor 4%,transparent);color:color-mix(in srgb,currentColor 72%,transparent);font-variant-numeric:tabular-nums}",
  ".nxgroup>h3,.nxfold>summary{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:8px;margin:0 -16px;padding:14px 16px 8px;background:color-mix(in srgb,canvas 88%,transparent);backdrop-filter:blur(10px);border-bottom:1px solid color-mix(in srgb,currentColor 10%,transparent);font-size:12px;font-weight:650;letter-spacing:.05em;color:color-mix(in srgb,currentColor 78%,transparent)}",
  ".nxfold>summary{cursor:pointer;list-style:none}",
  ".nxfold>summary::-webkit-details-marker{display:none}",
  /* 折叠组的箭头照 settings 语言用边框画（撤浏览器默认三角）：收起 ▸ 指右、展开 ▾ 指下（disclosure 惯例；
     实测校准：-45° = ▾，故收起取 -135°）；reduced-motion 成对降级 */
  ".nxfold>summary::before{content:'';width:6px;height:6px;flex:none;border:solid currentColor;border-width:0 0 1.5px 1.5px;transform:rotate(-135deg);transition:transform var(--dshl-dur-1) var(--dshl-ease);opacity:.7}",
  ".nxfold[open]>summary::before{transform:rotate(-45deg)}",
  "@media (prefers-reduced-motion:reduce){.nxfold>summary::before{transition:none}}",
  /* 桌面行悬停定位 affordance（瞬态；持续行底色仍属 coarse 层红线，不进桌面常态） */
  "@media (pointer:fine){.row:hover{background:color-mix(in srgb,currentColor 4%,transparent)}}",
  ".nxgroup>.row:last-child,.nxfold>.row:last-child{border-bottom:none}",
  /* 组尾行不压下一组的带 */
  ".nxline{color:color-mix(in srgb,currentColor 75%,transparent)}",
  ".nxerrtext{overflow-wrap:anywhere}",
  ".nxacts{display:flex;gap:6px;flex-wrap:wrap;align-items:center}",
  ".nxnote{width:100%;max-width:100%}",
  ".nxnodes{display:flex;flex-direction:column;gap:4px}",
  ".nxnode{display:flex;gap:6px;align-items:center}",
  ".nxstatus{color:color-mix(in srgb,currentColor 72%,transparent)}",
  ".nxrelease{font:inherit;font-size:11px;padding:0 7px;border-radius:999px;border:1px solid color-mix(in srgb,currentColor 22%,transparent);background:transparent;color:color-mix(in srgb,currentColor 72%,transparent);cursor:pointer;white-space:nowrap}",
  ".nxrelease.is-error{color:color-mix(in srgb,#d1242f 85%,currentColor);border-color:color-mix(in srgb,#d1242f 45%,transparent)}",
  /* ── 等你定的展开区（A1 第二批）：理由与原帖链接、分开的「开始 │ … ▾」、就地两问、目录行、结果一句、更多 ── */
  ".nxreason{display:flex;align-items:baseline;justify-content:space-between;gap:4px 12px;flex-wrap:wrap}",
  ".nxreason .reason{flex:1 1 24ch}",
  ".nxorigin{flex:none;font-size:12px;text-underline-offset:3px}",
  ".nxsplit2{border-top-left-radius:0;border-bottom-left-radius:0;border-left-color:color-mix(in srgb,currentColor 25%,transparent);color:color-mix(in srgb,currentColor 72%,transparent)}",
  ".nxsplit2:disabled{opacity:1}",
  ".nxask{margin-top:8px;padding:10px 12px;border-radius:8px;background:color-mix(in srgb,currentColor 4%,transparent)}",
  ".nxq{display:grid;grid-template-columns:72px minmax(0,1fr);column-gap:10px;row-gap:8px;align-items:center;margin-bottom:8px}",
  ".nxask .oseq{margin:4px 0 8px}",
  ".nxdirline{margin-top:6px}",
  ".nxdir{font-size:13px;color:inherit;border:0;background:transparent;padding:2px 0;cursor:pointer;text-align:left;text-underline-offset:3px;text-decoration:underline;text-decoration-color:color-mix(in srgb,currentColor 25%,transparent)}",
  ".nxdir:hover{text-decoration-color:currentColor}",
  ".nxdirfull{display:block;font-size:12px;color:color-mix(in srgb,currentColor 68%,transparent);overflow-wrap:anywhere}",
  ".nxdiropen{display:flex;align-items:center;gap:10px;flex-wrap:wrap}",
  ".nxdirbox{display:flex;flex-direction:column;align-items:flex-start;gap:1px;text-align:left;font-size:13px;padding:8px 12px;border-radius:8px;border:1px solid color-mix(in srgb,#d29922 55%,transparent);background:color-mix(in srgb,#d29922 8%,canvas);cursor:pointer}",
  ".nxdirbox span{font-size:12px;color:color-mix(in srgb,currentColor 72%,transparent)}",
  ".nxoutcome{display:flex;align-items:center;gap:6px 10px;flex-wrap:wrap}",
  ".nxwhy{flex-basis:100%;margin-top:4px}",
  ".nxwhy input{flex:1 1 200px;min-width:0}",
  ".nxmore{margin-top:6px}",
  ".nxmore .nxacts{margin:6px 0}",
  ".nxoverride select,.nxoverride input{max-width:9em}",
  ".nxhistrow{display:flex;gap:8px;align-items:baseline;flex-wrap:wrap}",
  ".nxhistat{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11px;color:color-mix(in srgb,currentColor 65%,transparent)}",
  ".nxhistdetail{font-size:12px;color:color-mix(in srgb,currentColor 72%,transparent)}",
  ".empty,.error{padding:24px 0;color:color-mix(in srgb,currentColor 68%,transparent)}",
  ".chips{display:flex;gap:6px;flex-wrap:wrap;align-items:center;min-height:24px}",
  ".intake>h3,.triage>h3{font-size:12px;font-weight:650;letter-spacing:.05em;margin:14px 0 8px;color:color-mix(in srgb,currentColor 78%,transparent)}",
  /* 登录闸：遮罩只盖插件主区（absolute）——侧栏始终可退回；flex 列 + margin:auto：
     空间够→居中，空间不够→顶对齐随容器自然滚动（手机上不出现内层拖动条） */
  ".gateWrap{position:absolute;inset:0;z-index:60;display:flex;flex-direction:column;overflow:auto;overscroll-behavior:contain;padding:24px;background:color-mix(in srgb,canvas 78%,transparent)}",
  "@supports (padding:max(16px,env(safe-area-inset-top))){.gateWrap{padding:max(16px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) max(16px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left))}}",
  ".gate{width:min(440px,100%);margin:auto;display:flex;flex-direction:column;padding:28px 28px 20px;border-radius:14px;background:color-mix(in srgb,canvas 96%,transparent);backdrop-filter:blur(14px);border:1px solid color-mix(in srgb,currentColor 10%,transparent);box-shadow:0 32px 64px -24px rgb(0 0 0 /.4),0 4px 16px rgb(0 0 0 /.14);animation:gate-in var(--dshl-dur-2) var(--dshl-ease)}",
  "@media (prefers-reduced-motion:reduce){.gate{animation:none}}",
  "@keyframes gate-in{from{transform:translateY(8px);opacity:.6}}",
  "@keyframes success-in{0%{border-color:color-mix(in srgb,#2da44e 55%,transparent);transform:translateY(2px)}}",
  ".gate.success-turn{animation:success-in var(--dshl-dur-1) var(--dshl-ease)}",
  "@media (prefers-reduced-motion:reduce){:host{--dshl-dur-1:0s;--dshl-dur-2:0s}.gate.success-turn{animation:none}.dot.wait{animation:none}}",
  // P1-8/B2：token 置 0s 全对账（计划红①）
  "@media (prefers-reduced-motion:reduce){.gate.success-turn{animation:none}}",
  ".gateHead{display:flex;align-items:center;justify-content:space-between;gap:10px}",
  /* 图标衬底：取图标主蓝做 tint plate——浅皮淡蓝瓷面、深皮深蓝绒面，柔影托起彩色图标 */
  ".gateMark{width:46px;height:46px;display:grid;place-items:center;border-radius:12px;background:color-mix(in srgb,#324DE2 9%,canvas);border:1px solid color-mix(in srgb,#324DE2 20%,canvas);box-shadow:0 2px 6px rgb(50 77 226 /.16),0 8px 20px -8px rgb(50 77 226 /.28)}",
  ".gateMark svg{display:block}",
  ".gate h3{font-size:16px;font-weight:650;margin:14px 0 0;letter-spacing:-.01em}",
  ".gate .intro{margin:6px 0 0;font-size:13.5px;line-height:1.55;color:color-mix(in srgb,currentColor 72%,transparent)}",
  ".gateStatus{display:flex;gap:6px;margin:14px 0 0;flex-wrap:wrap}",
  ".pill{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:500;padding:3px 10px;border-radius:999px;border:1px solid color-mix(in srgb,currentColor 12%,transparent);background:color-mix(in srgb,currentColor 4%,transparent)}",
  ".pill .dot{width:7px;height:7px;border-radius:50%}",
  ".pill .dot.ok{background:#2da44e}",
  ".pill .dot.miss{background:#d29922}",
  ".gate code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px;border:1px solid color-mix(in srgb,currentColor 16%,transparent);border-radius:5px;padding:1px 6px;background:color-mix(in srgb,currentColor 5%,transparent)}",
  ".gate a{color:inherit;text-underline-offset:2px}",
  /* 状态机 CTA：每个状态只有一个主行动按钮，窄屏整行可点 */
  ".gate .cta{width:100%;height:44px;margin:18px 0 0;padding:0 18px;font-weight:600;font-size:14.5px;border:none;border-radius:10px;background:canvastext;color:canvas;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
  ".gate .cta:hover:not(:disabled){background:color-mix(in srgb,canvastext 84%,canvas)}",
  ".gate .cta:disabled{opacity:.6}",
  ".gateCode{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:18px 0 0;padding:12px 16px;border-radius:10px;background:color-mix(in srgb,currentColor 5%,transparent);border:1px solid color-mix(in srgb,currentColor 14%,transparent)}",
  ".gateCode b{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:26px;font-weight:700;letter-spacing:.08em}",
  ".gateLink{display:block;margin:10px 0 0;font-size:13px;color:inherit;text-underline-offset:2px}",
  "@media (max-width:520px){.gate{padding:20px 16px 12px;border-radius:12px}.gate h3{font-size:15px}.gate .intro{font-size:13px}.gateStatus{margin-top:12px}.gateCode b{font-size:20px;letter-spacing:.05em}.gate .cta{height:46px;font-size:15px}}",
  /* 矮屏（手机竖屏主区）：收紧纵向节奏，让卡整体放得下、免滚动 */
  "@media (max-height:640px){.gateWrap{padding:12px}.gate{padding:16px 16px 10px}.gate h3{margin-top:10px;font-size:15px}.gate .intro{margin-top:4px}.gateStatus{margin-top:10px}.gate .cta{margin-top:12px;height:44px}.gate .note{margin-top:10px;padding-top:8px}}",
  ".gate .err{font-size:13px;line-height:1.5;display:none;margin:12px 0 0;padding:8px 12px;border-radius:8px;border:1px solid color-mix(in srgb,#d1242f 35%,transparent);background:color-mix(in srgb,#d1242f 9%,canvas)}",
  ".gate .note{margin:14px 0 0;padding:12px 0 0;border-top:1px solid color-mix(in srgb,currentColor 8%,transparent);font-size:12px;line-height:1.55;color:color-mix(in srgb,currentColor 68%,transparent)}",
  // ── 凭据卡（Task 9）：全面板登录 + 收活紧凑卡共用视觉（theme 自适应沿用 canvas/canvastext color-mix 语言）──
  ".gatePanel{width:min(560px,100%);max-width:100%;margin:auto;display:flex;flex-direction:column}",
  // box-sizing 只圈新卡片子树（shadow 内无全局重置，content-box 下 width:100%+padding 横向溢出——手机截图实录）
  ".gatePanel .gate,.gatePanel .gate *,.credCompact,.credCompact *{box-sizing:border-box}",
  ".brandRow{display:flex;align-items:center;gap:14px}",
  ".gateTitle{font-size:19px;font-weight:700;letter-spacing:-.01em;margin:0}",
  ".gatePanel .gate{width:100%;margin:26px 0 0;padding:22px 24px 18px}",
  ".gateFoot{margin-top:20px;padding:14px 2px 4px;border-top:1px solid color-mix(in srgb,currentColor 8%,transparent);font-size:12px;line-height:1.6;color:color-mix(in srgb,currentColor 68%,transparent)}",
  ".credHead{display:flex;align-items:center;gap:12px}",
  ".ghMark{width:38px;height:38px;flex:none;display:grid;place-items:center;border-radius:10px;color:inherit;background:color-mix(in srgb,currentColor 5%,transparent);border:1px solid color-mix(in srgb,currentColor 10%,transparent)}",
  ".ghMark svg{display:block}",
  ".credWho{flex:1;min-width:0}",
  ".credWho b{display:block;font-size:14px;font-weight:600}",
  ".credSub{margin-top:2px;font-size:12px;color:color-mix(in srgb,currentColor 68%,transparent)}",
  ".badge{flex:none;display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:500;padding:3px 10px;border-radius:999px;border:1px solid color-mix(in srgb,currentColor 12%,transparent);background:color-mix(in srgb,currentColor 4%,transparent)}",
  ".dot{width:7px;height:7px;border-radius:50%;flex:none}",
  ".dot.ok{background:#2da44e}",
  ".dot.warn{background:#d29922}",
  ".dot.err{background:#d1242f}",
  ".dot.wait{background:#d29922;animation:dot-breathe 1.6s ease-in-out infinite}",
  "@keyframes dot-breathe{50%{opacity:.35}}",
  "@media (prefers-reduced-motion:reduce){.dot.wait{animation:none}}",
  ".recheck{flex:none;padding:0;width:30px;height:30px;display:grid;place-items:center;border:1px solid color-mix(in srgb,currentColor 12%,transparent);border-radius:8px;background:transparent;color:inherit;cursor:pointer}",
  ".recheck svg{transition:transform 400ms cubic-bezier(.22,1,.36,1)}",
  "@media (prefers-reduced-motion:reduce){.recheck svg{transition:none}}",
  ".recheck:hover svg{transform:rotate(140deg)}",
  ".recheck:focus-visible{outline:2px solid color-mix(in srgb,#324DE2 60%,transparent);outline-offset:2px}",
  ".gates{margin-top:16px;display:flex;flex-direction:column;gap:9px}",
  ".gateRow{display:flex;align-items:center;gap:10px;min-height:24px;font-size:13px}",
  ".gateRow .gName{flex:none;font-weight:550}",
  ".gateRow .gSt{flex:1;min-width:0;color:color-mix(in srgb,currentColor 68%,transparent)}",
  ".gateRow .gSt.is-bad{color:color-mix(in srgb,#d1242f 85%,currentColor)}",
  ".kv{margin:18px 0 0;padding:14px 0 0;border-top:1px solid color-mix(in srgb,currentColor 8%,transparent);display:grid;grid-template-columns:64px 1fr;row-gap:10px;column-gap:12px;font-size:13px}",
  ".kv dt{color:color-mix(in srgb,currentColor 68%,transparent)}",
  ".kv dd{line-height:1.5;min-width:0;overflow-wrap:anywhere}",
  ".chips{display:inline-flex;gap:6px;flex-wrap:wrap;vertical-align:-2px}",
  ".chip{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11.5px;padding:1px 8px;border-radius:5px;border:1px solid color-mix(in srgb,currentColor 16%,transparent);background:color-mix(in srgb,currentColor 5%,transparent)}",
  // 作用域覆写（评审 N2 修正版）：全局 .chip(:30，数据面候选行) 冻结不动——.gate 子树内 scope chip 允许换行
  ".gate .chip{white-space:normal;display:inline-block;overflow-wrap:anywhere}",
  ".chip.is-miss{color:color-mix(in srgb,#d1242f 85%,currentColor);border-color:color-mix(in srgb,#d1242f 35%,transparent);background:color-mix(in srgb,#d1242f 9%,canvas)}",
  ".okFrag{color:color-mix(in srgb,#2da44e 80%,currentColor)}",
  ".switchLink{border:none;background:transparent;padding:2px 4px;cursor:pointer;font-size:12.5px;text-decoration:underline;text-underline-offset:2px;color:color-mix(in srgb,currentColor 68%,transparent)}",
  ".switchLink:hover{color:inherit}",
  ".switchLink:focus-visible{outline:2px solid color-mix(in srgb,#324DE2 60%,transparent);outline-offset:1px}",
  ".patForm{margin-top:18px;padding:14px 16px;border-radius:10px;border:1px dashed color-mix(in srgb,currentColor 20%,transparent);display:none;flex-direction:column;gap:10px}",
  ".patForm.open{display:flex}",
  ".patForm label{font-size:12.5px;font-weight:550}",
  ".patInput{width:100%;height:36px;padding:0 12px;font-size:13px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;border-radius:8px;border:1px solid color-mix(in srgb,currentColor 18%,transparent);background:color-mix(in srgb,currentColor 4%,canvas);color:inherit}",
  ".patInput::placeholder{color:color-mix(in srgb,currentColor 65%,transparent)}",
  ".patInput:focus-visible{outline:2px solid color-mix(in srgb,#324DE2 60%,transparent);outline-offset:1px}",
  // 眼标入框（2026-12-03 主人裁定）：PAT 显示/隐藏收进输入框右侧图标钮，撤独立全宽行
  ".patInputWrap{position:relative}",
  ".patInputWrap .patInput{padding-right:40px}",
  ".patEye{position:absolute;right:6px;top:50%;transform:translateY(-50%);width:28px;height:28px;display:inline-flex;align-items:center;justify-content:center;padding:0;border:none;background:transparent;cursor:pointer;border-radius:6px;color:color-mix(in srgb,currentColor 62%,transparent)}",
  ".patEye:hover{color:inherit}",
  ".patEye:focus-visible{outline:2px solid color-mix(in srgb,#324DE2 60%,transparent);outline-offset:1px}",
  ".patEye .i-off{display:none}",
  ".patEye.is-off .i-on{display:none}",
  ".patEye.is-off .i-off{display:inline}",
  ".patRow{display:flex;align-items:center;gap:12px}",
  ".patSave{height:40px;padding:0 16px;border:none;border-radius:8px;cursor:pointer;background:canvastext;color:canvas;font-size:13px;font-weight:600}",
  ".patSave:hover{background:color-mix(in srgb,canvastext 84%,canvas)}",
  ".patSave:focus-visible{outline:2px solid color-mix(in srgb,#324DE2 70%,transparent);outline-offset:2px}",
  ".patSave.is-danger{background:color-mix(in srgb,#d1242f 85%,currentColor);color:canvas}",
  ".patCancel{border:none;background:transparent;color:color-mix(in srgb,currentColor 68%,transparent);font-size:12.5px;cursor:pointer}",
  ".patCancel:hover{color:inherit}",
  ".patHint{font-size:12px;line-height:1.5;color:color-mix(in srgb,currentColor 68%,transparent)}",
  ".errForm{font-size:12.5px;line-height:1.5;margin:2px 0 0;padding:8px 12px;border-radius:8px;border:1px solid color-mix(in srgb,#d1242f 32%,transparent);background:color-mix(in srgb,#d1242f 8%,canvas)}",
  ".aux{margin-top:10px;display:flex;justify-content:flex-end;gap:4px;flex-wrap:wrap}",
  ".auxAct{border:none;background:transparent;cursor:pointer;font-size:12.5px;padding:4px 8px;border-radius:6px;color:color-mix(in srgb,currentColor 72%,transparent);text-underline-offset:2px}",
  ".auxAct:hover{color:inherit;background:color-mix(in srgb,currentColor 6%,transparent)}",
  ".auxAct:focus-visible{outline:2px solid color-mix(in srgb,#324DE2 60%,transparent);outline-offset:1px}",
  ".auxAct.is-danger{color:color-mix(in srgb,#d1242f 78%,currentColor);margin-left:8px}",
  ".warnBox{font-size:13px;line-height:1.5;margin-top:12px;padding:8px 12px;border-radius:8px;border:1px solid color-mix(in srgb,#d29922 40%,transparent);background:color-mix(in srgb,#d29922 10%,canvas)}",
  ".credCompact{display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:12.5px;padding:10px 12px;border-radius:10px;border:1px solid color-mix(in srgb,currentColor 10%,transparent);background:color-mix(in srgb,currentColor 3%,transparent)}",
  ".degradedBanner{margin:0 0 12px;padding:10px 14px;border-radius:10px;display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:13px;border:1px solid color-mix(in srgb,#d1242f 32%,transparent);background:color-mix(in srgb,#d1242f 8%,canvas)}",
  // ── 工作台统一可读表面（用户反馈：内容直接浮在宿主壁纸上不可读）——玻璃面板语言与登录卡一致 ──
  ".workSurface{box-sizing:border-box;display:flex;flex-direction:column;flex:1;min-height:0;margin:12px;padding:12px 16px 14px;border-radius:14px;background:color-mix(in srgb,canvas 90%,transparent);backdrop-filter:blur(12px);border:1px solid color-mix(in srgb,currentColor 10%,transparent);box-shadow:0 18px 40px -20px rgb(0 0 0/.35)}",
  ".degradedBanner.is-limited{border-color:color-mix(in srgb,#d29922 40%,transparent);background:color-mix(in srgb,#d29922 10%,canvas)}",
  ".bannerAct{border:1px solid color-mix(in srgb,currentColor 20%,transparent);border-radius:7px;background:transparent;color:inherit;font-size:12.5px;padding:4px 10px;cursor:pointer}",
  ".bannerAct:focus-visible{outline:2px solid color-mix(in srgb,#324DE2 60%,transparent);outline-offset:1px}",
  // ── 实话屏（§23 D80）：一次性知情确认卡 ──
  ".truthscreen{position:absolute;inset:0;z-index:80;display:flex;align-items:flex-start;justify-content:center;padding:18vh 12px 12px;background:color-mix(in srgb,canvas 55%,transparent)}",
  ".truthscreen [role=dialog]{width:min(420px,100%);display:flex;flex-direction:column;gap:12px;padding:20px;border-radius:14px;background:canvas;color:canvastext;border:1px solid color-mix(in srgb,currentColor 12%,transparent);box-shadow:0 32px 64px -24px rgb(0 0 0/.4),0 4px 16px rgb(0 0 0/.14)}",
  ".truthscreen h3{margin:0;font-size:15px}",
  ".truthbody{display:flex;flex-direction:column;gap:8px}",
  ".truthbody p{margin:0;font-size:13px;line-height:1.55;color:color-mix(in srgb,currentColor 78%,transparent)}",
  ".truthscreen .save{height:40px;border:none;border-radius:8px;background:canvastext;color:canvas;font-weight:600;cursor:pointer}",
  ".truthscreen .save:hover{background:color-mix(in srgb,canvastext 84%,canvas)}",
  // ── 设置面板（design-v2 §22 D72）：一屏一组折叠；标签列 + 控件列；箭头用边框画，不用字符 ──
  ".settingsoverlay{position:absolute;inset:0;z-index:70;display:flex;align-items:flex-start;justify-content:center;padding:10vh 12px 12px;overflow:auto;background:color-mix(in srgb,canvas 55%,transparent)}",
  ".settings,.settings *{box-sizing:border-box}",
  ".settings{width:min(440px,100%);max-height:84vh;overflow:auto;display:flex;flex-direction:column;gap:14px;padding:20px 20px 16px;border-radius:14px;background:canvas;color:canvastext;border:1px solid color-mix(in srgb,currentColor 12%,transparent);box-shadow:0 32px 64px -24px rgb(0 0 0/.4),0 4px 16px rgb(0 0 0/.14)}",
  ".settings:focus-visible{outline:none}",
  ".settings h3{margin:0;font-size:16px}",
  ".setgroup{display:flex;flex-direction:column;gap:10px}",
  ".setgroup>h4,.settings summary{font-size:12px;font-weight:600;letter-spacing:.02em;margin:0;color:color-mix(in srgb,currentColor 72%,transparent)}",
  ".settings details{border-top:1px solid color-mix(in srgb,currentColor 10%,transparent)}",
  ".settings summary{cursor:pointer;padding:12px 0;list-style:none;display:flex;align-items:center;gap:8px}",
  ".settings summary::-webkit-details-marker{display:none}",
  ".settings summary::before{content:'';width:6px;height:6px;border:solid currentColor;border-width:0 0 1.5px 1.5px;transform:rotate(-135deg);transition:transform var(--dshl-dur-1) var(--dshl-ease);opacity:.7}",
  ".settings details[open]>summary::before{transform:rotate(-45deg)}",
  "@media (prefers-reduced-motion:reduce){.settings summary::before{transition:none}}",
  ".setrow{display:grid;grid-template-columns:88px minmax(0,1fr);column-gap:12px;row-gap:4px;align-items:center}",
  ".setrow>label{font-size:13px}",
  ".settings select,.settings input[type=url],.settings input[type=number]{width:100%;min-height:36px;padding:4px 10px;border-radius:8px;border:1px solid color-mix(in srgb,currentColor 20%,transparent);background:color-mix(in srgb,currentColor 3%,canvas);color:inherit}",
  ".settings input[type=number]{width:112px}",
  ".settings .feishuprimary{height:32px;padding:0 14px;border:none;border-radius:8px;background:canvastext;color:canvas;font-weight:600;cursor:pointer}",
  ".settings .feishuprimary:hover:not(:disabled){background:color-mix(in srgb,canvastext 84%,canvas)}",
  ".feishumsg.iserr{color:color-mix(in srgb,#d1242f 85%,currentColor)}",
  // ── 开工菜单（主人草图 2026-12-03）：两枚同款描边按钮竖排 + 撤销右侧居中；按钮样式复用行内原生款 ──
  ".nxstartmenu{display:flex;gap:10px;align-items:stretch}",
  // stretch：撤销按钮高度=左列两枚按钮叠高（主人草图精修）
  ".nxstartcol{display:flex;flex-direction:column;gap:8px}",
  ".nxstartcol button{display:flex;align-items:center;gap:8px;text-align:left;white-space:nowrap}",
  ".nxoptt{width:4.8em;min-width:4.8em;text-align:right;flex:none;white-space:nowrap}",
  // 标题段定宽右对齐（宽度按「Agent做」不折行取值）：上下两行的 · 竖向对齐（主人定稿：Human In/On The Loop 保留在按钮上）
  ".nxdot{flex:none;color:color-mix(in srgb,currentColor 55%,transparent)}",
  ".settings select:focus-visible,.settings input:focus-visible{outline:2px solid color-mix(in srgb,#324DE2 60%,transparent);outline-offset:1px}",
  ".setsub,.sethint{font-size:12px;line-height:1.5;color:color-mix(in srgb,currentColor 68%,transparent);margin:0}",
  ".sethint{grid-column:2}",
  ".feishurow{display:flex;gap:6px;align-items:center;flex-wrap:wrap}",
  ".feishumsg{font-size:12px;color:color-mix(in srgb,currentColor 68%,transparent)}",
  ".settingserr{font-size:12px;display:none;color:color-mix(in srgb,#d1242f 85%,currentColor)}",
  ".settings .save{height:40px;border:none;border-radius:8px;background:canvastext;color:canvas;font-weight:600;cursor:pointer}",
  ".settings .save:hover:not(:disabled){background:color-mix(in srgb,canvastext 84%,canvas)}",
  ".settings .save:disabled{opacity:.6}",
  ".settings .save:focus-visible{outline:2px solid color-mix(in srgb,#324DE2 70%,transparent);outline-offset:2px}",
  // ── 窄屏/手机自适应（≤560px 主断点；≤380px 二级收紧）：冗余 padding 收敛、卡头换行、双方法竖排 ──
  ".credHead{display:flex;align-items:center;gap:12px;flex-wrap:wrap}",
  ".credWho{flex:1 1 160px;min-width:0}",
  "@media (max-width:560px){",
  ".gateWrap{padding:16px 12px}",
  ".gatePanel .gate{padding:18px 16px 14px;border-radius:12px}",
  ".brandRow{gap:11px}",
  ".gateTitle{font-size:17px}",
  ".credHead{gap:10px}",
  ".badge{margin-left:auto}",
  ".kv{grid-template-columns:56px 1fr;column-gap:10px;font-size:12.5px}",
  ".credCompact{font-size:12px;gap:8px}",
  "}",
  "@media (max-width:380px){",
  ".gateTitle{font-size:16px}",
  ".gatePanel .gate{padding:16px 14px 12px}",
  ".credHead{gap:9px}",
  ".ghMark{width:34px;height:34px}",
  "}",
  // ── 移动触控/窄视口适配层（2026-11-22 Mobile Touch UX；计划 docs/plans/2026-11-22-mobile-touch-ux-implementation-plan.md）──
  // 断点矩阵：fine+宽=桌面（零变化）；coarse+任意宽=触控层；≤560=布局层；平板(coarse+宽)拿触控层+P0 滚动。
  "@media (pointer:coarse){",
  "button,select{min-height:44px}",
  ".chip{min-height:44px}",
  "button:active:not(:disabled){opacity:.72}",
  ".row{min-height:48px}",
  "input,select{font-size:16px}",
  "input{min-height:36px;padding:8px 10px}",
  // 验收③：override 理由框等 31px→36（ux-accept 终判缺口）
  "*{touch-action:manipulation}",
  // P0（与宽度无关）：shadow host 被 React 内联 overflow:hidden 裁剪——!important 越权（评审 r9 实证）；
  // fine pointer 永不命中 coarse，桌面零风险。平板(coarse+宽)同样由此恢复可达。
  ":host{overflow-y:auto !important}",
  ".ux-chev{display:inline}",
  ".rowActive{background:color-mix(in srgb,currentColor 6%,transparent)}",
  ".patEye{width:44px;height:44px;right:0}",
  // PAT 眼标触控目标维持 44px（图标入框不豁免触达纪律）
  "}",
  "@media (max-width:560px){",
  // P0（手机）：同款滚动修复 + 底部行情悬浮胶囊避让（26px 实测 + 余量 30px；iOS 安全区 env 承担）
  ":host{overflow-y:auto !important;padding-bottom:calc(56px + env(safe-area-inset-bottom))}",
  "header button[data-short]{font-size:0;min-width:44px;text-align:center}",
  "header button[data-short]::after{content:attr(data-short);font-size:13px}",
  ".primary-actions{display:flex;flex-direction:column;gap:8px}",
  ".primary-actions button{width:100%;min-height:44px}",
  ".stage-chips{display:flex;gap:8px;overflow-x:auto}",
  ".stage-chips button{min-height:44px;flex:0 0 auto}",
  ".override-box{border:1px solid color-mix(in srgb,currentColor 14%,transparent);border-radius:8px;padding:6px 10px}",
  ".wtip{font-size:12px;opacity:.75}",
  ".autorun{display:flex;flex-direction:column;gap:6px;padding:8px 10px;margin:6px 0;border:1px solid color-mix(in srgb,currentColor 18%,transparent);border-radius:8px}",
  ".override-box summary{cursor:pointer;min-height:44px;display:flex;align-items:center}",
  ".ux-wide{display:none}",
  "}",
  ".ux-narrow{display:none}",
  ".ux-chev{display:none}",
  /* ── P1-1 键盘游标高亮（fine pointer 语义，不进 coarse 层）── */
  ".knav-cursor{background:color-mix(in srgb,currentColor 8%,transparent)}",
  /* ── P0-2 六态色标 token（小面积点，Host-Theme Rule 合规；唯一新固定色 #4493f8 = unread 蓝）── */
  ".stdot{width:8px;height:8px;border-radius:50%;flex:none}",
  ".st-running{background:#2da44e}",
  ".st-gating{background:#d29922}",
  ".st-unread{background:#4493f8}",
  ".st-failed{background:#d1242f}",
  ".st-done{background:color-mix(in srgb,currentColor 45%,transparent)}",
  ".st-idle{background:color-mix(in srgb,currentColor 22%,transparent)}",
  /* ── P0-6 清单行元数据脚注（标题按钮内第二行）── */
  ".rowmeta{display:block;font-size:11px;font-weight:400;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:color-mix(in srgb,currentColor 65%,transparent)}",
  ".rowmeta .says{font-size:12px;color:color-mix(in srgb,currentColor 85%,transparent)}",
  "@media (max-width:560px){.ux-narrow{display:flex;flex-direction:column;gap:8px}}"
].join("\n");
var el7 = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== void 0) n.textContent = text;
  return n;
};
function mountWorkbench(shadow, { getLang, build, extend, deps = {}, storage = null } = {}) {
  const a = deps?.api ?? api;
  let state = null;
  let authInfo = null;
  const compactOn = {
    verify: async () => {
      try {
        await api.verifyCredential();
      } catch {
      }
      await view.reload();
    },
    patSave: async (token) => {
      await api.putCredential(token);
      await view.reload();
    },
    deleteConfirmed: async (ghLogout) => {
      await api.deleteCredential(ghLogout);
      await view.reload();
    },
    connect: () => {
    },
    enter: () => {
    },
    install: () => {
    },
    cancelPat: () => {
    },
    cancelDelete: () => {
    },
    switchToDevice: () => {
    }
  };
  let compactVerifiedAt = 0;
  let reloadRunning = false;
  let reloadQueued = false;
  let error = null;
  let notice = null;
  let busy = false;
  let disposed = false;
  const filters = { type: "all", repo: "all", urgency: "all", stage: "all" };
  const expanded = /* @__PURE__ */ new Set();
  const foldOpen = {};
  let reading = null;
  let readFailed = false;
  let readMore = false;
  let batchMode = false;
  let moreOpen = false;
  let live = null;
  const announce = (msg) => {
    if (live && msg) live.textContent = msg;
  };
  const seenRuns = /* @__PURE__ */ new Set();
  const selectedKeys = /* @__PURE__ */ new Set();
  const batchForm = { open: false, validity: "medium", urgency: "P2", action: "hold", reason: "" };
  let rowEls = [];
  let surfaceEl = null;
  let cursorIndex = -1;
  let helpInstance = null;
  let paletteOpen = false;
  let paletteInstance = null;
  let peekOpen = false;
  let peekInstance = null;
  let credMount = null;
  const view = {};
  const select = (pairs, value, onChange, label) => {
    const s = el7("select");
    s.setAttribute("aria-label", label);
    for (const [v, text] of pairs) {
      const o = el7("option", null, text);
      o.value = v;
      s.append(o);
    }
    s.value = value;
    s.onchange = () => onChange(s.value);
    return s;
  };
  const btn3 = (text, onClick, disabled = false) => {
    const b = el7("button", null, text);
    b.type = "button";
    b.disabled = disabled;
    b.onclick = withPending(b, onClick);
    return b;
  };
  let prevMainEl = null;
  const paint = () => {
    if (disposed) return;
    const t = makeT(getLang());
    paletteOpen = false;
    paletteInstance = null;
    peekOpen = false;
    peekInstance = null;
    const savedScroll = prevMainEl ? prevMainEl.scrollTop ?? 0 : 0;
    const activeEl = shadow.activeElement ?? null;
    const navKey = activeEl && activeEl.dataset && activeEl.dataset.navKey || null;
    shadow.innerHTML = "";
    shadow.host.dataset.dshLBuild = build;
    const style = el7("style");
    style.textContent = CSS;
    if (!state) {
      shadow.append(style, el7("div", "empty", error ? t("errors.refreshFailed") + " (" + error + ")" : t("auth.loading")));
      return;
    }
    if (!state.auth?.account) {
      shadow.append(style);
      renderLoginGate(shadow, { t, status: authInfo, onConnected: () => view.reload() });
      return;
    }
    const header = el7("header");
    header.append(el7("h2", null, t("panelLabel")));
    badge.count = nextCount({ candidates: state?.candidates ?? [], runs: state?.runs ?? [] }).count;
    const refreshLbl = busy ? t("refreshing") : t("refresh");
    const refreshBtn = el7("button", null, refreshLbl);
    refreshBtn.type = "button";
    refreshBtn.setAttribute("aria-label", refreshLbl);
    refreshBtn.dataset.short = refreshLbl.slice(0, 1);
    refreshBtn.disabled = busy;
    refreshBtn.onclick = () => view.refresh();
    header.append(refreshBtn);
    extend?.header?.(header, { t, state, view });
    const account = state?.auth?.login || state?.auth?.account;
    if (account) {
      const credChip = state?.auth?.credential ?? {};
      const limChip = credChip.rateLimitedUntil && new Date(credChip.rateLimitedUntil) > /* @__PURE__ */ new Date();
      const who = el7("span", "chip", t("auth.connected") + " " + account);
      if (credChip.configured) {
        const d = el7("span", "dot " + (credChip.healthy === false ? "err" : limChip ? "warn" : "ok"));
        d.style.marginRight = "5px";
        d.style.verticalAlign = "middle";
        who.prepend(d);
      }
      who.title = t("auth.logoutHint");
      header.append(who);
      const out = el7("button", null, t("auth.logout"));
      out.type = "button";
      out.setAttribute("aria-label", t("auth.logout"));
      out.dataset.short = t("auth.logout").slice(0, 1);
      out.onclick = async () => {
        out.disabled = true;
        try {
          await api.logout();
        } catch (e) {
          console.warn("[dsh-l]", e);
        }
        await view.reload();
      };
      header.append(out);
    }
    const last = state?.snapshots?.lastIngestAt;
    header.append(el7("span", "meta", t("meta.lastRefreshAt") + ": " + (last ? new Date(last).toLocaleString(getLang()) : "\u2014")));
    extend?.strip?.(null, { t, state });
    const bar = el7("div", "bar");
    const repos = [...new Set((state?.candidates ?? []).map((c) => c.repo))].sort();
    const facets = facetCounts(state?.candidates ?? []);
    const total = (state?.candidates ?? []).length;
    for (const [val, label, count] of [["all", t("filters.all"), total], ["issue", t("filters.issues"), facets.type.issue ?? 0], ["pull", t("filters.pullRequests"), facets.type.pull ?? 0]]) {
      const chipBtn = el7("button", "chip typechip" + (filters.type === val ? " is-active" : ""), label + " (" + count + ")");
      chipBtn.type = "button";
      chipBtn.setAttribute("aria-pressed", String(filters.type === val));
      chipBtn.onclick = () => {
        filters.type = val;
        paint();
      };
      bar.append(chipBtn);
    }
    const hp = state?.health ?? null;
    if (hp) bar.append(el7("span", "loopstats", t("stats.delivered") + " " + hp.delivered + " \xB7 " + t("stats.unattended") + " " + hp.unattended));
    const stagePairs = [["all", t("filters.all")], ...["inbox", "triaged", "gating", "building", "shipped", "closed"].map((s) => [s, t("groups." + s) + " (" + (facets.stage[s] ?? 0) + ")"])];
    bar.append(
      select([["all", t("filters.repo")], ...repos.map((r) => [r, r + " (" + (facets.repo[r] ?? 0) + ")"])], filters.repo, (v) => {
        filters.repo = v;
        paint();
      }, t("filters.repo"))
    );
    const moreFilter = el7("details", "morefilter");
    moreFilter.append(el7("summary", null, t("filters.more")));
    const moreFilterBody = el7("div", "morefilter-body");
    moreFilterBody.append(
      select(stagePairs, filters.stage, (v) => {
        filters.stage = v;
        paint();
      }, t("filters.stage")),
      select([["all", t("filters.urgency")], ...["P0", "P1", "P2", "P3"].map((u) => [u, t("urgency." + u) + " (" + (facets.urgency[u] ?? 0) + ")"])], filters.urgency, (v) => {
        filters.urgency = v;
        paint();
      }, t("filters.urgency"))
    );
    const batchBtn = el7("button", "chip batchtoggle" + (batchMode ? " is-active" : ""), t("batch2.more"));
    batchBtn.type = "button";
    batchBtn.setAttribute("aria-pressed", String(batchMode));
    batchBtn.onclick = () => {
      batchMode = !batchMode;
      if (!batchMode) selectedKeys.clear();
      paint();
    };
    moreFilterBody.append(batchBtn);
    moreFilter.append(moreFilterBody);
    moreFilter.open = moreOpen;
    moreFilter.ontoggle = () => {
      moreOpen = moreFilter.open;
    };
    bar.append(moreFilter);
    extend?.bar?.(bar, { t, state, filters, view });
    const pins = loadPins(storage);
    const filtersActiveNow = filters.type !== "all" || filters.repo !== "all" || filters.urgency !== "all" || filters.stage !== "all";
    const pinLabel = (f) => {
      const parts = [];
      if (f.type !== "all") parts.push(f.type === "issue" ? t("filters.issues") : t("filters.pullRequests"));
      if (f.repo !== "all") parts.push(f.repo);
      if (f.urgency !== "all") parts.push(t("urgency." + f.urgency));
      if (f.stage !== "all") parts.push(t("groups." + f.stage));
      return parts.join(" \xB7 ") || "\u2014";
    };
    const savePinBtn = el7("button", "chip pinsave", t("filters.saveCurrent"));
    savePinBtn.type = "button";
    savePinBtn.disabled = !filtersActiveNow;
    savePinBtn.title = t("filters.saveCurrent");
    savePinBtn.onclick = () => {
      const next = [...loadPins(storage), { id: makePinId(), label: pinLabel(filters), filters: { ...filters } }];
      savePins(storage, next);
      paint();
    };
    bar.append(savePinBtn);
    if (pins.length > 0) {
      const pinWrap = el7("span", "pinrow");
      pinWrap.setAttribute("aria-label", t("filters.pins"));
      for (const p of pins) {
        const chipBtn = el7("button", "chip pinchip" + (JSON.stringify(filters) === JSON.stringify(p.filters) ? " is-active" : ""), p.label);
        chipBtn.type = "button";
        chipBtn.onclick = () => {
          Object.assign(filters, p.filters);
          paint();
        };
        pinWrap.append(chipBtn);
        const rm = el7("button", "chip pinrm", t("filters.pinRemove"));
        rm.type = "button";
        rm.setAttribute("aria-label", t("filters.pinRemove"));
        rm.onclick = () => {
          savePins(storage, loadPins(storage).filter((x) => x.id !== p.id));
          paint();
        };
        pinWrap.append(rm);
      }
      bar.append(pinWrap);
    }
    const main = el7("main");
    const intake = el7("section", "intake");
    intake.append(el7("h3", null, t("sections.intake")));
    const credH = state?.auth?.credential ?? {};
    const limNow = credH.rateLimitedUntil && new Date(credH.rateLimitedUntil) > /* @__PURE__ */ new Date();
    if (credH.configured && (credH.healthy === false || limNow)) {
      const banner = el7("div", "degradedBanner" + (credH.healthy === false ? "" : " is-limited"));
      banner.append(el7("span", "", credH.healthy === false ? t("cred.bannerUnhealthy") : t("cred.bannerLimited")));
      const fix = el7("button", "bannerAct", t("cred.bannerRecheck"));
      fix.type = "button";
      fix.onclick = async () => {
        fix.disabled = true;
        try {
          await api.verifyCredential();
        } catch {
        }
        await view.reload();
      };
      banner.append(fix);
      intake.append(banner);
    }
    {
      const credS6 = authInfo?.credential ?? {};
      const vMs = credS6.verifiedAt ? Date.parse(credS6.verifiedAt) : NaN;
      if (authInfo?.gates?.credentialOk && Number.isFinite(vMs) && Date.now() - vMs > VERIFY_TTL_MS2 && Date.now() - compactVerifiedAt > VERIFY_TTL_MS2) {
        compactVerifiedAt = Date.now();
        api.verifyCredential(true).then(() => view.reload()).catch(() => {
        });
      }
    }
    const credNow = authInfo?.credential ?? {};
    const limitedNow = credNow.rateLimitedUntil && new Date(credNow.rateLimitedUntil) > /* @__PURE__ */ new Date();
    const deviceBusy = ["pending", "authorizing"].includes(authInfo?.device?.phase);
    credMount = el7("div");
    if (authInfo?.gates?.credentialOk !== true || limitedNow || deviceBusy) {
      intake.append(credMount);
      renderConnectionCard(credMount, { t, status: authInfo, mode: "compact", on: compactOn });
    }
    const intakeChips = el7("div", "chips");
    const watchRepos = state?.watch?.repos ?? [];
    const perRepo = state?.snapshots?.perRepo ?? {};
    let issueCount = 0;
    let pullCount = 0;
    for (const r of Object.values(perRepo)) {
      issueCount += r.issues ?? 0;
      pullCount += r.pulls ?? 0;
    }
    intakeChips.append(
      el7("span", "chip", watchRepos.length + " " + t("intake.repos")),
      el7("span", "chip", "Issue " + issueCount),
      el7("span", "chip", "PR " + pullCount)
    );
    if (watchRepos.length === 0) intakeChips.append(el7("span", "chip muted", t("intake.none")));
    extend?.intake?.(intakeChips, { t, state, view });
    intake.append(intakeChips);
    const triage = el7("section", "triage");
    triage.append(bar);
    if (selectedKeys.size > 0) {
      const batchBar = el7("div", "batchbar");
      batchBar.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:8px 0 0";
      batchBar.append(el7("span", "chip", t("batch.selected").replace("{n}", String(selectedKeys.size))));
      const batchGo = async (fn) => {
        const keys = [...selectedKeys];
        if (keys.length === 0) return;
        const results = await Promise.allSettled(keys.map((k) => fn(k)));
        let ok = 0;
        const failedKeys = [];
        results.forEach((res, i) => {
          if (res.status === "fulfilled") {
            ok++;
            selectedKeys.delete(keys[i]);
          } else failedKeys.push(keys[i]);
        });
        if (failedKeys.length === 0) {
          notice = null;
          batchForm.reason = "";
          batchForm.open = false;
          await view.reload();
        } else {
          notice = t("batch.done").replace("{ok}", String(ok)).replace("{fail}", String(failedKeys.length));
          paint();
        }
      };
      batchBar.append(btn3(t("batch2.hold"), () => batchGo((k) => {
        const c = (state?.candidates ?? []).find((x) => x.key === k);
        return a.stage(k, "held", "watch:" + (c?.meta?.comments ?? 0));
      })));
      batchBar.append(btn3(t("batch2.drop"), () => batchGo((k) => a.stage(k, "closed", ""))));
      batchBar.append(btn3(t("batch.override"), () => {
        batchForm.open = !batchForm.open;
        paint();
      }));
      if (batchForm.open) {
        const form = el7("div", "batchform");
        form.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:4px 0 0";
        const v = select([["high", t("validity.high")], ["medium", t("validity.medium")], ["low", t("validity.low")]], batchForm.validity, (val) => {
          batchForm.validity = val;
        }, t("batch.formValidity"));
        const u = select([["P0", t("urgency.P0")], ["P1", t("urgency.P1")], ["P2", t("urgency.P2")], ["P3", t("urgency.P3")]], batchForm.urgency, (val) => {
          batchForm.urgency = val;
        }, t("batch.formUrgency"));
        const actSel = select([["start", t("recommendedActions.start")], ["feedback", t("recommendedActions.feedback")], ["close", t("recommendedActions.close")], ["hold", t("recommendedActions.hold")]], batchForm.action, (val) => {
          batchForm.action = val;
        }, t("batch.formAction"));
        const reason = el7("input", "batchreason");
        reason.placeholder = t("batch.reasonPlaceholder");
        reason.value = batchForm.reason;
        reason.oninput = () => {
          batchForm.reason = reason.value;
        };
        form.append(v, u, actSel, reason);
        form.append(btn3(t("actions.override"), () => batchGo((k) => a.override({ key: k, validity: v.value, urgency: u.value, action: actSel.value, reason: reason.value, lang: getLang() }))));
        batchBar.append(form);
      }
      batchBar.append(btn3(t("batch2.exit"), () => {
        batchMode = false;
        selectedKeys.clear();
        batchForm.open = false;
        paint();
      }));
      triage.append(batchBar);
    }
    if (error) triage.append(el7("div", "error", t("errors.refreshFailed") + " (" + error + ")"));
    if (notice) triage.append(el7("div", "error", notice));
    if (reading) triage.append(el7("div", "readline", t("read.doing").replace("{n}", String(reading.count))));
    if (readFailed) {
      const failLine = el7("div", "readline readline-fail");
      failLine.append(el7("span", null, t("read.failed")));
      const retryBtn = el7("button", null, t("read.retry"));
      retryBtn.type = "button";
      retryBtn.onclick = runRead;
      failLine.append(retryBtn);
      triage.append(failLine);
    } else if (!reading && readMore && triageRemaining(state?.candidates ?? []) > 0) {
      const moreLine = el7("div", "readline");
      const moreBtn = el7("button", null, t("read.more"));
      moreBtn.type = "button";
      moreBtn.onclick = runRead;
      moreLine.append(moreBtn);
      triage.append(moreLine);
    }
    const candidatesAll = state?.candidates ?? [];
    const neverRead = candidatesAll.length > 0 && candidatesAll.every((c) => !c.triage);
    if (neverRead && !reading) triage.append(el7("div", "introline", t("intro.neverRead")));
    const list = filterCandidates(candidatesAll, filters);
    if (list.length === 0) {
      const filtersActive = filters.type !== "all" || filters.repo !== "all" || filters.urgency !== "all" || filters.stage !== "all";
      const emptyBox = el7("div", "empty");
      if (filtersActive) {
        emptyBox.append(el7("span", null, t("emptyStates.filtered")));
        const clearBtn = el7("button", null, t("emptyStates.clearFilters"));
        clearBtn.type = "button";
        clearBtn.onclick = () => {
          filters.type = "all";
          filters.repo = "all";
          filters.urgency = "all";
          filters.stage = "all";
          paint();
        };
        emptyBox.append(clearBtn);
        triage.append(emptyBox);
      } else if ((state?.watch?.repos ?? []).length === 0) {
        emptyBox.append(el7("span", null, t("emptyStates.noWatch")));
        const pickBtn = el7("button", null, t("emptyStates.pickRepos"));
        pickBtn.type = "button";
        pickBtn.onclick = () => openRepoPicker(shadow, { t, current: state?.watch?.repos ?? [], onSaved: () => view.refresh() });
        emptyBox.append(pickBtn);
        triage.append(emptyBox);
      } else if (!neverRead) {
        emptyBox.append(el7("span", null, t("emptyStates.allDone")));
        const againBtn = el7("button", null, t("refresh"));
        againBtn.type = "button";
        againBtn.onclick = () => view.refresh();
        emptyBox.append(againBtn);
        triage.append(emptyBox);
      }
    } else {
      const runs = state?.runs ?? [];
      renderNextList(triage, nextGroups({ candidates: list, runs }), {
        t,
        foldOpen,
        row: (item) => ({
          expanded: expanded.has(item.candidate.key),
          onToggle: (key) => {
            if (expanded.has(key)) expanded.delete(key);
            else {
              expanded.add(key);
              if (item.run && ["succeeded", "failed", "cancelled"].includes(item.run.status)) seenRuns.add(item.run.id);
            }
            paint();
          },
          run: item.run,
          seen: seenRuns.has(item.candidate.currentRunId),
          selectable: batchMode && item.kind === "decide",
          selected: selectedKeys.has(item.candidate.key),
          onToggleSelect: (key) => {
            if (selectedKeys.has(key)) selectedKeys.delete(key);
            else selectedKeys.add(key);
            paint();
          }
        }),
        detail: (item) => (detailEl) => nextDetail(detailEl, item, {
          t,
          lang: getLang(),
          view,
          api: a,
          runs,
          announce,
          templates: state?.workflow?.templates ?? [],
          rowActions: extend?.rowActions ? (detail, cand) => extend.rowActions(detail, cand, { t, view, lang: getLang() }) : void 0,
          openWorkSession: extend?.openWorkSession,
          // 「等你定」的展开区要用的（A1 第二批）：档位与目录记忆、执行目录前缀、监看仓清单（判重名）、开工与换目录两个钩子。
          settings: state?.settings ?? {},
          paths: state?.paths ?? {},
          repos: state?.watch?.repos ?? [],
          startWork: extend?.startWork,
          pickDir: extend?.pickDir,
          showTruthScreen: extend?.showTruthScreen,
          // §23 D80：实话屏（「它做」首次一次性知情确认）
          nowMs: Date.now()
        }),
        decorate: (rowEl, item) => decorateNextRow(rowEl, item, { t, view, api: a, nowMs: Date.now(), announce })
      });
    }
    main.append(intake, triage);
    const surface = el7("div", "workSurface");
    live = el7("div", "liveregion");
    live.setAttribute("role", "status");
    live.setAttribute("aria-live", "polite");
    live.style.cssText = "position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)";
    surface.append(header, main, live);
    shadow.append(style, surface);
    let navIdx = 0;
    const assignNavKeys = (node) => {
      for (const c of node.children ?? []) {
        const tag = String(c.tagName).toUpperCase();
        if (tag === "BUTTON" || tag === "SELECT" || tag === "INPUT" || tag === "TEXTAREA") c.dataset.navKey ??= "n" + navIdx++;
        assignNavKeys(c);
      }
    };
    assignNavKeys(surface);
    prevMainEl = main;
    if (savedScroll) main.scrollTop = savedScroll;
    if (navKey) {
      const findByNavKey = (node) => {
        for (const c of node.children ?? []) {
          if (c.dataset && c.dataset.navKey === navKey) return c;
          const hit = findByNavKey(c);
          if (hit) return hit;
        }
        return null;
      };
      findByNavKey(surface)?.focus?.();
    }
    rowEls = [];
    const collectRows = (node) => {
      for (const c of node.children ?? []) {
        if (c.classList?.contains?.("row")) rowEls.push(c);
        collectRows(c);
      }
    };
    collectRows(surface);
    surfaceEl = surface;
    if (cursorIndex >= rowEls.length) cursorIndex = rowEls.length - 1;
  };
  view.reload = async () => {
    if (reloadRunning) {
      reloadQueued = true;
      return;
    }
    reloadRunning = true;
    try {
      do {
        reloadQueued = false;
        const [s, au] = await Promise.allSettled([a.state(), a.auth()]);
        if (s.status === "fulfilled") {
          state = s.value;
          error = null;
        } else {
          error = s.reason?.message ?? String(s.reason);
        }
        authInfo = au.status === "fulfilled" ? au.value : null;
        paint();
      } while (reloadQueued);
    } finally {
      reloadRunning = false;
    }
  };
  const readBatch = async () => {
    const keys = pickTriageBatch(state?.candidates ?? [], filters);
    reading = { count: keys.length };
    readFailed = false;
    readMore = false;
    paint();
    try {
      if (keys.length > 0) {
        const r = await a.triage(keys, getLang());
        readMore = (r?.updated?.length ?? 0) > 0;
      }
    } catch (e) {
      readFailed = true;
      console.warn("[dsh-l] auto-triage failed:", e);
    }
    reading = null;
  };
  const runRead = async () => {
    if (busy) return;
    busy = true;
    try {
      await readBatch();
    } finally {
      busy = false;
    }
    await view.reload();
  };
  view.triageInbox = runRead;
  view.refresh = async () => {
    if (busy) return;
    busy = true;
    paint();
    try {
      const r = await a.refresh();
      notice = r.authenticated === false ? makeT(getLang())("errors.noToken") : null;
      if (r.authenticated !== false && pickTriageBatch(state?.candidates ?? [], filters).length > 0) await readBatch();
      else readMore = false;
    } catch (e) {
      error = e.message;
    }
    busy = false;
    await view.reload();
  };
  view.relabel = paint;
  const showPeekAt = (i) => {
    const key = rowEls[i]?.dataset?.key;
    const cand = (state?.candidates ?? []).find((c) => c.key === key);
    if (!cand) return;
    if (paletteOpen) {
      paletteInstance?.close?.();
      paletteOpen = false;
      paletteInstance = null;
    }
    peekInstance?.close?.();
    peekInstance = renderPeek(surfaceEl ?? shadow, { t: makeT(getLang()), candidate: cand, onClose: () => {
      peekOpen = false;
      peekInstance = null;
    } });
    peekOpen = true;
  };
  const highlightCursor = () => {
    for (const r2 of rowEls) r2.classList?.remove?.("knav-cursor");
    const r = rowEls[cursorIndex];
    if (r) {
      r.classList?.add?.("knav-cursor");
      r.scrollIntoView?.({ block: "nearest" });
    }
  };
  const keyHandler = createKeyHandler({
    getCursor: () => cursorIndex,
    setCursor: (i) => {
      cursorIndex = i;
      highlightCursor();
      if (peekOpen) showPeekAt(cursorIndex);
    },
    // P2-6：j/k 联动 Peek 跟随
    getRowCount: () => rowEls.length,
    rowAction: (i) => {
      const title = rowEls[i]?.children?.find((c) => String(c.className) === "title");
      title?.onclick?.();
    },
    rowSelect: (i) => {
      if (!batchMode) return;
      const chk = rowEls[i]?.children?.find((c) => c.getAttribute?.("role") === "checkbox");
      chk?.onclick?.();
    },
    onPeek: (i) => showPeekAt(i),
    onHelp: () => {
      if (helpInstance) {
        helpInstance.close();
        helpInstance = null;
      } else {
        helpInstance = openHelp(surfaceEl ?? shadow, makeT(getLang()));
      }
    },
    // P1-1：? toggle（rev-impl-p1 S5 防叠开）
    escape: () => {
      if (peekInstance) {
        peekInstance.close();
        peekInstance = null;
        peekOpen = false;
        return;
      }
      if (paletteOpen) {
        paletteInstance?.close?.();
        paletteOpen = false;
        paletteInstance = null;
        return;
      }
      helpInstance?.close?.();
      helpInstance = null;
    }
  });
  const keyHandlerGuarded = (e) => {
    if (disposed) return;
    if (e && (e.ctrlKey || e.metaKey) && String(e.key ?? "").toLowerCase() === "k") {
      e.preventDefault?.();
      if (peekOpen) {
        peekInstance?.close?.();
        peekOpen = false;
        peekInstance = null;
      }
      if (paletteOpen) {
        paletteInstance?.close?.();
        paletteOpen = false;
        paletteInstance = null;
      } else {
        paletteInstance = openPalette(surfaceEl ?? shadow, { t: makeT(getLang()), actions: paletteActions(), onClose: () => {
          paletteOpen = false;
          paletteInstance = null;
        } });
        paletteOpen = true;
      }
      return;
    }
    keyHandler(e);
  };
  const paletteActions = () => [
    { id: "refresh", label: makeT(getLang())("refresh"), run: () => view.refresh() },
    { id: "help", label: makeT(getLang())("kbd.title"), run: () => {
      helpInstance = openHelp(surfaceEl ?? shadow, makeT(getLang()));
    } }
  ];
  shadow.addEventListener?.("keydown", keyHandlerGuarded);
  view.dispose = () => {
    disposed = true;
    shadow.removeEventListener?.("keydown", keyHandlerGuarded);
    shadow.innerHTML = "";
  };
  view.state = () => state;
  view.shadow = shadow;
  paint();
  view.reload();
  return view;
}

// src/client/components/runDetail.mjs
var el8 = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== void 0) n.textContent = text;
  return n;
};
var DOT_CLASS = { running: "st-running", waiting: "st-gating", succeeded: "st-done", failed: "st-failed", cancelled: "st-idle", pending: "st-idle", ready: "st-idle", skipped: "st-idle" };
function nodeStatusLabel(status, t) {
  switch (status) {
    case "running":
      return t("run.status.running");
    case "waiting":
      return t("run.status.waiting");
    case "succeeded":
      return t("run.status.succeeded");
    case "failed":
      return t("run.status.failed");
    case "cancelled":
      return t("run.status.cancelled");
    case "pending":
      return t("nodeState.pending");
    case "ready":
      return t("nodeState.ready");
    case "skipped":
      return t("nodeState.skipped");
    default:
      return status;
  }
}
function renderRunDetail2(container, { t, run, deps = {} } = {}) {
  let tab = "nodes";
  const paint = () => {
    container.innerHTML = "";
    const wrap = el8("div", "rundetail");
    wrap.style.cssText = "display:flex;flex-direction:column;gap:6px;border:1px dashed color-mix(in srgb,currentColor 14%,transparent);border-radius:8px;padding:8px;margin-top:4px";
    const tabs = el8("div", "rvtabs");
    tabs.style.cssText = "display:flex;gap:6px";
    const mkTab = (id, label) => {
      const b = el8("button", "rvtab" + (tab === id ? " is-active" : ""), label);
      b.type = "button";
      if (tab === id) b.style.cssText = "font-weight:700;border-bottom:2px solid currentColor;border-radius:0";
      b.onclick = () => {
        tab = id;
        paint();
      };
      return b;
    };
    tabs.append(mkTab("nodes", t("run.tabNodes")), mkTab("history", t("run.tabHistory")));
    const hasArtifacts = (run.nodeStatuses ?? []).some((n) => (n.artifacts ?? []).length > 0);
    const artTab = mkTab("artifacts", t("run.tabArtifacts"));
    if (!hasArtifacts) {
      artTab.disabled = true;
      artTab.title = t("run.emptyArtifacts");
    }
    tabs.append(artTab);
    wrap.append(tabs);
    if (tab === "nodes") {
      const list = el8("div", "rvnodes");
      for (const n of run.nodeStatuses ?? []) {
        const row2 = el8("div", "rvnode");
        row2.style.cssText = "display:flex;gap:6px;align-items:center;flex-wrap:wrap";
        row2.append(el8("span", "stdot " + (DOT_CLASS[n.status] ?? "st-idle")));
        row2.append(el8("span", "rvnname", n.name ?? n.id));
        row2.append(el8("span", "chip", nodeStatusLabel(n.status, t)));
        if (n.error) {
          const e = el8("span", "chip", n.error);
          e.style.color = "color-mix(in srgb,#d1242f 85%,currentColor)";
          row2.append(e);
        }
        list.append(row2);
      }
      wrap.append(list);
    } else if (tab === "artifacts" && hasArtifacts) {
      const list = el8("div", "rvarts");
      for (const n of run.nodeStatuses ?? []) {
        if (!(n.artifacts ?? []).length) continue;
        const row2 = el8("div", "rvart");
        row2.append(el8("b", "rvartname", n.name ?? n.id));
        for (const a of n.artifacts) {
          const line2 = document.createElement("pre");
          line2.className = "rvartline";
          line2.style.cssText = "margin:2px 0 0;white-space:pre-wrap;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11.5px;opacity:.85";
          line2.textContent = a;
          row2.append(line2);
        }
        list.append(row2);
      }
      wrap.append(list);
    } else {
      const hist = [...run.history ?? []].reverse();
      if (hist.length === 0) {
        wrap.append(el8("div", "rvhistempty", t("run.emptyHistory")));
      } else {
        const list = el8("div", "rvhist");
        for (const h2 of hist) {
          const row2 = el8("div", "rvhrow");
          row2.style.cssText = "display:flex;gap:8px;align-items:baseline;flex-wrap:wrap";
          const at = el8("span", "rvhat", h2.at ?? "");
          at.style.cssText = "opacity:.6;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11px";
          row2.append(at);
          row2.append(el8("span", "chip", h2.event ?? ""));
          if (h2.detail) {
            const dd = el8("span", "rvhdetail", h2.detail);
            dd.style.cssText = "opacity:.75;font-size:12px";
            row2.append(dd);
          }
          list.append(row2);
        }
        wrap.append(list);
      }
    }
    container.append(wrap);
  };
  paint();
  return { setTab: (id) => {
    tab = id;
    paint();
  } };
}

// src/client/components/actions.mjs
function openSettings(shadow, { t, current = {}, onSaved, deps = {} } = {}) {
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
    if (heading) {
      const h2 = document.createElement("h4");
      h2.textContent = heading;
      s.append(h2);
    }
    return s;
  };
  const row2 = (labelText, control, hint = null, id = null) => {
    const r = document.createElement("div");
    r.className = "setrow";
    const l = document.createElement("label");
    l.textContent = labelText;
    if (id) {
      l.htmlFor = id;
      control.id = id;
    }
    r.append(l, control);
    if (hint) {
      const h2 = document.createElement("p");
      h2.className = "sethint";
      h2.textContent = hint;
      r.append(h2);
    }
    return r;
  };
  dialog.append(title);
  const notify = group(t("settings2.notifyTitle"));
  const notifyHint = document.createElement("p");
  notifyHint.className = "setsub";
  notifyHint.textContent = current.webhookConfigured ? t("feishu.configured") : t("feishu.hint");
  notify.append(notifyHint);
  const feishuInput = document.createElement("input");
  feishuInput.className = "feishuinput";
  feishuInput.type = "url";
  feishuInput.placeholder = current.webhookConfigured ? t("feishu.placeholderConfigured") : "https://open.feishu.cn/open-apis/bot/v2/hook/\u2026";
  feishuInput.setAttribute("aria-label", t("feishu.url"));
  const feishuMsg = document.createElement("span");
  feishuMsg.className = "feishumsg";
  const feishuCheck = () => {
    const v = feishuInput.value.trim();
    const PREFIX = "https://open.feishu.cn/open-apis/bot/v2/hook/";
    if (!v) return t("feishu.needUrl");
    if (!v.startsWith(PREFIX) || !v.slice(PREFIX.length).trim()) return t("feishu.badPrefix");
    return null;
  };
  const feishuSave = async () => {
    await a.putFeishuWebhook(feishuInput.value.trim());
    feishuMsg.textContent = t("feishu.saveOk");
    feishuMsg.classList.remove("iserr");
  };
  const feishuFail = (m) => {
    feishuMsg.textContent = m;
    feishuMsg.classList.add("iserr");
  };
  const feishuRow = document.createElement("div");
  feishuRow.className = "feishurow";
  const feishuSaveBtn = btn2(t("feishu.save"), async () => {
    feishuMsg.textContent = "";
    feishuMsg.classList.remove("iserr");
    const bad = feishuCheck();
    if (bad) {
      feishuFail(bad);
      return;
    }
    try {
      await feishuSave();
    } catch (e) {
      feishuFail(e.message);
    }
  });
  feishuSaveBtn.className = "feishuprimary";
  feishuRow.append(
    feishuSaveBtn,
    btn2(t("feishu.test"), async () => {
      feishuMsg.textContent = "";
      feishuMsg.classList.remove("iserr");
      if (!feishuInput.value.trim() && current.webhookConfigured) {
        try {
          const r = await a.feishuTest();
          feishuMsg.textContent = r.sent ? t("feishu.testOk") : t("feishu.testFail");
        } catch (e) {
          feishuFail(e.message);
        }
        return;
      }
      const bad = feishuCheck();
      if (bad) {
        feishuFail(bad);
        return;
      }
      try {
        await feishuSave();
      } catch (e) {
        feishuFail(e.message);
        return;
      }
      try {
        const r = await a.feishuTest();
        feishuMsg.textContent = r.sent ? t("feishu.testOk") : t("feishu.testFail");
      } catch (e) {
        feishuFail(e.message);
      }
    }),
    feishuMsg
  );
  notify.append(feishuInput, feishuRow);
  dialog.append(notify);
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
  const valueOf = (sel3) => sel3 ? sel3.provider + "\n" + sel3.model : "";
  const makeModelSelect = (ariaLabel, initial) => {
    const s = document.createElement("select");
    s.setAttribute("aria-label", ariaLabel);
    const fill = (providers, hostDefault) => {
      s.innerHTML = "";
      const follow = document.createElement("option");
      follow.value = "";
      follow.textContent = t("settings.followDefault") + "\uFF08" + (hostDefault ? hostDefault.provider + " / " + hostDefault.model : "\u2014") + "\uFF09";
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
  const modelObj = makeModelSelect(t("settings2.workTitle") + " \xB7 " + t("settings2.labelModel"), current.workSessionModel ?? null);
  const presetSel = document.createElement("select");
  presetSel.setAttribute("aria-label", t("settings2.workTitle") + " \xB7 " + t("settings2.labelPreset"));
  const fillPresets = (presets, currentPreset) => {
    presetSel.innerHTML = "";
    const follow = document.createElement("option");
    follow.value = "";
    follow.textContent = t("settings.followDefault");
    presetSel.append(follow);
    for (const p of presets) {
      const o = document.createElement("option");
      o.value = p;
      o.textContent = p;
      presetSel.append(o);
    }
    if (currentPreset && !presets.includes(currentPreset)) {
      const o = document.createElement("option");
      o.value = currentPreset;
      o.textContent = currentPreset + " " + t("settings.notInCatalog");
      presetSel.append(o);
    }
    presetSel.value = currentPreset ?? "";
  };
  fillPresets([], current.workSessionPreset ?? null);
  const policySel = sel2([
    ["", t("settings.followDefault")],
    ["ask", t("settings.policyAsk")],
    ["never", t("settings.policyNever")]
  ], current.workSessionApprovalPolicy ?? "");
  policySel.setAttribute("aria-label", t("settings2.workTitle") + " \xB7 " + t("settings2.labelPolicy"));
  work.append(
    row2(t("settings2.labelModel"), modelObj.select, null, "dshl-work-model"),
    row2(t("settings2.labelPreset"), presetSel, null, "dshl-work-preset"),
    row2(t("settings2.labelPolicy"), policySel, t("settings2.policyHint"), "dshl-work-policy")
  );
  more.append(work);
  const auto = group(t("settings2.autoTitle"));
  const concInput = document.createElement("input");
  concInput.type = "number";
  concInput.min = "1";
  concInput.max = "5";
  concInput.value = String(current.engineConcurrency ?? 2);
  auto.append(row2(t("settings2.concurrent"), concInput, t("settings2.concurrentHint"), "dshl-work-concurrent"));
  more.append(auto);
  dialog.append(more, err);
  const save = document.createElement("button");
  save.type = "button";
  save.className = "save";
  save.textContent = t("settings.save");
  save.onclick = async () => {
    save.disabled = true;
    err.style.display = "none";
    try {
      const patch = workSessionSettingsPatch(current, { workModelValue: modelObj.select.value, workPreset: presetSel.value, workPolicy: policySel.value, engineConcurrency: concInput.value === "" ? void 0 : Number(concInput.value) });
      if (patch.workSessionApprovalPolicy === "never" && (current.workSessionApprovalPolicy ?? null) !== "never") {
        if (!window.confirm(t("settings.policyNeverConfirm"))) {
          save.disabled = false;
          return;
        }
      }
      await a.putSettings(patch);
      overlay.remove();
      onSaved?.();
    } catch (e) {
      err.textContent = e.message;
      err.style.display = "block";
    } finally {
      save.disabled = false;
    }
  };
  dialog.append(save);
  overlay.append(dialog);
  shadow.append(overlay);
  overlay.onclick = (e) => {
    if (e.target === overlay) close();
  };
  overlay.onkeydown = (e) => {
    if (e.key === "Escape") close();
  };
  a.models().then((r) => {
    modelObj.fill(r.providers, r.hostDefault);
    fillPresets(r.presets ?? [], current.workSessionPreset ?? null);
  }).catch(() => {
  });
  dialog.focus();
}
var btn2 = (text, onClick, disabled = false) => {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = text;
  b.disabled = disabled;
  b.onclick = withPending(b, onClick);
  return b;
};
var sel2 = (pairs, value) => {
  const s = document.createElement("select");
  for (const [v, text] of pairs) {
    const o = document.createElement("option");
    o.value = v;
    o.textContent = text;
    s.append(o);
  }
  s.value = value;
  return s;
};
var row = () => {
  const d = document.createElement("div");
  d.style.cssText = "display:flex;gap:6px;flex-wrap:wrap;align-items:center";
  return d;
};
var copy2 = (obj) => navigator.clipboard?.writeText(JSON.stringify(obj, null, 2)).catch(() => {
});
function pickWorkspace(shadow, { t, candidate, ui = {}, status = async () => ({ exists: false, isRepo: false, dirty: false, branch: null, workspaceTitle: null }), confirm = (msg) => Boolean(globalThis.confirm?.(msg)), defaultDir = null, note: initialNote = null } = {}) {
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
    sub.textContent = candidate.repo + "#" + candidate.number + " \xB7 " + (candidate.title ?? "");
    const note = document.createElement("div");
    note.style.cssText = "font-size:12.5px;display:none";
    const appears = document.createElement("div");
    appears.className = "wtip";
    appears.style.display = "none";
    const hints = document.createElement("div");
    const localLine = document.createElement("div");
    localLine.className = "wtip";
    const managedLine = document.createElement("div");
    managedLine.className = "wtip";
    managedLine.textContent = t("work.appearsManaged");
    hints.append(localLine, managedLine);
    let done = false;
    const finish = (v) => {
      if (done) return;
      done = true;
      overlay.remove();
      resolve(v);
    };
    let currentButtons = [];
    const setButtons = (...bs) => {
      for (const b of currentButtons) b.remove();
      currentButtons = bs;
      dialog.append(...bs);
    };
    const showMain = () => {
      note.style.display = "none";
      appears.style.display = "none";
      setButtons(
        btn2(t("work.pickLocal"), () => finish(null)),
        btn2(t("work.pickManaged"), () => finish("managed")),
        btn2(t("work.pickCancel"), () => finish(void 0))
      );
    };
    overlay.onclick = (e) => {
      if (e && e.target === overlay) finish(void 0);
    };
    dialog.append(title, sub, hints, note, appears);
    if (initialNote) {
      note.textContent = initialNote;
      note.style.display = "block";
    }
    overlay.append(dialog);
    shadow.append(overlay);
    showMain();
    Promise.resolve().then(() => defaultDir?.(candidate.repo)).then((r) => {
      if (done) return;
      localLine.textContent = r?.exists ? t("work.appearsDefault").replace("{dir}", r.cwd).replace("{where}", r.workspaceTitle ?? t("work.ungrouped")) : t("work.pickLocalFailed");
    }).catch(() => {
      if (!done) localLine.textContent = t("work.pickLocalFailed");
    });
  });
}
async function startWork(candidate, { t, view, lang, api: api2, pickDirectory, state, pick }) {
  const opts = { t, candidate, ui: { pickDirectory }, status: (cwd) => api2.workspaceStatus(cwd), defaultDir: (repo) => api2.workDefaultDir(repo) };
  const another = candidate.stage === "building" && Boolean(candidate.currentRunId);
  const fire = (where) => where === "managed" ? api2.workStart(candidate.key, null, another, lang, "managed") : api2.workStart(candidate.key, where, another, lang);
  if (pick !== void 0) return fire(pick);
  const remembered = state?.settings?.workDirs?.[candidate.repo];
  if (remembered === "managed") return fire("managed");
  if (typeof remembered === "string" && remembered) {
    try {
      return await fire(remembered);
    } catch (e) {
      if (String(e?.message ?? e) !== "workspace-not-found") throw e;
      const again = await pickWorkspace(view.shadow, { ...opts, note: t("work.dirGone") });
      return again === void 0 ? void 0 : fire(again);
    }
  }
  const chosen = await pickWorkspace(view.shadow, opts);
  return chosen === void 0 ? void 0 : fire(chosen);
}
function installActions({ getLang, openWorkSession = () => false, pickDirectory = null, sessionsFeed = null, deps = {} } = {}) {
  const a = deps.api ?? api;
  let lastRuns = [];
  let lastState = null;
  return {
    // Task 12：会话板块 hooks——openWorkSession（导航）、sessionsFeed（sessions.list 投影）、startAnother（另开）。
    openWorkSession,
    sessionsFeed: () => sessionsFeed ? sessionsFeed() : [],
    // 新清单「开始 │ 我来做」的入口（A1 第二批）：与 rowActions 的「开工」同一条路径；api 与目录记忆取这里的 seam 与 strip 钩子记下的 state。
    startWork: (candidate, opts) => startWork(candidate, { api: a, pickDirectory, state: lastState, ...opts }),
    // 实话屏（§23 D80/D90）：首次点「它做」的一次性知情确认；「知道了」写 agentTruthAcked 并返回 true。
    showTruthScreen: async (view2) => {
      const t = makeT(getLang());
      const shadow = (view2 ?? {}).shadow;
      const overlay = document.createElement("div");
      overlay.className = "truthscreen";
      const card = document.createElement("div");
      card.setAttribute("role", "dialog");
      card.setAttribute("aria-label", t("it.truth.title"));
      card.tabIndex = -1;
      const h2 = document.createElement("h3");
      h2.textContent = t("it.truth.title");
      const body = document.createElement("div");
      body.className = "truthbody";
      for (const key of ["it.truth.l1", "it.truth.l2", "it.truth.l3"]) {
        const pEl = document.createElement("p");
        pEl.textContent = t(key);
        body.append(pEl);
      }
      const okB = btn2(t("it.truth.ok"), async () => {
        try {
          await a.putSettings({ agentTruthAcked: true });
        } catch {
        }
        close();
        done(true);
      });
      okB.className = "save";
      const close = () => overlay.remove();
      let done;
      const finished = new Promise((res) => {
        done = res;
      });
      card.append(h2, body, okB);
      overlay.append(card);
      overlay.onclick = (e) => {
        if (e.target === overlay) {
          close();
          done(false);
        }
      };
      (shadow ?? document).append ? (shadow ?? document).append(overlay) : null;
      card.focus();
      return finished;
    },
    // 新清单目录行的「换个目录」（A1 第二批）：直接弹选择器，无视记忆。
    pickDir: (candidate, opts) => pickWorkspace(opts.view.shadow, { t: opts.t, candidate, ui: { pickDirectory }, status: (cwd) => api.workspaceStatus(cwd), defaultDir: (repo) => a.workDefaultDir(repo) }),
    // 无目录不发起（不得回退到本地检出）；有目录照常另开。
    startAnother: async (key, cwd, t) => {
      if (!cwd) return null;
      const r = await a.workStart(key, cwd, true, getLang());
      if (r?.ok) return null;
      const tt = t ?? makeT(getLang());
      const head = tt("sessions.anotherFailed");
      const human = errorText(r?.error, tt);
      return human ? head + "\uFF1A" + human : head + " (" + String(r?.error ?? "unknown") + ")";
    },
    header(header, { t, state, view }) {
      const b = btn2(t("settings.title"), () => openSettings(view.shadow, { t, current: { ...state?.settings ?? {}, webhookConfigured: state?.webhookConfigured ?? false }, onSaved: () => view.reload(), deps: { api: a } }));
      b.setAttribute("aria-label", t("settings.title"));
      b.dataset.short = t("settings.title").slice(0, 1);
      header.append(b);
    },
    // 收活板块的仓源管理入口：勾选/取消监看仓在对话框内完成，保存后立即刷新摄取。
    intake(container, { t, state, view }) {
      container.append(btn2(t("watchedRepos"), () => openRepoPicker(view.shadow, { t, current: state?.watch?.repos ?? [], onSaved: () => view.refresh() })));
    },
    // A-6 之后顶部管线删了；这个钩子只剩数据源一件事：paint 时 workbench 把 state 交过来，rowActions 的 runBlock 与
    // startWork 的目录记忆从这里取。钩子名与签名不动（既有用例靠它喂 lastRuns / lastState），container 收下不用。
    strip(container, { state } = {}) {
      lastRuns = state?.runs ?? [];
      lastState = state ?? null;
    },
    bar(bar, { t, state, filters, view }) {
      const keys = pickTriageBatch(state?.candidates ?? [], filters);
      bar.append(btn2(t("actions.triageBatch") + " (" + keys.length + ")", () => view.triageInbox(), keys.length === 0));
    },
    rowActions(detail, c, { t, view, lang }) {
      const errLine = document.createElement("small");
      errLine.className = "rowerr";
      errLine.style.cssText = "color:color-mix(in srgb,#d1242f 85%,currentColor);font-size:12px";
      errLine.style.display = "none";
      detail.prepend(errLine);
      const go = async (fn) => {
        try {
          await fn();
          errLine.textContent = "";
          errLine.style.display = "none";
          await view.reload();
        } catch (e) {
          errLine.textContent = errorText(e, t) ?? t("errors.actionFailed") + " (" + (e?.message ?? e) + ")";
          errLine.style.display = "block";
        }
      };
      const tr = c.triage ?? { validity: "medium", urgency: "P2", action: "hold", reason: "" };
      const v = sel2(["high", "medium", "low"].map((x) => [x, t("validity." + x)]), tr.validity);
      const u = sel2(["P0", "P1", "P2", "P3"].map((x) => [x, t("urgency." + x)]), tr.urgency);
      const actSel = sel2(["start", "feedback", "close", "hold"].map((x) => [x, t("recommendedActions." + x)]), tr.action);
      const reason = document.createElement("input");
      reason.value = tr.reason ?? "";
      reason.placeholder = t("actions.reason");
      const override = row();
      override.className += " ux-wide";
      override.append(v, u, actSel, reason, btn2(t("actions.override"), () => go(() => a.override({ key: c.key, validity: v.value, urgency: u.value, action: actSel.value, reason: reason.value, lang }))));
      const stages = row();
      stages.className += " ux-wide";
      for (const s of ["triaged", "gating", "held", "closed"]) {
        const label = s === "held" ? t("recommendedActions.hold") : t("groups." + s);
        stages.append(btn2(t("actions.moveTo") + " " + label, () => go(() => a.stage(c.key, s, "")), c.stage === s));
      }
      const runInfo = runBlock(c, lastRuns);
      const workChip = (target, text, warn = false) => {
        const chip2 = document.createElement("span");
        chip2.className = "chip";
        chip2.style.opacity = warn ? "1" : ".8";
        if (warn) chip2.style.color = "color-mix(in srgb,#d1242f 85%,currentColor)";
        chip2.textContent = text;
        target.append(chip2);
      };
      const mkOpen = (target) => btn2(t("work.openBtn"), () => {
        if (!openWorkSession(c.work.sessionId)) workChip(target, t("work.openPending"));
      });
      const pickOpts = (extra = {}) => ({ t, candidate: c, ui: { pickDirectory }, status: (cwd) => api.workspaceStatus(cwd), defaultDir: (repo) => a.workDefaultDir(repo), ...extra });
      const startIn = (target, pick) => async () => {
        const r = await startWork(c, { t, view, lang, api: a, pickDirectory, state: lastState, pick });
        if (r?.ok && r.sessionId) {
          if (!r.reused && !openWorkSession(r.sessionId)) workChip(target, t("work.openPending"));
        } else if (r?.error) {
          const failedOpen = errorText(r.error, t);
          workChip(target, failedOpen ? t("work.startFailed") + "\uFF1A" + failedOpen : t("work.startFailed") + " (" + r.error + ")", true);
        }
      };
      const mkStart = (target) => btn2(t("work.startBtn"), () => go(() => startIn(target)()));
      const startDirTip = () => {
        const remembered = lastState?.settings?.workDirs?.[c.repo];
        const tip = document.createElement("span");
        tip.className = "wtip";
        tip.textContent = remembered === "managed" ? t("work.dirManaged") : typeof remembered === "string" && remembered ? t("work.dirMemory").replace("{dir}", remembered) : t("work.dirFirst");
        return tip;
      };
      const workRow = row();
      workRow.className += " ux-wide";
      if (c.work?.sessionId) workRow.append(mkOpen(workRow));
      const runAlive = Boolean(runInfo && ["running", "waiting"].includes(runInfo.status));
      const retryReady = Boolean(c.currentRunId) && c.stage === "building" && !c.work;
      const freshReady = startable(c) && !c.work?.sessionId && !runAlive;
      const canStart = !c.work?.sessionId && !runAlive && (freshReady || retryReady);
      if (canStart) {
        workRow.append(mkStart(workRow));
        workRow.append(startDirTip());
      }
      if (workRow.children.length > 0) detail.append(workRow);
      const rememberedDir = lastState?.settings?.workDirs?.[c.repo];
      const anotherDir = typeof rememberedDir === "string" && rememberedDir && rememberedDir !== "managed" ? rememberedDir : null;
      const canAnother = Boolean(anotherDir) && (Boolean(c.work?.sessionId) || runAlive);
      if (canStart || canAnother || c.work?.sessionId) {
        const more = document.createElement("details");
        more.className = "override-box";
        const moreSum = document.createElement("summary");
        moreSum.textContent = t("actions.more");
        more.append(moreSum);
        if (canStart) more.append(btn2(t("work.changeDir"), () => go(async () => {
          const chosen = await pickWorkspace(view.shadow, pickOpts());
          if (chosen !== void 0) await startIn(more, chosen)();
        })));
        if (c.work?.sessionId) {
          more.append(btn2(t("work.endSession"), () => go(async () => {
            await a.workEnd(c.key);
          })));
        }
        if (canAnother) {
          more.append(btn2(t("sessions.another"), () => go(async () => {
            const r = await a.workStart(c.key, anotherDir, true, lang);
            if (r?.ok && r.sessionId) {
              if (!r.reused && !openWorkSession(r.sessionId)) workChip(more, t("work.openPending"));
            } else if (r?.error) {
              const failedAnother = errorText(r.error, t);
              workChip(more, failedAnother ? t("work.startFailed") + "\uFF1A" + failedAnother : t("work.startFailed") + " (" + r.error + ")", true);
            }
          })));
        }
        detail.append(more);
      }
      const uxNarrow = document.createElement("div");
      uxNarrow.className = "ux-narrow";
      const uxPrimary = row();
      uxPrimary.className = "primary-actions";
      if (["inbox", "held", "closed", "shipped"].includes(c.stage)) {
        uxPrimary.append(btn2(t("actions.moveTo") + " " + t("groups.gating"), () => go(() => a.stage(c.key, "gating", ""))));
      }
      if (c.work?.sessionId) uxPrimary.append(mkOpen(uxPrimary));
      if (canStart) {
        uxPrimary.append(mkStart(uxPrimary));
        uxPrimary.append(startDirTip());
      }
      if (c.taskPackage) uxPrimary.append(btn2(t("actions.copyPackage"), () => copy2(c.taskPackage)));
      const uxChips = row();
      uxChips.className = "stage-chips";
      for (const s of ["triaged", "gating", "held", "closed"]) {
        const label = s === "held" ? t("recommendedActions.hold") : t("groups." + s);
        uxChips.append(btn2(t("actions.moveTo") + " " + label, () => go(() => a.stage(c.key, s, "")), c.stage === s));
      }
      const details = document.createElement("details");
      details.className = "override-box";
      const sum = document.createElement("summary");
      sum.textContent = t("actions.overrideGroup");
      details.append(sum);
      const uxOverride = row();
      const v2 = sel2(["high", "medium", "low"].map((x) => [x, t("validity." + x)]), tr.validity);
      const u2 = sel2(["P0", "P1", "P2", "P3"].map((x) => [x, t("urgency." + x)]), tr.urgency);
      const a2 = sel2(["start", "feedback", "close", "hold"].map((x) => [x, t("recommendedActions." + x)]), tr.action);
      const reason2 = document.createElement("input");
      reason2.value = tr.reason ?? "";
      reason2.placeholder = t("actions.reason");
      uxOverride.append(v2, u2, a2, reason2, btn2(t("actions.override"), () => go(() => a.override({ key: c.key, validity: v2.value, urgency: u2.value, action: a2.value, reason: reason2.value, lang }))));
      details.append(uxOverride);
      uxNarrow.append(uxPrimary, uxChips, details);
      detail.append(uxNarrow);
      if (runInfo) {
        const runRow = row();
        const st = document.createElement("span");
        st.className = "chip";
        st.textContent = t("run.status." + runInfo.status) + ((runInfo.currentNodeIds ?? []).length ? " \xB7 " + runInfo.currentNodeIds.join("/") : "");
        runRow.append(st);
        const runsOf = lastRuns.filter((r) => r.candidateKey === c.key).sort((x, y) => x.id < y.id ? 1 : -1);
        const seenSessions = /* @__PURE__ */ new Set();
        for (const s of runsOf.flatMap((r) => r.sessions ?? [])) {
          if (!s?.sessionId || seenSessions.has(s.sessionId)) continue;
          seenSessions.add(s.sessionId);
          runRow.append(btn2(t("sessions.open") + " \xB7 " + (s.nodeName ?? s.nodeId), () => {
            if (!openWorkSession(s.sessionId)) workChip(runRow, t("sessions.badgeMissing"));
          }));
        }
        if (runInfo.status === "running" && (runInfo.currentNodeIds ?? []).length === 0) {
          const cl = document.createElement("span");
          cl.className = "chip";
          cl.style.opacity = ".7";
          cl.textContent = t("run.workspaceCloning");
          runRow.append(cl);
        }
        if (runInfo.error) {
          const err = document.createElement("span");
          err.className = "chip";
          err.style.color = "color-mix(in srgb,#d1242f 85%,currentColor)";
          err.textContent = errorText(runInfo.error, t) ?? runInfo.error;
          runRow.append(err);
        }
        runRow.append(
          btn2(t("actions.retryRun"), () => go(() => a.runRetry(runInfo.id)), runInfo.status !== "failed"),
          // M7/§18.3：数据源扩 cancelled（retryNode 已支持——M2 R1-9）；failedNodeIds 沿 M2 产出评审问题 1
          btn2(t("actions.cancelRun"), () => go(() => a.runCancel(runInfo.id, "user")), !(runInfo.status === "running" || runInfo.status === "waiting"))
        );
        const detailWrap = document.createElement("div");
        detailWrap.style.display = "none";
        runRow.append(btn2(t("run.detail"), () => {
          const open = detailWrap.style.display !== "none";
          detailWrap.style.display = open ? "none" : "";
          if (!open && detailWrap.children.length === 0) renderRunDetail2(detailWrap, { t, run: runInfo });
        }));
        detail.append(runRow);
        detail.append(detailWrap);
      }
      const hint = document.createElement("small");
      hint.textContent = t("gateV1Hint");
      detail.append(override, stages, hint);
    }
  };
}

// src/client/index.mjs
installKeyboardPrototypeShim();
var React = require("react");
var h = React.createElement;
var BUILD = true ? "dsh-l-build:1ab3e7634c39" : "dev";
var PANEL_KEY = "dsh-l.workbench";
var name = "dsh-l";
var isPlugin = true;
var inject = ["slots", "uiWorkspace", "sessions"];
function PanelIcon(props) {
  const s = props && props.size || 18;
  return h(
    "svg",
    { width: s, height: s, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" },
    h("path", { d: "M12 12c-2-2.7-3.6-4-5.5-4a4 4 0 0 0 0 8c1.9 0 3.5-1.3 5.5-4zm0 0c2 2.7 3.6 4 5.5 4a4 4 0 0 0 0-8c-1.9 0-3.5 1.3-5.5 4z" })
  );
}
function apply(ctx) {
  const lang = createLangSource(ctx);
  const label = () => {
    const base = makeT(lang.get())("panelLabel");
    return badge.count > 0 ? makeT(lang.get())("badge.pending").replace("{n}", String(badge.count)) + " \xB7 " + base : base;
  };
  const openWorkSession = (sessionId) => {
    try {
      const ids = ctx.sessions?.list?.getSnapshot?.()?.ids;
      if (Array.isArray(ids) && ids.includes(sessionId)) {
        ctx.uiWorkspace.openSession(sessionId);
        return true;
      }
    } catch (e) {
      console.warn("[dsh-l] openSession guard:", e);
    }
    return false;
  };
  function WorkbenchPanel() {
    const ref = React.useRef(null);
    React.useEffect(() => {
      const host = ref.current;
      if (!host) return void 0;
      const shadow = host.shadowRoot ?? host.attachShadow({ mode: "open" });
      const view = mountWorkbench(shadow, { getLang: lang.get, build: BUILD, extend: installActions({
        getLang: lang.get,
        openWorkSession,
        // pickDirectory 不再接线：web profile 宿主无目录浏览能力（uiWorkspace 仅 openSession），选择器「选择目录」按钮已整体退役
        // （主人裁定 2026-12-03：直接拿掉）。未来宿主实现该能力后，从 git 历史恢复接线与按钮（installActions 形参保留为休眠接缝）。
        sessionsFeed: () => {
          try {
            const snap = ctx.sessions.list.getSnapshot();
            const ids = snap?.ids ?? [];
            const byId = snap?.byId ?? {};
            return ids.map((id) => byId?.[id] ?? { id });
          } catch (e) {
            console.warn("[dsh-l] sessionsFeed:", e);
            return [];
          }
        }
      }) });
      const off = bindNoticeLang(lang, { write: (l) => api.putSettings({ noticeLang: l }).catch(() => {
      }), onChange: () => view.relabel() });
      return () => {
        off();
        view.dispose();
      };
    }, []);
    return h("div", { ref, style: { width: "100%", height: "100%", overflow: "hidden", position: "relative" } });
  }
  ctx.slots.inject("sidebar.panellist", () => ctx.slots.register({ name: "sidebar.panellist", id: PANEL_KEY, order: 30, label }, PanelIcon));
  ctx.slots.inject("main", () => ctx.slots.register({ name: "main", key: PANEL_KEY }, WorkbenchPanel));
}

		return module.exports;
	}
});
/* dsh-l-build:dsh-l-build:1ab3e7634c39 */
