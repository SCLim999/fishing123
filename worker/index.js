/* Cloudflare Worker + Durable Objects：线上联机与云端档案服务器
 *
 * - FishingRoom：每个房间一个 Durable Object 实例，复用 server/room.mjs。
 * - PlayerVault：全局 SQLite Durable Object，承载云端存档、战绩历史与周挑战榜单（无需额外配置 D1 即可在免费方案运行；若绑定了 env.DB 也可无缝扩展）。
 */
import { Room } from "../server/room.mjs";
import { getWeeklyChallenge, getActiveEvent, levelFromXp } from "../shared/catalog.mjs";

const TICK_MS     = 100;
const MAX_WS_BYTES = 2048;

const CORS_HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET,POST,OPTIONS",
  "access-control-allow-headers": "content-type,authorization",
};

function jsonRes(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...CORS_HEADERS },
  });
}

async function sha256Hex(str) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (url.pathname === "/" || url.pathname === "/health") {
      return new Response("宝藏海湾联机服务器在跑。用 /room?room=XXXX 建立 WebSocket。", {
        headers: { "content-type": "text/plain; charset=utf-8", ...CORS_HEADERS },
      });
    }

    if (url.pathname === "/api/config") {
      const now = new Date();
      return jsonRes({
        v: 2,
        weekly: getWeeklyChallenge(now),
        event: getActiveEvent(now),
        serverTime: Date.now(),
      });
    }

    if (url.pathname.startsWith("/api/")) {
      if (!env.VAULT) return jsonRes({ error: "vault_unavailable" }, 503);
      const stub = env.VAULT.get(env.VAULT.idFromName("GLOBAL"));
      return stub.fetch(request);
    }

    if (url.pathname !== "/room") return new Response("Not found", { status: 404 });
    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response("需要 WebSocket 升级请求", { status: 426 });
    }

    const rawRoom = (url.searchParams.get("room") || "LOBBY").toUpperCase().replace(/[^A-Z0-9_-]/g, "");
    const name = (rawRoom || "LOBBY").slice(0, 16);
    const stub = env.ROOMS.get(env.ROOMS.idFromName(name));
    return stub.fetch(request);
  },
};

export class FishingRoom {
  constructor(state, env) {
    this.state   = state;
    this.clients = new Map();
    this.nextId  = 1;
    this.timer   = null;
    this.room = new Room((id, msg) => {
      const ws = this.clients.get(id);
      if (!ws) return;
      try { ws.send(JSON.stringify(msg)); } catch (_) { this.drop(id); }
    });
  }

  async fetch(request) {
    const url   = new URL(request.url);
    const pname = url.searchParams.get("name") || "船长";
    const spec  = url.searchParams.get("spec") === "1";
    const token = url.searchParams.get("token") || "";
    const level = +(url.searchParams.get("lv") || 1);
    const skin  = url.searchParams.get("skin") || "classic";
    const pair  = new WebSocketPair();
    const [client, server] = [pair[0], pair[1]];
    const tempId = this.nextId++;

    server.accept();
    this.clients.set(tempId, server);
    const joined = this.room.join(tempId, pname, spec, { token, level, skin });
    if (!joined) {
      this.clients.delete(tempId);
      try { server.close(1008, "Room full"); } catch (_) {}
      return new Response(null, { status: 101, webSocket: client });
    }
    const id = joined.id;
    if (id !== tempId) {
      this.clients.delete(tempId);
      const oldWs = this.clients.get(id);
      if (oldWs && oldWs !== server) { try { oldWs.close(1000, "Replaced"); } catch (_) {} }
      this.clients.set(id, server);
    }
    this.ensureTicking();

    server.addEventListener("message", ev => {
      if (typeof ev.data !== "string" || ev.data.length > MAX_WS_BYTES) return;
      let msg;
      try { msg = JSON.parse(ev.data); } catch (_) { return; }
      this.room.message(id, msg);
    });
    const bye = () => this.drop(id, server);
    server.addEventListener("close", bye);
    server.addEventListener("error", bye);

    return new Response(null, { status: 101, webSocket: client });
  }

