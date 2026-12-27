export const BODY_MAX = 64 * 1024;

export function sendJson(res, status, obj) {
  const body = Buffer.from(JSON.stringify(obj));
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    "content-length": String(body.length),
  });
  res.end(body);
}

export async function readJsonBody(req, maxBytes = BODY_MAX) {
  const type = String(req.headers["content-type"] ?? "").split(";")[0].trim().toLowerCase();
  if (type !== "application/json") throw Object.assign(new Error("content-type must be application/json"), { status: 400 });
  const chunks = [];
  let bytes = 0;
  for await (const chunk of req) {
    const part = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    bytes += part.length;
    if (bytes > maxBytes) throw Object.assign(new Error("payload too large"), { status: 413 });
    chunks.push(part);
  }
  if (chunks.length === 0) throw Object.assign(new Error("empty body"), { status: 400 });
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw Object.assign(new Error("invalid json"), { status: 400 });
  }
}

// dsh-m core/host-api.ts createDelegatedTrustCheck（0.12.28 模式）同款判据：路由
// 以 auth:"required" 注册时，宿主 webserver/authorize 管道完成准入并把准入 peer
// 作为 handler 第三参交付——插件不再自查宿主栅栏。0.2.x 遗留路径
// （connection.requestRejection seam）保留委派；peer 缺席＝宿主管道没跑，
// 鉴权敏感面（/dsh-l/credential、/dsh-l/auth/*）fail-closed 403，不回落同源放行。
export function createTrustGuard(ctx, logger = console) {
  let warned = false;
  const warnOnce = (message, err) => {
    if (warned) return;
    warned = true;
    logger?.warn?.(message);
    if (err) logger?.warn?.(err);
  };
  return (req, peer) => {
    try {
      // ① 0.2.x 遗留路径：requestRejection seam 在场时委派它（宿主自查栅栏）。
      const connection = ctx?.get?.("connection");
      const reject = connection?.requestRejection;
      if (typeof reject === "function") {
        return reject.call(connection, { headers: req.headers }) ?? undefined;
      }
      // ② 0.3.0+ 代际：requestRejection 已随 BrowserAuth 迁出 connection 包，
      //    准入由宿主 authorize 管道完成——框架交付准入 peer 即放行。
      if (peer !== null && typeof peer === "object") return undefined;
      // ③④ peer 缺席或假值（null/false/0/""）：宿主管道没跑，fail-closed。
      warnOnce("dsh-l: 框架未交付准入 peer（路由 auth:required 缺席或宿主无 authorize listener），全路由 fail-closed 403");
      return 403;
    } catch (err) {
      warnOnce("dsh-l: connection.requestRejection 不可用，全路由 fail-closed 403", err);
      return 403;
    }
  };
}

export function isSameOriginRequest(req) {
  if (req.headers["sec-fetch-site"] === "cross-site") return false;
  const origin = req.headers.origin;
  if (origin === undefined || origin === null || origin === "") {
    const site = req.headers["sec-fetch-site"];
    return site === undefined || site === "same-origin" || site === "same-site" || site === "none";
  }
  const host = req.headers.host;
  if (typeof host !== "string" || host === "") return false;
  try {
    const parsed = new URL(origin);
    return (parsed.protocol === "http:" || parsed.protocol === "https:") && parsed.host === host;
  } catch {
    return false;
  }
}

export function makeHttpHandler({ methods, trust }) {
  const allow = Object.keys(methods).join(", ");
  return async (req, res, peer) => {
    const rejection = trust(req, peer);
    if (rejection !== undefined) return sendJson(res, rejection, { error: "untrusted" });
    // 同源校验前移到全方法（含 GET/HEAD）：准入解决「请求来自可信浏览器会话」，
    // 同源解决「页面来源可发起本插件 API」——两道独立，读端点同样适用。
    if (!isSameOriginRequest(req)) return sendJson(res, 403, { error: "origin-rejected" });
    const fn = methods[req.method];
    if (!fn) {
      res.setHeader("Allow", allow);
      return sendJson(res, 405, { error: "method-not-allowed" });
    }
    let body = null;
    if (req.method !== "GET" && req.method !== "HEAD") {
      try { body = await readJsonBody(req); } catch (e) { return sendJson(res, e.status ?? 400, { error: String(e.message ?? e) }); }
    }
    try {
      // 第二参 req：GET 路由读查询串用（Task 7 workspace-status）；既有单参 handler 不受影响。
      const out = await fn(body, req);
      if (out && typeof out === "object" && "error" in out) return sendJson(res, out.status ?? 400, { error: out.error });
      return sendJson(res, 200, out ?? {});
    } catch (e) {
      return sendJson(res, e?.status ?? 500, { error: String(e?.message ?? e) });
    }
  };
}
