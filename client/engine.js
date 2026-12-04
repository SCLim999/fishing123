// ── 核心游戏引擎：物理、生成、渲染、背景烘培、任务与成就 ──
const canvas = document.getElementById("game");
const ctx    = canvas.getContext("2d");
const hudEl  = document.querySelector(".hud");
const PIXEL_BUDGET = 6.2e6;

let W = BASE_W;
let DPR = 1;
const widthScale = () => W / BASE_W;

let online = false, daily = false, weekly = false, superRun = false;
let spectating = false, specCount = 0;
let state = "menu"; // menu | lobby | playing | over
let score = 0, timeLeft = roundTime, combo = 0;
let selectedSoloMap = "auto";

function desiredW() {
  if (online || daily || weekly) return BASE_W;
  if (!document.body.classList.contains("immersive")) return BASE_W;
  const availH = Math.max(240, window.innerHeight - hudEl.offsetHeight - 18);
  const aspect = window.innerWidth / availH;
  return Math.round(Math.min(MAX_W, Math.max(BASE_W, H * aspect)));
}

function rescaleWorld(k) {
  for (const it of items)        it.x *= k;
  for (const b of bubbles)       b.x *= k;
  for (const sp of sparks)       sp.x *= k;
  for (const pp of pops)         pp.x *= k;
  for (const c of hook.catches)  c.x *= k;
  hook.x *= k; ship.x *= k; ship.tipX *= k;
}

function resizeCanvas() {
  const want = desiredW();
  if (want !== W) { rescaleWorld(want / W); W = want; }
  const rect = canvas.getBoundingClientRect();
  const cssH = rect.height || H;
  const cssW = document.body.classList.contains("immersive") ? cssH * (W / H) : (rect.width || W);
  const cap  = Math.min(3, Math.sqrt(PIXEL_BUDGET / (W * H)));
  DPR = Math.min(cap, Math.max(1, (window.devicePixelRatio || 1) * (cssW / W)));
  canvas.width  = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  buildBackground();
  hudEl.style.width = document.body.classList.contains("immersive") ? Math.round(cssW) + "px" : "";
}

const KIND_IDS = Object.keys(KINDS);
const SCENE_IDS = Object.keys(SCENES);
let scene = "day", gmap = "open", boltT = 0, boltNext = 5;
let fever = false;
let caught = {}, earned = {}, newSeen = [];
let items = [], bubbles = [], pops = [], sparks = [];
let hook = { state:"idle", x:W/2, y:SEA_Y, catches:[], pull:0 };
let spawnTimer = 0, chestTimer = 5, bossTimer = 18, schoolTimer = 14, waveT = 0, bob = 0;
let bonusGiven = 0;
const ship = { x:W/2, tipX:W/2, tipY:SEA_Y - 60 };
let shipHome = W / 2, shipOff = 0;
const shipPhase = () => (online && NET.you ? (NET.you % 6) * 1.05 : 0);

let powers = { magnet: 0, bighook: 0, turbo: 0 };
let inkT = 0;
const inkBlobs = [];
const emotes = new Map();
let mpMode = "ffa"; // ffa | coop | team
let coop = false, coopTeam = 0, coopTarget = 0;
let mpTeams = { red: 0, blue: 0 };
let struggle = null, shakeT = 0;
let curCastChain = 0;

// 造船厂 & 道具 & 加成判定
const ROOM_WIDE = new Set(UPGRADES.filter(u => u.room).map(u => u.id));
const upgOn = id => !daily && !weekly && !(online && ROOM_WIDE.has(id));
const lv = id => upgOn(id) ? boat[id] : 0;
const coinsOn = () => !daily && !weekly;
const coinsFor = sc => Math.max(0, Math.floor(sc / COIN_PER));
const chainCap = () => MAX_CHAIN + lv("winch");
const comboMult = () => Math.min(2, 1 + combo * 0.1);
const itemScore = it => it.kind.score + (it.meals || 0) * MEAL_VALUE;
const itemTimeBonus = it => timeBonus(itemScore(it));

// RNG 流分离
const rand = (a, b) => a + Math.random() * (b - a);
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
let gRnd = Math.random;
const grand = (a, b) => a + gRnd() * (b - a);
const todayKey = () => localDateKey();
function seedFromString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

let _pool = null;
const pool = () => _pool || (_pool = Object.keys(KINDS).filter(k =>
  !KINDS[k].onlineOnly && (KINDS[k].w > 0 || Object.values(MAPS).some(m => m.add && m.add[k] > 0))));

function weightOf(k) {
  const MP = MAPS[gmap] || MAPS.open;
  const mapMul = MP.mul && MP.mul[k] != null ? MP.mul[k] : 1;
  const mapAdd = (MP.add && MP.add[k]) || 0;
  let extraMul = 1;
  if (weekly) {
    const wk = getWeeklyChallenge();
    if (wk.mul && wk.mul[k] != null) extraMul *= wk.mul[k];
  }
  const ev = getActiveEvent();
  if (ev && !daily && !weekly && ev.boostKinds.includes(k)) extraMul *= 1.45;
  const luck = (KINDS[k].score >= 300 ? 1 + lv("luck") * 0.14 : 1);
  return (KINDS[k].w * mapMul * extraMul + mapAdd) * luck;
}
const maxItems = () => Math.round(26 * widthScale());

// ── 任务 & 成就 (20 项) ──
const MISSIONS = [
  { zh:"钓 2 只乌贼",     en:"Catch 2× Squid",          goal:2, reward:300, kind:"squid"  },
  { zh:"钓 2 只海龟",     en:"Catch 2× Sea Turtle",     goal:2, reward:300, kind:"turtle" },
  { zh:"钓 8 枚金币",     en:"Collect 8× Coin",         goal:8, reward:250, kind:"coin"   },
  { zh:"钓 3 条河豚",     en:"Catch 3× Pufferfish",     goal:3, reward:250, kind:"puffer" },
  { zh:"钓 2 只螃蟹",     en:"Catch 2× Crab",           goal:2, reward:300, kind:"crab"   },
  { zh:"钓 1 个宝箱",     en:"Land a Treasure Chest",   goal:1, reward:300, kind:"chest"  },
  { zh:"钓 1 条灯笼鱼",   en:"Land an Anglerfish",      goal:1, reward:400, kind:"angler" },
  { zh:"拉上 1 只巨兽",   en:"Land the Deep-Sea Beast", goal:1, reward:500, kind:"boss"   },
  { zh:"一次串钩 4 个",   en:"Chain 4 in one haul",     goal:1, reward:350, chain:4        },
  { zh:"一次串钩 6 个",   en:"Chain 6 in one haul",     goal:1, reward:500, chain:6        },
  { zh:"连击到 6",        en:"Reach a 6 combo",         goal:1, reward:300, combo:6        },
  { zh:"连击到 10",       en:"Reach a 10 combo",        goal:1, reward:500, combo:10       },
  { zh:"FEVER 里钓 5 个", en:"Catch 5 during FEVER",    goal:5, reward:400, inFever:true   },
  { zh:"整局不碰水雷",    en:"Finish without a mine",   goal:1, reward:400, clean:true     },
];
const missionText = d => (lang === "en" && d.en) ? d.en : d.zh;
const prog = m => lang === "en" ? ` (${Math.min(m.prog, m.def.goal)}/${m.def.goal})` : `（${Math.min(m.prog, m.def.goal)}/${m.def.goal}）`;
let missions = [], mineHits = 0, missionPoints = 0;

