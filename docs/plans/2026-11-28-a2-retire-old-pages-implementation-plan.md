# dsh-l 拆旧页与收尾实施计划（A2：自动读、空状态、设置面板、批量、删除旧页、焦点与键）

## 目标

对 design-v2.md「§21 补充：A2 与 C 的对质定稿」的 A-1 到 A-7 七项做落地。不引入新的产品决定：

1. **A-1 自动读**（O19/D4 提前进 A2）：刷新成功后自动读一批 inbox 候选（每批最多 10 条，语言跟随界面）；读不完留「再读 10 条」；读失败一行「它没读成，稍后再试」并带「重试」；空响应当作读完了；所有刷新入口与筛选条「分诊待分诊」共用同一个 busy 闸。
2. **A-2 首句说明**（D8）跟「从没读过」走，不跟列表为空走；读的时候「正在读 N 条…」。
3. **A-3 四个空状态**（D43）：没选仓库、从没读过（与首句合并）、都清完了、筛选为空。
4. **A-4 批量处理**（D19）：「更多筛选」折叠里的开关（默认关）；只有「等你定」行出勾选框；动作三个「先放着所选」「不做所选」「批量改它的判断」，「移到 待拍板」删；有勾选才有批量条，条上「退出批量」；x 键只在批量模式生效。
5. **A-5 设置面板**（D24）：入口只有页头「设置」；首屏两行「放手到哪一步」「通知」；「高级」折叠：按仓库目录表（可改可删）、并发、刷新间隔、保留天数、两枚模型、Preset、审批策略、角色（整块挂入）。页头「已连接」「退出」不动。
6. **A-6 删除**：看板、待我确认页、会话页、顶部管线、标签页、命令面板五个切页项、旧「自动执行确认条」死代码、数字键。Peek（p 键）留着。
7. **A-7 焦点与键**（D44、D45）：行内动作按钮稳定导航键；重绘后焦点回同一行标题；动作结果进朗读区（重绘之后播报，`reload:false` 的动作也播报）；数字键删；破坏性动作只在焦点位于按钮时回车触发（现状已满足，计划内核对并钉住）。
8. **顺手一件**（K0 留给界面的）：旧 `rowActions` 执行错误 chip 接 `errorText`。

**不在本计划**：失败卡三按钮与卡片三问（C-1/C-3/C-4，C 那份）；出错归码（C-5）；通知文案（C-6）；「它自己挑活」设置行（随 E）；「分诊不建会话直接问模型」与 D48（E）；`nextRows.mjs` 六个卡片函数本体的改动（C）；`errors.codes` 段与 i18n 白名单（C）。

## 架构快照

1. **自动读是纯客户端改动，宿主侧零改动**。`POST /dsh-l/triage`（`handlers.mjs` 的 `postTriage`）已接受 `keys` 1..10 并在失败时留痕；客户端在 `view.refresh()` 成功（`authenticated !== false`）且 inbox 有候选时调 `readBatch()`：取 inbox 前 10 条（`logic.mjs` 的 `pickTriageBatch` 现成）、`a.triage(keys, lang)`。三个闭包状态：`reading`（进行中，paint 出「正在读 N 条…」）、`readFailed`（「它没读成，稍后再试」+「重试」按钮，原因只进 `console.warn`）、`readMore`（上次读有进展——`updated` 非空——且 inbox 还有没读的 → 「再读 10 条」；空响应当作读完了）。所有读入口共用一个 busy 闸：`view.refresh` 开头 `if (busy) return`（页头刷新、⌘K 刷新、仓库选择器保存后都走它），`runRead` 同闸；「再读 10 条」「重试」与筛选条的「分诊待分诊 (N)」（`actions.mjs` 的 `bar` 钩子，经 `view.triageInbox`）都经 `runRead`。挂载时的 `reload` 不触发自动读——只挂在「刷新成功」这一条路径上（A-1 原文）。
2. **首句说明与空状态**都在清单视图顶部：`neverRead` = 有候选且全部没有 `triage`（「从没读过」），此时清单顶部是 D8 的句子（`introline`），读进行中换成「正在读 N 条…」；列表为空再分三种（筛选为空 / 没选仓库 / 都清完了——从没读过与首句合并不另出空态行）。空态块的类名沿用 `empty`、词典沿用 `emptyStates.*`（不改名，少动既有用例），新增 `emptyStates.allDone / noWatch / pickRepos` 与 `intro.neverRead`；旧文案键 `emptyStates.backlog` 随旧空态删除。渲染顺序：`reading` 行 > 首句 / 空状态 > 分组。
3. **设置面板重做**：`openSettings` 整体换新（`actions.mjs`）——首屏「放手到哪一步」（三档 segmented：我来做 / 做完问我 / 还没选，读写 `settings.autonomy`，「还没选」提交 null）与「通知」（飞书 webhook：保存 / 测试，测试前自动保存）；「高级」`<details class="advanced">` 折叠里是现有全部字段（刷新间隔、并发、分诊模型、开工会话模型、Preset、审批策略、宿主默认模型一行）加三样新的：按仓库目录表（`settings.workDirs`，每行「换目录」「删除」，走新增路由 `POST /dsh-l/settings/workdir`）、保留天数（`workspaceRetentionDays`，1–90 客户端校验，`putSettings` 已支持）、角色（`rolesTab.mjs` 整块经 `renderRoles` 注入挂进折叠区）。`api.models()` / `putSettings` / `postSettingsWorkdir` / 飞书都走 seam `a`（`deps.api`）。`workDirs` 的改删不经 `putSettings`——走独立小路由（`handlers.mjs` 的 `postSettingsWorkdir` + `store.setWorkDir(repo, null)` 删除语义 + `host.mjs` 路由表一行 + `api.postSettingsWorkdir` 一行）。面板开着时不 reload（paint 会把面板抹掉）：目录表改删先改本地 `current.workDirs`，关面板时才 `onSaved`。
4. **批量与筛选**：`batchMode` 闭包开关（默认关）住在「更多筛选」折叠里（`<details class="morefilter">`，D7：首屏筛选条只留 type chips + 仓库下拉；阶段、紧急度两个下拉与批量开关都在折叠里，全页只留这一个「更多」入口，页头无独立批量 chip；开合 `moreOpen` 跨重绘保留）；开时 `renderNextList` 的 `row(item)` 只对 `item.kind === "decide"`（「等你定」组）给 `selectable: true`；有勾选才出批量条，三动作（先放着所选 = stage held + `watch:<评论数>` 备注、不做所选 = stage closed、批量改它的判断 = 现有 override 表单），「移到 待拍板」删；批量条尾「退出批量」关开关并清勾选。keynav 的 `x` 保留，workbench 的 `rowSelect` 回调只在 `batchMode` 时转发。Task 4 先把开关放页头，Task 4b 移进折叠——两步各带用例。
5. **删除**：四个组件文件（`kanban.mjs`、`review.mjs`、`sessionsView.mjs`、`pipelineStrip.mjs`）与它们在 `workbench.mjs` 的挂载点、`activeTab`/`sessionsItems` 状态与标签条、页头「待确认 (N)」跳转 chip、`keynav` 的 `tabSwitch` 与数字键、帮助浮层 `kbd.digits`、命令面板 `paletteActions` 的五个切页项（面板本身与 ⌘K 留着）、`actions.mjs` 的 `mkAutoRun`/`autoHost` 死代码。`logic.mjs` 的纯函数（`needsReview`、`stripCells`、`stageCounts`、`kanbanColumns`、`sortGateRunsByWait`、`badgeLabel`、`groupCandidates`）整体保留、`test/logic.test.mjs` 一条不动——有测试、无消费方，登记「留给 G/E」。`sessionsFeed`/`startAnother` 钩子保留（`index.mjs` 在 A2 不碰，钩子成为已记录的死代码）。
6. **焦点与朗读区**：行标题已有稳定键 `row-title:<key>`；展开区动作按钮的 navKey 现在是顺序号（重绘即变）。改法在分派层：`nextRows.mjs` 新增共用件 `stampActionKeys(rootEl, key)`，`nextDetail` 渲染之后（两个分支：登记的渲染器、`ctx.rowActions` 兜底）给展开区内的按钮赋 `row-action:<key>:<i>`，`decorateNextRow` 同理给行上的按钮赋；paint 的 `assignNavKeys` 用 `??=`，不覆盖已赋的稳定键。朗读区是 `role="status" aria-live="polite"` 的常驻元素挂 `workSurface` 尾，`announce(msg)` 写入；`nextRows.mjs` 的 `rowAct` 改签名 `go(fn, { reload, announce })`：成功后先重绘（`reload` 为 true 时）再 `ctx.announce?.(announce)`——`reload:false` 的动作也播报。现有 paint 的 navKey 焦点复位机制（快照 → 同键元素 focus）自动生效，无需新机制。
7. **顺手件**：`rowActions` 的执行错误 chip（`runRow` 里 `err.textContent = runInfo.error`）改 `errorText(runInfo.error, t) ?? runInfo.error`。

## 路径占位

`<仓库>` = 本仓库根目录；`<技能目录>` = impeccable 技能所在目录；`<副本>` = 仓库外的核验副本目录（执行者自选，判据命令里的相对路径不变）。

## 全局约束（逐字继承 dsh-l 仓约与 §21 补充）

- 零运行时依赖（devDeps 仅 esbuild）；`package.json` / `package-lock.json` 不动。
- UI 改动先 `npm run build` 再全量 `npm test`；`lib/client.js` + `lib/host.js` 随源码同 commit 入库；提交前显式退出码双 0。
- 双语 parity：`zh-CN.mjs` 与 `en.mjs` 键集相同；新增 `t("…")` 一律静态字面量键，动态前缀键不得新增。
- design-lint：变量名不得遮蔽 deps seam `a` / `ctx`；组件禁内联 `min-height` <36px 与 `font-size:14px`（workbench 的共享 CSS 数组豁免）。
- 颜色走 `color-mix` 加 `canvas` / `canvastext`，不写死底色；不用浮层挂被滚动容器裁切的位置（设置面板沿用既有遮罩形态，挂 shadow 根）。
- 本计划不碰面：`src/engine/**`、`src/feishu.mjs`、`src/triage.mjs`、`src/workflows/**`、`src/client/index.mjs`、`nextRows.mjs` 六个卡片函数本体（`renderGateDetail` / `renderFailedDetail` / `renderRunDetail` / `renderSessionDetail` / `renderDecideDetail` / `renderStartControl`）、词典 `errors.codes` 段、`test/i18n.test.mjs` 的 `errors.codes` 白名单项。两处显式豁免：`src/client/api.mjs` 加一行 `postSettingsWorkdir`（新路由的客户端消费点必须在 api 层；C 不碰 api.mjs、无并行冲突）；`nextRows.mjs` 的共用件 `rowAct` / `nextDetail` / `decorateNextRow` 与新增 `stampActionKeys`（卡片函数本体不动）。需要的新接口只在 `handlers.mjs` 的设置路由最小新增（`workDirs` 改删），其余复用现成路由。
- TDD：先红后绿；红必须落在目标断言行；新符号在测试里用顶层动态导入引入；`node --test` 选项在文件参数之前；管道用 `set -o pipefail`；字符串核对用 `grep -F`；`grep -c` 计 0 时退出码是 1，不入 `&&` 链。
- 替换类改动的纪律：每处「原文」在当时的文件里恰好一处（`grep -c -F` 核对为 1 再改）；「末尾追加」的块以完整语句收尾。
- 删除类任务的判据：删后全量 = 删前 − 被删用例数；每一条被删/改用例在本计划点名（见「测试基线」表的删除面清单）。
- 宿主重启与实机核验在评审通过后进行；重启须主人同意，`dshm_restart` 为当轮最后一个动作。
- K0 之后分诊会话不带工具：自动读是它第一次无人值守触发——实机核验时若分诊整批失败并带 `tools.restrict` 或 `cannot get property "tools"` 字样，停下报告，不回滚成不挂闸。

## 输入工件

- `docs/design-v2.md`「§21 补充：A2 与 C 的对质定稿」（A-1 到 A-7、C-1 到 C-6 与文件归属）；§21 正文 D1、D7、D8、D19、D24、D43–D45。
- `docs/plans/2026-11-26-new-list-and-first-start-implementation-plan.md`（A1 的接线现状：`renderNextList` 调用点、`nextDetail` 的 ctx 形状、`nextRows.mjs` 的登记表）。
- K0 计划（分诊不带工具的现状，`makeTriage` setup 三步）。

## 测试基线（HEAD `5490471`，副本实测 2026-11-29，工作树干净）

| 文件 | 起点 | 本计划后 | 增量来源 |
|---|---|---|---|
| client-render | 97 | 91 | Task 1 改写 1 条、新增 3 条（→100）；Task 2 删 1 新增 1（→100）；Task 3 +1（→101）；Task 4 +1（→102）；Task 4b +1（→103）；Task 5 删 16 条、新增 1 条（→88）；Task 6 +3（→91） |
| logic | 35 | 36 | Task 1 +1（`triageRemaining`） |
| handlers | 83 | 84 | Task 3 +1（`postSettingsWorkdir`） |
| sessions-view | 3 | 0（文件删） | Task 5 −3 |
| i18n / locale-parity / design-lint | 6 / 1 / 1 | 6 / 1 / 1 | 不变（新键进双字典、死键中英成对删，守护照常绿） |
| 其余 23 个文件 | 241 | 241 | 不变 |
| 全量 | 459 | 452 | −7（logic +1、handlers +1、client-render −6、sessions-view −3） |

**逐任务累计（副本实测 2026-11-29）**：Task 1 → 463；Task 2 → 463；Task 3 → 465；Task 4 → 466；Task 4b → 467；Task 5 → 449；Task 6 → 452；Task 7（构建后）→ 452。

**用例处置总表**（每一条被删 / 改的用例在本计划点名；删除面以 Task 5 Step 5 的盘点脚本算出的集合差为准）：

| 任务 | 用例 | 处置 |
|---|---|---|
| Task 1 | 「bar 批量分诊吞错就地呈现（P1 小债 A）」 | 整条替换为「bar「分诊待分诊」按钮（P-16）…」 |
| Task 2 | 「workbench 清单双空态：过滤空给清除过滤按钮，真空给 backlog 文案（P0-4）」 | 删（四态新用例全覆盖；「真空给 backlog 文案」与 A-3 相悖） |
| Task 4 | 「多选 + 批量动作：勾选/批量关闭/批量推翻统一理由/部分失败保留勾选（P1-7/B4）」 | 改写：开批量前置；「关闭所选」改「不做所选」 |
| Task 4 | 「批量表单闭包态 + crimson 清偿 + 死基建移除 + navKey 候选键（P2 Task 1）」 | 改写：开批量前置 |
| Task 5 | 四条 `renderSessionsView`、三条 `sessionsView` DOM 用例、四条 `review` 用例、一条 `kanban`、「自动执行确认条」、「会话页另开：托管根下…」 | 删 16 条（逐条见 Task 5 删除面表） |
| Task 5 | 「rowActions 状态映射…」「过滤升级…」「keynav 键位分派纯逻辑…」「motion token…」「rowActions：可开工行出「开工」…」「另开的目录守卫…」「会话页「另开」失败…」「workbench 清单改按「下一步谁动」分组…」 | 改写 8 条（逐条见 Task 5 改写表） |

**K0/A1 平移**：无——本计划基线即 HEAD `5490471`。

## 文件结构与职责

| 文件 | 动作 | 职责 |
|---|---|---|
| `src/client/components/workbench.mjs` | 改 | 自动读闭包与三行提示、`runRead`/`view.triageInbox`、`view.refresh` busy 闸；首句说明、三个空状态分支；`batchMode`/`moreOpen` 闭包、「更多筛选」折叠（阶段/紧急度下拉 + 批量开关）、批量条重做、`row()` 的 selectable 按 decide+batchMode、`rowSelect` 守卫；朗读区挂载与 `announce`；删 strip/标签页/四视图挂载/数字键 tabSwitch/页头跳转 chip |
| `src/client/components/actions.mjs` | 改 | `openSettings` 整体重做（首屏两行 + 高级折叠：目录表/保留天数/角色挂载/飞书）、`header` 钩子传入 `pickDirectory`/`workflow`/`view`/`deps`/`renderRoles`、`bar` 钩子改走 `view.triageInbox`、`rowActions` 删 mkAutoRun/autoHost、执行错误 chip 接 `errorText`、`strip` 钩子删、`renderStrip` import 删 |
| `src/client/components/nextRows.mjs` | 改 | 共用件 `rowAct` 改签名 `go(fn, { reload, announce })`（重绘之后播报）；新增 `stampActionKeys`；`nextDetail`/`decorateNextRow` 渲染之后打稳定键（六卡片函数本体不动） |
| `src/client/logic.mjs` | 改 | 末尾追加导出 `triageRemaining`；纯函数（`needsReview` 等）保留不删——登记「留给后面的」 |
| `src/handlers.mjs` | 改 | 设置路由最小新增：`POST /dsh-l/settings/workdir`（改/删某仓库的目录记忆，逐键校验） |
| `src/host.mjs` | 改 | 路由表增 `/dsh-l/settings/workdir` 一行 |
| `src/store.mjs` | 改 | `setWorkDir(repo, null)` 删除语义 |
| `src/client/api.mjs` | 改 | `postSettingsWorkdir` 一行（显式豁免） |
| `src/client/components/keynav.mjs` | 改 | `tabSwitch` 参数与数字键分支删、帮助浮层 `kbd.digits` 行删 |
| 删除：`src/client/components/kanban.mjs`、`review.mjs`、`sessionsView.mjs`、`pipelineStrip.mjs` | 删 | 随 A-6 |
| 保留：`src/client/components/rolesTab.mjs`、`peek.mjs`、`commandPalette.mjs`、`runDetail.mjs`、`repoPicker.mjs`、`connectionCard.mjs`、`loginGate.mjs`、`stateDot.mjs`、`uiFeedback.mjs`、`candidateRow.mjs` | 不动 | 角色整块挂进设置高级（组件与用例不删）；Peek 留；命令面板留（切页项删） |
| `src/client/locale/zh-CN.mjs` / `en.mjs` | 改 | `read.*`（自动读四键）、`intro.neverRead`、`emptyStates.allDone/noWatch/pickRepos`、`settings2.*`、`batch2.*`、`filters.more`、`announce.*`；`batch.override` 文案改「批量改它的判断」；删真死键（`emptyStates.backlog`、`batch.close`、`kanban.*`、`tabs.*`、`kbd.digits`、`emptyStates.kanbanCol`、`stages.*` 及脚本算出的其余死键——`review.*`、`sessions.*` 是活键，保留） |
| `test/logic.test.mjs`、`test/client-render.test.mjs`、`test/handlers.test.mjs` | 改 | 各任务用例；`test/sessions-view.test.mjs` 删 |

一起变化的边界：自动读（Task 1）动 workbench + actions 的 `bar` 钩子 + logic + 词典；首句与空状态（Task 2）只动 workbench + 词典；设置面板（Task 3）动 actions + handlers + host + store + api + 词典；批量（Task 4）与筛选收敛（Task 4b）都在 workbench + 词典；删除（Task 5、6）只减不加；焦点与朗读区（Task 6）动 workbench + nextRows + actions + 词典。真死键的删除集中在 Task 5 的一个步骤（删后 i18n / locale-parity / 全量必须仍绿——不绿就不是死键）。

## 任务清单

### Task 0: 基线核对

- Step 1：`set -o pipefail; cd <仓库>; npm test 2>&1 | grep -E "^ℹ (tests|pass|fail)"` → `ℹ tests 459`、`ℹ pass 459`、`ℹ fail 0`。
- Step 2：`git rev-parse --short HEAD` → `5490471` 或其后仅含文档提交；`git status --short` 里除计划文件外为空。
- Step 3：`grep -c -F "renderStartControl" lib/client.js` → `2`（K0/A1 产物在位；`grep -c` 计 0 时退出码是 1，此条单独跑）。

### Task 1: 自动读（A-1）——刷新成功后读一批

- 目标：`view.refresh()` 成功后自动对 inbox 前 10 条跑分诊；清单顶部三行（正在读 / 读失败带重试 / 再读 10 条）；空响应当作读完了；所有刷新入口与筛选条「分诊待分诊」共用同一个 busy 闸（P-53）。
- Files:
  - Modify: `src/client/logic.mjs`（追加导出 `triageRemaining`）
  - Modify: `src/client/components/workbench.mjs`（import 行、三个闭包、`readBatch` / `runRead` / `view.triageInbox`、`view.refresh` 重写、清单顶部三行）
  - Modify: `src/client/components/actions.mjs`（`bar` 钩子：「分诊待分诊」按钮改走 `view.triageInbox`）
  - Modify: `src/client/locale/zh-CN.mjs`、`en.mjs`（`read.*` 四键）
  - Test: `test/logic.test.mjs`（+1）、`test/client-render.test.mjs`（改写 1 条、新增 3 条）
- 接口契约:
  - Consumes: `logic.mjs` 的 `pickTriageBatch(list, filters)`（默认过滤 + `stage === "inbox"` 取前 10）；`api.triage(keys, lang)`（返回 `{ updated }`）；`view.reload()`。
  - Produces: workbench 闭包 `reading` / `readFailed` / `readMore`；`view.triageInbox()`（= `runRead`，busy 闸 + 读一批 + reload）；logic 导出 `triageRemaining(list)`（inbox 总数，供「再读 10 条」判在不在）。
- 验证范围：logic 一条新用例由红转绿；client-render「bar 批量分诊吞错就地呈现」整条改写 + 三条新用例由红转绿。
- Step 1（红）：
  - `test/logic.test.mjs` 末尾追加：

```js

test("triageRemaining：inbox 总数（「再读 10 条」在不在的依据）；无 inbox 为 0（design-v2 §21 补充 A-1）", async () => {
  const { triageRemaining } = await import("../src/client/logic.mjs");
  const mk = (stage) => ({ key: "o/r#issue#" + Math.random(), repo: "o/r", type: "issue", number: 1, title: "t", stage });
  assert.equal(triageRemaining([mk("inbox"), mk("inbox"), mk("triaged")]), 2);
  assert.equal(triageRemaining([mk("triaged")]), 0);
  assert.equal(triageRemaining([]), 0);
  assert.equal(triageRemaining(undefined), 0);
});
```

  - `test/client-render.test.mjs`：把「bar 批量分诊吞错就地呈现（P1 小债 A）」整条（原文如下，恰好一处）替换为新用例——手动分诊按钮保留（评审 P-16），但改走 workbench 的 `view.triageInbox`，与自动读同闸同结果行。

原文：

```js
test("bar 批量分诊吞错就地呈现（P1 小债 A）", async () => {
  const { installActions } = await import("../src/client/components/actions.mjs");
  let fail = true;
  let reloads = 0;
  const hooks = installActions({ getLang: () => "zh-CN", openWorkSession: () => true, pickDirectory: null, sessionsFeed: () => [], deps: { api: { triage: async () => { if (fail) throw new Error("boom"); return {}; } } } });
  const bar = new FakeElement("div");
  hooks.bar(bar, { t, state: { candidates: [{ key: "o/r#issue#1", stage: "inbox", type: "issue", repo: "o/r", triage: null }] }, filters: { type: "all", repo: "all", urgency: "all" }, view: { reload: async () => { reloads++; } } });
  const settle = () => new Promise((r) => setTimeout(r, 0));
  const errLine = () => find(bar, (n) => n.className === "rowerr")[0];
  const batchBtn = find(bar, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent.includes(t("actions.triageBatch")))[0];
  batchBtn.onclick();
  await settle();
  assert.ok(errLine().style.display === "block" && errLine().textContent.includes("boom"), "失败就地呈现");
  assert.equal(reloads, 0, "失败不 reload");
  fail = false;
  batchBtn.onclick();
  await settle();
  assert.equal(errLine().style.display, "none", "成功清除");
  assert.equal(reloads, 1, "成功 reload");
});
```

替换为：

