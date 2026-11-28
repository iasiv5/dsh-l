# dsh-l 新清单与第一次点开始实施计划（等你看的卡与分组 · 行与开始按钮）

## 目标

把 design-v2 §21「一条环与放手」里清单这一块落到界面，分两批，每批做完都是可构建、可核验的状态。不引入新的产品决定：

1. **第一批「等你看的卡与分组」（Task 0–7）**：清单按「下一步谁动」重新分组（D2、D3、D5）；旧「待我确认」页的三样东西搬进清单——停在交付前的放行卡、失败区、「确认已发版」，后者降为「做完了」行上的标记（D25）；角标与页头计数只算等你看加等你定（D6）。旧标签页、看板、顶部管线、会话页、批量条、筛选一个不删不改，新旧并存（D1 的一半）。上游已关闭的放行卡只给取消执行（Task 8 补钉）。
2. **第二批「行与开始按钮」（Task 8–17）**：行第二行是一句人话（D9、D15）；「等你定」的展开区三块——它的理由、你定、更多（D11、D18）；分开的「开始 │ … ▾」，▾ 只改这一次（D12）；档位是全局设置 `autonomy`，没选时就地问两个问题（D20–D23）；目录行（D17）；先放着与不做一键、可撤销，先放着遇到新回复回「等你定」（D13、D14、D16）。

**不在本计划**（归哪一份以 §21 与各计划的划线为准）：首屏筛选、批量勾选与批量条、顶部管线撤出首屏，删旧标签页，设置面板，空状态，焦点与朗读区（D7、D19、D43–D45，A2）；失败卡的新文案与按钮（D26）、放行卡的新文案与按钮（D27、D28），之后 C 那份；刷新后自动读（D4）；直接开草稿 PR 那一档与「它自己挑活」（D29 起，G）；「它做完问我」的自动执行确认条原样留着，等 C 一起改。

**定稿条目落点**（本计划接下的每一条都能指到任务）：

| 条目 | 落在哪 |
|---|---|
| D2 顺序固定、空组不画标题、后两行折叠 | Task 1（归组）、Task 2（画法） |
| D3 第六组叫「先不做的」 | Task 2（词典） |
| D5 在做的收两种行 | Task 1（归组）、Task 4（两种行） |
| D6 角标只算等你看加等你定 | Task 1（`nextCount`）、Task 6（接线） |
| D25 待我确认的卡搬进等你看；确认已发版降为标记 | Task 3（放行卡、失败区）、Task 5（发版标记） |
| D9、D15 行第二行是一句人话 | Task 11 |
| D11、D18 展开区三块与「更多」 | Task 13 |
| D12 分开的「开始 │ … ▾」 | Task 14 |
| D13、D16 先放着、不做、可撤销、可选的为什么 | Task 13 |
| D14 先放着遇到新回复回等你定 | Task 10（宿主侧）、Task 11（行上「有新回复了」） |
| D17 目录行 | Task 12（开工路径抽成共用件）、Task 15（目录行） |
| D20、D21、D22 档位是全局设置 | Task 9（设置）、Task 14（读它、记它、改它） |
| D23 PR 行只有我来做 | Task 14 |
| D46 全部文案中英各一份 | 各任务的双词典块；守护是 i18n 与 locale-parity |
| 计划发起方答复第 2 点：上游已关闭的放行卡 | Task 8 |

## 架构快照

1. **分组是展示层派生，存储不动**。纯函数 `nextGroups({ candidates, runs })`（`src/client/logic.mjs`）把候选按固定次序归成五组：`check`（等你看）、`decide`（等你定）、`working`（在做的）、`done`（做完了）、`shelved`（先不做的）。每条带 `kind`：`check` 下是 `failed` 或 `gate`，`working` 下是 `run`（它在做）或 `session`（你在做），其余三组的 `kind` 与组名相同。判定只读候选的 `stage`、`currentRunId`、`work` 与对应 run 摘要的 `status`；存活执行优先于阶段。角标用同源的 `nextCount`（等你看 + 等你定）。
2. **新旧并存**：新分组只在「清单」标签页里替换原六个阶段分组；`needsReview`、`renderReview`、看板、会话页原样保留。
3. **展开区按 `kind` 登记的分派**：`nextDetail(detail, item, ctx)`（`src/client/components/nextRows.mjs`）查登记表 `DETAIL_RENDERERS`——`gate`、`failed`、`run`、`session`、`decide` 是新函数；没登记的 `done`、`shelved` 走旧 `ctx.rowActions`（`actions.mjs`）。折叠行一律仍由 `renderRow`（`candidateRow.mjs`）渲染，行上的补充经 `decorateNextRow(rowEl, item, ctx)` 查 `ROW_DECORATORS` 追加。
4. **搬的是行为与解释文案**：放行卡沿用 `review.mjs` 的四行解释、备注框与三个按钮；失败区沿用「重试该节点」与「取消执行」；「更多」里的改它的判断、复制任务包、查看历史照旧 `rowActions` 与 peek 的做法。路由全部不变，宿主侧只加两样：`settings.autonomy`、`releaseHeldWithReplies`。
5. **一条开工路径**：`startWork(candidate, { t, view, lang, api, pickDirectory, state, pick })`（`actions.mjs` 导出）。旧「开工」、旧「更多 › 换个目录开工」、新清单的「开始 │ 我来做」同走它——按仓库记住的目录、首次弹选择器、托管克隆、重试态 `another`、目录没了的回落，逻辑一行没改。`installActions` 把它和 `pickDir`（直接弹选择器）作为钩子暴露，经 `ctx` 传给新清单。
6. **档位**：`settings.autonomy` 取 `null`、`"me"`、`"ask"`，缺省 `null`，旧档回填；`putSettings` 逐键校验。界面读它，▾ 只改这一次；没选时答完问题顺手把它记住，「改」清掉。这一批只有这三档。**G 落地时的预留（O18/D52）**：加「直接开草稿 PR」档之外，还要按候选作者分线——作者不是绑定账号的 Issue，档位里不出「它来做」（写法同 PR 行的「PR 只能你自己做」）；接缝点是 Task 14 的 `renderStartControl` 与 `DETAIL_RENDERERS.decide` 登记处，加上 `putSettings` 的取值校验。
7. **先放着与有新回复**：先放着走现有的阶段接口，备注是 `watch:<当时的评论数>`，不改存储结构；`postRefresh` 摄取之后调 `store.releaseHeldWithReplies()`，评论数变多的回已分诊并记 `replied:<评论数>`，行上据此写「有新回复了」。不做不记评论数，不回来。
8. **行第二行**：`sayLine(candidate, t)`（`candidateRow.mjs` 导出）把分诊结论写成一句人话，不再出紧急度、可信度、建议动作、置信四枚 chip。

**路径占位**：`<仓库>` = 本仓库根目录；`<技能目录>` = impeccable 技能所在目录。

## 全局约束（逐字继承 dsh-l 仓约与 design-v2 §21）

- 零运行时依赖（devDeps 仅 esbuild）；`package.json` / `package-lock.json` 不动。
- UI 改动先 `npm run build` 再全量 `npm test`；`lib/client.js` + `lib/host.js` 随源码同 commit 入库；提交前显式退出码双 0。
- 双语 parity：`zh-CN.mjs` 与 `en.mjs` 键集相同；新增 `t("…")` 一律静态字面量键，动态前缀键不得新增。D46：全部文案中英各一份，英文这一轮用 it。定稿给定的英文用词：等你看 Check、等你定 Decide、在做的 Working、做完了 Done、先不做的 Shelved、不做 Won't do、我来做 I'll do it、做完问我 Ask me first、It says do it · real · urgent；其余几条的英文是写这份计划时定的，要改只改词典那一行。
- **i18n 守护的两条死角**（写的时候各撞过一次）：词典小节不能与已有的键同名（`next.decide` 是组名「等你定」）；条件表达式里的键守护查不到，键一律写成括号里直接一个字面量；注释里也别写出那个字面模式，守护连注释一起扫。
- 分组名替换 design-v2 §20 第 6 条的命名（O4，含 O15 的改名），存储的 `stage` 枚举不动。行里现有的 `groups.*` 键旧标签页还在用，不删；新分组另起 `next.*` 一组键。
- 设计纪律（DESIGN.md、CODING_STANDARDS.md——仓里实际文件名是下划线）：状态点复用 `stateDotEl` 的六态，不新造状态色；颜色走 `color-mix` 加 `canvas` / `canvastext`，不写死底色；不用浮层；deps seam 变量名 `a` 不许被遮蔽；组件里不写内联 `min-height` 小于 36 的值，不写内联 `font-size:14px`；本计划不新增动效。
- 红线：三道人工闸门人工；`meta.cwd` 与 `workingDirectory.set` 成对且 send 在后；存活执行期间不提供手工迁移（design-v2 §20 第 7 条）。
- 概念稿（`docs/mock/workbench-loop-mock.html`）只当皮肤与布局参考，和定稿冲突处以定稿为准（D49）。
- K0 计划（凭据暴露止血）可能先落地：它加进两本词典的 `errors.codes.blocked-by-gate` 和 `test/i18n.test.mjs` 白名单里的那一项必须原样保留。本计划的词典块都在 `next` 里，不碰 `errors.codes` 段；测试块不碰 `test/i18n.test.mjs`。
- TDD：先红后绿；红必须落在目标断言行；`node --test` 选项在文件参数之前；管道用 `set -o pipefail`；判据统一 `grep -E "^ℹ (tests|pass|fail)"`；字符串核对用 `grep -F`；计数 0 时 grep 退出码为 1，不入 `&&` 链。

## 输入工件

- `docs/design-v2.md`「21. 一条环与放手」：定稿清单 D1–D65 的出处，本计划引用条目写作 Dn。写这份计划时 §21 还在工作树里、没有提交，以执行时仓库里的为准。
- 产品经理给第一批的划线：待我确认卡必须第一个搬，那一页有三样别处没有的东西——点「可以」、「确认已发版」、失败区；内部次序先立后破，任何一次构建后都能点到「可以」。
- `docs/mock/workbench-loop-mock.html`：概念稿，皮肤与布局参考（D49）。
- K0 计划 `docs/plans/2026-11-26-credential-exposure-stopgap-implementation-plan.md`：见「测试基线」。

## 测试基线（副本实测，HEAD `ba3a784`）

实测命令：`set -o pipefail; npm test 2>&1 | grep -E "^ℹ (tests|pass|fail)"`，全量 `ℹ tests 422`、`ℹ pass 422`、`ℹ fail 0`；各文件单跑 `node --test test/<名>.test.mjs` 同口径。与计划发起方 2026-11-26 20:55 在 `<仓库>` 的实测逐项一致。

| 文件 | 起点 | 两批后 | 增量来源 |
|---|---|---|---|
| logic | 33 | 35 | Task 1 +2 |
| client-render | 82 | 97 | Task 2 +2、Task 3 +2、Task 4 +2、Task 5 +1、Task 6 +2、Task 8 +1、Task 12 +1、Task 13 +1、Task 14 +1、Task 15 +1、Task 16 +1；Task 11 换一条，不增减 |
| handlers | 81 | 83 | Task 9 +1、Task 10 +1 |
| store | 29 | 31 | Task 9 +1、Task 10 +1 |
| i18n / locale-parity / design-lint | 6 / 1 / 1 | 6 / 1 / 1 | 不变（Task 11、13–15 动过词典，守护照常绿） |
| 其余 18 个文件 | 189 | 189 | 不变 |
| 全量 | 422 | 443 | +21 |

**逐任务累计**（按顺序执行）：Task 1 → 424；Task 2 → 426；Task 3 → 428；Task 4 → 430；Task 5 → 431；Task 6 → 433；Task 7（构建后）→ 433；Task 8 → 434；Task 9 → 436；Task 10 → 438；Task 11 → 438；Task 12 → 439；Task 13 → 440；Task 14 → 441；Task 15 → 442；Task 16 → 443；Task 17（构建后）→ 443。

**改掉与换掉的既有断言**（共五处，都在 client-render）：Task 11 把旧用例「清单行置信 chip（P2 Task 8）」整条换成新用例（D9 定了百分比不上行），并把「candidateRow：六态状态点 + 元数据脚注」的末句「无 meta 不渲染脚注」改成「第二行只有那句话」（D9 之后第二行恒在）；Task 14 登记之后，「nextRows nextDetail / decorateNextRow」的兜底用例改成 `shelved`，「workbench 清单改按…」里两处「等你定走旧 rowActions」改成「没有哪一行再调旧 rowActions」，Task 13 用例的末句改成「已登记」。logic、store、handlers 的既有用例一条没改。

**K0 先落地时的平移**：K0 只动宿主侧、引擎、两本词典里 `errors.codes.blocked-by-gate` 一条（加在 `attempt-exhausted` 之后）和 `test/i18n.test.mjs` 白名单里 `errors.codes` 段的一项，不碰客户端组件与本计划的四个测试文件。照 K0 计划自己的基线表，它的终点是新文件 gate 8、engine 30、host-smoke 10、executor 18、workflows 12、triage 13，其余不变，全量 438。K0 已落地则两批在它之后做：全量 459。写这份计划时把 K0 Task 10 的三行叠在仓库原文上整体回放过一遍：全量 443、各文件计数不变，三处 `blocked-by-gate` 都在。开工时先跑上面的全量命令与各文件单跑，把本表「起点」列改成实测值，再按任务的增量累加。

## 文件结构与职责

| 文件 | 动作 | 职责 |
|---|---|---|
| `src/client/logic.mjs` | 改 | 末尾追加 `NEXT_GROUP_ORDER`、`nextGroups`、`nextCount`、`upstreamGone`；`needsReview`、`groupCandidates`、`bucketOf` 不动。`groupCandidates` 自本计划起在界面里没有调用方，留给 A2 连同它的用例一起删 |
| `src/client/components/nextRows.mjs` | 新建 | 新清单的全部界面：`renderNextList`（分组与折叠行）、`nextDetail`（按 `kind` 登记的分派）、`decorateNextRow`（行上补充）、`nextGroupLabel`、`progressText`；两张登记表；放行卡、失败区、它在做、你在做、等你定五个展开区；`renderStartControl`（分开的按钮、就地两问、档位、目录行）；发版标记；文件内共用件 `btn`、`line`、`rowAct`、`appendStatus`、`chip`、`nodeTypeLabel`、`sel`、`copy`、`adviceWord`、`decisionWords` |
| `src/client/components/candidateRow.mjs` | 改 | 导出 `sayLine`；`renderRow` 的第二行接一句人话，去掉四枚 chip；脚注的文本放进子节点 |
| `src/client/components/actions.mjs` | 改 | 导出 `startWork`（开工路径，从 `rowActions` 抽出）；`rowActions` 的「开工」与「更多 › 换个目录开工」改走它；`installActions` 暴露 `startWork`、`pickDir` 两个钩子 |
| `src/client/components/workbench.mjs` | 改 | 清单循环改调 `renderNextList`；页头与角标计数改 `nextCount`；CSS 数组增 `nx*` 样式；新增闭包状态 `foldOpen`；import 收窄；`nextDetail` 的 `ctx` 组装点 |
| `src/client/locale/zh-CN.mjs` / `en.mjs` | 改 | 新增 `next.*`（含 `say`、`card`、`start`、`dir` 四节），插在 `delivery` 行之后 |
| `src/store.mjs` | 改 | `settings.autonomy` 缺省与回填；`releaseHeldWithReplies` |
| `src/handlers.mjs` | 改 | `putSettings` 认 `autonomy`；`postRefresh` 摄取后调 `releaseHeldWithReplies`，响应带 `reopened` |
| `test/logic.test.mjs`、`test/client-render.test.mjs`、`test/store.test.mjs`、`test/handlers.test.mjs` | 改 | 各任务的用例 |
| `lib/client.js`、`lib/host.js` | 改 | `npm run build` 的产物，随源码同 commit 入库 |
| `src/client/components/review.mjs`、`kanban.mjs`、`sessionsView.mjs`、`peek.mjs`、`runDetail.mjs` | 不动 | 旧标签页照旧 |
| `src/engine/`、`src/github.mjs`、`src/paths.mjs` 等 | 不动 | 引擎与摄取不动；路由不变，只多两个设置键与一个响应字段 |

一起变化的边界：词典键与消费点同任务；`nextGroups`（Task 1）先于骨架组件（Task 2），骨架的登记表先于各展开区（Task 3–5、13–14），接线在后面（Task 6、16）。`rowActions` 的开工段改走 `startWork` 那一步（Task 12）既有用例一条不改，是新旧两条路径同源的凭据。

### 接缝（给后面的计划：A2、C、G）

| 接缝 | 文件 | 签名 | 怎么接 |
|---|---|---|---|
| 展开区分派 | `src/client/components/nextRows.mjs` | `nextDetail(detail, item, ctx) → void`；`ctx = { t, lang, view, api, runs, templates, rowActions, openWorkSession, settings, paths, repos, startWork, pickDir, nowMs }` | 新的展开区写成本文件的函数，在文件末尾加一行 `DETAIL_RENDERERS.<kind> = <函数>;`。C 改放行卡、失败卡的文案与按钮，就是换掉 `gate`、`failed` 两个登记 |
| 行上补充 | `src/client/components/nextRows.mjs` | `decorateNextRow(rowEl, item, ctx) → void` | 行上多一枚标记，加一行 `ROW_DECORATORS.<kind> = …`。行第二行那句话改 `candidateRow.mjs` 的 `sayLine`：清单里只有 `renderNextList` 调 `renderRow`，改了只影响清单 |
| 分组数据 | `src/client/logic.mjs` | `nextGroups({ candidates, runs }) → [{ id, items: [{ kind, candidate, run }] }]`，五组恒按 `check`、`decide`、`working`、`done`、`shelved` 次序返回；`nextCount(...) → { check, decide, count }` | 没读过的候选今天归在 `decide`（D4 之前的过渡）。D4 落地时在清单顶部另出一行提示，不改这两个函数的次序与口径；要改归组规则，同步改 `test/logic.test.mjs` 里 Task 1 那条用例 |
| 清单渲染入口 | `src/client/components/nextRows.mjs` | `renderNextList(container, groups, { t, foldOpen, row, detail, decorate })` | `workbench.mjs` 的调用点只传闭包，不写界面。改行结构只需换 `row` / `detail` 的实现，调用点不动 |
| 开工路径 | `src/client/components/actions.mjs` | `startWork(candidate, { t, view, lang, api, pickDirectory, state, pick }) → Promise<workStart 的结果 \| undefined>`；钩子 `installActions(...).startWork(candidate, opts)`、`pickDir(candidate, opts)` | A2 把 `rowActions` 的行内展开区整体撤掉之后，`startWork` 仍然是从任何地方发起「我来做」的唯一入口，不要在别处再写一份 |
| 档位 | `src/store.mjs`、`src/handlers.mjs`、`nextRows.mjs` | `settings.autonomy ∈ { null, "me", "ask" }`；`renderStartControl` 里的「做到哪一步」只有一个选项 | G 加「直接开草稿 PR」时三处同改：`putSettings` 的校验、`renderStartControl` 第二问的选项、词典 `next.start.*`。`nextGroups` 里「等你看」收不收草稿 PR 另议 |
| 先放着的备注约定 | 客户端 `renderDecideDetail`、宿主 `store.releaseHeldWithReplies` | 阶段备注 `watch:<评论数>`，可后接 `| why:<理由>`；回已分诊时记 `replied:<评论数>` | 只认最近一条 `stage` 留痕的开头。C 改「不做」的按钮文案时不要动 `closed` 的备注写法——它不记评论数，所以不会自己回来 |
| 定位锚（装机核验与用例共用） | `src/client/components/nextRows.mjs`、`candidateRow.mjs` | `section.group.nxgroup[data-group=…]`、`details.nxfold[data-group=…]`、`chip.nxstatus`、`button.nxrelease`、`button.nxsplit2`、`.nxask`、`.nxdir`、`.nxdirbox.is-warn`、`.nxoutcome`、`.row .says` | 改行时这几个类名别动；要加就加新的 |

