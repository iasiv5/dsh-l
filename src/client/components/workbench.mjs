import { makeT } from "../i18n.mjs";
import { filterCandidates, nextGroups, nextCount, facetCounts, loadPins, savePins, makePinId, pickTriageBatch, triageRemaining } from "../logic.mjs";
import { api } from "../api.mjs";
import { badge } from "../badge.mjs";
import { renderNextList, nextDetail, decorateNextRow } from "./nextRows.mjs";
import { openRepoPicker } from "./repoPicker.mjs";
import { renderLoginGate } from "./loginGate.mjs";
import { renderConnectionCard } from "./connectionCard.mjs";

const VERIFY_TTL_MS = 30 * 60 * 1000;   // R2Q3/S6：compact 挂载静默校验节流窗（与 loginGate 同值）
import { withPending } from "./uiFeedback.mjs";
import { createKeyHandler, openHelp } from "./keynav.mjs";
import { openPalette } from "./commandPalette.mjs";
import { renderPeek } from "./peek.mjs";

const CSS = [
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
  ".nxgroup>.row:last-child,.nxfold>.row:last-child{border-bottom:none}",   /* 组尾行不压下一组的带 */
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
  "@media (prefers-reduced-motion:reduce){:host{--dshl-dur-1:0s;--dshl-dur-2:0s}.gate.success-turn{animation:none}.dot.wait{animation:none}}",   // P1-8/B2：token 置 0s 全对账（计划红①）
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
  ".nxstartmenu{display:flex;gap:10px;align-items:stretch}",   // stretch：撤销按钮高度=左列两枚按钮叠高（主人草图精修）
  ".nxstartcol{display:flex;flex-direction:column;gap:8px}",
  ".nxstartcol button{display:flex;align-items:center;gap:8px;text-align:left;white-space:nowrap}",
  ".nxoptt{width:4.8em;min-width:4.8em;text-align:right;flex:none;white-space:nowrap}",   // 标题段定宽右对齐（宽度按「Agent做」不折行取值）：上下两行的 · 竖向对齐（主人定稿：Human In/On The Loop 保留在按钮上）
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
    "input{min-height:36px;padding:8px 10px}",   // 验收③：override 理由框等 31px→36（ux-accept 终判缺口）
    "*{touch-action:manipulation}",
    // P0（与宽度无关）：shadow host 被 React 内联 overflow:hidden 裁剪——!important 越权（评审 r9 实证）；
    // fine pointer 永不命中 coarse，桌面零风险。平板(coarse+宽)同样由此恢复可达。
    ":host{overflow-y:auto !important}",
    ".ux-chev{display:inline}",
    ".rowActive{background:color-mix(in srgb,currentColor 6%,transparent)}",
    ".patEye{width:44px;height:44px;right:0}",   // PAT 眼标触控目标维持 44px（图标入框不豁免触达纪律）
  "}",
  "@media (max-width:560px){",
    // P0（手机）：同款滚动修复 + 底部行情悬浮胶囊避让（26px 实测 + 余量 30px；iOS 安全区 env 承担）
    ":host{overflow-y:auto !important;padding-bottom:calc(56px + env(safe-area-inset-bottom))}",
    "header button[data-short]{font-size:0;min-width:44px;text-align:center}",
    'header button[data-short]::after{content:attr(data-short);font-size:13px}',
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
  "@media (max-width:560px){.ux-narrow{display:flex;flex-direction:column;gap:8px}}",

].join("\n");

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
};