```js
test("bar「分诊待分诊」按钮（P-16）：文字带 inbox 计数、没 inbox 时禁用、点击交给 view.triageInbox（与自动读共用 busy 闸与结果行）", async () => {
  const { installActions } = await import("../src/client/components/actions.mjs");
  const handed = [];
  const hooks = installActions({ getLang: () => "zh-CN", openWorkSession: () => true, pickDirectory: null, sessionsFeed: () => [], deps: { api: { triage: async () => { throw new Error("不该直接调 api.triage"); } } } });
  const bar = new FakeElement("div");
  hooks.bar(bar, { t, state: { candidates: [{ key: "o/r#issue#1", stage: "inbox", type: "issue", repo: "o/r", triage: null }] }, filters: { type: "all", repo: "all", urgency: "all" }, view: { reload: async () => {}, triageInbox: async () => { handed.push(1); } } });
  const batchBtn = find(bar, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent.includes(t("actions.triageBatch")))[0];
  assert.equal(batchBtn.textContent, t("actions.triageBatch") + " (1)", "文字带 inbox 计数");
  batchBtn.onclick();
  await new Promise((r) => setTimeout(r, 0));
  assert.deepEqual(handed, [1], "点击交给 view.triageInbox（不直接调 api.triage）");
  const bar2 = new FakeElement("div");
  hooks.bar(bar2, { t, state: { candidates: [] }, filters: { type: "all", repo: "all", urgency: "all" }, view: { reload: async () => {}, triageInbox: async () => {} } });
  assert.equal(find(bar2, (n) => String(n.tagName).toUpperCase() === "BUTTON")[0].disabled, true, "没 inbox 时禁用");
});
```

  - 同文件末尾追加三条（夹具都在块内；`triage` 桩用 `release` 挂起，读的途中才能断言「正在读」行）：

```js

test("自动读（design-v2 §21 补充 A-1/A-2）：刷新成功后读一批 inbox（最多 10 条，语言跟随界面）；读的时候清单顶部「正在读 N 条…」；挂载的 reload 不触发；读不完留「再读 10 条」、点了再读一批", async () => {
  const { mountWorkbench } = await import("../src/client/components/workbench.mjs");
  const calls = [];
  const credential = { configured: true, healthy: true, verifiedAt: null, rateLimitedUntil: null };
  let n = 0;
  const cand = () => ({ key: "o/r#issue#" + (++n), repo: "o/r", type: "issue", number: n, title: "T" + n, stage: "inbox", triage: null, currentRunId: null, gates: {}, history: [] });
  let inbox = Array.from({ length: 12 }, cand);   // 12 条 inbox：一批最多 10，剩 2 条 → 「再读 10 条」
  let release = null;   // 放行 triage 桩：读的途中先断言「正在读」
  const apiStub = {
    state: async () => ({ auth: { account: "iasiv5", login: "iasiv5", credential }, watch: { repos: ["o/r"] }, snapshots: { lastIngestAt: null, perRepo: {} }, settings: { intervalMinutes: 0 }, candidates: [...inbox, { ...cand(), stage: "triaged" }], runs: [], workflow: { templates: [] }, ingestLog: [] }),
    auth: async () => ({ gates: { ghInstalled: true, ghLogin: true, credentialOk: true }, viewerLogin: "iasiv5", credential }),
    workSessions: async () => ({ items: [] }),
    refresh: async () => ({ authenticated: true }),
    triage: async (...args) => {
      calls.push(["triage", ...args]);
      await new Promise((r) => { release = r; });
      const keys = args[0];
      inbox = inbox.filter((c) => !keys.includes(c.key));   // 读过的离开 inbox（服务端把阶段改成已分诊）
      return { updated: keys };
    },
  };
  const settle = () => new Promise((r) => setTimeout(r, 8));
  const shadow = (() => { const s = new FakeElement("shadow"); s.host = new FakeElement("host"); return s; })();
  mountWorkbench(shadow, { getLang: () => "zh-CN", build: "t", deps: { api: apiStub } });
  await settle();
  assert.equal(calls.length, 0, "挂载的 reload 不触发自动读");
  assert.equal(find(shadow, (n) => typeof n.className === "string" && n.className.includes("readline")).length, 0, "没刷新前没有读的提示行、也没有「再读 10 条」");
  const refreshBtn = find(shadow, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("refresh"))[0];
  refreshBtn.onclick();
  await settle();
  assert.equal(calls.length, 1, "刷新成功后自动调分诊");
  assert.equal(calls[0][1].length, 10, "一批最多 10 条");
  assert.equal(calls[0][2], "zh-CN", "语言跟随界面");
  const doing = find(shadow, (n) => typeof n.className === "string" && n.className.split(/\s+/).includes("readline"))[0];
  assert.equal(doing.textContent, t("read.doing").replace("{n}", "10"), "读的时候清单顶部「正在读 10 条…」");
  release();
  await settle();
  assert.equal(find(shadow, (n) => typeof n.className === "string" && n.className.split(/\s+/).includes("readline") && n.textContent.includes(t("read.doing").split("{n}")[0])).length, 0, "读完后「正在读」行消失");
  const moreBtn = find(shadow, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("read.more"))[0];
  assert.ok(moreBtn, "读不完 → 「再读 10 条」按钮在场");
  moreBtn.onclick();
  await settle();
  assert.equal(calls.length, 2, "点了再读 → 第二批");
  assert.equal(calls[1][1].length, 2, "第二批是剩下的 inbox（本例 2 条）");
  release();
  await settle();
  assert.equal(find(shadow, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("read.more")).length, 0, "inbox 读完后不再出「再读 10 条」");
});

test("自动读空响应（P-53）：服务端 200 但 updated 为空当作读完了——不留「再读 10 条」，也不算失败", async () => {
  const { mountWorkbench } = await import("../src/client/components/workbench.mjs");
  const credential = { configured: true, healthy: true, verifiedAt: null, rateLimitedUntil: null };
  const cand = { key: "o/r#issue#1", repo: "o/r", type: "issue", number: 1, title: "t", stage: "inbox", triage: null, currentRunId: null, gates: {}, history: [] };
  const apiStub = {
    state: async () => ({ auth: { account: "iasiv5", login: "iasiv5", credential }, watch: { repos: ["o/r"] }, snapshots: { lastIngestAt: null, perRepo: {} }, settings: { intervalMinutes: 0 }, candidates: [cand], runs: [], workflow: { templates: [] }, ingestLog: [] }),
    auth: async () => ({ gates: { ghInstalled: true, ghLogin: true, credentialOk: true }, viewerLogin: "iasiv5", credential }),
    workSessions: async () => ({ items: [] }),
    refresh: async () => ({ authenticated: true }),
    triage: async () => ({ updated: [] }),
  };
  const settle = () => new Promise((r) => setTimeout(r, 8));
  const shadow = (() => { const s = new FakeElement("shadow"); s.host = new FakeElement("host"); return s; })();
  mountWorkbench(shadow, { getLang: () => "zh-CN", build: "t", deps: { api: apiStub } });
  await settle();
  find(shadow, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("refresh"))[0].onclick();
  await settle();
  assert.equal(find(shadow, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("read.more")).length, 0, "空响应当作读完了：不留「再读 10 条」（inbox 里那条还在也不留）");
  assert.equal(find(shadow, (n) => typeof n.className === "string" && n.className.includes("readline")).length, 0, "空响应不是失败：没有读的提示行");
});

test("自动读失败与 busy 闸（design-v2 §21 补充 A-1；P-53）：读失败就地一行「它没读成，稍后再试」带重试、原因只进 console；点重试再读一批；读的途中再刷（⌘K、仓库选择器保存后同走 view.refresh）与点「分诊待分诊」都不重复分诊", async () => {
  const { mountWorkbench } = await import("../src/client/components/workbench.mjs");
  const { installActions } = await import("../src/client/components/actions.mjs");
  const calls = [];
  const credential = { configured: true, healthy: true, verifiedAt: null, rateLimitedUntil: null };
  const cand = { key: "o/r#issue#1", repo: "o/r", type: "issue", number: 1, title: "t", stage: "inbox", triage: null, currentRunId: null, gates: {}, history: [] };
  let fail = true;
  let release = null;
  const warnings = [];
  const origWarn = console.warn;
  console.warn = (...args) => { warnings.push(args.map(String).join(" ")); };
  const apiStub = {
    state: async () => ({ auth: { account: "iasiv5", login: "iasiv5", credential }, watch: { repos: ["o/r"] }, snapshots: { lastIngestAt: null, perRepo: {} }, settings: { intervalMinutes: 0 }, candidates: [cand], runs: [], workflow: { templates: [] }, ingestLog: [] }),
    auth: async () => ({ gates: { ghInstalled: true, ghLogin: true, credentialOk: true }, viewerLogin: "iasiv5", credential }),
    workSessions: async () => ({ items: [] }),
    refresh: async () => ({ authenticated: true }),
    triage: async (...args) => { calls.push(["triage", ...args]); if (fail) throw new Error("timeout"); await new Promise((r) => { release = r; }); return { updated: args[0] }; },
  };
  try {
    const settle = () => new Promise((r) => setTimeout(r, 8));
    const shadow = (() => { const s = new FakeElement("shadow"); s.host = new FakeElement("host"); return s; })();
    const view = mountWorkbench(shadow, { getLang: () => "zh-CN", build: "t", deps: { api: apiStub }, extend: installActions({ getLang: () => "zh-CN", openWorkSession: () => true, pickDirectory: null, sessionsFeed: () => [], deps: { api: apiStub } }) });
    await settle();
    const barBtn = () => find(shadow, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("actions.triageBatch") + " (1)")[0];
    assert.ok(barBtn(), "筛选条「分诊待分诊 (1)」按钮在场、计数是 inbox 条数（P-16）");
    view.refresh();   // 页头刷新、⌘K 刷新、仓库选择器保存后都走这一个入口
    await settle();
    assert.equal(calls.length, 1, "刷新后读一批（这批失败）");
    const failLine = find(shadow, (n) => typeof n.className === "string" && n.className.split(/\s+/).includes("readline-fail"))[0];
    assert.ok(failLine && failLine.children[0].textContent === t("read.failed"), "读失败就地一行「它没读成，稍后再试」");
    assert.ok(warnings.some((w) => w.includes("auto-triage failed") && w.includes("timeout")), "原因只进 console");
    const retryBtn = find(failLine, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("read.retry"))[0];
    assert.ok(retryBtn, "带重试按钮（界面给下一步）");
    fail = false;
    retryBtn.onclick();
    await settle();
    assert.equal(calls.length, 2, "点重试 → 再读一批");
    assert.equal(find(shadow, (n) => typeof n.className === "string" && n.className.includes("readline-fail")).length, 0, "重试后失败行消失");
    release();
    await settle();
    view.refresh();   // 第三批在读（triage 桩挂在 release 上）
    await settle();
    assert.equal(calls.length, 3, "再刷读一批");
    view.refresh();   // 读的途中再刷
    barBtn().onclick();   // 读的途中点「分诊待分诊」
    await settle();
    assert.equal(calls.length, 3, "busy 闸：同一批 keys 不重复分诊");
    release();
    await settle();
  } finally { console.warn = origWarn; }
});
```

- Step 2：运行并确认失败。
  - Run: `set -o pipefail; node --test test/logic.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 36`、`ℹ pass 35`、`ℹ fail 1`，红在 `TypeError: triageRemaining is not a function`。
  - Run: `set -o pipefail; node --test test/client-render.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 100`、`ℹ pass 97`、`ℹ fail 3`。红在三处：改写的 bar 用例红在「点击交给 view.triageInbox（不直接调 api.triage）」（`handed` 为空），「自动读…」红在「刷新成功后自动调分诊」（`calls` 为空），「自动读失败与 busy 闸…」红在「刷新后读一批（这批失败）」。「自动读空响应」在旧代码上是绿的（旧代码没有「再读 10 条」按钮）——它是新实现的回归钉，不是红灯来源。
- Step 3：写最小实现。
  - `src/client/logic.mjs` 末尾追加（完整语句收尾）：

```js

// 自动读（design-v2 §21 补充 A-1）：inbox 总数——「再读 10 条」在不在的依据（pickTriageBatch 给的是这一批的 10 条）。
export function triageRemaining(list) {
  return (list ?? []).filter((c) => c?.stage === "inbox").length;
}
```

  - `src/client/components/workbench.mjs` 的 logic import 行。原文（恰好一处）：

```js
import { filterCandidates, nextGroups, nextCount, facetCounts, loadPins, savePins, makePinId } from "../logic.mjs";
```

  替换为：

```js
import { filterCandidates, nextGroups, nextCount, facetCounts, loadPins, savePins, makePinId, pickTriageBatch, triageRemaining } from "../logic.mjs";
```

  （`pickTriageBatch` 在 HEAD 无 import——本计划第一次使用它；`triageRemaining` 是本任务新增导出。）

  - 同文件闭包区。原文（恰好一处）：

```js
  const foldOpen = {};   // 新清单折叠行（做完了 / 先不做的）的开合：paint 全量重建后保留；内存态，不进 store
```

  替换为：

```js
  const foldOpen = {};   // 新清单折叠行（做完了 / 先不做的）的开合：paint 全量重建后保留；内存态，不进 store
  let reading = null;     // 自动读进行中：{ count }（design-v2 §21 补充 A-1/A-2）
  let readFailed = false; // 上一次自动读失败：清单顶部「它没读成，稍后再试」+ 重试
  let readMore = false;   // 上一次自动读有进展、inbox 还有没读的 → 「再读 10 条」；空响应当作读完了（P-53）
```

  - 同文件 `view.refresh`。原文（恰好一处）：

```js
  view.refresh = async () => {
    busy = true; paint();
    try {
      const r = await a.refresh();
      notice = r.authenticated === false ? makeT(getLang())("errors.noToken") : null;
    } catch (e) { error = e.message; }
    busy = false;
    await view.reload();
  };
```

  替换为：

```js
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
```

  - 同文件清单顶部三行。原文（恰好一处）：

```js
    const list = filterCandidates(state?.candidates ?? [], filters);
```

  替换为：

```js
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
    const list = filterCandidates(state?.candidates ?? [], filters);
```

  - `src/client/components/actions.mjs` 的 `bar` 钩子。原文（恰好一处）：

```js
    bar(bar, { t, state, filters, view }) {
      const errLine = document.createElement("small");
      errLine.className = "rowerr";   // P1 小债 A：批量分诊失败就地呈现（原 run(view) console.warn 吞错清偿）
      errLine.style.cssText = "color:color-mix(in srgb,#d1242f 85%,currentColor);font-size:12px";
      errLine.style.display = "none";
      const keys = pickTriageBatch(state?.candidates ?? [], filters);
      bar.append(btn(t("actions.triageBatch") + " (" + keys.length + ")", async () => {
        try { await a.triage(keys, getLang()); errLine.textContent = ""; errLine.style.display = "none"; await view.reload(); }
        catch (e) { errLine.textContent = errorText(e, t) ?? (t("errors.actionFailed") + " (" + (e?.message ?? e) + ")"); errLine.style.display = "block"; }   // 失败不 reload（P0 不变式）
      }, keys.length === 0));
      bar.append(errLine);
    },
```

  替换为：

```js
    bar(bar, { t, state, filters, view }) {
      // A2（design-v2 §21 补充 A-1；评审 P-16/P-53）：手动「分诊待分诊」接到 workbench 的 runRead——
      // 与自动读、刷新共用同一个 busy 闸，结果行（正在读 / 读失败带重试 / 再读 10 条）也是同一套。
      const keys = pickTriageBatch(state?.candidates ?? [], filters);
      bar.append(btn(t("actions.triageBatch") + " (" + keys.length + ")", () => view.triageInbox(), keys.length === 0));
    },
```

  - 词典：`src/client/locale/zh-CN.mjs` 的 `delivery` 行后插 `read` 行。原文（恰好一处）：`  delivery: { pending: "待合并", merged: "已合并", closed: "已关闭" },`；替换为：

```js
  delivery: { pending: "待合并", merged: "已合并", closed: "已关闭" },
  read: { doing: "正在读 {n} 条…", failed: "它没读成，稍后再试", retry: "重试", more: "再读 10 条" },
```

  `en.mjs` 同位。原文（恰好一处）：`  delivery: { pending: "Awaiting merge", merged: "Merged", closed: "Closed" },`；替换为：

```js
  delivery: { pending: "Awaiting merge", merged: "Merged", closed: "Closed" },
  read: { doing: "Reading {n}…", failed: "It couldn't read them — try again later", retry: "Retry", more: "Read 10 more" },
```

- Step 4：运行并确认通过。
  - Run: `set -o pipefail; node --test test/logic.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 36`、`ℹ pass 36`、`ℹ fail 0`。
  - Run: `set -o pipefail; node --test test/client-render.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 100`、`ℹ pass 100`、`ℹ fail 0`。
  - Run: `set -o pipefail; npm test 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 463`、`ℹ pass 463`、`ℹ fail 0`（459 + logic 1 + client-render 3；bar 用例是改写不增减）。
- 说明：`filters` 传给 `pickTriageBatch` 只影响 type/repo 维度（它内部已固定 `stage === "inbox"`、忽略 urgency）——自动读不受 urgency 筛选影响是刻意的（读是它的事，筛是你的事）。

### Task 2: 首句说明与四个空状态（A-2、A-3）

- 目标：从没读过 → 清单顶部一句 D8（读的时候让位给「正在读」）；空列表三分（筛选为空 / 没选仓库 / 都清完了），从没读过与首句合并不另出空态行。
- Files:
  - Modify: `src/client/components/workbench.mjs`（清单顶部 intro 行、空态块重做、`openRepoPicker` import）
  - Modify: `src/client/locale/zh-CN.mjs`、`en.mjs`（`intro.neverRead`、`emptyStates.allDone/noWatch/pickRepos`；删 `emptyStates.backlog`）
  - Test: `test/client-render.test.mjs`（删 1 条旧双空态用例、新增 1 条）
- 接口契约:
  - Consumes: Task 1 的 `reading`；`state.watch.repos`（判没选仓库）；`openRepoPicker`（没选仓库的按钮，保存后 `view.refresh()`——经 Task 1 的 busy 闸）。
  - Produces: `introline` 类（装机核验定位锚）；词典 `intro.neverRead`、`emptyStates.allDone / noWatch / pickRepos`。
- Step 1（红）：
  - `test/client-render.test.mjs`：旧用例「workbench 清单双空态：过滤空给清除过滤按钮，真空给 backlog 文案（P0-4）」整条删除（新用例四态全覆盖；它的「真空给 backlog 文案」与 A-3 相悖）。原文（恰好一处，整条）：

```js
test("workbench 清单双空态：过滤空给清除过滤按钮，真空给 backlog 文案（P0-4）", async () => {
  const { mountWorkbench } = await import("../src/client/components/workbench.mjs");
  const cand = { key: "o/r#issue#1", repo: "o/r", type: "issue", number: 1, title: "t", stage: "inbox", triage: null };
  const mkStub = (candidates) => ({
    state: async () => ({ auth: { account: "iasiv5", login: "iasiv5", credential: { configured: true, healthy: true, verifiedAt: null, rateLimitedUntil: null } }, watch: { repos: ["o/r"] }, snapshots: { lastIngestAt: null, perRepo: {} }, settings: { intervalMinutes: 0 }, candidates, runs: [], workflow: { templates: [] }, ingestLog: [] }),
    auth: async () => ({ gates: { ghInstalled: true, ghLogin: true, credentialOk: true }, viewerLogin: "iasiv5", credential: { configured: true, healthy: true, verifiedAt: null, rateLimitedUntil: null } }),
    workSessions: async () => ({ items: [] }),
    refresh: async () => ({ authenticated: true }),
  });
  const settle = () => new Promise((r) => setTimeout(r, 5));
  const mkShadow = () => { const s = new FakeElement("shadow"); s.host = new FakeElement("host"); return s; };   // paint 写 shadow.host.dataset 指纹
  // 过滤空：urgency=P0 而候选无 triage
  const shadow1 = mkShadow();
  const view1 = mountWorkbench(shadow1, { getLang: () => "zh-CN", build: "t", deps: { api: mkStub([cand]) } });
  await settle();
  assert.equal(find(shadow1, (n) => n.className === "empty").length, 0, "默认过滤下无空态");
  const urgencySel = find(shadow1, (n) => String(n.tagName).toUpperCase() === "SELECT" && n.getAttribute("aria-label") === t("filters.urgency"))[0];
  urgencySel.value = "P0";
  urgencySel.onchange();
  await settle();
  const empties = find(shadow1, (n) => n.className === "empty");
  assert.ok(empties.length === 1 && empties[0].textContent.includes(t("emptyStates.filtered")), "过滤空文案");
  const clearBtn = find(empties[0], (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("emptyStates.clearFilters"))[0];
  assert.ok(clearBtn, "清除过滤按钮在场");
  clearBtn.onclick();
  await settle();
  assert.equal(find(shadow1, (n) => n.className === "empty").length, 0, "清除过滤后空态消失");
  // 真空：无任何候选
  const shadow2 = mkShadow();
  mountWorkbench(shadow2, { getLang: () => "zh-CN", build: "t", deps: { api: mkStub([]) } });
  await settle();
  const empties2 = find(shadow2, (n) => n.className === "empty");
  assert.ok(empties2.length === 1 && empties2[0].textContent.includes(t("emptyStates.backlog")), "真空态 backlog 文案");
  assert.ok(!empties2[0].textContent.includes(t("emptyStates.filtered")), "真空态不出现过滤空文案");
});
```

  - 同文件末尾追加：

```js

test("首句说明与空状态（design-v2 §21 补充 A-2/A-3）：从没读过=首句（列表非空也出）；读的时候首句让位给「正在读 N 条…」；读完清空=「都清完了」+刷新；没选仓库=引导+「从我的账号选」；筛选为空=清除筛选", async () => {
  const { mountWorkbench } = await import("../src/client/components/workbench.mjs");
  const credential = { configured: true, healthy: true, verifiedAt: null, rateLimitedUntil: null };
  const cand = (stage, triage = null) => ({ key: "o/r#issue#" + Math.random().toString(36).slice(2, 6), repo: "o/r", type: "issue", number: 1, title: "t", stage, triage, currentRunId: null, gates: {}, history: [] });
  const mkApi = (candidates, watchRepos, triage = async () => ({ updated: [] })) => ({
    state: async () => ({ auth: { account: "iasiv5", login: "iasiv5", credential }, watch: { repos: watchRepos }, snapshots: { lastIngestAt: null, perRepo: {} }, settings: { intervalMinutes: 0 }, candidates, runs: [], workflow: { templates: [] }, ingestLog: [] }),
    auth: async () => ({ gates: { ghInstalled: true, ghLogin: true, credentialOk: true }, viewerLogin: "iasiv5", credential }),
    workSessions: async () => ({ items: [] }),
    refresh: async () => ({ authenticated: true }),
    triage,
  });
  const settle = () => new Promise((r) => setTimeout(r, 8));
  const mount = async (api) => { const s = new FakeElement("shadow"); s.host = new FakeElement("host"); mountWorkbench(s, { getLang: () => "zh-CN", build: "t", deps: { api } }); await settle(); return s; };
  const intro = (s) => find(s, (n) => typeof n.className === "string" && n.className.split(/\s+/).includes("introline"))[0];
  const empties = (s) => find(s, (n) => n.className === "empty");
  const readlines = (s) => find(s, (n) => typeof n.className === "string" && n.className.split(/\s+/).includes("readline"));
  // ① 从没读过：候选有、全部没有 triage → 首句说明（列表非空也出——首句跟「从没读过」走，不跟空列表走）
  const s1 = await mount(mkApi([cand("inbox"), cand("triaged")], ["o/r"]));
  assert.ok(intro(s1) && intro(s1).textContent === t("intro.neverRead"), "从没读过 → 首句说明");
  assert.equal(empties(s1).length, 0, "列表非空：不出空态块");
  // ② 读的时候：首句让位给「正在读 N 条…」（A-2）
  let release = null;
  const s1b = await mount(mkApi([cand("inbox")], ["o/r"], async () => { await new Promise((r) => { release = r; }); return { updated: [] }; }));
  assert.ok(intro(s1b), "读之前首句在场");
  find(s1b, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("refresh"))[0].onclick();
  await settle();
  assert.equal(intro(s1b), undefined, "读的时候首句不在");
  assert.equal(readlines(s1b).length, 1, "读的时候只有一行「正在读」");
  assert.equal(readlines(s1b)[0].textContent, t("read.doing").replace("{n}", "1"), "读的时候是「正在读 1 条…」");
  release();
  await settle();
  assert.ok(intro(s1b), "读完（空响应当作读完）首句回来");
  // ③ 读完清空：候选一个不剩 → 「都清完了」+ 刷新按钮；不出首句
  const s2 = await mount(mkApi([], ["o/r"]));
  assert.equal(intro(s2), undefined, "没有候选：不出首句");
  assert.equal(empties(s2).length, 1, "都清完了：空态块");
  assert.ok(empties(s2)[0].textContent.includes(t("emptyStates.allDone")), "「都清完了」");
  assert.equal(find(empties(s2)[0], (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("refresh")).length, 1, "空态里的刷新按钮");
  // ④ 没选仓库：一个仓库都没监看 → 引导 + 从我的账号选（点了开仓库选择器）
  const s3 = await mount(mkApi([], []));
  assert.equal(empties(s3).length, 1, "没选仓库：空态块");
  assert.ok(empties(s3)[0].textContent.includes(t("emptyStates.noWatch")), "引导句");
  const pick = find(empties(s3)[0], (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("emptyStates.pickRepos"))[0];
  assert.ok(pick, "「从我的账号选」按钮");
  pick.onclick();
  assert.equal(find(s3, (n) => String(n.tagName).toUpperCase() === "DIV" && n.getAttribute("role") === "dialog" && n.getAttribute("aria-label") === t("repoPicker.title")).length, 1, "点了开仓库选择器");
  // ⑤ 筛选为空：有候选但被筛选掉 → 清除筛选
  const s4 = await mount(mkApi([cand("triaged", { validity: "high", urgency: "P1", action: "start", reason: "r" })], ["o/r"]));
  assert.equal(intro(s4), undefined, "读过的候选：不出首句");
  find(s4, (n) => typeof n.className === "string" && n.className.split(/\s+/).includes("typechip") && n.textContent.startsWith(t("filters.pullRequests")))[0].onclick();
  await settle();
  assert.equal(empties(s4).length, 1, "筛选为空：空态块");
  assert.ok(empties(s4)[0].textContent.includes(t("emptyStates.filtered")), "「这个筛选下没有。」");
  find(empties(s4)[0], (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("emptyStates.clearFilters"))[0].onclick();
  await settle();
  assert.equal(empties(s4).length, 0, "清除筛选后空态消失");
});
```