## 任务清单

两批依次做，每批做完都是可构建、可核验的状态。第一批是 Task 0–7，第二批是 Task 8–17。

计数口径：各任务 Step 2 / Step 4 写的是**按任务顺序执行到该点**的单文件与全量计数（含此前任务的增量）；只单跑某一任务做红绿复核时数字会不同。判据命令统一带 `set -o pipefail` 并只保留 `ℹ tests / pass / fail` 三行；若 `npm` 因缓存目录只读报 EROFS，给命令加环境变量 `npm_config_cache=<可写目录>`，命令本身不变。

### Task 0: 基线核对

- Step 1：确认工作树与 HEAD。
  - Run: `git status --short && git rev-parse --short HEAD`
  - Expected: `git status --short` 里没有本计划要改的那几个文件（`src/client/logic.mjs`、`src/client/components/nextRows.mjs`、`src/client/components/workbench.mjs`、两本词典、两个测试文件、`lib/`）的改动。设计文档、K0 计划、概念稿这几样文档的未提交改动与本计划无关，可以有（2026-11-27 实测是三行：` M docs/design-v2.md`、`?? docs/mock/workbench-loop-mock.html`、`?? docs/plans/2026-11-26-credential-exposure-stopgap-implementation-plan.md`）。HEAD 是 `ba3a784`，或其后只有文档提交、或 K0 的提交。
- Step 2：全量基线。
  - Run: `set -o pipefail; npm test 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 422`、`ℹ pass 422`、`ℹ fail 0`。
- Step 3：各文件基线。
  - Run:
    ```bash
    set -o pipefail; for f in test/*.test.mjs; do printf "%s " "$(basename "$f" .test.mjs)"; node --test "$f" 2>&1 | grep -E "^ℹ (tests|pass|fail)" | tr '\n' ' '; echo; done
    ```
  - Expected: 25 行，每行 `fail 0`；`tests` 依次为 client-render 82、design-lint 1、engine 29、executor 15、feishu 2、github 35、handlers 81、host-smoke 8、http 6、i18n 6、keyboard-shim 4、locale-parity 1、logic 33、package-shape 3、paths 5、poll 4、roles 3、scheduler 18、sessions-view 3、store 29、task-package 5、triage 12、workflows 11、worksession 18、workspace 8。
- Step 4：K0 是否已落地。
  - Run: `grep -c -F '"blocked-by-gate"' src/client/locale/zh-CN.mjs src/client/locale/en.mjs test/i18n.test.mjs`
  - Expected: K0 未落地，三处都是 `0`（`grep -c` 计 0 时退出码是 1，这条单独跑，不入 `&&` 链）；K0 已落地，三处都是 `1`。
  - K0 已落地时：Step 2、Step 3 的数字按实测平移（把本计划各处的起点改成实测值再加任务增量），后续任务里**不删**词典的 `errors.codes.blocked-by-gate`、**不碰** `test/i18n.test.mjs` 白名单里 `errors.codes` 段的那一项——本计划的词典块插在 `delivery` 行之后，测试追加都在 `test/logic.test.mjs` 与 `test/client-render.test.mjs`，与 K0 没有交叠。

### Task 1: `logic.mjs` 新增 `nextGroups` 与 `nextCount`

- 目标：给新清单提供「下一步谁动」的分组数据与角标计数。纯函数，不碰 DOM，不改 `needsReview`。
- Files:
  - Modify: `src/client/logic.mjs`（文件末尾，接在 `errorText` 之后）
  - Test: `test/logic.test.mjs`
- 验证范围：`test/logic.test.mjs` 两条新用例由红转绿，其余 33 条不变。
- 接口契约:
  - Consumes: 同文件既有的 `runBlock(candidate, runs)`（按 `currentRunId` 取候选的当前执行摘要）与 `sortGateRunsByWait(runs)`（最久等待优先）。
  - Produces: `NEXT_GROUP_ORDER`（五组固定次序）、`nextGroups({ candidates, runs })`（返回 `[{ id, items: [{ kind, candidate, run }] }]`，五组恒在、空组 `items` 为空数组）、`nextCount({ candidates, runs })`（返回 `{ check, decide, count }`）。Task 6 消费。
- Step 1：写失败测试。`test/logic.test.mjs` 末尾追加（文件最后一行是 `errorText` 用例的收尾 `  });`，直接接在后面）：
```js

  test("nextGroups：五组次序固定、空组保留；存活执行优先于阶段；失败排在等你看最上面，闸门卡最久等待优先（design-v2 §21，A1 第一批）", async () => {
    const { nextGroups, NEXT_GROUP_ORDER } = await import("../src/client/logic.mjs");
    const mkRun = (id, status, extra = {}) => ({ id, status, candidateKey: "", currentNodeIds: [], failedNodeIds: [], ...extra });
    const work = { sessionId: "dsh-l:work-1", cwd: "/w", approvalPolicy: null, createdAt: "2026-11-26T00:00:00Z", updatedAt: "2026-11-26T00:00:00Z" };
    const gateOld = c("building", { key: "a-gate-old", currentRunId: "run-ga" });
    const gateNew = c("gating", { key: "b-gate-new", currentRunId: "run-gb" });
    const failed = c("held", { key: "c-failed", currentRunId: "run-f" });   // 失败后引擎把阶段落到 held
    const running = c("building", { key: "d-running", currentRunId: "run-r" });
    const mine = c("building", { key: "e-mine", work });   // 没有存活执行、有活跃开工会话
    const mineV = c("verifying", { key: "f-mine", work });
    const inbox = c("inbox", { key: "g-inbox" });
    const triaged = c("triaged", { key: "h-triaged" });
    const gatingNoRun = c("gating", { key: "i-gating-no-run" });   // 存量「待拍板」托盘：展示归等你定（design-v2 §20 第 3 条）
    const retryReady = c("building", { key: "j-retry", currentRunId: "run-c" });   // 取消后的重试态：可再次开工
    const done = c("shipped", { key: "k-done", currentRunId: "run-ok" });
    const held = c("held", { key: "l-held" });
    const closedFailed = c("closed", { key: "m-closed", currentRunId: "run-f2" });   // 已关闭优先于失败
    const runs = [
      mkRun("run-ga", "waiting", { waitingSince: "2026-11-20T00:00:00Z" }),
      mkRun("run-gb", "waiting", { waitingSince: "2026-11-22T00:00:00Z" }),
      mkRun("run-f", "failed", { error: "boom", failedNodeIds: ["verify"] }),
      mkRun("run-r", "running", { currentNodeIds: ["build"] }),
      mkRun("run-c", "cancelled"),
      mkRun("run-ok", "succeeded"),
      mkRun("run-f2", "failed"),
      mkRun("run-stale", "failed"),   // 没有候选指向它：旧 run 留档，不该把任何候选拉进等你看
    ];
    const g = nextGroups({ candidates: [mine, triaged, done, gateNew, closedFailed, inbox, held, running, gateOld, gatingNoRun, failed, retryReady, mineV], runs });
    assert.deepEqual(NEXT_GROUP_ORDER, ["check", "decide", "working", "done", "shelved"]);
    assert.deepEqual(g.map((x) => x.id), NEXT_GROUP_ORDER, "五组恒按固定次序返回");
    const group = (id) => g.find((x) => x.id === id);
    const keys = (id) => group(id).items.map((it) => it.candidate.key);
    const kinds = (id) => group(id).items.map((it) => it.kind);
    assert.deepEqual(keys("check"), ["c-failed", "a-gate-old", "b-gate-new"], "失败最上面，闸门卡最久等待优先");
    assert.deepEqual(kinds("check"), ["failed", "gate", "gate"]);
    assert.deepEqual(keys("working"), ["d-running", "e-mine", "f-mine"], "它在做在前，你在做在后");
    assert.deepEqual(kinds("working"), ["run", "session", "session"]);
    assert.deepEqual(keys("decide"), ["h-triaged", "g-inbox", "i-gating-no-run", "j-retry"], "保持候选原序");
    assert.deepEqual(kinds("decide"), ["decide", "decide", "decide", "decide"]);
    assert.deepEqual(keys("done"), ["k-done"]);
    assert.deepEqual(keys("shelved"), ["m-closed", "l-held"]);
    assert.equal(group("check").items[1].run, runs[0], "条目带候选当前执行的摘要（同一引用）");
    assert.equal(group("decide").items[0].candidate, triaged, "条目带候选（同一引用）");
    assert.equal(group("decide").items[3].run.status, "cancelled", "重试态的 run 摘要仍随条目携带");
    const empty = nextGroups({ candidates: [], runs: [] });
    assert.deepEqual(empty.map((x) => [x.id, x.items.length]), NEXT_GROUP_ORDER.map((id) => [id, 0]), "空输入也返回五组");
  });

  test("nextCount：角标与页头计数只算 等你看 + 等你定（D6）；needsReview 口径不动", async () => {
    const { nextCount, nextGroups, needsReview } = await import("../src/client/logic.mjs");
    const mkRun = (id, status, extra = {}) => ({ id, status, candidateKey: "", waitingGate: "g2", waitingGateId: "G2", failedNodeIds: [], ...extra });
    const gate = c("building", { key: "o/r#issue#1", currentRunId: "run-g" });
    const failed = c("held", { key: "o/r#issue#2", currentRunId: "run-f" });
    const triaged = c("triaged", { key: "o/r#issue#3" });
    const running = c("building", { key: "o/r#issue#4", currentRunId: "run-r" });
    const done = c("shipped", { key: "o/r#issue#5", currentRunId: "run-ok" });   // 未确认发版：旧口径计入，新口径不计
    const runs = [mkRun("run-g", "waiting"), mkRun("run-f", "failed"), mkRun("run-r", "running"), mkRun("run-ok", "succeeded")];
    const candidates = [gate, failed, triaged, running, done];
    assert.deepEqual(nextCount({ candidates, runs }), { check: 2, decide: 1, count: 3 });
    assert.equal(nextCount({ candidates, runs }).count, nextGroups({ candidates, runs }).filter((x) => x.id === "check" || x.id === "decide").reduce((n, x) => n + x.items.length, 0), "与 nextGroups 同口径");
    assert.deepEqual(nextCount({}), { check: 0, decide: 0, count: 0 });
    assert.equal(needsReview({ candidates, runs }).count, 2, "旧口径不变：闸门等待 1 + 待发版 1（失败不计入）");
  });
```
  - 夹具：`mkRun` 造 run 摘要，只需 `id`、`status` 与个别字段——`nextGroups` 只读 `status`、`waitingSince`，并通过 `currentRunId` 找 run；文件顶部的 `c(stage, over)` 造候选。
- Step 2：运行并确认当前失败。
  - Run: `set -o pipefail; node --test test/logic.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 35`、`ℹ pass 33`、`ℹ fail 2`。两条新用例分别红在 `TypeError: nextGroups is not a function` 与 `TypeError: nextCount is not a function`。
- Step 3：写最小实现。`src/client/logic.mjs` 末尾追加：
```js

// ---- 新清单分组（design-v2 §21；A1 第一批）：清单按「下一步谁动」归组，展示层派生，stage 枚举不动 ----
// needsReview 是旧「待我确认」页的口径（闸门等待 + 待发版），本函数不改它。
// 次序固定：check（等你看）→ decide（等你定）→ working（在做的）→ done（做完了）→ shelved（先不做的）；
// 空组照常返回，画不画标题由渲染层定。每条的 kind：check 下 failed（失败，排最上面）/ gate（停在闸门等你点头），
// working 下 run（它在做）/ session（你在做）；其余三组与组名相同。判定自上而下命中即止：
//   存活执行（waiting / running）优先于阶段——等你看 / 在做的；
//   已交付 → 做完了；已关闭 → 先不做的（主人关掉的，即使当前执行失败也不再催）；
//   当前执行失败 → 等你看（失败后引擎把阶段落到 held，所以要先于 held 判）；
//   building / verifying 且有活跃开工会话（candidate.work，store.getWorkSession）→ 在做的（你在做）；
//   挂起 → 先不做的；其余（inbox / triaged / 没有执行的 gating / 取消后的重试态）→ 等你定。
export const NEXT_GROUP_ORDER = ["check", "decide", "working", "done", "shelved"];

export function nextGroups({ candidates, runs = [] } = {}) {
  const out = Object.fromEntries(NEXT_GROUP_ORDER.map((id) => [id, []]));
  for (const cand of candidates ?? []) {
    const run = runBlock(cand, runs);
    const stage = cand?.stage;
    const put = (group, kind) => out[group].push({ kind, candidate: cand, run });
    if (run?.status === "waiting") { put("check", "gate"); continue; }
    if (run?.status === "running") { put("working", "run"); continue; }
    if (stage === "shipped") { put("done", "done"); continue; }
    if (stage === "closed") { put("shelved", "shelved"); continue; }
    if (run?.status === "failed") { put("check", "failed"); continue; }
    if ((stage === "building" || stage === "verifying") && cand?.work) { put("working", "session"); continue; }
    if (stage === "held") { put("shelved", "shelved"); continue; }
    put("decide", "decide");
  }
  // 等你看：失败在最上面（D26），闸门卡最久等待优先（沿用待我确认页的排序）；在做的：它在做在前、你在做在后。其余保持候选原序。
  const gateItems = out.check.filter((it) => it.kind === "gate");
  out.check = [...out.check.filter((it) => it.kind === "failed"), ...sortGateRunsByWait(gateItems.map((it) => it.run)).map((r) => gateItems.find((it) => it.run === r))];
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
```
  - Change: 新增三个导出。归组自上而下命中即止：存活执行（`waiting` 进等你看、`running` 进在做的）优先于阶段；已交付进做完了；已关闭进先不做的（主人关掉的，即使当前执行失败也不再催）；当前执行失败进等你看（失败后引擎把阶段落到 `held`，所以要先于 `held` 判）；`building` / `verifying` 且有活跃开工会话进在做的；`held` 进先不做的；其余进等你定。等你看内失败排最上面、闸门卡最久等待优先；在做的内它在做在前、你在做在后。
- Step 4：运行并确认通过。
  - Run: `set -o pipefail; node --test test/logic.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 35`、`ℹ pass 35`、`ℹ fail 0`。
  - Run: `set -o pipefail; npm test 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 424`、`ℹ pass 424`、`ℹ fail 0`。
- Step 5：可选 checkpoint commit。仓约要求 `lib/client.js` 随源码同 commit 入库，所以先 `npm run build`，再 `git add src/client/logic.mjs test/logic.test.mjs lib/client.js lib/host.js && git commit -m "feat(logic): 新清单分组纯函数 nextGroups / nextCount"`（pre-commit 钩子会跑一遍全量）。

### Task 2: 新建 `nextRows.mjs`（分组、折叠行与展开区分派）

- 目标：立起新清单的骨架组件——把 `nextGroups` 的输出画成分组标题与两行折叠行，并把展开区分派写成一个函数。本任务只登记骨架，四类新展开区在 Task 3、Task 4 登记，发版标记在 Task 5 登记。
- Files:
  - Create: `src/client/components/nextRows.mjs`
  - Modify: `src/client/locale/zh-CN.mjs`、`src/client/locale/en.mjs`（`delivery` 行之后各插一行 `next`）
  - Test: `test/client-render.test.mjs`
- 验证范围：client-render 两条新用例由红转绿；i18n、locale-parity、design-lint 不变。
- 接口契约:
  - Consumes: `renderRow`（`candidateRow.mjs`，本批不改）、`stateDotEl`（六态点）；词典 `next.*`。
  - Produces: `nextGroupLabel(id, t)`；`renderNextList(container, groups, { t, foldOpen, row, detail, decorate })`——`row(item)` 返回传给 `renderRow` 的选项对象，`detail(item)` 返回展开区回调（`renderRow` 以 `(detailEl, candidate)` 调它），`decorate(rowEl, item)` 可选；`nextDetail(detail, item, ctx)`——按 `item.kind` 查登记表，查到就调，查不到走 `ctx.rowActions?.(detail, item.candidate)`；`decorateNextRow(rowEl, item, ctx)`——同样按 `kind` 查登记表。Task 3–5 往登记表加函数，Task 6 接线。
- Step 1：写失败测试。`test/client-render.test.mjs` 末尾追加：
```js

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

test("nextRows nextDetail / decorateNextRow：没登记的 kind（等你定 / 做完了 / 先不做的）走旧 rowActions；没有 rowActions 时什么都不画（给第二批的接缝）", async () => {
  const { nextDetail, decorateNextRow } = await import("../src/client/components/nextRows.mjs");
  const calls = [];
  const detail = new FakeElement("div");
  const cand = { key: "o/r#issue#1" };
  nextDetail(detail, { kind: "decide", candidate: cand }, { rowActions: (d, c) => calls.push([d, c]) });
  assert.deepEqual(calls, [[detail, cand]], "等你定走旧 rowActions（第二批换成新的三块展开区）");
  const bare = new FakeElement("div");
  nextDetail(bare, { kind: "done", candidate: cand }, {});
  assert.equal(bare.children.length, 0, "没有 rowActions 时展开区为空");
  const row = new FakeElement("div");
  decorateNextRow(row, { kind: "decide", candidate: cand }, {});
  assert.equal(row.children.length, 0, "没登记的 kind 不往行上追加东西");
});
```
- Step 2：运行并确认当前失败。
  - Run: `set -o pipefail; node --test test/client-render.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 84`、`ℹ pass 82`、`ℹ fail 2`。两条新用例都红在 `Error [ERR_MODULE_NOT_FOUND]: Cannot find module '…/src/client/components/nextRows.mjs'`。
- Step 3：写最小实现。
  - 新建 `src/client/components/nextRows.mjs`，全文如下：
```js
import { stateDotEl } from "./stateDot.mjs";
import { renderRow } from "./candidateRow.mjs";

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
```
  - `src/client/locale/zh-CN.mjs`：把下面这行（文件里恰好一处）
```js
  delivery: { pending: "待合并", merged: "已合并", closed: "已关闭" },
```
    替换为：
```js
  delivery: { pending: "待合并", merged: "已合并", closed: "已关闭" },
  next: { check: "等你看", decide: "等你定", working: "在做的", done: "做完了", shelved: "先不做的" },
```
  - `src/client/locale/en.mjs`：把下面这行（文件里恰好一处）
```js
  delivery: { pending: "Awaiting merge", merged: "Merged", closed: "Closed" },
```
    替换为：
```js
  delivery: { pending: "Awaiting merge", merged: "Merged", closed: "Closed" },
  next: { check: "Check", decide: "Decide", working: "Working", done: "Done", shelved: "Shelved" },
```
  - Change: 新组件四个导出加两个按 `kind` 登记的表（`DETAIL_RENDERERS`、`ROW_DECORATORS`，本任务为空）。组名与计数沿用旧分组头的写法「组名 · N」，标题前加六态点（等你看 `gating`、等你定 `idle`、在做的 `running`、做完了 `done`、先不做的 `idle`）。做完了、先不做的画成 `<details class="nxfold">`，开合写回调用方的 `foldOpen`，paint 全量重建后不丢。
  - 词典替换只做一次。做完核对：`grep -c '^  next: ' src/client/locale/zh-CN.mjs src/client/locale/en.mjs` → 两处都是 `1`（重复执行会把同一键写两行）。