const ACHIEVEMENTS = [
  { id:"chain8",  zh:"一钩串满 8 个",       en:"Chain of 8 in one haul",         test:r => r.maxChain >= 8 },
  { id:"boss",    zh:"拉上深海巨兽",         en:"Landed the Deep-Sea Beast",       test:r => (r.caught.boss || 0) > 0 },
  { id:"combo15", zh:"连击 15",             en:"15-hit combo",                   test:r => r.maxCombo >= 15 },
  { id:"score5k", zh:"单局 5000 分",        en:"5000 in one round",              test:r => r.score >= 5000 },
  { id:"score1w", zh:"单局 10000 分",       en:"10000 in one round",             test:r => r.score >= 10000 },
  { id:"clean",   zh:"整局不碰水雷且过 2000", en:"2000+ without a mine",         test:r => r.mineHits === 0 && r.score >= 2000 },
  { id:"night3k", zh:"夜钓拿到 3000 分",     en:"3000 at night",                  test:r => r.scene === "night" && r.score >= 3000 },
  { id:"storm3k", zh:"暴风雨里拿到 3000 分", en:"3000 in a storm",                test:r => r.scene === "storm" && r.score >= 3000 },
  { id:"allpw",   zh:"一局用齐 4 种道具",     en:"All four power-ups in one round", test:r => r.powersUsed >= 4 },
  { id:"dexall",  zh:"集齐图鉴",             en:"Complete the bestiary",           test:r => seen.size >= KIND_IDS.length },
  { id:"chest3",  zh:"一局钓 3 个宝箱",       en:"3 chests in one round",          test:r => (r.caught.chest || 0) >= 3 },
  { id:"fatshark",zh:"钓上一条吃饱的鲨鱼",   en:"Land a well-fed shark",          test:r => (r.sharkMeals || 0) >= 4 },
  { id:"mpwin",   zh:"联机拿第一",           en:"Win an online round",            test:r => r.mpRank === 1 && r.mpPlayers > 1 },
  { id:"rammer",  zh:"一局撞开对手 3 次",     en:"Ram rivals three times",         test:r => (r.rams || 0) >= 3 },
  { id:"daily5",  zh:"完成 5 次每日挑战",     en:"5 daily challenges",             test:r => dailyRec.plays >= 5 },
  { id:"relic",   zh:"打捞深海古物",         en:"Recover an ancient relic",       test:r => (r.caught.amphora || 0) + (r.caught.crown || 0) > 0 },
  { id:"rare3",   zh:"单局 3 条稀有以上鱼获", en:"3+ rare/legendary catches",      test:r => (r.rareCatches || 0) >= 3 },
  { id:"lv5",     zh:"船长达到 Lv.5",        en:"Reach Captain Level 5",          test:() => playerLevel().lv >= 5 },
  { id:"teamwin", zh:"赢得一场红蓝团队战",   en:"Win a Team Battle",              test:r => !!r.teamWin },
  { id:"weekly1", zh:"完成 1 次每周挑战",     en:"Complete a Weekly Challenge",    test:() => PROFILE.weeklyRec.plays >= 1 },
];
const achvName = a => (lang === "en" && a.en) ? a.en : a.zh;
let lastGotA = [], lastCoins = 0, lastXp = 0, lastLeveledUp = false;
let roundStat = { maxChain:0, maxCombo:0, powersUsed:0, score:0, mineHits:0, scene:"day", caught:{}, mpRank:0, mpPlayers:0, sharkMeals:0, rams:0, rareCatches:0, teamWin:false };
const powersSeen = new Set();

function checkAchievements(extra) {
  const r = Object.assign({}, roundStat, { score, mineHits, scene, caught, powersUsed: powersSeen.size }, extra || {});
  const got = [];
  for (const a of ACHIEVEMENTS) {
    if (achv.has(a.id)) continue;
    let ok = false;
    try { ok = !!a.test(r); } catch (_) {}
    if (ok) { achv.add(a.id); got.push(a.id); }
  }
  if (got.length) {
    saveAchv();
    got.forEach((id, i) => setTimeout(() => {
      pop(W / 2, SEA_Y + 200 + i * 26, t("achv_new", { name: achvName(ACHIEVEMENTS.find(a => a.id === id)) }), "#ffd24a", 20);
      fanfare();
    }, i * 400));
  }
  return got;
}

function rollMissions() {
  const mpool = MISSIONS.slice();
  missions = [];
  for (let i = 0; i < 3 && mpool.length; i++) {
    const m = mpool.splice(Math.floor(gRnd() * mpool.length), 1)[0];
    missions.push({ def: m, prog: 0, done: false });
  }
  mineHits = 0; missionPoints = 0;
}

function missionDone(m) {
  m.done = true; score += m.def.reward; missionPoints += m.def.reward;
  pop(W / 2, SEA_Y + 150, t("pop_mission", { text: missionText(m.def), r: m.def.reward }), "#9be7ff", 21);
  [780, 980, 1180].forEach((f, i) => setTimeout(() => beep(f, 0.12, "triangle", 0.05), i * 70));
}

function missionEvent(ev) {
  if (online) return;
  for (const m of missions) {
    if (m.done) continue;
    const d = m.def;
    if (d.kind) { if (ev.kind === d.kind) m.prog++; }
    else if (d.inFever) { if (ev.fever) m.prog++; }
    else if (d.chain) { if (ev.chain >= d.chain) m.prog = d.goal; }
    else if (d.combo) { if (ev.combo >= d.combo) m.prog = d.goal; }
    if (m.prog >= d.goal) missionDone(m);
  }
}

// ── 生成与世界更新 ──
function spawn(id) {
  const k   = KINDS[id];
  const dir = gRnd() < 0.5 ? 1 : -1;
  const sp  = SPEED[k.move] || [20, 50];
  const spd = id === "whale" ? [14, 22] : id === "lobster" ? [18, 30] : sp;
  const it = {
    id, kind: k, dir,
    x: dir === 1 ? -k.hw * 2 : W + k.hw * 2,
    y: k.move === "crawl" ? FLOOR_Y - 14 : TOP + grand(k.depth[0], k.depth[1]) * SPAN,
    vx: grand(spd[0], spd[1]) * dir,
    wob: Math.random() * Math.PI * 2, t: 0,
    life: ["coin", "drift", "rise", "crawl"].includes(k.move) ? grand(13, 20)
        : k.move === "hunt" ? grand(24, 34) : Infinity,
    dart: 0, meals: 0, chomp: 0,
  };
  if ((id === "small" || id === "clown") && gRnd() < 0.55) {
    for (let i = 1; i <= 2; i++) {
      items.push(Object.assign({}, it, {
        x: it.x - it.dir * i * grand(34, 52),
        y: clamp(it.y + grand(-20, 20), TOP, FLOOR_Y - 20),
        wob: Math.random() * Math.PI * 2,
      }));
    }
  }
  items.push(it);
  return it;
}

function spawnSchool() {
  const id  = gRnd() < 0.5 ? "small" : "clown";
  const k   = KINDS[id];
  const dir = gRnd() < 0.5 ? 1 : -1;
  const n   = Math.round(grand(9, 14));
  const y   = TOP + grand(0.15, 0.55) * SPAN;
  const vx  = grand(38, 58) * dir;
  const gap = grand(38, 52);
  for (let i = 0; i < n; i++) {
    items.push({
      id, kind: k, dir, x: (dir === 1 ? -40 : W + 40) - dir * i * gap,
      y: y + Math.sin(i * 0.9) * 12, vx, wob: i * 0.5, t: 0, life: Infinity, dart: 0, stun: 0,
    });
  }
  pop(W / 2, SEA_Y + 150, t("school"), "#7fd3ff", 19);
}

function spawnRandom() {
  const P = pool();
  const total = P.reduce((a, k) => a + weightOf(k), 0);
  let r = gRnd() * total, id = null;
  for (const k of P) { if ((r -= weightOf(k)) <= 0) { id = k; break; } }
  if (!id) id = P.find(k => weightOf(k) > 0) || P[0];
  spawn(id);
}

function pop(x, y, text, color, size = 22) { pops.push({ x, y, text, color, size, t: 0 }); }
function splash(x, y, n, color) {
  for (let i = 0; i < n; i++) {
    sparks.push({ x, y, vx: rand(-110, 110), vy: rand(-190, -50), t: 0, life: rand(0.4, 0.9), color });
  }
}

function setScene(id) { scene = SCENES[id] ? id : "day"; boltT = 0; boltNext = rand(3, 8); buildBackground(); }
function setMap(id) { gmap = MAPS[id] ? id : "open"; buildBackground(); }
function pickMap() {
  const ids = unlockedMapIds();
  const total = ids.reduce((a, k) => a + MAPS[k].w, 0);
  let r = grand(0, total);
  for (const k of ids) { if ((r -= MAPS[k].w) <= 0) return k; }
  return "open";
}
function pickScene() {
  const total = SCENE_IDS.reduce((a, k) => a + SCENES[k].w, 0);
  let r = grand(0, total);
  for (const k of SCENE_IDS) { if ((r -= SCENES[k].w) <= 0) return k; }
  return "day";
}

