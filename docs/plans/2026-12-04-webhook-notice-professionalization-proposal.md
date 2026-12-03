# dsh-l webhook 通知专业化方案 v2（三方 PM 评审 + grill 定稿，2026-12-04）

> 状态：**已定稿，随实施计划落地**（`docs/plans/2026-12-04-webhook-notice-tier-implementation-plan.md`）。
> 评审过程存档：`.dsh-research/notice-pm-panel/`（本机 scratch，不入库）——`00-context-pack.md`（上下文包）、`01/02/03-proposal-*.md`（三方独立提案）、`04-crossreview-*.md`（交叉评审）。
> v2 修订：烤入 2026-12-04 /grill-with-docs 两轮 14 项裁定（见 §7），凡与 v1 冲突处以本版为准。

## 1. 背景与诉求

主人实录：飞书群连续三条一模一样的红卡——header「它没做成」，正文「它看完说：不用改」＋「查看 issue」链接。原话：「太过口语化的表达，并且信息也非常不全，会让收到信息的人类不晓得是什么意思」。要求像成熟专业的优质产品；并追加执念条款：**卡片里凡用户能一键直达的超链接，有就要发出来**——这是卡片形式存在的理由。

## 2. 现状与代码事实（已核证）

- 发卡模块 `src/feishu.mjs`：仅两种事件（§23 D42 修订）——`review-ready`（蓝卡）/ `it-failed`（红卡，header 只有「它没做成」，`evt.title` 已在载荷但渲染时被丢弃，feishu.mjs:73）；body = 原因一句话 + issue 链接。
- emit 载荷现状：`{ type, key, reason, title, url, prNumber?, prUrl? }`（runner.mjs 发射点）；引擎作用域还有：repo 全名、issue 编号、分支名、修复轮次、CI 失败日志（run.ci.log 已落库）、run id。
- `getCheckRuns`（github.mjs:106）failure 分支现只回 `{state:"failure"}`——响应里的 check-run `html_url`（失败 job 页）同响应可白拿。
- `fetchFailLog`（runner.mjs:143）已在抓失败步骤日志（`gh run view --log-failed`，截 8000 字）。
- `MAX_ROUNDS = 3`；`candidate-gone` 走 store 补丁**不 emit**（runner.mjs:348），`recover()` 亦不 emit——这两类原因根本到不了 webhook；`session-exists` 经归码表（codes.mjs:27）→ failRun → emit，**会**发红卡。
- 守卫约束：`NOTICE_REASON_TEXT` 键集 ⊆ client `errors.codes` 键集（feishu.test:40）；i18n 测试有固定键清单。**只换文案值、不动键 ⇒ 守卫全绿，零迁移**。
- 「它」是产品刻意的拟人声线（侧栏语境有先行词）；飞书通知脱离该语境后指代失效——**界面内文案不动，只专业化 webhook 面**。

## 3. 评审过程与收敛方式

微信系（服务通知/模板消息）、Apple iOS 系（HIG 通知）、开发者告警系（GitHub Actions/PagerDuty）三位 PM 独立提案 → 互读对方提案交叉裁定 → 召集人依代码事实仲裁三处残留分歧（no-changes 归绿卡、标题不进 header、未开工/未执行双双静默），再经 /grill-with-docs 两轮 14 项主人裁定收口（§7）。

## 4. 终稿方案

### 4.1 设计原则（7 条）

