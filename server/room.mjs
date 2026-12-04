/* 宝藏海湾 · 联机房间逻辑 (v2)
 *
 * 只有纯逻辑，不碰任何运行时 API，同一份代码给两处共用：
 *   - worker/index.js       Cloudflare Durable Object（线上）
 *   - server/local.mjs      Node + ws（本地开发和自动化测试）
 *
 * 复用 shared/catalog.mjs，保证物种、地图、倍率与客户端完全一致。
 */
import {
  GAME_TIME, DURATIONS, FEVER_MULT, OVER_HOLD, READY_LOCK_OVER,
  MAX_ITEMS, MAX_CHAIN, MAX_WINCH, RAM_CD_SERVER, RAM_IMMUNE,
  BASE_W, SEA_Y, FLOOR_Y, TOP, SPAN,
  SPEED, KINDS, MAPS, SCENES,
  feverAt, bonusCap, maxClock, timeBonus, clamp, estimateItemPos,
} from "../shared/catalog.mjs";

export { GAME_TIME, DURATIONS, FEVER_MULT, OVER_HOLD, feverAt, bonusCap, RAM_CD_SERVER as RAM_CD, RAM_IMMUNE };

export const MAX_FISHERS = 8;
export const MAX_SPECS   = 16;
export const RECONNECT_GRACE_MS = 15000;

export const SCENE_W = Object.fromEntries(Object.entries(SCENES).map(([k, v]) => [k, v.w]));
export const MAP_W   = Object.fromEntries(Object.entries(MAPS).filter(([, v]) => v.w > 0).map(([k, v]) => [k, v.w]));
export const MAP_MUL = Object.fromEntries(Object.entries(MAPS).map(([k, v]) => [k, v.mul || {}]));

// 联机出鱼表：排除 soloOnly（碎片、鲨鱼），其余（含鲸鱼/蝠鲼/海马/龙虾/海星及新增稀有物种）全部同步
export const SPEC = Object.fromEntries(
  Object.entries(KINDS)
    .filter(([, v]) => !v.soloOnly)
    .map(([k, v]) => [k, {
      score: v.score,
      w: v.onlineOnly ? (v.onlineW || 5) : v.w,
      depth: v.depth,
      move: v.move,
      hw: v.hw,
      hh: v.hh,
      hazard: !!v.hazard,
      penalty: v.penalty || 0,
      power: !!v.power,
      addTime: v.addTime || 0,
      ink: v.power === "ink",
      relic: !!v.relic,
    }])
);

const POOL = Object.keys(SPEC).filter(k => SPEC[k].w > 0);
const weightOf = (k, map) => {
  const mp = MAPS[map] || MAPS.open;
  const mul = mp.mul || {};
  const add = (mp.add && mp.add[k]) || 0;
  return SPEC[k].w * (mul[k] != null ? mul[k] : 1) + add;
};

function pickWeighted(weightsMap, fallback) {
  const ids = Object.keys(weightsMap);
  const total = ids.reduce((a, k) => a + weightsMap[k], 0);
  let r = Math.random() * total;
  for (const k of ids) { if ((r -= weightsMap[k]) <= 0) return k; }
  return fallback;
}

