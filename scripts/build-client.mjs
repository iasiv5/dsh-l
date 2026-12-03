import esbuild from "esbuild";
import { mkdir, writeFile } from "node:fs/promises";
import { buildId } from "./build-id.mjs";

const base = {
  entryPoints: ["src/client/index.mjs"], bundle: true, platform: "browser",
  format: "cjs", target: "es2022", write: false, minify: false,
  external: ["react"],
};
// 两段式（P3 试跑 T-3）：同 host——pass1 收集输入集，指纹 = 本件输入集内容哈希。
const pass1 = await esbuild.build({ ...base, metafile: true, define: { __DSH_L_BUILD__: JSON.stringify("dev") } });
const id = "dsh-l-build:" + buildId(Object.keys(pass1.metafile.inputs).filter((k) => !k.includes("node_modules")));
const result = await esbuild.build({ ...base, define: { __DSH_L_BUILD__: JSON.stringify(id) } });
const output = "window.__ModuleLoader__.load({\n"
  + "\tid: \"dsh-l\",\n"
  + "\tfactory: (require) => {\n"
  + "\t\tvar module = { exports: {} };\n"
  + "\t\tvar exports = module.exports;\n"
  + "\t\tObject.defineProperty(exports, Symbol.toStringTag, { value: \"Module\" });\n"
  + result.outputFiles[0].text + "\n"
  + "\t\treturn module.exports;\n"
  + "\t}\n"
  + "});\n"
  + "/* dsh-l-build:" + id + " */\n";
await mkdir("lib", { recursive: true });
await writeFile("lib/client.js", output, "utf8");
console.log("wrote lib/client.js build=" + id);