- Step 2：运行并确认失败。
  - Run: `set -o pipefail; node --test test/client-render.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 100`、`ℹ pass 99`、`ℹ fail 1`，红在新用例首条 `从没读过 → 首句说明`（`introline` 找不到）。
- Step 3：写最小实现。
  - `src/client/components/workbench.mjs`：清单渲染前的空态块。原文（恰好一处；Task 1 之后这段原样未动）：

```js
    const list = filterCandidates(state?.candidates ?? [], filters);
    if (list.length === 0) {
      const filtersActive = filters.type !== "all" || filters.repo !== "all" || filters.urgency !== "all" || filters.stage !== "all";   // P1-3/S4：纳入 stage
      const emptyBox = el("div", "empty");
      if (filtersActive) {
        emptyBox.append(el("span", null, t("emptyStates.filtered")));
        const clearBtn = el("button", null, t("emptyStates.clearFilters"));
        clearBtn.type = "button";
        clearBtn.onclick = () => { filters.type = "all"; filters.repo = "all"; filters.urgency = "all"; filters.stage = "all"; paint(); };
        emptyBox.append(clearBtn);
      } else {
        emptyBox.append(el("span", null, t("emptyStates.backlog")));
      }
      triage.append(emptyBox);
    } else {
```

  替换为：

```js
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
```

  - 同文件 import 区。原文（恰好一处）：`import { renderNextList, nextDetail, decorateNextRow } from "./nextRows.mjs";`；替换为：

```js
import { renderNextList, nextDetail, decorateNextRow } from "./nextRows.mjs";
import { openRepoPicker } from "./repoPicker.mjs";
```

  - 词典 `src/client/locale/zh-CN.mjs` 的 `emptyStates` 段。原文（恰好一处）：

```js
  emptyStates: {
    backlog: "没有候选。刷新一下，或检查监看仓库列表。",
    kanbanCol: "此阶段暂无候选",
    filtered: "当前过滤下没有候选。",
    clearFilters: "清除过滤",
  },
```

  替换为（`backlog` 的消费点随旧空态一起删；`kanbanCol` 的消费方 `kanban.mjs` 在 Task 5 删，届时一并删键）：

```js
  emptyStates: {
    allDone: "都清完了。有新 Issue，刷新一下它就读。",
    noWatch: "选几个你要盯的仓库，它帮你看着。",
    pickRepos: "从我的账号选",
    kanbanCol: "此阶段暂无候选",
    filtered: "当前过滤下没有候选。",
    clearFilters: "清除过滤",
  },
  intro: { neverRead: "它把你盯的仓库里新的 Issue 读一遍，告诉你哪些值得做。" },
```

  `en.mjs` 同段。原文（恰好一处）：

```js
  emptyStates: {
    backlog: "No candidates. Refresh, or check the watched-repo list.",
    kanbanCol: "Nothing at this stage",
    filtered: "No candidates match the current filters.",
    clearFilters: "Clear filters",
  },
```

  替换为：

```js
  emptyStates: {
    allDone: "All clear. Refresh and it will read any new issues.",
    noWatch: "Pick a few repos to watch, and it will keep an eye on them.",
    pickRepos: "Pick from my account",
    kanbanCol: "Nothing at this stage",
    filtered: "No candidates match the current filters.",
    clearFilters: "Clear filters",
  },
  intro: { neverRead: "It reads the new issues in the repos you watch and tells you which ones are worth doing." },
```

- Step 4：运行并确认通过。
  - Run: `set -o pipefail; node --test test/client-render.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 100`、`ℹ pass 100`、`ℹ fail 0`（新用例 +1、旧双空态用例 −1）。
  - Run: `set -o pipefail; npm test 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 463`、`ℹ pass 463`、`ℹ fail 0`。
- 说明：空态块的类名 `empty` 与词典段 `emptyStates.*` 沿用 HEAD 的命名（不改名）——既有用例「过滤升级…」「pinned filters…」里按 `empty` / `emptyStates.clearFilters` 找元素的断言不用改。

### Task 3: 设置面板重做（A-5）+ 目录记忆改删路由

- 目标：`openSettings` 重做——首屏「放手到哪一步」三档（读写 `settings.autonomy`）与「通知」（飞书保存 / 测试，测试前先保存）；「高级」折叠：目录表（改/删走 `POST /dsh-l/settings/workdir`）、刷新间隔、并发、保留天数（1–90）、两枚模型、Preset、审批策略、角色整块挂载。宿主侧新增目录改删路由。已有字段全部保留，只换组织。
- Files:
  - Modify: `src/store.mjs`（`setWorkDir` 支持 `cwd === null` 删除）
  - Modify: `src/handlers.mjs`（新增 `postSettingsWorkdir`）
  - Modify: `src/host.mjs`（路由表一行）
  - Modify: `src/client/api.mjs`（`postSettingsWorkdir` 一行；对「A2 不碰 api.mjs」的显式豁免，见全局约束）
  - Modify: `src/client/components/actions.mjs`（`openSettings` 整体重做；`header` 钩子传齐 `pickDirectory` / `workflow` / `view` / `deps` / `renderRoles`；import `rolesTab`）
  - Modify: `src/client/locale/zh-CN.mjs`、`en.mjs`（`settings2.*` 18 键）
  - Test: `test/handlers.test.mjs`（+1）、`test/client-render.test.mjs`（+1）
- 接口契约:
  - Consumes: `settingsPatch` / `workSessionSettingsPatch`（logic.mjs）；`renderRolesTab(container, { t, workflow, view, deps })`（rolesTab.mjs，组件与用例不删）；`putSettings` 已支持的 `workspaceRetentionDays` / `autonomy` 校验。
  - Produces: 路由 `POST /dsh-l/settings/workdir`（`{ repo, cwd }`，cwd 显式 null = 删除；缺 cwd 字段 = invalid cwd；repo 不合 `REPO_RE` = invalid repo）；`api.postSettingsWorkdir`；`setWorkDir(repo, null)` 删除语义；`openSettings` 新签名 `openSettings(shadow, { t, current = {}, onSaved, pickDirectory = null, workflow = { templates: [] }, view = { reload: async () => {} }, deps = {}, renderRoles = null } = {})`；词典 `settings2.*`。
- Step 1（红）：`test/handlers.test.mjs` 末尾追加：

```js

test("postSettingsWorkdir：改某仓库目录记忆、null 删除；repo 形态校验、未知仓库也接受（预填）不合法 cwd 拒绝（design-v2 §21 补充 A-5）", async () => {
  const store = openStore(); login(store);
  const h = makeHandlers({ store, provider: PROVIDER(), triage: noTriage });
  assert.equal((await h.postSettingsWorkdir({ repo: "o/r", cwd: "/w/r" })).ok, true);
  assert.equal(store.getSettings().workDirs["o/r"], "/w/r");
  assert.equal((await h.postSettingsWorkdir({ repo: "o/r", cwd: null })).ok, true);
  assert.equal("o/r" in (store.getSettings().workDirs ?? {}), false, "null 删除键");
  assert.equal((await h.postSettingsWorkdir({ repo: "bad repo", cwd: "/x" })).error, "invalid repo");
  assert.equal((await h.postSettingsWorkdir({ repo: "o/r", cwd: "  " })).error, "invalid cwd");
  assert.equal((await h.postSettingsWorkdir({ repo: "o/r" })).error, "invalid cwd");
});
```

  - `test/client-render.test.mjs` 末尾追加（夹具全在块内；`api` 经 `deps` 注入——`models()` 必须走 seam，注入的 providers 才取得到；三处桩细节：tagName 小写要用 `toUpperCase`、无 `createTextNode`、保存成功会关面板，所以高级折叠的断言全部排在点保存之前）：

```js

test("设置面板重做（design-v2 §21 补充 A-5）：首屏「放手到哪一步」三档（读写 autonomy）+「通知」行（测试前先保存）；「高级」折叠含目录表（改/删走 /dsh-l/settings/workdir）、保留天数（1–90 校验）、两枚模型（经 seam 取目录，保存写真实选项）、角色整块挂载；全部在点保存之前断言（保存成功会关面板）", async () => {
  const { openSettings } = await import("../src/client/components/actions.mjs");
  const { renderRolesTab } = await import("../src/client/components/rolesTab.mjs");
  const calls = [];
  const api = {
    models: async () => ({ providers: [{ provider: "prov", name: "P", models: [{ id: "glm-5", name: "GLM 5" }, { id: "glm-4", name: "GLM 4" }] }], hostDefault: { provider: "prov", model: "glm-4" }, presets: ["fast"] }),
    putSettings: async (patch) => { calls.push(["putSettings", patch]); return { ok: true }; },
    postSettingsWorkdir: async (patch) => { calls.push(["workdir", patch]); return { ok: true }; },
    putFeishuWebhook: async (url) => { calls.push(["feishu.put", url]); return { ok: true }; },
    feishuTest: async () => { calls.push(["feishu.test"]); return { sent: true }; },
    rolesList: async () => ({ roles: [] }),
  };
  const t2 = (key) => key.split(".").reduce((o, k) => (o && typeof o === "object" ? o[k] : undefined), zhCN) ?? key;
  const current = { intervalMinutes: 0, autonomy: "ask", engineConcurrency: 2, workspaceRetentionDays: 7, workDirs: { "o/r": "/w/r" }, workSessionModel: null, workSessionPreset: null, workSessionApprovalPolicy: null, triageModel: null };
  const mount = new FakeElement("div");
  let saved = 0;
  const workflow = { templates: [] };
  openSettings(mount, {
    t: t2, current,
    onSaved: () => { saved++; },
    pickDirectory: async () => "/picked",
    workflow,
    view: { reload: async () => {} },
    deps: { api },
    renderRoles: (box) => renderRolesTab(box, { t: t2, workflow, view: { reload: async () => {} }, deps: { api } }),
  });
  await new Promise((r) => setTimeout(r, 5));   // 等 models 桩落进下拉
  const wait = () => new Promise((r) => setTimeout(r, 5));
  const byCls = (c) => find(mount, (n) => typeof n.className === "string" && n.className.split(/\s+/).includes(c));
  const btnByText = (root, text) => find(root, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === text)[0];
  // 首屏一：放手到哪一步 segmented（三档；当前值回显 settings.autonomy）
  const dial = byCls("dialseg")[0];
  assert.ok(dial, "放手到哪一步 segmented 在场");
  const dialRadios = find(dial, (n) => n.type === "radio");
  assert.deepEqual(dialRadios.map((r) => r.value), ["me", "ask", "none"], "三档：我来做 / 做完问我 / 还没选");
  assert.equal(dialRadios.find((r) => r.value === "ask").checked, true, "当前档位回显");
  assert.equal(byCls("dialnote")[0].textContent, t2("settings2.dialAsk"), "档位说明跟当前值");
  dialRadios.find((r) => r.value === "me").onchange();
  assert.equal(byCls("dialnote")[0].textContent, t2("settings2.dialMe"), "换档后说明跟着换");
  // 首屏二：通知行（飞书 webhook：测试前先保存，再发测试）
  const feishuInput = byCls("feishuinput")[0];
  assert.ok(feishuInput, "通知行：webhook 输入在场");
  feishuInput.value = " https://hook.example/x ";
  btnByText(mount, t2("feishu.test")).onclick();
  await wait();
  assert.deepEqual(calls.find((x) => x[0] === "feishu.put"), ["feishu.put", "https://hook.example/x"], "测试前先保存（去首尾空白）");
  assert.ok(calls.some((x) => x[0] === "feishu.test"), "再发测试消息");
  // 高级折叠：目录表（改 → 选目录；删 → cwd:null）、保留天数、模型、角色——都在点保存之前
  const adv = find(mount, (n) => String(n.tagName).toUpperCase() === "DETAILS" && typeof n.className === "string" && n.className.split(/\s+/).includes("advanced"))[0];
  assert.ok(adv, "高级折叠 details 在场");
  const dirRow = () => byCls("dirrow").find((n) => n.textContent.includes("o/r"));
  assert.ok(dirRow() && dirRow().textContent.includes("/w/r"), "目录表行在场（仓名 + 目录）");
  btnByText(dirRow(), t2("settings2.dirChange")).onclick();
  await wait();
  assert.deepEqual(calls.find((x) => x[0] === "workdir"), ["workdir", { repo: "o/r", cwd: "/picked" }], "换目录走新路由");
  assert.ok(dirRow().textContent.includes("/picked"), "换后表里是新目录");
  btnByText(dirRow(), t2("settings2.dirDelete")).onclick();
  await wait();
  assert.deepEqual(calls.filter((x) => x[0] === "workdir").at(-1), ["workdir", { repo: "o/r", cwd: null }], "删目录走新路由（显式 null）");
  assert.equal(byCls("dirrow").length, 0, "删后表里没有这一行");
  const retention = byCls("retention")[0];
  assert.ok(retention && String(retention.value) === "7", "保留天数输入在场、回显当前值");
  const triageSel = find(adv, (n) => String(n.tagName).toUpperCase() === "SELECT" && n.getAttribute("aria-label") === t2("settings.triageModel"))[0];
  assert.ok(triageSel && triageSel.value === "", "分诊模型下拉在场：没选过 → 跟随宿主默认");
  assert.equal(find(triageSel, (n) => String(n.tagName).toUpperCase() === "OPTION").length, 3, "下拉装进了 seam 给的目录（跟随默认 + 两个模型）");
  triageSel.value = "prov\nglm-5";
  assert.ok(byCls("rolestab")[0], "角色整块挂载在场");
  // 保留天数越界：就地报错、不保存
  retention.value = "0";
  btnByText(mount, t2("settings.save")).onclick();
  await wait();
  assert.equal(calls.filter((x) => x[0] === "putSettings").length, 0, "越界不提交");
  assert.equal(byCls("settingserr")[0].textContent, t2("settings2.retentionRange"), "越界就地一句");
  assert.equal(mount.children.length, 1, "面板没关");
  // 保存：autonomy / 保留天数 / 所选模型写进同一份 putSettings；成功关面板并 onSaved
  retention.value = "30";
  btnByText(mount, t2("settings.save")).onclick();
  await wait();
  const patch = calls.find((x) => x[0] === "putSettings")[1];
  assert.equal(patch.autonomy, "me", "保存写 autonomy");
  assert.equal(patch.workspaceRetentionDays, 30, "保存写保留天数");
  assert.deepEqual(patch.triageModel, { provider: "prov", model: "glm-5" }, "保存写所选模型（旧实现永远置空，现在是真实选项——缺陷修复）");
  assert.equal(saved, 1, "保存成功 onSaved");
  assert.equal(mount.children.length, 0, "保存成功关面板");
});
```

- Step 2（确认红）：
  - Run: `set -o pipefail; node --test test/handlers.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 84`、`ℹ pass 83`、`ℹ fail 1`，红在 `TypeError: h.postSettingsWorkdir is not a function`。
  - Run: `set -o pipefail; node --test test/client-render.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 101`、`ℹ pass 100`、`ℹ fail 1`，红在「放手到哪一步 segmented 在场」（旧面板没有 `dialseg`）。
- Step 3：实现（宿主侧四处 + 客户端重做 + 词典）。
  - `src/store.mjs` 的 `setWorkDir`。原文（恰好一处）：

```js
    // 开工目录记忆（design-v2 §20 第 13 条）：postWorkStart 成功后按仓库写入。
    setWorkDir(repo, cwd) { (doc.settings.workDirs ??= {})[repo] = cwd; persist(); },
```

  替换为：

```js
    // 开工目录记忆（design-v2 §20 第 13 条）：postWorkStart 成功后按仓库写入。
    // A2 设置面板（§21 补充 A-5）：cwd=null 删除该仓库的目录记忆（下次开工回落选择器）。
    setWorkDir(repo, cwd) {
      (doc.settings.workDirs ??= {});
      if (cwd === null) delete doc.settings.workDirs[repo];
      else doc.settings.workDirs[repo] = cwd;
      persist();
    },
```

  - `src/handlers.mjs`：`getSettings` 之后、`putSettings` 之前插入 `postSettingsWorkdir`（`REPO_RE` 已在文件头）。原文（恰好一处）：

```js
    async getSettings() { return store.getSettings(); },
    async putSettings(body) {
```

  替换为：

```js
    async getSettings() { return store.getSettings(); },
    // A2 设置面板（design-v2 §21 补充 A-5）：按仓库目录记忆的改与删。cwd=null 删除；cwd 必须是非空白字符串。
    async postSettingsWorkdir(body) {
      const repo = body?.repo;
      if (!REPO_RE.test(String(repo ?? ""))) return fail("invalid repo");
      if (!("cwd" in (body ?? {}))) return fail("invalid cwd");   // 缺字段是调用错误；显式 null 才是删除
      const cwd = body.cwd;
      if (cwd !== null && (typeof cwd !== "string" || cwd.trim() === "")) return fail("invalid cwd");
      store.setWorkDir(repo, cwd);
      return { ok: true };
    },
    async putSettings(body) {
```

  - `src/host.mjs` 路由表。原文（恰好一处）：`    "/dsh-l/settings": { GET: handlers.getSettings, PUT: handlers.putSettings },`；替换为：

```js
    "/dsh-l/settings": { GET: handlers.getSettings, PUT: handlers.putSettings },
    "/dsh-l/settings/workdir": { POST: handlers.postSettingsWorkdir },   // A2 设置面板：按仓库目录记忆的改/删
```

  - `src/client/api.mjs`。原文（恰好一处）：`  putSettings: (patch) => send("dsh-l/settings", patch, "PUT"),`；替换为：

```js
  putSettings: (patch) => send("dsh-l/settings", patch, "PUT"),
  postSettingsWorkdir: (patch) => send("dsh-l/settings/workdir", patch),
```

  - `src/client/components/actions.mjs`：`openSettings` 整段换新。旧函数是 HEAD 的 `actions.mjs` 第 9–170 行（161 行）；起止两行在 HEAD 各恰好一处，按起止行整段替换（起行到函数收尾的 `}` 与随后的一个空行为止，`const btn` 之前保留一个空行）。起行原文：`export function openSettings(shadow, { t, current, onSaved }) {`；止行原文：`const btn = (text, onClick, disabled = false) => {`。替换为：