1. **红卡纯度**：红 = 100% 需人行动；正常结论永不配红——全案第一优先级。
2. **通知自含**：禁悬空指代（「它/看完说/先停了等你」全废），主语用具体名词；每条卡自含「仓库＋编号＋标题」任务三要素。
3. **颜色即语义**：蓝=产出就绪 / 绿=正常完成 / 黄=暂停·回工作台可自助 / 红=终止·需行动 / 深红(carmine)=系统级停摆；标题词与颜色同义互证。灰档弃用（无消费者）。
4. **归因三要素进卡**：哪条任务、死在哪个阶段、错误摘要（CI 类带失败首行 ≤160 字，脱敏）。
5. **每卡必有下一步**，且必须是接收者**当下可执行**的动作（≤14 字动词短语）；当下做不到的侧栏动作如实前缀「回工作台后：」（Q1）——宿主重启打断发生在主人不在场时，静默＝任务悬置没人知道。
6. **三层各归其位**：header 答三问（哪个仓/什么性质/要不要动手）；body 承载事实与行动；note 承载机器元数据，丢失不影响任何决策。
7. **仅终态发卡**：中间轮、排队心跳静默；每任务一张。

### 4.2 通知档与发卡纪律

| 通知档 | header 色 | reason | 语义 |
|---|---|---|---|
| 就绪 | blue | review-ready | 草稿 PR 等你审阅 |
| 无需改动 | green | no-changes | 正常完成的空结果，终态正面回音 |
| 执行暂停 | yellow | tools-restrict / ci-error / agent-interrupted | 单任务可恢复（回工作台），不入红预算 |
| 执行失败 | red | cmd-timeout / agent-timeout / world-contract / git-push-nonff / pr-create / push-guard / ci-exhausted / runner-error / model-context-overflow / model-no-reply | 任务级失败，需行动 |
| 系统停摆 | **carmine（深红）** | credentials-service / model-quota / model-rate-limited(耗尽版) / model-login-required | 流水线全面停摆（Q3-R2：与任务红同族、深浅区分影响面） |
| 静默 | — | session-exists / candidate-gone | 键保留满足守卫，发卡层返回 null（Q7：candidate-gone 现状即不发；session-exists 侧栏已即时反馈） |

纪律：系统级同因 24h 内 ≤1 条（键 = reason，**内存 Map**，重启失忆可接受——Q7-R2）；限流自动重试成功不发；**健康预算 0–2 红/天；红＋黄合计 ≥5/天视为环境故障信号**（仅文档口径，跑两周校准阈值，不接自动停机——Q9）；**恢复通知不发**（无自动续跑，充值/重登录动作本身发生在恢复后——Q10）。

### 4.3 卡片模板

- header：`{定性词} · {仓库短名} #{issue 号}`（≤24 字；短名 = 全名去 `iasiv5/` 前缀；**# 恒为 issue 号**，PR 号只出现在链接标签——Q5；它做仅 issue 候选，kind 字段取消）。系统级卡 header 无任务段：`系统提示 · {短语}`。
- body：任务标题加粗首行 → 结论句 → 下一步句；ci-exhausted 加「失败首行」行。
- **链接行**：有则必发、≤3 个、直达落点纪律见 §4.5。
- note：全名 · 分支 · run 短码（world-contract/runner-error/model-no-reply 三卡带全 id 供回报）· 第 r/3 轮 · 时间（MM-DD HH:mm）；系统级 note = 影响全部仓库 · 同因 24h 内仅此一条。
- **蓝卡三分支**（Q4）：按到达方式分正文——CI 通过 / 该仓没有 CI（「改动未经验证」）/ CI 等待超时（「草稿先开」）；定性词都仍叫「PR 就绪」；emit 增 `verify: ok/none/timeout`。

