// ── 存储、存档迁移 (v1 -> v2) 与云端同步 ──
const DUR_KEY   = "treasureCove.dur.v1";
const BEST_KEY  = "treasureCove.best.v3";
const RANK_KEY  = "treasureCove.ranks.v1";
const SEEN_KEY  = "treasureCove.seen.v1";
const DAILY_KEY = "treasureCove.daily.v1";
const NET_KEY   = "treasureCove.server.v1";
const NAME_KEY  = "treasureCove.name.v1";
const BOAT_KEY  = "treasureCove.boat.v1";
const SHARD_KEY = "treasureCove.shards.v1";
const ACHV_KEY  = "treasureCove.achv.v1";
const MUSIC_KEY = "treasureCove.music.v1";
const SAVE_V2   = "treasureCove.save.v2";
const DEFAULT_SERVER = "https://treasure-cove-mp.limcopy.workers.dev";

let roundTime = 60;
try { const d = +localStorage.getItem(DUR_KEY); if (DURATIONS.includes(d)) roundTime = d; } catch (_) {}

function clampInt(v, lo, hi) { v = Math.round(+v || 0); return v < lo ? lo : v > hi ? hi : v; }

let bests = {}, ranks = [];
try { bests = JSON.parse(localStorage.getItem(BEST_KEY) || "{}") || {}; } catch (_) {}
if (!Object.keys(bests).length) {
  try { const old60 = Number(localStorage.getItem("treasureCove.best.v2") || 0); if (old60 > 0) bests = { 60: old60 }; } catch (_) {}
}
try { ranks = JSON.parse(localStorage.getItem(RANK_KEY) || "[]") || []; } catch (_) {}
const bestOf = d => Number(bests[d] || 0);
let best = bestOf(roundTime);

let dailyRec = { date: "", best: 0, plays: 0 };
try { const d = JSON.parse(localStorage.getItem(DAILY_KEY) || "null"); if (d && d.date) dailyRec = d; } catch (_) {}

let seen = new Set();
try { seen = new Set(JSON.parse(localStorage.getItem(SEEN_KEY) || "[]")); } catch (_) {}

const boat = { coins: 0 };
UPGRADES.forEach(u => boat[u.id] = 0);
try {
  const raw = JSON.parse(localStorage.getItem(BOAT_KEY) || "{}");
  boat.coins = Math.max(0, Math.round(+raw.coins || 0));
  UPGRADES.forEach(u => boat[u.id] = clampInt(raw[u.id], 0, u.max));
} catch (_) {}

let shards = 0;
try { shards = clampInt(JSON.parse(localStorage.getItem(SHARD_KEY) || "0"), 0, SHARD_MAX); } catch (_) {}

let achv = new Set();
try { achv = new Set(JSON.parse(localStorage.getItem(ACHV_KEY) || "[]")); } catch (_) {}

// Phase 2 扩展存档包（向后兼容迁移）
const PROFILE = {
  xp: 0,
  plays: 0,
  selectedSkin: "classic",
  dexStats: {},       // { [kindId]: { count, bestPts } }
  history: [],        // 最近 30 局战绩
  weeklyRec: { key: "", best: 0, plays: 0 },
  cloud: { playerId: "", recoveryCode: "", lastSync: 0 },
  lockEnabled: false, // 默认关闭首屏门禁；可通过菜单或 ?lock=1 开启
};
try {
  const v2 = JSON.parse(localStorage.getItem(SAVE_V2) || "null");
  if (v2 && typeof v2 === "object") {
    PROFILE.xp = Math.max(0, Math.floor(+v2.xp || 0));
    PROFILE.plays = Math.max(0, Math.floor(+v2.plays || 0));
    if (v2.selectedSkin) PROFILE.selectedSkin = String(v2.selectedSkin);
    if (v2.dexStats && typeof v2.dexStats === "object") PROFILE.dexStats = v2.dexStats;
    if (Array.isArray(v2.history)) PROFILE.history = v2.history.slice(0, 30);
    if (v2.weeklyRec && v2.weeklyRec.key) PROFILE.weeklyRec = v2.weeklyRec;
    if (v2.cloud && typeof v2.cloud === "object") PROFILE.cloud = v2.cloud;
    PROFILE.lockEnabled = !!v2.lockEnabled;
  }
} catch (_) {}

