import { computeReady, gateArrive, applyGateDecision, applyFailure, advanceRun, cancelRun as schedCancelRun } from "./scheduler.mjs";
import { LOOP_V1 } from "../workflows/builtin.mjs";
import { resolveRole } from "../workflows/roles.mjs";
import { makeRunId } from "../store.mjs";

// 可调度集（评审 R1-1）：computeReady 只扫 pending，而 advanceRun/applyFailure/reject/recover 产出的是
// status:"ready" 节点——引擎的可调度集必须两路合并（去在途），缺一路这些节点就永不被派发。
const dispatchable = (run) => {
  const alive = Object.keys(run.nodeStates).filter((id) => run.nodeStates[id].status === "ready");
  const fresh = computeReady(run.snapshot, run.nodeStates);
  return [...new Set([...alive, ...fresh])];
};

// 上游摘要（评审 R1-10）：入边（success+rework）源节点的 artifacts[0]/error，各截 500 字符——
// 回炉语境下 verify 的失败文本随 build 重派进入 prompt；无文本的源被过滤。
const upstreamOf = (run, nodeId) => {
  const inIds = [...new Set((run.snapshot.edges ?? []).filter((e) => e.target === nodeId).map((e) => e.source))];
  return inIds.map((id) => {
    const s = run.nodeStates[id] ?? {};
    const text = s.errorDetail ?? s.error ?? s.artifacts?.[0] ?? "";   // 评审 R3 连带/M6：error 优先、状态无关；C Task 2：errorDetail（原文）优先于码——回炉反馈要原文
    return { node: id, text: String(text).slice(0, 500) };
  }).filter((u) => u.text);
};

export function hasAliveRun(store, key) {
  const c = store.getCandidate(key);
  const run = c?.currentRunId ? store.getRun(c.currentRunId) : null;
  return Boolean(run && ["running", "waiting"].includes(run.status));
}

// 候选 stage 同步（design-v2 §8）：run 终态/闸门等待映射候选粗粒度 stage。
const stageOf = (run) => run.status === "succeeded" ? "shipped" : run.status === "failed" ? "held" : run.status === "cancelled" ? "triaged"   // 收敛 M2 Task 11：取消后回已分诊（原 gating）
  : run.waitingGate ? "gating" : "building";