```
┌ header（蓝）dsh-skins · PR 就绪 #12
│ **修复 quota 胶囊暗色模式对比度不足**
│ 自动修复 2 轮后 CI 通过，草稿 PR 已创建，等你审阅合并。
│ [打开 PR #45](prUrl) · [查看 issue](url)
│ note: iasiv5/dsh-skins · work-issue-12 · run 8f3a · 12-04 09:12
└

┌ header（红）dsh-obmc-web · 执行失败 #37
│ **升级 node-fetch 至 3.x 并修复类型报错**
│ CI 自动修复 3 轮仍未通过，已停止；分支保留，待你决策。
│ 失败首行：TypeError: Cannot read properties of undefined (reading 'map')
│ 下一步：查看 run 日志，必要时接手。
│ [查看 issue](url) · [CI 失败日志](ciUrl) · [查看分支](branchUrl)
│ note: iasiv5/dsh-obmc-web · work-issue-37 · run c21d · 第 3/3 轮 · 12-04 09:12
└

┌ header（绿）dsh-m · 无需改动 #58
│ **文档中 config.example 路径有误**
│ 审查完成：现有实现已满足要求，未改动，未创建 PR。
│ 下一步：若不符预期，补充 issue 说明后重开。
│ [查看 issue](url)
│ note: iasiv5/dsh-m · work-issue-58 · run 5e01 · 12-04 09:12
└

┌ header（黄）dsh-surf · 执行暂停 #21
│ **优化 Surf 镜像源的抓取节奏**
│ 宿主重启打断了执行，可从断点继续。
│ 回工作台后：在侧栏点「继续」恢复。
│ [查看 issue](url)
│ note: iasiv5/dsh-surf · work-issue-21 · run 77aa · 12-04 09:12
└

┌ header（carmine）系统提示 · 模型额度已用尽
│ 恢复前新任务无法开工，进行中任务已暂停。
│ 下一步：充值或切换模型后重开。
│ note: 影响全部仓库 · 同因 24 小时内仅此一条 · 12-04 09:12
└
```

### 4.4 20 条 reason 终稿表（键不变，只换值）

| reason | 档 | zh-CN（结论＋下一步） |
|---|---|---|
| credentials-service | 红·系统 | 凭据服务不可用，同批任务未能启动，恢复后请重新开工。下一步：检查 DSH 凭据服务。 |
| cmd-timeout | 红 | 一条命令超出时限，执行已终止。下一步：查 run 日志，必要时放宽超时。 |
| agent-timeout | 红 | 执行超时无进展，已停止。下一步：查 run 日志确认卡点。 |
| tools-restrict | 黄 | 工具权限受限，执行已暂停。回工作台后：在插件设置放行后重跑。 |
| session-exists | 静默 | （键保留；开工时侧栏即时反馈，webhook 不发卡） |
| world-contract | 红 | 内部状态异常，疑似缺陷。下一步：附通知底部 run id 反馈。 |
| git-push-nonff | 红 | 推送被拒：远端分支已有新提交，代码未丢失。下一步：rebase 后重推。 |
| no-changes | 绿 | 审查完成：现有实现已满足要求，未改动，未创建 PR。下一步：若不符预期，补充 issue 说明后重开。 |
| pr-create | 红 | 分支已推送，创建草稿 PR 失败，代码未丢失。下一步：从链接一键开 PR，或重试。 |
| push-guard | 红 | 推送被安全护栏拦截，提交未上远端。下一步：确认改动范围后重跑。 |
| ci-error | 黄 | CI 状态查询失败，验证结果未确认，已停止。回工作台后：在侧栏重试验证。 |
| ci-exhausted | 红 | CI 自动修复 3 轮仍未通过，已停止；分支保留，待你决策。下一步：查看 run 日志，必要时接手。 |
| runner-error | 红 | 执行环境出错，已停止。下一步：查 run 日志；重复出现附底部 run id 反馈。 |
| agent-interrupted | 黄 | 执行被中断，可从断点继续。回工作台后：在侧栏点「继续」恢复。 |
| candidate-gone | 静默 | （键保留；现状即不 emit，维持不发） |
| model-quota | 红·系统 | 模型额度已用尽，恢复前新任务无法开工，进行中任务已暂停。下一步：充值或切换模型后重开。 |
| model-rate-limited | 红·系统 | 模型限流，自动重试仍失败，任务已暂停。下一步：稍后在侧栏重跑。（自动重试成功则不发） |
| model-login-required | 红·系统 | 模型登录已过期，恢复前新任务无法开工，进行中任务已暂停。下一步：去 DSH 模型设置重新登录。 |
| model-context-overflow | 红 | 内容超出模型上下文上限，未完成。下一步：精简 issue 后重开。 |
| model-no-reply | 红 | 模型中途停止响应，输出不完整。下一步：直接重跑；重复出现附底部 run id。 |