function resetGame() {
  score = 0; combo = 0; caught = {}; earned = {}; newSeen = [];
  timeLeft = roundTime + lv("hull") * 3;
  items = []; pops = []; sparks = [];
  hook = { state:"idle", x:W/2, y:SEA_Y, catches:[], pull:0 };
  struggle = null; curCastChain = 0;
  if (daily) gRnd = mulberry32(seedFromString("treasureCove-" + todayKey()));
  else if (weekly) gRnd = mulberry32(seedFromString(getWeeklyChallenge().seed));
  else gRnd = Math.random;

  spawnTimer = 0; chestTimer = grand(4, 7); bossTimer = grand(15, 25); schoolTimer = grand(10, 18);
  bonusGiven = 0; fever = false;
  powers = { magnet: 0, bighook: 0, turbo: 0 };
  inkT = 0; inkBlobs.length = 0; emotes.clear(); powersSeen.clear();
  roundStat = { maxChain:0, maxCombo:0, powersUsed:0, score:0, mineHits:0, scene, caught:{}, mpRank:0, mpPlayers:0, sharkMeals:0, rams:0, rareCatches:0, teamWin:false };
  ramCd = 0; dazed = 0; tangleT = 0; ramCharge = null; shipOff = 0;
  rollMissions();

  if (superRun) {
    timeLeft = SUPER_TIME; gmap = "vault"; setScene("day"); fever = true; missions = [];
  } else if (weekly) {
    const wk = getWeeklyChallenge();
    timeLeft = 60; gmap = wk.map; setScene(wk.scene); announceScene();
  } else if (!online) {
    const unlocked = unlockedMapIds();
    gmap = (!daily && selectedSoloMap !== "auto" && unlocked.includes(selectedSoloMap)) ? selectedSoloMap : pickMap();
    setScene(pickScene());
    announceScene();
  }
  el.stage.classList.toggle("fever", !superRun && fever);
  el.stage.classList.toggle("superfever", superRun);
  for (let i = 0, n = Math.round(14 * widthScale()); i < n; i++) {
    spawnRandom();
    const it = items[items.length - 1];
    it.x = grand(30, W - 30);
  }
  syncHud();
}

function announceScene() {
  pop(W / 2, SEA_Y + 96, t("map_here", { name: mapName(gmap) }), "#ffd24a", 21);
  if (scene !== "day") pop(W / 2, SEA_Y + 130, t("sc_" + scene), "#cfe6f2", 20);
}

function startGame() {
  resizeCanvas();
  resetGame();
  el.stage.classList.toggle("superfever", superRun);
  state = "playing";
  el.menu.classList.add("hidden");
  el.lobby.classList.add("hidden");
  el.over.classList.add("hidden");
  beep(660, 0.12, "triangle", 0.05);
}

function recordLocalCatch(kindId, gained) {
  if (!PROFILE.dexStats[kindId]) PROFILE.dexStats[kindId] = { count: 0, bestPts: 0 };
  PROFILE.dexStats[kindId].count++;
  if (gained > PROFILE.dexStats[kindId].bestPts) PROFILE.dexStats[kindId].bestPts = gained;
  const r = KINDS[kindId] && KINDS[kindId].rarity;
  if (r === "rare" || r === "legendary" || r === "relic") roundStat.rareCatches++;
}

function awardProgression(mode, mpRank = 0, mpPlayers = 0, winBonus = false) {
  const prevLv = playerLevel().lv;
  let xp = Math.floor(score / 25) + missions.filter(m => m.done).length * 40;
  if (online && !spectating) xp += 60 + (mpRank === 1 && mpPlayers > 1 ? 150 : mpRank > 0 && mpRank <= 3 ? 80 : 0) + (winBonus ? 120 : 0);
  if ((daily || weekly) && score > 0) xp += 90;
  PROFILE.xp += Math.max(0, xp);
  PROFILE.plays++;
  const nextLv = playerLevel().lv;
  lastXp = xp;
  lastLeveledUp = nextLv > prevLv;

  const topKind = Object.keys(earned).sort((a, b) => (earned[b] || 0) - (earned[a] || 0))[0] || null;
  PROFILE.history.unshift({
    mode, map: gmap, scene, dur: roundTime, score, rank: mpRank || null,
    coins: lastCoins, xp, top: topKind, at: Date.now(),
  });
  PROFILE.history = PROFILE.history.slice(0, 30);
  saveProfile();

  if (PROFILE.cloud.playerId && PROFILE.cloud.recoveryCode) {
    cloudSyncNow(true).catch(() => {});
    const challengeKey = daily ? ("D:" + todayKey()) : weekly ? ("W:" + getWeeklyChallenge().key) : null;
    apiFetch("/api/matches", {
      method: "POST",
      body: JSON.stringify({
        playerId: PROFILE.cloud.playerId, recoveryCode: PROFILE.cloud.recoveryCode,
        match: { mode, room: online ? NET.room : null, map: gmap, scene, dur: roundTime, score, rank: mpRank || null, teamWin: winBonus, coins: lastCoins, xp, challengeKey, summary: { caught, top: topKind } },
      }),
    }).catch(() => {});
  }
}

function recordScore(sc, mode) {
  if (sc <= 0) return null;
  const entry = { sc, dur: roundTime, mode, at: Date.now() };
  ranks.push(entry);
  ranks.sort((a, b) => b.sc - a.sc);
  const kept = [], seenDur = {};
  for (const r of ranks) { seenDur[r.dur] = (seenDur[r.dur] || 0) + 1; if (seenDur[r.dur] <= 5) kept.push(r); }
  ranks = kept;
  try { localStorage.setItem(RANK_KEY, JSON.stringify(ranks)); } catch (_) {}
  return entry;
}

const PREY = { small:1, clown:1, medium:1, big:1, jelly:1, squid:1, seahorse:1 };

function cast(x) {
  if (state !== "playing" || spectating) return;
  if (hook.state === "down") { reel(); return; }
  if (hook.state !== "idle") return;
  if (dazed > 0) { pop(ship.x, SEA_Y - 40, t("ram_dazed"), "#ff9f6b", 18); beep(180, 0.12, "square", 0.03); return; }
  hook.x = clamp(x, 20, W - 20); hook.y = SEA_Y; hook.state = "down"; hook.catches = [];
  struggle = null; curCastChain = 0;
  splash(hook.x, SEA_Y, 9, "#cdeeff"); beep(760, 0.07, "square", 0.03);
}
function reel() { hook.state = "up"; hook.pull = pullSpeed(); }

function startStruggle(it) {
  struggle = { pos:0.5, dir:Math.random() < 0.5 ? 1 : -1, speed:0.5 + itemScore(it) / 2200, zone:0.17, boost:0, stall:0, hits:0, name:kindName(it.id) };
  pop(hook.x, hook.y - 74, t("qte_tip"), "#9be7ff", 18);
}
function tapStruggle() {
  const g = struggle; if (!g) return;
  if (Math.abs(g.pos - 0.5) <= g.zone) {
    g.hits++; g.boost = 0.8; g.zone = Math.max(0.07, g.zone - 0.02); g.speed += 0.08;
    pop(hook.x, hook.y - 50, t("qte_good"), "#8bf5a8", 19);
    beep(660 + Math.min(6, g.hits) * 90, 0.09, "square", 0.04);
  } else {
    g.stall = 0.5;
    pop(hook.x, hook.y - 50, t("qte_miss"), "#ff9f6b", 18);
    beep(200, 0.12, "square", 0.035);
  }
}
function stepStruggle(dt) {
  const g = struggle; if (!g) return 1;
  g.boost = Math.max(0, g.boost - dt); g.stall = Math.max(0, g.stall - dt);
  g.pos += g.dir * g.speed * dt;
  if (g.pos > 1) { g.pos = 1; g.dir = -1; }
  if (g.pos < 0) { g.pos = 0; g.dir = 1; }
  return g.boost > 0 ? 2.3 : g.stall > 0 ? 0.35 : 1;
}

function pullSpeed() {
  const turbo = powers.turbo > 0 ? POWERS.turbo.mult : 1;
  const line  = 1 + lv("line") * 0.08;
  if (!hook.catches.length) return 470 * turbo * line;
  const slowest = Math.min(...hook.catches.map(c => c.kind.pull));
  return Math.max(45, slowest * Math.pow(0.85, hook.catches.length - 1)) * turbo * line;
}