```js
// 设置面板（design-v2 §21 补充 A-5，D24）：入口只有页头「设置」。首屏两行——「放手到哪一步」（三档 segmented，读写 settings.autonomy）
// 与「通知」（飞书 webhook：保存 / 测试，测试前自动保存——评审 Q5-C）；其余全部收进「高级」折叠：按仓库的目录表（改/删走 POST /dsh-l/settings/workdir）、
// 保留天数、并发、刷新间隔、分诊模型、开工会话模型、Preset、审批策略、角色（rolesTab 整块经 renderRoles 挂入，本文件不 import 它）。
// deps.api 是 seam（design-lint R4）：models / putSettings / postSettingsWorkdir / 飞书都从它取。
export function openSettings(shadow, { t, current = {}, onSaved, pickDirectory = null, workflow = { templates: [] }, view = { reload: async () => {} }, deps = {}, renderRoles = null } = {}) {
  const a = deps.api ?? api;
  current = current ?? {};
  const overlay = document.createElement("div");
  overlay.className = "settingsoverlay";
  overlay.style.cssText = "position:absolute;inset:0;display:flex;align-items:flex-start;justify-content:center;padding-top:10vh;background:color-mix(in srgb,canvas 55%,transparent)";
  const dialog = document.createElement("div");
  dialog.setAttribute("role", "dialog");
  dialog.setAttribute("aria-label", t("settings.title"));
  dialog.style.cssText = "width:min(420px,92%);max-height:84vh;overflow:auto;display:flex;flex-direction:column;gap:10px;padding:16px;border-radius:10px;background:canvas;color:canvastext;border:1px solid color-mix(in srgb,currentColor 18%,transparent)";
  const title = document.createElement("h3");
  title.textContent = t("settings.title");
  title.style.margin = "0";
  const label = (text) => { const l = document.createElement("label"); l.textContent = text; return l; };
  const err = document.createElement("div");
  err.className = "settingserr";
  err.style.cssText = "font-size:12px;display:none;color:color-mix(in srgb,#d1242f 85%,currentColor)";
  let dirsTouched = false;   // 目录表改/删过：关面板时 onSaved（清单下一次开工要拿到新的目录记忆；面板开着时不能 reload——paint 会把面板抹掉）
  const close = () => { overlay.remove(); if (dirsTouched) onSaved?.(); };

  // ── 首屏一：放手到哪一步（三档；「还没选」提交 null；说明句跟档位换）──
  dialog.append(title, label(t("settings2.dialTitle")));
  const dial = document.createElement("div");
  dial.className = "dialseg";
  dial.setAttribute("role", "radiogroup");
  dial.setAttribute("aria-label", t("settings2.dialTitle"));
  const dialNote = document.createElement("div");
  dialNote.className = "dialnote";
  dialNote.style.cssText = "font-size:12px;opacity:.75";
  let autonomy = current.autonomy ?? null;   // null | "me" | "ask"
  const DIAL_NOTE = { me: t("settings2.dialMe"), ask: t("settings2.dialAsk"), none: t("settings2.dialUnset") };
  const dialRadios = [];
  const setDial = (v) => {
    autonomy = v === "none" ? null : v;
    dialNote.textContent = DIAL_NOTE[v];
    for (const r of dialRadios) r.checked = r.value === v;
  };
  for (const [v, text] of [["me", t("settings2.dialMeShort")], ["ask", t("settings2.dialAskShort")], ["none", t("settings2.dialUnsetShort")]]) {
    const one = document.createElement("label");
    one.className = "dialopt";
    const input = document.createElement("input");
    input.type = "radio";
    input.name = "dsh-l-autonomy";
    input.value = v;
    const span = document.createElement("span");
    span.textContent = text;
    input.onchange = () => setDial(v);
    dialRadios.push(input);
    one.append(input, span);
    dial.append(one);
  }
  setDial(autonomy ?? "none");
  dialog.append(dial, dialNote);

  // ── 首屏二：通知（飞书 webhook；测试前自动保存）──
  dialog.append(label(t("settings2.notifyTitle")));
  const feishuInput = document.createElement("input");
  feishuInput.className = "feishuinput";
  feishuInput.type = "url";
  feishuInput.placeholder = "https://open.feishu.cn/open-apis/bot/v2/hook/…";
  feishuInput.setAttribute("aria-label", t("feishu.url"));
  const feishuMsg = document.createElement("span");
  feishuMsg.className = "feishumsg";
  feishuMsg.style.cssText = "font-size:12px;opacity:.75";
  const feishuSave = async () => { await a.putFeishuWebhook(feishuInput.value.trim()); feishuMsg.textContent = t("feishu.saveOk"); };
  const feishuRow = row();
  feishuRow.append(
    btn(t("feishu.save"), async () => { feishuMsg.textContent = ""; try { await feishuSave(); } catch (e) { feishuMsg.textContent = e.message; } }),
    btn(t("feishu.test"), async () => {
      feishuMsg.textContent = "";
      try { await feishuSave(); } catch (e) { feishuMsg.textContent = e.message; return; }
      try { const r = await a.feishuTest(); feishuMsg.textContent = r.sent ? t("feishu.testOk") : t("feishu.testFail"); } catch (e) { feishuMsg.textContent = e.message; }
    }),
    feishuMsg,
  );
  dialog.append(feishuInput, feishuRow);

  // ── 高级折叠 ──
  const adv = document.createElement("details");
  adv.className = "advanced";
  const advSum = document.createElement("summary");
  advSum.textContent = t("settings2.advanced");
  adv.append(advSum);
  // 按仓库的目录表（design-v2 §21 补充 A-5）：改 = 选好目录后走 /dsh-l/settings/workdir；删 = cwd:null。
  const dirsBox = document.createElement("div");
  dirsBox.className = "dirtable";
  const drawDirs = () => {
    dirsBox.innerHTML = "";
    const entries = Object.entries(current.workDirs ?? {}).sort(([x], [y]) => (x < y ? -1 : 1));
    if (entries.length === 0) { const none = document.createElement("div"); none.className = "dirnone"; none.textContent = t("settings2.dirNone"); dirsBox.append(none); return; }
    for (const [repo, cwd] of entries) {
      const one = document.createElement("div");
      one.className = "dirrow";
      one.style.cssText = "display:flex;align-items:center;gap:8px;flex-wrap:wrap";
      const code = document.createElement("code"); code.textContent = repo;
      const where = document.createElement("span"); where.textContent = cwd; where.style.cssText = "flex:1;min-width:0;overflow-wrap:anywhere;font-size:12px;opacity:.8";
      const change = btn(t("settings2.dirChange"), async () => {
        const picked = await pickDirectory?.();   // 取消返回 undefined：什么都不做
        if (picked === undefined || picked === null) return;
        await a.postSettingsWorkdir({ repo, cwd: picked });
        (current.workDirs ??= {})[repo] = picked; dirsTouched = true; drawDirs();
      });
      const del = btn(t("settings2.dirDelete"), async () => {
        await a.postSettingsWorkdir({ repo, cwd: null });
        if (current.workDirs) delete current.workDirs[repo];
        dirsTouched = true; drawDirs();
      });
      one.append(code, where, change, del);
      dirsBox.append(one);
    }
  };
  drawDirs();
  // 现有字段（M8/Task 6）：并发、刷新间隔、保留天数、两枚模型、Preset、审批策略。
  const concInput = document.createElement("input");
  concInput.type = "number";
  concInput.min = "1"; concInput.max = "4"; concInput.step = "1";
  concInput.value = String(current.engineConcurrency ?? 2);
  const intervalInput = document.createElement("input");
  intervalInput.type = "number";
  intervalInput.min = "0"; intervalInput.max = "1440"; intervalInput.step = "1";
  intervalInput.value = String(current.intervalMinutes ?? 0);
  const retentionInput = document.createElement("input");
  retentionInput.className = "retention";
  retentionInput.type = "number";
  retentionInput.min = "1"; retentionInput.max = "90"; retentionInput.step = "1";
  retentionInput.value = String(current.workspaceRetentionDays ?? 7);
  // 模型选择器工厂化——分诊模型与开工会话模型同一 fill 形态（含目录外回落 option）。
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
  const triageSelObj = makeModelSelect(t("settings.triageModel"), current.triageModel ?? null);
  const workSelObj = makeModelSelect(t("settings.workModel"), current.workSessionModel ?? null);
  const presetSel = document.createElement("select");
  presetSel.setAttribute("aria-label", t("settings.workPreset"));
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
  const hostDefaultRow = document.createElement("div");
  hostDefaultRow.style.cssText = "font-size:12px;opacity:.75";
  hostDefaultRow.textContent = t("settings.hostDefault") + t("settings.hostDefaultLoading");
  a.models().then((r) => {
    triageSelObj.fill(r.providers, r.hostDefault);
    workSelObj.fill(r.providers, r.hostDefault);
    fillPresets(r.presets ?? [], current.workSessionPreset ?? null);
    hostDefaultRow.textContent = t("settings.hostDefault") + (r.hostDefault ? r.hostDefault.provider + " / " + r.hostDefault.model : t("settings.hostDefaultNone"));
  }).catch(() => {});
  // 角色（design-v2 §21 D1：角色原样搬进「设置 › 高级」）：整块经 renderRoles 挂入；挂不上就地一句，不影响其它设置。
  const rolesBox = document.createElement("div");
  rolesBox.className = "rolestab";
  const rolesUnavailable = () => { const w = document.createElement("div"); w.className = "rolesunavailable"; w.textContent = t("settings2.rolesUnavailable"); rolesBox.append(w); };
  if (renderRoles) { try { renderRoles(rolesBox); } catch { rolesUnavailable(); } } else rolesUnavailable();
  adv.append(
    label(t("settings2.dirTitle")), dirsBox,
    label(t("settings.intervalMinutes")), intervalInput,
    label(t("settings.concurrency")), concInput,
    label(t("settings2.retention")), retentionInput,
    label(t("settings.triageModel")), triageSelObj.select,
    label(t("settings.workModel")), workSelObj.select,
    hostDefaultRow,
    label(t("settings.workPreset")), presetSel,
    label(t("settings.workPolicy")), policySel,
    label(t("settings2.rolesTitle")), rolesBox,
  );
  dialog.append(adv, err);
  // 保存：settingsPatch + 工作会话三键 + 保留天数（1–90）+ autonomy，同一份 putSettings；'never' 二次确认（Q16a）保留。
  const save = document.createElement("button");
  save.type = "button";
  save.textContent = t("settings.save");
  save.onclick = async () => {
    save.disabled = true;
    err.style.display = "none";
    try {
      const base = settingsPatch(current, { intervalMinutes: Number(intervalInput.value), modelValue: triageSelObj.select.value, engineConcurrency: Number(concInput.value) });
      const patch = workSessionSettingsPatch(current, { workModelValue: workSelObj.select.value, workPreset: presetSel.value, workPolicy: policySel.value }, base);
      const days = Number(retentionInput.value);
      if (!Number.isInteger(days) || days < 1 || days > 90) throw new Error(t("settings2.retentionRange"));
      if (days !== (current.workspaceRetentionDays ?? 7)) patch.workspaceRetentionDays = days;
      if (autonomy !== (current.autonomy ?? null)) patch.autonomy = autonomy;
      // 'never' 二次确认（Q16a）：写明会话内工具调用将自动放行；已处于 never 的保存不再重复打扰。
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
  feishuInput.focus();
}
```

  - 同文件 import 区。原文（恰好一处）：

```js
import { openRepoPicker } from "./repoPicker.mjs";
import { renderStrip } from "./pipelineStrip.mjs";
```

  替换为：

```js
import { openRepoPicker } from "./repoPicker.mjs";
import { renderRolesTab } from "./rolesTab.mjs";
import { renderStrip } from "./pipelineStrip.mjs";
```

  - 同文件 `installActions` 的 `header` 钩子。原文（恰好一处）：

```js
    header(header, { t, state, view }) {
      const b = btn(t("settings.title"), () => openSettings(view.shadow, { t, current: state?.settings ?? { intervalMinutes: 0 }, onSaved: () => view.reload() }));
      b.setAttribute("aria-label", t("settings.title"));
      b.dataset.short = t("settings.title").slice(0, 1);
      header.append(b);
    },
```

  替换为：

```js
    header(header, { t, state, view }) {
      // A2 设置面板（design-v2 §21 补充 A-5）：角色整块经 renderRoles 挂进「高级」（deps 同一个 seam）；目录选择器、工作流模板、view 照旧传入。
      const workflow = state?.workflow ?? { templates: [] };
      const b = btn(t("settings.title"), () => openSettings(view.shadow, { t, current: state?.settings ?? { intervalMinutes: 0 }, onSaved: () => view.reload(), pickDirectory, workflow, view, deps: { api: a }, renderRoles: (box) => renderRolesTab(box, { t, workflow, view, deps: { api: a } }) }));
      b.setAttribute("aria-label", t("settings.title"));
      b.dataset.short = t("settings.title").slice(0, 1);
      header.append(b);
    },
```

  - 词典：`src/client/locale/zh-CN.mjs` 文件尾。原文（恰好一处，两行）：

```js
hostDefaultNone: "（宿主未配置）" },
}
```

  替换为：

```js
hostDefaultNone: "（宿主未配置）" },
  settings2: { dialTitle: "放手到哪一步", dialMeShort: "我来做", dialAskShort: "做完问我", dialUnsetShort: "还没选", dialMe: "开一个对话，你自己动手做；做完自己推送，不走交付闸", dialAsk: "它做完了会停下来，等你点头再推送", dialUnset: "还没选。不选的话，每次点「开始」都会问一次", notifyTitle: "通知", advanced: "高级", dirTitle: "开工目录（按仓库）", dirNone: "还没有记住任何目录；第一次开工时选一次就记住了", dirChange: "换目录", dirDelete: "删除", retention: "执行目录保留天数（1–90）", retentionRange: "保留天数要在 1 到 90 之间", rolesTitle: "角色", rolesUnavailable: "角色页加载失败（不影响其它设置）" },
}
```

  `en.mjs` 文件尾同位。原文（恰好一处，两行）：

```js
hostDefaultNone: "(host default not configured)" },
}
```

  替换为：

```js
hostDefaultNone: "(host default not configured)" },
  settings2: { dialTitle: "How far it goes", dialMeShort: "I'll do it", dialAskShort: "Ask me first", dialUnsetShort: "Not chosen", dialMe: "Opens a conversation for you to do the work yourself; you push when ready, outside the delivery gates", dialAsk: "It stops when done and waits for your OK before pushing", dialUnset: "Not chosen yet; Start will ask every time until you pick", notifyTitle: "Notifications", advanced: "Advanced", dirTitle: "Start directories (per repo)", dirNone: "No directories remembered yet; pick one on your first start", dirChange: "Change", dirDelete: "Remove", retention: "Keep run directories (days, 1–90)", retentionRange: "Days must be between 1 and 90", rolesTitle: "Roles", rolesUnavailable: "Roles failed to load (other settings unaffected)" },
}
```

- Step 4（绿）：
  - Run: `set -o pipefail; node --test test/handlers.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 84`、`ℹ pass 84`、`ℹ fail 0`。
  - Run: `set -o pipefail; node --test test/client-render.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 101`、`ℹ pass 101`、`ℹ fail 0`。
  - Run: `set -o pipefail; npm test 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 465`、`ℹ pass 465`、`ℹ fail 0`。
- **行为变化（有意，测试钉住）**：旧实现创建裸 `modelSel` / `workModelSel` 却 fill 了 `triageSelObj.select` / `workSelObj.select`——真 DOM 下 `select.value` 默认空串掩盖了「save 读到的永远是 undefined」（`settingsPatch` 走 `modelValue === ""` 分支把 `triageModel` 置 null）；旧实现的 `api.models()` 也不走 seam，测试注入的 providers 取不到。新实现挂载与 save 同源、`models()` 走 seam：保存从永远置空变成真实保存所选模型——这是缺陷修复，不是回归（用例里「下拉装进了 seam 给的目录」「保存写所选模型」两条断言钉住）。
- 说明：A-5 列的「飞书测试」落在首屏「通知」行（保存 / 测试两键，测试前自动保存），高级区不重复。原「保存人工判断」处的工作会话审批策略 never 确认框保留。角色块里改了角色会触发 `view.reload()`，面板随之关闭（paint 重建整个面板）——这是 D1「角色原样搬进」的既有行为，实机核验时记一笔，不在本计划改。

### Task 4: 批量处理（A-4）——开关、只有等你定可勾、三动作、x 键

- 目标：`batchMode` 闭包开关（默认关；本任务先放页头，Task 4b 移进「更多筛选」折叠）；只有「等你定」的行出勾选框；有勾选才出批量条，三动作（先放着所选带 `watch:<评论数>` 备注、不做所选、批量改它的判断）与「退出批量」；「移到 待拍板」删；x 键只在批量模式生效。
- Files:
  - Modify: `src/client/components/workbench.mjs`（`batchMode` 闭包、页头开关、`row()` 的 selectable、批量条重做、keynav 的 `rowSelect` 守卫）
  - Modify: `src/client/locale/zh-CN.mjs`、`en.mjs`（`batch2.*` 四键；`batch.override` 文案改「批量改它的判断」；`batch.close` 随「关闭所选」删）
  - Test: `test/client-render.test.mjs`（+1 新用例；改写 2 条旧用例：开批量前置、「关闭所选」改「不做所选」）
- 接口契约:
  - Consumes: `renderNextList` 的 `row(item)`（`item.kind`）；既有 `batchGo` / `batchForm` / keynav `x`。
  - Produces: `batchMode` 闭包（Task 6 的 x 键守卫沿用）；`view` 内 `rowSelect` 只在批量模式转发；词典 `batch2.more/exit/hold/drop`。
- Step 1（红）：
  - `test/client-render.test.mjs` 末尾追加：