function saveProfile() {
  try { localStorage.setItem(SAVE_V2, JSON.stringify(PROFILE)); } catch (_) {}
}
function saveBests()  { try { localStorage.setItem(BEST_KEY, JSON.stringify(bests)); } catch (_) {} }
function saveBoat()   { try { localStorage.setItem(BOAT_KEY, JSON.stringify(boat)); } catch (_) {} }
function saveShards() { try { localStorage.setItem(SHARD_KEY, String(shards)); } catch (_) {} }
function saveSeen()   { try { localStorage.setItem(SEEN_KEY, JSON.stringify([...seen])); } catch (_) {} }
function saveAchv()   { try { localStorage.setItem(ACHV_KEY, JSON.stringify([...achv])); } catch (_) {} }

const playerLevel = () => levelFromXp(PROFILE.xp);
const unlockedMapIds = () => {
  const lv = playerLevel().lv;
  return Object.keys(MAPS).filter(k => MAPS[k].w > 0 && lv >= (MAPS[k].unlockLv || 1));
};
const unlockedSkinIds = () => {
  const lv = playerLevel().lv;
  return SKINS.filter(s => lv >= s.unlockLv).map(s => s.id);
};

function apiBaseUrl() {
  let raw = (el.mpUrl && el.mpUrl.value ? el.mpUrl.value.trim() : "") || DEFAULT_SERVER;
  raw = raw.replace(/^wss:\/\//i, "https://").replace(/^ws:\/\//i, "http://").replace(/\/room\/?$/i, "").replace(/\/+$/, "");
  if (!/^https?:\/\//i.test(raw)) raw = "https://" + raw;
  return raw;
}

async function apiFetch(path, opts = {}) {
  const res = await fetch(apiBaseUrl() + path, {
    ...opts,
    headers: { "content-type": "application/json", ...(opts.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

function buildSyncPayload() {
  return {
    handle: (el.mpName && el.mpName.value.trim()) || NET.name || t("nick"),
    xp: PROFILE.xp,
    coins: boat.coins,
    shards,
    boat: { line: boat.line, hook: boat.hook, winch: boat.winch, hull: boat.hull, luck: boat.luck },
    best: bests,
    seen: [...seen],
    achv: [...achv],
    unlocks: { maps: unlockedMapIds(), skins: unlockedSkinIds(), selectedSkin: PROFILE.selectedSkin },
  };
}

function applyCloudProfile(prof) {
  if (!prof) return;
  PROFILE.xp = Math.max(PROFILE.xp, Math.floor(+prof.xp || 0));
  if (prof.seen) prof.seen.forEach(k => seen.add(k));
  if (prof.achv) prof.achv.forEach(k => achv.add(k));
  if (prof.best) for (const k of ["30", "60", "120"]) bests[k] = Math.max(bestOf(k), +prof.best[k] || 0);
  if (prof.boat) UPGRADES.forEach(u => boat[u.id] = Math.max(boat[u.id], clampInt(prof.boat[u.id], 0, u.max)));
  boat.coins = Math.max(boat.coins, Math.floor(+prof.coins || 0));
  shards = Math.min(SHARD_MAX, Math.max(shards, Math.floor(+prof.shards || 0)));
  if (prof.unlocks && prof.unlocks.selectedSkin) PROFILE.selectedSkin = prof.unlocks.selectedSkin;
  best = bestOf(roundTime);
  saveBests(); saveBoat(); saveShards(); saveSeen(); saveAchv(); saveProfile();
}

async function cloudSyncNow(forceClientCoins = false) {
  if (!PROFILE.cloud.playerId || !PROFILE.cloud.recoveryCode) {
    const reg = await apiFetch("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ handle: (el.mpName && el.mpName.value.trim()) || t("nick") }),
    });
    PROFILE.cloud.playerId = reg.playerId;
    PROFILE.cloud.recoveryCode = reg.recoveryCode;
    saveProfile();
  }
  const res = await apiFetch("/api/profile/sync", {
    method: "POST",
    body: JSON.stringify({
      playerId: PROFILE.cloud.playerId,
      recoveryCode: PROFILE.cloud.recoveryCode,
      forceClientCoins,
      save: buildSyncPayload(),
    }),
  });
  applyCloudProfile(res.profile);
  PROFILE.cloud.lastSync = Date.now();
  saveProfile();
  return res.profile;
}

async function cloudRecoverCode(code) {
  const res = await apiFetch("/api/auth/recover", {
    method: "POST",
    body: JSON.stringify({ recoveryCode: code.trim().toUpperCase() }),
  });
  PROFILE.cloud.playerId = res.profile.playerId;
  PROFILE.cloud.recoveryCode = code.trim().toUpperCase();
  applyCloudProfile(res.profile);
  saveProfile();
  return res.profile;
}