- Step 4：运行并确认通过。
  - Run: `set -o pipefail; node --test test/client-render.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 84`、`ℹ pass 84`、`ℹ fail 0`。
  - Run: `set -o pipefail; for f in i18n locale-parity design-lint; do node --test "test/$f.test.mjs" 2>&1 | grep -E "^ℹ (tests|pass|fail)" | tr '\n' ' '; echo; done`
  - Expected: 三行依次 `ℹ tests 6 ℹ pass 6 ℹ fail 0`、`ℹ tests 1 ℹ pass 1 ℹ fail 0`、`ℹ tests 1 ℹ pass 1 ℹ fail 0`。
  - Run: `set -o pipefail; npm test 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 426`、`ℹ pass 426`、`ℹ fail 0`。
- Step 5：可选 checkpoint commit（同 Task 1 Step 5 的做法）：`npm run build` 后 `git add src/client/components/nextRows.mjs src/client/locale/zh-CN.mjs src/client/locale/en.mjs test/client-render.test.mjs lib/client.js lib/host.js && git commit -m "feat(client): 新清单分组骨架 nextRows.mjs"`。

### Task 3: `nextRows.mjs` 等你看的两张卡（放行卡、失败区）

- 目标：把旧「待我确认」页的放行卡与失败区搬进行内展开区，解释文案与按钮行为照搬；这两种折叠行各加一句状态。
- Files:
  - Modify: `src/client/components/nextRows.mjs`（文件头的 import 块替换一次；文件末尾追加）
  - Test: `test/client-render.test.mjs`
- 验证范围：client-render 两条新用例由红转绿；本任务不新增词典键，i18n、locale-parity、design-lint 不变。
- 接口契约:
  - Consumes: Task 2 的登记表 `DETAIL_RENDERERS`、`ROW_DECORATORS`；既有词典键 `review.*`、`actions.cancelRun`、`actions.retryRun`、`nodeType.*`、`run.status.waiting`、`run.status.failed`、`errors.*`；`logic.mjs` 的 `errorText`、`formatDuration`、`gateWaitInfo`；`uiFeedback.mjs` 的 `withPending`。
  - Produces: `DETAIL_RENDERERS.gate`、`DETAIL_RENDERERS.failed`、`ROW_DECORATORS.gate`、`ROW_DECORATORS.failed`；文件内共用件 `btn`、`line`、`rowAct`、`appendStatus`、`nodeTypeLabel`（Task 4、Task 5 复用）。`ctx` 的形状从此固定：`{ t, view, api, runs, templates, rowActions, openWorkSession, nowMs }`。
- Step 1：写失败测试。`test/client-render.test.mjs` 末尾追加：
```js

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
  note.value = "LGTM";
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

test("nextRows 失败区：错误原文 + 每个失败节点一个「重试该节点」+「取消执行」；折叠行上放行卡与失败卡各一句状态（design-v2 §21 D26，A1 第一批照现状搬）", async () => {
  const { nextDetail, decorateNextRow } = await import("../src/client/components/nextRows.mjs");
  const NOW = Date.parse("2026-11-27T02:00:00Z");
  const calls = [];
  const api = {
    runRetry: async (...args) => { calls.push(["runRetry", ...args]); return { ok: true }; },
    runCancel: async (...args) => { calls.push(["runCancel", ...args]); return { ok: true }; },
  };
  const ctx = { t, api, templates: [], runs: [], nowMs: NOW, view: { reload: async () => {} } };
  const cand = { key: "o/r#issue#8", repo: "o/r", number: 8, title: "t" };
  const run = { id: "run-f", status: "failed", error: "exit 1: 存在未提交改动", failedNodeIds: ["verify", "mr-open"], nodeStatuses: [] };
  const detail = new FakeElement("div");
  nextDetail(detail, { kind: "failed", candidate: cand, run }, ctx);
  assert.ok(detail.textContent.includes("exit 1: 存在未提交改动"), "错误原文在场");
  const button = (root, label) => find(root, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === label)[0];
  const settle = () => new Promise((r) => setTimeout(r, 5));
  assert.ok(button(detail, t("actions.retryRun") + " verify") && button(detail, t("actions.retryRun") + " mr-open"), "每个失败节点一个重试按钮");
  click(button(detail, t("actions.retryRun") + " verify"));
  await settle();
  click(button(detail, t("actions.cancelRun")));
  await settle();
  assert.deepEqual(calls, [["runRetry", "run-f", "verify"], ["runCancel", "run-f", "user"]]);
  const gateRow = new FakeElement("div");
  decorateNextRow(gateRow, { kind: "gate", candidate: cand, run: { id: "run-g", status: "waiting", waitingSince: "2026-11-27T00:00:00Z" } }, ctx);
  assert.equal(byClass(gateRow, "nxstatus")[0].textContent, t("run.status.waiting") + " · " + t("review.waited").replace("{d}", "2h"), "放行卡：待你放行 · 已等多久");
  const failedRow = new FakeElement("div");
  decorateNextRow(failedRow, { kind: "failed", candidate: cand, run }, ctx);
  assert.equal(byClass(failedRow, "nxstatus")[0].textContent, t("run.status.failed") + " · exit 1: 存在未提交改动", "失败卡：失败 · 错误原文");
});
```
  - 夹具：run 摘要要带 `templateId`——那是 `state.runs` 里 `summarizeRun` 自带的字段，缺了 `gateWaitInfo` 找不到模板，放行卡会退到通用解释（「已等」一行照常，第二行变成「run 停在 交付前 等你放行。」）。`nowMs` 固定成 `2026-11-27T02:00:00Z`，`waitingSince` 是两小时前，所以「已等待」是 `2h`。
- Step 2：运行并确认当前失败。
  - Run: `set -o pipefail; node --test test/client-render.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 86`、`ℹ pass 84`、`ℹ fail 2`。两条新用例分别红在 `AssertionError [ERR_ASSERTION]: 已等 2 小时` 与 `AssertionError [ERR_ASSERTION]: 错误原文在场`——`gate`、`failed` 还没登记，分派落到空的旧 `rowActions`，展开区什么都没画。
- Step 3：写最小实现。
  - `src/client/components/nextRows.mjs` 文件头：把下面两行（文件开头，恰好一处）
```js
import { stateDotEl } from "./stateDot.mjs";
import { renderRow } from "./candidateRow.mjs";
```
    替换为：
```js
import { errorText, formatDuration, gateWaitInfo } from "../logic.mjs";
import { stateDotEl } from "./stateDot.mjs";
import { renderRow } from "./candidateRow.mjs";
import { withPending } from "./uiFeedback.mjs";
```
  - 同一文件末尾追加：
```js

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
```
  - Change: 放行卡沿用旧页的四行解释（已等、上游完成与停在哪道闸、放行后继续并逐节点带类型、驳回后果）、备注框与三个按钮，路由不变：放行与驳回走 `/dsh-l/run/gate`（带备注），取消执行走 `/dsh-l/run/cancel`。失败区沿用「每个失败节点一个重试该节点」与「取消执行」，路由 `/dsh-l/run/retry`、`/dsh-l/run/cancel`。两类动作统一经 `rowAct`：成功重载，失败把人话写进置顶的错误行、不重载。备注框没填时发空串（`note.value ?? ""`——真实 DOM 里本就是空串，桩里是 `undefined`）。折叠行尾各追加一枚状态 chip：放行卡「待你放行 · 已等待 2h」，失败卡「失败 · 错误原文（截 80 字）」。
  - 对已失败的执行点，「取消执行」不是死按钮：引擎把这次执行标成已取消，阶段回到可再次开工的已分诊（`engine.cancelRun` → `syncStage`）。
- Step 4：运行并确认通过。
  - Run: `set -o pipefail; node --test test/client-render.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 86`、`ℹ pass 86`、`ℹ fail 0`。
  - Run: `set -o pipefail; for f in i18n locale-parity design-lint; do node --test "test/$f.test.mjs" 2>&1 | grep -E "^ℹ (tests|pass|fail)" | tr '\n' ' '; echo; done`
  - Expected: 三行依次 `ℹ tests 6 ℹ pass 6 ℹ fail 0`、`ℹ tests 1 ℹ pass 1 ℹ fail 0`、`ℹ tests 1 ℹ pass 1 ℹ fail 0`。
  - Run: `set -o pipefail; npm test 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 428`、`ℹ pass 428`、`ℹ fail 0`。
- Step 5：可选 checkpoint commit（做法同 Task 1 Step 5）：`npm run build` 后 `git add src/client/components/nextRows.mjs test/client-render.test.mjs lib/client.js lib/host.js && git commit -m "feat(client): 等你看的放行卡与失败区搬进行内展开区"`。

### Task 4: `nextRows.mjs` 在做的两种行（它在做、你在做）

- 目标：「在做的」收两种行。它在做：进度一句、打开各执行的会话、「让它停下」；你在做：「打开对话」，「更多」里是「交付了」与「不做了」。两种折叠行各加一句状态。
- Files:
  - Modify: `src/client/components/nextRows.mjs`（`logic.mjs` 那行 import 替换一次；文件末尾追加）
  - Modify: `src/client/locale/zh-CN.mjs`、`src/client/locale/en.mjs`（`next` 那一行扩键）
  - Test: `test/client-render.test.mjs`
- 验证范围：client-render 两条新用例由红转绿；i18n、locale-parity、design-lint 不变。
- 接口契约:
  - Consumes: Task 3 的共用件 `btn`、`line`、`rowAct`、`appendStatus` 与登记表 `DETAIL_RENDERERS`、`ROW_DECORATORS`；`logic.mjs` 的 `formatRelative`；既有词典键 `run.workspaceCloning`、`sessions.open`、`sessions.badgeMissing`、`actions.more`；`ctx.openWorkSession`（workbench.mjs 的 `extend.openWorkSession`）。
  - Produces: 导出 `progressText(run, t)`；`DETAIL_RENDERERS.run`、`DETAIL_RENDERERS.session`、`ROW_DECORATORS.run`、`ROW_DECORATORS.session`；词典 `next.progress`、`next.stop`、`next.openTalk`、`next.openedAgo`、`next.deliver`、`next.wontDo`（第二批的行会复用 `next.wontDo`）。
- Step 1：写失败测试。`test/client-render.test.mjs` 末尾追加：
```js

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
```
  - 夹具：`candidate.work` 的形状是 `store.getWorkSession` 的活跃行（`sessionId`、`cwd`、`approvalPolicy`、`createdAt`、`updatedAt`）。`nowMs` 固定成 `2026-11-29T12:00:00Z`，`createdAt` 是三天前，所以行上写「上次打开 3d」。
- Step 2：运行并确认当前失败。
  - Run: `set -o pipefail; node --test test/client-render.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 88`、`ℹ pass 86`、`ℹ fail 2`。两条新用例分别红在 `TypeError: Cannot read properties of undefined (reading 'textContent')` 与 `TypeError: Cannot read properties of undefined (reading 'onclick')`——`run`、`session` 还没登记，展开区是空的。
- Step 3：写最小实现。
  - `src/client/components/nextRows.mjs`：把下面这行（文件开头，恰好一处）
```js
import { errorText, formatDuration, gateWaitInfo } from "../logic.mjs";
```
    替换为：
```js
import { errorText, formatDuration, formatRelative, gateWaitInfo } from "../logic.mjs";
```
  - 同一文件末尾追加：
```js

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
```
  - `src/client/locale/zh-CN.mjs`：把下面这行（恰好一处）
```js
  next: { check: "等你看", decide: "等你定", working: "在做的", done: "做完了", shelved: "先不做的" },
```
    替换为：
```js
  next: { check: "等你看", decide: "等你定", working: "在做的", done: "做完了", shelved: "先不做的", progress: "正在做：{nodes}", stop: "让它停下", openTalk: "打开对话", openedAgo: "上次打开 {t}", deliver: "交付了", wontDo: "不做了" },
```
  - `src/client/locale/en.mjs`：把下面这行（恰好一处）
```js
  next: { check: "Check", decide: "Decide", working: "Working", done: "Done", shelved: "Shelved" },
```
    替换为：
```js
  next: { check: "Check", decide: "Decide", working: "Working", done: "Done", shelved: "Shelved", progress: "Working on: {nodes}", stop: "Stop it", openTalk: "Open the conversation", openedAgo: "Last opened {t}", deliver: "Mark as delivered", wontDo: "Won't do" },
```
  - Change: 它在做的展开区第一行是进度（`progressText`：在途节点按模板节点名列出，克隆中沿用「工作区克隆中」），其后沿用清单行原有的会话入口——按候选汇总全部执行（新→旧）的会话、同一会话去重、逐个「打开 · 节点名」，最后一枚是「让它停下」（`/dsh-l/run/cancel`）。你在做的展开区是「打开对话」加一个「更多」：「交付了」走 `/dsh-l/work/deliver`，「不做了」先 `/dsh-l/work/end` 再 `/dsh-l/candidate/stage` 把阶段移到 `held`，结束失败就停在第一步。行尾状态：它在做是进度那一句，你在做是「上次打开 {t}」。英文里 `next.wontDo` 用定稿的 Won't do。
- Step 4：运行并确认通过。
  - Run: `set -o pipefail; node --test test/client-render.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 88`、`ℹ pass 88`、`ℹ fail 0`。
  - Run: `set -o pipefail; for f in i18n locale-parity design-lint; do node --test "test/$f.test.mjs" 2>&1 | grep -E "^ℹ (tests|pass|fail)" | tr '\n' ' '; echo; done`
  - Expected: 三行依次 `ℹ tests 6 ℹ pass 6 ℹ fail 0`、`ℹ tests 1 ℹ pass 1 ℹ fail 0`、`ℹ tests 1 ℹ pass 1 ℹ fail 0`。
  - Run: `set -o pipefail; npm test 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 430`、`ℹ pass 430`、`ℹ fail 0`。
- Step 5：可选 checkpoint commit（做法同 Task 1 Step 5）：`npm run build` 后 `git add src/client/components/nextRows.mjs src/client/locale/zh-CN.mjs src/client/locale/en.mjs test/client-render.test.mjs lib/client.js lib/host.js && git commit -m "feat(client): 在做的两种行——它在做、你在做"`。

### Task 5: `nextRows.mjs` 做完了行上的发版标记

- 目标：「确认已发版」不再是一张卡，降为「做完了」行上一枚可点的标记；路由 `/dsh-l/release/confirm` 不变。
- Files:
  - Modify: `src/client/components/nextRows.mjs`（文件末尾追加）
  - Modify: `src/client/locale/zh-CN.mjs`、`src/client/locale/en.mjs`（`next` 那一行再扩一枚键）
  - Test: `test/client-render.test.mjs`
- 验证范围：client-render 一条新用例由红转绿；i18n、locale-parity、design-lint 不变。
- 接口契约:
  - Consumes: Task 3 的 `btn` 与登记表 `ROW_DECORATORS`；既有词典键 `review.confirm`；`logic.mjs` 的 `errorText`。
  - Produces: `ROW_DECORATORS.done`；词典 `next.released`。
- Step 1：写失败测试。`test/client-render.test.mjs` 末尾追加：
```js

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
```
- Step 2：运行并确认当前失败。
  - Run: `set -o pipefail; node --test test/client-render.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 89`、`ℹ pass 88`、`ℹ fail 1`。红在 `TypeError: Cannot read properties of undefined (reading 'tagName')`——`done` 还没登记，行尾没有标记。
- Step 3：写最小实现。
  - `src/client/components/nextRows.mjs` 末尾追加：
```js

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
```
  - `src/client/locale/zh-CN.mjs`：把下面这行（恰好一处）
```js
  next: { check: "等你看", decide: "等你定", working: "在做的", done: "做完了", shelved: "先不做的", progress: "正在做：{nodes}", stop: "让它停下", openTalk: "打开对话", openedAgo: "上次打开 {t}", deliver: "交付了", wontDo: "不做了" },
```
    替换为：
```js
  next: { check: "等你看", decide: "等你定", working: "在做的", done: "做完了", shelved: "先不做的", progress: "正在做：{nodes}", stop: "让它停下", openTalk: "打开对话", openedAgo: "上次打开 {t}", deliver: "交付了", wontDo: "不做了", released: "已发版" },
```
  - `src/client/locale/en.mjs`：把下面这行（恰好一处）
```js
  next: { check: "Check", decide: "Decide", working: "Working", done: "Done", shelved: "Shelved", progress: "Working on: {nodes}", stop: "Stop it", openTalk: "Open the conversation", openedAgo: "Last opened {t}", deliver: "Mark as delivered", wontDo: "Won't do" },
```
    替换为：
```js
  next: { check: "Check", decide: "Decide", working: "Working", done: "Done", shelved: "Shelved", progress: "Working on: {nodes}", stop: "Stop it", openTalk: "Open the conversation", openedAgo: "Last opened {t}", deliver: "Mark as delivered", wontDo: "Won't do", released: "Released" },
```
  - Change: 已交付且 `release.confirmedAt` 为空的行，行尾一枚按钮「确认已发版」（沿用 `review.confirm`），点了调 `api.releaseConfirm(key, "")` 并重载；已确认的换成一枚不可点的「已发版」。行是折叠的、没有展开区，失败把人话写回标记本身并加 `is-error` 类。
- Step 4：运行并确认通过。
  - Run: `set -o pipefail; node --test test/client-render.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 89`、`ℹ pass 89`、`ℹ fail 0`。
  - Run: `set -o pipefail; for f in i18n locale-parity design-lint; do node --test "test/$f.test.mjs" 2>&1 | grep -E "^ℹ (tests|pass|fail)" | tr '\n' ' '; echo; done`
  - Expected: 三行依次 `ℹ tests 6 ℹ pass 6 ℹ fail 0`、`ℹ tests 1 ℹ pass 1 ℹ fail 0`、`ℹ tests 1 ℹ pass 1 ℹ fail 0`。
  - Run: `set -o pipefail; npm test 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 431`、`ℹ pass 431`、`ℹ fail 0`。
- Step 5：可选 checkpoint commit（做法同 Task 1 Step 5）：`npm run build` 后 `git add src/client/components/nextRows.mjs src/client/locale/zh-CN.mjs src/client/locale/en.mjs test/client-render.test.mjs lib/client.js lib/host.js && git commit -m "feat(client): 确认已发版降为做完了行上的标记"`。

### Task 6: `workbench.mjs` 接线（清单改用新分组，计数改口径）

- 目标：清单视图改调 `renderNextList`，展开区经 `nextDetail` 分派；页头与侧栏角标计数改 `nextCount`；补样式与折叠开合状态。接上之后，放行卡、失败卡、在做的两种行、发版标记第一次在界面上出现。
- Files:
  - Modify: `src/client/components/workbench.mjs`（六处替换，每处恰好命中一次：两行 import、CSS 数组、`foldOpen`、页头计数、清单循环）
  - Test: `test/client-render.test.mjs`
- 验证范围：client-render 两条新用例由红转绿；原有 82 条一条不改（没有被新分组取代的断言）；i18n、locale-parity、design-lint 不变。
- 接口契约:
  - Consumes: Task 1 的 `nextGroups`、`nextCount`；Task 2–5 的 `renderNextList`、`nextDetail`、`decorateNextRow`；`mountWorkbench` 的 deps seam `a`（`deps.api ?? api`）与 `extend.rowActions`、`extend.openWorkSession`。
  - Produces: 清单视图的新结构——`section.group.nxgroup[data-group=check|decide|working]`、`details.nxfold[data-group=done|shelved]`、行尾 `chip.nxstatus`、`button.nxrelease`（装机核验与第二批的定位锚）；`nextDetail` 的 `ctx` 组装点。第二批只改 `nextRows.mjs`，这个调用点不用再动。
