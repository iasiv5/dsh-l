import { readFileSync, writeFileSync, renameSync, mkdirSync, existsSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { dirname, join } from "node:path";

export const DEFAULT_WATCH_REPOS = [
  "iasiv5/dsh-skins", "iasiv5/dsh-quota-watch", "iasiv5/dsh-stock-kanban",
  "iasiv5/dsh-onetree-log", "iasiv5/dsh-obmc-web", "iasiv5/dsh-copilot-auth",
  "iasiv5/skills", "iasiv5/dsh-m", "iasiv5/dsh-send-later",
  "iasiv5/dsh-skip-browser-auth", "iasiv5/dsh-surf", "iasiv5/dsh-agent-autoloop",
];
const HISTORY_LIMIT = 50;
const INGEST_LOG_LIMIT = 50;
const RUN_HISTORY_LIMIT = 100;

export const candidateKey = (repo, type, number) => repo + "#" + type + "#" + number;

// stage 枚举单一真源（issue #3）：v5 直线化后的全量枚举。handlers 的 MANUAL_STAGES 与迁移表消费它；
// 客户端不能 import 本文件（node:fs 依赖会破坏 client bundle），客户端侧镜像见 src/client/logic.mjs（test/stage-parity.test.mjs 钉一致性）。
export const STAGES = ["inbox", "triaged", "building", "review", "shipped", "closed", "held"];
// 人工可写子集（D67+D78）：building 由 runner 写、shipped 只能由 PR 证明，手动不许写。
export const MANUAL_STAGES = Object.freeze(STAGES.filter((s) => s !== "building" && s !== "shipped"));

// runId（design-v2 §2）：run-<epochMs>-<4hex>——调用方注入 now 以便测试确定性。
export const makeRunId = (now = () => new Date()) =>
  "run-" + now().getTime() + "-" + randomBytes(2).toString("hex");

// credential 凭据元数据块（gh-as-source，2026-11-20）：token 只存 gh 凭据库，本块永不落 token 材料。
// 时间字段统一 ISO 8601 字符串（与 auth 块同构）；healthy=false 表示被动失效（401），待重校验。
export const EMPTY_CREDENTIAL = {
  source: null, scopes: null, verifiedAt: null, healthy: true, ghWrittenAt: null,
};
const normalizeCredential = (base, patch = {}) => {
  const c = { ...base };
  if ("source" in patch) c.source = patch.source === "device-flow" || patch.source === "manual-pat" ? patch.source : null;
  if ("scopes" in patch) c.scopes = Array.isArray(patch.scopes) ? patch.scopes.filter((x) => typeof x === "string") : null;
  if ("verifiedAt" in patch) c.verifiedAt = typeof patch.verifiedAt === "string" && patch.verifiedAt !== "" ? patch.verifiedAt : null;
  if ("healthy" in patch) c.healthy = patch.healthy !== false;
  if ("ghWrittenAt" in patch) c.ghWrittenAt = typeof patch.ghWrittenAt === "string" && patch.ghWrittenAt !== "" ? patch.ghWrittenAt : null;
  return c;
};

const emptyDoc = (now) => ({
  version: 5,
  runs: {},           // 执行层（design-v2 §2）：runId → run（锁模板快照 + 节点状态机）
  watch: { repos: [...DEFAULT_WATCH_REPOS], updatedAt: now().toISOString() },
  candidates: {},
  snapshots: { lastIngestAt: null, perRepo: {} },
  repos: {},          // "owner/repo" → { defaultBranch, cloneUrl, fetchedAt }，任务包 repo 块数据源
  ingestLog: [],      // 每次摄取一条（上限 50，FIFO）——「刷新有历史可回溯」的载体
  settings: { intervalMinutes: 0, triageModel: null, engineConcurrency: 2, workspaceRetentionDays: 7, workSessionModel: null, workSessionPreset: null, workSessionApprovalPolicy: null, autonomy: null, noticeLang: null },
  auth: { account: null, login: null, verifiedAt: null },  // 收活绑定：工作台级 GitHub 账号连接；退出=清空（不动本机 gh 登录态）
  credential: { ...EMPTY_CREDENTIAL },  // 凭据元数据（GLOSSARY「凭据」，gh-as-source）：来源/权限/校验健康；token 只存 gh 凭据库
});

export function createStore({ filePath, now = () => new Date() }) {
  let doc;
  // 坏档留档（2026-12-03 P0）：解析失败改名 .corrupt-<ts> 再重建——不再静默归零吞掉监看配置与候选史。
  // 读失败（EACCES 等）与解析失败同等对待（设计决定，评审 Q17/N14）：有留档即可人工救回。
  try { doc = JSON.parse(readFileSync(filePath, "utf8")); }
  catch {
    if (existsSync(filePath)) {
      try { renameSync(filePath, filePath + ".corrupt-" + now().toISOString().replace(/[:.]/g, "-")); } catch {}
    }
    doc = emptyDoc(now);
  }
  // 旧档迁移：v1 早期档无 repos/ingestLog/auth（各自引入时间不同），补空结构。
  doc.repos ??= {};
  doc.ingestLog ??= [];
  doc.auth ??= { account: null, login: null, verifiedAt: null };
  doc.credential ??= { ...EMPTY_CREDENTIAL };   // 登录门禁改造 Task 1：存量档补凭据空档
  const persist = () => {
    mkdirSync(dirname(filePath), { recursive: true });
    const tmp = join(dirname(filePath), ".store-" + process.pid + "-" + Date.now() + ".tmp");
    writeFileSync(tmp, JSON.stringify(doc), { mode: 0o600 });
    renameSync(tmp, filePath);
  };
  // 迁移块置放：const persist 定义之后、const need 之前——persist 为 const 声明，留在上面旧迁移区
  // 会因 TDZ 调不到 persist()（评审 R1 采纳·方案①：迁移落盘，一次性、幂等）。
  // v3（gh-as-source，2026-11-20）：credential 去 token 材料——token 在场即整体复位 EMPTY（材料不可信即弃；
  // 保留 ghWrittenAt 会令删除框预勾「同时 gh auth logout」，而 gh 库中该令牌可能已不存在/已换账号，误登出风险）。
  // v2 时代的 runs 与 candidates 回填原样保留（v1 旧档直跳 v3 仍获同等回填，评审 Q2e）。
  if (doc.version < 3) {
    doc.version = 3;
    doc.runs ??= {};
    for (const c of Object.values(doc.candidates)) {
      c.currentRunId ??= null; c.release ??= null; c.delivery ??= null;
    }
    if (doc.credential?.token != null) doc.credential = { ...EMPTY_CREDENTIAL };
    persist();   // 打开旧档会重写 store.json（原子写不变）；此后不再触发。
  }
  // v4（一道闸，2026-12-01，ADR-0004 / design-v2 §22 D67）：没 PR 不算交付。stage 为 shipped 但 delivery.prUrl 缺失的候选
  // 回滚为 triaged（回「等你定」），G2 记录撤回、挂在假交付上的 release 清空并留痕；有 prUrl 的原样保留
  // （合并 / 关闭由摄取时对账，handlers 摄取路径不变）。引擎写 shipped 的路径（engine.mjs stageOf）不动，留 G-0（D75）。
  if (doc.version < 4) {
    doc.version = 4;
    for (const c of Object.values(doc.candidates)) {
      if (c.stage !== "shipped" || c.delivery?.prUrl) continue;
      c.stage = "triaged";
      if (c.gates) c.gates.G2 = null;
      c.release = null;   // 挂在假交付上的「确认已发版」一并清掉
      c.history ??= [];
      c.history.push({ at: now().toISOString(), event: "delivery.revoked", detail: "交付标记撤回：GitHub 上没有 PR" });
    }
    persist();   // 一次性、幂等；此后不再触发。
  }
  // v5（G 真环，2026-12-02，design-v2 §23 D78/D79）：直线化。stage 收枚举（gating→triaged、verifying→building，
  // 新增 review 由 runner 运行时写，迁移不产生）；gates 块删除（G1/G2/G3 已退役，轨迹在候选 history）；
  // 旧节点式 runs 清空（事件轨迹已在候选 history）；held 原样（先放着语义没变）。
  if (doc.version < 5) {
    doc.version = 5;
    const stageV5 = { gating: "triaged", verifying: "building" };   // 目标值恒为 STAGES 真源成员（上方单一真源）
    let retired = 0;
    for (const c of Object.values(doc.candidates)) {
      if (stageV5[c.stage]) c.stage = stageV5[c.stage];
      delete c.gates;
      c.currentRunId = null;
    }
    retired = Object.keys(doc.runs ?? {}).length;
    doc.runs = {};
    if (retired > 0) (doc.history ??= []).push({ at: now().toISOString(), event: "runs.retired", detail: retired + " 条旧执行记录退役（直线化，轨迹在候选 history）" });
    persist();
  }
  doc.runs ??= {};   // 评审 F4：version 2 手改档缺 runs 块的无条件回填
  doc.settings ??= { intervalMinutes: 0, triageModel: null, engineConcurrency: 2, workspaceRetentionDays: 7 };
  doc.settings.engineConcurrency ??= 2;             // design-v2 §12.9：M2 引擎并发上限
  doc.settings.workspaceRetentionDays ??= 7;        // design-v2 §5：工作区保留期
  doc.settings.workSessionModel ??= null;           // 开工会话（Work Session）：显式模型覆盖，null=宿主默认
  doc.settings.workSessionPreset ??= null;          // 开工会话 agent preset，null=部署默认
  doc.settings.workDirs ??= {};                    // 收敛 M2 Task 13：按仓库记住的开工目录（repo → 目录 | "managed"）
  doc.settings.workSessionApprovalPolicy ??= null;  // 开工会话初始审批策略，null=宿主部署默认（零 setPolicy）
  doc.settings.autonomy ??= null;                   // 放手到哪一步（design-v2 §21 D20）：null=还没选；这一批只有 "me" / "ask"
  doc.settings.noticeLang ??= null;                 // 通知语言（design-v2 §21 C-6）：null=跟随 zh；client 在界面语言变化与首挂时写入
  doc.settings.agentTruthAcked ??= false;           // 实话屏（§23 D80）：首次点「它做」的知情确认

  doc.workSessions ??= {};                          // 开工会话索引：candidateKey → 行数组（活跃行 = 自末位向前最近一条无 endedAt 的行）
  const need = (key) => {
    const c = doc.candidates[key];
    if (!c) throw Object.assign(new Error("candidate not found: " + key), { status: 404 });
    return c;
  };
  const touch = (c, event, detail) => {
    c.history.push({ at: now().toISOString(), event, detail: detail ?? "" });
    if (c.history.length > HISTORY_LIMIT) c.history.splice(0, c.history.length - HISTORY_LIMIT);
  };
  // 开工会话索引：自末位向前最近一条无 endedAt 的行 = 活跃行（收敛收口 C2，评审 P2：结束是「标记」不是「追加」，
  // 追加会让 getWorkSessions 多出幽灵行；回退语义让同一候选的多条历史活跃行可以逐条结束）。
  const activeRowOf = (key) => {
    const rows = doc.workSessions[key] ?? [];
    for (let i = rows.length - 1; i >= 0; i--) if (!rows[i].endedAt) return rows[i];
    return null;
  };
  return {
    getWatch: () => doc.watch,
    setWatch(repos) { doc.watch = { repos: [...new Set(repos)], updatedAt: now().toISOString() }; persist(); },
    getAuth: () => doc.auth,
    setAuth({ account, login }) { doc.auth = { account, login, verifiedAt: now().toISOString() }; persist(); },
    clearAuth() { doc.auth = { account: null, login: null, verifiedAt: null }; persist(); },
    // credential 凭据块（Task 1）：patch 部分合并 + 字段规整（normalizeCredential）；clear 全字段复位。
    getCredential: () => doc.credential,
    setCredential(patch, { persist: write = true } = {}) { doc.credential = normalizeCredential(doc.credential, patch); if (write) persist(); },
    clearCredential() { doc.credential = { ...EMPTY_CREDENTIAL }; persist(); },
    listCandidates: () => Object.values(doc.candidates),
    getCandidate: (key) => doc.candidates[key] ?? null,
    upsertCandidates(list) {
      for (const raw of list) {
        const key = candidateKey(raw.repo, raw.type, raw.number);
        const prev = doc.candidates[key];
        if (!prev) {
          doc.candidates[key] = {
            key, ...raw, stage: "inbox", triage: null,
            currentRunId: null, delivery: null,
            history: [{ at: now().toISOString(), event: "ingested", detail: "" }],
          };
        } else {
          Object.assign(prev, {
            title: raw.title, author: raw.author, labels: raw.labels, createdAt: raw.createdAt,
            updatedAt: raw.updatedAt, url: raw.url, meta: raw.meta, pull: raw.pull, bodyExcerpt: raw.bodyExcerpt,
          });
        }
      }
      persist();
    },
    setStage(key, stage, note = "") { const c = need(key); c.stage = stage; touch(c, "stage", stage + (note ? " | " + note : "")); persist(); },
    setTriage(key, result, by) {
      const c = need(key);
      c.triage = { ...result, by, at: now().toISOString() };
      if (c.stage === "inbox") c.stage = "triaged";
      touch(c, "triage." + by, result.validity + "/" + result.urgency + "/" + result.action);
      persist();
    },
    getSettings: () => doc.settings,
    setSettings(patch) { doc.settings = { ...doc.settings, ...patch }; persist(); },
    // 开工目录记忆（design-v2 §20 第 13 条）：postWorkStart 成功后按仓库写入。
    // A2 设置面板（§21 补充 A-5）：cwd=null 删除该仓库的目录记忆（下次开工回落选择器）。
    setWorkDir(repo, cwd) {
      (doc.settings.workDirs ??= {});
      if (cwd === null) delete doc.settings.workDirs[repo];
      else doc.settings.workDirs[repo] = cwd;
      persist();
    },
    // 开工会话索引（GLOSSARY「开工会话」）：append 追加行；get 取自末位向前最近一条无 endedAt 的行（候选不存在不炸——
    // 读路径无候选校验，写路径 need(key) 404）。
    getWorkSession: (key) => activeRowOf(key),
    endWorkSession(key) {
      need(key);
      const active = activeRowOf(key);
      if (!active) return null;
      active.endedAt = now().toISOString();
      active.updatedAt = active.endedAt;
      persist();
      return active.sessionId;
    },
    appendWorkSession(key, row) {
      need(key);
      (doc.workSessions[key] ??= []).push({ ...row });
      persist();
    },
    listWorkSessions: () => Object.entries(doc.workSessions).map(([key, rows]) => ({ key, rows })),
    getSnapshots: () => doc.snapshots,
    setSnapshots(perRepo) { doc.snapshots = { lastIngestAt: now().toISOString(), perRepo }; persist(); },
    // 摄取日志：追加一条并 FIFO 截到上限（design.md §2）。
    appendIngestLog(entry) {
      doc.ingestLog.push({ at: now().toISOString(), ...entry });
      if (doc.ingestLog.length > INGEST_LOG_LIMIT) doc.ingestLog.splice(0, doc.ingestLog.length - INGEST_LOG_LIMIT);
      persist();
    },
    getIngestLog: () => doc.ingestLog,
    // 候选级事件落痕（分诊失败等 design.md §5 承诺的 error 记录）。
    recordHistory(key, event, detail = "") {
      const c = need(key);
      touch(c, event, detail);
      persist();
    },
    // runs（直线形状，§23 D78）：{id, key, repo, branch, pr, ci, status, rounds, startedAt, history}。
    // stage 不在这里代写——runner 显式 setStage（review/shipped 等迁移语义归执行器）。
    startAttempt({ key, repo, branch }) {
      const c = need(key);
      const id = makeRunId(now);
      doc.runs[id] = { id, key, repo, branch, pr: null, ci: null, sha: null, status: "building", rounds: 0, startedAt: now().toISOString(), history: [] };
      c.currentRunId = id;
      touch(c, "run.created", id);
      persist();
      return doc.runs[id];
    },
    patchRun(id, patch) {
      const r = doc.runs[id];
      if (!r) throw Object.assign(new Error("run not found: " + id), { status: 404 });
      Object.assign(r, patch);
      persist();
      return r;
    },
    getRun: (id) => doc.runs[id] ?? null,
    listRuns: () => Object.values(doc.runs),
    appendRunHistory(id, event, detail = "") {
      const run = doc.runs[id];
      if (!run) throw Object.assign(new Error("run not found: " + id), { status: 404 });
      run.history.push({ at: now().toISOString(), event, detail });   // 评审 R11：用注入 now
      if (run.history.length > RUN_HISTORY_LIMIT) run.history.splice(0, run.history.length - RUN_HISTORY_LIMIT);
      persist();
    },
    // 交付记在来源候选（design-v2 §20 第 30 条）：引擎为 issue 新开的 PR 不另成候选；合并写并留痕。
    setDelivery(key, patch, event = "delivery") {
      const c = need(key);
      c.delivery = { ...(c.delivery ?? {}), ...patch };
      touch(c, event, JSON.stringify(patch).slice(0, 120));
      persist();
    },
    // 仓库事实（任务包 repo 块数据源）。
    setRepoFacts(repo, facts) { doc.repos[repo] = { ...facts, fetchedAt: now().toISOString() }; persist(); },
    getRepoFacts: (repo) => doc.repos[repo] ?? null,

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
    // 未拍板阶段（inbox/triaged）自动移入 closed（event=upstream-closed）；
    // 拍板后仍在途的阶段（held/building/review）不代作主，只追加一次 upstream-gone 提示（去重）；
    // closed/shipped 消失上游属预期，不动。
    sweepUpstream(repo, liveKeys) {
      const live = new Set(liveKeys);
      const closed = [];
      const flagged = [];
      for (const c of Object.values(doc.candidates)) {
        if (c.repo !== repo || live.has(c.key)) continue;
        if (c.stage === "inbox" || c.stage === "triaged") {
          c.stage = "closed";
          touch(c, "upstream-closed", "");
          closed.push(c.key);
        } else if (c.stage !== "closed" && c.stage !== "shipped") {
          const last = c.history[c.history.length - 1];
          if (last?.event !== "upstream-gone") {
            touch(c, "upstream-gone", "");
            flagged.push(c.key);
          }
        }
      }
      if (closed.length || flagged.length) persist();
      return { closed, flagged };
    },
  };
}