- **跨面定性注记（Q2）**：no-changes 通知面=完成告知（绿），工作台/store 面=failed 可再驱动（三按钮本来就成立）——两个问题都真实，GLOSSARY「待我确认」词条加注记，不改工作台。
- **run id 条件**：world-contract / runner-error / model-no-reply 三卡 note 必带全 id（下一步引用它），其余带短码。
- **errLine 口径（Q3）**：取 `--log-failed` 输出首条非空错误行，正则屏蔽 `ghp_*`/`github_pat_*`/`Bearer *` 凭据形态后截 160 字。
- **generic 兜底**（未收录 reason）：「任务异常终止，原因记在 run 日志」。
- **en**：全量 20 条进 `NOTICE_REASON_TEXT.en`（Q8-R2，D46 纪律不留半截）；header 定性词 PR ready / No changes needed / Run paused / Verification paused / Run failed / System notice。

### 4.5 链接行纪律（主人条款：凡有链接，一律发出来）

**原则**：卡片形式存在的理由就是纯文本发不了链接矩阵。凡引擎手里已有、或可由已有字段派生的 GitHub 可达链接，一律进链接行；每个链接用动词短语做标签，直达落点 = 离「下一步要做的那件事」最近的一页。顺序：任务标识（查看 issue）在先，动作直达链接随后；**每卡 ≤3 个**。

