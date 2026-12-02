# PR 就是闸：一道人工放行点替换三道闸门

dsh-l v2 的第一原则是「三道闸门（G1 开工前 / G2 交付前 / G3 发版前）永远人工放行」。2026-12-01 的三周实证（store.json，11-12 → 12-01）把它们逐条对回现实：G1 就是「开始」按钮本身，一个只为自己存在的闸；G2 从未被真实放行过——「做完问我」4 次 0 交付，三次死在 build 节点的前两个工具调用上（K0 闸门把 `working_directory` / `terminal_open` 当越狱、被拦一次全停），一次到 G2 后被主人搁置两天取消；G3 是什么都不记的点击（19 条 `release` 全 null）。唯一的 `shipped`（dsh-m#86）是「我来做」+ 点「交付了」写出来的，GitHub 上 issue 至今 OPEN、没有 PR。同一天同一时刻的对照：13:26 自动执行被拦，13:27 主人「我来做」接手，13:31 交付——人开车五分钟。据此 /grill-with-docs（Linus 式判决 + 主人 Q1–Q12 全按推荐）拍板：**PR 是唯一的人工放行点。**

## Considered Options

- 保留三道闸、修好环（补放行表、任务包带正文、G2 保留三问卡）：给一个从未交付过的环继续加治理。三问卡（改了什么 / 怎么验的 / 自己看一眼）复刻的正是 GitHub PR 页已经有的东西；单人团队的三道闸是官僚。
- 两道闸（G2 卡 + G3）：半吊子——G2 卡仍是 GitHub 的复制品。
- 把 G2 做成 in-app 的「转正式 / 关 PR」按钮组：保住「不离开 DSH」的便利，但把评审与放行拆在两处，主人要在两边各看一遍。
- PR 就是闸（选定）：它做完了只开草稿 PR；「看」= 去 GitHub 看 PR，「可以」= 在 GitHub 转 ready for review，「不要了」= 在 GitHub 关 PR 删分支；合并与发版永远人工，GitHub 本来就是闸。

## Consequences

- PRODUCT.md：Principles 第一条、Capabilities 第一条改为「一道闸：PR」；Success criteria 换成 v2——唯一证明 = 真 issue 无人值守产出可合的草稿 PR。GLOSSARY「闸门」「开工」「交付」「待我确认」「档位」同步。
- 「做完问我」撤下，直到它在 GitHub 上产出一个 PR（没做出来的档位不显示，沿用 D22）；档位选择器随之收起。
- 「交付了」按钮删除；`shipped` 当且仅当 `delivery.pr.url` 存在且 `gh pr view` 确认。无 PR 的 shipped 经 store 迁移回滚为「等你定」并留痕。
- §21 D25 / D27 / D28 / D29（等你看的放行卡三问、草稿档按钮）由一行「等你看：PR #n · CI ✓」+ 链接顶替；D26（失败卡三按钮）保留——失败仍然需要一个家。
- G（只改不跑）的骨架压成三步直线：固定程序克隆建分支 → agent 只拿文件工具改 → 固定程序 commit / push / 开草稿 PR / 读 CI。前置 G-1：prompt 带 issue 正文全文。被拦一次全停（D63 止血口径）随 G 退役。
- 旧引擎（角色注册表与 CRUD、devflow-lite、DAG 调度器、loop-v1、任务包 v2、命令闸门）随 G 落地一笔删，冻结期不动。
- 细则见 docs/design-v2.md §22。