export function makeEngine({ store, workspace, executor, template = LOOP_V1, templates = {}, now = () => new Date(), concurrencyOf = () => 2, emit = null, listRoles = () => ({}) }) {
  const inflight = new Map();   // "runId:nodeId" → cancel
  const tokens = new Map(); let dispatchSeq = 0;   // G-10：派发令牌——结果所属派发 ≠ 当前派发则忽略（resume 不加 attempt，光看 attempt 挡不住迟到的 cancelled 结果）

  const clone = (v) => JSON.parse(JSON.stringify(v));
  const titleOf = (key) => store.getCandidate(key)?.title ?? "";
  // 事件发射（design-v2 §13.4）：尽力而为——emit 抛错被吞，通知永不阻塞引擎。三触发点：gate 挂起 / run failed / clone 失败。
  const fire = (evt) => { try { emit?.(evt); } catch {} };
  const syncStage = (key, run) => {
    const stage = stageOf(run);
    const c = store.getCandidate(key);
    if (c && c.stage !== stage) store.setStage(key, stage, "run " + run.status);
  };
  const engine = {
    hasAliveRun: (key) => hasAliveRun(store, key),
    // G1 放行即建 run（评审 D3）：g1 预置 succeeded（其余 pending）；工作区 clone 为引擎首步（评审 D2 异步）。
    // 模板选择（评审 D7）：templateId 缺省 template（loop-v1）；可解析 builtin（loop-v1/devflow-lite）或用户模板。
    // runId 可选参（M4 契约补全，M5 后落账）：缺省 makeRunId——供 postRunStart「先定 runId 再生成含 workflow.runId 的任务包 v2」。
    startRun(key, { taskPackage = null, templateId = null, runId = null } = {}) {
      if (!store.getCandidate(key)) throw Object.assign(new Error("candidate not found"), { status: 404 });
      if (hasAliveRun(store, key)) throw Object.assign(new Error("run-already-active"), { status: 409 });
      const tpl = templateId
        ? (templates[templateId] ?? (() => { throw Object.assign(new Error("unknown-template: " + templateId), { status: 404 }); })())
        : template;
      const rid = runId ?? makeRunId(now);
      const entryPreset = Array.isArray(tpl.entryPresucceeded) ? tpl.entryPresucceeded : [];   // 评审 P16：模板级显式声明（审批时序语义，非结构位置泛化）
      const nodeStates = {};
      for (const n of tpl.nodes) {
        const isEntry = entryPreset.includes(n.id);
        nodeStates[n.id] = { status: isEntry ? "succeeded" : "pending", attempt: isEntry ? 1 : 0, reworkCount: 0, error: null, artifacts: [] };
      }
      store.createRun({ id: rid, candidateKey: key, templateId: tpl.id, templateRevision: tpl.revision,
        snapshot: clone(tpl), nodeStates, status: "running", cancelReason: null,
        createdAt: now().toISOString(), updatedAt: now().toISOString(), history: [] });
      store.appendRunHistory(rid, "run.started", tpl.id + " " + rid);   // 收敛 M1 Task 3（design-v2 §20 第 17 条③）
      syncStage(key, store.getRun(rid));   // run 创建 → 候选 building（§8 映射）
      const repo = store.getCandidate(key).repo;
      workspace.ensure({ key, repo, branch: "dsh-l/" + rid }).then(({ dir }) => {   // M6 R7/R12-i：本轮工作分支
        const run = store.getRun(rid); if (!run || run.status !== "running") return;
        store.appendRunHistory(rid, "workspace.cloned", dir + " remote=gh-https");   // 评审 R1-13：实际 remote 落痕
        engine.dispatch(rid);
      }).catch((err) => {
        const run = store.getRun(rid); if (!run || run.status !== "running") return;
        const msg = "workspace clone: " + String(err?.message ?? err);
        // 评审 P18 泛化：clone 失败标记「首个 pending 非 gate 节点」（LOOP_V1=build / devflow=design），找不到则仅 run failed
        const firstPending = (run.snapshot.nodes ?? []).find((n) => n.type !== "gate" && run.nodeStates[n.id]?.status === "pending");
        if (firstPending) run.nodeStates[firstPending.id] = { ...run.nodeStates[firstPending.id], status: "failed", error: "clone-failed", errorDetail: msg };   // C Task 2：摘要=码，原文进 errorDetail
        run.status = "failed";                       // 评审 R1-3①/D2：clone 失败 → run failed
        store.saveRun(run);
        store.appendRunHistory(rid, "workspace.clone-failed", msg);   // 评审 R1-14
        store.appendRunHistory(rid, "run.terminal", "failed");
        try { emit?.({ type: "failed", key, runId: rid, error: "clone-failed", title: titleOf(key) }); } catch {}   // C Task 2：事件摘要=码
        store.setStage(key, "held", "workspace-clone-failed");
      });
      return { runId: rid };
    },
    // 可调度集 = computeReady ∪ ready（去在途）（评审 R1-1）；resume 重派不烧 attempt + sessionId :resume<seq> 防撞（评审 R1-11）。
    dispatch(runId, opts = {}) {
      const resume = opts.resume === true; const resumeSeq = opts.resumeSeq ?? 0;
      const run0 = store.getRun(runId);
      if (!run0 || ["succeeded", "failed", "cancelled"].includes(run0.status)) return;
      let run = run0;
      let guard = 16;
      while (inflight.size < concurrencyOf() && guard-- > 0) {
        const ready = dispatchable(run).filter((id) => !inflight.has(runId + ":" + id));
        if (ready.length === 0) break;
        const nodeId = ready[0];
        const node = run.snapshot.nodes.find((n) => n.id === nodeId);
        if (node.type === "gate") {
          run = gateArrive(run, nodeId, now().toISOString()); store.saveRun(run); syncStage(run.candidateKey, run);
          store.appendRunHistory(runId, "gate.arrive", nodeId);
          fire({ type: "gate", key: run.candidateKey, runId, nodeId, title: titleOf(run.candidateKey) });
          continue;
        }
        const key = store.getRun(runId).candidateKey;
        const taskPackage = store.getCandidate(key)?.taskPackage ?? null;
        const upstream = node.type === "agent" ? upstreamOf(run, nodeId) : [];
        // 角色解析（design-v2 §14.1）：store.roles 优先于 builtin；prompt/executionPolicy/model 三字段
        // （M8 评审建议4：解析块上提至 ns 写入前——nodeStates.model 需要本轮解析值）
        const role = resolveRole(node.roleId, listRoles());
        const rolePrompt = role?.prompt ?? node.prefix ?? "";
        const execPolicy = role?.executionPolicy ?? node.executionPolicy ?? "ask";
        const roleModel = role?.model ?? null;
        const ns = { ...run.nodeStates, [nodeId]: resume
          ? { ...run.nodeStates[nodeId], status: "running" }   // 恢复重派保持 attempt（评审 R1-11）
          : { ...run.nodeStates[nodeId], status: "running", attempt: (run.nodeStates[nodeId]?.attempt ?? 0) + 1 } };
        if (node.type === "agent") ns[nodeId] = { ...ns[nodeId], model: roleModel ?? null };   // M8/D3：模型观测最小记录形（脚本节点不落）
        run = { ...run, nodeStates: ns }; store.saveRun(run);
        store.appendRunHistory(runId, "node.start", nodeId + " attempt=" + ns[nodeId].attempt);
        if (resume) store.appendRunHistory(runId, "node.resumed", `${nodeId} seq=${resumeSeq}`);   // M7/§18.4（评审建议10：循环内每 ready 节点各一条）
        const job = node.type === "agent"
          ? executor.runAgentNode({ run, node, cwd: workspace.dirOf(key), taskPackage, upstream, rolePrompt, executionPolicy: execPolicy, model: roleModel, resume, resumeSeq, rejectNote: run.rejectNote ?? null })
          : executor.runScriptNode({ run, node, cwd: workspace.dirOf(key) });
        inflight.set(runId + ":" + nodeId, job.cancel);
        const token = ++dispatchSeq; tokens.set(runId + ":" + nodeId, token);   // G-10：本次派发的令牌
        job.promise.then((result) => engine.onNodeDone(runId, nodeId, result, token),
          (err) => engine.onNodeDone(runId, nodeId, { ok: false, error: String(err?.message ?? err), artifacts: [] }, token));
      }
    },
    onNodeDone(runId, nodeId, result, token = null) {
      const key = runId + ":" + nodeId;
      // G-10：结果所属派发 ≠ 当前派发 → 忽略，且不动新派发的在途句柄（被全停后「继续」重派的节点，不被上一派发迟到的 cancelled 打回 failed）
      if (token !== null && tokens.get(key) !== token) return;
      inflight.delete(key); tokens.delete(key);
      const run0 = store.getRun(runId);
      if (!run0 || ["succeeded", "failed", "cancelled"].includes(run0.status)) return;   // 迟到结果忽略
      let run = result.ok
        ? { ...run0, nodeStates: { ...run0.nodeStates, [nodeId]: { ...run0.nodeStates[nodeId], status: "succeeded", error: null, artifacts: result.artifacts ?? [], ...(result.lastText !== undefined ? { lastText: String(result.lastText).slice(0, 500) } : {}) } } }   // M7/§18.2：成功清 stale error（语义=节点最新一次失败；skipped 态 error 保留）
        : applyFailure(run0, nodeId, result.error, result.errorDetail ?? null);   // C Task 2：errorDetail 原文随失败落节点
      // M6 D4：deliverEvidence 命中节点成功 → 落 deliver.mr 事件（G3 证据源；stdout 末行）
      if (result.ok && run0.snapshot?.deliverEvidence === nodeId) {
        const line = String(result.artifacts?.[0] ?? "").trim().split("\n").pop();
        store.appendRunHistory(runId, "deliver.mr", line);
        // 收敛 M2 Task 12（design-v2 §20 第 30 条）：引擎开的 PR 记在来源候选上，不另成候选；链接仓库名须与候选一致（大小写不敏感）。
        const m = /https:\/\/github\.com\/([^/\s]+\/[^/\s]+)\/pull\/(\d+)/.exec(line);
        const src = store.getCandidate(run0.candidateKey);
        if (m && src && m[1].toLowerCase() === String(src.repo).toLowerCase()) {
          store.setDelivery(run0.candidateKey, { prNumber: Number(m[2]), prUrl: m[0], merged: false, mergedAt: null }, "delivery.pr");
        }
      }
      store.saveRun(run);
      // 收敛 M1 Task 3：节点结束 / 回炉留痕——回炉的失败文本在相邻 node.done（GLOSSARY「回炉：带着失败记录」）。
      store.appendRunHistory(runId, "node.done", nodeId + " " + (result.ok ? "ok" : "failed: " + String(result.error ?? "").slice(0, 200)));
      if (!result.ok && !["succeeded", "failed", "cancelled"].includes(run.status)) {
        const targets = (run0.snapshot?.edges ?? []).filter((e) => e.kind === "rework" && e.source === nodeId).map((e) => e.target);
        if (targets.length) store.appendRunHistory(runId, "node.rework", nodeId + " -> " + targets.join(","));
      }
      syncStage(run.candidateKey, run);
      if (run.status === "failed") fire({ type: "failed", key: run.candidateKey, runId, nodeId, error: run.nodeStates[nodeId]?.error ?? result.error ?? "", title: titleOf(run.candidateKey) });
      run = advanceRun(store.getRun(runId));   // 含回炉源重臂（评审 R1-2）
      store.saveRun(run);
      if (["succeeded", "failed", "cancelled"].includes(run.status) && run.status !== run0.status) store.appendRunHistory(runId, "run.terminal", run.status);
      syncStage(run.candidateKey, run);
      engine.dispatch(runId);
      engine.dispatchAlive();   // 并发名额释放后全局拾起其余存活 run 的排队节点
    },
    dispatchAlive() { for (const r of store.listRuns()) if (r.status === "running") engine.dispatch(r.id); },
    simulateRestart() { inflight.clear(); tokens.clear(); },   // 测试钩子（评审 R1-17）：模拟宿主重启丢内存态，无生产调用方
    applyGateDecision(runId, nodeId, decision, overrideTarget = null, note = "") {
      const run = store.getRun(runId); if (!run) throw Object.assign(new Error("run not found"), { status: 404 });
      // C Task 3（design-v2 §21 C-3）：驳回备注落 run.rejectNote——卡片回显「你上次说要改」+ 下一轮构建反馈的数据源。
      // P-28/D27 三层强制之引擎层：驳回没备注就抛 gate-note-required（路由层已拦，这里是纵深防御）。
      const trimmed = String(note ?? "").trim();
      if (decision === "reject" && !trimmed) throw Object.assign(new Error("gate-note-required"), { status: 400 });
      // M6/R3 连带：pass 后过 advanceRun——skipped 后代（rework 失效扫掠产生）的重激活在此，dispatch 前必须推进
      const prevStatus = run.status;
      const gateNode = (run.snapshot?.nodes ?? []).find((n) => n.id === nodeId) ?? {};
      let next = applyGateDecision(run, nodeId, decision, overrideTarget);
      next = advanceRun(next);
      if (decision === "reject") next = { ...next, rejectNote: trimmed.slice(0, 200) };   // 备注原文（最多 200 字）
      if (decision === "pass") next = { ...next, rejectNote: null };                        // pass 清掉已消费的反馈
      store.saveRun(next);
      // 收敛 M1 Task 3：裁决留痕；驳回无回退目标（G1）只写 nodeId。G1 驳回在 scheduler 里直接 cancelRun，不经 cancelRun 方法，终态在此补记。
      const target = decision === "reject" ? (overrideTarget ?? gateNode.rejectTarget) : null;
      store.appendRunHistory(runId, decision === "pass" ? "gate.pass" : "gate.reject", (target ? nodeId + " -> " + target : nodeId) + (trimmed ? " | note:" + trimmed.slice(0, 200) : ""));
      if (["succeeded", "failed", "cancelled"].includes(next.status) && next.status !== prevStatus) {
        store.appendRunHistory(runId, "run.terminal", next.status === "cancelled" ? "cancelled (" + next.cancelReason + ")" : next.status);
      }
      syncStage(next.candidateKey, next); engine.dispatch(runId);
      return next;
    },
    cancelRun(runId, reason) {
      const run0 = store.getRun(runId); if (!run0) throw Object.assign(new Error("run not found"), { status: 404 });
      // C Task 6（P-24）：终态守卫——已终态的执行再取消是空操作（失败记录不得被 cancelled 改写；「收掉这次失败」走 dismiss）
      if (["succeeded", "failed", "cancelled"].includes(run0.status)) throw Object.assign(new Error("run-already-terminal"), { status: 409 });
      for (const [k, cancel] of inflight) if (k.startsWith(runId + ":")) cancel();   // 在途 agent dispose / script kill
      const next = schedCancelRun(run0, reason);
      store.saveRun(next); syncStage(next.candidateKey, next);
      store.appendRunHistory(runId, "run.terminal", "cancelled (" + reason + ")");
    },
    // C Task 6（P-22）：被全停连带的执行「继续」——免计次重派（连带不是节点的错，不白吃尝试次数）。
    // 仅认 cancelReason=blocked-by-gate 的 cancelled run；cancelled 节点回 pending、failed 节点回 ready，run 回 running 并 resume 重派。
    resumeBlocked(runId) {
      const run = store.getRun(runId); if (!run) throw Object.assign(new Error("run not found"), { status: 404 });
      if (run.status !== "cancelled" || run.cancelReason !== "blocked-by-gate") throw Object.assign(new Error("resume-requires-blocked-cancelled"), { status: 409 });
      const ns = { ...run.nodeStates };
      for (const [id, st] of Object.entries(ns)) {
        if (st.status === "cancelled") ns[id] = { ...st, status: "pending" };
        if (st.status === "failed") ns[id] = { ...st, status: "ready" };   // 肇事节点：免计次重派（attempt 不加一）
      }
      // 被取消节点的旧派发可能还没结算：清掉它的在途句柄让重派通过；旧结果由 G-10 的令牌挡住
      for (const k of [...inflight.keys()]) if (k.startsWith(runId + ":")) { inflight.delete(k); tokens.delete(k); }
      const next = { ...run, nodeStates: ns, status: "running", cancelReason: null, waitingGate: null };
      store.saveRun(next); syncStage(next.candidateKey, next);
      store.appendRunHistory(runId, "run.resumed", "blocked-by-gate");
      engine.dispatch(runId, { resume: true });   // P-22：免计次重派（attempt 不加一）
    },
    // 命令闸门止血（design-v2 §21 D61 / D63）：被拦一次全停。肇事节点记 failed（error = 码，不走回炉）、本 run 直接失败；
    // 其余 running / waiting 的执行一律取消，原因用同一个码。返回停下的 runId（肇事者在前）。
    blockByGate(runId, nodeId, reason = "blocked-by-gate") {
      const run = store.getRun(runId);
      if (!run || !["running", "waiting"].includes(run.status)) return [];
      for (const [k, cancel] of inflight) if (k.startsWith(runId + ":")) cancel();   // 在途 agent dispose / script kill；迟到结果被终态守卫忽略
      const halted = schedCancelRun(run, reason);   // 本 run 的兄弟节点 → cancelled
      const next = { ...halted, status: "failed", nodeStates: { ...halted.nodeStates, [nodeId]: { ...halted.nodeStates[nodeId], status: "failed", error: reason } } };
      store.saveRun(next);
      store.appendRunHistory(runId, "gate.blocked", nodeId + " " + reason);
      store.appendRunHistory(runId, "run.terminal", "failed (" + reason + ")");
      syncStage(run.candidateKey, next);
      fire({ type: "failed", key: run.candidateKey, runId, nodeId, error: reason, title: titleOf(run.candidateKey) });
      const stopped = [runId];
      for (const r of store.listRuns()) {
        if (r.id !== runId && ["running", "waiting"].includes(r.status)) { engine.cancelRun(r.id, reason); stopped.push(r.id); }
      }
      return stopped;
    },
    // 再入环（评审 D7/R1-9/R1-4）：failed/cancelled run 的失败|取消节点人工重试；cancelled run 其余
    // cancelled 节点回 pending 续跑；run 必须回 running（否则 dispatch 终态守卫直接 return，评审 R1-4）。
    retryNode(runId, nodeId) {
      const run = store.getRun(runId); if (!run) throw Object.assign(new Error("run not found"), { status: 404 });
      if (!["failed", "cancelled"].includes(run.status)) throw Object.assign(new Error("retry-requires-failed-or-cancelled"), { status: 409 });
      const node = (run.snapshot.nodes ?? []).find((n) => n.id === nodeId) ?? {};
      const s = run.nodeStates[nodeId];
      if (!s || !["failed", "cancelled"].includes(s.status)) throw Object.assign(new Error("retry-requires-failed"), { status: 409 });
      const attempt = (s.attempt ?? 0) + 1;
      if (attempt > (node.maxAttempts ?? 1)) throw Object.assign(new Error("attempt-exhausted"), { status: 409 });
      const ns = { ...run.nodeStates, [nodeId]: { ...s, status: "ready", attempt, error: null } };
      if (run.status === "cancelled") for (const [id, st] of Object.entries(ns)) if (st.status === "cancelled") ns[id] = { ...st, status: "pending" };
      const next = { ...run, nodeStates: ns, status: "running", cancelReason: null, waitingGate: null };
      store.saveRun(next); syncStage(next.candidateKey, next); engine.dispatch(runId);
    },
    // 恢复扫描（评审 D1/R3-2）：先完成全部扫描（running→ready + 留痕），循环后统一 resume 派发——
    // 全量存活 run 都重派，防「进程死在 saveRun 与 dispatch 之间」的静默卡死；resume 不烧 attempt。
    recover() {
      const scanned = [];
      const resumed = [];
      let seq = 0;
      for (const run of store.listRuns()) {
        if (!["running", "waiting"].includes(run.status)) continue;
        scanned.push(run.id);
        let touched = false; const ns = { ...run.nodeStates };
        for (const [id, s] of Object.entries(ns)) if (s.status === "running") { ns[id] = { ...s, status: "ready" }; touched = true; }
        if (touched) { const next = { ...run, nodeStates: ns }; store.saveRun(next); store.appendRunHistory(run.id, "resume.interrupted", "host restart"); resumed.push(run.id); }
      }
      for (const id of scanned) engine.dispatch(id, { resume: true, resumeSeq: ++seq });
      return resumed;
    },
  };
  return engine;
}
