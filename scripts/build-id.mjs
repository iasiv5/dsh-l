import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// 每件独立内容指纹（P3 试跑 T-3 教训：全树单一哈希让 client-only 提交也污染 lib/host.js）。
// inputs = 该件 esbuild metafile.inputs 的键（真实打包输入集，external 的 node_modules 不在其中）。
export function buildId(inputs, root = process.cwd()) {
  const hash = createHash("sha256");
  for (const p of [...inputs].sort()) {
    hash.update(p);
    hash.update(readFileSync(join(root, p)));
  }
  return hash.digest("hex").slice(0, 12);
}