- Step 1：写失败测试。`test/client-render.test.mjs` 末尾追加：
```js

test("workbench 清单改按「下一步谁动」分组：等你看→等你定→在做的，做完了/先不做的各折成一行；角标与页头计数只算前两组；五个旧标签页仍在；只有等你定的行走旧 rowActions（design-v2 §21 D2/D6/D25，A1 第一批）", async () => {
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
  assert.equal(find(shadow, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("badge.pending").replace("{n}", "3")).length, 1, "页头计数同一口径");
  for (const label of [t("tabs.list"), t("tabs.board"), t("tabs.review"), t("tabs.sessions"), t("tabs.roles")]) {
    assert.ok(find(shadow, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === label).length >= 1, "旧标签页仍在：" + label);
  }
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
  assert.deepEqual(buttons(detailOf("o/r#issue#2")), [t("actions.retryRun") + " verify", t("actions.cancelRun")], "失败区在等你看");
  open("o/r#issue#3");
  assert.deepEqual(legacy, ["o/r#issue#3"], "只有等你定的行调旧 rowActions");
  assert.equal(byClass(detailOf("o/r#issue#3"), "legacy").length, 1);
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
  assert.deepEqual([...new Set(legacy)], ["o/r#issue#3"], "其余新分组的行都没走旧 rowActions（展开着的行每次全量重绘都会再调一次 rowActions，属既有行为，所以按去重后的集合比）");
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
```
  - 夹具：state 桩的候选自带 `currentRunId` / `work`，run 摘要自带 `candidateKey` 与 `nodeStatuses`（与 `getState`、`summarizeRun` 的字段一致）。桩里的 `FakeElement` 构造函数只收 `tag`，类名要另设。展开着的行每次全量重绘都会再调一次 `rowActions`（既有行为），所以「谁走了旧 rowActions」按去重后的集合比。
- Step 2：运行并确认当前失败。
  - Run: `set -o pipefail; node --test test/client-render.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 91`、`ℹ pass 89`、`ℹ fail 2`。两条新用例分别红在 `AssertionError [ERR_ASSERTION]: 三个不折叠的组，次序固定` 与 `TypeError: Cannot read properties of undefined (reading 'open')`——清单还是旧的六个阶段分组，没有 `nxfold`。
- Step 3：写最小实现。`src/client/components/workbench.mjs` 六处替换。
  - ① 文件头，把下面这行（恰好一处）
```js
import { groupCandidates, filterCandidates, needsReview, runBlock, facetCounts, loadPins, savePins, makePinId } from "../logic.mjs";
```
    替换为：
```js
import { filterCandidates, nextGroups, nextCount, facetCounts, loadPins, savePins, makePinId } from "../logic.mjs";
```
  - ② 同在文件头，把下面这行（恰好一处）
```js
import { renderRow } from "./candidateRow.mjs";
```
    替换为：
```js
import { renderNextList, nextDetail, decorateNextRow } from "./nextRows.mjs";
```
  - ③ CSS 数组里，把下面这行（恰好一处）
```js
  ".detail .reason{margin:0;color:color-mix(in srgb,currentColor 75%,transparent)}",
```
    替换为：
```js
  ".detail .reason{margin:0;color:color-mix(in srgb,currentColor 75%,transparent)}",
  /* ── 新清单分组（design-v2 §21；A1 第一批）：分组头带六态点；做完了 / 先不做的 各折成一行；行内展开区的解释行、节点行、按钮行 ── */
  ".nxgroup>h3{display:flex;align-items:center;gap:8px}",
  ".nxfold{margin-top:12px}",
  ".nxfold>summary{cursor:pointer;font-size:12px;font-weight:600;letter-spacing:.02em;color:color-mix(in srgb,currentColor 72%,transparent)}",
  ".nxfold>summary .stdot{display:inline-block;vertical-align:middle;margin-right:6px}",
  ".nxline{color:color-mix(in srgb,currentColor 75%,transparent)}",
  ".nxerrtext{overflow-wrap:anywhere}",
  ".nxacts{display:flex;gap:6px;flex-wrap:wrap;align-items:center}",
  ".nxnote{width:100%;max-width:100%}",
  ".nxnodes{display:flex;flex-direction:column;gap:4px}",
  ".nxnode{display:flex;gap:6px;align-items:center}",
  ".nxstatus{color:color-mix(in srgb,currentColor 72%,transparent)}",
  ".nxrelease{font:inherit;font-size:11px;padding:0 7px;border-radius:999px;border:1px solid color-mix(in srgb,currentColor 22%,transparent);background:transparent;color:color-mix(in srgb,currentColor 72%,transparent);cursor:pointer;white-space:nowrap}",
  ".nxrelease.is-error{color:color-mix(in srgb,#d1242f 85%,currentColor);border-color:color-mix(in srgb,#d1242f 45%,transparent)}",
```
  - ④ `mountWorkbench` 的闭包状态里，把下面这行（恰好一处）
```js
  const expanded = new Set();
```
    替换为：
```js
  const expanded = new Set();
  const foldOpen = {};   // 新清单折叠行（做完了 / 先不做的）的开合：paint 全量重建后保留；内存态，不进 store
```
  - ⑤ `paint` 里页头那一段，把下面三行（恰好一处）
```js
    // 待确认聚合（design-v2 §13.5）：页头 badge chip（N>0 才显）+ 侧栏 label 计数（badge.count 供 index label 读取）。
    const review = needsReview({ candidates: state?.candidates ?? [], runs: state?.runs ?? [] });
    badge.count = review.count;
```
    替换为：
```js
    // 角标与页头计数（design-v2 §21 D6）：只算 等你看 + 等你定（N>0 才显页头 chip；badge.count 供侧栏 label 读取）。
    // needsReview 是旧「待我确认」页的口径（闸门等待 + 待发版），那一页自己算，这里不再用它。
    badge.count = nextCount({ candidates: state?.candidates ?? [], runs: state?.runs ?? [] }).count;
```
  - ⑥ `paint` 里清单的循环（`const list = filterCandidates(…)` 之后 `else` 分支的整个 `for`），把下面这块（恰好一处）
```js
      for (const group of groupCandidates(list, t)) {
        if (group.items.length === 0) continue;
        const sec = el("section", "group" + (group.dim ? " dim" : ""));
        sec.append(el("h3", null, group.label + " · " + group.items.length));
        for (const c of group.items) {
          const rowRun = runBlock(c, state?.runs ?? []);
          renderRow(sec, c, t, {
            expanded: expanded.has(c.key),
            onToggle: (key) => {
              if (expanded.has(key)) expanded.delete(key);
              else {
                expanded.add(key);
                if (rowRun && ["succeeded", "failed", "cancelled"].includes(rowRun.status)) seenRuns.add(rowRun.id);   // P0-2 已读记账
              }
              paint();
            },
            run: rowRun,
            seen: seenRuns.has(c.currentRunId),
            selectable: true,
            selected: selectedKeys.has(c.key),
            onToggleSelect: (key) => { if (selectedKeys.has(key)) selectedKeys.delete(key); else selectedKeys.add(key); paint(); },
            actions: extend?.rowActions ? (detail, cand) => extend.rowActions(detail, cand, { t, view, lang: getLang() }) : undefined,
          });
        }
        triage.append(sec);
      }
```
    替换为：
```js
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
          selectable: true,
          selected: selectedKeys.has(item.candidate.key),
          onToggleSelect: (key) => { if (selectedKeys.has(key)) selectedKeys.delete(key); else selectedKeys.add(key); paint(); },
        }),
        detail: (item) => (detailEl) => nextDetail(detailEl, item, {
          t, lang: getLang(), view, api: a, runs,
          templates: state?.workflow?.templates ?? [],
          rowActions: extend?.rowActions ? (detail, cand) => extend.rowActions(detail, cand, { t, view, lang: getLang() }) : undefined,
          openWorkSession: extend?.openWorkSession,
          nowMs: Date.now(),
        }),
        decorate: (rowEl, item) => decorateNextRow(rowEl, item, { t, view, api: a, nowMs: Date.now() }),
      });
```
  - Change: 清单不再按 `stage` 分六组，改把过滤后的候选与 run 摘要交给 `nextGroups`，再由 `renderNextList` 画分组、折叠行与展开区。行仍是 `renderRow` 画的，`expanded` / `seenRuns` / `selectedKeys` 三个既有闭包照旧经 `row(item)` 注入；`foldOpen` 是新增的闭包状态。页头 chip 与侧栏角标改读 `nextCount`；`needsReview`、`groupCandidates`、`runBlock`、`renderRow` 在本文件不再被引用，import 相应收窄（它们本身留在 `logic.mjs` / `candidateRow.mjs`，别处还在用）。样式只加类名，不写死底色；折叠行的 `<summary>` 保持原生 `display: list-item`，浏览器自带的展开三角留着当提示。
- Step 4：运行并确认通过。
  - Run: `set -o pipefail; node --test test/client-render.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 91`、`ℹ pass 91`、`ℹ fail 0`。
  - Run: `set -o pipefail; for f in i18n locale-parity design-lint; do node --test "test/$f.test.mjs" 2>&1 | grep -E "^ℹ (tests|pass|fail)" | tr '\n' ' '; echo; done`
  - Expected: 三行依次 `ℹ tests 6 ℹ pass 6 ℹ fail 0`、`ℹ tests 1 ℹ pass 1 ℹ fail 0`、`ℹ tests 1 ℹ pass 1 ℹ fail 0`。
  - Run: `set -o pipefail; npm test 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 433`、`ℹ pass 433`、`ℹ fail 0`。
- Step 5：可选 checkpoint commit（做法同 Task 1 Step 5）：`npm run build` 后 `git add src/client/components/workbench.mjs test/client-render.test.mjs lib/client.js lib/host.js && git commit -m "feat(client): 清单按「下一步谁动」分组，角标只算等你看加等你定"`。

### Task 7: 第一批收口（构建、全量、检测器、指纹）

- 目标：把第一批合成一次可构建的状态并取证——重建 `lib/`、全量、检测器集合比对、构建指纹，然后做本批的收口提交。
- Files:
  - Modify: `lib/client.js`、`lib/host.js`（`npm run build` 的产物，随源码同 commit 入库）
- 验证范围：构建退出码 0；全量 433；六个文件检测器新增条目 0；两份产物同一指纹。
- 接口契约:
  - Consumes: Task 1–6 的全部产出。
  - Produces: 构建指纹（`dsh-l-build:<12 位十六进制>`，装机核验拿它比对）。
- Step 1：改动前检查。还没构建时，产物里没有新代码。
  - Run: `grep -c -F "nextGroups" lib/client.js`
  - Expected: `0`（Task 1–6 的 Step 5 是可选提交，做过并构建过则是 `3`）。`grep -c` 计 0 时退出码是 1，这条单独跑，不入 `&&` 链。
- Step 2：构建。
  - Run: `npm run build; echo "exit=$?"`
  - Expected: 输出 `wrote lib/host.js` 与 `wrote lib/client.js build=<12 位十六进制>`，最后一行 `exit=0`。
- Step 3：指纹与产物。
  - Run:
    ```bash
    ID=$(grep -o 'dsh-l-build:[0-9a-f]*' lib/client.js | head -1 | cut -d: -f2); echo "$ID"; grep -c -F "$ID" lib/host.js; for s in nextGroups nextCount renderNextList nextDetail decorateNextRow nxgroup nxfold nxrelease; do printf "%s=%s " "$s" "$(grep -c -F "$s" lib/client.js)"; done; echo
    ```
  - Expected: 三行。第一行是 12 位十六进制；第二行 `1`（`lib/host.js` 带同一个指纹）；第三行 `nextGroups=3 nextCount=2 renderNextList=2 nextDetail=2 decorateNextRow=2 nxgroup=2 nxfold=4 nxrelease=4`。构建不压缩，标识符与类名原样进包；产物里的中文是 `\uXXXX` 形态，所以判据只用 ASCII 串。
- Step 4：全量与检测器。
  - Run: `set -o pipefail; npm test 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 433`、`ℹ pass 433`、`ℹ fail 0`。
  - Run: 在 `<仓库>` 根目录，先设两个环境变量再整段执行下面的脚本。`BASE` 取开工前最后一个提交（Task 0 Step 1 记下的那个；做过可选的 checkpoint 提交也仍用最早的那个）。
    ```bash
    BASE=<开工前最后一个提交>
    IMPECCABLE=<技能目录>/impeccable/scripts/impeccable
    ```
```bash
# 第一批收口：detector 逐文件集合比对（基线 = 本计划开工前的提交）。旧版文件须放在项目目录内（检测器只对项目内文件套用 DESIGN.md）；
# 去行号后的条目集合不得出现基线版没有的条目。在 <仓库> 根目录跑；BASE 设成开工前最后一个提交。
set -o pipefail
IMPECCABLE=${IMPECCABLE:-<技能目录>/impeccable/scripts/impeccable}
BASE=${BASE:?先设 BASE 为开工前最后一个提交}
norm() { jq -r '.[] | "\(.antipattern)|\(.snippet // "")"' | sort; }
rm -rf .detector-old
for f in src/client/components/nextRows.mjs src/client/components/workbench.mjs src/client/logic.mjs src/client/locale/zh-CN.mjs src/client/locale/en.mjs lib/client.js; do
  mkdir -p ".detector-old/$(dirname "$f")"; git show "$BASE:$f" > ".detector-old/$f" 2>/dev/null || : > ".detector-old/$f"
  norm < <("$IMPECCABLE" detect --json "$f") > .detector-old/new.txt
  norm < <("$IMPECCABLE" detect --json ".detector-old/$f") > .detector-old/old.txt
  echo "$f 旧=$(wc -l < .detector-old/old.txt) 新=$(wc -l < .detector-old/new.txt) 新增条目=$(comm -13 .detector-old/old.txt .detector-old/new.txt | wc -l)"
done
rm -rf .detector-old
```
  - Expected: 六行，每行「新增条目=0」。读数（副本实测，基线 `ba3a784`）：`nextRows.mjs` 旧 0 新 0、`workbench.mjs` 旧 11 新 11、`logic.mjs` 旧 0 新 0、两本词典旧 0 新 0、`lib/client.js` 旧 12 新 12。K0 先落地时基线换成 K0 之后的提交，读数以当时为准，判据仍是「新增条目=0」。
- Step 5：收口提交（pre-commit 钩子会再跑一遍全量）。
  - Run: `git add src/client/logic.mjs src/client/components/nextRows.mjs src/client/components/workbench.mjs src/client/locale/zh-CN.mjs src/client/locale/en.mjs test/logic.test.mjs test/client-render.test.mjs lib/client.js lib/host.js && git commit -m "feat(client): 新清单第一批——等你看的卡与分组、在做的两种行、发版标记"`
  - Expected: 提交成功；`git status --short` 只剩与本批无关的改动（设计文档与本计划文件各自另提，docs 独立）。

#### 第一批落地后的实机核验

时序：评审通过之后。重启须主人同意，`dshm_restart` 是当轮的最后一个动作，核验放到下一轮。

1. **先对指纹，再看界面。**
   - Run: `curl -s http://127.0.0.1:3080/dsh-l/health; echo; grep -o 'dsh-l-build:[0-9a-f]*' lib/client.js; systemctl show deepseek-harness.service -p ActiveEnterTimestamp; stat -c %y lib/host.js`
   - Expected: `health` 里的 `"build"` 与 `dsh-l-build:` 后面那 12 位相同；服务启动时间晚于 `lib/host.js` 的修改时间。对不上就是宿主还没加载新包，界面核验不算数。
2. **先清点样本，再决定哪几类看得到。**
   - Run:
    ```bash
    curl -s http://127.0.0.1:3080/dsh-l/state | node -e 'let s="";process.stdin.on("data",(d)=>{s+=d;}).on("end",()=>{const j=JSON.parse(s);const by=new Map(j.runs.map((r)=>[r.id,r]));const n={gate:0,failed:0,run:0,session:0,decide:0,done:0,shelved:0,release:0};for(const c of j.candidates){const r=c.currentRunId?by.get(c.currentRunId):null;if(r&&r.status==="waiting"){n.gate++;continue;}if(r&&r.status==="running"){n.run++;continue;}if(c.stage==="shipped"){n.done++;if(!c.release||!c.release.confirmedAt)n.release++;continue;}if(c.stage==="closed"){n.shelved++;continue;}if(r&&r.status==="failed"){n.failed++;continue;}if((c.stage==="building"||c.stage==="verifying")&&c.work){n.session++;continue;}if(c.stage==="held"){n.shelved++;continue;}n.decide++;}console.log(JSON.stringify(n),"角标应为",n.gate+n.failed+n.decide);});'
     ```
   - Expected: 一行 JSON 加「角标应为 N」。这是照 `nextGroups` 的判定另写的一遍清点，用来和界面互相印证。记下 `gate`、`failed`、`release` 三个数：放行卡、失败卡、发版标记各要其中一项大于 0 才看得到。
3. **结构。** 打开侧栏的「DSH Loop Forge」入口，停在「清单」标签页。在浏览器控制台里读工作台的 Shadow DOM（主栏与侧栏各有一个挂载点时，`querySelectorAll` 取正在看的那个）：
   ```js
   const host = [...document.querySelectorAll("[data-dsh-l-build]")].at(-1);
   console.log(host.getAttribute("data-dsh-l-build"));
   console.log([...host.shadowRoot.querySelectorAll(".group.nxgroup > h3")].map((h) => h.textContent));
   console.log([...host.shadowRoot.querySelectorAll(".nxfold > summary")].map((s) => s.textContent));
   ```
   - Expected: 第一行是第 1 步那个指纹；第二行只有有候选的组，次序是等你看、等你定、在做的，形如 `['等你看 · 2', '等你定 · 1', '在做的 · 2']`；第三行是 `['做完了 · N', '先不做的 · M']`。没有候选的组连标题都不出现（照写这份计划时的线上数据，只会看到 `['等你定 · 1']` 与 `['先不做的 · 16']`——以第 2 步的清点为准）。
4. **三张卡都在「等你看」。**
   - **放行卡**（第 2 步 `gate` ≥ 1 才有）：它排在「等你看」里，行尾一枚「待你放行 · 已等待 …」。展开后四行解释（已等待、上游完成了什么并停在哪道闸、放行后继续什么并逐节点带类型、驳回后果）、备注框，和「放行（继续下游）」「驳回（回退重跑）」「取消执行」三枚按钮。切到旧的「待我确认」标签页，同一张卡的内容一字不差。
     - 当前线上没有停在闸门的执行。要一条样本：在「等你定」里展开一条 Issue 候选，点「自动执行」，再点「确认执行」。这是真实的执行，花额度，会往插件数据目录克隆一份仓库，要主人在场同意。等第 2 步的 `gate` 变成 1 再回清单看。核完点「驳回」或「取消执行」把它收掉；不要为了核验点「放行」，放行会真的推送并开 PR。
   - **失败卡**（`failed` ≥ 1 才有）：排在「等你看」最上面，行尾「失败 · 错误原文」。展开是错误原文、「重试该节点 <节点名>」和「取消执行」。当前线上没有失败的执行；没有样本就记「未实测」，不要为了造样本去改坏仓库。
   - **发版标记**（`release` ≥ 1 才有）：点开「做完了」那一行，还没确认发版的行尾有一枚「确认已发版」，点它后变成不可点的「已发版」，旧「待我确认」页的「待发版确认」分区里它同时消失。当前线上没有已交付的候选；它只会在上面那条执行被放行、开了 PR 之后出现，走不走这一步由主人定。
5. **角标与页头计数。** 侧栏入口的名字是「待确认 (N) · DSH Loop Forge」，页头同一枚 chip 也是 N，N 等于第 2 步的「角标应为」。口径变了，数字和旧「待我确认」页对不上是预期的：旧口径把待发版算进去、把上游已关闭的排除在外，新口径只数等你看加等你定。照写这份计划时的线上数据，落地前没有角标、落地后是「待确认 (1)」。
6. **新旧并存。** 「清单 / 看板 / 待我确认 / 会话 / 角色」五个标签页都在；「待我确认」页还是原来三块。「等你定」里的行展开还是原来的样子（人工推翻、移到、G2 / G3 按钮、开工、自动执行），第二批才改。
7. **窄侧栏。** 把侧栏拖到 560px 以下（或在手机上打开）：分组头、两行折叠行、放行卡的三个按钮不溢出、不被裁切。
8. **无头探针（可选）。** `node scripts/ui-probe.cjs http://127.0.0.1:3080 <取证目录> <第 1 步的指纹>`，`<取证目录>/probe.log` 里应有 `PASS workbench mounted build=<同一个指纹>`。

