import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("Built index.html has valid inline script and no leftover build markers", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  assert.ok(!html.includes("/*__INLINE_CSS__*/"), "CSS marker replaced");
  assert.ok(!html.includes("/*__INLINE_JS__*/"), "JS marker replaced");
  const m = html.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(m && m[1], "contains inline script");
  assert.doesNotThrow(() => new vm.Script(m[1], { filename: "index.html" }), "inline JS parses cleanly");
});

test("Built worker/bundled.js exports FishingRoom and PlayerVault", () => {
  const bundled = fs.readFileSync(path.join(root, "worker/bundled.js"), "utf8");
  assert.ok(bundled.includes("export class FishingRoom"), "exports FishingRoom");
  assert.ok(bundled.includes("export class PlayerVault"), "exports PlayerVault");
  assert.ok(!bundled.includes("from \"../server/room.mjs\""), "no external imports left");
});