function layChain() {
  let off = 0;
  for (const it of hook.catches) {
    off += it.kind.hh * 0.9;
    it.x = hook.x + Math.sin(waveT * 8 + off * 0.05) * 4;
    it.y = hook.y + off;
    off += it.kind.hh * 0.9;
  }
}

function tryHook() {
  if (hook.catches.length >= chainCap()) return false;
  let hit = null, bestD = Infinity;
  const reach = (powers.bighook > 0 ? POWERS.bighook.mult : 1) * (1 + lv("hook") * 0.09);
  for (const it of items) {
    const dx = (hook.x - it.x) / (it.kind.hw * reach + 4), dy = (hook.y - it.y) / (it.kind.hh * reach + 4);
    const d = dx * dx + dy * dy;
    if (d <= 1 && d < bestD) { bestD = d; hit = it; }
  }
  if (!hit) return false;
  if (online) NET.send({ t:"grab", id: hit.netId, x: Math.round(hit.x), y: Math.round(hit.y) });
  items.splice(items.indexOf(hit), 1);
  hit.life = Infinity;
  hook.catches.push(hit);
  hook.pull = pullSpeed();
  if (!online) roundStat.maxChain = Math.max(roundStat.maxChain, hook.catches.length);
  const n = hook.catches.length;
  beep(itemScore(hit) >= 400 ? 990 : 430 + n * 70, 0.1, "square", 0.04);
  if (!spectating && itemScore(hit) >= 400) startStruggle(hit);
  if (hit.id === "boss") pop(hook.x, hook.y - 60, t("pop_boss"), "#ff9f6b", 20);
  if (hit.id === "angler") pop(hook.x, hook.y - 50, t("pop_rare"), "#ffe07a", 19);
  if (n >= 2) pop(hook.x, hook.y - 34, t("pop_chain", { n }), "#ffd24a", 19);
  return true;
}

function hazardHit(it, px, py) {
  const k = it.kind;
  if (k.penalty && !online) timeLeft = Math.max(0, timeLeft - k.penalty);
  const nm = kindName(it.id || (k === KINDS.mine ? "mine" : "boot"));
  pop(px, py, k.penalty ? t("pop_haz_pen", { name: nm, s: k.penalty }) : t("pop_haz_0", { name: nm }), k.labelColor || "#ff8a7a", 20);
  if (k.penalty) {
    shakeT = 0.32; splash(px, SEA_Y, 22, "#ff8a7a");
    el.timeBoard.classList.add("warn"); clearTimeout(hazardHit.t);
    hazardHit.t = setTimeout(() => syncHud(), 700);
    [220, 150, 90].forEach((f, i) => setTimeout(() => beep(f, 0.2, "sawtooth", 0.06), i * 70));
    if (navigator.vibrate) try { navigator.vibrate(120); } catch (_) {}
  } else beep(200, 0.16, "square", 0.035);
}

function applyBurst(kindId, bx, by) {
  if (kindId === "puffer") {
    let n = 0;
    for (const it of items) if (Math.hypot(it.x - bx, it.y - by) < 170 && !it.kind.hazard) { it.stun = 3; n++; }
    splash(bx, by, 16, "#f2e07a"); if (n) pop(bx, by - 30, t("burst_puffer"), "#f2e07a", 18); beep(300, 0.18, "square", 0.05);
  } else if (kindId === "mine") {
    for (const it of items) {
      const dx = it.x - bx, dy = it.y - by, d = Math.hypot(dx, dy);
      if (d < 230 && d > 1) { it.vx = (dx / d) * 150 + it.vx * 0.3; it.y = clamp(it.y + (dy / d) * 26, TOP, FLOOR_Y - 20); it.stun = 0; }
    }
    splash(bx, by, 26, "#ff8a7a"); pop(bx, by - 30, t("burst_mine"), "#ff8a7a", 18);
  }
}

function inkSplat() {
  inkT = 2.8; inkBlobs.length = 0;
  for (let i = 0; i < 8; i++) inkBlobs.push({ x: (i + rand(0.15, 0.85)) / 8, y: rand(0.1, 0.9), r: rand(42, 78) });
  pop(W / 2, SEA_Y + 70, t("ink_hit"), "#c6a2ff", 22); beep(140, 0.3, "sawtooth", 0.05);
  if (navigator.vibrate) try { navigator.vibrate(90); } catch (_) {}
}

function gotShard() {
  if (shards >= SHARD_MAX) return;
  shards++; saveShards();
  const done = shards >= SHARD_MAX;
  pop(hook.x, SEA_Y + 78, t(done ? "shard_full" : "shard_get", { n: shards, max: SHARD_MAX }), "#ffd24a", done ? 24 : 20);
  done ? fanfare() : beep(1046, 0.14, "triangle", 0.05);
}

function activatePower(id, atX, atY) {
  const k = KINDS[id], P = POWERS[k.power]; if (!P) return;
  if (P.offense) { pop(atX, atY, t("ink_use"), "#c6a2ff", 20); beep(320, 0.2, "sawtooth", 0.05); return; }
  powersSeen.add(k.power);
  if (P.dur) powers[k.power] = Math.max(powers[k.power] || 0, P.dur);
  if (P.time && !online) timeLeft = Math.min(maxClock(roundTime, lv("hull")), timeLeft + P.time);
  pop(atX, atY, t("pw_" + k.power), k.labelColor || "#9be7ff", 20);
  [720, 900, 1120].forEach((f, i) => setTimeout(() => beep(f, 0.1, "triangle", 0.045), i * 60));
}

function land() {
  const list = hook.catches;
  if (online) {
    if (!list.length) {
      combo = 0; curCastChain = 0; NET.send({ t:"miss" });
      pop(hook.x, SEA_Y + 24, t("pop_empty"), "#9fc0d4", 20); beep(180, 0.14, "square", 0.03);
    } else {
      const biggest = list.reduce((a, b) => itemScore(b) > itemScore(a) ? b : a, list[0]);
      splash(hook.x, SEA_Y, itemScore(biggest) >= 400 ? 24 : 12 + list.length * 3, biggest.kind.color || "#ffd24a");
      beep(820, 0.12, "triangle", 0.05);
    }
    hook.catches = []; hook.state = "idle"; struggle = null; curCastChain = 0;
    return;
  }
  if (!list.length) {
    combo = 0; pop(hook.x, SEA_Y + 24, t("pop_empty"), "#9fc0d4", 20); beep(180, 0.14, "square", 0.03);
  } else {
    let total = 0, bonusSec = 0, biggest = list[0];
    const ev = (!daily && !weekly) ? getActiveEvent() : null;
    const evMult = ev ? ev.bonusMult : 1;
    list.forEach((it, i) => {
      if (it.kind.hazard) {
        combo = 0; if (it.kind.penalty) mineHits++;
        applyBurst(it.id, it.x, it.y);
        hazardHit(it, hook.x, SEA_Y + 16 + i * 22);
        return;
      }
      const gained = Math.round(itemScore(it) * comboMult() * (fever ? FEVER_MULT : 1) * (superRun ? SUPER_MULT : 1) * evMult);
      score += gained; combo++; roundStat.maxCombo = Math.max(roundStat.maxCombo, combo);
      total += gained; bonusSec += itemTimeBonus(it);
      caught[it.id] = (caught[it.id] || 0) + 1;
      earned[it.id] = (earned[it.id] || 0) + gained;
      recordLocalCatch(it.id, gained);
      if (!seen.has(it.id)) {
        seen.add(it.id); newSeen.push(kindName(it.id)); saveSeen();
        pop(hook.x, SEA_Y + 108, t("pop_dex", { name: kindName(it.id) }), "#9be7ff", 20);
      }
      if (itemScore(it) > itemScore(biggest)) biggest = it;
      if (it.id === "shark") roundStat.sharkMeals = Math.max(roundStat.sharkMeals || 0, it.meals || 0);
      missionEvent({ kind: it.id, chain: list.length, combo, fever });
      if (it.id === "shard") gotShard();
      if (it.id === "puffer") applyBurst("puffer", it.x, it.y);
      if (it.kind.power) activatePower(it.id, hook.x, SEA_Y + 16 + i * 22);
      const gtxt = t("pop_gain", { name: kindName(it.id), n: gained });
      pop(hook.x, SEA_Y + 16 + (list.length > 1 ? i * 22 : 0), gtxt, it.kind.color || "#ffd24a", list.length > 1 ? 17 : 22);
    });
    if (list.length >= 2 && total > 0) pop(hook.x, SEA_Y - 12, t("pop_string", { n: list.length, t: total }), "#ffd24a", 24);
    const add = fever ? 0 : Math.min(bonusSec, bonusCap(roundTime) - bonusGiven);
    if (add > 0) {
      bonusGiven += add;
      timeLeft = Math.min(maxClock(roundTime, lv("hull")), timeLeft + add);
      pop(hook.x + 70, SEA_Y + 40, `+${add}s`, "#8bf5a8", 21);
      el.timeBoard.classList.add("boost"); clearTimeout(land.boostT);
      land.boostT = setTimeout(() => el.timeBoard.classList.remove("boost"), 700);
    }
    splash(hook.x, SEA_Y, itemScore(biggest) >= 400 ? 24 : 12 + list.length * 3, biggest.kind.color || "#ffd24a");
    itemScore(biggest) >= 400 || list.length >= 3 ? fanfare() : beep(820, 0.12, "triangle", 0.05);
  }
  hook.catches = []; hook.state = "idle"; struggle = null; syncHud();
}