记录口径：哪几类有样本、看到了什么、哪几类没有样本记「未实测」，逐条写进落地注记。

#### 第一批的终点

| 文件 | 起点 | 第一批后 | 增量来源 |
|---|---|---|---|
| logic | 33 | 35 | Task 1 +2 |
| client-render | 82 | 91 | Task 2 +2、Task 3 +2、Task 4 +2、Task 5 +1、Task 6 +2 |
| i18n / locale-parity / design-lint | 6 / 1 / 1 | 6 / 1 / 1 | 不变 |
| 其余 20 个文件 | 299 | 299 | 不变 |
| 全量 | 422 | 433 | +11 |

**逐任务累计**：Task 1 → 424；Task 2 → 426；Task 3 → 428；Task 4 → 430；Task 5 → 431；Task 6 → 433；Task 7（构建后）→ 433。

**既有断言一条没改**：client-render 原有 82 条、logic 原有 33 条照旧全绿；被新分组取代的只有清单里的六个阶段标题，此前没有用例断言它们。

**留给后面的**（不在第一批）：旧分组函数 `groupCandidates`、旧「待我确认」页与它的 `needsReview` 原样留着，A2 删；页头那枚 chip 点了仍跳旧「待我确认」页，A2 改；还没读的候选暂时归在「等你定」，D4 落地时改成刷新后自动读加一行提示；失败卡的新文案与三个按钮（D26）、放行卡的新文案（D27、D28）是之后 C 那份的事。

**第二批：行与开始按钮**（Task 8–17）。从第一批的终点起做（全量 433）。Task 8 是第一批的补钉，跟着第二批做。计数口径同上。

### Task 8: 放行卡认「上游已关闭」的留痕（第一批补钉）

- 目标：上游已关闭、执行还停在闸门的候选，卡上带出现有的「上游已关闭」标记，只给「取消执行」，行尾也写「上游已关闭」。
- Files:
  - Modify: `src/client/logic.mjs`（文件末尾追加）、`src/client/components/nextRows.mjs`（import 行、放行卡开头、行尾状态三处替换）
  - Test: `test/client-render.test.mjs`
- 验证范围：client-render 一条新用例由红转绿；既有用例不变。
- 接口契约:
  - Consumes: 候选 `history` 里的 `upstream-gone` 留痕（`store.sweepUpstream` 对在途候选只提示、不代作主）；既有词典键 `sessions.badgeGone`。
  - Produces: `upstreamGone(candidate) → boolean`（`logic.mjs`）。
- Step 1：写失败测试。`test/client-render.test.mjs` 末尾追加：
```js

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
```
- Step 2：运行并确认当前失败。
  - Run: `set -o pipefail; node --test test/client-render.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 92`、`ℹ pass 91`、`ℹ fail 1`。红在 `AssertionError [ERR_ASSERTION]: 上游已关，放行没有意义：只给取消执行`——卡上还是三个按钮。
- Step 3：写最小实现。
  - `src/client/logic.mjs` 末尾追加：
```js

// 上游关闭的留痕（GLOSSARY「上游关闭」）：sweepUpstream 对已拍板、在途的候选不代作主，只在 history 追加一次 upstream-gone。
// 放行卡据此带出「上游已关闭」标记并只给取消执行（A1 第一批补钉）。
export const upstreamGone = (candidate) => (candidate?.history ?? []).some((h) => h.event === "upstream-gone");
```
  - `src/client/components/nextRows.mjs` 三处替换。import 行（恰好一处）：
```js
import { errorText, formatDuration, formatRelative, gateWaitInfo } from "../logic.mjs";
```
    替换为：
```js
import { errorText, formatDuration, formatRelative, gateWaitInfo, upstreamGone } from "../logic.mjs";
```
  - `renderGateDetail` 的开头（恰好一处）：
```js
function renderGateDetail(detail, item, ctx) {
  const { t, api, templates = [], nowMs = null } = ctx;
  const r = item.run;
  const go = rowAct(detail, ctx);
```
    替换为：
```js
function renderGateDetail(detail, item, ctx) {
  const { t, api, templates = [], nowMs = null } = ctx;
  const r = item.run;
  const go = rowAct(detail, ctx);
  if (upstreamGone(item.candidate)) {
    // 上游已关闭：这次执行没有放行的意义，只给取消执行——引擎把执行标成已取消、候选回已分诊，下次刷新被回收进先不做的。
    detail.append(el("span", "chip nxgone", t("sessions.badgeGone")));
    const only = el("div", "nxacts");
    only.append(btn(t("actions.cancelRun"), () => go(() => api.runCancel(r.id, "user"))));
    detail.append(only);
    return;
  }
```
  - `ROW_DECORATORS.gate` 的开头（恰好一处）：
```js
ROW_DECORATORS.gate = (rowEl, item, ctx) => {
  const waited = formatDuration(item.run.waitingSince && ctx.nowMs ? ctx.nowMs - Date.parse(item.run.waitingSince) : NaN);
```
    替换为：
```js
ROW_DECORATORS.gate = (rowEl, item, ctx) => {
  if (upstreamGone(item.candidate)) { appendStatus(rowEl, ctx.t("sessions.badgeGone")); return; }   // 上游已关闭：行尾不写「待你放行」
  const waited = formatDuration(item.run.waitingSince && ctx.nowMs ? ctx.nowMs - Date.parse(item.run.waitingSince) : NaN);
```
  - Change: 有 `upstream-gone` 留痕的放行卡只剩「取消执行」——引擎把这次执行标成已取消、候选回已分诊，下次刷新被回收进「先不做的」；行尾不再写「待你放行」。
- Step 4：运行并确认通过。
  - Run: `set -o pipefail; node --test test/client-render.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 92`、`ℹ pass 92`、`ℹ fail 0`。
  - Run: `set -o pipefail; npm test 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 434`、`ℹ pass 434`、`ℹ fail 0`。

### Task 9: `settings.autonomy`（放手到哪一步，全局设置）

- 目标：`settings` 加 `autonomy`，取值 `null`、`"me"`、`"ask"`，缺省 `null`；旧档回填；`putSettings` 逐键校验，别的值拒绝。这一批只出这三个值（D20、D22）。
- Files:
  - Modify: `src/store.mjs`（缺省行、回填行）、`src/handlers.mjs`（`putSettings` 增一段）
  - Test: `test/store.test.mjs`、`test/handlers.test.mjs`
- 验证范围：store、handlers 各一条新用例由红转绿。
- 接口契约:
  - Consumes: 无。
  - Produces: `settings.autonomy`（`getState().settings` 里带出来）；Task 14 读它、写它。
- Step 1：写失败测试。`test/store.test.mjs` 末尾追加：
```js

test("settings.autonomy：新档缺省 null，旧档读入回填 null、旧值不动，可写回（design-v2 §21 D20、D22）", () => {
  const fresh = open();
  assert.equal(fresh.getSettings().autonomy, null, "新档缺省 null");
  fresh.setSettings({ autonomy: "ask" });
  assert.equal(fresh.getSettings().autonomy, "ask");
  const filePath = join(mkdtempSync(join(tmpdir(), "dsh-l-")), "store.json");
  writeFileSync(filePath, JSON.stringify({ version: 3, watch: { repos: [] }, candidates: {}, settings: { intervalMinutes: 5 } }));   // 旧档：settings 里没有 autonomy
  const old = createStore({ filePath });
  assert.equal(old.getSettings().autonomy, null, "旧档回填 null");
  assert.equal(old.getSettings().intervalMinutes, 5, "旧值不动");
});
```
  - `test/handlers.test.mjs` 末尾追加：
```js

test("putSettings autonomy：null / me / ask 接受、其它拒绝；state 里带出来（design-v2 §21 D20、D22：这一批只有这三个值）", async () => {
  const store = openStore(); login(store);
  const h = makeHandlers({ store, provider: PROVIDER(), triage: noTriage });
  assert.equal((await wsSettings(h, { autonomy: "me" })).error, undefined);
  assert.equal(store.getSettings().autonomy, "me");
  assert.equal((await wsSettings(h, { autonomy: "ask" })).error, undefined);
  assert.equal(store.getSettings().autonomy, "ask");
  assert.equal((await wsSettings(h, { autonomy: null })).error, undefined);
  assert.equal(store.getSettings().autonomy, null, "改回没选");
  assert.equal((await wsSettings(h, { autonomy: "draft" })).error, "invalid settings", "没做出来的档位不接受");
  assert.equal((await wsSettings(h, { autonomy: "" })).error, "invalid settings");
  assert.equal((await h.getState()).settings.autonomy, null, "拒绝之后没被写坏，state 里带出来");
});
```
- Step 2：运行并确认当前失败。
  - Run: `set -o pipefail; node --test test/store.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 30`、`ℹ pass 29`、`ℹ fail 1`。红在 `AssertionError [ERR_ASSERTION]: 新档缺省 null`。
  - Run: `set -o pipefail; node --test test/handlers.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 82`、`ℹ pass 81`、`ℹ fail 1`。
- Step 3：写最小实现。`src/store.mjs` 两处、`src/handlers.mjs` 一处替换。
  - `src/store.mjs` 的缺省 `settings`（恰好一处）：
```js
  settings: { intervalMinutes: 0, triageModel: null, engineConcurrency: 2, workspaceRetentionDays: 7, workSessionModel: null, workSessionPreset: null, workSessionApprovalPolicy: null },
```
    替换为：
```js
  settings: { intervalMinutes: 0, triageModel: null, engineConcurrency: 2, workspaceRetentionDays: 7, workSessionModel: null, workSessionPreset: null, workSessionApprovalPolicy: null, autonomy: null },
```
  - `src/store.mjs` 的回填区（恰好一处）：
```js
  doc.settings.workSessionApprovalPolicy ??= null;  // 开工会话初始审批策略，null=宿主部署默认（零 setPolicy）
```
    替换为：
```js
  doc.settings.workSessionApprovalPolicy ??= null;  // 开工会话初始审批策略，null=宿主部署默认（零 setPolicy）
  doc.settings.autonomy ??= null;                   // 放手到哪一步（design-v2 §21 D20）：null=还没选；这一批只有 "me" / "ask"
```
  - `src/handlers.mjs` 的 `putSettings` 里（恰好一处）：
```js
      if (Object.keys(patch).length === 0) return fail("invalid settings");
```
    替换为：
```js
      // 放手到哪一步（design-v2 §21 D20、D22）：逐键校验，这一批只有 null（还没选）、"me"（我来做）、"ask"（做完问我）；别的值拒绝。
      if (body && "autonomy" in body) {
        const v = body.autonomy;
        if (v !== null && v !== "me" && v !== "ask") return fail("invalid settings");
        patch.autonomy = v;
      }
      if (Object.keys(patch).length === 0) return fail("invalid settings");
```
- Step 4：运行并确认通过。
  - Run: `set -o pipefail; node --test test/store.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 30`、`ℹ pass 30`、`ℹ fail 0`。
  - Run: `set -o pipefail; node --test test/handlers.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 82`、`ℹ pass 82`、`ℹ fail 0`。
  - Run: `set -o pipefail; npm test 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 436`、`ℹ pass 436`、`ℹ fail 0`。

### Task 10: 「先放着」遇到新回复回「等你定」

- 目标：先放着时在阶段备注里记下当时的评论数（`watch:<评论数>`，不改存储结构）；刷新后评论数变多，这条回已分诊并记 `replied:<评论数>`，行上据此写「有新回复了」（D14）。「不做」不走这里，不回来。
- Files:
  - Modify: `src/store.mjs`（新增 `releaseHeldWithReplies`）、`src/handlers.mjs`（`postRefresh` 摄取后调用，响应带 `reopened`）
  - Test: `test/store.test.mjs`、`test/handlers.test.mjs`
- 验证范围：store、handlers 各一条新用例由红转绿；`ingestLog` 的字段不变。
- 接口契约:
  - Consumes: `setStage(key, "held", "watch:<n>")` 这个备注写法（Task 13 的「先放着」照这个写）。
  - Produces: `store.releaseHeldWithReplies() → key[]`；刷新响应的 `reopened`；候选最近一条 `stage` 留痕形如 `triaged | replied:<n>`（Task 11 据此写「有新回复了」）。
- Step 1：写失败测试。`test/store.test.mjs` 末尾追加：
```js

test("releaseHeldWithReplies：先放着时记着评论数的候选，评论数变多回已分诊并记 replied；没涨、不做、没记评论数、之后又手动挪过阶段的都不动（design-v2 §21 D14）", () => {
  const filePath = join(mkdtempSync(join(tmpdir(), "dsh-l-")), "store.json");
  const s = createStore({ filePath });
  s.upsertCandidates([raw(1), raw(2), raw(3), raw(4), raw(5), raw(6)]);
  const key = (n) => candidateKey("iasiv5/dsh-skins", "issue", n);
  s.setStage(key(1), "held", "watch:3");                 // 先放着，当时 3 条评论
  s.setStage(key(2), "held", "watch:3");                 // 评论数没涨
  s.setStage(key(3), "closed", "");                      // 不做：不回来
  s.setStage(key(4), "held", "");                        // 旧的挂起：没记评论数
  s.setStage(key(5), "held", "watch:1");
  s.setStage(key(5), "triaged", "");
  s.setStage(key(5), "held", "manual");                  // 最近一次进先不做的没记评论数
  s.setStage(key(6), "held", "watch:2 | why:等维护者回");  // 理由接在后面也认得
  const withComments = (n) => ({ ...raw(n), meta: { comments: 5, reactionsTotal: 0 } });
  s.upsertCandidates([withComments(1), { ...raw(2), meta: { comments: 3, reactionsTotal: 0 } }, withComments(3), withComments(4), withComments(5), withComments(6)]);   // 2 号停在 3 条评论
  assert.deepEqual(s.releaseHeldWithReplies(), [key(1), key(6)]);
  for (const n of [1, 6]) {
    assert.equal(s.getCandidate(key(n)).stage, "triaged", key(n) + " 回已分诊");
    assert.equal(s.getCandidate(key(n)).history.at(-1).event, "stage");
    assert.equal(s.getCandidate(key(n)).history.at(-1).detail, "triaged | replied:5", key(n) + " 留痕带新评论数");
  }
  for (const [n, stage] of [[2, "held"], [3, "closed"], [4, "held"], [5, "held"]]) assert.equal(s.getCandidate(key(n)).stage, stage, key(n) + " 不动");
  assert.deepEqual(s.releaseHeldWithReplies(), [], "再跑一次：没有新的可放回");
  assert.equal(createStore({ filePath }).getCandidate(key(1)).stage, "triaged", "落盘可读回");
});
```
  - 夹具：`withComments` 把评论数一律写成 5；2 号单独停在 3 条，用来看「没涨不动」。6 号的备注是 `watch:2 | why:等维护者回`——理由接在后面也认得（Task 13 的「为什么」就这样留痕）。
  - `test/handlers.test.mjs` 末尾追加：
```js

test("postRefresh：先放着的候选有了新回复 → 回已分诊并记 replied，响应带 reopened；评论数没涨不动（design-v2 §21 D14）", async () => {
  const store = openStore();
  login(store);
  store.setWatch(["o/good"]);
  const issue = (comments) => ({ repo: "o/good", type: "issue", number: 1, title: "t", author: "a", labels: [], createdAt: "2026-11-01T00:00:00Z", updatedAt: "T", url: "U", meta: { comments }, pull: null, bodyExcerpt: "" });
  store.upsertCandidates([issue(3)]);
  store.setStage("o/good#issue#1", "held", "watch:3");   // 界面上点了「先放着」
  const h = makeHandlers({ store, provider: { ...PROVIDER(), listOpenIssues: async () => [issue(3)] }, triage: noTriage });
  const same = await h.postRefresh();
  assert.deepEqual(same.reopened, [], "评论数没涨：不动");
  assert.equal(store.getCandidate("o/good#issue#1").stage, "held");
  const h2 = makeHandlers({ store, provider: { ...PROVIDER(), listOpenIssues: async () => [issue(5)] }, triage: noTriage });
  const more = await h2.postRefresh();
  assert.deepEqual(more.reopened, ["o/good#issue#1"]);
  const c = store.getCandidate("o/good#issue#1");
  assert.equal(c.stage, "triaged", "回到等你定");
  assert.equal(c.meta.comments, 5, "评论数随摄取更新");
  assert.equal(c.history.at(-1).detail, "triaged | replied:5", "行上据此写「有新回复了」");
  const log = (await h2.getState()).ingestLog;
  assert.deepEqual(Object.keys(log.at(-1)).sort(), ["at", "authenticated", "closed", "failedRepos", "flagged", "partial", "total"], "ingestLog 的字段没变（不改存储结构）");
});
```
- Step 2：运行并确认当前失败。
  - Run: `set -o pipefail; node --test test/store.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 31`、`ℹ pass 30`、`ℹ fail 1`。红在 `TypeError: s.releaseHeldWithReplies is not a function`。
  - Run: `set -o pipefail; node --test test/handlers.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 83`、`ℹ pass 82`、`ℹ fail 1`。红在 `AssertionError [ERR_ASSERTION]: 评论数没涨：不动`。
- Step 3：写最小实现。`src/store.mjs` 一处、`src/handlers.mjs` 两处替换。
  - `src/store.mjs` 的 `sweepUpstream` 之前（下面这行注释恰好一处）：
```js
    // 上游回收（design.md §8）：某仓摄取成功后，该仓已不在 open 集合里的候选——
```
    替换为：
```js
    // 「先放着」的候选有了新回复 → 回已分诊（design-v2 §21 D14）：先放着时阶段备注记着当时的评论数（watch:<n>，不改存储结构），
    // 摄取后评论数变多就挪回去，备注记 replied:<n>，行上据此写「有新回复了」。「不做」（closed）不走这里，不回来。
    releaseHeldWithReplies() {
      const reopened = [];
      for (const c of Object.values(doc.candidates)) {
        if (c.stage !== "held") continue;
        const last = [...c.history].reverse().find((h) => h.event === "stage");
        const m = /^held \| watch:(\d+)/.exec(last?.detail ?? "");
        if (!m) continue;
        const seen = Number(c.meta?.comments ?? 0);
        if (Number.isInteger(seen) && seen > Number(m[1])) {
          c.stage = "triaged";
          touch(c, "stage", "triaged | replied:" + seen);
          reopened.push(c.key);
        }
      }
      if (reopened.length > 0) persist();
      return reopened;
    },
    // 上游回收（design.md §8）：某仓摄取成功后，该仓已不在 open 集合里的候选——
```
  - `src/handlers.mjs` 的 `postRefresh` 里（恰好一处）：
```js
        store.upsertCandidates(merged);
        store.setSnapshots(perRepo);
```
    替换为：
```js
        store.upsertCandidates(merged);
        // 先放着的候选有了新回复 → 回已分诊（design-v2 §21 D14）。放在摄取之后：评论数是这一刻才更新的。
        const reopened = store.releaseHeldWithReplies();
        store.setSnapshots(perRepo);
```
  - 同一函数的返回（恰好一处）：
```js
        return { perRepo, total: merged.length, authenticated: tk !== null, sweep, partial };
```
    替换为：
```js
        return { perRepo, total: merged.length, authenticated: tk !== null, sweep, partial, reopened };
```
- Step 4：运行并确认通过。
  - Run: `set -o pipefail; node --test test/store.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 31`、`ℹ pass 31`、`ℹ fail 0`。
  - Run: `set -o pipefail; node --test test/handlers.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 83`、`ℹ pass 83`、`ℹ fail 0`。
  - Run: `set -o pipefail; npm test 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 438`、`ℹ pass 438`、`ℹ fail 0`。

