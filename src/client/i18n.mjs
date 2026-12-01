import { zhCN } from "./locale/zh-CN.mjs";
import { en } from "./locale/en.mjs";

const flatten = (d, p = "") =>
  Object.fromEntries(Object.entries(d).flatMap(([k, v]) =>
    typeof v === "string" ? [[p + k, v]] : Object.entries(flatten(v, p + k + "."))));
const TABLES = { "zh-CN": flatten(zhCN), en: flatten(en) };

export function normalizeLang(value) {
  return typeof value === "string" && /^en\b/i.test(value) ? "en" : "zh-CN";
}

export function makeT(lang) {
  const table = TABLES[lang] ?? TABLES["zh-CN"];
  return (key) => table[key] ?? key;
}

// guizang lib/client.js:36-43 同款：locale 服务在则跟随快照与 locale/change，缺席时浏览器语言兜底。
export function createLangSource(ctx, nav = globalThis.navigator) {
  let lang = normalizeLang(nav?.language);
  const subscribers = new Set();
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
    subscribe(fn) { subscribers.add(fn); return () => subscribers.delete(fn); },
  };
}

// C Task 8（design-v2 §21 C-6，评审 P-29）：通知语言跟随界面语言。
// write 在首挂时写一次当前语言（订阅回调只在变化时触发——浏览器已英文的新用户否则永远中文通知），此后每次变化再写；onChange 只在变化时回调（重贴标签用）。
export function bindNoticeLang(lang, { write, onChange = () => {} } = {}) {
  write(lang.get());
  return lang.subscribe((l) => { onChange(l); write(l); });
}