  drop(id, wsRef = null) {
    if (wsRef && this.clients.get(id) !== wsRef) return;
    this.clients.delete(id);
    this.room.leave(id);
    if (!this.clients.size && this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  ensureTicking() {
    if (this.timer) return;
    this.timer = setInterval(() => {
      try { this.room.update(TICK_MS / 1000); } catch (_) {}
    }, TICK_MS);
  }
}

export class PlayerVault {
  constructor(state, env) {
    this.state = state;
    this.sql   = state.storage.sql;
    this.initSchema();
  }

  initSchema() {
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS players (
        id TEXT PRIMARY KEY,
        handle TEXT,
        recovery_hash TEXT NOT NULL,
        xp INTEGER NOT NULL DEFAULT 0,
        level INTEGER NOT NULL DEFAULT 1,
        coins INTEGER NOT NULL DEFAULT 0,
        shards INTEGER NOT NULL DEFAULT 0,
        boat_json TEXT NOT NULL DEFAULT '{}',
        best_json TEXT NOT NULL DEFAULT '{}',
        seen_json TEXT NOT NULL DEFAULT '[]',
        achv_json TEXT NOT NULL DEFAULT '[]',
        unlocks_json TEXT NOT NULL DEFAULT '{}',
        revision INTEGER NOT NULL DEFAULT 1,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS matches (
        id TEXT PRIMARY KEY,
        player_id TEXT NOT NULL,
        mode TEXT NOT NULL,
        room_code TEXT,
        map_id TEXT NOT NULL,
        scene_id TEXT NOT NULL,
        dur_sec INTEGER NOT NULL,
        score INTEGER NOT NULL,
        rank_pos INTEGER,
        team_win INTEGER,
        coins_earned INTEGER NOT NULL DEFAULT 0,
        xp_earned INTEGER NOT NULL DEFAULT 0,
        summary_json TEXT NOT NULL,
        played_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_matches_player ON matches(player_id, played_at DESC);
      CREATE TABLE IF NOT EXISTS challenge_scores (
        challenge_key TEXT NOT NULL,
        player_id TEXT NOT NULL,
        handle TEXT NOT NULL,
        score INTEGER NOT NULL,
        summary_json TEXT NOT NULL,
        updated_at INTEGER NOT NULL,
        PRIMARY KEY (challenge_key, player_id)
      );
      CREATE INDEX IF NOT EXISTS idx_challenge_top ON challenge_scores(challenge_key, score DESC);
    `);
  }

  async fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname;
    let body = {};
    if (request.method === "POST") {
      try { body = await request.json(); } catch (_) { return jsonRes({ error: "bad_json" }, 400); }
    }

    if (path === "/api/auth/register" && request.method === "POST") {
      const id = crypto.randomUUID();
      const rawCode = "COVE-" + crypto.randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase();
      const hash = await sha256Hex(rawCode);
      const handle = String(body.handle || "Captain").replace(/[\x00-\x1f\x7f<>]/g, "").trim().slice(0, 16) || "Captain";
      const now = Date.now();
      this.sql.exec(
        `INSERT INTO players (id, handle, recovery_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?)`,
        id, handle, hash, now, now
      );
      return jsonRes({ playerId: id, recoveryCode: rawCode, handle, revision: 1 });
    }

    if (path === "/api/auth/recover" && request.method === "POST") {
      const code = String(body.recoveryCode || "").trim().toUpperCase();
      if (!code) return jsonRes({ error: "missing_code" }, 400);
      const hash = await sha256Hex(code);
      const rows = this.sql.exec(`SELECT * FROM players WHERE recovery_hash = ? LIMIT 1`, hash).toArray();
      if (!rows.length) return jsonRes({ error: "not_found" }, 404);
      return jsonRes({ profile: this.hydratePlayer(rows[0]) });
    }

    if (path === "/api/profile" && request.method === "GET") {
      const id = url.searchParams.get("playerId") || "";
      const code = (url.searchParams.get("code") || "").trim().toUpperCase();
      if (!id || !code) return jsonRes({ error: "unauthorized" }, 401);
      const p = await this.authPlayer(id, code);
      if (!p) return jsonRes({ error: "unauthorized" }, 401);
      const history = this.sql.exec(
        `SELECT * FROM matches WHERE player_id = ? ORDER BY played_at DESC LIMIT 30`, id
      ).toArray();
      return jsonRes({ profile: this.hydratePlayer(p), matches: history });
    }

    if (path === "/api/profile/sync" && request.method === "POST") {
      const p = await this.authPlayer(body.playerId, body.recoveryCode);
      if (!p) return jsonRes({ error: "unauthorized" }, 401);
      const inc = body.save || {};
      const cur = this.hydratePlayer(p);

      // 确定性合并：图鉴/成就取并集，最高分/升级取较大值，XP 取较大值
      const seen = [...new Set([...cur.seen, ...(Array.isArray(inc.seen) ? inc.seen : [])])].slice(0, 64);
      const achv = [...new Set([...cur.achv, ...(Array.isArray(inc.achv) ? inc.achv : [])])].slice(0, 64);
      const best = { ...cur.best };
      if (inc.best && typeof inc.best === "object") {
        for (const k of ["30", "60", "120"]) best[k] = Math.max(+best[k] || 0, Math.min(200000, +inc.best[k] || 0));
      }
      const boat = { ...cur.boat };
      if (inc.boat && typeof inc.boat === "object") {
        for (const k of ["line", "hook", "winch", "hull", "luck"]) {
          boat[k] = Math.max(+boat[k] || 0, Math.min(5, Math.max(0, Math.floor(+inc.boat[k] || 0))));
        }
      }
      const xp     = Math.max(cur.xp, Math.max(0, Math.floor(+inc.xp || 0)));
      const level  = levelFromXp(xp).lv;
      const coins  = (body.forceClientCoins ? Math.max(0, Math.floor(+inc.coins || 0)) : Math.max(cur.coins, Math.floor(+inc.coins || 0)));
      const shards = Math.min(5, Math.max(cur.shards, Math.floor(+inc.shards || 0)));
      const handle = String(inc.handle || cur.handle || "Captain").replace(/[\x00-\x1f\x7f<>]/g, "").trim().slice(0, 16) || cur.handle;
      const unlocks = {
        maps: [...new Set([...(cur.unlocks.maps || []), ...((inc.unlocks && inc.unlocks.maps) || [])])],
        skins: [...new Set([...(cur.unlocks.skins || []), ...((inc.unlocks && inc.unlocks.skins) || [])])],
        selectedSkin: String((inc.unlocks && inc.unlocks.selectedSkin) || cur.unlocks.selectedSkin || "classic").slice(0, 16),
      };
      const rev = cur.revision + 1;
      const now = Date.now();
      this.sql.exec(
        `UPDATE players SET handle=?, xp=?, level=?, coins=?, shards=?, boat_json=?, best_json=?, seen_json=?, achv_json=?, unlocks_json=?, revision=?, updated_at=? WHERE id=?`,
        handle, xp, level, coins, shards,
        JSON.stringify(boat), JSON.stringify(best), JSON.stringify(seen),
        JSON.stringify(achv), JSON.stringify(unlocks), rev, now, p.id
      );
      const updated = this.sql.exec(`SELECT * FROM players WHERE id = ?`, p.id).toArray()[0];
      return jsonRes({ profile: this.hydratePlayer(updated) });
    }

    if (path === "/api/matches" && request.method === "POST") {
      const p = await this.authPlayer(body.playerId, body.recoveryCode);
      if (!p) return jsonRes({ error: "unauthorized" }, 401);
      const m = body.match || {};
      const score = Math.min(250000, Math.max(0, Math.floor(+m.score || 0)));
      const dur   = Math.min(180, Math.max(15, Math.floor(+m.dur || 60)));
      const mid   = crypto.randomUUID();
      const now   = Date.now();
      this.sql.exec(
        `INSERT INTO matches (id, player_id, mode, room_code, map_id, scene_id, dur_sec, score, rank_pos, team_win, coins_earned, xp_earned, summary_json, played_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        mid, p.id, String(m.mode || "solo").slice(0, 16),
        m.room ? String(m.room).slice(0, 16) : null,
        String(m.map || "open").slice(0, 16),
        String(m.scene || "day").slice(0, 16),
        dur, score, m.rank ? Math.floor(+m.rank) : null,
        m.teamWin != null ? (m.teamWin ? 1 : 0) : null,
        Math.max(0, Math.floor(+m.coins || 0)),
        Math.max(0, Math.floor(+m.xp || 0)),
        JSON.stringify(m.summary || {}).slice(0, 1024),
        now
      );
      if (m.challengeKey && score > 0) {
        const ckey = String(m.challengeKey).slice(0, 24);
        const existing = this.sql.exec(
          `SELECT score FROM challenge_scores WHERE challenge_key = ? AND player_id = ?`, ckey, p.id
        ).toArray();
        if (!existing.length || score > existing[0].score) {
          this.sql.exec(
            `INSERT INTO challenge_scores (challenge_key, player_id, handle, score, summary_json, updated_at)
             VALUES (?, ?, ?, ?, ?, ?)
             ON CONFLICT(challenge_key, player_id) DO UPDATE SET handle=excluded.handle, score=excluded.score, summary_json=excluded.summary_json, updated_at=excluded.updated_at`,
            ckey, p.id, p.handle || "Captain", score, JSON.stringify(m.summary || {}).slice(0, 512), now
          );
        }
      }
      return jsonRes({ ok: true, id: mid });
    }

    if (path === "/api/leaderboard" && request.method === "GET") {
      const ckey = String(url.searchParams.get("key") || "").slice(0, 24);
      if (!ckey) return jsonRes({ entries: [] });
      const rows = this.sql.exec(
        `SELECT player_id, handle, score, updated_at FROM challenge_scores WHERE challenge_key = ? ORDER BY score DESC LIMIT 50`,
        ckey
      ).toArray();
      return jsonRes({ key: ckey, entries: rows });
    }

    return jsonRes({ error: "not_found" }, 404);
  }

  async authPlayer(id, code) {
    if (!id || !code) return null;
    const hash = await sha256Hex(String(code).trim().toUpperCase());
    const rows = this.sql.exec(`SELECT * FROM players WHERE id = ? AND recovery_hash = ? LIMIT 1`, String(id), hash).toArray();
    return rows.length ? rows[0] : null;
  }

  hydratePlayer(row) {
    const parse = (s, fb) => { try { return JSON.parse(s || ""); } catch (_) { return fb; } };
    return {
      playerId: row.id,
      handle: row.handle,
      xp: row.xp,
      level: row.level,
      coins: row.coins,
      shards: row.shards,
      boat: parse(row.boat_json, {}),
      best: parse(row.best_json, {}),
      seen: parse(row.seen_json, []),
      achv: parse(row.achv_json, []),
      unlocks: parse(row.unlocks_json, { maps: [], skins: ["classic"], selectedSkin: "classic" }),
      revision: row.revision,
    };
  }
}