function moveItem(it, dt) {
  it.t += dt; it.wob += dt * 4; it.life -= dt;
  if (it.stun > 0) { it.stun -= dt; return; }
  switch (it.kind.move) {
    case "coin":
      it.x += it.vx * dt; it.y += Math.sin(it.t * 1.6) * 14 * dt;
      if (powers.magnet > 0 && (it.id === "coin" || it.kind.power)) {
        const dx = hook.x - it.x, dy = hook.y - it.y, d = Math.hypot(dx, dy);
        if (d > 4 && d < 420) { it.x += (dx / d) * 200 * dt; it.y += (dy / d) * 200 * dt; }
      }
      break;
    case "drift":  it.y -= (10 + Math.sin(it.t * 2.2) * 8) * dt; it.x += it.vx * dt + Math.sin(it.t * 0.8) * 6 * dt; break;
    case "paddle": it.x += it.vx * dt; it.y += Math.sin(it.t * 1.1) * 10 * dt; break;
    case "jet":
      it.dart -= dt; if (it.dart <= 0 && Math.random() < dt * 0.5) it.dart = 0.6;
      it.x += it.vx * (it.dart > 0 ? 3.4 : 1) * dt; it.y += Math.sin(it.t * 2.6) * 12 * dt;
      break;
    case "crawl":
      it.x += it.vx * dt; it.y = FLOOR_Y - 14 + Math.abs(Math.sin(it.t * 6)) * 3;
      if (it.x < 26 || it.x > W - 26) it.vx *= -1;
      break;
    case "hunt": {
      it.chomp = Math.max(0, it.chomp - dt);
      let prey = null, bestD = 300;
      for (const o of items) {
        if (o === it || !PREY[o.id]) continue;
        const d = Math.hypot(o.x - it.x, o.y - it.y);
        if (d < bestD) { bestD = d; prey = o; }
      }
      if (prey && it.meals < MAX_MEALS) {
        const dx = prey.x - it.x, dy = prey.y - it.y, d = Math.max(1, Math.hypot(dx, dy));
        it.x += (dx / d) * 96 * dt; it.y += (dy / d) * 96 * dt;
        it.vx = dx >= 0 ? Math.abs(it.vx) : -Math.abs(it.vx);
        if (d < it.kind.hw * 0.55) eatPrey(it, prey);
      } else { it.x += it.vx * dt; it.y += Math.sin(it.t * 0.9) * 12 * dt; }
      it.y = clamp(it.y, TOP + 30, FLOOR_Y - 30);
      break;
    }
    case "rise": it.x += it.vx * dt; it.y -= 6 * dt; break;
    default:     it.x += it.vx * dt;
  }
}

function eatPrey(shark, prey) {
  const i = items.indexOf(prey); if (i < 0) return;
  items.splice(i, 1);
  shark.meals = Math.min(MAX_MEALS, (shark.meals || 0) + 1); shark.chomp = 0.28;
  splash(prey.x, prey.y, 9, prey.kind.color || "#cfe6f2");
  pop(prey.x, prey.y - 16, t("pop_eaten", { name: kindName(prey.id) }), "#ff9f6b", 17);
  beep(150, 0.13, "sawtooth", 0.05); setTimeout(() => beep(110, 0.1, "sawtooth", 0.04), 70);
}

function update(dt) {
  waveT += dt;
  for (const k in powers) if (powers[k] > 0) powers[k] = Math.max(0, powers[k] - dt);
  if (inkT > 0) inkT = Math.max(0, inkT - dt);
  bob = Math.sin(waveT * 1.5) * 5 * ((SCENES[scene] || SCENES.day).bob || 1);

  shipHome = W / 2 + Math.sin(waveT * 0.3 + shipPhase()) * (W * 0.24);
  stepRam(dt);
  ship.x = shipHome + shipOff; ship.tipX = ship.x + 62; ship.tipY = SEA_Y - 96 + bob;
  if (hook.state === "idle") { hook.x = ship.tipX; hook.y = SEA_Y + 8; }

  if (Math.random() < dt * 10) bubbles.push({ x: rand(0, W), y: FLOOR_Y, r: rand(1.5, 4), vy: rand(26, 62) });
  for (const b of bubbles) { b.y -= b.vy * dt; b.x += Math.sin(b.y * 0.05) * 0.4; }
  bubbles = bubbles.filter(b => b.y > SEA_Y);
  for (const s of sparks) { s.t += dt; s.vy += 430 * dt; s.x += s.vx * dt; s.y += s.vy * dt; }
  sparks = sparks.filter(s => s.t < s.life);
  for (const p of pops) { p.t += dt; p.y -= 32 * dt; }
  pops = pops.filter(p => p.t < 1.4);

  for (const it of items) moveItem(it, dt);
  items = items.filter(it => {
    const m = it.kind.hw * 3;
    return it.life > 0 && it.y > SEA_Y + 6 && it.x > -m && it.x < W + m;
  });

  if (state !== "playing") return;
  if (online) {
    timeLeft = Math.max(0, timeLeft - dt);
    netHookReport(dt); netLerpHooks(dt); stepTangle(dt); moveHook(dt); syncHud();
    return;
  }

  timeLeft -= dt;
  if (timeLeft <= 0) { timeLeft = 0; syncHud(); endGame(); return; }
  if (!fever && timeLeft <= feverAt(roundTime)) {
    fever = true; bgmRate();
    pop(W / 2, SEA_Y + 90, t("pop_fever"), "#ffb35e", 27);
    el.stage.classList.add("fever");
    [660, 830, 990, 1240].forEach((f, i) => setTimeout(() => beep(f, 0.16, "square", 0.05), i * 80));
  }

  spawnTimer -= dt;
  if (spawnTimer <= 0) {
    if (items.length < maxItems()) spawnRandom();
    if (fever && items.length < maxItems()) spawnRandom();
    if (superRun && items.length < maxItems()) spawnRandom();
    spawnTimer = (fever ? grand(0.22, 0.45) : grand(0.45, 0.9)) / widthScale();
  }
  chestTimer -= dt;
  if (chestTimer <= 0) { spawn("chest"); beep(360, 0.2, "triangle", 0.045); chestTimer = fever ? grand(4, 7) : grand(9, 15); }
  schoolTimer -= dt;
  if (schoolTimer <= 0) { spawnSchool(); schoolTimer = grand(16, 30); }
  bossTimer -= dt;
  if (bossTimer <= 0 && !items.some(i => i.id === "boss")) {
    spawn("boss"); pop(W / 2, SEA_Y + 60, t("pop_boss_spawn"), "#ff9f6b"); beep(90, 0.55, "sawtooth", 0.06);
    bossTimer = fever ? grand(12, 20) : grand(22, 34);
  }
  moveHook(dt); syncHud();
}