```js

test("批量处理（design-v2 §21 补充 A-4）：默认关；开了只有等你定的行出勾选框；x 键只在批量模式生效、只勾有勾选框的行；勾了才出批量条（先放着所选带 watch 备注 / 不做所选 / 批量改它的判断；「移到 待拍板」已删）与「退出批量」", async () => {
  const { mountWorkbench } = await import("../src/client/components/workbench.mjs");
  const calls = [];
  const credential = { configured: true, healthy: true, verifiedAt: null, rateLimitedUntil: null };
  const cand = (n, stage, over = {}) => ({ key: `o/r#issue#${n}`, repo: "o/r", type: "issue", number: n, title: "T" + n, stage, triage: null, currentRunId: null, gates: {}, history: [], meta: { comments: 4 }, ...over });
  const candidates = [cand(1, "triaged"), cand(2, "triaged"), cand(3, "building", { currentRunId: "run-r" }), cand(4, "held", { currentRunId: "run-f" })];
  const runs = [
    { id: "run-r", candidateKey: "o/r#issue#3", status: "running", currentNodeIds: [], failedNodeIds: [], cancelledNodeIds: [], models: {}, templateId: "loop-v1", error: null, waitingSince: null, history: [], nodeStatuses: [], sessions: [] },
    { id: "run-f", candidateKey: "o/r#issue#4", status: "failed", currentNodeIds: [], failedNodeIds: ["verify"], cancelledNodeIds: [], models: {}, templateId: "loop-v1", error: "boom", waitingSince: null, history: [], nodeStatuses: [], sessions: [] },
  ];
  const apiStub = {
    state: async () => ({ auth: { account: "iasiv5", login: "iasiv5", credential }, watch: { repos: ["o/r"] }, snapshots: { lastIngestAt: null, perRepo: {} }, settings: { intervalMinutes: 0 }, candidates, runs, workflow: { templates: [] }, ingestLog: [] }),
    auth: async () => ({ gates: { ghInstalled: true, ghLogin: true, credentialOk: true }, viewerLogin: "iasiv5", credential }),
    workSessions: async () => ({ items: [] }),
    refresh: async () => ({ authenticated: true }),
    stage: async (...args) => { calls.push(["stage", ...args]); return { ok: true }; },
    override: async (...args) => { calls.push(["override", ...args]); return { ok: true }; },
  };
  const settle = () => new Promise((r) => setTimeout(r, 8));
  const shadow = (() => { const s = new FakeElement("shadow"); s.host = new FakeElement("host"); return s; })();
  mountWorkbench(shadow, { getLang: () => "zh-CN", build: "t", deps: { api: apiStub } });
  await settle();
  const checkboxes = () => find(shadow, (n) => n.getAttribute?.("role") === "checkbox");
  const checked = () => checkboxes().filter((n) => n.getAttribute("aria-checked") === "true").map((n) => n.dataset.key);
  const batchBar = () => find(shadow, (n) => n.className === "batchbar")[0];
  const toggle = () => find(shadow, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("batch2.more"))[0];
  const dispatch = (key) => { for (const fn of (shadow._listeners ?? []).filter(([k]) => k === "keydown").map(([, fn]) => fn)) fn({ key, target: { tagName: "DIV" } }); };
  // 默认关：没有勾选框；此时按 x 什么都不发生
  assert.equal(checkboxes().length, 0, "默认关：没有勾选框");
  dispatch("x");
  await settle();
  assert.equal(checkboxes().length, 0, "非批量模式按 x：没有勾选框");
  assert.equal(batchBar(), undefined, "非批量模式按 x：不出批量条");
  // 开批量：开关在场、aria-pressed 跟状态；只有等你定的两行出勾选框（等你看 / 在做的没有）
  assert.ok(toggle(), "批量开关在场");
  assert.equal(toggle().getAttribute("aria-pressed"), "false", "关着：aria-pressed=false");
  toggle().onclick();
  await settle();
  assert.equal(toggle().getAttribute("aria-pressed"), "true", "开了：aria-pressed=true");
  assert.deepEqual(checkboxes().map((n) => n.dataset.key), ["o/r#issue#1", "o/r#issue#2"], "只有等你定的两行出勾选框（在做 / 等你看不出）");
  // x 键只在批量模式生效，且只勾有勾选框的行：游标 0 = 等你看那行（没勾选框）→ 无事；游标 1、2 = 等你定 → 勾上
  dispatch("j");   // 游标 → 第 0 行（等你看）
  dispatch("x");
  await settle();
  assert.deepEqual(checked(), [], "x 在没勾选框的行上无效");
  assert.equal(batchBar(), undefined, "没勾选不出批量条");
  dispatch("j");   // 游标 → 第 1 行（等你定 #1）
  dispatch("x");
  await settle();
  assert.deepEqual(checked(), ["o/r#issue#1"], "x 勾上等你定的行");
  assert.ok(batchBar(), "勾了才出批量条");
  assert.equal(find(batchBar(), (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("batch2.exit")).length, 1, "有勾选才有「退出批量」");
  dispatch("j");   // 游标 → 第 2 行（等你定 #2）
  dispatch("x");
  await settle();
  assert.deepEqual(checked(), ["o/r#issue#1", "o/r#issue#2"], "x 勾上第二行");
  assert.ok(batchBar().textContent.includes(t("batch.selected").replace("{n}", "2")), "批量条计数");
  // 三动作在场、「移到 待拍板」已删
  const barBtn = (text) => find(batchBar(), (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === text)[0];
  assert.ok(barBtn(t("batch2.hold")) && barBtn(t("batch2.drop")) && barBtn(t("batch.override")), "先放着所选 / 不做所选 / 批量改它的判断");
  assert.equal(find(batchBar(), (n) => typeof n.textContent === "string" && n.textContent.includes(t("actions.moveTo") + " " + t("groups.gating"))).length, 0, "「移到 待拍板」已删");
  assert.equal(find(batchBar(), (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("batch.close")).length, 0, "「关闭所选」不再（并入「不做所选」）");
  // 先放着所选：阶段备注带评论数（与单行先放着同一写法）；全成 → 清勾选 + reload，批量模式仍开着
  barBtn(t("batch2.hold")).onclick();
  await settle();
  assert.deepEqual(calls, [["stage", "o/r#issue#1", "held", "watch:4"], ["stage", "o/r#issue#2", "held", "watch:4"]], "先放着所选：held + watch:<评论数>");
  assert.equal(batchBar(), undefined, "全成后批量条消失（清勾选）");
  assert.deepEqual(checked(), [], "勾选清空");
  assert.equal(checkboxes().length, 2, "批量模式仍开着：勾选框保留");
  // 不做所选：stage closed
  checkboxes()[0].onclick();
  await settle();
  find(batchBar(), (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("batch2.drop"))[0].onclick();
  await settle();
  assert.deepEqual(calls.at(-1), ["stage", "o/r#issue#1", "closed", ""], "不做所选：closed");
  // 退出批量：关开关、清勾选；之后 x 又无效
  checkboxes()[1].onclick();
  await settle();
  find(batchBar(), (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("batch2.exit"))[0].onclick();
  await settle();
  assert.equal(checkboxes().length, 0, "退出批量：勾选框没了");
  dispatch("x");
  await settle();
  assert.equal(checkboxes().length, 0, "退出后按 x 无效");
});
```

  - 两条旧用例的改写（批量默认关之后它们必须先开开关；「关闭所选」改名「不做所选」）：
    1. 「多选 + 批量动作：勾选/批量关闭/批量推翻统一理由/部分失败保留勾选（P1-7/B4）」。原文（恰好一处，四行）：

```js
  mountWorkbench(shadow, { getLang: () => "zh-CN", build: "t", deps: { api: apiStub }, extend: installActions({ getLang: () => "zh-CN", openWorkSession: () => true, pickDirectory: null, sessionsFeed: () => [], deps: { api: apiStub } }) });
  await settle();
  const checks = find(shadow, (n) => String(n.getAttribute("role")) === "checkbox");
  assert.equal(checks.length, 2, "两行复选框");
```

  替换为：

```js
  mountWorkbench(shadow, { getLang: () => "zh-CN", build: "t", deps: { api: apiStub }, extend: installActions({ getLang: () => "zh-CN", openWorkSession: () => true, pickDirectory: null, sessionsFeed: () => [], deps: { api: apiStub } }) });
  await settle();
  find(shadow, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("batch2.more"))[0].onclick();   // A2（A-4）：批量模式默认关，先开
  await settle();
  const checks = find(shadow, (n) => String(n.getAttribute("role")) === "checkbox");
  assert.equal(checks.length, 2, "两行复选框");
```

  同用例里「批量关闭」那一行。原文（恰好一处）：`  find(batchBar, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("batch.close"))[0].onclick();`；替换为：

```js
  find(batchBar, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("batch2.drop"))[0].onclick();   // A2（A-4）：「关闭所选」并入「不做所选」
```

  （断言 `calls[…][2] === "closed"` 不变：两键同走 stage closed。）
    2. 「批量表单闭包态 + crimson 清偿 + 死基建移除 + navKey 候选键（P2 Task 1）」。原文（恰好一处，两行）：

```js
  await settle();
  // navKey 候选键收紧（S1）
```

  替换为：

```js
  await settle();
  find(shadow, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("batch2.more"))[0].onclick();   // A2（A-4）：批量模式默认关，先开
  await settle();
  // navKey 候选键收紧（S1）
```

- Step 2（确认红）：
  - Run: `set -o pipefail; node --test test/client-render.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 102`、`ℹ pass 99`、`ℹ fail 3`。红在三处：两条改写的旧用例红在 `TypeError: Cannot read properties of undefined (reading 'onclick')`（批量开关还不存在），新用例红在首条「默认关：没有勾选框」（现状每行都出勾选框，`0 !== 2`）。
- Step 3：实现（六处 + 词典）。
  - `src/client/components/workbench.mjs` 闭包区。原文（恰好一处）：`  let readMore = false;   // 上一次自动读有进展、inbox 还有没读的 → 「再读 10 条」；空响应当作读完了（P-53）`；替换为：

```js
  let readMore = false;   // 上一次自动读有进展、inbox 还有没读的 → 「再读 10 条」；空响应当作读完了（P-53）
  let batchMode = false;  // 批量模式（design-v2 §21 补充 A-4）：默认关；开了只有等你定的行出勾选框，x 键才生效
```

  - 同文件页头开关：`extend?.header?.(header, { t, state, view });` 这一行（恰好一处）之前插入：

```js
    // 批量开关（design-v2 §21 补充 A-4）：默认关；只影响「等你定」组的勾选框。
    const batchBtn = el("button", "chip batchtoggle" + (batchMode ? " is-active" : ""), t("batch2.more"));
    batchBtn.type = "button";
    batchBtn.setAttribute("aria-pressed", String(batchMode));
    batchBtn.onclick = () => { batchMode = !batchMode; if (!batchMode) selectedKeys.clear(); paint(); };
    header.append(batchBtn);
```

  - 同文件 `row(item)` 的 selectable。原文（恰好一处）：`          selectable: true,`；替换为：

```js
          selectable: batchMode && item.kind === "decide",
```

  - 同文件批量条动作。原文（恰好一处，三行）：

```js
      batchBar.append(btn(t("actions.moveTo") + " " + t("groups.gating"), () => batchGo((k) => a.stage(k, "gating", ""))));
      batchBar.append(btn(t("batch.close"), () => batchGo((k) => a.stage(k, "closed", ""))));
      batchBar.append(btn(t("batch.override"), () => { batchForm.open = !batchForm.open; paint(); }));
```

  替换为：

```js
      // 三动作（design-v2 §21 补充 A-4）：先放着所选（watch:<评论数>，与单行先放着同一写法）、不做所选、批量改它的判断。「移到 待拍板」删。
      batchBar.append(btn(t("batch2.hold"), () => batchGo((k) => {
        const c = (state?.candidates ?? []).find((x) => x.key === k);
        return a.stage(k, "held", "watch:" + (c?.meta?.comments ?? 0));
      })));
      batchBar.append(btn(t("batch2.drop"), () => batchGo((k) => a.stage(k, "closed", ""))));
      batchBar.append(btn(t("batch.override"), () => { batchForm.open = !batchForm.open; paint(); }));
```

  - 同文件批量条尾。原文（恰好一处，三行）：

```js
        batchBar.append(form);
      }
      triage.append(batchBar);
```

  替换为：

```js
        batchBar.append(form);
      }
      batchBar.append(btn(t("batch2.exit"), () => { batchMode = false; selectedKeys.clear(); batchForm.open = false; paint(); }));
      triage.append(batchBar);
```

  - 同文件 keynav 的 `rowSelect`。原文（恰好一处，四行）：

```js
    rowSelect: (i) => {
      const chk = rowEls[i]?.children?.find((c) => c.getAttribute?.("role") === "checkbox");
      chk?.onclick?.();
    },
```

  替换为：

```js
    rowSelect: (i) => {
      if (!batchMode) return;   // x 键只在批量模式生效（design-v2 §21 补充 A-4）
      const chk = rowEls[i]?.children?.find((c) => c.getAttribute?.("role") === "checkbox");
      chk?.onclick?.();
    },
```

  - 词典 `src/client/locale/zh-CN.mjs` 的 `batch` 行。原文（恰好一处）：`  batch: { selected: "已选 {n}", close: "关闭所选", override: "批量推翻（统一理由）", reasonPlaceholder: "统一理由（by:human 留痕）", done: "完成 {ok}，失败 {fail}", formValidity: "真实性", formUrgency: "紧急度", formAction: "建议动作" },`；替换为：

```js
  batch: { selected: "已选 {n}", override: "批量改它的判断", reasonPlaceholder: "统一理由（by:human 留痕）", done: "完成 {ok}，失败 {fail}", formValidity: "真实性", formUrgency: "紧急度", formAction: "建议动作" },
  batch2: { more: "批量", exit: "退出批量", hold: "先放着所选", drop: "不做所选" },
```

  `en.mjs` 同行。原文（恰好一处）：`  batch: { selected: "Selected {n}", close: "Close selected", override: "Bulk override (shared reason)", reasonPlaceholder: "Shared reason (recorded as by:human)", done: "{ok} done, {fail} failed", formValidity: "Validity", formUrgency: "Urgency", formAction: "Action" },`；替换为：

```js
  batch: { selected: "Selected {n}", override: "Change its judgment", reasonPlaceholder: "Shared reason (recorded as by:human)", done: "{ok} done, {fail} failed", formValidity: "Validity", formUrgency: "Urgency", formAction: "Action" },
  batch2: { more: "Batch", exit: "Leave batch mode", hold: "Shelve selected", drop: "Won't do selected" },
```

- Step 4（绿）：
  - Run: `set -o pipefail; node --test test/client-render.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 102`、`ℹ pass 102`、`ℹ fail 0`。
  - Run: `set -o pipefail; npm test 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 466`、`ℹ pass 466`、`ℹ fail 0`。
- 说明：「先放着所选」的备注与单行先放着同一写法（`watch:<评论数>`），A1 的 `releaseHeldWithReplies` 对批量先放出的候选同样生效。x 键守卫在 keynav 回调层（workbench），`keynav.mjs` 本体这一步不动。

### Task 4b: 首屏筛选收敛（D7）——一个「更多筛选」

- 目标：首屏筛选条只留 type chips + 仓库下拉 + 一枚「更多筛选」折叠（`<details class="morefilter">`）；阶段、紧急度两个下拉与批量开关都收进折叠——页头的独立批量 chip 删掉，全页只留这一个「更多」入口。
- Files:
  - Modify: `src/client/components/workbench.mjs`（`bar` 组装段：两个下拉与 Task 4 的开关移入 `<details>`；`moreOpen` 闭包；页头开关块删）
  - Modify: `src/client/locale/zh-CN.mjs`、`en.mjs`（`filters.more` 一键）
  - Test: `test/client-render.test.mjs`（+1）
- 接口契约:
  - Consumes: Task 4 的 `batchMode` 闭包与开关按钮。
  - Produces: `.morefilter` 折叠（`<details>` + `<summary>` + `.morefilter-body`）；开合状态 `moreOpen` 跨重绘保留；Task 4 的用例按文字找开关，不受位置影响、仍绿。
- Step 1（红）：`test/client-render.test.mjs` 末尾追加：

```js

test("首屏筛选收敛（design-v2 §21 D7）：筛选条直接子级只有 type chips + 仓库下拉 + 「更多筛选」折叠；阶段、紧急度两个下拉与批量开关都在折叠里（全页恰一个「更多筛选」，页头无独立批量 chip）；两个下拉仍生效；折叠开合跨重绘保留", async () => {
  const { mountWorkbench } = await import("../src/client/components/workbench.mjs");
  const credential = { configured: true, healthy: true, verifiedAt: null, rateLimitedUntil: null };
  const cand = (n, stage) => ({ key: `o/r#issue#${n}`, repo: "o/r", type: "issue", number: n, title: "t" + n, stage, triage: null, currentRunId: null, gates: {}, history: [] });
  const apiStub = {
    state: async () => ({ auth: { account: "iasiv5", login: "iasiv5", credential }, watch: { repos: ["o/r"] }, snapshots: { lastIngestAt: null, perRepo: {} }, settings: { intervalMinutes: 0 }, candidates: [cand(1, "triaged"), cand(2, "inbox")], runs: [], workflow: { templates: [] }, ingestLog: [] }),
    auth: async () => ({ gates: { ghInstalled: true, ghLogin: true, credentialOk: true }, viewerLogin: "iasiv5", credential }),
    workSessions: async () => ({ items: [] }),
    refresh: async () => ({ authenticated: true }),
  };
  const settle = () => new Promise((r) => setTimeout(r, 8));
  const shadow = (() => { const s = new FakeElement("shadow"); s.host = new FakeElement("host"); return s; })();
  mountWorkbench(shadow, { getLang: () => "zh-CN", build: "t", deps: { api: apiStub } });
  await settle();
  const bar = () => find(shadow, (n) => n.className === "bar")[0];
  const mf = () => find(shadow, (n) => String(n.tagName).toUpperCase() === "DETAILS" && typeof n.className === "string" && n.className.split(/\s+/).includes("morefilter"));
  const rows = () => find(shadow, (n) => n.className === "row");
  // 首屏直接子级：type chips + 仓库下拉 + 更多筛选；没有阶段/紧急度下拉
  const directSelects = bar().children.filter((n) => String(n.tagName).toUpperCase() === "SELECT");
  assert.equal(directSelects.length, 1, "首屏直接子级只有仓库下拉（现状 3 个 select 直接在 bar 里）");
  assert.equal(directSelects[0].getAttribute("aria-label"), t("filters.repo"), "且是仓库下拉");
  assert.equal(mf().length, 1, "全页恰一个「更多筛选」折叠");
  assert.equal(mf()[0].children[0].textContent, t("filters.more"), "折叠标题「更多筛选」");
  // 折叠里：阶段、紧急度两个下拉 + 批量开关
  const hiddenSelects = find(mf()[0], (n) => String(n.tagName).toUpperCase() === "SELECT");
  assert.deepEqual(hiddenSelects.map((n) => n.getAttribute("aria-label")), [t("filters.stage"), t("filters.urgency")], "折叠里两个下拉（阶段 + 紧急度）");
  assert.ok(find(mf()[0], (n) => typeof n.className === "string" && n.className.split(/\s+/).includes("batchtoggle"))[0], "批量开关也在折叠里");
  assert.equal(find(shadow, (n) => String(n.tagName).toUpperCase() === "HEADER")[0].children.filter((n) => typeof n.className === "string" && n.className.includes("batchtoggle")).length, 0, "页头无独立批量 chip");
  // 两个下拉仍生效
  hiddenSelects[0].value = "inbox";
  hiddenSelects[0].onchange();
  await settle();
  assert.equal(rows().length, 1, "阶段下拉仍生效（只剩 inbox 那行）");
  // 折叠开合跨重绘保留（与做完了/先不做的折叠同一做法）
  assert.equal(mf()[0].open, false, "默认合着");
  mf()[0].open = true;
  mf()[0].ontoggle();
  find(shadow, (n) => typeof n.className === "string" && n.className.split(/\s+/).includes("typechip"))[0].onclick();   // 任意一次重绘
  await settle();
  assert.equal(mf()[0].open, true, "重绘后仍开着");
});
```

- Step 2（确认红）：
  - Run: `set -o pipefail; node --test test/client-render.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 103`、`ℹ pass 102`、`ℹ fail 1`，红在「首屏直接子级只有仓库下拉（现状 3 个 select 直接在 bar 里）」。
- Step 3：实现（三处 + 词典）。
  - `src/client/components/workbench.mjs` 闭包区。原文（恰好一处）：`  let batchMode = false;  // 批量模式（design-v2 §21 补充 A-4）：默认关；开了只有等你定的行出勾选框，x 键才生效`；替换为：

```js
  let batchMode = false;  // 批量模式（design-v2 §21 补充 A-4）：默认关；开了只有等你定的行出勾选框，x 键才生效
  let moreOpen = false;   // 「更多筛选」折叠的开合（D7）：paint 全量重建后保留
```

  - 同文件 `bar` 组装段（Task 4 之后此段原样未动）。原文（恰好一处，五行）：

```js
    bar.append(
      select(stagePairs, filters.stage, (v) => { filters.stage = v; paint(); }, t("filters.stage")),
      select([["all", t("filters.repo")], ...repos.map((r) => [r, r + " (" + (facets.repo[r] ?? 0) + ")"])], filters.repo, (v) => { filters.repo = v; paint(); }, t("filters.repo")),
      select([["all", t("filters.urgency")], ...["P0", "P1", "P2", "P3"].map((u) => [u, t("urgency." + u) + " (" + (facets.urgency[u] ?? 0) + ")"])], filters.urgency, (v) => { filters.urgency = v; paint(); }, t("filters.urgency")),
    );
```

  替换为：

```js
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
```

  - 同文件页头的开关块删掉（移进了上面的折叠）。原文（恰好一处，六行）：

```js
    // 批量开关（design-v2 §21 补充 A-4）：默认关；只影响「等你定」组的勾选框。
    const batchBtn = el("button", "chip batchtoggle" + (batchMode ? " is-active" : ""), t("batch2.more"));
    batchBtn.type = "button";
    batchBtn.setAttribute("aria-pressed", String(batchMode));
    batchBtn.onclick = () => { batchMode = !batchMode; if (!batchMode) selectedKeys.clear(); paint(); };
    header.append(batchBtn);
```

  替换为：（删除——下一行 `extend?.header?.(header, { t, state, view });` 原样保留。）

  - 词典：`src/client/locale/zh-CN.mjs` 的 `filters` 段。原文（恰好一处，两行）：`    stage: "阶段",` 与紧随的 `    saveCurrent: "存为常用",`；两行之间插入一行：`    more: "更多筛选",`。`en.mjs` 同位：`    stage: "Stage",` / `    saveCurrent: "Save as pinned",` 之间插入 `    more: "More filters",`。
- Step 4（绿）：
  - Run: `set -o pipefail; node --test test/client-render.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 103`、`ℹ pass 103`、`ℹ fail 0`（Task 4 的用例按文字找开关，开关搬了位置仍绿）。
  - Run: `set -o pipefail; npm test 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 467`、`ℹ pass 467`、`ℹ fail 0`。

### Task 5: 删除旧页（A-6）——单视图、死代码、真死键

- 目标：看板、待我确认页、会话页、角色页、顶部管线、标签条、页头「待确认」跳转 chip、命令面板五个切页项、旧「自动执行确认条」、数字键全部删除；单视图成为唯一主视图；Peek 与 ⌘K 保留；`logic.mjs` 的纯函数整体保留；真死键在一个步骤里删完。
- Files:
  - Delete: `src/client/components/kanban.mjs`、`review.mjs`、`sessionsView.mjs`、`pipelineStrip.mjs`；`test/sessions-view.test.mjs`（3 条）
  - Modify: `src/client/components/workbench.mjs`（四行 import、看板与标签条 CSS、`activeTab`/`sessionsItems` 闭包、指示条观察器、页头跳转 chip、strip 容器、标签条整块、四视图容器、reload 的会话拉取、keynav `tabSwitch`、`paletteActions` 切页项）
  - Modify: `src/client/components/keynav.mjs`（`tabSwitch` 参数、数字键分支、帮助浮层 `digits` 行）
  - Modify: `src/client/components/actions.mjs`（`renderStrip` / `runDirName` import、`strip` 钩子只剩数据源、autorun 块与两处 append）
  - **不动**：`src/client/logic.mjs`——`needsReview`、`stripCells`、`stageCounts`、`kanbanColumns`、`sortGateRunsByWait`、`badgeLabel`、`groupCandidates` 整体保留，`test/logic.test.mjs` 一条不动（有测试、无消费方，登记「留给 G/E」；评审 F-08）
  - Modify: `src/client/locale/zh-CN.mjs`、`en.mjs`（删 39 个真死键，中英成对）
  - Test: `test/client-render.test.mjs`（+1 单视图用例；删 16 条；改写 8 条）
- 接口契约:
  - Consumes: Task 4b 的 `batchMode`；A1 的单清单结构；Task 1 的 `runRead`。
  - Produces: 单视图 DOM（无 `tabsbar` / `strip` / `kbcol` / 页头跳转 chip）；`extend.strip(container, { state })` 的新语义 = 只记 `lastRuns` / `lastState`（钩子名与签名不动：13 处既有用例靠它喂数据源，`rowActions` 的 `runBlock` 与 `startWork` 的目录记忆从这里取）；`view.reload()` 不再拉 `a.workSessions()`。
- **删除面（脚本算出的集合差，以本计划回放为准；评审 F-07）**：client-render 103 − 16 + 1 = 88。被删的 16 条全部只测四个被删组件或被删的自动执行确认条：

| # | 用例标题行 | 只依赖 |
|---|---|---|
| 1 | renderSessionsView：running 置顶 + 四类徽章 + 打开/另开动作 + 不在列表仅另开 | sessionsView.mjs |
| 2 | renderSessionsView：兜底行（锚行反解/反解失败/run 孤儿仅打开）与空态 | sessionsView.mjs |
| 3 | renderSessionsView：确认交付按钮仅 building/verifying 工作行出现，点击回调 onDeliver | sessionsView.mjs |
| 4 | renderSessionsView：missing+building 行保留确认交付（候选级拍板语义，impl#O1 钉例）；交付失败行内呈现错误（impl#O2） | sessionsView.mjs |
| 5 | kanban 分组列表化：列头/卡片信息集/推进/移至/空列引导（P0-1） | kanban.mjs |
| 6 | sessionsView：行首六态状态点（P0-2b；DOM 断言住 client-render——sessions-view.test 无 document 桩） | sessionsView.mjs |
| 7 | review 待我确认卡片增强：人话标题/三行解释/备注传参/动词化按钮（P0-3） | review.mjs |
| 8 | review 模板未命中走 gateWaitGeneric 兜底；G3 卡人话标题+备注传参（P0-3） | review.mjs |
| 9 | review/kanban 吞错就地呈现：rverr 与 kberr（P0-5c/rev-impl B1） | review.mjs + kanban.mjs |
| 10 | review 等待时长行 + 最久优先排序（P1 小债 D） | review.mjs |
| 11 | sessionsView 交付失败 chip 语义色统一（P1 小债 B） | sessionsView.mjs |
| 12 | sessionsView P1-4：相对时间/unread/在途节点/终态折叠/onOpen 扩参 | sessionsView.mjs |
| 13 | review G2 staged 逐节点列表 + 类型标签（P2 Task 5） | review.mjs |
| 14 | sessionsView 卡住检测警示 chip（P2 Task 6） | sessionsView.mjs |
| 15 | 自动执行确认条：四行事实（含执行目录路径）+ 确认调 runStart + 取消收起 | 被删的 mkAutoRun / autoHost |
| 16 | 会话页另开：托管根下的工具目录（托管克隆）不给另开；本地检出给另开；同前缀非托管根不误判（评审 K21 I8） | sessionsView.mjs |

  改写 8 条（去掉被删面的断言，其余保留）：

| 用例 | 改什么 |
|---|---|
| rowActions 状态映射：待拍板=开工（issue 另有自动执行）；活跃行=打开会话唯一；重试态=开工 | 标题去掉「另有自动执行」；删两条自动执行断言 |
| 过滤升级：type 计数 chips + stage 下拉 + strip 点击联动 + 清除含 stage（P1-3/P1-6/S4） | 标题去掉 strip 联动；删 strip 联动断言段 |
| keynav 键位分派纯逻辑：j/k 钳位/Enter/x/数字/?/typing 忽略/修饰键忽略/pd 仅消费（P1-1） | 标题改「数字键不再消费」；去 `tabSwitch` 与 `tabs`，数字键断言改成「不消费」 |
| motion token + reduced-motion 对账 + tab 指示条缺省退化（P1-8/S12） | 标题去掉指示条；删 `.ssarchive` 与指示条三条断言，换成「样式里不再有 tabindicator」 |
| rowActions：可开工行出「开工」，issue 行另有「自动执行」，PR 行无；G1 放行与驳回按钮不再渲染 | 标题改「任何行都没有自动执行」；自动执行断言改成按字面查「自动执行」 |
| 另开的目录守卫（评审 M9 / 第 5 轮，主人 2026-11-24 定：隐藏）：记住托管 → 行内无另开；会话页「不在列表」行无目录 → 无另开；startAnother(key, null) 不发起调用 | 删会话页那一段（`renderSessionsView` 部分），行内与 startAnother 部分保留 |
| 会话页「另开」失败就地呈现原因；startAnother 把错误响应转成文案、成功返回 null（评审 K21 I15） | 删会话页那一段，只留 startAnother 两断言（钩子保留为已记录的死代码，测试跟着留） |
| workbench 清单改按「下一步谁动」分组：…；角标与页头计数只算前两组；五个旧标签页仍在；只有等你定的行走旧 rowActions（…） | 标题改「侧栏角标只算前两组（页头跳转 chip 与五个旧标签页随 A-6 删）」；页头计数断言改「页头没有待确认跳转 chip」，删五标签页循环 |

- Step 1（红）：`test/client-render.test.mjs` 末尾追加：

```js

test("单视图（design-v2 §21 补充 A-6）：只有清单——标签条、顶部管线、看板列、页头「待确认」跳转 chip 都不在；⌘K 面板只剩刷新与帮助（切页项已删）；数字键无动作；Peek 保留", async () => {
  const { mountWorkbench } = await import("../src/client/components/workbench.mjs");
  const credential = { configured: true, healthy: true, verifiedAt: null, rateLimitedUntil: null };
  const cand = { key: "o/r#issue#1", repo: "o/r", type: "issue", number: 1, title: "t", stage: "triaged", triage: { validity: "high", urgency: "P1", action: "start", reason: "r" }, currentRunId: null, gates: {}, history: [] };
  const apiStub = {
    state: async () => ({ auth: { account: "iasiv5", login: "iasiv5", credential }, watch: { repos: ["o/r"] }, snapshots: { lastIngestAt: null, perRepo: {} }, settings: { intervalMinutes: 0 }, candidates: [cand], runs: [], workflow: { templates: [] }, ingestLog: [] }),
    auth: async () => ({ gates: { ghInstalled: true, ghLogin: true, credentialOk: true }, viewerLogin: "iasiv5", credential }),
    workSessions: async () => ({ items: [] }),
    refresh: async () => ({ authenticated: true }),
  };
  const settle = () => new Promise((r) => setTimeout(r, 8));
  const shadow = (() => { const s = new FakeElement("shadow"); s.host = new FakeElement("host"); return s; })();
  mountWorkbench(shadow, { getLang: () => "zh-CN", build: "t", deps: { api: apiStub } });
  await settle();
  const dispatch = (e) => { for (const fn of (shadow._listeners ?? []).filter(([k]) => k === "keydown").map(([, fn]) => fn)) fn({ target: { tagName: "DIV" }, preventDefault() {}, ...e }); };
  assert.equal(find(shadow, (n) => typeof n.className === "string" && n.className.split(/\s+/).includes("tabsbar")).length, 0, "标签条不在");
  assert.equal(find(shadow, (n) => n.className === "strip").length, 0, "顶部管线不在");
  assert.equal(find(shadow, (n) => typeof n.className === "string" && n.className.split(/\s+/).includes("kbcol")).length, 0, "看板列不在");
  assert.equal(find(shadow, (n) => String(n.tagName).toUpperCase() === "BUTTON" && typeof n.textContent === "string" && n.textContent.startsWith(t("badge.pending").split(" ")[0])).length, 0, "页头「待确认」跳转 chip 不在");
  assert.equal(find(shadow, (n) => n.className === "row").length, 1, "清单行在场");
  // ⌘K：面板只剩 刷新 与 帮助（切页项已删）
  dispatch({ key: "k", ctrlKey: true });
  const items = () => find(shadow, (n) => typeof n.className === "string" && n.className.split(/\s+/).includes("paletteitem"));
  assert.deepEqual(items().map((n) => n.textContent), [t("refresh"), t("kbd.title")], "⌘K 面板里没有切页项");
  dispatch({ key: "Escape" });
  assert.equal(items().length, 0, "Esc 关面板");
  // 数字键：无动作（清单原样、不抛）
  dispatch({ key: "1" });
  dispatch({ key: "5" });
  assert.equal(find(shadow, (n) => n.className === "row").length, 1, "数字键后清单原样");
  // Peek 保留：p 键出预览浮层
  dispatch({ key: "j" });
  dispatch({ key: "p" });
  assert.ok(find(shadow, (n) => String(n.className).includes("peekoverlay"))[0], "Peek 保留");
});
```

- Step 2：运行并确认失败。
  - Run: `set -o pipefail; node --test test/client-render.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 104`、`ℹ pass 103`、`ℹ fail 1`，红在新用例首条「标签条不在」。
- Step 3：删文件与死代码（每处「原文」在当时的文件里恰好一处；`grep -c -F` 核对为 1 再改）。
  - 删五个文件：`rm src/client/components/kanban.mjs src/client/components/review.mjs src/client/components/sessionsView.mjs src/client/components/pipelineStrip.mjs test/sessions-view.test.mjs`
  - `src/client/components/workbench.mjs`，13 处：
    1. 四行 import（四个组件文件已删；`rolesTab` 由 Task 3 的设置面板挂）。原文：

```js
import { renderKanban } from "./kanban.mjs";
import { renderReview } from "./review.mjs";
import { renderSessionsView } from "./sessionsView.mjs";
import { renderRolesTab } from "./rolesTab.mjs";
```

  替换为：（删除这四行。）
    2. reduced-motion 对账行里的指示条。原文（一行中的一段，恰好一处）：`.gate.success-turn{animation:none}.dot.wait{animation:none}.tabindicator{transition:none}`；替换为：`.gate.success-turn{animation:none}.dot.wait{animation:none}`。
    3. 窄屏层里的两行。原文：

```js
    ".tabsbar{overflow-x:auto}",
    ".tabsbar button{flex:0 0 auto}",
```

  替换为：（删除这两行。）
    4. 看板 CSS 整段（26 行，含两段媒体查询；`.ssarchive` 是会话页归档头的样式，随会话页一起走）。原文：

```js
  /* ── P0-1 看板分组列表化（桌面横向六列；≤560px 退化单列分组、列头吸顶）── */
  ".kb{display:flex;gap:10px;padding:12px 16px;align-items:flex-start;overflow-x:auto}",
  ".kbcol{flex:1;min-width:150px;background:color-mix(in srgb,currentColor 4%,transparent);border-radius:8px;padding:8px}",
  ".kbhead{display:flex;gap:6px;align-items:center;font-size:12px;font-weight:600;margin-bottom:6px}",
  ".kbdot{width:8px;height:8px;border-radius:50%;flex:none}",
  ".kbcol-inbox{background:color-mix(in srgb,currentColor 30%,transparent)}",
  ".kbcol-triaged{background:#4493f8}",
  ".kbcol-gating{background:#d29922}",
  ".kbcol-building{background:#324DE2}",
  ".kbcol-shipped{background:#2da44e}",
  ".kbcol-closed{background:color-mix(in srgb,currentColor 22%,transparent)}",
  ".kbcount{opacity:.65;font-weight:400}",
  ".kbcard{border:1px solid color-mix(in srgb,currentColor 14%,transparent);border-radius:8px;padding:8px;margin-bottom:6px;font-size:13px;display:flex;flex-direction:column;gap:4px;align-items:flex-start}",
  ".kbtitle{font-weight:550;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}",
  ".kbempty{font-size:12px;opacity:.6}",
  ".kbmove summary{cursor:pointer;list-style:none;font-size:12px;opacity:.75}",
  ".kbmovebtn{font-size:11px;padding:1px 6px;margin:2px 4px 0 0}",
  "@media (max-width:560px){",
    ".kb{flex-direction:column;overflow:visible}",
    ".kbcol{width:100%;min-width:0}",
    ".kbhead{position:sticky;top:0;background:color-mix(in srgb,canvas 92%,transparent);z-index:1;padding:4px 0}",
  "}",
  "@media (pointer:coarse){",
    ".kbmove summary{min-height:44px;display:flex;align-items:center}",
    ".ssarchive summary{min-height:44px;display:flex;align-items:center}",   // P1-4/S7：会话归档头 coarse 44px
  "}",
```

  替换为：（删除这 26 行；紧随的 `@media (max-width:560px){.ux-narrow{…}` 那一行保留。）
    5. 两个闭包声明。原文：

```js
  let activeTab = "list";   // 评审 P10：tab 互斥显隐（list|board|review），闭包状态——paint 全量重建时保持，不进 store
  let sessionsItems = [];   // Task 12：会话板块数据（GET /dsh-l/work/sessions，reload 并行拉取）
```

  替换为：（删除这两行。）
    6. 指示条观察器三处。原文：`  let tabsObserver = null;   // P1-8：tab 指示条观察器（paint 重建前断开防泄漏）` → 删除这一行；原文：`    tabsObserver?.disconnect?.(); tabsObserver = null;   // P1-8：旧指示条观察器清账` → 删除这一行；原文（dispose 行开头一段，恰好一处）：`view.dispose = () => { disposed = true; tabsObserver?.disconnect?.(); tabsObserver = null; shadow.removeEventListener` → 替换为：`view.dispose = () => { disposed = true; shadow.removeEventListener`。
    7. 页头「待确认」跳转 chip（待我确认页删了，chip 没处跳；侧栏角标 `badge.count` 照算）。原文：

```js
    // 角标与页头计数（design-v2 §21 D6）：只算 等你看 + 等你定（N>0 才显页头 chip；badge.count 供侧栏 label 读取）。
    // needsReview 是旧「待我确认」页的口径（闸门等待 + 待发版），那一页自己算，这里不再用它。
```

  替换为：

```js
    // 角标（design-v2 §21 D6）：只算 等你看 + 等你定，badge.count 供侧栏 label 读取（页头跳转 chip 随待我确认页一并删，A-6）。
```

  原文：

```js
    if (badge.count > 0) {
      const pendingChip = el("button", "chip", t("badge.pending").replace("{n}", String(badge.count)));
      pendingChip.type = "button";
      pendingChip.onclick = () => { activeTab = "review"; paint(); };
      header.append(pendingChip);
    }
```

  替换为：（删除这六行。）
    8. 顶部管线容器删；钩子只剩数据源。原文：

```js
    const strip = el("div", "strip");
    extend?.strip?.(strip, { t, state, stagePick: (bucket) => { filters.stage = filters.stage === bucket ? "all" : bucket; paint(); }, stageFilter: filters.stage });   // P1-6：strip 点击联动
```

  替换为：

```js
    extend?.strip?.(null, { t, state });   // A-6：顶部管线删了；钩子只剩数据源（rowActions 的 runBlock 与 startWork 的目录记忆从这里拿 state）
```

  原文：`    triage.append(strip, bar);` → 替换为：`    triage.append(bar);`。
    9. 标签条整块（含指示条与观察器）。原文：

```js
    // 主栏 tab bar（design-v2 §13.5/D6）：三视图互斥显隐（评审 P10）；P1-8 滑动指示条（S12 双探测，缺省退化）。
    const tabsBar = el("div", "tabsbar");
    tabsBar.style.cssText = "display:flex;gap:6px;padding:10px 16px 0;position:relative";
    const TAB_IDS = ["list", "board", "review", "sessions", "roles"];
    const TAB_LABELS = [t("tabs.list"), t("tabs.board"), t("tabs.review"), t("tabs.sessions"), t("tabs.roles")];   // 静态字面量（动态前缀撞白名单守护，B2 同款纪律）
    let tabIndex = 0;
    TAB_IDS.forEach((id, idx) => {
      const b = el("button", null, TAB_LABELS[idx]);
      b.type = "button";
      if (activeTab === id) { b.style.cssText = "font-weight:700;border-bottom:2px solid currentColor;border-radius:0"; tabIndex = idx; }
      b.onclick = () => { activeTab = id; paint(); };
      tabsBar.append(b);
    });
    const indicator = el("div", "tabindicator");
    indicator.style.cssText = "position:absolute;bottom:0;height:2px;background:currentColor;transition:transform var(--dshl-dur-2) var(--dshl-ease),width var(--dshl-dur-2) var(--dshl-ease)";
    indicator.style.display = "none";   // S12：缺省静态退化（启用探测通过后置空）
    tabsBar.append(indicator);
    if (typeof ResizeObserver !== "undefined" && globalThis.matchMedia?.("(pointer:fine)")?.matches) {
      indicator.style.display = "";
      const alignIndicator = () => {
        const b = tabsBar.children[tabIndex];
        if (!b || b.offsetWidth === undefined) return;
        indicator.style.width = b.offsetWidth + "px";
        indicator.style.transform = "translateX(" + b.offsetLeft + "px)";
      };
      tabsObserver?.disconnect?.();
      tabsObserver = new ResizeObserver(alignIndicator);
      tabsObserver.observe(tabsBar);
      alignIndicator();
    }
```

  替换为：（删除这 30 行。）
    10. 四个视图容器。原文：

```js
    // 三视图互斥显隐（评审 P10）：清单 = 收活+分诊两板块；看板/待我确认为 M3 新视图容器（T8/T9 挂载组件）。
    const boardWrap = el("div");
    const reviewWrap = el("div");
    const rolesWrap = el("div");
    const sessionsWrap = el("div");
    boardWrap.style.display = activeTab === "board" ? "" : "none";
    reviewWrap.style.display = activeTab === "review" ? "" : "none";
    rolesWrap.style.display = activeTab === "roles" ? "" : "none";
    sessionsWrap.style.display = activeTab === "sessions" ? "" : "none";
    if (activeTab === "board") renderKanban(boardWrap, { t, candidates: state?.candidates ?? [], view });
    if (activeTab === "review") renderReview(reviewWrap, { t, candidates: state?.candidates ?? [], runs: state?.runs ?? [], view, templates: state?.workflow?.templates ?? [], nowMs: Date.now() });
    if (activeTab === "roles") renderRolesTab(rolesWrap, { t, workflow: state?.workflow ?? { templates: [] }, view });
    if (activeTab === "sessions") renderSessionsView(sessionsWrap, { t, managedRoot: state?.paths?.workspacesDir ?? null, items: sessionsItems, summaries: extend?.sessionsFeed?.() ?? [], onOpen: (id, item) => { if (item?.runId) seenRuns.add(item.runId); extend?.openWorkSession?.(id); }, onAnother: async (key, cwd) => { const err = await extend?.startAnother?.(key, cwd, t); if (err) return err; await view.reload(); return null; }, onDeliver: async (key) => { try { await api.workDeliver(key, ""); } catch (e) { return t("sessions.deliverFailed") + " (" + String(e?.message ?? e) + ")"; } await view.reload(); return null; }, runs: state?.runs ?? [], seenRunIds: [...seenRuns], nowMs: Date.now() });
    intake.style.display = activeTab === "list" ? "" : "none";
    triage.style.display = activeTab === "list" ? "" : "none";
    main.append(intake, triage, boardWrap, reviewWrap, rolesWrap, sessionsWrap);
```

  替换为：

```js
    // 单视图（design-v2 §21 补充 A-6）：只有清单 = 收活 + 分诊两板块；看板 / 待我确认 / 会话页 / 角色页随本任务删。
    main.append(intake, triage);
```

  原文：`    surface.append(header, tabsBar, main);` → 替换为：`    surface.append(header, main);`。
    11. reload 不再拉会话板块。原文：`        const [s, w, au] = await Promise.allSettled([a.state(), a.workSessions(), a.auth()]);` → 替换为：`        const [s, au] = await Promise.allSettled([a.state(), a.auth()]);`；原文：`        sessionsItems = w.status === "fulfilled" ? (w.value.items ?? []) : [];` → 删除这一行。
    12. keynav 的 `tabSwitch`。原文：

```js
    tabSwitch: (i) => {
      const ids = ["list", "board", "review", "sessions", "roles"];
      if (ids[i]) { activeTab = ids[i]; paint(); }
    },
```

  替换为：（删除这四行。）
    13. 命令面板切页项。原文（一行）：

```js
    ...["list", "board", "review", "sessions", "roles"].map((id) => ({ id: "tab-" + id, label: makeT(getLang())("tabs." + id), run: () => { activeTab = id; paint(); } })),
```

  替换为：（删除这一行；面板本身与「刷新」「帮助」两项保留。）
  - `src/client/components/keynav.mjs`，4 处：
    1. 原文（签名一段）：`rowAction = null, rowSelect = null, tabSwitch = null, onHelp = null` → 替换为：`rowAction = null, rowSelect = null, onHelp = null`。
    2. 原文：

```js
    if (key === "Escape") { escape?.(); return; }   // S5/S6：帮助浮层关闭通道
    if (/^[1-5]$/.test(key)) { e.preventDefault?.(); tabSwitch?.(Number(key) - 1); return; }
```

  替换为：

```js
    if (key === "Escape") { escape?.(); return; }   // S5/S6：帮助浮层关闭通道
```

  （数字键从此不被消费、不 `preventDefault`——A-7「数字键删」。）
    3. 原文：`  for (const key of ["jk", "enter", "x", "peek", "digits", "help"]) {` → 替换为：`  for (const key of ["jk", "enter", "x", "peek", "help"]) {`。
    4. 原文：

```js
      case "peek": row.textContent = t("kbd.peek"); break;
      case "digits": row.textContent = t("kbd.digits"); break;
```

  替换为：

```js
      case "peek": row.textContent = t("kbd.peek"); break;
```

  - `src/client/components/actions.mjs`，8 处：
    1. 原文：

```js
import { renderRolesTab } from "./rolesTab.mjs";
import { renderStrip } from "./pipelineStrip.mjs";
```

  替换为：

```js
import { renderRolesTab } from "./rolesTab.mjs";
```

    2. `runDirName` 只有自动执行确认条用。原文：`import { pickTriageBatch, gateState, settingsPatch, workSessionSettingsPatch, runBlock, startable, runDirName, errorText } from "../logic.mjs";` → 替换为：`import { pickTriageBatch, gateState, settingsPatch, workSessionSettingsPatch, runBlock, startable, errorText } from "../logic.mjs";`。
    3. `strip` 钩子只剩数据源。原文：

```js
    strip(container, { t, state, stagePick, stageFilter }) {
      lastRuns = state?.runs ?? [];   // 评审 R1-15：着色数据源
      lastState = state ?? null;
      renderStrip(container, { t, candidates: state?.candidates ?? [], workflow: state?.workflow, runs: lastRuns, onStagePick: stagePick, stageFilter });   // P1-6：透传联动回调
    },
```

  替换为：

```js
    // A-6 之后顶部管线删了；这个钩子只剩数据源一件事：paint 时 workbench 把 state 交过来，rowActions 的 runBlock 与
    // startWork 的目录记忆从这里取。钩子名与签名不动（既有用例靠它喂 lastRuns / lastState），container 收下不用。
    strip(container, { state } = {}) {
      lastRuns = state?.runs ?? [];
      lastState = state ?? null;
    },
```

    4. 自动执行确认条整块（死代码，A-6）。原文：

```js
      // 收敛 M2 Task 14（design-v2 §20 第 28 条）：「自动执行」的行内确认条——四行事实 + 确认 / 取消。
      // 不是浮层；「确认执行」不做反色（One Voice：该行唯一的反色主 CTA 是「开工」）。
      const autoHost = document.createElement("div");
      const mkAutoRun = () => btn(t("work.autoRun"), () => {
        const base = lastState?.paths?.workspacesDir;
        const runDir = (base || "…/workspaces") + "/" + runDirName(c.key);
        const block = document.createElement("div");
        block.className = "autorun";
        const head = document.createElement("div");
        head.textContent = t("work.autoConfirmTitle");
        const line = (text) => { const ln = document.createElement("div"); ln.className = "wtip"; ln.textContent = text; return ln; };
        const acts = row();
        acts.append(
          btn(t("work.autoGo"), () => go(async () => { await a.runStart(c.key, ""); })),
          btn(t("work.pickCancel"), () => { autoHost.innerHTML = ""; }),
        );
        block.append(head,
          line(t("work.autoFactMode")),
          line(t("work.autoFactPath").replace("{dir}", runDir)),
          line(t("work.autoFactSession")),
          line(t("work.autoFactShip")),
          acts);
        autoHost.innerHTML = "";
        autoHost.append(block);
      });
```

  替换为：（删除这 25 行。）
    5. 原文：

```js
      // 有存活执行（running / waiting）或已有会话则不出「开工」。「自动执行」只在可开工的 issue 行出现（ADR-0003）——
      // 选「开工」即记 G1 放行，行内不再有并列的 G1 放行 / 驳回按钮。
```

  替换为：

```js
      // 有存活执行（running / waiting）或已有会话则不出「开工」。A-6：「自动执行」确认条与它的按钮已删——「开始 │ 它做完问我」是它做完问你的唯一入口。
```

    6. 原文：`      const canAuto = freshReady && c.type === "issue";` → 删除这一行。
    7. 原文：

```js
      if (canStart) { workRow.append(mkStart(workRow)); workRow.append(startDirTip()); }
      if (canAuto) workRow.append(mkAutoRun());
      if (workRow.children.length > 0) detail.append(workRow);
      if (canAuto) detail.append(autoHost);   // 确认条紧跟工作行
```

  替换为：

```js
      if (canStart) { workRow.append(mkStart(workRow)); workRow.append(startDirTip()); }
      if (workRow.children.length > 0) detail.append(workRow);
```

    8. 原文：

```js
      if (canStart) { uxPrimary.append(mkStart(uxPrimary)); uxPrimary.append(startDirTip()); }
      if (canAuto) uxPrimary.append(mkAutoRun());
```

  替换为：

```js
      if (canStart) { uxPrimary.append(mkStart(uxPrimary)); uxPrimary.append(startDirTip()); }
```

- Step 4：改用例（删 16 条、改写 8 条）。
  - 整条删除 16 条：按标题行整条删（从 `test("…"` 行到收尾的 `});` 行，连同随后的一个空行）。手工逐条删，或用下面的脚本（在 `<仓库>` 根目录跑；它只动 `test/client-render.test.mjs`，每个标题必须恰好命中一次）：

```bash
set -o pipefail
python3 - <<'PY'
import json, os
assert json.load(open("package.json"))["name"] == "dsh-l", "在仓库根目录跑"
p = "test/client-render.test.mjs"
lines = open(p, encoding="utf-8").read().split("\n")
TITLES = [
  "renderSessionsView：running 置顶 + 四类徽章 + 打开/另开动作 + 不在列表仅另开",
  "renderSessionsView：兜底行（锚行反解/反解失败/run 孤儿仅打开）与空态",
  "renderSessionsView：确认交付按钮仅 building/verifying 工作行出现，点击回调 onDeliver",
  "renderSessionsView：missing+building 行保留确认交付（候选级拍板语义，impl#O1 钉例）；交付失败行内呈现错误（impl#O2）",
  "kanban 分组列表化：列头/卡片信息集/推进/移至/空列引导（P0-1）",
  "sessionsView：行首六态状态点（P0-2b；DOM 断言住 client-render——sessions-view.test 无 document 桩）",
  "review 待我确认卡片增强：人话标题/三行解释/备注传参/动词化按钮（P0-3）",
  "review 模板未命中走 gateWaitGeneric 兜底；G3 卡人话标题+备注传参（P0-3）",
  "review/kanban 吞错就地呈现：rverr 与 kberr（P0-5c/rev-impl B1）",
  "review 等待时长行 + 最久优先排序（P1 小债 D）",
  "sessionsView 交付失败 chip 语义色统一（P1 小债 B）",
  "sessionsView P1-4：相对时间/unread/在途节点/终态折叠/onOpen 扩参",
  "review G2 staged 逐节点列表 + 类型标签（P2 Task 5）",
  "sessionsView 卡住检测警示 chip（P2 Task 6）",
  "自动执行确认条：四行事实（含执行目录路径）+ 确认调 runStart + 取消收起",
  "会话页另开：托管根下的工具目录（托管克隆）不给另开；本地检出给另开；同前缀非托管根不误判（评审 K21 I8）",
]
for title in TITLES:
    starts = [i for i, l in enumerate(lines) if l.startswith('test("' + title + '"')]
    assert len(starts) == 1, (title, len(starts))
    s = starts[0]
    e = next(j for j in range(s + 1, len(lines)) if lines[j] == "});")
    if e + 1 < len(lines) and lines[e + 1] == "":
        e += 1
    del lines[s:e + 1]
open(p, "w", encoding="utf-8").write("\n".join(lines))
print("deleted", len(TITLES))
PY
```

  - 改写 8 条（每处「原文」恰好一处）：
    1. 「rowActions 状态映射…」。原文：`test("rowActions 状态映射：待拍板=开工（issue 另有自动执行）；活跃行=打开会话唯一；重试态=开工", async () => {` → 替换为：`test("rowActions 状态映射：待拍板=开工；活跃行=打开会话唯一；重试态=开工（A-6：自动执行已删）", async () => {`；原文：`  assert.ok(btns.some((x) => x.includes(t("work.autoRun"))), "issue 行有自动执行（design-v2 §20 第 28 条）");` → 删除这一行；原文：`  assert.ok(!btns.some((x) => x.includes(t("work.autoRun"))), "重试态无自动执行");` → 删除这一行。
    2. 「过滤升级…」。原文：`test("过滤升级：type 计数 chips + stage 下拉 + strip 点击联动 + 清除含 stage（P1-3/P1-6/S4）", async () => {` → 替换为：`test("过滤升级：type 计数 chips + stage 下拉 + 清除含 stage（P1-3/P1-6/S4；A-6：顶部管线删，strip 联动随删）", async () => {`；原文（十条）：

```js
  // strip 点击联动（backlog chip → stage=inbox，同值再点取消）
  const backlogChip = find(shadow, (n) => typeof n.className === "string" && String(n.className).includes("stripchip") && n.textContent.includes(t("stages.backlog")))[0];
  assert.ok(backlogChip, "strip backlog 可点 chip 在场");
  backlogChip.onclick();
  await settle();
  assert.equal(rows().length, 1, "strip 联动 stage=inbox");
  assert.ok(String(find(shadow, (n) => typeof n.className === "string" && String(n.className).includes("stripchip"))[0].className).includes("is-active"), "active 态");
  find(shadow, (n) => typeof n.className === "string" && String(n.className).includes("stripchip"))[0].onclick();
  await settle();
  assert.equal(rows().length, 2, "同值再点取消");
```

  替换为：（删除这十条——它是本用例的收尾段，删到上一条断言 `assert.equal(rows().length, 2, "清除后全量");` 为止。）
    3. 「keynav 键位分派纯逻辑…」。原文：`test("keynav 键位分派纯逻辑：j/k 钳位/Enter/x/数字/?/typing 忽略/修饰键忽略/pd 仅消费（P1-1）", async () => {` → 替换为：`test("keynav 键位分派纯逻辑：j/k 钳位/Enter/x/?/typing 忽略/修饰键忽略/pd 仅消费；数字键不再消费（P1-1；A-6）", async () => {`；原文：`  const rowActions = []; const selects = []; const tabs = []; let helped = 0;` → 替换为：`  const rowActions = []; const selects = []; let helped = 0;`；原文：

```js
    getRowCount: () => 3, rowAction: (i) => rowActions.push(i), rowSelect: (i) => selects.push(i),
    tabSwitch: (i) => tabs.push(i), onHelp: () => { helped++; },
```

  替换为：

```js
    getRowCount: () => 3, rowAction: (i) => rowActions.push(i), rowSelect: (i) => selects.push(i), onHelp: () => { helped++; },
```

  原文：

```js
  handler(ev("3"));
  assert.deepEqual(tabs, [2], "数字 3 切第三视图");
```

  替换为：

```js
  const e4 = ev("3");
  handler(e4);
  assert.equal(e4.preventDefaultCalls, 0, "数字键不再消费（A-6：tabSwitch 已删）");
```

    4. 「motion token…」。原文：`test("motion token + reduced-motion 对账 + tab 指示条缺省退化（P1-8/S12）", async () => {` → 替换为：`test("motion token + reduced-motion 对账（P1-8/S12；A-6：tab 指示条随标签页删）", async () => {`；原文：

```js
  assert.ok(css.includes(".ssarchive summary{min-height:44px"), "ssarchive coarse 44px（B3/S7）");
  const indicator = find(shadow, (n) => typeof n.className === "string" && n.className === "tabindicator")[0];
  assert.ok(indicator, "tab 指示条元素在场");
  assert.equal(indicator.style.display, "none", "无 ResizeObserver/matchMedia 环境缺省静态退化（S12）");
```

  替换为：

```js
  assert.equal(css.includes("tabindicator"), false, "指示条样式随标签页删");
```

    5. 「rowActions：可开工行出「开工」…」。原文：`test("rowActions：可开工行出「开工」，issue 行另有「自动执行」，PR 行无；G1 放行与驳回按钮不再渲染", async () => {` → 替换为：`test("rowActions：可开工行出「开工」，PR 行也有，任何行都没有「自动执行」；G1 放行与驳回按钮不再渲染（A-6）", async () => {`；原文：`  assert.ok(issue.some((x) => x === t("work.autoRun")), "issue 有自动执行");` → 删除这一行；原文：`  assert.ok(!pr.some((x) => x === t("work.autoRun")), "PR 无自动执行（ADR-0003）");` → 删除这一行；原文：`  assert.ok(allBtns(mkCandidate("inbox")).every((x) => x !== t("work.startBtn") && x !== t("work.autoRun")), "未分诊无开工与自动执行");` → 替换为：

```js
  assert.ok(allBtns(mkCandidate("inbox")).every((x) => x !== t("work.startBtn")), "未分诊无开工");
  assert.equal([...issue, ...pr].some((x) => x === "自动执行"), false, "任何行都没有「自动执行」（键已删，按字面查）");
```

    6. 「另开的目录守卫…」。原文：`test("另开的目录守卫（评审 M9 / 第 5 轮，主人 2026-11-24 定：隐藏）：记住托管 → 行内无另开；会话页「不在列表」行无目录 → 无另开；startAnother(key, null) 不发起调用", async () => {` → 替换为：`test("另开的目录守卫（评审 M9 / 第 5 轮，主人 2026-11-24 定：隐藏）：记住托管 → 行内无另开；startAnother(key, null) 不发起调用（会话页部分随 A-6 删）", async () => {`；原文（十条）：

```js
  // 会话页「不在列表」行：无目录 → 无另开；有目录 → 有另开
  const { renderSessionsView } = await import("../src/client/components/sessionsView.mjs");
  const mkItem = (cwd) => ({ kind: "work", key: "o/r#issue#9", sessionId: "dsh-l:work-missing-" + String(cwd).length, runId: null, cwd, approvalPolicy: null, createdAt: 1, updatedAt: 1, candidate: { repo: "o/r", number: 9, title: "T9", stage: "building" } });
  const summaries = [{ id: "dsh-l:work-other", displayTitle: "x", running: false }];
  const root1 = new FakeElement("div");
  renderSessionsView(root1, { t, items: [mkItem(null)], summaries, onOpen: () => {}, onAnother: () => {} });
  assert.equal(find(root1, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent.includes(t("sessions.another"))).length, 0, "无目录的不在列表行无另开");
  const root2 = new FakeElement("div");
  renderSessionsView(root2, { t, items: [mkItem("/w/c")], summaries, onOpen: () => {}, onAnother: () => {} });
  assert.equal(find(root2, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent.includes(t("sessions.another"))).length, 1, "有目录的不在列表行有另开");
```

  替换为：（删除这十条——它是本用例的收尾段。）
    7. 「会话页「另开」失败…」。原文是一个连续段：从标题行 `test("会话页「另开」失败就地呈现原因；startAnother 把错误响应转成文案、成功返回 null（评审 K21 I15）", async () => {` 起，到 `  // 2) startAnother：错误响应 → 文案；成功 → null` 这一行止（共十二行；两行各恰好一处）。中间十行是 `renderSessionsView` 的导入、夹具、调用与「另开失败原因就地呈现」断言——整段删。

  替换为（只留一行新标题；后面的 startAnother 实现与两条断言原样保留）：

```js
test("startAnother 把错误响应转成文案、成功返回 null（评审 K21 I15；会话页随 A-6 删，钩子留作已记录的死代码）", async () => {
```
    8. 「workbench 清单改按「下一步谁动」分组…」。原文：`角标与页头计数只算前两组；五个旧标签页仍在；只有等你定的行走旧 rowActions（design-v2 §21 D2/D6/D25，A1 第一批）", async () => {` → 替换为：`侧栏角标只算前两组（页头跳转 chip 与五个旧标签页随 A-6 删）；只有等你定的行走旧 rowActions（design-v2 §21 D2/D6/D25，A1 第一批）", async () => {`；原文：

```js
  assert.equal(find(shadow, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("badge.pending").replace("{n}", "3")).length, 1, "页头计数同一口径");
  for (const label of [t("tabs.list"), t("tabs.board"), t("tabs.review"), t("tabs.sessions"), t("tabs.roles")]) {
    assert.ok(find(shadow, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === label).length >= 1, "旧标签页仍在：" + label);
  }
```

  替换为：

```js
  assert.equal(find(shadow, (n) => String(n.tagName).toUpperCase() === "BUTTON" && typeof n.textContent === "string" && n.textContent.startsWith("待确认")).length, 0, "页头不再有待确认跳转 chip（A-6）");
```

  - Run: `set -o pipefail; node --test test/client-render.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 88`、`ℹ pass 88`、`ℹ fail 0`。
- Step 5：真死键（评审 F-09：只删真死键；`review.*`、`sessions.*` 里被消费的是活键，留）。
  - 先盘点（只读；在 `<仓库>` 根目录跑）：字典里所有键 − 源码里静态消费的键 − 动态前缀整段 = 死键。

```bash
set -o pipefail
node --input-type=module -e '
const zh = (await import("./src/client/locale/zh-CN.mjs")).zhCN, en = (await import("./src/client/locale/en.mjs")).en;
const fs = await import("node:fs"), path = await import("node:path");
const flat = (o, p = "") => Object.entries(o).flatMap(([k, v]) => (v && typeof v === "object" ? flat(v, p + k + ".") : [p + k]));
const walk = (d) => fs.readdirSync(d).flatMap((f) => { const fp = path.join(d, f); return fs.statSync(fp).isDirectory() ? walk(fp) : f.endsWith(".mjs") ? [fp] : []; });
const consumed = new Set(), prefixes = new Set();
for (const f of walk("src")) { const s = fs.readFileSync(f, "utf8");
  for (const m of s.matchAll(/\(\s*["\x27]([A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z0-9_]+)*)["\x27]\s*[,)]/g)) consumed.add(m[1]);
  for (const m of s.matchAll(/\(\s*["\x27]([A-Za-z][A-Za-z0-9_.]*)["\x27]\s*\+/g)) prefixes.add(m[1].replace(/\.$/, "")); }
const dead = (d) => flat(d).filter((k) => !consumed.has(k) && ![...prefixes].some((p) => k.startsWith(p + ".")));
console.log(JSON.stringify({ zh: dead(zh), en: dead(en) }, null, 1));'
```

  - Expected（Step 3–4 之后、删键之前）：zh 与 en 两份清单相同，41 个键——本计划造成的 39 个（`stages.ingest/backlog/triage/feedback/build/verify/ship`、`emptyStates.kanbanCol`、`kanban.advance/moveMore`、`tabs.list/board/review/sessions/roles`、`sessions.title/badgeWork/badgeRun/badgeAuto/badgeRunning/deliver/deliverFailed/empty/ago/archive/stalled/stalledTitle`、`review.gates/release/failed/empty`、`kbd.digits`、`work.autoRun/autoConfirmTitle/autoFactMode/autoFactPath/autoFactSession/autoFactShip/autoGo`）加 HEAD 就有的 2 个（`triage.confidence`、`work.pickBrowseFailed`——不属本计划，不动）。`review.gateWait/gateWaitGeneric/gatePassEffect/gateRejectGeneric/passBtn/rejectBtn/waited/notePlaceholder/confirm` 与 `sessions.open/badgeMissing/badgeGone/another/anotherFailed` 不在清单里：它们是活键（放行卡与行内「另开会话」在用）。
  - 删这 39 个键（中英各 8 处；每处「原文」恰好一处）。`src/client/locale/zh-CN.mjs`：
    1. 原文：

```js
  stages: {
    ingest: "摄取",
    backlog: "清单",
    triage: "分诊",
    feedback: "反馈门",
    build: "构建",
    verify: "验证",
    ship: "交付",
  },
```

  替换为：（删除这九行。）
    2. 原文：`    kanbanCol: "此阶段暂无候选",` → 删除这一行。
    3. 原文：`  kanban: { advance: "推进", moveMore: "移至…" },` → 删除这一行。
    4. 原文：`  tabs: { list: "清单", board: "看板", review: "待我确认", sessions: "会话", roles: "角色" },` → 删除这一行。
    5. 原文：

```js
  sessions: {
    title: "会话",
    badgeWork: "开工", badgeRun: "执行", badgeAuto: "自动放行", badgeGone: "上游已关闭",
    badgeMissing: "不在会话列表", badgeRunning: "运行中",
    open: "打开", another: "另开会话", anotherFailed: "另开会话失败", deliver: "确认交付", deliverFailed: "确认交付失败",
    empty: "还没有 dsh-l 会话——展开清单里的候选点「开工」，或对 issue 点「自动执行」，会话会出现在这里。",
    ago: "{t} 前",
    archive: "已结束",
    stalled: "疑似卡住",
    stalledTitle: "运行超 15 分钟无更新",
  },
```

  替换为：

```js
  sessions: { badgeGone: "上游已关闭", badgeMissing: "不在会话列表", open: "打开", another: "另开会话", anotherFailed: "另开会话失败" },
```

    6. 原文（`review` 行开头一段）：`  review: { gates: "待你放行", release: "待发版确认", failed: "执行失败", confirm: "确认已发版", empty: "没有待确认事项", notePlaceholder:` → 替换为：`  review: { confirm: "确认已发版", notePlaceholder:`（这一行其余不动）。
    7. 原文（`kbd` 行一段）：`peek: "p：预览当前行", digits: "数字 1–5：切换视图", help:` → 替换为：`peek: "p：预览当前行", help:`。
    8. 原文：

```js
    autoRun: "自动执行",
    autoConfirmTitle: "确认自动执行",
    autoFactMode: "走哪条路：引擎跑完构建与验证，停在 G2 等你放行",
    autoFactPath: "在哪干活：执行目录 {dir}（从默认分支新起工作分支，不碰你的本地检出）",
    autoFactSession: "会话在哪：宿主侧栏的「DSH Loop Forge」分组",
    autoFactShip: "谁交付：G2 放行后自动推送并开 PR，记在来源候选上",
    autoGo: "确认执行",
```

  替换为：（删除这七行。）

  `src/client/locale/en.mjs` 同位 8 处：
    1. 原文：

```js
  stages: {
    ingest: "Ingest",
    backlog: "Backlog",
    triage: "Triage",
    feedback: "Feedback gate",
    build: "Build",
    verify: "Verify",
    ship: "Ship",
  },
```

  替换为：（删除这九行。）
    2. 原文：`    kanbanCol: "Nothing at this stage",` → 删除这一行。
    3. 原文：`  kanban: { advance: "Advance", moveMore: "Move to…" },` → 删除这一行。
    4. 原文：`  tabs: { list: "List", board: "Board", review: "Needs review", sessions: "Sessions", roles: "Roles" },` → 删除这一行。
    5. 原文：

```js
  sessions: {
    title: "Sessions",
    badgeWork: "Work", badgeRun: "Run", badgeAuto: "Auto-approve", badgeGone: "Upstream closed",
    badgeMissing: "Not in session list", badgeRunning: "Running",
    open: "Open", another: "Start another", anotherFailed: "Start another failed", deliver: "Confirm delivery", deliverFailed: "Deliver failed",
    empty: "No dsh-l sessions yet — expand a candidate in the list and choose \"Start work\", or \"Run automatically\" on an issue; the sessions show up here.",
    ago: "{t} ago",
    archive: "Finished",
    stalled: "Possibly stuck",
    stalledTitle: "No update for over 15 minutes",
  },
```

  替换为：

```js
  sessions: { badgeGone: "Upstream closed", badgeMissing: "Not in session list", open: "Open", another: "Start another", anotherFailed: "Start another failed" },
```

    6. 原文（`review` 行开头一段）：`  review: { gates: "Waiting for you", release: "Release pending", failed: "Failed", confirm: "Confirm released", empty: "Nothing waiting for you", notePlaceholder:` → 替换为：`  review: { confirm: "Confirm released", notePlaceholder:`。
    7. 原文（`kbd` 行一段）：`peek: "p: preview current row", digits: "Digits 1–5: switch views", help:` → 替换为：`peek: "p: preview current row", help:`。
    8. 原文：

```js
    autoRun: "Run automatically",
    autoConfirmTitle: "Confirm the automatic run",
    autoFactMode: "Path: the engine builds and verifies, then stops at G2 for your decision",
    autoFactPath: "Where: run directory {dir} (a new branch off the default branch; your local checkout is untouched)",
    autoFactSession: "Sessions: under the \"DSH Loop Forge\" group in the host sidebar",
    autoFactShip: "Who ships: after you pass G2, the engine pushes and opens the PR, recorded on this candidate",
    autoGo: "Confirm run",
```

  替换为：（删除这七行。）

  - 验证删的是真死键（不绿就不是死键，回退那一键）：
    - Run: `set -o pipefail; node --test test/i18n.test.mjs test/locale-parity.test.mjs test/design-lint.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
    - Expected: `ℹ tests 8`、`ℹ pass 8`、`ℹ fail 0`。
    - Run: 上面的盘点脚本 → Expected: zh、en 两份清单都只剩 `triage.confidence`、`work.pickBrowseFailed`。
    - Run: `set -o pipefail; npm test 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
    - Expected: `ℹ tests 449`、`ℹ pass 449`、`ℹ fail 0`（467 + 1 − 16 − 3）。
- 说明：`sessionsFeed` / `startAnother` 两个钩子保留（`index.mjs` 在 A2 不碰面内；会话页删后它们没有消费方，是已记录的死代码，各自用例留着）；`badge.pending` 是活键（`index.mjs` 的侧栏 label 在用），只删了页头那枚 chip；`.ssarchive` 样式随看板 CSS 段一起走。

### Task 6: 焦点与朗读区（A-7）+ rowActions 执行错误接人话（顺手件）

- 目标：展开区动作按钮带稳定导航键 `row-action:<key>:<i>`（分派层生成，重绘不变）；重绘后焦点回同一行标题（既有 P1-2 机制 + 稳定键）；朗读区 `role="status" aria-live="polite"` 常驻挂 `workSurface` 尾，每个动作读出各自的句子——播报在重绘**之后**，`reload:false` 的动作也播报；旧 `rowActions` 的执行错误 chip 接 `errorText`（K0 顺手件）。
- Files:
  - Modify: `src/client/components/nextRows.mjs`（共用件 `rowAct` 改签名 `go(fn, { reload, announce })`；新增共用件 `stampActionKeys`；`nextDetail` / `decorateNextRow` 渲染之后打键；14 处 `go()` 调用点传 `announce`（先放着 / 不做共用一处，按动词选句）；发版标记自己播报——六卡片函数本体不动）
  - Modify: `src/client/components/workbench.mjs`（`live` / `announce` 闭包；paint 挂朗读区；两处 ctx 传 `announce`）
  - Modify: `src/client/components/actions.mjs`（执行错误 chip 一处接 `errorText`）
  - Modify: `src/client/locale/zh-CN.mjs`、`en.mjs`（`announce.*` 12 键）
  - Test: `test/client-render.test.mjs`（+3）
- 接口契约:
  - Consumes: paint 既有的 navKey 焦点复位机制（P1-2：快照 `shadow.activeElement.dataset.navKey` → 新树同键元素 `focus()`）；paint 尾 `assignNavKeys` 的 `??=`（不覆盖已赋的稳定键）。
  - Produces: 朗读区常驻元素（`liveregion` 类）；workbench 闭包 `announce(msg)`；ctx 字段 `announce`；`go(fn, { reload = true, announce = null })`；导出 `stampActionKeys(rootEl, key)`；展开区 / 行上按钮 navKey 前缀 `row-action:<候选键>:`；词典 `announce.*`。
- **播报表**（16 行 ↔ 12 个键：14 处 `go()` 调用点——先放着 / 不做共用一处，按动词选句——加发版标记 1 处；表、词典、调用点一一对应，评审 F-12）：

| `go()` 调用点（nextRows.mjs） | reload | announce 键 | zh 文案 |
|---|---|---|---|
| 放行卡「放行（继续下游）」 | 重绘 | `announce.pass` | 已放行 |
| 放行卡「驳回（回退重跑）」 | 重绘 | `announce.reject` | 已驳回 |
| 放行卡「取消执行」 | 重绘 | `announce.cancel` | 已取消执行 |
| 上游已关闭卡「取消执行」 | 重绘 | `announce.cancel` | 已取消执行 |
| 失败区「重试该节点 <节点>」 | 重绘 | `announce.retry` | 已重试 |
| 失败区「取消执行」 | 重绘 | `announce.cancel` | 已取消执行 |
| 它在做「让它停下」 | 重绘 | `announce.cancel` | 已取消执行 |
| 你在做「交付了」 | 重绘 | `announce.deliver` | 已标记交付 |
| 你在做「不做了」 | 重绘 | `announce.drop` | 已定为不做 |
| 等你定「先放着」 | 不重绘 | `announce.hold` | 已先放着 |
| 等你定「撤销」 | 重绘 | `announce.undo` | 已撤销 |
| 等你定「为什么」里的「记下」 | 不重绘 | `announce.noted` | 记下了 |
| 等你定「不做」 | 不重绘 | `announce.drop` | 已定为不做 |
| 「更多」里「保存人工判断」 | 重绘 | `announce.override` | 已改判断 |
| 「开始 │ 它做完问我」 | 重绘 | `announce.done` | 已开工 |
| 做完了行上的「确认已发版」（不走 go，自己播报） | 重绘 | `announce.release` | 已确认发版 |

- Step 1（红）：`test/client-render.test.mjs` 末尾追加三条（夹具全在块内；第一条经 workbench 挂载，第二条直接调 `nextDetail` / `decorateNextRow`，第三条直接调 `hooks.rowActions`）：

```js

test("焦点与朗读区（design-v2 §21 补充 A-7）：朗读区常驻（aria-live=polite，整页恰一个）；焦点在行标题上重绘 → 新树的同键标题被 focus；展开区动作按钮带稳定导航键 row-action:<key>:<i>、重绘后不变；点「开始」后重绘完成、朗读区才写结果", async () => {
  const { mountWorkbench } = await import("../src/client/components/workbench.mjs");
  const calls = [];
  const credential = { configured: true, healthy: true, verifiedAt: null, rateLimitedUntil: null };
  const cand = (n, stage) => ({ key: `o/r#issue#${n}`, repo: "o/r", type: "issue", number: n, title: "T" + n, stage, triage: { validity: "high", urgency: "P1", action: "start", reason: "r" }, currentRunId: null, gates: {}, history: [], url: "https://github.com/o/r/issues/" + n });
  const apiStub = {
    state: async () => ({ auth: { account: "iasiv5", login: "iasiv5", credential }, watch: { repos: ["o/r"] }, snapshots: { lastIngestAt: null, perRepo: {} }, settings: { intervalMinutes: 0, autonomy: "ask" }, paths: { workspacesDir: "/w" }, candidates: [cand(1, "triaged")], runs: [], workflow: { templates: [] }, ingestLog: [] }),
    auth: async () => ({ gates: { ghInstalled: true, ghLogin: true, credentialOk: true }, viewerLogin: "iasiv5", credential }),
    workSessions: async () => ({ items: [] }),
    refresh: async () => ({ authenticated: true }),
    runStart: async (...args) => { calls.push(["runStart", ...args]); return { runId: "run-1" }; },
  };
  const settle = () => new Promise((r) => setTimeout(r, 8));
  const shadow = (() => { const s = new FakeElement("shadow"); s.host = new FakeElement("host"); return s; })();
  mountWorkbench(shadow, { getLang: () => "zh-CN", build: "t", deps: { api: apiStub } });
  await settle();
  // 朗读区常驻：role=status、aria-live=polite，整页恰一个
  const live = () => find(shadow, (n) => n.getAttribute?.("aria-live") === "polite");
  assert.equal(live().length, 1, "朗读区在场（aria-live=polite）");
  assert.equal(live()[0].getAttribute("role"), "status", "role=status");
  // 焦点在行标题上重绘 → 新树的同键标题被 focus（P1-2 恢复块 + 稳定键）
  const title = () => find(shadow, (n) => n.dataset.navKey === "row-title:o/r#issue#1")[0];
  const first = title();
  shadow.activeElement = first;   // 模拟焦点在行标题（真实 DOM 由 shadow.activeElement 提供）
  find(shadow, (n) => typeof n.className === "string" && n.className.split(/\s+/).includes("typechip"))[0].onclick();   // 任意一次重绘
  await settle();
  const second = title();
  assert.ok(second !== first && (second.focusCalls ?? 0) >= 1, "重绘后焦点回同一行标题（新树的同键元素被 focus）");
  // 展开：动作按钮带稳定导航键，序号从 0 起连续
  second.onclick();
  await settle();
  const detail = () => find(shadow, (n) => n.className === "detail")[0];
  const actionKeys = () => { const out = []; const walk = (n) => { for (const c of n.children ?? []) { if (typeof c.dataset?.navKey === "string" && c.dataset.navKey.startsWith("row-action:o/r#issue#1:")) out.push(c.dataset.navKey); walk(c); } }; walk(detail()); return out; };
  assert.ok(actionKeys().length >= 3, "动作按钮稳定导航键（row-action:<key>:<i>）：" + actionKeys().join(","));
  assert.deepEqual(actionKeys(), actionKeys().map((k, i) => "row-action:o/r#issue#1:" + i), "序号从 0 起连续");
  const before = actionKeys();
  find(shadow, (n) => typeof n.className === "string" && n.className.split(/\s+/).includes("typechip"))[0].onclick();   // 再重绘一次
  await settle();
  assert.deepEqual(actionKeys(), before, "重绘后导航键不变");
  // 点开始（它做完问我）→ run/start → 重绘之后朗读区才写结果
  assert.equal(live()[0].textContent, "", "动作前朗读区为空");
  find(detail(), (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === t("next.start.go"))[0].onclick();
  await settle();
  assert.deepEqual(calls, [["runStart", "o/r#issue#1", ""]], "它做完问我：点开始调 run/start");
  assert.equal(live()[0].textContent, t("announce.done"), "动作结果写入朗读区（重绘之后写，没被重绘抹掉）：" + live()[0].textContent);
});

