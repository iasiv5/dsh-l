# dsh-l（DSH Loop Forge）

单人交付工作台侧栏插件：GitHub issue/PR 分诊 + 三道人工闸门 + 轻工作流引擎。开始前读：

1. `PRODUCT.md`（产品契约）→ `DESIGN.md`（瓷面设计纪律 + Do/Don't）→ `GLOSSARY.md`（领域词汇）
2. 领域细节：`docs/design.md`（v1 冻结）· `docs/design-v2.md`（v2 现行）· `docs/plans/`（P0–P2 升级计划 = 实施判例库，含对抗评审修订）
3. 评审时读 `CODING_STANDARDS.md`（Shadow DOM 事件重定向 / 注入句柄命名两条判例规则）

仓约：零运行时依赖（devDeps 仅 esbuild）；UI 改动先 `npm run build` 再全量 `npm test`；提交前显式退出码双 0；`lib/` 构建产物随源码入库（build 后提交 `git status` 显示变动的那一件，见指纹纪律）。pre-commit 钩子跑全量测试（hooksPath 已配 `.githooks`，换机 clone 后重跑 `git config core.hooksPath .githooks`）。
- 计划纪律（2026-12-03 对抗评审共识）：实施计划单一主题、每任务带红绿验证（范本 `docs/plans/2026-12-02-runner-recovery-implementation-plan.md`），行数不设硬上限，一律经 writing-plans 产出；治理冻结——第一张草稿 PR 被合并前不新增治理文档与 ADR。
- 归码纪律（评审 N5 教训）：`src/loop/codes.mjs` 归码表改动必须附一条**真 promisify(execFile) 进程形态**的用例——测试桩 throw 不带 `code`，会掩盖「非零退出 code 是数字」这类生产形态（2026-12-03 P0 评审实录：桩全绿、生产 `run.error=1`）。
- 指纹纪律（06743e6 起，每件独立）：esbuild 指纹按各件真实输入集独立计算——**任何 src 改动后 `npm run build`，提交 `git status` 显示变动的那一件 lib**；client-only 改动只动 lib/client.js（feishu 已不 import locale，host 图不含 src/client）。漏提由 CI「build 后 `git diff --exit-code lib/`」拦截（ci.yml）。「两件必须同 commit」是 06743e6 之前的旧规则，已废除。