function moveHook(dt) {
  if (hook.state === "down") {
    hook.y += 470 * dazeMul() * dt;
    if (hook.y >= FLOOR_Y - 10) { hook.y = FLOOR_Y - 10; reel(); }
  } else if (hook.state === "up") {
    hook.y -= hook.pull * stepStruggle(dt) * dazeMul() * dt;
    tryHook(); layChain();
    if (hook.y <= SEA_Y) { hook.y = SEA_Y; land(); }
  }
}

// ── 背景烘培 & 场景绘制 ──
const bgCanvas = document.createElement("canvas");
const bgCtx    = bgCanvas.getContext("2d");

function mixHex(a, b, f) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const mix = sh => Math.round((((pa >> sh) & 255) * (1 - f) + ((pb >> sh) & 255) * f));
  return "#" + [16, 8, 0].map(sh => mix(sh).toString(16).padStart(2, "0")).join("");
}

function paintFloor(g, kind) {
  const n = Math.max(4, Math.round(W / 150));
  const fy = x => FLOOR_Y + Math.sin(x * 0.02) * 7;
  if (kind === "coral") {
    for (let i = 0; i < n * 2; i++) {
      const x = ((i * 173) % (W - 40)) + 20, y = fy(x), h = 26 + (i % 5) * 11;
      g.fillStyle = ["#ff8f6b", "#ffb35e", "#c98bd8", "#6fd3b6", "#f2778f"][i % 5]; g.globalAlpha = 0.55;
      for (let b = 0; b < 3; b++) {
        g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (b - 1) * 9, y - h * 0.6, x + (b - 1) * 15, y - h);
        g.lineWidth = 5; g.strokeStyle = g.fillStyle; g.stroke();
        g.beginPath(); g.arc(x + (b - 1) * 15, y - h, 4, 0, Math.PI * 2); g.fill();
      }
      g.globalAlpha = 1;
    }
  } else if (kind === "rock") {
    g.fillStyle = "#08202f";
    for (let i = 0; i < n * 1.5; i++) {
      const x = ((i * 211) % (W - 30)) + 15, y = fy(x), h = 34 + (i % 4) * 26;
      g.beginPath(); g.moveTo(x - 13, y); g.lineTo(x + (i % 3 - 1) * 6, y - h); g.lineTo(x + 13, y); g.closePath(); g.fill();
    }
  } else if (kind === "wreck" || kind === "armada") {
    for (let i = 0, m = Math.max(1, Math.round(W / (kind === "armada" ? 380 : 700))); i < m; i++) {
      const x = 90 + i * (kind === "armada" ? 380 : 700), y = fy(x);
      g.save(); g.translate(x, y); g.rotate(-0.18);
      g.fillStyle = kind === "armada" ? "#28394a" : "#43301c";
      g.beginPath(); g.moveTo(-95, 0); g.quadraticCurveTo(-70, 26, 60, 20); g.quadraticCurveTo(95, 12, 100, -6); g.lineTo(-88, -14); g.closePath(); g.fill();
      g.fillStyle = kind === "armada" ? "rgba(155,231,255,.35)" : "#2f2113";
      for (let r = 0; r < 3; r++) g.fillRect(-60 + r * 44, -6, 16, 12);
      g.strokeStyle = kind === "armada" ? "#28394a" : "#43301c"; g.lineWidth = 7;
      g.beginPath(); g.moveTo(10, -12); g.lineTo(46, -78); g.stroke();
      g.restore();
    }
  } else if (kind === "gold") {
    for (let i = 0; i < n * 2; i++) {
      const x = ((i * 149) % (W - 40)) + 20, y = fy(x);
      g.fillStyle = i % 3 ? "#ffd24a" : "#f0b429";
      for (let c = 0; c < 5; c++) { g.beginPath(); g.ellipse(x + (c - 2) * 7, y - (c % 3) * 5 - 3, 7, 3.4, 0, 0, Math.PI * 2); g.fill(); }
    }
    g.fillStyle = "rgba(255,231,150,.22)"; g.fillRect(0, FLOOR_Y - 60, W, H - FLOOR_Y + 60);
  } else if (kind === "ice") {
    g.fillStyle = "rgba(214,240,252,.5)";
    for (let i = 0; i < n; i++) {
      const x = ((i * 263) % (W - 80)) + 40;
      g.beginPath(); g.moveTo(x - 46, SEA_Y); g.lineTo(x - 28, SEA_Y - 13); g.lineTo(x + 6, SEA_Y - 17); g.lineTo(x + 40, SEA_Y); g.closePath(); g.fill();
    }
    g.fillStyle = "rgba(150,205,230,.25)";
    for (let i = 0; i < n; i++) {
      const x = ((i * 157) % (W - 40)) + 20, y = fy(x), h = 22 + (i % 4) * 15;
      g.beginPath(); g.moveTo(x - 12, y); g.lineTo(x, y - h); g.lineTo(x + 12, y); g.closePath(); g.fill();
    }
  } else if (kind === "kelp") {
    for (let i = 0; i < n * 2; i++) {
      const x = ((i * 137) % (W - 40)) + 20, y = fy(x), h = 110 + (i % 4) * 45;
      g.strokeStyle = "rgba(44,176,120,.38)"; g.lineWidth = 8;
      g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x - 16, y - h * 0.35, x + 16, y - h * 0.7, x, y - h); g.stroke();
    }
  } else if (kind === "abyss") {
    for (let i = 0; i < n * 3; i++) {
      const x = ((i * 131) % (W - 20)) + 10, y = fy(x) - (i % 4) * 9;
      g.fillStyle = i % 2 ? "rgba(110,240,255,.4)" : "rgba(198,162,255,.4)";
      g.beginPath(); g.arc(x, y, 3 + (i % 3) * 1.5, 0, Math.PI * 2); g.fill();
    }
  } else if (kind === "vent") {
    for (let i = 0; i < n; i++) {
      const x = ((i * 199) % (W - 60)) + 30, y = fy(x), h = 44 + (i % 3) * 20;
      g.fillStyle = "#1c1315";
      g.beginPath(); g.moveTo(x - 22, y); g.lineTo(x - 8, y - h); g.lineTo(x + 8, y - h); g.lineTo(x + 22, y); g.closePath(); g.fill();
      g.fillStyle = "rgba(255,107,45,.55)"; g.beginPath(); g.ellipse(x, y - h, 8, 3.5, 0, 0, Math.PI * 2); g.fill();
    }
  }
}