export function mountWorkbench(shadow, { getLang, build, extend, deps = {}, storage = null } = {}) {
  const a = deps?.api ?? api;   // deps seam（计划 §3-10）：mount 自身的 state/auth/workSessions/refresh 可注入桩
  let state = null;
  let authInfo = null;
  // 紧凑卡 UI 态由卡内管理（连接卡句柄化重构：开关零 DOM 重建）；服务动作经 compactOn 抛错给卡呈现。
  const compactOn = {
    verify: async () => { try { await api.verifyCredential(); } catch {} await view.reload(); },
    patSave: async (token) => {
      await api.putCredential(token);   // 失败抛错 → 卡内 errForm 呈现（评审问题 3 纪律延续），成功才 reload
      await view.reload();
    },
    deleteConfirmed: async (ghLogout) => {
      await api.deleteCredential(ghLogout);
      await view.reload();
    },
    connect: () => {}, enter: () => {}, install: () => {},
    cancelPat: () => {}, cancelDelete: () => {}, switchToDevice: () => {},
  };
  let compactVerifiedAt = 0;    // 评审 S6：compact 挂载的 TTL 静默校验节流（Task 10「Task 9 同款」）
  let reloadRunning = false;    // view.reload 并发合并（用户报告回归钉：连点换令牌/删除时的 paint 重入 churn）
  let reloadQueued = false;
  let error = null;
  let notice = null;
  let busy = false;
  let disposed = false;
  const filters = { type: "all", repo: "all", urgency: "all", stage: "all" };   // P1-3：stage 维度
  const expanded = new Set();
  const foldOpen = {};   // 新清单折叠行（做完了 / 先不做的）的开合：paint 全量重建后保留；内存态，不进 store
  let reading = null;     // 自动读进行中：{ count }（design-v2 §21 补充 A-1/A-2）
  let readFailed = false; // 上一次自动读失败：清单顶部「它没读成，稍后再试」+ 重试
  let readMore = false;   // 上一次自动读有进展、inbox 还有没读的 → 「再读 10 条」；空响应当作读完了（P-53）
  let batchMode = false;  // 批量模式（design-v2 §21 补充 A-4）：默认关；开了只有等你定的行出勾选框，x 键才生效
  let moreOpen = false;   // 「更多筛选」折叠的开合（D7）：paint 全量重建后保留
  let live = null;         // 朗读区（design-v2 §21 补充 A-7）：paint 重建，announce 经闭包写当前那一个
  const announce = (msg) => { if (live && msg) live.textContent = msg; };
  const seenRuns = new Set();   // P0-2 unread 语义：展开过终态 run 的行记已读（内存态，页面刷新归零——有意取舍）
  const selectedKeys = new Set();   // P1-7 多选集合
  const batchForm = { open: false, validity: "medium", urgency: "P2", action: "hold", reason: "" };   // P1-7 批量推翻共享表单（P2 Task 1：闭包态，跨 paint 保留草稿）
  let rowEls = [];   // P1-1：可视清单行元素（paint 收集，j/k 游标用）
  let surfaceEl = null;   // P1-1：帮助浮层锚点（paint 更新）
  let cursorIndex = -1;   // P1-1 游标态（keynav 持方为调用方）
  let helpInstance = null;
  let paletteOpen = false;   // P2-1 ⌘K 面板开启态（paint 重置为关——S5）
  let paletteInstance = null;
  let peekOpen = false;   // P2 Task 3 Peek 开启态（与 palette 互斥，S5）
  let peekInstance = null;
  let credMount = null;   // 紧凑连接卡挂载点（原隐式全局：产物非严格加载侥幸可用，node ESM 严格模式必炸——Task 8 测试揪出）
  const view = {};

  const select = (pairs, value, onChange, label) => {
    const s = el("select");
    s.setAttribute("aria-label", label);
    for (const [v, text] of pairs) { const o = el("option", null, text); o.value = v; s.append(o); }
    s.value = value;
    s.onchange = () => onChange(s.value);
    return s;
  };
  const btn = (text, onClick, disabled = false) => {   // P1-7 批量栏引入：与 review/actions 同款 pending 包装
    const b = el("button", null, text);
    b.type = "button";
    b.disabled = disabled;
    b.onclick = withPending(b, onClick);
    return b;
  };

  let prevMainEl = null;   // P1-2：上一棵树的滚动容器引用（重绘前快照 scrollTop）
  const paint = () => {
    if (disposed) return;
    const t = makeT(getLang());
    paletteOpen = false; paletteInstance = null;   // P2-1 S5：paint 重置面板开启态（DOM 随重绘消失）
    peekOpen = false; peekInstance = null;
    // P1-2 快照：滚动位置（旧 main）与焦点（navKey 标记，shadow.activeElement 桩安全可选读）
    const savedScroll = prevMainEl ? (prevMainEl.scrollTop ?? 0) : 0;
    const activeEl = shadow.activeElement ?? null;
    const navKey = (activeEl && activeEl.dataset && activeEl.dataset.navKey) || null;
    shadow.innerHTML = "";
    shadow.host.dataset.dshLBuild = build;
    const style = el("style"); style.textContent = CSS;
    // 收活闸门：未拿到 state 先给加载态；未绑定账号（auth.account 空）整台退回登录界面。
    if (!state) {
      shadow.append(style, el("div", "empty", error ? t("errors.refreshFailed") + " (" + error + ")" : t("auth.loading")));
      return;
    }
    if (!state.auth?.account) {
      shadow.append(style);
      renderLoginGate(shadow, { t, status: authInfo, onConnected: () => view.reload() });
      return;
    }
    const header = el("header");
    header.append(el("h2", null, t("panelLabel")));
    // 角标（design-v2 §21 D6）：只算 等你看 + 等你定，badge.count 供侧栏 label 读取（页头跳转 chip 随待我确认页一并删，A-6）。
    badge.count = nextCount({ candidates: state?.candidates ?? [], runs: state?.runs ?? [] }).count;
    const refreshLbl = busy ? t("refreshing") : t("refresh");
    const refreshBtn = el("button", null, refreshLbl);
    refreshBtn.type = "button";
    refreshBtn.setAttribute("aria-label", refreshLbl);
    refreshBtn.dataset.short = refreshLbl.slice(0, 1);
    refreshBtn.disabled = busy;
    refreshBtn.onclick = () => view.refresh();
    header.append(refreshBtn);
    extend?.header?.(header, { t, state, view });
    const account = state?.auth?.login || state?.auth?.account;
    if (account) {
      // Task 10：页头健康点（绿=健康 / 黄=限流中 / 红=失效；未配置凭据不显点）
      const credChip = state?.auth?.credential ?? {};
      const limChip = credChip.rateLimitedUntil && new Date(credChip.rateLimitedUntil) > new Date();
      const who = el("span", "chip", t("auth.connected") + " " + account);
      if (credChip.configured) {
        const d = el("span", "dot " + (credChip.healthy === false ? "err" : limChip ? "warn" : "ok"));
        d.style.marginRight = "5px"; d.style.verticalAlign = "middle";
        who.prepend(d);
      }
      who.title = t("auth.logoutHint");
      header.append(who);
      const out = el("button", null, t("auth.logout"));
      out.type = "button";
      out.setAttribute("aria-label", t("auth.logout"));
      out.dataset.short = t("auth.logout").slice(0, 1);
      out.onclick = async () => {
        out.disabled = true;
        try { await api.logout(); } catch (e) { console.warn("[dsh-l]", e); }
        await view.reload();
      };
      header.append(out);
    }
    const last = state?.snapshots?.lastIngestAt;
    header.append(el("span", "meta", t("meta.lastRefreshAt") + ": " + (last ? new Date(last).toLocaleString(getLang()) : "—")));
    extend?.strip?.(null, { t, state });   // A-6：顶部管线删了；钩子只剩数据源（rowActions 的 runBlock 与 startWork 的目录记忆从这里拿 state）
    const bar = el("div", "bar");
    const repos = [...new Set((state?.candidates ?? []).map((c) => c.repo))].sort();
    const facets = facetCounts(state?.candidates ?? []);   // P1-3 计数数据源
    // P1-3：type 计数 chips 替代 type 下拉（点击设置 filters.type；全部=复位）
    const total = (state?.candidates ?? []).length;
    for (const [val, label, count] of [["all", t("filters.all"), total], ["issue", t("filters.issues"), facets.type.issue ?? 0], ["pull", t("filters.pullRequests"), facets.type.pull ?? 0]]) {
      const chipBtn = el("button", "chip typechip" + (filters.type === val ? " is-active" : ""), label + " (" + count + ")");
      chipBtn.type = "button";
      chipBtn.setAttribute("aria-pressed", String(filters.type === val));
      chipBtn.onclick = () => { filters.type = val; paint(); };
      bar.append(chipBtn);
    }
    // P0 Task 13：心跳行——交付数 + 无人值守完成数（纯文本，无数块；数据源 /dsh-l/state 的 health）
    const hp = state?.health ?? null;
    if (hp) bar.append(el("span", "loopstats", t("stats.delivered") + " " + hp.delivered + " · " + t("stats.unattended") + " " + hp.unattended));
    const stagePairs = [["all", t("filters.all")], ...["inbox", "triaged", "gating", "building", "shipped", "closed"].map((s) => [s, t("groups." + s) + " (" + (facets.stage[s] ?? 0) + ")"])];
    // 首屏筛选收敛（design-v2 §21 D7）：首屏只留 type chips + 仓库下拉；阶段、紧急度两个下拉和批量开关收进「更多筛选」折叠（全页只留这一个「更多」入口）。
    bar.append(
      select([["all", t("filters.repo")], ...repos.map((r) => [r, r + " (" + (facets.repo[r] ?? 0) + ")"])], filters.repo, (v) => { filters.repo = v; paint(); }, t("filters.repo")),
    );
    const moreFilter = el("details", "morefilter");
    moreFilter.append(el("summary", null, t("filters.more")));
    const moreFilterBody = el("div", "morefilter-body");
    moreFilterBody.append(
      select(stagePairs, filters.stage, (v) => { filters.stage = v; paint(); }, t("filters.stage")),
      select([["all", t("filters.urgency")], ...["P0", "P1", "P2", "P3"].map((u) => [u, t("urgency." + u) + " (" + (facets.urgency[u] ?? 0) + ")"])], filters.urgency, (v) => { filters.urgency = v; paint(); }, t("filters.urgency")),
    );
    // 批量开关（design-v2 §21 补充 A-4）：默认关；只影响「等你定」组的勾选框。
    const batchBtn = el("button", "chip batchtoggle" + (batchMode ? " is-active" : ""), t("batch2.more"));
    batchBtn.type = "button";
    batchBtn.setAttribute("aria-pressed", String(batchMode));
    batchBtn.onclick = () => { batchMode = !batchMode; if (!batchMode) selectedKeys.clear(); paint(); };
    moreFilterBody.append(batchBtn);
    moreFilter.append(moreFilterBody);
    moreFilter.open = moreOpen;   // 开合跨重绘保留（与做完了/先不做的折叠同一做法）
    moreFilter.ontoggle = () => { moreOpen = moreFilter.open; };
    bar.append(moreFilter);
    extend?.bar?.(bar, { t, state, filters, view });
    // P1-3 后半：pinned filters（storage 注入；缺失降级内存；取值防抛在调用方 safeStorage）
    const pins = loadPins(storage);
    const filtersActiveNow = filters.type !== "all" || filters.repo !== "all" || filters.urgency !== "all" || filters.stage !== "all";
    const pinLabel = (f) => {
      const parts = [];
      if (f.type !== "all") parts.push(f.type === "issue" ? t("filters.issues") : t("filters.pullRequests"));
      if (f.repo !== "all") parts.push(f.repo);
      if (f.urgency !== "all") parts.push(t("urgency." + f.urgency));
      if (f.stage !== "all") parts.push(t("groups." + f.stage));
      return parts.join(" · ") || "—";
    };
    const savePinBtn = el("button", "chip pinsave", t("filters.saveCurrent"));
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
      const pinWrap = el("span", "pinrow");
      pinWrap.setAttribute("aria-label", t("filters.pins"));
      for (const p of pins) {
        const chipBtn = el("button", "chip pinchip" + (JSON.stringify(filters) === JSON.stringify(p.filters) ? " is-active" : ""), p.label);
        chipBtn.type = "button";
        chipBtn.onclick = () => { Object.assign(filters, p.filters); paint(); };
        pinWrap.append(chipBtn);
        const rm = el("button", "chip pinrm", t("filters.pinRemove"));
        rm.type = "button";
        rm.setAttribute("aria-label", t("filters.pinRemove"));
        rm.onclick = () => { savePins(storage, loadPins(storage).filter((x) => x.id !== p.id)); paint(); };
        pinWrap.append(rm);
      }
      bar.append(pinWrap);
    }
    const main = el("main");
    // 板块一：收活 —— 已连接账号下的仓源概况与监看管理入口。
    const intake = el("section", "intake");
    intake.append(el("h3", null, t("sections.intake")));
    // Task 10：连接受损横幅（B9/B10）——绑定态凭据已配置且（失效 ∨ 限流中）时呈现；不踢出、就地重校验（R2Q5）。
    const credH = state?.auth?.credential ?? {};
    const limNow = credH.rateLimitedUntil && new Date(credH.rateLimitedUntil) > new Date();
    if (credH.configured && (credH.healthy === false || limNow)) {
      const banner = el("div", "degradedBanner" + (credH.healthy === false ? "" : " is-limited"));
      banner.append(el("span", "", credH.healthy === false ? t("cred.bannerUnhealthy") : t("cred.bannerLimited")));
      const fix = el("button", "bannerAct", t("cred.bannerRecheck"));
      fix.type = "button";
      fix.onclick = async () => {
        fix.disabled = true;
        try { await api.verifyCredential(); } catch {}
        await view.reload();
      };
      banner.append(fix);
      intake.append(banner);
    }
    // Task 10：紧凑连接卡（connectionCard compact 形态）——换令牌/删除经内联表单与确认浮层完成。
    // 评审 S6：verifiedAt 超 TTL（Task 9 同款 30min）挂载时静默校验一次（paint 重建经节流不重复发起）。
    {
      const credS6 = authInfo?.credential ?? {};
      const vMs = credS6.verifiedAt ? Date.parse(credS6.verifiedAt) : NaN;
      if (authInfo?.gates?.credentialOk && Number.isFinite(vMs) && Date.now() - vMs > VERIFY_TTL_MS && Date.now() - compactVerifiedAt > VERIFY_TTL_MS) {
        compactVerifiedAt = Date.now();
        api.verifyCredential(true).then(() => view.reload()).catch(() => {});   // 静默校验不落盘
      }
    }
    // D71：凭据健康时什么都不挂——页头「已连接」就是状态；不健康 / 限流 / 设备流进行中才出紧凑卡。
    const credNow = authInfo?.credential ?? {};
    const limitedNow = credNow.rateLimitedUntil && new Date(credNow.rateLimitedUntil) > new Date();
    const deviceBusy = ["pending", "authorizing"].includes(authInfo?.device?.phase);
    credMount = el("div");
    if (authInfo?.gates?.credentialOk !== true || limitedNow || deviceBusy) {
      intake.append(credMount);
      renderConnectionCard(credMount, { t, status: authInfo, mode: "compact", on: compactOn });
    }
    const intakeChips = el("div", "chips");
    const watchRepos = state?.watch?.repos ?? [];
    const perRepo = state?.snapshots?.perRepo ?? {};
    let issueCount = 0; let pullCount = 0;
    for (const r of Object.values(perRepo)) { issueCount += r.issues ?? 0; pullCount += r.pulls ?? 0; }
    intakeChips.append(
      el("span", "chip", watchRepos.length + " " + t("intake.repos")),
      el("span", "chip", "Issue " + issueCount),
      el("span", "chip", "PR " + pullCount),
    );
    if (watchRepos.length === 0) intakeChips.append(el("span", "chip muted", t("intake.none")));
    extend?.intake?.(intakeChips, { t, state, view });
    intake.append(intakeChips);
    // 板块二：分诊与拍板 —— 工作流条 + 过滤条 + 阶段分组列表。
    const triage = el("section", "triage");
    // 清单不需要节标题（D1 只有一个视图；§22 旧话「分诊与拍板」随之撤）
    triage.append(bar);
    // P1-7 批量栏（B4 收尾语义）：全成 → 清勾选 + reload；部分失败 → 不 reload、汇总 notice、失败键保留勾选
    if (selectedKeys.size > 0) {
      const batchBar = el("div", "batchbar");
      batchBar.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:8px 0 0";
      batchBar.append(el("span", "chip", t("batch.selected").replace("{n}", String(selectedKeys.size))));
      const batchGo = async (fn) => {
        const keys = [...selectedKeys];
        if (keys.length === 0) return;
        const results = await Promise.allSettled(keys.map((k) => fn(k)));
        let ok = 0;
        const failedKeys = [];
        results.forEach((res, i) => { if (res.status === "fulfilled") { ok++; selectedKeys.delete(keys[i]); } else failedKeys.push(keys[i]); });
        if (failedKeys.length === 0) { notice = null; batchForm.reason = ""; batchForm.open = false; await view.reload(); }   // P2 契约：全成清空共享理由草稿并收起表单
        else { notice = t("batch.done").replace("{ok}", String(ok)).replace("{fail}", String(failedKeys.length)); paint(); }
      };
      // 三动作（design-v2 §21 补充 A-4）：先放着所选（watch:<评论数>，与单行先放着同一写法）、不做所选、批量改它的判断。「移到 待拍板」删。
      batchBar.append(btn(t("batch2.hold"), () => batchGo((k) => {
        const c = (state?.candidates ?? []).find((x) => x.key === k);
        return a.stage(k, "held", "watch:" + (c?.meta?.comments ?? 0));
      })));
      batchBar.append(btn(t("batch2.drop"), () => batchGo((k) => a.stage(k, "closed", ""))));
      batchBar.append(btn(t("batch.override"), () => { batchForm.open = !batchForm.open; paint(); }));
      if (batchForm.open) {
        const form = el("div", "batchform");
        form.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:4px 0 0";
        const v = select([["high", t("validity.high")], ["medium", t("validity.medium")], ["low", t("validity.low")]], batchForm.validity, (val) => { batchForm.validity = val; }, t("batch.formValidity"));
        const u = select([["P0", t("urgency.P0")], ["P1", t("urgency.P1")], ["P2", t("urgency.P2")], ["P3", t("urgency.P3")]], batchForm.urgency, (val) => { batchForm.urgency = val; }, t("batch.formUrgency"));
        const actSel = select([["start", t("recommendedActions.start")], ["feedback", t("recommendedActions.feedback")], ["close", t("recommendedActions.close")], ["hold", t("recommendedActions.hold")]], batchForm.action, (val) => { batchForm.action = val; }, t("batch.formAction"));
        const reason = el("input", "batchreason");
        reason.placeholder = t("batch.reasonPlaceholder");
        reason.value = batchForm.reason;   // P2 Task 1：闭包态回填（跨 paint 草稿保留）
        reason.oninput = () => { batchForm.reason = reason.value; };
        form.append(v, u, actSel, reason);
        form.append(btn(t("actions.override"), () => batchGo((k) => a.override({ key: k, validity: v.value, urgency: u.value, action: actSel.value, reason: reason.value, lang: getLang() }))));
        batchBar.append(form);
      }
      batchBar.append(btn(t("batch2.exit"), () => { batchMode = false; selectedKeys.clear(); batchForm.open = false; paint(); }));
      triage.append(batchBar);
    }
    if (error) triage.append(el("div", "error", t("errors.refreshFailed") + " (" + error + ")"));
    if (notice) triage.append(el("div", "error", notice));
    // 自动读三行（design-v2 §21 补充 A-1/A-2）：正在读 / 读失败（带重试）/ 读不完（再读 10 条）。
    if (reading) triage.append(el("div", "readline", t("read.doing").replace("{n}", String(reading.count))));
    if (readFailed) {
      const failLine = el("div", "readline readline-fail");
      failLine.append(el("span", null, t("read.failed")));
      const retryBtn = el("button", null, t("read.retry"));
      retryBtn.type = "button";
      retryBtn.onclick = runRead;
      failLine.append(retryBtn);
      triage.append(failLine);
    } else if (!reading && readMore && triageRemaining(state?.candidates ?? []) > 0) {
      const moreLine = el("div", "readline");
      const moreBtn = el("button", null, t("read.more"));
      moreBtn.type = "button";
      moreBtn.onclick = runRead;
      moreLine.append(moreBtn);
      triage.append(moreLine);
    }
    // 首句说明（design-v2 §21 补充 A-2）：跟「从没读过」走、不跟列表为空走——有候选且全部没有分诊结论时清单顶部一句 D8；读的时候让位给「正在读」。
    const candidatesAll = state?.candidates ?? [];
    const neverRead = candidatesAll.length > 0 && candidatesAll.every((c) => !c.triage);
    if (neverRead && !reading) triage.append(el("div", "introline", t("intro.neverRead")));
    const list = filterCandidates(candidatesAll, filters);
    if (list.length === 0) {
      // 空状态四分（design-v2 §21 补充 A-3）：筛选为空 → 没选仓库 → 都清完了；从没读过与首句合并，不出空态行。
      const filtersActive = filters.type !== "all" || filters.repo !== "all" || filters.urgency !== "all" || filters.stage !== "all";   // P1-3/S4：纳入 stage
      const emptyBox = el("div", "empty");
      if (filtersActive) {
        emptyBox.append(el("span", null, t("emptyStates.filtered")));
        const clearBtn = el("button", null, t("emptyStates.clearFilters"));
        clearBtn.type = "button";
        clearBtn.onclick = () => { filters.type = "all"; filters.repo = "all"; filters.urgency = "all"; filters.stage = "all"; paint(); };
        emptyBox.append(clearBtn);
        triage.append(emptyBox);
      } else if ((state?.watch?.repos ?? []).length === 0) {
        emptyBox.append(el("span", null, t("emptyStates.noWatch")));
        const pickBtn = el("button", null, t("emptyStates.pickRepos"));
        pickBtn.type = "button";
        pickBtn.onclick = () => openRepoPicker(shadow, { t, current: state?.watch?.repos ?? [], onSaved: () => view.refresh() });
        emptyBox.append(pickBtn);
        triage.append(emptyBox);
      } else if (!neverRead) {
        emptyBox.append(el("span", null, t("emptyStates.allDone")));
        const againBtn = el("button", null, t("refresh"));
        againBtn.type = "button";
        againBtn.onclick = () => view.refresh();
        emptyBox.append(againBtn);
        triage.append(emptyBox);
      }
    } else {
      // 新清单分组（design-v2 §21；A1 第一批）：清单视图按「下一步谁动」归组，替换原六个阶段分组；
      // 旧标签页、看板、顶部管线、筛选不动。展开区分派见 nextRows.mjs 的 nextDetail（等你定的行仍走旧 rowActions）。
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
              if (item.run && ["succeeded", "failed", "cancelled"].includes(item.run.status)) seenRuns.add(item.run.id);   // P0-2 已读记账
            }
            paint();
          },
          run: item.run,
          seen: seenRuns.has(item.candidate.currentRunId),
          selectable: batchMode && item.kind === "decide",
          selected: selectedKeys.has(item.candidate.key),
          onToggleSelect: (key) => { if (selectedKeys.has(key)) selectedKeys.delete(key); else selectedKeys.add(key); paint(); },
        }),
        detail: (item) => (detailEl) => nextDetail(detailEl, item, {
          t, lang: getLang(), view, api: a, runs, announce,
          templates: state?.workflow?.templates ?? [],
          rowActions: extend?.rowActions ? (detail, cand) => extend.rowActions(detail, cand, { t, view, lang: getLang() }) : undefined,
          openWorkSession: extend?.openWorkSession,
          // 「等你定」的展开区要用的（A1 第二批）：档位与目录记忆、执行目录前缀、监看仓清单（判重名）、开工与换目录两个钩子。
          settings: state?.settings ?? {}, paths: state?.paths ?? {}, repos: state?.watch?.repos ?? [],
          startWork: extend?.startWork, pickDir: extend?.pickDir,
          showTruthScreen: extend?.showTruthScreen,   // §23 D80：实话屏（「它做」首次一次性知情确认）
          nowMs: Date.now(),
        }),
        decorate: (rowEl, item) => decorateNextRow(rowEl, item, { t, view, api: a, nowMs: Date.now(), announce }),
      });
    }
    // 单视图（design-v2 §21 补充 A-6）：只有清单 = 收活 + 分诊两板块；看板 / 待我确认 / 会话页 / 角色页随本任务删。
    main.append(intake, triage);
    // 统一可读表面（用户反馈）：header/tabs/main 收进玻璃面板，不再直接浮在宿主壁纸上。
    const surface = el("div", "workSurface");
    live = el("div", "liveregion");   // 重建后接回闭包引用：announce 永远写当前朗读区
    live.setAttribute("role", "status");
    live.setAttribute("aria-live", "polite");
    live.style.cssText = "position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)";
    surface.append(header, main, live);
    shadow.append(style, surface);
    // P1-2 恢复：navKey 标记 → 滚动复位 → 焦点复位（全部尽力而为，桩/无焦点安全）
    let navIdx = 0;
    const assignNavKeys = (node) => {
      for (const c of node.children ?? []) {
        const tag = String(c.tagName).toUpperCase();
        // P2 Task 1（S1 收紧）：candidateRow 预置的候选键派生 navKey（row-title:/row-check:）优先保留
        if (tag === "BUTTON" || tag === "SELECT" || tag === "INPUT" || tag === "TEXTAREA") c.dataset.navKey ??= "n" + navIdx++;
        assignNavKeys(c);
      }
    };
    assignNavKeys(surface);
    prevMainEl = main;
    if (savedScroll) main.scrollTop = savedScroll;   // P1-2：滚动保留（误删恢复——P2 Task 1 编辑事故即时自纠）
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
    // P1-1：收集可视清单行（classList.contains 兼容游标高亮类的追加）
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
    // 并发合并（用户报告回归钉）：连续点击触发的多次 reload 收敛为一次收尾重跑，防 paint 重入 churn
    if (reloadRunning) { reloadQueued = true; return; }
    reloadRunning = true;
    try {
      do {
        reloadQueued = false;
        const [s, au] = await Promise.allSettled([a.state(), a.auth()]);
        if (s.status === "fulfilled") { state = s.value; error = null; } else { error = s.reason?.message ?? String(s.reason); }
        authInfo = au.status === "fulfilled" ? au.value : null;
        paint();
      } while (reloadQueued);
    } finally { reloadRunning = false; }
  };
  // 自动读一批（design-v2 §21 补充 A-1）：调用方须已持有 busy。读失败如实一行并给重试，原因只进 console；
  // 空响应（updated 为空）当作读完了——不留「再读 10 条」（P-53）。
  const readBatch = async () => {
    const keys = pickTriageBatch(state?.candidates ?? [], filters);
    reading = { count: keys.length }; readFailed = false; readMore = false; paint();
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
  // 「再读 10 条」「重试」与筛选条的「分诊待分诊」：与刷新共用同一个 busy 闸（P-53）
  const runRead = async () => {
    if (busy) return;
    busy = true;
    try { await readBatch(); } finally { busy = false; }
    await view.reload();
  };
  view.triageInbox = runRead;   // actions.mjs 的 bar 钩子（「分诊待分诊」按钮）落点
  view.refresh = async () => {
    if (busy) return;   // 所有刷新入口（页头刷新、⌘K 刷新、仓库选择器保存后）共用同一个 busy 闸：读的途中再刷不重复分诊（P-53）
    busy = true; paint();
    try {
      const r = await a.refresh();
      notice = r.authenticated === false ? makeT(getLang())("errors.noToken") : null;
      // 刷新成功才读；挂载的 reload 不触发自动读（A-1）。
      if (r.authenticated !== false && pickTriageBatch(state?.candidates ?? [], filters).length > 0) await readBatch();
      else readMore = false;
    } catch (e) { error = e.message; }
    busy = false;
    await view.reload();
  };
  view.relabel = paint;
  // P1-1 键盘接线（S5 dispose 对称）：游标高亮 + 行展开/勾选经既有 DOM 回调复用
  // P2-6：Peek（键位重排声明见 P2 计划 §3-3）；S5：paint 重置 + 与 palette 互斥
  const showPeekAt = (i) => {
    const key = rowEls[i]?.dataset?.key;
    const cand = (state?.candidates ?? []).find((c) => c.key === key);
    if (!cand) return;
    if (paletteOpen) { paletteInstance?.close?.(); paletteOpen = false; paletteInstance = null; }
    peekInstance?.close?.();
    peekInstance = renderPeek(surfaceEl ?? shadow, { t: makeT(getLang()), candidate: cand, onClose: () => { peekOpen = false; peekInstance = null; } });
    peekOpen = true;
  };
  const highlightCursor = () => {
    for (const r of rowEls) r.classList?.remove?.("knav-cursor");
    const r = rowEls[cursorIndex];
    if (r) {
      r.classList?.add?.("knav-cursor");
      r.scrollIntoView?.({ block: "nearest" });
    }
  };
  const keyHandler = createKeyHandler({
    getCursor: () => cursorIndex,
    setCursor: (i) => { cursorIndex = i; highlightCursor(); if (peekOpen) showPeekAt(cursorIndex); },   // P2-6：j/k 联动 Peek 跟随
    getRowCount: () => rowEls.length,
    rowAction: (i) => {
      const title = rowEls[i]?.children?.find((c) => String(c.className) === "title");
      title?.onclick?.();
    },
    rowSelect: (i) => {
      if (!batchMode) return;   // x 键只在批量模式生效（design-v2 §21 补充 A-4）
      const chk = rowEls[i]?.children?.find((c) => c.getAttribute?.("role") === "checkbox");
      chk?.onclick?.();
    },
    onPeek: (i) => showPeekAt(i),
    onHelp: () => { if (helpInstance) { helpInstance.close(); helpInstance = null; } else { helpInstance = openHelp(surfaceEl ?? shadow, makeT(getLang())); } },   // P1-1：? toggle（rev-impl-p1 S5 防叠开）
    escape: () => {
      if (peekInstance) { peekInstance.close(); peekInstance = null; peekOpen = false; return; }
      if (paletteOpen) { paletteInstance?.close?.(); paletteOpen = false; paletteInstance = null; return; }   // rev-impl-p1 S4：焦点不在 input 时 Esc 亦可关面板
      helpInstance?.close?.(); helpInstance = null;
    },
  });
  const keyHandlerGuarded = (e) => {
    if (disposed) return;
    // P2-1：⌘K/Ctrl+K 截获（keyHandler 调用之前；单监听零注册顺序依赖——rev-plan S4；typing 焦点内亦可开）
    if (e && (e.ctrlKey || e.metaKey) && String(e.key ?? "").toLowerCase() === "k") {
      e.preventDefault?.();
      if (peekOpen) { peekInstance?.close?.(); peekOpen = false; peekInstance = null; }   // S5 互斥
      if (paletteOpen) { paletteInstance?.close?.(); paletteOpen = false; paletteInstance = null; }
      else {
        paletteInstance = openPalette(surfaceEl ?? shadow, { t: makeT(getLang()), actions: paletteActions(), onClose: () => { paletteOpen = false; paletteInstance = null; } });
        paletteOpen = true;
      }
      return;
    }
    // 注：palette/peek 开启态的 paint 重置在 paint() 体内（S5）——此处不得重置，
    // 否则任意按键都会先杀掉 peekOpen 再进 keyHandler（P2 Task 3 实测揪出）。
    keyHandler(e);
  };
  // P2-1 动作目录（注册表：后续动作按 {id,label,run} 追加——rev-plan S7）
  const paletteActions = () => [
    { id: "refresh", label: makeT(getLang())("refresh"), run: () => view.refresh() },
    { id: "help", label: makeT(getLang())("kbd.title"), run: () => { helpInstance = openHelp(surfaceEl ?? shadow, makeT(getLang())); } },
  ];
  // rev-impl-p1 B1：监听挂 shadow 根（不挂 host——Shadow DOM 事件重定向会把 host 级监听的
  // e.target 改写为宿主元素，typing 守卫永不命中，输入框打字被劫持）；keynav 内再以 composedPath 双保险。
  shadow.addEventListener?.("keydown", keyHandlerGuarded);
  view.dispose = () => { disposed = true; shadow.removeEventListener?.("keydown", keyHandlerGuarded); shadow.innerHTML = ""; };   // P1-1/S5/S6：dispose 对称（监听 + 指示条观察器）
  view.state = () => state;
  view.shadow = shadow;
  paint();
  view.reload();
  return view;
}
