// 环健康纯函数（P2 归因环）：两数字 + 失败分桶。只吃 candidates/runs 数组，不碰 store、不做 IO。
// 口径冻结于 GLOSSARY「### 度量」（2026-12-03）。归码复用 codes.mjs（评审 Q11：不另建表）。
import { classifyHistoryDetail } from "./codes.mjs";

// 人工事件 = stage 事件的 note 段（"stage | note" 的 | 右侧）恰为以下三者之一；
// 锚定整段以排除 recover() 写的系统 note「点再试一次接着来」（评审 Q18）。
const MANUAL_NOTE = /^(再试一次|你让它停了|不要了（草稿已关）)\s*$/;
const isManual = (c) => (c?.history ?? []).some((x) => {
  if (x?.event !== "stage") return false;
  const note = String(x?.detail ?? "").split("|").slice(1).join("|").trim();
  return MANUAL_NOTE.test(note);
});

export function computeLoopHealth(candidates, runs) {
  const list = Array.isArray(candidates) ? candidates : [];
  const allRuns = Array.isArray(runs) ? runs : [];
  const delivered = list.filter((c) => c?.delivery?.merged === true).length;
  const unattended = list.filter((c) => {
    if (!c?.delivery?.prNumber) return false;   // 在役 delivery 形状：{prNumber, prUrl, merged, mergedAt}（评审 Q2）
    const mine = allRuns.filter((r) => r?.key === c.key);
    if (!mine.some((r) => r.status === "review")) return false;
    return !isManual(c);
  }).length;
  const failed = allRuns.filter((r) => r?.status === "failed");
  const buckets = {};
  for (const r of failed) {
    const lastErr = [...(r.history ?? [])].reverse().find((x) => x?.event === "runner-error" || x?.event === "push-guard");
    const code = (r.error && r.error !== "runner-error") ? r.error : classifyHistoryDetail(lastErr?.detail ?? r.error);
    buckets[code] = (buckets[code] ?? 0) + 1;
  }
  return {
    delivered,
    unattended,
    runs: { total: allRuns.length, failed: failed.length, review: allRuns.filter((r) => r?.status === "review").length },
    buckets,
  };
}
