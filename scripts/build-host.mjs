import esbuild from "esbuild";
import { mkdir } from "node:fs/promises";
import { buildId } from "./build-id.mjs";

await mkdir("lib", { recursive: true });
const base = {
  entryPoints: ["src/host.mjs"], outfile: "lib/host.js", bundle: true,
  format: "esm", platform: "node", target: "node22",
  external: ["@deepseek-ai/*", "cordis"],
};
// 两段式（P3 试跑 T-3）：pass1 只为收集真实输入集（不落盘）；指纹 = 本件输入集内容哈希——
// client-only 改动不再污染 lib/host.js；漏提交 lib 由 CI「build 后 git diff lib」守卫必红。
const pass1 = await esbuild.build({ ...base, write: false, metafile: true, define: { __DSH_L_BUILD__: JSON.stringify("dev") } });
const id = "dsh-l-build:" + buildId(Object.keys(pass1.metafile.inputs).filter((k) => !k.includes("node_modules")));
await esbuild.build({ ...base, define: { __DSH_L_BUILD__: JSON.stringify(id) } });
console.log("wrote lib/host.js", id);
