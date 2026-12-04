/* 本地联机 + API 开发服务器（开发 / 测试用）
 *
 *   npm install ws
 *   node server/local.mjs
 *
 * 线上请用 worker/（Cloudflare），这份只是让房间逻辑与 /api/* 在本机跑起来测。
 */
import http from "node:http";
import crypto from "node:crypto";
import { WebSocketServer } from "ws";
import { Room } from "./room.mjs";
import { getWeeklyChallenge, getActiveEvent, levelFromXp } from "../shared/catalog.mjs";

const PORT         = Number(process.env.PORT || 8787);
const TICK         = 100;
const MAX_WS_BYTES = 2048;

const rooms = new Map();
const vault = { players: new Map(), matches: [], challenges: new Map() };

function getRoom(name) {
  let entry = rooms.get(name);
  if (!entry) {
    const clients = new Map();
    const room = new Room((id, msg) => {
      const ws = clients.get(id);
      if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg));
    }, name);
    entry = { room, clients };
    rooms.set(name, entry);
  }
  return entry;
}

const sha256 = s => crypto.createHash("sha256").update(s).digest("hex");
const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET,POST,OPTIONS",
  "access-control-allow-headers": "content-type",
};
function sendJson(res, data, status = 200) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", ...cors });
  res.end(JSON.stringify(data));
}
async function readJson(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"); } catch (_) { return {}; }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  if (req.method === "OPTIONS") { res.writeHead(204, cors); res.end(); return; }
  if (url.pathname === "/" || url.pathname === "/health") {
    res.writeHead(200, { "content-type": "text/plain; charset=utf-8", ...cors });
    res.end("宝藏海湾本地服务器在跑。");
    return;
  }
  if (url.pathname === "/api/config") {
    const now = new Date();
    sendJson(res, { v: 2, weekly: getWeeklyChallenge(now), event: getActiveEvent(now), serverTime: Date.now() });
    return;
  }
  if (url.pathname === "/api/auth/register" && req.method === "POST") {
    const body = await readJson(req);
    const id = crypto.randomUUID();
    const code = "COVE-" + crypto.randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase();
    const handle = String(body.handle || "Captain").slice(0, 16);
    vault.players.set(id, {
      playerId: id, handle, recoveryHash: sha256(code),
      xp: 0, level: 1, coins: 0, shards: 0, boat: {}, best: {}, seen: [], achv: [],
      unlocks: { maps: [], skins: ["classic"], selectedSkin: "classic" }, revision: 1,
    });
    sendJson(res, { playerId: id, recoveryCode: code, handle, revision: 1 });
    return;
  }
  if (url.pathname === "/api/auth/recover" && req.method === "POST") {
    const body = await readJson(req);
    const hash = sha256(String(body.recoveryCode || "").trim().toUpperCase());
    const found = [...vault.players.values()].find(p => p.recoveryHash === hash);
    if (!found) return sendJson(res, { error: "not_found" }, 404);
    const { recoveryHash: _, ...profile } = found;
    sendJson(res, { profile });
    return;
  }
  if (url.pathname === "/api/profile/sync" && req.method === "POST") {
    const body = await readJson(req);
    const p = vault.players.get(body.playerId);
    if (!p || p.recoveryHash !== sha256(String(body.recoveryCode || "").trim().toUpperCase())) {
      return sendJson(res, { error: "unauthorized" }, 401);
    }
    const inc = body.save || {};
    p.seen = [...new Set([...p.seen, ...(inc.seen || [])])];
    p.achv = [...new Set([...p.achv, ...(inc.achv || [])])];
    p.xp   = Math.max(p.xp, Math.floor(+inc.xp || 0));
    p.level = levelFromXp(p.xp).lv;
    p.coins = Math.max(p.coins, Math.floor(+inc.coins || 0));
    p.shards = Math.min(5, Math.max(p.shards, Math.floor(+inc.shards || 0)));
    p.boat = { ...p.boat, ...(inc.boat || {}) };
    p.best = { ...p.best, ...(inc.best || {}) };
    p.revision++;
    const { recoveryHash: _, ...profile } = p;
    sendJson(res, { profile });
    return;
  }
  if (url.pathname === "/api/leaderboard" && req.method === "GET") {
    const key = url.searchParams.get("key") || "";
    const map = vault.challenges.get(key) || new Map();
    const entries = [...map.values()].sort((a, b) => b.score - a.score).slice(0, 50);
    sendJson(res, { key, entries });
    return;
  }
  sendJson(res, { error: "not_found" }, 404);
});

const wss = new WebSocketServer({ server });
let nextClientId = 1;

wss.on("connection", (ws, req) => {
  const url    = new URL(req.url, "http://x");
  const rawRoom = (url.searchParams.get("room") || "LOBBY").toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  const rname  = (rawRoom || "LOBBY").slice(0, 16);
  const pname  = url.searchParams.get("name") || "船长";
  const spec   = url.searchParams.get("spec") === "1";
  const token  = url.searchParams.get("token") || "";
  const level  = +(url.searchParams.get("lv") || 1);
  const skin   = url.searchParams.get("skin") || "classic";
  const tempId = nextClientId++;
  const entry  = getRoom(rname);

  entry.clients.set(tempId, ws);
  const joined = entry.room.join(tempId, pname, spec, { token, level, skin });
  if (!joined) {
    entry.clients.delete(tempId);
    ws.close(1008, "Room full");
    return;
  }
  const id = joined.id;
  if (id !== tempId) {
    entry.clients.delete(tempId);
    entry.clients.set(id, ws);
  }
  console.log(`+ ${joined.name}#${id}${spec ? "（观战）" : ""} → 房间 ${rname}（${entry.room.players.size} 人）`);

  ws.on("message", data => {
    const str = typeof data === "string" ? data : data.toString("utf8");
    if (str.length > MAX_WS_BYTES) return;
    let msg; try { msg = JSON.parse(str); } catch (_) { return; }
    entry.room.message(id, msg);
  });

  ws.on("close", () => {
    if (entry.clients.get(id) === ws) {
      entry.clients.delete(id);
      entry.room.leave(id);
    }
    console.log(`- #${id} 离开 ${rname}（剩 ${entry.room.players.size} 人）`);
    if (entry.room.empty) rooms.delete(rname);
  });

  ws.on("error", () => {});
});

setInterval(() => {
  for (const [rname, entry] of rooms) {
    entry.room.update(TICK / 1000);
    if (entry.room.empty) rooms.delete(rname);
  }
}, TICK);

server.listen(PORT, () => {
  console.log(`宝藏海湾联机服务器 ws://localhost:${PORT} 已启动`);
});