test("朗读区逐动作（design-v2 §21 补充 A-7；D44）：每个动作读出各自的句子，播报在重绘之后；reload:false 的先放着 / 不做 / 记下也播报；三处「取消执行」都读同一句；发版标记自己也播报", async () => {
  const { nextDetail, decorateNextRow } = await import("../src/client/components/nextRows.mjs");
  const said = []; const order = [];
  const mkApi = (over = {}) => ({ runGate: async () => {}, runCancel: async () => {}, runRetry: async () => {}, workDeliver: async () => {}, workEnd: async () => {}, stage: async () => {}, override: async () => {}, runStart: async () => ({ runId: "r" }), putSettings: async () => {}, releaseConfirm: async () => {}, ...over });
  const mkView = () => ({ reload: async () => { order.push("reload"); } });
  const mkAnnounce = () => (m) => { order.push("announce:" + m); said.push(m); };
  const ctx = (api, extra = {}) => ({ t, lang: "zh-CN", api, runs: [], templates: [], nowMs: Date.now(), view: mkView(), announce: mkAnnounce(), settings: { autonomy: "ask" }, paths: {}, repos: [], startWork: async () => undefined, ...extra });
  const cand = (over = {}) => ({ key: "o/r#issue#1", repo: "o/r", type: "issue", number: 1, title: "T", stage: "building", triage: { validity: "high", urgency: "P1", action: "start", reason: "r" }, meta: { comments: 2 }, history: [], gates: {}, currentRunId: "run-1", url: "https://github.com/o/r/issues/1", ...over });
  const run = { id: "run-1", candidateKey: "o/r#issue#1", status: "waiting", waitingGate: "g2", waitingGateId: "G2", currentNodeIds: ["g2"], failedNodeIds: [], cancelledNodeIds: [], models: {}, templateId: "loop-v1", error: null, waitingSince: null, history: [], nodeStatuses: [], sessions: [] };
  const btn = (root, text) => find(root, (n) => String(n.tagName).toUpperCase() === "BUTTON" && n.textContent === text)[0];
  const render = (item, api = mkApi()) => { const d = new FakeElement("div"); nextDetail(d, item, ctx(api)); return d; };
  const wait = () => new Promise((r) => setTimeout(r, 8));
  const gate = { kind: "gate", candidate: cand(), run };
  // 放行卡：放行 / 驳回 / 取消执行 → 先 reload 再播报各自的句子
  btn(render(gate), t("review.passBtn")).onclick(); await wait();
  assert.deepEqual(order.splice(0), ["reload", "announce:" + t("announce.pass")], "放行：先重绘再播报");
  btn(render(gate), t("review.rejectBtn")).onclick(); await wait();
  assert.deepEqual(order.splice(0), ["reload", "announce:" + t("announce.reject")], "驳回");
  btn(render(gate), t("actions.cancelRun")).onclick(); await wait();
  assert.deepEqual(order.splice(0), ["reload", "announce:" + t("announce.cancel")], "放行卡的取消执行");
  // 上游已关闭的卡：只有取消执行，也读同一句
  btn(render({ kind: "gate", candidate: cand({ history: [{ at: "h1", event: "upstream-gone", detail: "" }] }), run }), t("actions.cancelRun")).onclick(); await wait();
  assert.deepEqual(order.splice(0), ["reload", "announce:" + t("announce.cancel")], "上游已关闭卡的取消执行");
  // 失败区：重试该节点
  btn(render({ kind: "failed", candidate: cand({ stage: "held" }), run: { ...run, status: "failed", failedNodeIds: ["verify"], error: "boom" } }), t("actions.retryRun") + " verify").onclick(); await wait();
  assert.deepEqual(order.splice(0), ["reload", "announce:" + t("announce.retry")], "重试该节点");
  // 在做：让它停下
  btn(render({ kind: "run", candidate: cand(), run: { ...run, status: "running", waitingGate: null, waitingGateId: null, currentNodeIds: [] } }), t("next.stop")).onclick(); await wait();
  assert.deepEqual(order.splice(0), ["reload", "announce:" + t("announce.cancel")], "让它停下");
  // 你在做：交付了 / 不做了
  const session = { kind: "session", candidate: cand({ work: { sessionId: "s1", cwd: "/w", createdAt: new Date().toISOString() } }), run: null };
  btn(render(session), t("next.deliver")).onclick(); await wait();
  assert.deepEqual(order.splice(0), ["reload", "announce:" + t("announce.deliver")], "交付了");
  btn(render(session), t("next.wontDo")).onclick(); await wait();
  assert.deepEqual(order.splice(0), ["reload", "announce:" + t("announce.drop")], "不做了");
  // 等你定：先放着 / 撤销 / 记下 / 不做 / 保存人工判断 / 开始
  const decide = { kind: "decide", candidate: cand({ stage: "triaged" }), run: null };
  let d = render(decide);
  btn(d, t("next.card.holdBtn")).onclick(); await wait();
  assert.deepEqual(order.splice(0), ["announce:" + t("announce.hold")], "先放着：reload:false 也播报");
  btn(d, t("next.card.noteWhy")).onclick(); await wait();
  assert.deepEqual(order.splice(0), ["announce:" + t("announce.noted")], "记下：reload:false 也播报");
  btn(d, t("next.card.undo")).onclick(); await wait();
  assert.deepEqual(order.splice(0), ["reload", "announce:" + t("announce.undo")], "撤销");
  btn(render(decide), t("next.card.dropBtn")).onclick(); await wait();
  assert.deepEqual(order.splice(0), ["announce:" + t("announce.drop")], "不做：reload:false 也播报");
  btn(render(decide), t("actions.override")).onclick(); await wait();
  assert.deepEqual(order.splice(0), ["reload", "announce:" + t("announce.override")], "保存人工判断");
  btn(render(decide), t("next.start.go")).onclick(); await wait();
  assert.deepEqual(order.splice(0), ["reload", "announce:" + t("announce.done")], "开始（它做完问我）");
  // 做完了行上的发版标记不走 go，自己也播报
  const row = new FakeElement("div");
  decorateNextRow(row, { kind: "done", candidate: cand({ stage: "shipped", currentRunId: null }), run: null }, { t, api: mkApi(), view: mkView(), announce: mkAnnounce(), nowMs: Date.now() });
  find(row, (n) => n.className === "nxrelease")[0].onclick(); await wait();
  assert.deepEqual(order.splice(0), ["reload", "announce:" + t("announce.release")], "确认已发版");
  assert.deepEqual([...new Set(said)].sort(), ["announce.pass", "announce.reject", "announce.cancel", "announce.retry", "announce.deliver", "announce.drop", "announce.hold", "announce.undo", "announce.noted", "announce.override", "announce.done", "announce.release"].map(t).sort(), "十二个句子都读到过");
});

