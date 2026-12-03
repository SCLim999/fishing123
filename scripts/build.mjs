/* 零依赖构建脚本：
 *   1. 将 shared/catalog.mjs + client/* 内联打包为单文件 /index.html（兼容 file://、GitHub Pages 与 Worker [assets]）
 *   2. 将 shared/catalog.mjs + server/room.mjs + worker/index.js 打包为 /worker/bundled.js
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = rel => fs.readFileSync(path.join(root, rel), "utf8");

function stripModuleSyntax(src, keepWorkerExports = false) {
  let out = src
    .replace(/^import[\s\S]*?from\s+["'][^"']+["'];?\r?\n?/gm, "")
    .replace(/^export\s+\{[^}]*\};?\r?\n?/gm, "");
  if (keepWorkerExports) {
    out = out.replace(/^export\s+(?!default\b|class\s+(?:FishingRoom|PlayerVault)\b)/gm, "");
  } else {
    out = out.replace(/^export\s+/gm, "");
  }
  return out;
}

// 1. 构建 /index.html
const template = read("client/template.html");
const css      = read("client/styles.css").trim();
const jsParts  = [
  "// ── shared/catalog.mjs ──\n" + stripModuleSyntax(read("shared/catalog.mjs")),
  read("client/i18n.js"),
  read("client/storage.js"),
  read("client/audio.js"),
  read("client/art.js"),
  read("client/engine.js"),
  read("client/net.js"),
  read("client/ui.js"),
].map(s => s.trim()).join("\n\n");

const indentedJs = jsParts.split(/\r?\n/).map(l => (l ? "  " + l : "")).join("\n");
const html = template
  .replace("/*__INLINE_CSS__*/", css)
  .replace("/*__INLINE_JS__*/", indentedJs);

fs.writeFileSync(path.join(root, "index.html"), html, "utf8");

// 2. 构建 /worker/bundled.js
const bundled = [
  "/* 宝藏海湾联机与云端服务器 —— 自动打包单文件版本（请勿手改，运行 node scripts/build.mjs 生成） */\n",
  "// ── shared/catalog.mjs ──",
  stripModuleSyntax(read("shared/catalog.mjs")).trim(),
  "",
  "// ── server/room.mjs ──",
  stripModuleSyntax(read("server/room.mjs")).trim(),
  "",
  "// ── worker/index.js ──",
  stripModuleSyntax(read("worker/index.js"), true).trim(),
  "",
].join("\n");

fs.writeFileSync(path.join(root, "worker/bundled.js"), bundled, "utf8");

console.log(`Built index.html (${Buffer.byteLength(html)} bytes) and worker/bundled.js (${Buffer.byteLength(bundled)} bytes).`);