### Task 11: 行第二行是一句人话

- 目标：行第二行写「它说该做 · 真问题 · 很急」，百分比不上行（D9）；建议先放着而理由里看不出在等谁时补「等对方回复」（D15）；没读过的写「它还没读」（D4 落地前的过渡）；有新回复的写在最前（D14）。
- Files:
  - Modify: `src/client/components/candidateRow.mjs`（脚注、行上的四枚 chip 两处替换；文件末尾追加 `sayLine`）
  - Modify: `src/client/locale/zh-CN.mjs`、`src/client/locale/en.mjs`（`next` 那一行改成多行，增 `say` 一节）
  - Modify: `src/client/components/workbench.mjs`（`.rowmeta` 样式）
  - Test: `test/client-render.test.mjs`
- 验证范围：一条新用例由红转绿。**改了两处既有断言**：旧用例「清单行置信 chip（P2 Task 8）」整条换成新用例——D9 定了百分比不上行，置信 chip 不再存在；既有用例「candidateRow：六态状态点 + 元数据脚注（P0-2/P0-6）」的末句「无 meta 不渲染脚注」改成「第二行只有那句话」——D9 之后第二行恒在。其余用例不变；i18n、locale-parity、design-lint 不变。
- 接口契约:
  - Consumes: Task 10 的留痕 `triaged | replied:<n>`；候选的 `triage`（`validity`、`urgency`、`action`、`reason`）与 `type`。
  - Produces: `sayLine(candidate, t)`（`candidateRow.mjs` 导出）；词典 `next.say.*` 14 键。
- Step 1：写失败测试。`test/client-render.test.mjs` 两处替换。
  - 把下面这条旧用例（整条，恰好一处）：
```js
test("清单行置信 chip（P2 Task 8）", async () => {
  const { renderRow } = await import("../src/client/components/candidateRow.mjs");
  const base = { key: "o/r#issue#1", repo: "o/r", type: "issue", number: 1, title: "t", stage: "triaged", triage: { urgency: "P1", validity: "high", action: "start", reason: "r" } };
  const root = new FakeElement("div");
  renderRow(root, { ...base, triage: { ...base.triage, confidence: 87 } }, t, { expanded: false, onToggle: () => {} });
  assert.ok(root.textContent.includes(t("triage.confidence").replace("{n}", "87")), "置信 chip 在场");
  const root2 = new FakeElement("div");
  renderRow(root2, base, t, { expanded: false, onToggle: () => {} });
  assert.ok(!root2.textContent.includes(t("triage.confidence").replace("{n}", "")), "无置信不渲染");
});
```
    替换为：
```js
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
```
  - 同一文件里「candidateRow：六态状态点 + 元数据脚注」那条用例的末句（恰好一处）：
```js
  assert.equal(find(root5, (n) => n.className === "rowmeta").length, 0, "无 meta 不渲染脚注");
```
    替换为：
```js
  const foot5 = find(root5, (n) => n.className === "rowmeta")[0];   // D9 之后第二行恒在：没有 meta 时只有那句话，前面不带分隔点
  assert.equal(foot5.textContent, "它说该做 · 真问题 · 很急");
```
- Step 2：运行并确认当前失败。
  - Run: `set -o pipefail; node --test test/client-render.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 92`、`ℹ pass 91`、`ℹ fail 1`。红在 `TypeError: sayLine is not a function`。
- Step 3：写最小实现。
  - `src/client/components/candidateRow.mjs` 的脚注（恰好一处）：
```js
  const foot = el("span", "rowmeta", segs.join(" · "));
```
    替换为：
```js
  const foot = el("span", "rowmeta");
  if (segs.length > 0) foot.append(el("span", null, segs.join(" · ")));   // 文本放进子节点：第二行后面还要接一句人话（D9），行元素保持纯子节点
```
  - 同一文件 `renderRow` 里接脚注的两行（恰好一处）：
```js
  const meta = metaFootnote(candidate, t);
  if (meta) title.append(meta);   // P0-6：脚注为标题按钮内第二行（display:block）
```
    替换为：
```js
  const foot = metaFootnote(candidate, t) ?? el("span", "rowmeta");
  if (foot.children.length > 0) foot.append(el("span", null, " · "));
  foot.append(el("span", "says", sayLine(candidate, t)));   // 行第二行是一句人话（design-v2 §21 D9、D15）；脚注为标题按钮内第二行（display:block）
  title.append(foot);
```
  - 同一文件行上的四枚 chip（从 `if (candidate.triage) {` 到置信 chip 那个 `}`，恰好一处）：
```js
  if (candidate.triage) {
    row.append(
      el("span", "chip u-" + candidate.triage.urgency, t("urgency." + candidate.triage.urgency)),
      el("span", "chip v-" + candidate.triage.validity, t("validity." + candidate.triage.validity)),
      el("span", "chip", t("recommendedActions." + candidate.triage.action)),
    );
  } else {
    row.append(el("span", "chip muted", t("validity.none")));
  }
  if (Number.isInteger(candidate?.triage?.confidence)) {
    row.append(el("span", "chip", t("triage.confidence").replace("{n}", String(candidate.triage.confidence))));   // P2 Task 8：置信 chip（advisory）
  }
```
    替换为：
```js
  // 分诊结论并进第二行的那句话（sayLine）：不再另出紧急度、可信度、建议动作、置信四枚 chip（design-v2 §21 D9：百分比不上行）。
```
  - 同一文件末尾追加：
```js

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
```
  - `src/client/locale/zh-CN.mjs`：把 `next` 那一行（恰好一处）
```js
  next: { check: "等你看", decide: "等你定", working: "在做的", done: "做完了", shelved: "先不做的", progress: "正在做：{nodes}", stop: "让它停下", openTalk: "打开对话", openedAgo: "上次打开 {t}", deliver: "交付了", wontDo: "不做了", released: "已发版" },
```
    替换为：
```js
  next: {
    check: "等你看", decide: "等你定", working: "在做的", done: "做完了", shelved: "先不做的",
    progress: "正在做：{nodes}", stop: "让它停下", openTalk: "打开对话", openedAgo: "上次打开 {t}", deliver: "交付了", wontDo: "不做了", released: "已发版",
    say: { prefix: "它说", start: "该做", hold: "先放着", close: "不用做", high: "真问题", medium: "拿不准", lowIssue: "像是假的", lowPr: "有问题", urgent: "很急", normal: "一般", canWait: "不急", waiting: "等对方回复", unread: "它还没读", replied: "有新回复了" },
  },
```
  - `src/client/locale/en.mjs`：把 `next` 那一行（恰好一处）
```js
  next: { check: "Check", decide: "Decide", working: "Working", done: "Done", shelved: "Shelved", progress: "Working on: {nodes}", stop: "Stop it", openTalk: "Open the conversation", openedAgo: "Last opened {t}", deliver: "Mark as delivered", wontDo: "Won't do", released: "Released" },
```
    替换为：
```js
  next: {
    check: "Check", decide: "Decide", working: "Working", done: "Done", shelved: "Shelved",
    progress: "Working on: {nodes}", stop: "Stop it", openTalk: "Open the conversation", openedAgo: "Last opened {t}", deliver: "Mark as delivered", wontDo: "Won't do", released: "Released",
    say: { prefix: "It says ", start: "do it", hold: "later", close: "skip", high: "real", medium: "unsure", lowIssue: "looks fake", lowPr: "has problems", urgent: "urgent", normal: "normal", canWait: "can wait", waiting: "waiting on them", unread: "Not read yet", replied: "New replies" },
  },
```
  - `src/client/components/workbench.mjs` 的 CSS 数组里（恰好一处）：
```js
  ".rowmeta{display:block;font-size:11px;opacity:.65;font-weight:400;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
```
    替换为：
```js
  ".rowmeta{display:block;font-size:11px;font-weight:400;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:color-mix(in srgb,currentColor 65%,transparent)}",
  ".rowmeta .says{font-size:12px;color:color-mix(in srgb,currentColor 85%,transparent)}",
```
  - Change: 行上不再出紧急度、可信度、建议动作、未评、置信五枚 chip，第二行在脚注后面接一句人话。脚注的文本放进子节点，这样第二行是纯子节点，测试桩读得到整行。英文那句是定稿的 It says do it · real · urgent，其余映射照同样的口吻定：later、skip、unsure、looks fake、has problems、normal、can wait、waiting on them、Not read yet、New replies。
- Step 4：运行并确认通过。
  - Run: `set -o pipefail; node --test test/client-render.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 92`、`ℹ pass 92`、`ℹ fail 0`。
  - Run: `set -o pipefail; for f in i18n locale-parity design-lint; do node --test "test/$f.test.mjs" 2>&1 | grep -E "^ℹ (tests|pass|fail)" | tr '\n' ' '; echo; done`
  - Expected: 三行依次 `ℹ tests 6 ℹ pass 6 ℹ fail 0`、`ℹ tests 1 ℹ pass 1 ℹ fail 0`、`ℹ tests 1 ℹ pass 1 ℹ fail 0`。
  - Run: `set -o pipefail; npm test 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 438`、`ℹ pass 438`、`ℹ fail 0`（换了一条旧用例，总数不变）。

### Task 12: `actions.mjs` 抽出一条开工路径 `startWork`

- 目标：把「我来做」的开工路径从 `rowActions` 里抽成可复用的函数——`rowActions` 的「开工」与「更多 › 换个目录开工」改走它，行为一行不改（旧用例照旧全绿）；`installActions` 暴露 `startWork` 钩子，给新清单的「开始 │ 我来做」用。
- Files:
  - Modify: `src/client/components/actions.mjs`（`installActions` 之前插入 `startWork`；返回对象加一行钩子；`rowActions` 的开工段与换目录那行）
  - Test: `test/client-render.test.mjs`
- 验证范围：一条新用例由红转绿；`mkStart`、`更多折叠` 等既有开工用例一条不改。
- 接口契约:
  - Consumes: 同文件既有的 `pickWorkspace`（选目录的三去向与去向提示）。
  - Produces: 导出 `startWork(candidate, { t, view, lang, api, pickDirectory, state, pick })`，返回 `workStart` 的原始结果，选择器被取消返回 `undefined`；钩子 `installActions(...).startWork(candidate, opts)`（自动带上本模块的 `api` seam、`pickDirectory` 与 strip 钩子记下的 `state`）。Task 14 消费。
- Step 1：写失败测试。`test/client-render.test.mjs` 末尾追加：
```js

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
```
  - 夹具：等选择器的那两处不能 `await`——选择器要等人点了按钮才会返回，先 `settle()` 再点按钮，最后才 `await` 那个 Promise。
- Step 2：运行并确认当前失败。
  - Run: `set -o pipefail; node --test test/client-render.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 93`、`ℹ pass 92`、`ℹ fail 1`。红在 `TypeError: hooks.startWork is not a function`。
- Step 3：写最小实现。`src/client/components/actions.mjs` 四处替换。
  - 文件头，把下面这行（恰好一处）：
```js
export function installActions({ getLang, openWorkSession = () => false, pickDirectory = null, sessionsFeed = null, deps = {} } = {}) {
```
    替换为（在 `installActions` 之前插入 `startWork`）：
```js
// 「我来做」的一条开工路径（收敛 M2 Task 13/14；A1 第二批抽成共用件：rowActions 的「开工」「更多 › 换个目录开工」与新清单的
// 「开始 │ 我来做」同走这里，逻辑一行没改）。pick 是明确去向（"managed" 托管克隆 / 选好的目录 / null 本地默认检出）→ 直接去；
// 没给 pick → 按仓库记住的目录：记住托管 → 托管；记住目录 → 直接去，目录没了（workspace-not-found）回落选择器并说明；都没记 → 弹选择器。
// 选择器被取消返回 undefined（调用方什么都不做）。重试态靠 another 过阶段守卫。返回 workStart 的原始结果。
export async function startWork(candidate, { t, view, lang, api, pickDirectory, state, pick }) {
  const opts = { t, candidate, ui: { pickDirectory }, status: (cwd) => api.workspaceStatus(cwd), defaultDir: (repo) => api.workDefaultDir(repo) };
  const another = candidate.gates?.G1?.decision === "pass" && candidate.stage === "building";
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
```
  - `installActions` 返回对象的开头（恰好一处）：
```js
    openWorkSession,
    sessionsFeed: () => (sessionsFeed ? sessionsFeed() : []),
```
    替换为：
```js
    openWorkSession,
    sessionsFeed: () => (sessionsFeed ? sessionsFeed() : []),
    // 新清单「开始 │ 我来做」的入口（A1 第二批）：与 rowActions 的「开工」同一条路径；api 与目录记忆取这里的 seam 与 strip 钩子记下的 state。
    startWork: (candidate, opts) => startWork(candidate, { api: a, pickDirectory, state: lastState, ...opts }),
```
  - `rowActions` 里从「收敛 M2 Task 13」那段注释到 `mkStart` 结束（恰好一处）：
```js
      // 收敛 M2 Task 13（design-v2 §20 第 13、28 条）：按仓库记住的目录一键直达；首次或目录失效才弹选择器。
      // 选择器返回值：undefined＝取消；null＝本地默认检出（服务端解析目录并写记忆）；"managed"＝托管克隆；字符串＝所选目录。
      const pickOpts = (extra = {}) => ({ t, candidate: c, ui: { pickDirectory }, status: (cwd) => api.workspaceStatus(cwd), defaultDir: (repo) => a.workDefaultDir(repo), ...extra });
      // startIn：按选择器返回值分流发起开工（mkStart 的三条路径与「更多 › 换个目录开工」共用）。
      const startIn = (target, pick) => async () => {
        if (pick === undefined) return;
        const anotherFlag = c.gates?.G1?.decision === "pass" && c.stage === "building";   // 重试态：靠 another 过 stage 守卫
        const r = pick === "managed"
          ? await a.workStart(c.key, null, anotherFlag, lang, "managed")
          : await a.workStart(c.key, pick, anotherFlag, lang);
        if (r?.ok && r.sessionId) {
          if (!r.reused && !openWorkSession(r.sessionId)) workChip(target, t("work.openPending"));
        } else if (r?.error) {
            const failedOpen = errorText(r.error, t);
            workChip(target, failedOpen ? t("work.startFailed") + "：" + failedOpen : t("work.startFailed") + " (" + r.error + ")", true);
        }
      };
      const mkStart = (target) => btn(t("work.startBtn"), () => go(async () => {
        const remembered = lastState?.settings?.workDirs?.[c.repo];
        if (remembered === "managed") return startIn(target, "managed")();
        if (typeof remembered === "string" && remembered) {
          try { return await startIn(target, remembered)(); }
          catch (e) {
            if (String(e?.message ?? e) !== "workspace-not-found") throw e;   // 记住的目录已不存在 → 回落选择器并说明
            return startIn(target, await pickWorkspace(view.shadow, pickOpts({ note: t("work.dirGone") })))();
          }
        }
        return startIn(target, await pickWorkspace(view.shadow, pickOpts()))();
      }));
```
    替换为：
```js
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
```
  - `rowActions` 里「更多 › 换个目录开工」那一行（恰好一处）：
```js
        if (canStart) more.append(btn(t("work.changeDir"), () => go(async () => startIn(more, await pickWorkspace(view.shadow, pickOpts()))())));
```
    替换为：
```js
        if (canStart) more.append(btn(t("work.changeDir"), () => go(async () => {
          const chosen = await pickWorkspace(view.shadow, pickOpts());   // 换个目录开工：无视记忆，直接弹选择器
          if (chosen !== undefined) await startIn(more, chosen)();        // 取消就什么都不做
        })));
```
  - Change: 记忆 → 回落选择器 → 首次弹选择器这三条路径与重试态的 `another` 守卫原样搬进 `startWork`；`rowActions` 只留结果怎么显示（会话打开、失败 chip）。「换个目录开工」先把选择器的结果拿到手再交给 `startIn`，取消就什么都不做，和原来一样。
- Step 4：运行并确认通过。
  - Run: `set -o pipefail; node --test test/client-render.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 93`、`ℹ pass 93`、`ℹ fail 0`。
  - Run: `set -o pipefail; for f in i18n locale-parity design-lint; do node --test "test/$f.test.mjs" 2>&1 | grep -E "^ℹ (tests|pass|fail)" | tr '\n' ' '; echo; done`
  - Expected: 三行依次 `ℹ tests 6 ℹ pass 6 ℹ fail 0`、`ℹ tests 1 ℹ pass 1 ℹ fail 0`、`ℹ tests 1 ℹ pass 1 ℹ fail 0`。
  - Run: `set -o pipefail; npm test 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 439`、`ℹ pass 439`、`ℹ fail 0`。

### Task 13: `nextRows.mjs` 等你定展开区三块（它的理由、你定、更多）

- 目标：给「等你定」立起新的展开区——它的理由（右边「在 GitHub 上看原帖」）、你定（先放着、不做）、更多（改它的判断、复制任务包、查看历史）。这一步只立不登记，界面上「等你定」的行照旧。
- Files:
  - Modify: `src/client/components/nextRows.mjs`（`rowAct` 一处替换；文件末尾追加 `renderDecideDetail`）
  - Modify: `src/client/locale/zh-CN.mjs`、`src/client/locale/en.mjs`（`next` 里增 `card` 一节）
  - Test: `test/client-render.test.mjs`
- 验证范围：一条新用例由红转绿；既有用例不变（登记在 Task 14，这一步界面上没有变化）。
- 接口契约:
  - Consumes: 旧 `rowActions` 的三样的做法（人工推翻的 `/dsh-l/candidate/override`、复制任务包、peek 的「最近动态」格式）；Task 10 的 `watch:<评论数>` 备注写法。
  - Produces: 导出 `renderDecideDetail(detail, item, ctx)`（Task 14 在它上面加「开始 │ … ▾」并登记）；`rowAct` 的 `go(fn, { reload })`，`reload: false` 给「结果就地一句」的动作用；词典 `next.card.*` 11 键。
- Step 1：写失败测试。`test/client-render.test.mjs` 末尾追加：
```js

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
  assert.deepEqual(legacy, ["o/r#issue#3"], "Task 13 不登记：等你定的行照旧走旧 rowActions");
});
```
- Step 2：运行并确认当前失败。
  - Run: `set -o pipefail; node --test test/client-render.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 94`、`ℹ pass 93`、`ℹ fail 1`。红在 `TypeError: renderDecideDetail is not a function`。
- Step 3：写最小实现。
  - `src/client/components/nextRows.mjs` 的 `rowAct`（恰好一处）：
```js
  return async (fn) => {
    try {
      await fn();
      await ctx.view.reload();
    } catch (e) {
```
    替换为：
```js
  return async (fn, { reload = true } = {}) => {   // reload:false 留给「结果就地一句」的动作（先放着、不做、记下）
    try {
      await fn();
      if (reload) await ctx.view.reload();
    } catch (e) {
```
  - 同一文件末尾追加：