const rand = (a, b) => a + Math.random() * (b - a);
const sanitizeName = (raw, fallback) => {
  const clean = String(raw || "").replace(/[\x00-\x1f\x7f<>]/g, "").trim().slice(0, 12);
  return clean || fallback;
};
const makeToken = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export class Room {
  /** @param send  (clientId, msg) => void
   *  @param name  房间名，仅用于日志 */
  constructor(send, name = "") {
    this.sendTo = send;
    this.name   = name;
    this.players = new Map();      // id -> player
    this.items   = new Map();      // id -> item
    this.nextId  = 1;
    this.state   = "lobby";        // lobby | playing | over
    this.roundTime = GAME_TIME;
    this.scene = "day";
    this.map   = "open";
    this.selectedMap = "auto";     // lobby 中房主可选 "auto" 或特定地图
    this.mode  = "ffa";            // ffa | coop | team
    this.coop  = false;
    this.target = 0;
    this.hostId = null;
    this.timeLeft = GAME_TIME;
    this.fever = false;
    this.bonusGiven = 0;
    this.spawnTimer = 0;
    this.chestTimer = 5;
    this.bossTimer  = 18;
    this.schoolTimer = 14;
    this.overAt = 0;
    this.readyLockUntil = 0;
    this.hooksDirty = false;
  }

  broadcast(msg, except = null) {
    for (const [id, p] of this.players) {
      if (id !== except && !p.disconnectedAt) this.sendTo(id, msg);
    }
  }

  activeFishers() {
    return [...this.players.values()].filter(p => !p.spec);
  }

  playerList() {
    return this.activeFishers()
      .map(p => ({
        id: p.id, name: p.name, score: p.score,
        team: p.team, ready: !!p.ready, level: p.level || 1, skin: p.skin || "classic",
      }))
      .sort((a, b) => b.score - a.score);
  }

  teamScores() {
    let red = 0, blue = 0;
    for (const p of this.activeFishers()) {
      if (p.team === "red") red += p.score;
      else if (p.team === "blue") blue += p.score;
    }
    return { red, blue };
  }

  specCount() {
    let n = 0;
    for (const p of this.players.values()) if (p.spec && !p.disconnectedAt) n++;
    return n;
  }

  itemList() { return [...this.items.values()].map(this.wire); }
  wire(it) {
    return {
      id: it.id, kind: it.kind, x: Math.round(it.x), y: Math.round(it.y),
      vx: Math.round(it.vx * 10) / 10, life: Math.round(it.life * 10) / 10,
    };
  }

  pickBalancedTeam() {
    let r = 0, b = 0;
    for (const p of this.activeFishers()) {
      if (p.team === "red") r++;
      else if (p.team === "blue") b++;
    }
    return r <= b ? "red" : "blue";
  }

  ensureHost() {
    if (this.hostId != null) {
      const cur = this.players.get(this.hostId);
      if (cur && !cur.spec && !cur.disconnectedAt) return;
    }
    const first = [...this.players.values()].find(p => !p.spec && !p.disconnectedAt);
    this.hostId = first ? first.id : null;
  }

  lobbyPayload() {
    this.ensureHost();
    return {
      t: "lobby",
      hostId: this.hostId,
      dur: this.roundTime,
      mode: this.mode,
      coop: this.mode === "coop",
      selectedMap: this.selectedMap,
      players: this.playerList(),
      specs: this.specCount(),
    };
  }

  join(id, name, spec = false, opts = {}) {
    const now = Date.now();
    // 断线重连恢复
    if (opts.token) {
      for (const p of this.players.values()) {
        if (p.token === opts.token && p.disconnectedAt && (now - p.disconnectedAt) <= RECONNECT_GRACE_MS) {
          p.disconnectedAt = 0;
          p.name = sanitizeName(name, p.name);
          if (opts.level) p.level = clamp(+opts.level || 1, 1, 50);
          if (opts.skin) p.skin = String(opts.skin).slice(0, 16);
          this.ensureHost();
          this.sendTo(p.id, {
            t: "welcome", v: 2, you: p.id, token: p.token, reconnected: true,
            state: this.state, time: Math.ceil(this.timeLeft),
            fever: this.fever, dur: this.roundTime, scene: this.scene, map: this.map,
            selectedMap: this.selectedMap, spec: p.spec, mode: this.mode,
            coop: this.mode === "coop", target: this.target, hostId: this.hostId,
            teams: this.teamScores(), players: this.playerList(),
            items: this.itemList(), specs: this.specCount(),
          });
          this.broadcast({ t: "rejoined", id: p.id, name: p.name }, p.id);
          return p;
        }
      }
    }

    const fishers = this.activeFishers().length;
    const specs   = this.specCount();
    if (!spec && fishers >= MAX_FISHERS) {
      this.sendTo(id, { t: "error", code: "ROOM_FULL", msg: "Room is full" });
      return null;
    }
    if (spec && specs >= MAX_SPECS) {
      this.sendTo(id, { t: "error", code: "SPEC_FULL", msg: "Spectator limit reached" });
      return null;
    }

    const cleanName = sanitizeName(name, spec ? "观众" : "船长");
    const p = {
      id,
      name: cleanName,
      score: 0,
      combo: 0,
      spec: !!spec,
      team: spec ? null : this.pickBalancedTeam(),
      ready: false,
      level: clamp(+opts.level || 1, 1, 50),
      skin: String(opts.skin || "classic").slice(0, 16),
      token: makeToken(),
      disconnectedAt: 0,
      castChain: 0,
      lastHookAt: now,
      rates: {},
      hook: { x: BASE_W / 2, y: SEA_Y, st: "idle", n: 0, s: BASE_W / 2 },
    };
    this.players.set(id, p);
    this.ensureHost();

    this.sendTo(id, {
      t: "welcome", v: 2, you: id, token: p.token,
      state: this.state, time: Math.ceil(this.timeLeft),
      fever: this.fever, dur: this.roundTime, scene: this.scene, map: this.map,
      selectedMap: this.selectedMap, spec: p.spec, mode: this.mode,
      coop: this.mode === "coop", target: this.target, hostId: this.hostId,
      teams: this.teamScores(), players: this.playerList(),
      items: this.itemList(), specs: this.specCount(),
    });
    this.broadcast({
      t: "joined",
      p: { id: p.id, name: p.name, score: 0, spec: p.spec, team: p.team, ready: p.ready, level: p.level, skin: p.skin },
      hostId: this.hostId,
      specs: this.specCount(),
    }, id);
    return p;
  }

  leave(id, immediate = false) {
    const p = this.players.get(id);
    if (!p) return;
    if (!immediate && !p.spec && this.state === "playing") {
      // 对局中保留短暂断线保护窗口，等待重连
      p.disconnectedAt = Date.now();
      this.ensureHost();
      return;
    }
    this.players.delete(id);
    this.ensureHost();
    this.broadcast({ t: "left", id, hostId: this.hostId, specs: this.specCount() });
    if (!this.players.size) this.reset("lobby");
  }

  get empty() {
    for (const p of this.players.values()) if (!p.disconnectedAt) return false;
    return this.players.size === 0;
  }

  checkRate(p, key, windowMs, maxCount) {
    const now = Date.now();
    let bucket = p.rates[key];
    if (!bucket || now - bucket.start >= windowMs) {
      bucket = { start: now, count: 0 };
      p.rates[key] = bucket;
    }
    bucket.count++;
    return bucket.count <= maxCount;
  }

  message(id, msg) {
    const p = this.players.get(id);
    if (!p || !msg || typeof msg.t !== "string") return;

    const now = Date.now();

    switch (msg.t) {
      case "lobby_cfg": {
        if (p.spec || id !== this.hostId || this.state === "playing") return;
        if (!this.checkRate(p, "cfg", 1000, 10)) return;
        if (DURATIONS.includes(+msg.dur)) this.roundTime = +msg.dur;
        if (msg.mode === "ffa" || msg.mode === "coop" || msg.mode === "team") {
          this.mode = msg.mode;
          this.coop = msg.mode === "coop";
        }
        if (typeof msg.map === "string") {
          this.selectedMap = (msg.map === "auto" || (MAPS[msg.map] && MAPS[msg.map].w > 0)) ? msg.map : "auto";
        }
        this.broadcast(this.lobbyPayload());
        break;
      }

      case "team": {
        if (p.spec || this.state === "playing") return;
        if (!this.checkRate(p, "team", 1000, 8)) return;
        if (msg.team === "red" || msg.team === "blue") {
          p.team = msg.team;
          this.broadcast(this.lobbyPayload());
        }
        break;
      }

      case "ready": {
        if (p.spec) return; // 观众无权开局
        if (!this.checkRate(p, "ready", 500, 2)) return;
        if (this.state === "over" && now < this.readyLockUntil) return;
        if (this.state === "playing") return;

        if (msg.lobby) {
          p.ready = msg.ready !== false;
          this.broadcast(this.lobbyPayload());
          const fishers = this.activeFishers().filter(x => !x.disconnectedAt);
          const allReady = fishers.length > 0 && fishers.every(x => x.ready);
          if ((msg.launch && id === this.hostId) || allReady) {
            const m = msg.mode || (msg.coop ? "coop" : this.mode);
            this.startRound(+msg.dur || this.roundTime, !!msg.coop, m, msg.map || this.selectedMap);
          }
          break;
        }
        // 兼容 v1 客户端及 check-worker 探针：直接发 ready 立即开局
        const mode = msg.mode || (msg.coop ? "coop" : "ffa");
        this.startRound(+msg.dur, !!msg.coop, mode, msg.map);
        break;
      }

      case "emote": {
        if (now - (p.lastEmote || 0) < 700) return;
        p.lastEmote = now;
        const e = Math.max(0, Math.min(5, Math.floor(+msg.e || 0)));
        this.broadcast({ t: "emote", by: id, e });
        break;
      }

      case "ram": {
        if (this.state !== "playing" || p.spec) return;
        const tgt = this.players.get(+msg.id);
        if (!tgt || tgt.id === id || tgt.spec || tgt.disconnectedAt) return;
        if (this.mode === "team" && p.team && p.team === tgt.team) return; // 团队战禁友伤
        if (now - (p.lastRam || 0) < RAM_CD_SERVER * 1000) return;
        if (now - (tgt.lastRammed || 0) < RAM_IMMUNE * 1000) return;
        p.lastRam = now;
        tgt.lastRammed = now;
        this.broadcast({ t: "rammed", by: id, to: tgt.id });
        break;
      }

      case "hook": {
        if (p.spec) return;
        if (!this.checkRate(p, "hook", 1000, 25)) return;
        const h = p.hook;
        const prevSt = h.st;
        h.x  = clamp(+msg.x || 0, 0, BASE_W);
        h.y  = clamp(+msg.y || 0, 0, FLOOR_Y);
        h.st = msg.st === "down" || msg.st === "up" ? msg.st : "idle";
        h.n  = clamp(+msg.n || 0, 0, MAX_CHAIN + MAX_WINCH);
        h.s  = Number.isFinite(+msg.s) ? clamp(+msg.s, 0, BASE_W) : h.x;
        if (prevSt === "idle" && h.st !== "idle") p.castChain = 0;
        p.lastHookAt = now;
        this.hooksDirty = true;
        break;
      }

      case "grab": {
        if (this.state !== "playing" || p.spec) return;
        if (!this.checkRate(p, "grab", 1000, 20)) return;
        const it = this.items.get(+msg.id);
        if (!it) return;

        // 合法性校验：必须下钩状态、未超串钩上限、目标处于钩子合理触及范围内
        const hookActive = p.hook.st === "up" || p.hook.st === "down" || (now - p.lastHookAt) < 400;
        if (!hookActive) return;
        if (p.castChain >= MAX_CHAIN + MAX_WINCH) return;

        const spec = SPEC[it.kind];
        if (!spec) return;
        const elapsed = (now - it.bornAt) / 1000;
        const est = estimateItemPos(it, elapsed, BASE_W);
        const reachX = (spec.hw || 30) * 2.65 + 95;
        const reachY = (spec.hh || 30) * 2.65 + 150;
        if (Math.abs(p.hook.x - est.x) > est.tolX + reachX || Math.abs(p.hook.y - est.y) > est.tolY + reachY) {
          return;
        }

        this.items.delete(it.id);
        p.castChain++;

        // 爆点必须接近估算坐标，防止恶意跨全屏引爆
        let bx = Number.isFinite(+msg.x) ? clamp(+msg.x, 0, BASE_W) : est.x;
        let by = Number.isFinite(+msg.y) ? clamp(+msg.y, SEA_Y, FLOOR_Y) : est.y;
        if (Math.abs(bx - est.x) > est.tolX + 60 || Math.abs(by - est.y) > est.tolY + 60) {
          bx = est.x;
          by = est.y;
        }

        const cap = maxClock(this.roundTime);
        if (spec.power) {
          let add = 0;
          if (spec.addTime) {
            add = spec.addTime;
            this.timeLeft = Math.min(cap, this.timeLeft + add);
          }
          this.broadcast({
            t: "grabbed", id: it.id, by: id, kind: it.kind, gained: 0,
            score: p.score, combo: p.combo, bonus: add,
            teams: this.teamScores(),
            x: Math.round(bx), y: Math.round(by), time: Math.ceil(this.timeLeft),
          });
          break;
        }
        if (spec.hazard) {
          p.combo = 0;
          if (spec.penalty) this.timeLeft = Math.max(0.1, this.timeLeft - spec.penalty);
          this.broadcast({
            t: "grabbed", id: it.id, by: id, kind: it.kind, gained: 0,
            score: p.score, combo: 0, bonus: 0,
            teams: this.teamScores(),
            x: Math.round(bx), y: Math.round(by), time: Math.ceil(this.timeLeft),
          });
          break;
        }

        p.combo++;
        const mult   = Math.min(2, 1 + (p.combo - 1) * 0.1) * (this.fever ? FEVER_MULT : 1);
        const gained = Math.round(spec.score * mult);
        p.score += gained;
        let add = 0;
        if (!this.fever) {
          add = Math.min(timeBonus(spec.score), bonusCap(this.roundTime) - this.bonusGiven);
          if (add > 0) {
            this.bonusGiven += add;
            this.timeLeft = Math.min(cap, this.timeLeft + add);
          }
        }
        this.broadcast({
          t: "grabbed", id: it.id, by: id, kind: it.kind, gained,
          score: p.score, combo: p.combo, bonus: add,
          teams: this.teamScores(),
          x: Math.round(bx), y: Math.round(by), time: Math.ceil(this.timeLeft),
        });
        break;
      }

      case "miss":
        if (p.spec || !this.checkRate(p, "miss", 1000, 6)) return;
        p.combo = 0;
        p.castChain = 0;
        break;
    }
  }

  startRound(dur, coop = false, mode = null, reqMap = null) {
    this.roundTime = DURATIONS.includes(+dur) ? +dur : GAME_TIME;
    this.mode = (mode === "ffa" || mode === "coop" || mode === "team") ? mode : (coop ? "coop" : "ffa");
    this.coop = this.mode === "coop";
    this.scene = pickWeighted(SCENE_W, "day");
    const chosenMap = reqMap && reqMap !== "auto" && MAPS[reqMap] && MAPS[reqMap].w > 0 ? reqMap : null;
    this.map = chosenMap || pickWeighted(MAP_W, "open");
    const fishers = Math.max(1, this.activeFishers().length);
    this.target = this.coop ? Math.round(2600 * fishers * (this.roundTime / 60)) : 0;

    this.reset("playing");
    for (const p of this.players.values()) {
      p.score = 0; p.combo = 0; p.ready = false; p.castChain = 0;
    }
    this.broadcast({
      t: "start", time: this.roundTime, dur: this.roundTime,
      scene: this.scene, map: this.map, mode: this.mode,
      coop: this.coop, target: this.target,
      teams: this.teamScores(), players: this.playerList(),
    });
    for (let i = 0; i < 12; i++) this.spawnOne(true);
    this.flushSpawns();
  }

  reset(state) {
    this.state = state;
    this.timeLeft = this.roundTime;
    this.fever = false;
    this.bonusGiven = 0;
    this.spawnTimer = 0;
    this.chestTimer = rand(4, 7);
    this.bossTimer  = rand(15, 25);
    this.schoolTimer = rand(10, 18);
    this.items.clear();
    this.pending = [];
  }

  endRound() {
    this.state = "over";
    this.timeLeft = 0;
    this.overAt = OVER_HOLD;
    this.readyLockUntil = Date.now() + READY_LOCK_OVER * 1000;
    const list = this.playerList();
    const teamSum = list.reduce((a, p) => a + p.score, 0);
    const teams = this.teamScores();
    const winnerTeam = this.mode === "team"
      ? (teams.red > teams.blue ? "red" : teams.blue > teams.red ? "blue" : "draw")
      : undefined;
    this.broadcast({
      t: "over", players: list, dur: this.roundTime,
      mode: this.mode, coop: this.coop, target: this.target,
      team: teamSum, teams, winnerTeam,
      win: this.coop ? teamSum >= this.target : undefined,
    });
  }

  spawnOne(scatter = false, forceKind = null) {
    if (this.items.size >= MAX_ITEMS) return null;
    let kind = forceKind;
    if (!kind) {
      const total = POOL.reduce((a, k) => a + weightOf(k, this.map), 0);
      let r = Math.random() * total;
      for (const k of POOL) { if ((r -= weightOf(k, this.map)) <= 0) { kind = k; break; } }
      if (!kind) kind = POOL.find(k => weightOf(k, this.map) > 0) || POOL[0];
    }
    const spec = SPEC[kind];
    const dir  = Math.random() < 0.5 ? 1 : -1;
    const sp   = SPEED[spec.move] || [20, 50];
    const vx   = rand(sp[0], sp[1]) * dir;
    const it = {
      id: this.nextId++,
      kind,
      x: scatter ? rand(30, BASE_W - 30) : (dir === 1 ? -60 : BASE_W + 60),
      y: spec.move === "crawl" ? FLOOR_Y - 14 : TOP + rand(spec.depth[0], spec.depth[1]) * SPAN,
      vx,
      bornAt: Date.now(),
      life: ["coin", "drift", "rise", "crawl"].includes(spec.move)
        ? rand(13, 20)
        : (BASE_W + 240) / Math.abs(vx) + 1,
    };
    this.items.set(it.id, it);
    (this.pending = this.pending || []).push(this.wire(it));
    return it;
  }

  flushSpawns() {
    if (this.pending && this.pending.length) {
      this.broadcast({ t: "spawn", items: this.pending });
      this.pending = [];
    }
  }

  update(dt) {
    // 清理超时断线玩家
    const now = Date.now();
    for (const [pid, p] of this.players) {
      if (p.disconnectedAt && (now - p.disconnectedAt) > RECONNECT_GRACE_MS) {
        this.leave(pid, true);
      }
    }

    if (this.state === "over") {
      this.overAt -= dt;
      if (this.overAt <= 0) {
        this.reset("lobby");
        this.broadcast(this.lobbyPayload());
      }
      return;
    }
    if (this.state !== "playing") return;

    const wasFever = this.fever;
    this.timeLeft -= dt;
    if (this.timeLeft <= 0) { this.endRound(); return; }
    if (!this.fever && this.timeLeft <= feverAt(this.roundTime)) this.fever = true;

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnOne();
      if (this.fever) this.spawnOne();
      this.spawnTimer = this.fever ? rand(0.22, 0.45) : rand(0.45, 0.9);
    }
    this.chestTimer -= dt;
    if (this.chestTimer <= 0) {
      this.spawnOne(false, "chest");
      this.chestTimer = this.fever ? rand(4, 7) : rand(9, 15);
    }
    this.schoolTimer -= dt;
    if (this.schoolTimer <= 0) {
      const kind = Math.random() < 0.5 ? "small" : "clown";
      const dir  = Math.random() < 0.5 ? 1 : -1;
      const n    = Math.round(rand(9, 14));
      const y    = TOP + rand(0.15, 0.55) * SPAN;
      const vx   = rand(38, 58) * dir;
      const gap  = rand(38, 52);
      for (let i = 0; i < n && this.items.size < MAX_ITEMS + 14; i++) {
        const it = {
          id: this.nextId++, kind,
          x: (dir === 1 ? -40 : BASE_W + 40) - dir * i * gap,
          y: y + Math.sin(i * 0.9) * 12,
          vx, bornAt: now,
          life: (BASE_W + 240) / Math.abs(vx) + 1,
        };
        this.items.set(it.id, it);
        (this.pending = this.pending || []).push(this.wire(it));
      }
      this.schoolTimer = rand(16, 30);
    }
    this.bossTimer -= dt;
    if (this.bossTimer <= 0) {
      let hasBoss = false;
      for (const it of this.items.values()) if (it.kind === "boss") { hasBoss = true; break; }
      if (!hasBoss) this.spawnOne(false, "boss");
      this.bossTimer = this.fever ? rand(12, 20) : rand(22, 34);
    }

    const gone = [];
    for (const it of this.items.values()) {
      it.life -= dt;
      if (it.life <= 0) { this.items.delete(it.id); gone.push(it.id); }
    }
    this.flushSpawns();
    if (gone.length) this.broadcast({ t: "despawn", ids: gone });

    if (this.hooksDirty) {
      const h = {};
      for (const p of this.players.values()) {
        if (p.spec || p.disconnectedAt) continue;
        h[p.id] = [
          Math.round(p.hook.x), Math.round(p.hook.y), p.hook.st, p.hook.n,
          Math.round(p.hook.s != null ? p.hook.s : p.hook.x),
        ];
      }
      this.broadcast({ t: "hooks", h });
      this.hooksDirty = false;
    }

    this.tickAcc = (this.tickAcc || 0) + dt;
    if (this.tickAcc >= 1 || this.fever !== wasFever) {
      this.tickAcc = 0;
      const teamNow = this.coop ? this.playerList().reduce((a, p) => a + p.score, 0) : 0;
      this.broadcast({
        t: "tick", time: Math.ceil(this.timeLeft), fever: this.fever,
        players: this.playerList(), specs: this.specCount(),
        mode: this.mode, coop: this.coop, target: this.target,
        team: teamNow, teams: this.teamScores(),
      });
    }
  }
}