| 事件档 | 链接行（有则必发） | 直达落点 |
|---|---|---|
| 蓝 · PR 就绪 | [打开 PR #n] · [查看 issue] | PR 页即审阅现场 |
| 绿 · 无需改动 | [查看 issue] | 有异议回 issue 补说明 |
| 红 · ci-exhausted | [查看 issue] · [CI 失败日志] · [查看分支] | **job 级直达**（check-run `html_url`，getCheckRuns 同响应捕获——Q3）；分支页证明「代码没丢」 |
| 黄 · ci-error | [查看 issue]（+ [CI 页面]，仅当 ciUrl 在场） | 查询失败时通常无 URL，不造无意义链接 |
| 红 · pr-create | [查看 issue] · [开 PR 表单] · [查看分支] | `compare/{base}...{branch}?expand=1` 一键落建 PR 表单 |
| 红 · git-push-nonff | [查看 issue] · [查看分支] | 分支树页，rebase 前先看远端 |
| 红 · 其余 | [查看 issue] | 本地未推送或无 GitHub 面，不造无意义链接 |
| 红·系统 | 无链接行 | 无任务对象；DSH 模型设置无独立 URL |
| 静默 | 不发卡 | — |

**「凡有必发」的口径（Q6）**：**独立信息面**的链接必发；同面冗余（commit ⊆ 分支页一跳可达）不算违背执念——ci-exhausted 手里 4 个链接只发 3 个，commit 不单列。

**链接来源**：issue/prUrl 现状已有；`branchUrl`/`compareUrl` 由 repo＋branch＋base（getRepoFacts defaultBranch）在 **format 层派生**，零 emit 成本；`ciUrl` 由 getCheckRuns failure 分支带出失败 check-run 的 `html_url`（同响应白拿），随 run.ci 落库。

**已知边界**：DSH 侧栏无独立 URL 路由（PRODUCT.md），「在侧栏继续/接手」无法一键直达——链接行只覆盖 GitHub 面（v3「IM 双向拍板」roadmap 边界，本轮不伪造）。**可选视觉升级**：飞书 URL button（无回调也可用）可把主链接升级为按钮——本轮用 markdown 链接行基线，按钮留实施计划外观察项。

### 4.6 事件字段增补（runner emit）

- **必须加**：`repo`（全名，短名渲染层派生）、`number`（issue 号）、`branch`、`rounds`、`verify`（ok/none/timeout，仅 review-ready）、`errLine`（仅 ci-exhausted，§4.4 口径）、`ciUrl`（失败 job 直达，§4.5）、`base`（仅 pr-create，defaultBranch）、`ts`、`runId`。`branchUrl`/`compareUrl` 派生不占 emit；`kind` 字段取消（Q5）。
- **明确不加**：全量日志/diff/耗时、@提及、进度/排队事件、通知偏好配置面板、多渠道 fallback。

### 4.7 明确不做清单

不做交互按钮/回调（本轮 markdown 链接行基线）；不做通知聚合/日报；不做 20 种专属卡面（一套模板 × 通知档 × 文案映射）；不做 emoji/头图/签名行；不做逐轮修复进度推送；不反向机器腔（`ERROR: WORKFLOW_FAILED`）；**界面内文案不动**（workbench 的「它」声线在侧栏语境成立）；测试卡升级为新版样例蓝卡（Q2-R2：所见即所得，配置完即可预览新形态）。

## 5. 落地映射

1. `src/feishu.mjs`（渲染层主改）：`NOTICE_TIER` 映射 + `NOTICE_CARDS` 双语全量表（键不变全换值，`NOTICE_REASON_TEXT` 改为派生视图保住键集守卫）+ `formatNotice` 重写（silent→null、分档选色、任务三要素、下一步、链接行派生、errLine 脱敏、note）+ `dedupeSystemNotice` 纯函数 + `testSend` 样例蓝卡。
2. `src/loop/runner.mjs`：emit 点补字段（repo/number/branch/runId/ts；review-ready 两点加 verify；ci-exhausted 加 errLine+ciUrl；pr-create 路径加 base）；ci patch 落 `url`。
3. `src/github.mjs`：getCheckRuns failure 分支带出失败 check-run `html_url`。
4. `src/host.mjs`：emit 接线加系统级 24h 内存去重（`dedupeSystemNotice`）。
5. 测试：feishu.test 重写/扩（分档、静默、链接行、脱敏、verify 三分支、note、dedupe、样例卡、en 全量键数）；runner.test 扩 emit 字段断言；`npm run build` 后按指纹纪律提交 lib/host.js（client 图不含 feishu，lib/client.js 不动）。
6. 守卫零改动：键集 ⊆ client errors.codes（feishu.test:40）与 i18n 键清单都不动。

## 6. 预期效果（前后对比）

改前：三条一模一样的「它没做成／它看完说：不用改／查看 issue」，分不清哪条任务、哪个仓库、是失败还是正常结论。
改后：一瞥定档（颜色＋定性词），两瞥定位（短名 #issue 号 → 标题），三瞥行动（下一步动词短语＋一键直达链接行）；红卡从此可信——收到即需要你，绿卡完成回音，黄卡可缓，系统级停摆深红且 24h 只提醒一次。

## 7. grill 定稿记录（2026-12-04 /grill-with-docs，两轮 14 项全按推荐）

R1：①黄卡保留、文案如实「回工作台后：」（打断发生在主人不在场，静默=悬置没人知道）②no-changes 跨面差异接受+GLOSSARY 注记，不改工作台 ③ciUrl job 级直达、errLine 取 --log-failed 首条错误行+凭据正则脱敏 ④蓝卡按到达方式分三份正文+verify 字段 ⑤header # 恒 issue 号、kind 取消 ⑥「凡有必发」=独立信息面必发、commit 不单列、上限 3 ⑦去重内存 Map、重启失忆可接受 ⑧en 全量 20 条 ⑨≥5 红/天仅文档口径两周校准、不接自动停机 ⑩恢复通知不发。
R2：①文档词典计划代码一次走完 ②测试卡升级新版样例蓝卡 ③系统级 carmine 深红 ④术语定名：通知档（Notice Tier）/链接行（Link Line）/静默键（Silent Key），GLOSSARY 沉淀。