```js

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
    outcome.append(btn(t("next.card.undo"), () => go(async () => { await api.stage(c.key, c.stage, ""); })));   // 撤销把阶段改回去
    if (adviceWord(c.triage, t) !== words.word) {   // 与建议不同才问（D16）
      const why = el("div", "nxwhy nxacts");
      const input = el("input");
      input.type = "text";
      input.placeholder = t("next.card.whyPlaceholder");
      why.append(el("span", null, t("next.card.why")), input, btn(t("next.card.noteWhy"), () => go(async () => {
        await api.stage(c.key, stage, [note, "why:" + input.value].filter(Boolean).join(" | "));   // 理由走同一个阶段备注留痕
        outcome.insertBefore(el("span", null, t("next.card.noted")), why);
        why.remove();
      }, { reload: false })));
      outcome.append(why);
    }
    detail.insertBefore(outcome, decide);
    decide.remove();
    // 判据 8（键盘走完「展开、先放着、撤销」焦点不丢）：focus 必须在插入文档之后调用——未连接的元素上 focus() 是 no-op，
    // 焦点会丢在 body 上。FakeElement 桩不查连接性，这一条靠真 DOM 才验得出，写实现时不要把这两行挪回插入之前。
    // 系统性焦点管理归 A2（D44），这里只保这一处不丢。
    [...outcome.children].filter((n) => String(n.tagName).toUpperCase() === "BUTTON").at(-1).focus();
  }, { reload: false });
  const decide = el("div", "nxdecide nxacts");
  decide.append(
    btn(t("next.card.holdBtn"), () => decideHere("hold")),
    btn(t("next.card.dropBtn"), () => decideHere("drop")),
  );
  detail.append(decide);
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
  override.append(v, u, actSel, reasonInput, btn(t("actions.override"), () => go(() => api.override({ key: c.key, validity: v.value, urgency: u.value, action: actSel.value, reason: reasonInput.value, lang }))));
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
```
  - `src/client/locale/zh-CN.mjs` 的 `next` 里，把 `say` 那一行（恰好一处）：
```js
    say: { prefix: "它说", start: "该做", hold: "先放着", close: "不用做", high: "真问题", medium: "拿不准", lowIssue: "像是假的", lowPr: "有问题", urgent: "很急", normal: "一般", canWait: "不急", waiting: "等对方回复", unread: "它还没读", replied: "有新回复了" },
```
    替换为：
```js
    say: { prefix: "它说", start: "该做", hold: "先放着", close: "不用做", high: "真问题", medium: "拿不准", lowIssue: "像是假的", lowPr: "有问题", urgent: "很急", normal: "一般", canWait: "不急", waiting: "等对方回复", unread: "它还没读", replied: "有新回复了" },
    card: { viewOrigin: "在 GitHub 上看原帖", history: "查看历史", holdBtn: "先放着", dropBtn: "不做", held: "已先放着", dropped: "已定为不做", undo: "撤销", why: "为什么？", whyPlaceholder: "可选。留一句，帮它下次判得准", noteWhy: "记下", noted: "记下了" },
```
  - `src/client/locale/en.mjs` 的 `next` 里，把 `say` 那一行（恰好一处）：
```js
    say: { prefix: "It says ", start: "do it", hold: "later", close: "skip", high: "real", medium: "unsure", lowIssue: "looks fake", lowPr: "has problems", urgent: "urgent", normal: "normal", canWait: "can wait", waiting: "waiting on them", unread: "Not read yet", replied: "New replies" },
```
    替换为：
```js
    say: { prefix: "It says ", start: "do it", hold: "later", close: "skip", high: "real", medium: "unsure", lowIssue: "looks fake", lowPr: "has problems", urgent: "urgent", normal: "normal", canWait: "can wait", waiting: "waiting on them", unread: "Not read yet", replied: "New replies" },
    card: { viewOrigin: "View the original on GitHub", history: "History", holdBtn: "Later", dropBtn: "Won't do", held: "Shelved for now", dropped: "Marked as won't do", undo: "Undo", why: "Why?", whyPlaceholder: "Optional. One line helps it judge better next time", noteWhy: "Save", noted: "Saved" },
```
  - Change: 先放着走现有的阶段接口，备注是 `watch:<当时的评论数>`；不做不记评论数。两者都不重载，结果就地一句，带「撤销」把阶段改回去；与建议不同才出一行可选的「为什么」，点「记下」把理由接在同一个阶段备注后面（`watch:4 | why:…`），就地写「记下了」。
  - 写的时候撞过两处，照着避：词典小节不能叫 `decide`——`next.decide` 已经是组名「等你定」，同名会被覆盖；键一律写成静态字面量，条件表达式里的键 i18n 守护查不到，写错了也不红；注释里也别写出那个字面模式，守护连注释一起扫。
- Step 4：运行并确认通过。
  - Run: `set -o pipefail; node --test test/client-render.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 94`、`ℹ pass 94`、`ℹ fail 0`。
  - Run: `set -o pipefail; for f in i18n locale-parity design-lint; do node --test "test/$f.test.mjs" 2>&1 | grep -E "^ℹ (tests|pass|fail)" | tr '\n' ' '; echo; done`
  - Expected: 三行依次 `ℹ tests 6 ℹ pass 6 ℹ fail 0`、`ℹ tests 1 ℹ pass 1 ℹ fail 0`、`ℹ tests 1 ℹ pass 1 ℹ fail 0`。
  - Run: `set -o pipefail; npm test 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 440`、`ℹ pass 440`、`ℹ fail 0`。

### Task 14: 「开始 │ … ▾」、就地两问、档位、PR 行；登记

- 目标：你定那一块的最前面是分开的按钮「开始 │ 它做完问我 ▾」或「开始 │ 我来做 ▾」，▾ 只改这一次（D12）。没选档位时第二格写「还没选：它来做，还是你来做 ›」，点「开始」就地问两个问题，答完点「开始」即开工，并写「记住了，以后都这样 · 改」；「改」清掉记住的值重新问（D20、D21）。PR 行只有我来做（D23）。做完登记：等你定的行从此走新的展开区。
- Files:
  - Modify: `src/client/components/nextRows.mjs`（`renderDecideDetail` 的你定那一块替换；文件末尾追加 `renderStartControl` 与登记）
  - Modify: `src/client/locale/zh-CN.mjs`、`src/client/locale/en.mjs`（`next` 里增 `start` 一节）
  - Test: `test/client-render.test.mjs`
- 验证范围：一条新用例由红转绿。**登记之后三条既有用例里「等你定走旧 rowActions」的断言随之过时，一并改掉**：Task 2 的接缝用例兜底改成 `shelved`；Task 6 的接线用例改成「等你定的行出开始、先放着、不做，没有哪一行再调旧 rowActions」；Task 13 用例的末句改成「已登记」。改的理由只有一个：登记就是这个任务的目的。
- 接口契约:
  - Consumes: Task 12 的钩子 `installActions(...).startWork(candidate, opts)`（经 `ctx.startWork` 传进来）；Task 9 的 `settings.autonomy` 与 `putSettings({ autonomy })`；`/dsh-l/run/start`（`api.runStart(key, "")`）。
  - Produces: `DETAIL_RENDERERS.decide`；`renderStartControl` 的第二格 `button.nxsplit2`、就地两问的容器 `.nxask`、问题行 `.nxq`、开工后的结果 `.nxoutcome`；词典 `next.start.*` 14 键。Task 15 在同一函数里加目录行。
- Step 1：写失败测试。`test/client-render.test.mjs` 末尾追加一条新用例，并把三条既有用例里的四处断言换成现在的样子：
```js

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
```
- Step 2：运行并确认当前失败。
  - Run: `set -o pipefail; node --test test/client-render.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 95`、`ℹ pass 94`、`ℹ fail 1`。红在 `TypeError: Cannot read properties of undefined (reading 'textContent')`——第二格还不存在。此时那三处旧断言仍是绿的。
- Step 3：写最小实现。
  - `src/client/components/nextRows.mjs` 的 `renderDecideDetail` 里你定那一块（恰好一处）：
```js
  const decide = el("div", "nxdecide nxacts");
  decide.append(
    btn(t("next.card.holdBtn"), () => decideHere("hold")),
    btn(t("next.card.dropBtn"), () => decideHere("drop")),
  );
  detail.append(decide);
```
    替换为：
```js
  const decide = el("div", "nxdecide nxacts");
  // 「开始 │ … ▾」与就地两问（D12、D20–D23）：开工之后这一块换成一句结果。
  const startCtl = renderStartControl(decide, { c, ctx, go, onStarted: (node) => { detail.insertBefore(node, decide); decide.remove(); } });
  decide.append(
    startCtl.split,
    btn(t("next.card.holdBtn"), () => decideHere("hold")),
    btn(t("next.card.dropBtn"), () => decideHere("drop")),
  );
  detail.append(decide, startCtl.ask);
```
  - 同一文件末尾追加：
```js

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
    if (m === "ask") return go(async () => { await api.runStart(c.key, ""); await finish(m); });   // 建完执行重载
    const r = await ctx.startWork(c, { t, view: ctx.view, lang });                            // 选择器被取消返回 undefined：什么都不做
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
  const draw = () => {
    const m = mode();
    second.textContent = isPr ? t("next.start.prOnly")
      : (m === "me" ? t("next.start.meShort") : m === "ask" ? t("next.start.askShort") : t("next.start.unset")) + (m === null ? "" : " ▾");   // 没选的那句自带 ›，不再叠 ▾
    second.setAttribute("aria-expanded", String(asking));
    ask.innerHTML = "";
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
  return { split, ask };
}

DETAIL_RENDERERS.decide = renderDecideDetail;   // 登记：等你定的行从此走新的展开区，不再走旧 rowActions
```
  - `src/client/locale/zh-CN.mjs` 的 `next` 里，把 `card` 那一行（恰好一处）：
```js
    card: { viewOrigin: "在 GitHub 上看原帖", history: "查看历史", holdBtn: "先放着", dropBtn: "不做", held: "已先放着", dropped: "已定为不做", undo: "撤销", why: "为什么？", whyPlaceholder: "可选。留一句，帮它下次判得准", noteWhy: "记下", noted: "记下了" },
```
    替换为：
```js
    card: { viewOrigin: "在 GitHub 上看原帖", history: "查看历史", holdBtn: "先放着", dropBtn: "不做", held: "已先放着", dropped: "已定为不做", undo: "撤销", why: "为什么？", whyPlaceholder: "可选。留一句，帮它下次判得准", noteWhy: "记下", noted: "记下了" },
    start: { go: "开始", unset: "还没选：它来做，还是你来做 ›", meShort: "我来做", askShort: "它做完问我", prOnly: "PR 只能你自己做", who: "谁来做", it: "它来做", me: "我来做", howFar: "做到哪一步", ask: "做完问我", askNote: "它做完会停下来，等你点头才推送。", started: "已开工，对话在侧栏打开", remembered: "记住了，以后都这样", change: "改" },
```
  - `src/client/locale/en.mjs` 的 `next` 里，把 `card` 那一行（恰好一处）：
```js
    card: { viewOrigin: "View the original on GitHub", history: "History", holdBtn: "Later", dropBtn: "Won't do", held: "Shelved for now", dropped: "Marked as won't do", undo: "Undo", why: "Why?", whyPlaceholder: "Optional. One line helps it judge better next time", noteWhy: "Save", noted: "Saved" },
```
    替换为：
```js
    card: { viewOrigin: "View the original on GitHub", history: "History", holdBtn: "Later", dropBtn: "Won't do", held: "Shelved for now", dropped: "Marked as won't do", undo: "Undo", why: "Why?", whyPlaceholder: "Optional. One line helps it judge better next time", noteWhy: "Save", noted: "Saved" },
    start: { go: "Start", unset: "Not chosen yet: it does it, or you do ›", meShort: "I'll do it", askShort: "Ask me first", prOnly: "PRs are yours to do", who: "Who does it", it: "It does", me: "I'll do it", howFar: "How far", ask: "Ask me first", askNote: "It stops after building and testing, and waits for your OK before pushing.", started: "Started — the conversation opens in the sidebar", remembered: "Remembered — it will do this from now on", change: "Change" },
```
  - Change: 我来做不另写路径，调 `ctx.startWork`——按仓库记住的目录、首次弹选择器、托管克隆、重试态 `another`、目录没了的回落都在那条路径里；它做完问我调 `api.runStart`，建完执行重载，这一行进「在做的」。开工之后这一块换成一句结果，先放着、不做、开始都不再出现，免得对着已经开工的行再点一次。「改」只清全局档位，不动这一条。
- Step 4：运行并确认通过。
  - Run: `set -o pipefail; node --test test/client-render.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 95`、`ℹ pass 95`、`ℹ fail 0`。
  - Run: `set -o pipefail; for f in i18n locale-parity design-lint; do node --test "test/$f.test.mjs" 2>&1 | grep -E "^ℹ (tests|pass|fail)" | tr '\n' ' '; echo; done`
  - Expected: 三行依次 `ℹ tests 6 ℹ pass 6 ℹ fail 0`、`ℹ tests 1 ℹ pass 1 ℹ fail 0`、`ℹ tests 1 ℹ pass 1 ℹ fail 0`。
  - Run: `set -o pipefail; npm test 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 441`、`ℹ pass 441`、`ℹ fail 0`。

### Task 15: 目录行

- 目标：开始按钮正下方一行可点的目录行（D17）。它做完问我：「在一份独立拷贝里改，不动你的目录 ›」，点开才出完整路径。我来做：「在你的 <仓名> 里改 ›」，目录名加重；重名时直接出完整路径，点开是完整路径加「换个目录」。「还没选」「找不到了」升级成带底色的块，点了沿用现有的选目录流程。
- Files:
  - Modify: `src/client/components/nextRows.mjs`（共七处：`renderStartControl` 里五处、`renderDecideDetail` 一处、import 一行）
  - Modify: `src/client/components/actions.mjs`（`installActions` 暴露 `pickDir` 钩子）
  - Modify: `src/client/locale/zh-CN.mjs`、`src/client/locale/en.mjs`（`next` 里增 `dir` 一节）
  - Test: `test/client-render.test.mjs`
- 验证范围：一条新用例由红转绿；既有用例不变。
- 接口契约:
  - Consumes: `settings.workDirs`（按仓库记住的目录）、`paths.workspacesDir`、监看仓清单 `watch.repos`、`api.workspaceStatus(cwd)`、既有的 `pickWorkspace`；`logic.mjs` 的 `runDirName`。
  - Produces: `renderStartControl` 多返回一个 `dir`；钩子 `installActions(...).pickDir(candidate, opts)`；`ctx.pickDir`（Task 16 接线）；词典 `next.dir.*` 9 键。换过的目录经 `pick` 交给 `startWork`，只对这一次生效。
- Step 1：写失败测试。`test/client-render.test.mjs` 末尾追加：
```js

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
```
  - 夹具：`workspaceStatus` 只对 `/gone` 报不存在。目录探测是异步的，渲染后要 `settle()` 再读；点开目录行不再探测（结果缓存在这一次展开里）。
- Step 2：运行并确认当前失败。
  - Run: `set -o pipefail; node --test test/client-render.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 96`、`ℹ pass 95`、`ℹ fail 1`。红在 `TypeError: Cannot read properties of undefined (reading 'textContent')`——目录行还不存在。
- Step 3：写最小实现。`src/client/components/nextRows.mjs` 里七处（`renderStartControl` 五处、`renderDecideDetail` 一处、import 一行），`src/client/components/actions.mjs` 一行，两本词典各一行；都是整行或子串替换、各恰好一处。
  - 状态（`let outcome = null;` 那一行）：
```js
  let outcome = null;
```
    替换为：
```js
  let outcome = null;
  let pick;                      // 这一次的目录去向：换了目录才有（D17）
  let dirOpen = false;           // 目录行点开没有
  let dirToken = 0;              // 目录探测的回合：晚到的结果不覆盖新状态
  const dir = el("div", "nxdirline");   // 目录行：开始按钮正下方一行
  const probeCache = new Map();  // 目录探测的结果（这一次展开期间有效）：点开目录行不重复探测
```
  - 调用开工的那一处，把 `ctx.startWork(c, { t, view: ctx.view, lang })` 换成 `ctx.startWork(c, { t, view: ctx.view, lang, pick })`。
  - `draw()` 的开头两行：
```js
    ask.innerHTML = "";
    if (!asking) return;
```
    替换为：
```js
    ask.innerHTML = "";
    drawDir();
    if (!asking) return;
```
  - 在 `const draw = () => {` 之前插入下面这块（目录行的全部逻辑）：
```js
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
```
  - 把 `return { split, ask };` 换成 `return { split, ask, dir };`。
  - `renderDecideDetail` 里把 `detail.append(decide, startCtl.ask);` 换成 `detail.append(decide, startCtl.dir, startCtl.ask);`。
  - import 行（恰好一处）：
```js
import { errorText, formatDuration, formatRelative, gateWaitInfo, upstreamGone } from "../logic.mjs";
```
    替换为：
```js
import { errorText, formatDuration, formatRelative, gateWaitInfo, runDirName, upstreamGone } from "../logic.mjs";
```
  - `src/client/components/actions.mjs` 的钩子行（恰好一处）：
```js
    startWork: (candidate, opts) => startWork(candidate, { api: a, pickDirectory, state: lastState, ...opts }),
```
    替换为：
```js
    startWork: (candidate, opts) => startWork(candidate, { api: a, pickDirectory, state: lastState, ...opts }),
    // 新清单目录行的「换个目录」（A1 第二批）：直接弹选择器，无视记忆。
    pickDir: (candidate, opts) => pickWorkspace(opts.view.shadow, { t: opts.t, candidate, ui: { pickDirectory }, status: (cwd) => api.workspaceStatus(cwd), defaultDir: (repo) => a.workDefaultDir(repo) }),
```
  - `src/client/locale/zh-CN.mjs` 的 `next` 里，把 `start` 那一行（恰好一处）：
```js
    start: { go: "开始", unset: "还没选：它来做，还是你来做 ›", meShort: "我来做", askShort: "它做完问我", prOnly: "PR 只能你自己做", who: "谁来做", it: "它来做", me: "我来做", howFar: "做到哪一步", ask: "做完问我", askNote: "它做完会停下来，等你点头才推送。", started: "已开工，对话在侧栏打开", remembered: "记住了，以后都这样", change: "改" },
```
    替换为：
```js
    start: { go: "开始", unset: "还没选：它来做，还是你来做 ›", meShort: "我来做", askShort: "它做完问我", prOnly: "PR 只能你自己做", who: "谁来做", it: "它来做", me: "我来做", howFar: "做到哪一步", ask: "做完问我", askNote: "它做完会停下来，等你点头才推送。", started: "已开工，对话在侧栏打开", remembered: "记住了，以后都这样", change: "改" },
    dir: { copy: "在一份独立拷贝里改，不动你的目录 ›", managed: "在一份托管克隆里改", local: "在本地默认检出里改", in: "在你的 {name} 里改 ›", change: "换个目录", unset: "还没选目录", unsetNote: "点一下选一个；不选的话，点「开始」时会请你选", gone: "目录找不到了", goneNote: "重新选一个；不管它的话，点「开始」时会再请你选" },
```
  - `src/client/locale/en.mjs` 的 `next` 里，把 `start` 那一行（恰好一处）：
```js
    start: { go: "Start", unset: "Not chosen yet: it does it, or you do ›", meShort: "I'll do it", askShort: "Ask me first", prOnly: "PRs are yours to do", who: "Who does it", it: "It does", me: "I'll do it", howFar: "How far", ask: "Ask me first", askNote: "It stops after building and testing, and waits for your OK before pushing.", started: "Started — the conversation opens in the sidebar", remembered: "Remembered — it will do this from now on", change: "Change" },
```
    替换为：
```js
    start: { go: "Start", unset: "Not chosen yet: it does it, or you do ›", meShort: "I'll do it", askShort: "Ask me first", prOnly: "PRs are yours to do", who: "Who does it", it: "It does", me: "I'll do it", howFar: "How far", ask: "Ask me first", askNote: "It stops after building and testing, and waits for your OK before pushing.", started: "Started — the conversation opens in the sidebar", remembered: "Remembered — it will do this from now on", change: "Change" },
    dir: { copy: "It works in a separate copy and leaves your directories alone ›", managed: "It works in a managed clone", local: "It works in the default local checkout", in: "It works in your {name} ›", change: "Pick a different directory", unset: "No directory chosen yet", unsetNote: "Click to pick one; otherwise you'll be asked when you press Start", gone: "Directory not found", goneNote: "Pick another one; otherwise you'll be asked again when you press Start" },
```
  - Change: 目录去向的优先次序是「这一次换过的 → 按仓库记住的」。它做完问我不选目录，完整路径是 `paths.workspacesDir` 加执行目录名。「打开目录」宿主今天没有接口，这一批只出完整路径。