function paintStatic(g) {
  const SC = SCENES[scene] || SCENES.day;
  const sky = g.createLinearGradient(0, 0, 0, SEA_Y);
  sky.addColorStop(0, SC.sky[0]); sky.addColorStop(1, SC.sky[1]);
  g.fillStyle = sky; g.fillRect(0, 0, W, SEA_Y);
  if (scene === "night") {
    g.fillStyle = "rgba(255,255,255,.7)";
    for (let i = 0; i < Math.round(W / 26); i++) {
      const x = ((i * 97) % W) + (i % 5) * 7, y = 12 + ((i * 53) % (SEA_Y - 60));
      g.fillRect(x, y, i % 4 ? 2 : 3, i % 4 ? 2 : 3);
    }
  }
  g.fillStyle = SC.cloud;
  for (let i = 0, n = Math.max(3, Math.round(W / 420)); i < n; i++) {
    const x = ((i + 0.5) / n + (i % 2 ? 0.06 : -0.06)) * W, y = 38 + (i % 3) * 22, r = 15 + (i % 3) * 6;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.arc(x + r, y + 5, r * 0.72, 0, Math.PI * 2); g.arc(x - r, y + 7, r * 0.6, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = "#5d7f6a";
  g.beginPath(); g.moveTo(W - 150, SEA_Y); g.quadraticCurveTo(W - 90, SEA_Y - 78, W - 20, SEA_Y); g.closePath(); g.fill();

  const MP = MAPS[gmap] || MAPS.open;
  const seaCols = MP.sea ? SC.sea.map((c, i) => mixHex(c, MP.sea[i], 0.5)) : SC.sea;
  const sea = g.createLinearGradient(0, SEA_Y, 0, H);
  sea.addColorStop(0, seaCols[0]); sea.addColorStop(0.4, seaCols[1]); sea.addColorStop(1, seaCols[2]);
  g.fillStyle = sea; g.fillRect(0, SEA_Y, W, H - SEA_Y);
  if (SC.dark) { g.fillStyle = `rgba(2,10,20,${SC.dark})`; g.fillRect(0, SEA_Y, W, H - SEA_Y); }

  g.save(); g.globalAlpha = SC.ray; g.fillStyle = "#dff4ff";
  for (let i = 0, n = Math.max(4, Math.round(W / 150)); i < n; i++) {
    const x = 60 + i * 150;
    g.beginPath(); g.moveTo(x, SEA_Y); g.lineTo(x + 54, SEA_Y); g.lineTo(x + 170, H); g.lineTo(x + 30, H); g.closePath(); g.fill();
  }
  g.restore();

  g.fillStyle = MP.floor === "ice" ? "#123a52" : MP.floor === "wreck" ? "#0d2636" : MP.floor === "vent" ? "#261818" : "#0a2b3f";
  g.beginPath(); g.moveTo(0, H);
  for (let x = 0; x <= W; x += 30) g.lineTo(x, FLOOR_Y + Math.sin(x * 0.02) * 7);
  g.lineTo(W, H); g.closePath(); g.fill();
  paintFloor(g, MP.floor);
}

function buildBackground() {
  bgCanvas.width = canvas.width; bgCanvas.height = canvas.height;
  bgCtx.setTransform(DPR, 0, 0, DPR, 0, 0); bgCtx.clearRect(0, 0, W, H);
  paintStatic(bgCtx);
}

const LAMP_R = 150;
const lampCanvas = document.createElement("canvas");
(function bakeLamp() {
  lampCanvas.width = lampCanvas.height = LAMP_R * 2;
  const g = lampCanvas.getContext("2d");
  const rg = g.createRadialGradient(LAMP_R, LAMP_R, 8, LAMP_R, LAMP_R, LAMP_R);
  rg.addColorStop(0, "rgba(255,236,170,.55)"); rg.addColorStop(0.45, "rgba(255,226,150,.18)"); rg.addColorStop(1, "rgba(255,220,140,0)");
  g.fillStyle = rg; g.fillRect(0, 0, LAMP_R * 2, LAMP_R * 2);
})();

function drawLamp() { ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.drawImage(lampCanvas, hook.x - LAMP_R, hook.y - LAMP_R, LAMP_R * 2, LAMP_R * 2); ctx.restore(); }
function nightAlpha(it) {
  if (!SCENES[scene].dark && gmap !== "abyss") return 1;
  const d = Math.hypot(it.x - hook.x, it.y - hook.y);
  return clamp(1 - (d - LAMP_R * 0.8) / 520, SCENES[scene].dark ? 0.22 : 0.65, 1);
}

function drawWeather(dt) {
  const SC = SCENES[scene];
  if (SC.rain) {
    ctx.strokeStyle = "rgba(200,225,240,.35)"; ctx.lineWidth = 1.6; ctx.beginPath();
    for (let i = 0, n = Math.round(W / 7); i < n; i++) {
      const x = (i * 137 + (waveT * 900) % W) % W, y = (i * 211 + waveT * 1500) % (SEA_Y + 40);
      ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 16);
    }
    ctx.stroke();
  }
  if (SC.bolt) {
    boltNext -= dt;
    if (boltNext <= 0) { boltT = 0.22; boltNext = rand(4, 11); beep(70, 0.5, "sawtooth", 0.05); }
    if (boltT > 0) { boltT = Math.max(0, boltT - dt); ctx.fillStyle = `rgba(240,250,255,${boltT * 1.6})`; ctx.fillRect(0, 0, W, H); }
  }
}

function drawBackground() {
  ctx.drawImage(bgCanvas, 0, 0, W, H);
  ctx.strokeStyle = "rgba(230,250,255,.75)"; ctx.lineWidth = 3; ctx.beginPath();
  for (let x = 0; x <= W; x += 8) {
    const y = SEA_Y + Math.sin(x * 0.032 + waveT * 2.2) * 3.5 + Math.sin(x * 0.012 - waveT * 1.4) * 2;
    x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();
  const floor = (MAPS[gmap] || MAPS.open).floor;
  if (floor !== "rock" && floor !== "ice" && floor !== "vent") {
    ctx.strokeStyle = floor === "coral" ? "rgba(64,214,166,.55)" : "rgba(56,192,150,.5)"; ctx.lineWidth = 6;
    for (let i = 0, n = Math.max(7, Math.round(W / 92)); i < n; i++) {
      const x = 30 + i * 92, h = 34 + (i % 3) * 26;
      ctx.beginPath(); ctx.moveTo(x, FLOOR_Y);
      ctx.quadraticCurveTo(x + Math.sin(waveT * 1.3 + i) * 15, FLOOR_Y - h * 0.6, x + Math.sin(waveT * 1.3 + i) * 9, FLOOR_Y - h);
      ctx.stroke();
    }
  }
}

function drawValue(x, y, val, color) {
  const txt = String(val);
  ctx.font = "900 17px 'Segoe UI',sans-serif"; ctx.textAlign = "center";
  const w = ctx.measureText(txt).width + 12;
  ctx.fillStyle = "rgba(3,18,32,.5)"; pill(ctx, x - w / 2, y - 14, w, 19, 6); ctx.fill();
  ctx.lineWidth = 3.5; ctx.strokeStyle = "rgba(0,0,0,.7)"; ctx.strokeText(txt, x, y);
  ctx.fillStyle = color || "#ffd24a"; ctx.fillText(txt, x, y);
}

function drawItem(it) {
  const fading = it.life < 3 && Math.floor(it.life * 6) % 2 === 0;
  ctx.save();
  ctx.globalAlpha = (fading ? 0.4 : 1) * nightAlpha(it);
  ctx.translate(it.x, it.y);
  if (!["jelly", "ghostjelly", "coin", "chest", "mine", "boot", "magnet", "bighook", "watch", "turbo", "ink", "starfish", "seahorse", "shard", "amphora", "crown"].includes(it.kind.art)) {
    ctx.scale(it.vx >= 0 ? 1 : -1, 1);
  }
  ART[it.kind.art](ctx, it);
  ctx.restore();
  if (it.stun > 0) {
    ctx.fillStyle = "#f2e07a";
    for (let i = 0; i < 3; i++) {
      const a = it.t * 4 + i * 2.1;
      ctx.beginPath(); ctx.arc(it.x + Math.cos(a) * 14, it.y - it.kind.hh - 8 + Math.sin(a) * 4, 2.4, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawLabels() {
  const taken = [];
  const queue = items.concat(hook.catches).filter(it => it.y > SEA_Y + 4)
    .sort((a, b) => (b.kind.hazard ? 1e6 : itemScore(b)) - (a.kind.hazard ? 1e6 : itemScore(a)));
  for (const it of queue) {
    const x = it.x, y = it.y - it.kind.lo;
    if (taken.some(l => Math.abs(l.x - x) < 34 && Math.abs(l.y - y) < 19)) continue;
    taken.push({ x, y });
    ctx.globalAlpha = it.life < 3 && Math.floor(it.life * 6) % 2 === 0 ? 0.5 : 1;
    drawValue(x, y, it.kind.label != null ? it.kind.label : itemScore(it), it.kind.labelColor);
    ctx.globalAlpha = 1;
  }
}

function drawStruggle() {
  const g = struggle, bw = 250, bh = 16;
  const bx = clamp(hook.x, bw / 2 + 12, W - bw / 2 - 12) - bw / 2;
  const by = clamp(hook.y - 108, SEA_Y + 30, H - 60);
  ctx.fillStyle = "rgba(3,18,32,.72)"; pill(ctx, bx - 4, by - 4, bw + 8, bh + 8, 8); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.14)"; pill(ctx, bx, by, bw, bh, 6); ctx.fill();
  const zx = bx + (0.5 - g.zone) * bw, zw = g.zone * 2 * bw;
  ctx.fillStyle = g.boost > 0 ? "rgba(139,245,168,.95)" : "rgba(139,245,168,.6)"; pill(ctx, zx, by, zw, bh, 6); ctx.fill();
  const mx = bx + g.pos * bw;
  ctx.fillStyle = "#ffd24a"; pill(ctx, mx - 3, by - 5, 6, bh + 10, 3); ctx.fill();
  ctx.textAlign = "center"; ctx.font = "900 14px 'Segoe UI','PingFang SC',sans-serif";
  ctx.lineWidth = 3.5; ctx.strokeStyle = "rgba(0,0,0,.65)";
  const label = g.name + (g.hits ? ` ×${g.hits}` : "");
  ctx.strokeText(label, bx + bw / 2, by - 10);
  ctx.fillStyle = g.boost > 0 ? "#8bf5a8" : "#e8f6ff";
  ctx.fillText(label, bx + bw / 2, by - 10);
}

function drawLine() {
  ctx.strokeStyle = "rgba(255,255,255,.8)"; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(ship.tipX, ship.tipY);
  ctx.quadraticCurveTo((ship.tipX + hook.x) / 2, (ship.tipY + hook.y) / 2 + 16, hook.x, hook.y); ctx.stroke();
  const big = powers.bighook > 0;
  ctx.strokeStyle = big ? "#9be7ff" : "#e2ecf2"; ctx.lineWidth = big ? 4 : 2.6;
  ctx.beginPath(); ctx.arc(hook.x - 5, hook.y - 2, big ? 10 : 6, -0.4, Math.PI * 0.95); ctx.stroke();
}

function draw() {
  drawBackground();
  for (const b of bubbles) { ctx.fillStyle = "rgba(210,244,255,.3)"; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill(); }
  for (const it of items.slice().sort((a, b) => b.y - a.y)) drawItem(it);
  for (const c of hook.catches) drawItem(c);
  if (SCENES[scene].dark) drawLamp();
  drawLabels();

  if (inkT > 0) {
    const a = Math.min(1, inkT / 0.6);
    ctx.fillStyle = `rgba(8,6,16,${0.93 * a})`;
    for (const b of inkBlobs) { ctx.beginPath(); ctx.ellipse(b.x * W, SEA_Y + b.y * (H - SEA_Y), b.r * 1.25, b.r, 0, 0, Math.PI * 2); ctx.fill(); }
  }
  if (struggle) drawStruggle();
  if (!spectating) { drawShipWithSkin(ctx, ship.x, SEA_Y - 8 + bob, PROFILE.selectedSkin); drawLine(); }
  if (online) { drawRemotes(); drawEmotes(); }
  if (spectating) {
    ctx.font = "900 20px 'Segoe UI','PingFang SC',sans-serif"; ctx.textAlign = "center";
    ctx.lineWidth = 5; ctx.strokeStyle = "rgba(0,0,0,.55)"; ctx.strokeText(t("spectating"), W / 2, 52);
    ctx.fillStyle = "#9be7ff"; ctx.fillText(t("spectating"), W / 2, 52);
  }
  for (const s of sparks) { ctx.globalAlpha = 1 - s.t / s.life; ctx.fillStyle = s.color; ctx.fillRect(s.x, s.y, 3, 3); ctx.globalAlpha = 1; }
  drawWeather(lastDt);

  ctx.textAlign = "center";
  for (const p of pops) {
    ctx.globalAlpha = clamp(1.4 - p.t, 0, 1); ctx.font = `900 ${p.size}px 'Segoe UI','PingFang SC',sans-serif`;
    ctx.lineWidth = 4; ctx.strokeStyle = "rgba(0,0,0,.7)"; ctx.strokeText(p.text, p.x, p.y);
    ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y); ctx.globalAlpha = 1;
  }

  if (state === "playing") {
    if (fever) { ctx.fillStyle = `rgba(255,122,40,${0.09 + Math.sin(waveT * 6) * 0.03})`; ctx.fillRect(0, SEA_Y, W, H - SEA_Y); }
    ctx.textAlign = "left"; let hy = SEA_Y + 28;
    if (fever && !superRun) {
      ctx.font = "900 22px 'Segoe UI','PingFang SC',sans-serif"; ctx.lineWidth = 5; ctx.strokeStyle = "rgba(0,0,0,.55)";
      ctx.strokeText(t("hud_fever"), 14, hy); ctx.fillStyle = `rgba(255,196,90,${0.85 + Math.sin(waveT * 7) * 0.15})`; ctx.fillText(t("hud_fever"), 14, hy); hy += 26;
    }
    if (superRun) {
      ctx.font = "900 18px 'Segoe UI','PingFang SC',sans-serif"; ctx.lineWidth = 4.5; ctx.strokeStyle = "rgba(0,0,0,.6)";
      ctx.strokeText(t("hud_super"), 14, hy); ctx.fillStyle = `rgba(255,231,140,${0.85 + Math.sin(waveT * 9) * 0.15})`; ctx.fillText(t("hud_super"), 14, hy); hy += 26;
    }
    if (online && mpMode === "team") {
      ctx.font = "900 16px 'Segoe UI','PingFang SC',sans-serif"; ctx.lineWidth = 4; ctx.strokeStyle = "rgba(0,0,0,.6)";
      const tt = t("team_hud", { red: mpTeams.red || 0, blue: mpTeams.blue || 0 });
      ctx.strokeText(tt, 14, hy); ctx.fillStyle = "#ffd24a"; ctx.fillText(tt, 14, hy); hy += 22;
    } else if (coop && online) {
      ctx.font = "900 16px 'Segoe UI','PingFang SC',sans-serif"; ctx.lineWidth = 4; ctx.strokeStyle = "rgba(0,0,0,.6)";
      const ct = t("coop_hud", { team: coopTeam, target: coopTarget });
      ctx.strokeText(ct, 14, hy); ctx.fillStyle = coopTeam >= coopTarget ? "#8bf5a8" : "#9be7ff"; ctx.fillText(ct, 14, hy); hy += 22;
    }
    if (daily || weekly) {
      ctx.font = "900 14px 'Segoe UI','PingFang SC',sans-serif"; ctx.lineWidth = 3.5; ctx.strokeStyle = "rgba(0,0,0,.6)";
      const dtxt = daily ? t("daily_on", { date: todayKey() }) : t("weekly_on", { key: getWeeklyChallenge().key });
      ctx.strokeText(dtxt, 14, hy); ctx.fillStyle = "#9be7ff"; ctx.fillText(dtxt, 14, hy); hy += 20;
    }
    const activePw = [];
    if (powers.magnet > 0) activePw.push("🧲" + Math.ceil(powers.magnet));
    if (powers.bighook > 0) activePw.push("⚓" + Math.ceil(powers.bighook));
    if (powers.turbo > 0) activePw.push("⚡" + Math.ceil(powers.turbo));
    if (activePw.length) {
      ctx.font = "900 16px 'Segoe UI','PingFang SC',sans-serif"; ctx.lineWidth = 4; ctx.strokeStyle = "rgba(0,0,0,.6)";
      const txt = activePw.join("  "); ctx.strokeText(txt, 14, hy); ctx.fillStyle = "#9be7ff"; ctx.fillText(txt, 14, hy); hy += 22;
    }
    if (combo >= 2) {
      ctx.font = "900 17px 'Segoe UI','PingFang SC',sans-serif"; ctx.lineWidth = 4; ctx.strokeStyle = "rgba(0,0,0,.6)";
      const txt = t("hud_combo", { c: combo, m: comboMult().toFixed(1) });
      ctx.strokeText(txt, 14, hy); ctx.fillStyle = "#ffb35e"; ctx.fillText(txt, 14, hy); hy += 24;
    }
    if (!online && missions.length) {
      ctx.font = "700 13px 'Segoe UI','PingFang SC',sans-serif"; ctx.lineWidth = 3.5; ctx.strokeStyle = "rgba(0,0,0,.6)";
      for (const m of missions) {
        const d = m.def, mt = missionText(d), txt = m.done ? `✔ ${mt}` : d.goal > 1 ? `◻ ${mt}${prog(m)}` : `◻ ${mt}`;
        ctx.strokeText(txt, 14, hy); ctx.fillStyle = m.done ? "#9be7ff" : "rgba(226,244,255,.72)"; ctx.fillText(txt, 14, hy); hy += 18;
      }
    }
    ctx.textAlign = "center";
  }
  if (state === "playing" && timeLeft <= 10) {
    ctx.font = "900 64px 'Segoe UI',sans-serif"; ctx.lineWidth = 6; ctx.strokeStyle = "rgba(0,0,0,.45)";
    const n = String(Math.ceil(timeLeft)); ctx.strokeText(n, W / 2, 130);
    ctx.fillStyle = `rgba(255,110,100,${0.55 + Math.sin(waveT * 8) * 0.25})`; ctx.fillText(n, W / 2, 130);
  }
}