test("rowActions 执行错误 chip 接人话（K0 留给界面的顺手件）：收录的码显示人话，未收录的保持原串", async () => {
  const { installActions } = await import("../src/client/components/actions.mjs");
  const hooks = installActions({ getLang: () => "zh-CN", openWorkSession: () => true, pickDirectory: null, sessionsFeed: () => [], deps: { api: {} } });
  const view = { reload: async () => {}, shadow: new FakeElement("shadow") };
  const mk = (error) => {
    hooks.strip(new FakeElement("div"), { t, state: { candidates: [], runs: [{ id: "run-1", candidateKey: "o/r#issue#1", status: "failed", waitingGate: null, waitingGateId: null, currentNodeIds: [], failedNodeIds: ["build"], cancelledNodeIds: [], models: {}, templateId: "loop-v1", error, waitingSince: null, history: [], nodeStatuses: [], sessions: [] }], workflow: { templates: [] }, settings: { workDirs: {} } } });
    const d = new FakeElement("div");
    hooks.rowActions(d, { ...mkCandidate("building"), currentRunId: "run-1" }, { t, view, lang: "zh-CN" });
    return find(d, (n) => n.className === "chip" && String(n.style.color).includes("color-mix"))[0];
  };
  assert.equal(mk("blocked-by-gate").textContent, t("errors.codes.blocked-by-gate"), "收录的码 → 人话");
  assert.equal(mk("weird-code").textContent, "weird-code", "未收录的码保持原串");
});
```

- Step 2：运行并确认失败。
  - Run: `set -o pipefail; node --test test/client-render.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 91`、`ℹ pass 88`、`ℹ fail 3`。红在三处：第一条红在「朗读区在场（aria-live=polite）」（朗读区还没有；焦点断言排在它后面，所以先红在这里——照实），第二条红在「放行：先重绘再播报」（`order` 只有 `reload`），第三条红在「收录的码 → 人话」。
- Step 3：实现。
  - `src/client/components/nextRows.mjs`，共 14 处替换（`rowAct` 签名 1、分派函数 2、调用点与发版标记 11；六卡片函数本体不动）：
    1. `rowAct` 改签名——播报放在重绘之后。原文：

```js
  return async (fn, { reload = true } = {}) => {   // reload:false 留给「结果就地一句」的动作（先放着、不做、记下）
    try {
      await fn();
      if (reload) await ctx.view.reload();
    } catch (e) {
```

  替换为：

```js
  // A-7（design-v2 §21 补充 D44）：announce 是结果句；播报放在重绘之后——重绘会重建朗读区，在 fn 里播会被抹掉。reload:false 的动作也播报。
  return async (fn, { reload = true, announce = null } = {}) => {   // reload:false 留给「结果就地一句」的动作（先放着、不做、记下）
    try {
      await fn();
      if (reload) await ctx.view.reload();
      if (announce) ctx.announce?.(announce);
    } catch (e) {
```

  （**不**在各动作的 `fn` 里写 `ctx.announce?.()`——那样播完立刻被 `rowAct` 的 `view.reload()` 重绘抹掉，评审 F-11。）
    2. 分派层两个函数的完整函数体（渲染之后打键，登记的渲染器与 `ctx.rowActions` 兜底两个分支都盖到；新增共用件 `stampActionKeys`）。原文：

```js
export function nextDetail(detail, item, ctx) {
  const render = DETAIL_RENDERERS[item.kind];
  if (render) return render(detail, item, ctx);
  if (ctx.rowActions) return ctx.rowActions(detail, item.candidate);
  return undefined;
}
```

  替换为：

```js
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
```

  原文：

```js
export function decorateNextRow(rowEl, item, ctx) {
  ROW_DECORATORS[item.kind]?.(rowEl, item, ctx);
}
```

  替换为：

```js
export function decorateNextRow(rowEl, item, ctx) {
  ROW_DECORATORS[item.kind]?.(rowEl, item, ctx);
  stampActionKeys(rowEl, item.candidate.key);   // A-7：行上的补充（发版标记）也打稳定键
}
```

  （workbench paint 尾部**不加任何遍历**，也不碰 `_parent`——真 DOM 没有这个属性；稳定键全在分派层生成。）
    3. 上游已关闭的卡「取消执行」。原文：`    only.append(btn(t("actions.cancelRun"), () => go(() => api.runCancel(r.id, "user"))));` → 替换为：`    only.append(btn(t("actions.cancelRun"), () => go(() => api.runCancel(r.id, "user"), { announce: t("announce.cancel") })));`
    4. 放行卡三个按钮。原文：

```js
    btn(t("review.passBtn"), () => go(() => api.runGate(r.id, r.waitingGate, "pass", note.value ?? ""))),
    btn(t("review.rejectBtn"), () => go(() => api.runGate(r.id, r.waitingGate, "reject", note.value ?? ""))),
    btn(t("actions.cancelRun"), () => go(() => api.runCancel(r.id, "user"))),
```

  替换为：

```js
    btn(t("review.passBtn"), () => go(() => api.runGate(r.id, r.waitingGate, "pass", note.value ?? ""), { announce: t("announce.pass") })),
    btn(t("review.rejectBtn"), () => go(() => api.runGate(r.id, r.waitingGate, "reject", note.value ?? ""), { announce: t("announce.reject") })),
    btn(t("actions.cancelRun"), () => go(() => api.runCancel(r.id, "user"), { announce: t("announce.cancel") })),
```

    5. 失败区。原文：

```js
  for (const nid of r.failedNodeIds ?? []) acts.append(btn(t("actions.retryRun") + " " + nid, () => go(() => api.runRetry(r.id, nid))));
  acts.append(btn(t("actions.cancelRun"), () => go(() => api.runCancel(r.id, "user"))));
```

  替换为：

```js
  for (const nid of r.failedNodeIds ?? []) acts.append(btn(t("actions.retryRun") + " " + nid, () => go(() => api.runRetry(r.id, nid), { announce: t("announce.retry") })));
  acts.append(btn(t("actions.cancelRun"), () => go(() => api.runCancel(r.id, "user"), { announce: t("announce.cancel") })));
```

    6. 它在做。原文：`  acts.append(btn(t("next.stop"), () => go(() => api.runCancel(r.id, "user"))));` → 替换为：`  acts.append(btn(t("next.stop"), () => go(() => api.runCancel(r.id, "user"), { announce: t("announce.cancel") })));`
    7. 你在做。原文：

```js
    btn(t("next.deliver"), () => go(() => api.workDeliver(c.key, ""))),
    btn(t("next.wontDo"), () => go(async () => { await api.workEnd(c.key); await api.stage(c.key, "held", ""); })),
```

  替换为：

```js
    btn(t("next.deliver"), () => go(() => api.workDeliver(c.key, ""), { announce: t("announce.deliver") })),
    btn(t("next.wontDo"), () => go(async () => { await api.workEnd(c.key); await api.stage(c.key, "held", ""); }, { announce: t("announce.drop") })),
```

    8. 等你定「先放着 / 不做」（同一个 `decideHere`，按动词选句）。原文：

```js
    [...outcome.children].filter((n) => String(n.tagName).toUpperCase() === "BUTTON").at(-1).focus();
  }, { reload: false });
```

  替换为：

```js
    [...outcome.children].filter((n) => String(n.tagName).toUpperCase() === "BUTTON").at(-1).focus();
  }, { reload: false, announce: verb === "hold" ? t("announce.hold") : t("announce.drop") });   // 先放着 / 不做各读各的句子