- Step 4：运行并确认通过。
  - Run: `set -o pipefail; node --test test/client-render.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 96`、`ℹ pass 96`、`ℹ fail 0`。
  - Run: `set -o pipefail; for f in i18n locale-parity design-lint; do node --test "test/$f.test.mjs" 2>&1 | grep -E "^ℹ (tests|pass|fail)" | tr '\n' ' '; echo; done`
  - Expected: 三行依次 `ℹ tests 6 ℹ pass 6 ℹ fail 0`、`ℹ tests 1 ℹ pass 1 ℹ fail 0`、`ℹ tests 1 ℹ pass 1 ℹ fail 0`。
  - Run: `set -o pipefail; npm test 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 442`、`ℹ pass 442`、`ℹ fail 0`。

### Task 16: `workbench.mjs` 给新展开区接线

- 目标：把第二批要的东西传给 `nextDetail` 的 `ctx`——档位与目录记忆、执行目录前缀、监看仓清单、开工与换目录两个钩子；补上等你定展开区的样式。接上之后，清单里「等你定」的行就是定稿的样子。
- Files:
  - Modify: `src/client/components/workbench.mjs`（`renderNextList` 调用点的 `detail` 回调；CSS 数组）
  - Test: `test/client-render.test.mjs`
- 验证范围：一条新用例由红转绿；既有用例不变；design-lint 不变。
- 接口契约:
  - Consumes: Task 12 的 `startWork` 钩子、Task 15 的 `pickDir` 钩子（都来自 `extend`，即 `installActions` 的返回）；`getState()` 里的 `settings`、`paths`、`watch.repos`。
  - Produces: `ctx` 的完整形状——`{ t, lang, view, api, runs, templates, rowActions, openWorkSession, settings, paths, repos, startWork, pickDir, nowMs }`。
- Step 1：写失败测试。`test/client-render.test.mjs` 末尾追加：
```js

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
```
- Step 2：运行并确认当前失败。
  - Run: `set -o pipefail; node --test test/client-render.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 97`、`ℹ pass 96`、`ℹ fail 1`。红在 `AssertionError [ERR_ASSERTION]: 分开的按钮读的是全局档位 settings.autonomy`——`ctx` 里还没有 `settings`，第二格写的是「还没选」。
- Step 3：写最小实现。`src/client/components/workbench.mjs` 两处替换。
  - `renderNextList` 调用点的 `detail` 回调末尾（恰好一处）：
```js
          openWorkSession: extend?.openWorkSession,
          nowMs: Date.now(),
        }),
```
    替换为：
```js
          openWorkSession: extend?.openWorkSession,
          // 「等你定」的展开区要用的（A1 第二批）：档位与目录记忆、执行目录前缀、监看仓清单（判重名）、开工与换目录两个钩子。
          settings: state?.settings ?? {}, paths: state?.paths ?? {}, repos: state?.watch?.repos ?? [],
          startWork: extend?.startWork, pickDir: extend?.pickDir,
          nowMs: Date.now(),
        }),
```
  - CSS 数组里 `.nxrelease.is-error` 那一行（恰好一处）：
```js
  ".nxrelease.is-error{color:color-mix(in srgb,#d1242f 85%,currentColor);border-color:color-mix(in srgb,#d1242f 45%,transparent)}",
```
    替换为：
```js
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
```
  - Change: 样式只加类名，不写死底色；「还没选」「找不到了」的块沿用限流横幅的做法（边 55% / 底 8% 混 `canvas`）。
- Step 4：运行并确认通过。
  - Run: `set -o pipefail; node --test test/client-render.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 97`、`ℹ pass 97`、`ℹ fail 0`。
  - Run: `set -o pipefail; for f in i18n locale-parity design-lint; do node --test "test/$f.test.mjs" 2>&1 | grep -E "^ℹ (tests|pass|fail)" | tr '\n' ' '; echo; done`
  - Expected: 三行依次 `ℹ tests 6 ℹ pass 6 ℹ fail 0`、`ℹ tests 1 ℹ pass 1 ℹ fail 0`、`ℹ tests 1 ℹ pass 1 ℹ fail 0`。
  - Run: `set -o pipefail; npm test 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 443`、`ℹ pass 443`、`ℹ fail 0`。

### Task 17: 两批收口（构建、全量、检测器、提交）

- 目标：把两批合成一次可构建的状态并取证——重建 `lib/`、全量、检测器集合比对、改动文件清单，然后提交。装机后的界面核验在后面。
- Files:
  - Modify: `lib/client.js`、`lib/host.js`（`npm run build` 的产物，随源码同 commit 入库）
  - Create: `docs/plans/2026-11-26-new-list-and-first-start-implementation-plan.md`（本计划文件）
- 验证范围：构建退出码 0；全量 443；八个文件检测器新增条目 0；两份产物同一指纹；改动文件清单与「文件结构与职责」一致。
- 接口契约:
  - Consumes: Task 1–16 的全部产出。
  - Produces: 构建指纹（装机核验拿它比对）。
- Step 1：改动前检查。Task 7 之后又改过源码，产物还是第一批的。
  - Run: `grep -c -F "renderStartControl" lib/client.js`
  - Expected: `0`（`grep -c` 计 0 时退出码是 1，这条单独跑）。
- Step 2：构建。
  - Run: `npm run build; echo "exit=$?"`
  - Expected: 输出 `wrote lib/host.js` 与 `wrote lib/client.js build=<12 位十六进制>`，最后一行 `exit=0`。
- Step 3：指纹与产物。
  - Run:
    ```bash
    ID=$(grep -o 'dsh-l-build:[0-9a-f]*' lib/client.js | head -1 | cut -d: -f2); echo "$ID"; grep -c -F "$ID" lib/host.js; for s in nextGroups nextCount renderNextList nextDetail sayLine startWork renderDecideDetail renderStartControl upstreamGone nxgroup nxfold nxrelease nxsplit nxdirline nxdirbox; do printf "%s=%s " "$s" "$(grep -c -F "$s" lib/client.js)"; done; echo
    ```
  - Expected: 三行。第一行是 12 位十六进制；第二行 `1`；第三行 `nextGroups=3 nextCount=2 renderNextList=2 nextDetail=2 sayLine=2 startWork=5 renderDecideDetail=2 renderStartControl=2 upstreamGone=3 nxgroup=2 nxfold=4 nxrelease=4 nxsplit=4 nxdirline=2 nxdirbox=3`。宿主侧的 `releaseHeldWithReplies` 不在客户端包里，是预期的。
- Step 4：全量与改动清单。
  - Run: `set -o pipefail; npm test 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 443`、`ℹ pass 443`、`ℹ fail 0`。
  - Run: `git status --short`
  - Expected: 源码与测试 13 个（`src/client/logic.mjs`、`src/client/components/nextRows.mjs`、`workbench.mjs`、`candidateRow.mjs`、`actions.mjs`、两本词典、`src/store.mjs`、`src/handlers.mjs`、`test/logic.test.mjs`、`test/client-render.test.mjs`、`test/store.test.mjs`、`test/handlers.test.mjs`），产物 2 个（`lib/client.js`、`lib/host.js`），另有本计划文件与设计文档的改动。多出别的文件就是计划外改动，先停下来说明。
- Step 5：检测器。在 `<仓库>` 根目录，先设两个环境变量再整段执行下面的脚本。`BASE` 取开工前最后一个提交（Task 0 Step 1 记下的那个；做过可选的 checkpoint 提交也仍用最早的那个）。
  ```bash
  BASE=<开工前最后一个提交>
  IMPECCABLE=<技能目录>/impeccable/scripts/impeccable
  ```
```bash
# 两批收口：detector 逐文件集合比对（基线 = 本计划开工前的提交）。旧版文件须放在项目目录内（检测器只对项目内文件套用 DESIGN.md）；
# 去行号后的条目集合不得出现基线版没有的条目。在 <仓库> 根目录跑；先设 BASE 与 IMPECCABLE 两个环境变量（见上面两行）。
set -o pipefail
IMPECCABLE=${IMPECCABLE:-<技能目录>/impeccable/scripts/impeccable}
BASE=${BASE:?先设 BASE 为开工前最后一个提交}
norm() { jq -r '.[] | "\(.antipattern)|\(.snippet // "")"' | sort; }
rm -rf .detector-old
for f in src/client/components/nextRows.mjs src/client/components/workbench.mjs src/client/components/candidateRow.mjs src/client/components/actions.mjs src/client/logic.mjs src/client/locale/zh-CN.mjs src/client/locale/en.mjs lib/client.js; do
  mkdir -p ".detector-old/$(dirname "$f")"; git show "$BASE:$f" > ".detector-old/$f" 2>/dev/null || : > ".detector-old/$f"
  norm < <("$IMPECCABLE" detect --json "$f") > .detector-old/new.txt
  norm < <("$IMPECCABLE" detect --json ".detector-old/$f") > .detector-old/old.txt
  echo "$f 旧=$(wc -l < .detector-old/old.txt) 新=$(wc -l < .detector-old/new.txt) 新增条目=$(comm -13 .detector-old/old.txt .detector-old/new.txt | wc -l)"
done
rm -rf .detector-old
```
  - Expected: 八行，每行「新增条目=0」。读数（副本实测，基线 `ba3a784`）：`nextRows.mjs`、`candidateRow.mjs`、`actions.mjs`、`logic.mjs`、两本词典都是旧 0 新 0；`workbench.mjs` 旧 11 新 11；`lib/client.js` 旧 12 新 12。K0 先落地时基线换成 K0 之后的提交，读数以当时为准，判据仍是「新增条目=0」。
- Step 6：提交（pre-commit 钩子会再跑一遍全量；docs 独立）。
  - Run: `git add src/client/logic.mjs src/client/components/nextRows.mjs src/client/components/workbench.mjs src/client/components/candidateRow.mjs src/client/components/actions.mjs src/client/locale/zh-CN.mjs src/client/locale/en.mjs src/store.mjs src/handlers.mjs test/logic.test.mjs test/client-render.test.mjs test/store.test.mjs test/handlers.test.mjs lib/client.js lib/host.js && git commit -m "feat(client): 新清单——按下一步谁动分组，等你定的行与开始按钮"`
  - Expected: 提交成功，钩子里的全量是 443。
  - Run: `git add docs/plans/2026-11-26-new-list-and-first-start-implementation-plan.md && git commit -m "docs(plans): 新清单与第一次点开始实施计划入库"`
  - Expected: 提交成功。设计文档 §21 的落地注记另提，写清哪些实机核验有样本、哪些记「未实测」。

## 两批落地后的实机核验

时序同第一批：评审通过之后，重启须主人同意，`dshm_restart` 是当轮最后一个动作，核验放下一轮。先对指纹、先清点样本（两个命令同「第一批落地后的实机核验」第 1、2 步），再做下面这些。

1. **行第二行是一句人话。** 清单里每条候选的第二行是「它说该做 · 真问题 · 很急」这种句子，没有百分比、没有四枚小 chip；没读过的写「它还没读」。控制台里读一行看看：
   ```js
   const host = [...document.querySelectorAll("[data-dsh-l-build]")].at(-1);
   console.log([...host.shadowRoot.querySelectorAll(".row .says")].slice(0, 6).map((n) => n.textContent));
   ```
   - Expected: 六句话，形如 `['它说该做 · 真问题 · 很急', '它说先放着 · 等对方回复 · 拿不准 · 一般', '它还没读', …]`。照写这份计划时的线上数据，只有一条已分诊的候选，其余都是「先不做的」——那一条有句子，折叠行里的也是句子。
2. **等你定的行。** 展开一条：上面是它的理由，右边「在 GitHub 上看原帖」；下面「开始 │ … ▾」「先放着」「不做」；再下一行是目录行；最后是「更多」。
   - 档位还没选过时（`GET /dsh-l/state` 里 `settings.autonomy` 是 `null`），第二格是「还没选：它来做，还是你来做 ›」。点「开始」出两个问题，「谁来做」谁都没预选。选「我来做」再点问题里的「开始」：这是真实开工，会弹选目录、开一个对话，要主人在场同意；开工后那一块变成「已开工，对话在侧栏打开」和「记住了，以后都这样 · 改」。点「改」，档位清掉，重新问。
   - 没有真实开工的样本就只看不动：`settings.autonomy` 是 `ask` 时第二格是「它做完问我 ▾」，目录行是「在一份独立拷贝里改，不动你的目录 ›」，点开出完整路径；▾ 点开是两个问题，选完收起，第二格跟着变，`settings.autonomy` 不变。
3. **先放着与不做。** 对一条候选点「先放着」：没有确认框，那一块就地变成「已先放着 · 撤销」；与建议不同时多一行可选的「为什么？」，点「记下」写「记下了」。点「撤销」回来。不点撤销的话，下次重绘这条进「先不做的」。**焦点（判据 8）**：点完「先放着」，键盘焦点应落在「撤销」上（按 Tab 从它继续往下走，而不是跳回页面顶部）；再按 Enter 撤销，清单重绘。这一处只保当下；整行级的焦点回归归 A2（D44）。**「不做」侧（判据 2）**：找一条它的建议本来就是「不用做」的候选（没有就用「更多 › 改它的判断」先把建议改成不用做），行上那句话含「不用做」，点「不做」不出现「为什么」，就地变「已定为不做」。
4. **有新回复回「等你定」。** 上一步先放着的那条，备注里记着当时的评论数。等它真的有了新回复（或者挑一条最近有人在回的 issue 来做这一步），刷新之后它回到「等你定」，第二行最前面是「有新回复了」。核对：`curl -s http://127.0.0.1:3080/dsh-l/state` 里这条的 `history` 最后一条是 `triaged | replied:<评论数>`。没有新回复就记「未实测」，不要去别人仓里发评论凑数。
5. **上游已关闭的放行卡。** 只有停在闸门、且上游已关闭的执行才有样本；有则卡上只有「上游已关闭」标记和「取消执行」。当前线上没有，记「未实测」。
6. **PR 行。** 监看仓里有 PR 候选时，第二格是「PR 只能你自己做」，▾ 那一格不可点，问题里没有「它来做」。当前线上的 PR 都已关闭，在「先不做的」里点开看得到。
7. **旧界面还在。** 五个标签页、批量条、筛选、看板都在。「等你定」的行展开不再出现旧的「人工推翻」「移到」「G2 / G3」按钮——那三样搬进了「更多」。
8. **键盘走查（判据 8）。** 不用鼠标：Tab 把焦点移进清单，Enter 展开一条「等你定」，Tab 到「先放着」，Enter 点下，焦点应已落在「撤销」上；再 Enter 撤销，清单重绘、那条回到「等你定」。全程焦点不丢（不落到 body 导致 Tab 从页面顶部重来）。范围声明：只保这一条路径；行级焦点回归归 A2（D44）。
9. **第二条一键开始（判据 5）。** 档位还没选（`settings.autonomy` 为 `null`）时，对第一条候选点「开始」，就地出两个问题；答完它开工，那一块显示「记住了，以后都这样 · 改」。再展开第二条：第二格直接写明这次谁做（「它做完问我 ▾」或「我来做 ▾」），一键开始，不再问。点「改」清掉记住的档位，再点「开始」重新问两个问题。要真开工，须主人在场同意；没有样本记「未实测」（单元用例在 Task 14）。
10. **找不到了能重选（判据 6）。** 把按仓库记住的目录指向一个不存在的路径（改 `settings.workDirs` 后刷新，或在选择器里手填一个失效目录），点「开始」，应出现「找不到了」并回落选择器；重选一个存在的目录后开工成功。实机步可选——单元用例已在 Task 12 覆盖 `workspace-not-found` 回落；实机做了就记结果，没做记「按单元用例核对」。

记录口径同第一批：有样本的写看到了什么，没有的记「未实测」。

## 执行纪律

- 开始实现前，先批判性复查整份计划；发现缺项、矛盾、命名不一致或验证命令无效，先修计划。
- 按任务顺序执行，不无声跳步、合并步或改变任务目标；每个任务完成后运行其验证。
- 遇到阻塞、重复失败或计划与仓库现实不符，立即停下来说明，不猜。
- 任何一步全量计数低于前一步，即停。
- 先立后破：Task 6 一接上，放行卡就在清单里；Task 14 登记之前，「等你定」的行一直走旧展开区，界面上不会出现没有「开始」的行。Task 13 立起函数不登记、Task 14 才登记，就是为了这个。
- 等选择器的那几处测试不能先 `await`——选择器要等人点了按钮才返回（Task 12 的夹具注释）。
- 重启与实机核验在评审通过后进行；重启须主人同意，`dshm_restart` 为当轮最后一个动作。两批的实机核验步骤跟在各自的收口任务后面。

## 最终验证

- 从仓库原文按任务顺序整体回放一遍补丁（计划评审时做过，13 个源码与测试文件，回放结果与实现它的副本逐字相同）：`npm run build` 退出码 0，`lib/client.js` 的指纹 `acbddb1a924c` 与 `lib/host.js` 里的是同一个；全量 `ℹ tests 443`、`ℹ pass 443`、`ℹ fail 0`；各文件终点 logic 35、client-render 97、handlers 83、store 31、i18n 6、locale-parity 1、design-lint 1，其余 18 个文件与起点相同。指纹随仓库原文之外的东西变（比如 K0 先落地），执行时以自己构建出来的为准，核对的是两份产物同一个指纹。
- 把 K0 Task 10 的三行叠上去再回放一遍：全量 443，三处 `blocked-by-gate` 都在。
- 每个任务的红灯都复演过：从「这个任务绿之前」的源码状态只跑它的新用例，全红，红在计划写的那条断言上。
- 执行者做完 Task 17 之后的核对：`git status --short` 里是「文件结构与职责」表里那 15 个改动文件加本计划文件；`set -o pipefail; npm test 2>&1 | grep -E "^ℹ (tests|pass|fail)"` 是 443 / 443 / 0；下面这段检测器每个文件「新增条目=0」。
  ```bash
  set -o pipefail
  IMPECCABLE=<技能目录>/impeccable/scripts/impeccable
  BASE=<开工前最后一个提交>
  norm() { jq -r '.[] | "\(.antipattern)|\(.snippet // "")"' | sort; }
  rm -rf .detector-old
  for f in src/client/components/nextRows.mjs src/client/components/workbench.mjs src/client/components/candidateRow.mjs src/client/components/actions.mjs src/client/logic.mjs src/client/locale/zh-CN.mjs src/client/locale/en.mjs lib/client.js; do
    mkdir -p ".detector-old/$(dirname "$f")"; git show "$BASE:$f" > ".detector-old/$f" 2>/dev/null || : > ".detector-old/$f"
    norm < <("$IMPECCABLE" detect --json "$f") > .detector-old/new.txt
    norm < <("$IMPECCABLE" detect --json ".detector-old/$f") > .detector-old/old.txt
    echo "$f 旧=$(wc -l < .detector-old/old.txt) 新=$(wc -l < .detector-old/new.txt) 新增条目=$(comm -13 .detector-old/old.txt .detector-old/new.txt | wc -l)"
  done
  rm -rf .detector-old
  ```
- 单文件终点逐个单跑核对；提交之后 `git status --short` 无未提交改动（设计文档的落地注记除外）。
- 修改摘要须列出：两笔提交的 sha、新增词典键清单、`settings.autonomy`、`releaseHeldWithReplies`、实机核验里哪些有样本、哪些记了「未实测」。

## 审阅 Checkpoint

- 计划正文结束后再请求审阅；审阅通过前不进入实现。
- 执行方是普通编码 agent 或人工执行者。