```

    9. 「撤销」。原文：`    outcome.append(btn(t("next.card.undo"), () => go(async () => { await api.stage(c.key, c.stage, ""); })));   // 撤销把阶段改回去` → 替换为：`    outcome.append(btn(t("next.card.undo"), () => go(async () => { await api.stage(c.key, c.stage, ""); }, { announce: t("announce.undo") })));   // 撤销把阶段改回去`
    10. 「记下」。原文：`      }, { reload: false })));` → 替换为：`      }, { reload: false, announce: t("announce.noted") })));`
    11. 「更多」里「保存人工判断」。原文：`  override.append(v, u, actSel, reasonInput, btn(t("actions.override"), () => go(() => api.override({ key: c.key, validity: v.value, urgency: u.value, action: actSel.value, reason: reasonInput.value, lang }))));` → 替换为：`  override.append(v, u, actSel, reasonInput, btn(t("actions.override"), () => go(() => api.override({ key: c.key, validity: v.value, urgency: u.value, action: actSel.value, reason: reasonInput.value, lang }), { announce: t("announce.override") })));`
    12. 「开始 │ 它做完问我」。原文：`    if (m === "ask") return go(async () => { await api.runStart(c.key, ""); await finish(m); });   // 建完执行重载` → 替换为：`    if (m === "ask") return go(async () => { await api.runStart(c.key, ""); await finish(m); }, { announce: t("announce.done") });   // 建完执行重载`
    13. 做完了行上的发版标记不走 `go`，重绘之后自己播报。原文：

```js
      await api.releaseConfirm(c.key, "");
      await view.reload();
```

  替换为：

```js
      await api.releaseConfirm(c.key, "");
      await view.reload();
      ctx.announce?.(ctx.t("announce.release"));
```

  - `src/client/components/workbench.mjs`，4 处：
    1. 闭包区。原文：`  let moreOpen = false;   // 「更多筛选」折叠的开合（D7）：paint 全量重建后保留` → 替换为：

```js
  let moreOpen = false;   // 「更多筛选」折叠的开合（D7）：paint 全量重建后保留
  let live = null;         // 朗读区（design-v2 §21 补充 A-7）：paint 重建，announce 经闭包写当前那一个
  const announce = (msg) => { if (live && msg) live.textContent = msg; };
```

    2. surface 组装（朗读区挂 surface 尾，**赋值给闭包 `live`** 而非局部 const——paint 重建后 announce 写当前那一个）。原文：`    surface.append(header, main);` → 替换为：

```js
    live = el("div", "liveregion");   // 重建后接回闭包引用：announce 永远写当前朗读区
    live.setAttribute("role", "status");
    live.setAttribute("aria-live", "polite");
    live.style.cssText = "position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)";
    surface.append(header, main, live);
```

    3. `nextDetail` 的 ctx 加 `announce`。原文：`          t, lang: getLang(), view, api: a, runs,` → 替换为：`          t, lang: getLang(), view, api: a, runs, announce,`
    4. `decorateNextRow` 的 ctx 加 `announce`。原文：`        decorate: (rowEl, item) => decorateNextRow(rowEl, item, { t, view, api: a, nowMs: Date.now() }),` → 替换为：`        decorate: (rowEl, item) => decorateNextRow(rowEl, item, { t, view, api: a, nowMs: Date.now(), announce }),`
  - `src/client/components/actions.mjs`：执行错误 chip。原文（一行中一段，恰好一处）：`err.textContent = runInfo.error; runRow.append(err); }` → 替换为：`err.textContent = errorText(runInfo.error, t) ?? runInfo.error; runRow.append(err); }`（`errorText` 已在 import 里）。
  - 词典（`settings2` 行之后各插一行；与上面的播报表一一对应）。`src/client/locale/zh-CN.mjs` 原文（文件尾两行）：

```js
rolesUnavailable: "角色页加载失败（不影响其它设置）" },
}
```

  替换为：

```js
rolesUnavailable: "角色页加载失败（不影响其它设置）" },
  announce: { done: "已开工", pass: "已放行", reject: "已驳回", cancel: "已取消执行", retry: "已重试", deliver: "已标记交付", hold: "已先放着", drop: "已定为不做", undo: "已撤销", noted: "记下了", override: "已改判断", release: "已确认发版" },
}
```

  `en.mjs` 原文（文件尾两行）：

```js
rolesUnavailable: "Roles failed to load (other settings unaffected)" },
}
```

  替换为：

```js
rolesUnavailable: "Roles failed to load (other settings unaffected)" },
  announce: { done: "Started", pass: "Approved", reject: "Rejected", cancel: "Run cancelled", retry: "Retried", deliver: "Marked as delivered", hold: "Shelved", drop: "Marked as won't do", undo: "Undone", noted: "Saved", override: "Judgment updated", release: "Release confirmed" },
}
```

- Step 4：运行并确认通过。
  - Run: `set -o pipefail; node --test test/client-render.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 91`、`ℹ pass 91`、`ℹ fail 0`。
  - Run: `set -o pipefail; node --test test/i18n.test.mjs test/locale-parity.test.mjs test/design-lint.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 8`、`ℹ pass 8`、`ℹ fail 0`。
  - Run: `set -o pipefail; npm test 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 452`、`ℹ pass 452`、`ℹ fail 0`。
- 说明：破坏性动作「焦点在按钮上才回车」由 keynav 现状保证——`Enter` / `Space` 只触发行标题的 `onclick`（展开 / 收起），按钮必须 Tab 到位再按回车才触发；「keynav 键位分派纯逻辑」用例里 `Enter` 只进 `rowAction`，这就是钉子，不改代码。数字键删后 Enter / Space / x / p / ? / Esc / j / k 保留。旧 `rowActions`（做完了 / 先不做的行的展开区还在用）自己的 `go` 不接 announce——那块的清理登记给 G/E。

### Task 7: 收口（构建、全量、检测器、指纹）

- 目标：重建 `lib/`、全量、检测器集合比对、构建指纹。
- Files:
  - Modify: `lib/client.js`、`lib/host.js`（`npm run build` 的产物，随源码同 commit 入库）
- 验证范围：构建退出码 0；全量 452；九文件检测器新增条目 0；两份产物同一指纹。
- 接口契约:
  - Consumes: Task 1–6 的全部产出。
  - Produces: 构建指纹（装机核验拿它比对）。
- Step 1：构建。
  - Run: `npm run build; echo "exit=$?"`
  - Expected: 输出 `wrote lib/host.js` 与 `wrote lib/client.js build=<12 位十六进制>`，最后一行 `exit=0`。
- Step 2：全量。
  - Run: `set -o pipefail; npm test 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
  - Expected: `ℹ tests 452`、`ℹ pass 452`、`ℹ fail 0`。
- Step 3：指纹与产物。
  - Run: `ID=$(grep -o 'dsh-l-build:[0-9a-f]*' lib/client.js | head -1 | cut -d: -f2); echo "$ID"; grep -c -F "$ID" lib/host.js`
  - Expected: 12 位十六进制（副本实测 `5b7fb6ccc357`——指纹是 `src/` 全部文件的 sha256 前 12 位，照文本回放得到的源码逐字节相同才会同值）；`1`。符号读数（`grep -c -F`，副本实测）：`nextGroups=3 nextCount=2 renderNextList=2 nextDetail=2 sayLine=2 startWork=6 renderDecideDetail=2 renderStartControl=2 upstreamGone=3 triageRemaining=2 batchMode=8 stampActionKeys=3 announce=22`。
- Step 4：检测器（基线 `BASE=` 本计划开工前的提交）。`<技能目录>` = impeccable 技能所在目录；`IMPECCABLE_BROWSER` 指向可用的 Chromium（沙箱内需 `--no-sandbox` 包装）：

```bash
set -o pipefail
IMPECCABLE=<技能目录>/impeccable/scripts/impeccable
BASE=<开工前最后一个提交>
export IMPECCABLE_BROWSER=<Chromium 可执行文件>
norm() { jq -r '.[] | "\(.antipattern)|\(.snippet // "")"' | sort; }
rm -rf .detector-old
for f in src/client/components/nextRows.mjs src/client/components/workbench.mjs src/client/components/candidateRow.mjs src/client/components/actions.mjs src/client/components/keynav.mjs src/client/logic.mjs src/client/locale/zh-CN.mjs src/client/locale/en.mjs lib/client.js; do
  mkdir -p ".detector-old/$(dirname "$f")"; git show "$BASE:$f" > ".detector-old/$f" 2>/dev/null || : > ".detector-old/$f"
  norm < <("$IMPECCABLE" detect --json "$f") > .detector-old/new.txt
  norm < <("$IMPECCABLE" detect --json ".detector-old/$f") > .detector-old/old.txt
  echo "$f 旧=$(wc -l < .detector-old/old.txt) 新=$(wc -l < .detector-old/new.txt) 新增条目=$(comm -13 .detector-old/old.txt .detector-old/new.txt | wc -l)"
done
rm -rf .detector-old
```

  - Expected: 九行每行「新增条目=0」。读数（副本实测，基线 `5490471`）：`nextRows.mjs / candidateRow.mjs / actions.mjs / keynav.mjs / logic.mjs / 两本词典` 旧 0 新 0；`workbench.mjs` 旧 11 新 11；`lib/client.js` 旧 12 新 12。
- 说明：提交划分（docs 独立）：`feat(client): A2 拆旧页与收尾——自动读、空状态、设置面板、批量、单视图、焦点与朗读区`（源码+测试+产物同 commit）＋ `docs(plans): A2 实施计划入库` ＋ `docs(design): §21 补充 A-6 落地注记`。

## 两批落地后的实机核验

时序：评审通过之后，重启须主人同意，`dshm_restart` 是当轮最后一个动作，核验放下一轮。先对指纹（health `build` = `lib/client.js` 尾注）再做：

1. **自动读（A-1）**：刷新（或一条新的 inbox 候选进来后刷新）→ 清单顶部出现「正在读 N 条…」→ 完成后候选进「等你定」且带一句人话；读不完有「再读 10 条」，点了再读一批；把 `/dsh-l/triage` 弄失败（或断网）→ 「它没读成，稍后再试」+「重试」，点重试再读；读的途中连点刷新不重复分诊。⚠️ K0 后分诊会话不带工具、此为首次无人值守触发：若分诊整批失败并带 `tools.restrict` / `cannot get property "tools"` 字样，停下报告，不回滚。无 inbox 样本记「未实测」。
2. **首句说明与空状态（A-2、A-3）**：全候选无分诊结论时清单顶部一句 D8；读过且清空时「都清完了」+ 刷新按钮；没选仓库时引导 + 从我的账号选；筛选为空时清除筛选。
3. **批量（A-4）与筛选（D7）**：首屏筛选条只有 type chips、仓库下拉和「更多筛选」；开「更多筛选」→ 阶段、紧急度两个下拉与「批量」开关都在里面；开批量 → 只等你定行出勾选框 → 勾两条 →「先放着所选」（备注 watch:<n>）→「退出批量」；x 键非批量无效、在等你看的行上无效。
4. **设置面板（A-5）**：页头「设置」→ 首屏放手三档回显 `settings.autonomy`、通知行（保存 / 测试）；高级折叠：目录表改/删（走 `/dsh-l/settings/workdir`）、保留天数、两枚模型下拉有目录、角色挂载。保存后 `GET /dsh-l/state` 的 settings 同值。
5. **单视图（A-6）**：无标签条/看板/待我确认/会话页/顶部管线；⌘K 面板无切页项；数字键无动作；Peek（p）与 ⌘K 保留。
6. **焦点与朗读区（A-7）**：Tab 走到某行标题 → 触发一次重绘动作 → 焦点回同一行标题；展开区里 Tab 走动作按钮，触发一次重绘后焦点还在同一按钮；点「开始」「先放着」「放行」后朗读区被读出（或 DOM 文本更新），该次动作自己的重绘之后仍在（之后再触发别的重绘——例如切一次筛选——朗读区会被重建清空，属预期）；破坏性动作 Tab 到按钮再 Enter 才触发。
7. **执行错误人话（顺手件）**：构造一条失败执行（或看存量），行内错误 chip 显示人话而非原码；无收录码显示原串兜底。

记录口径：有样本写看到了什么，没有的记「未实测」。

## 执行纪律

- 开始实现前先批判性复查整份计划；发现缺项、矛盾、命名不一致或验证命令无效，先修计划。
- 按任务顺序执行，不无声跳步、合并步或改变任务目标；每任务完成即跑其验证。
- 遇阻塞、重复失败或计划与仓库现实不符，立即停下说明，不猜。
- 任何一步全量计数低于前一步（删除任务的既定降幅除外），即停。
- 先立后破：Task 5（删除）排在 Task 1–4 之后；Task 3 设置面板先立（旧面板整体替换，无过渡双轨）。
- 替换类改动先 `grep -c -F` 核对「原文」恰好一处再改；真死键只在 Task 5 Step 5 删，删后 i18n / locale-parity / 全量必须仍绿——不绿就不是死键，回退那一键。
- 围栏里的「替换文」逐字应用；原文是不含换行的一行时，替换文块自带的末尾换行不与原行的换行叠成空行（评审机械回放器与本计划回放用的同一约定）。
- 重启与实机核验在评审通过后进行；`dshm_restart` 为当轮最后一个动作。

## 最终验证

- `npm run build` 退出码 0；两份产物同一指纹（副本实测 `5b7fb6ccc357`）。
- `set -o pipefail; npm test 2>&1 | grep -E "^ℹ (tests|pass|fail)"` → `ℹ tests 452`、`ℹ pass 452`、`ℹ fail 0`。
- 单文件终点逐个核对（副本实测）：client-render 91、logic 36、handlers 84、store 31、gate 8、engine 30、host-smoke 10、executor 18、workflows 12、triage 13、i18n 6、locale-parity 1、design-lint 1，其余与基线相同；sessions-view 文件删。
- 检测器（Task 7 Step 4 命令，BASE=5490471）九文件「新增条目=0」。
- `git status --short` 无未提交改动（本计划文件与落地注记的 docs 提交除外）。
- 修改摘要须列出：提交 sha、新增词典键清单（read 4 / intro 1 / emptyStates 3 / settings2 18 / batch2 4 / filters.more 1 / announce 12）、删除的文件（4 个组件 + sessions-view 测试文件）与用例数（client-render 删 16）、删除的真死键（39）、`settings.autonomy` 面板、`POST /dsh-l/settings/workdir`。
plan-sha256: 34a7bd3801c60053db40bc77f1c1c4bb43a6e77b4db6194feb09e298a3996b98

## 审阅 Checkpoint

- 计划正文结束后请求审阅；审阅通过前不进入实现。
- 执行方是普通编码 agent 或人工执行者。
