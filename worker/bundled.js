/* 宝藏海湾联机与云端服务器 —— 自动打包单文件版本（请勿手改，运行 node scripts/build.mjs 生成） */

// ── shared/catalog.mjs ──
/* 宝藏海湾 · 共享游戏数据与纯函数目录 (Single Source of Truth)
 *
 * 客户端（经 scripts/build.mjs 内联打包）与服务端（server/room.mjs、worker/index.js）
 * 共用同一份物种、地图、天色、升级、道具、经验曲线与轨迹估算规则，彻底消除两端漂移。
 */

const GAME_TIME       = 60;
const DURATIONS       = [30, 60, 120];
const FEVER_MULT      = 1.5;
const SUPER_TIME      = 45;
const SUPER_MULT      = 2;
const OVER_HOLD       = 8;
const READY_LOCK_OVER = 3; // 局末结算保护期（秒），防止误触瞬间重开
const MAX_ITEMS       = 26;
const MAX_CHAIN       = 8;
const MAX_WINCH       = 3;
const COIN_PER        = 12;
const SHARD_MAX       = 5;
const MEAL_VALUE      = 70;
const MAX_MEALS       = 6;

const RAM_CD_CLIENT   = 5;
const RAM_CD_SERVER   = 4.5;
const RAM_IMMUNE      = 2;
const RAM_RANGE       = 200;
const RAM_DAZE        = 1.0;
const RAM_SHOVE       = 72;
const TANGLE_X        = 34;
const TANGLE_Y        = 64;

// 逻辑坐标系（服务器与联机客户端统一使用 BASE_W）
const BASE_W  = 600;
const MAX_W   = 2200;
const H       = 980;
const SEA_Y   = 210;
const FLOOR_Y = H - 34; // 946
const TOP     = SEA_Y + 40; // 250
const SPAN    = FLOOR_Y - 30 - TOP; // 666

const feverAt   = dur => Math.min(20, Math.max(10, Math.round(dur * 0.33)));
const bonusCap  = dur => Math.round(dur * 0.42);
const maxClock  = (dur, hullLv = 0) => dur + hullLv * 3 + bonusCap(dur) + 25;
const timeBonus = score => score >= 400 ? 3 : score >= 150 ? 2 : score >= 60 ? 1 : 0;
const clamp     = (v, a, b) => v < a ? a : v > b ? b : v;

// 速度区间（客户端与服务端共用）
const SPEED = {
  coin:   [12, 28],
  swim:   [24, 64],
  drift:  [6, 14],
  paddle: [16, 28],
  jet:    [26, 46],
  crawl:  [26, 44],
  rise:   [8, 16],
  hunt:   [32, 52],
};

// 物种 / 道具 / 危险物 / 宝物全表
const KINDS = {
  shard:      { name:"地图碎片",   en:"Map Piece",       score:120,  pull:270, depth:[0.20,0.92], hw:22,  hh:22, lo:32, w:3,   art:"shard",      move:"coin",   rarity:"rare",      soloOnly:true, label:"🗺", labelColor:"#ffd24a" },
  coin:       { name:"金币",       en:"Coin",            score:10,   pull:340, depth:[0.02,0.95], hw:17,  hh:17, lo:26, w:24,  art:"coin",       move:"coin",   rarity:"common" },
  clown:      { name:"小丑鱼",     en:"Clownfish",       score:20,   pull:320, depth:[0.02,0.30], hw:23,  hh:14, lo:26, w:12,  art:"fish",       move:"swim",   rarity:"common",    len:34, color:"#ff9145", fin:"#e2621c", stripe:true },
  small:      { name:"小蓝鱼",     en:"Blue Fish",       score:30,   pull:300, depth:[0.05,0.40], hw:25,  hh:15, lo:28, w:13,  art:"fish",       move:"swim",   rarity:"common",    len:38, color:"#7fd3ff", fin:"#3f9dd6" },
  starfish:   { name:"海星",       en:"Starfish",        score:40,   pull:250, depth:[1,1],       hw:20,  hh:18, lo:26, w:6,   art:"starfish",   move:"crawl",  rarity:"common" },
  jelly:      { name:"水母",       en:"Jellyfish",       score:60,   pull:275, depth:[0.06,0.58], hw:24,  hh:26, lo:34, w:9,   art:"jelly",      move:"drift",  rarity:"common" },
  medium:     { name:"黄金鱼",     en:"Golden Fish",     score:80,   pull:240, depth:[0.25,0.66], hw:34,  hh:21, lo:36, w:11,  art:"fish",       move:"swim",   rarity:"common",    len:58, color:"#ffd166", fin:"#d19320" },
  seahorse:   { name:"海马",       en:"Seahorse",        score:90,   pull:265, depth:[0.12,0.55], hw:16,  hh:24, lo:32, w:7,   art:"seahorse",   move:"drift",  rarity:"uncommon" },
  puffer:     { name:"河豚",       en:"Pufferfish",      score:110,  pull:230, depth:[0.25,0.62], hw:28,  hh:28, lo:40, w:8,   art:"puffer",     move:"swim",   rarity:"uncommon" },
  crab:       { name:"螃蟹",       en:"Crab",            score:130,  pull:210, depth:[1,1],       hw:26,  hh:18, lo:30, w:5,   art:"crab",       move:"crawl",  rarity:"uncommon" },
  big:        { name:"大红鱼",     en:"Red Fish",        score:150,  pull:175, depth:[0.50,0.90], hw:48,  hh:29, lo:48, w:8,   art:"fish",       move:"swim",   rarity:"uncommon",  len:86, color:"#ff7b6b", fin:"#c9463a" },
  lobster:    { name:"龙虾",       en:"Lobster",         score:170,  pull:195, depth:[1,1],       hw:31,  hh:19, lo:30, w:5,   art:"lobster",    move:"crawl",  rarity:"uncommon" },
  turtle:     { name:"海龟",       en:"Sea Turtle",      score:200,  pull:150, depth:[0.20,0.62], hw:38,  hh:26, lo:36, w:5,   art:"turtle",     move:"paddle", rarity:"uncommon" },
  squid:      { name:"乌贼",       en:"Squid",           score:240,  pull:190, depth:[0.35,0.82], hw:38,  hh:26, lo:36, w:6,   art:"squid",      move:"jet",    rarity:"uncommon" },
  manta:      { name:"蝠鲼",       en:"Manta Ray",       score:300,  pull:170, depth:[0.40,0.88], hw:58,  hh:20, lo:38, w:4,   art:"manta",      move:"paddle", rarity:"rare" },
  sword:      { name:"剑鱼",       en:"Swordfish",       score:320,  pull:165, depth:[0.45,0.85], hw:62,  hh:20, lo:42, w:4,   art:"sword",      move:"swim",   rarity:"rare" },
  ghostjelly: { name:"幽灵水母",   en:"Ghost Jellyfish", score:340,  pull:190, depth:[0.35,0.85], hw:26,  hh:28, lo:36, w:2.2, art:"ghostjelly", move:"drift",  rarity:"rare" },
  shark:      { name:"鲨鱼",       en:"Shark",           score:380,  pull:130, depth:[0.28,0.80], hw:62,  hh:26, lo:42, w:5,   art:"shark",      move:"hunt",   rarity:"rare",      soloOnly:true, len:118, color:"#8496a8", fin:"#5d6f80" },
  king:       { name:"鱼王",       en:"Fish King",       score:400,  pull:120, depth:[0.60,0.95], hw:60,  hh:36, lo:76, w:3,   art:"fish",       move:"swim",   rarity:"rare",      len:110, color:"#ffe14d", fin:"#d99b12", crown:true },
  magmacrab:  { name:"熔岩蟹",     en:"Magma Crab",      score:420,  pull:155, depth:[1,1],       hw:28,  hh:20, lo:32, w:1.5, art:"magmacrab",  move:"crawl",  rarity:"rare" },
  chest:      { name:"宝箱",       en:"Treasure Chest",  score:500,  pull:100, depth:[0.55,0.95], hw:31,  hh:26, lo:44, w:0,   art:"chest",      move:"rise",   rarity:"relic" },
  narwhal:    { name:"独角鲸",     en:"Narwhal",         score:550,  pull:115, depth:[0.25,0.70], hw:68,  hh:26, lo:44, w:1.8, art:"narwhal",    move:"swim",   rarity:"rare" },
  amphora:    { name:"沉船古瓮",   en:"Sunken Amphora",  score:600,  pull:135, depth:[0.65,0.98], hw:24,  hh:28, lo:40, w:1.2, art:"amphora",    move:"rise",   rarity:"relic",     relic:true },
  angler:     { name:"深海灯笼鱼", en:"Anglerfish",      score:650,  pull:110, depth:[0.74,0.98], hw:46,  hh:28, lo:52, w:3,   art:"angler",     move:"swim",   rarity:"rare" },
  oarfish:    { name:"皇带鱼",     en:"Oarfish",         score:750,  pull:85,  depth:[0.55,0.96], hw:86,  hh:20, lo:38, w:1.4, art:"oarfish",    move:"swim",   rarity:"legendary" },
  crown:      { name:"海王金冠",   en:"Sea Crown",       score:880,  pull:95,  depth:[0.75,0.99], hw:25,  hh:22, lo:36, w:0.7, art:"crown",      move:"rise",   rarity:"relic",     relic:true },
  whale:      { name:"鲸鱼",       en:"Whale",           score:900,  pull:70,  depth:[0.30,0.72], hw:108, hh:44, lo:64, w:2,   art:"whale",      move:"swim",   rarity:"legendary" },
  boss:       { name:"深海巨兽",   en:"Deep-Sea Beast",  score:1000, pull:55,  depth:[0.86,0.99], hw:100, hh:60, lo:78, w:0,   art:"boss",       move:"swim",   rarity:"legendary" },
  // 危险物
  boot:       { name:"破靴子",     en:"Old Boot",        score:0,    pull:200, depth:[0.30,0.95], hw:24,  hh:26, lo:36, w:7,   art:"boot",       move:"coin",   rarity:"hazard",    hazard:true, label:"0",   labelColor:"#c9d6de" },
  mine:       { name:"水雷",       en:"Sea Mine",        score:0,    pull:260, depth:[0.20,0.90], hw:26,  hh:26, lo:38, w:6,   art:"mine",       move:"coin",   rarity:"hazard",    hazard:true, penalty:3, label:"-3s", labelColor:"#ff8a7a" },
  // 道具
  magnet:     { name:"磁铁",       en:"Magnet",          score:0,    pull:320, depth:[0.15,0.80], hw:23,  hh:23, lo:34, w:4,   art:"magnet",     move:"coin",   rarity:"power",     power:"magnet",  label:"🧲", labelColor:"#9be7ff" },
  bighook:    { name:"大钩",       en:"Big Hook",        score:0,    pull:320, depth:[0.20,0.85], hw:23,  hh:23, lo:34, w:4,   art:"bighook",    move:"coin",   rarity:"power",     power:"bighook", label:"⚓", labelColor:"#9be7ff" },
  watch:      { name:"怀表",       en:"Pocket Watch",    score:0,    pull:330, depth:[0.10,0.75], hw:22,  hh:22, lo:32, w:4,   art:"watch",      move:"coin",   rarity:"power",     power:"watch",   addTime:5, label:"⏱", labelColor:"#8bf5a8" },
  turbo:      { name:"浮标",       en:"Turbo Float",     score:0,    pull:340, depth:[0.08,0.60], hw:22,  hh:22, lo:32, w:4,   art:"turbo",      move:"coin",   rarity:"power",     power:"turbo",   label:"⚡", labelColor:"#ffd24a" },
  ink:        { name:"墨囊",       en:"Ink Sac",         score:0,    pull:300, depth:[0.25,0.85], hw:24,  hh:24, lo:34, w:0,   art:"ink",        move:"coin",   rarity:"power",     power:"ink",     onlineOnly:true, onlineW:5, label:"🌫", labelColor:"#c6a2ff" },
};

const POWERS = {
  magnet:  { dur: 6 },
  bighook: { dur: 8, mult: 1.8 },
  turbo:   { dur: 10, mult: 1.6 },
  watch:   { time: 5 },
  ink:     { offense: true },
};

const SCENES = {
  day:   { w:38, sky:["#8fd8f2","#d9f2fb"], sea:["#1d8fc4","#0e6395","#03203a"], cloud:"rgba(255,255,255,.75)", ray:0.07, bob:1 },
  dusk:  { w:20, sky:["#ff9e6b","#ffe0b5"], sea:["#2a6d92","#1b4a6b","#04182b"], cloud:"rgba(255,222,196,.7)",  ray:0.05, bob:1.2 },
  night: { w:25, sky:["#08152b","#1d3557"], sea:["#0d3550","#08243a","#010d18"], cloud:"rgba(200,215,240,.32)", ray:0.03, bob:1, dark:0.58 },
  storm: { w:17, sky:["#3f4d59","#8a9aa6"], sea:["#16607f","#0b4460","#021726"], cloud:"rgba(208,218,228,.55)", ray:0.02, bob:2.3, rain:true, bolt:true },
};

const MAPS = {
  open:   { zh:"外海",       en:"Open Sea",          w:26, floor:"weed",   unlockLv:1,
            mul:{} },
  reef:   { zh:"珊瑚礁",     en:"Coral Reef",        w:22, floor:"coral",  unlockLv:1,
            sea:["#2aa6cf","#158cb4","#06375a"],
            mul:{ clown:2.6, small:2.2, seahorse:2.4, starfish:2.2, crab:1.8, lobster:1.6,
                  jelly:1.5, puffer:1.6, angler:0.2, boss:0, whale:0, shark:0.5, manta:0.6,
                  oarfish:0.2, narwhal:0, magmacrab:0 } },
  trench: { zh:"深海沟",     en:"Deep Trench",       w:18, floor:"rock",   unlockLv:1,
            sea:["#0d4a6b","#07304a","#01101c"],
            mul:{ angler:3, squid:2.2, shark:1.8, manta:1.6, whale:1.4, boss:1, oarfish:2.4, ghostjelly:2,
                  clown:0.2, small:0.3, seahorse:0.2, starfish:0.3, coin:0.6 } },
  wreck:  { zh:"沉船遗址",   en:"Shipwreck",         w:18, floor:"wreck",  unlockLv:1,
            sea:["#1a7d9e","#0f5573","#031d30"],
            mul:{ coin:2.4, boot:2.2, mine:2, magnet:1.6, watch:1.6, bighook:1.6, turbo:1.6,
                  lobster:1.6, crab:1.5, amphora:2.8, crown:2.2, whale:0.4, boss:0.6 } },
  polar:  { zh:"极地海",     en:"Polar Sea",         w:16, floor:"ice",    unlockLv:1,
            sea:["#5fbfe0","#2e86ad","#062a44"],
            mul:{ whale:3.2, narwhal:3.2, big:1.8, manta:1.4, sword:1.4, shark:1.3,
                  clown:0.2, seahorse:0.2, crab:0.4, lobster:0.4, jelly:0.6, magmacrab:0 } },
  kelp:   { zh:"巨藻林",     en:"Kelp Forest",       w:16, floor:"kelp",   unlockLv:3,
            sea:["#1f7a68","#0f524a","#032122"],
            mul:{ seahorse:2.8, turtle:2.4, puffer:2, squid:1.5, amphora:2, manta:1.3,
                  mine:0.7, narwhal:0, magmacrab:0 } },
  abyss:  { zh:"荧光深渊",   en:"Bioluminescent Abyss", w:14, floor:"abyss", unlockLv:5,
            sea:["#123260","#081d40","#020918"],
            mul:{ ghostjelly:3.4, angler:2.8, oarfish:2.6, squid:2.2, jelly:1.6, crown:1.8,
                  clown:0.15, small:0.2, coin:0.7, narwhal:0 } },
  vent:   { zh:"海底热泉",   en:"Volcanic Vent",     w:12, floor:"vent",   unlockLv:8,
            sea:["#3a3034","#231c24","#0b0910"],
            mul:{ magmacrab:3.8, lobster:2.2, crab:2, mine:1.6, crown:2.2, amphora:1.8,
                  turbo:1.8, bighook:1.5, whale:0.3, narwhal:0, clown:0.3 },
            add:{ chest:2 } },
  armada: { zh:"幽灵舰队",   en:"Sunken Armada",     w:12, floor:"armada", unlockLv:12,
            sea:["#1d4963","#112e44","#041320"],
            mul:{ coin:2.8, crown:3, amphora:2.8, shark:1.8, king:2, mine:1.5, boot:1.4,
                  magnet:1.8, watch:1.6, narwhal:0.3 },
            add:{ chest:3 } },
  vault:  { zh:"宝藏秘境",   en:"Treasure Vault",    w:0,  floor:"gold",   unlockLv:1,
            sea:["#2f7f6a","#1c6b52","#07301f"],
            add:{ chest:14, boss:4 },
            mul:{ coin:3, shard:0, mine:0, boot:0, ink:0,
                  king:3, angler:3, whale:3, oarfish:3, crown:3.5, amphora:3, narwhal:2.5,
                  magmacrab:2.5, ghostjelly:2, sword:2.5, manta:2.5, shark:2.5, squid:2,
                  turtle:2, big:2, lobster:2, puffer:1.5,
                  clown:0.3, small:0.3, starfish:0.3, seahorse:0.3, jelly:0.5 } },
};

const UPGRADES = [
  { id:"line",  zh:"鱼线", en:"Line",  icon:"🧵", max:5, cost:l => 120 + l * 110, zhE:"收线速度 +8%/级",    enE:"+8% reel speed per level" },
  { id:"hook",  zh:"鱼钩", en:"Hook",  icon:"🪝", max:5, cost:l => 150 + l * 130, zhE:"命中范围 +9%/级",    enE:"+9% hook reach per level" },
  { id:"winch", zh:"绞盘", en:"Winch", icon:"⚙️", max:3, cost:l => 400 + l * 350, zhE:"一钩多串 1 个/级",   enE:"+1 to the chain limit per level" },
  { id:"hull",  zh:"船体", en:"Hull",  icon:"⛵", max:4, cost:l => 300 + l * 260, room:true, zhE:"每局 +3 秒/级",      enE:"+3s of round time per level" },
  { id:"luck",  zh:"运气", en:"Luck",  icon:"🍀", max:4, cost:l => 350 + l * 300, room:true, zhE:"大货出现率 +14%/级", enE:"+14% big-catch spawn rate per level" },
];

const SKINS = [
  { id:"classic",    zh:"黑帆海盗船", en:"Black-Sail Brig",   unlockLv:1,  hull:"#8b5424", trim:"#6b3f1d", sail:"#22252b", flag:"#111111", glow:null },
  { id:"crimson",    zh:"赤红掠夺者", en:"Crimson Raider",    unlockLv:2,  hull:"#8b2624", trim:"#5a1412", sail:"#b82d24", flag:"#3b0c0a", glow:null },
  { id:"gilded",     zh:"黄金旗舰",   en:"Gilded Galleon",    unlockLv:5,  hull:"#b37f1c", trim:"#734d08", sail:"#f4dfa8", flag:"#6b3f1d", glow:"rgba(255,210,74,.28)" },
  { id:"icebreaker", zh:"极光破冰号", en:"Aurora Breaker",    unlockLv:8,  hull:"#3b6e8c", trim:"#22465c", sail:"#d9f2fb", flag:"#143a52", glow:"rgba(127,211,255,.25)" },
  { id:"ghost",      zh:"幽灵船",     en:"Spectral Schooner", unlockLv:12, hull:"#2d3e50", trim:"#1a2530", sail:"#7fd3ff", flag:"#0f1924", glow:"rgba(155,231,255,.35)" },
];

// 经验与军衔
const xpForLevel = lv => lv <= 1 ? 0 : Math.round(150 * Math.pow(lv - 1, 1.45));

function levelFromXp(totalXp) {
  let xp = Math.max(0, Math.floor(+totalXp || 0));
  let lv = 1;
  while (lv < 50) {
    const need = Math.round(150 * Math.pow(lv, 1.45));
    if (xp < need) break;
    xp -= need;
    lv++;
  }
  const nextNeed = lv < 50 ? Math.round(150 * Math.pow(lv, 1.45)) : 0;
  return { lv, curXp: xp, nextNeed };
}

const TITLES = [
  { lv:1,  zh:"见习水手", en:"Deckhand" },
  { lv:3,  zh:"甲板水手", en:"Able Seaman" },
  { lv:5,  zh:"水手长",   en:"Bosun" },
  { lv:8,  zh:"军需官",   en:"Quartermaster" },
  { lv:12, zh:"私掠船长", en:"Corsair Captain" },
  { lv:18, zh:"深海猎手", en:"Abyss Hunter" },
  { lv:25, zh:"黄金海盗王", en:"Sovereign of Gold" },
];

function captainTitle(lv, lang = "zh") {
  let chosen = TITLES[0];
  for (const row of TITLES) if (lv >= row.lv) chosen = row;
  return lang === "en" ? chosen.en : chosen.zh;
}

// 本地时区 YYYY-MM-DD（修复原 toISOString() 在东八区早上 8 点前切日延迟的问题）
function localDateKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function isoWeekKey(d = new Date()) {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((date - yearStart) / 86400000) + 1) / 7);
  return `${date.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

const WEEKLY_MODIFIERS = [
  { id:"storm_trench", map:"trench", scene:"storm", zh:"暴风深海沟 · 大货双倍", en:"Stormy Trench · 2× Deep Catches", mul:{ angler:2, oarfish:2, boss:1.5 } },
  { id:"golden_wreck", map:"wreck",  scene:"dusk",  zh:"黄金沉船 · 宝箱与古物潮", en:"Golden Wreck · Relic Surge",       mul:{ coin:2, amphora:2.5, crown:2.5, mine:0.6 } },
  { id:"polar_hunt",   map:"polar",  scene:"night", zh:"极夜鲸潮 · 提灯捕鲸",     en:"Polar Night · Whale Tide",         mul:{ whale:2.2, narwhal:2.4, sword:1.6 } },
  { id:"reef_blitz",   map:"reef",   scene:"day",   zh:"珊瑚狂欢 · 零水雷串钩",   en:"Reef Blitz · Zero Mines",          mul:{ clown:1.8, small:1.8, puffer:1.8, mine:0, boot:0.2 } },
];

function getWeeklyChallenge(d = new Date()) {
  const key = isoWeekKey(d);
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  const mod = WEEKLY_MODIFIERS[h % WEEKLY_MODIFIERS.length];
  return { key, seed: `treasureCove-weekly-${key}`, ...mod };
}

const SEASONAL_EVENTS = [
  { id:"lunar_tide",  months:[1, 2],   zh:"新春潮汐祭",   en:"Lunar Tide Festival",   badge:"🏮", bonusMult:1.15, boostKinds:["king","coin","crown"] },
  { id:"coral_bloom", months:[5, 6],   zh:"珊瑚盛放季",   en:"Coral Bloom",           badge:"🪸", bonusMult:1.1,  boostKinds:["clown","seahorse","manta"] },
  { id:"ghost_fleet", months:[10, 11], zh:"幽灵船月",     en:"Phantom Armada Month",  badge:"👻", bonusMult:1.15, boostKinds:["ghostjelly","amphora","angler"] },
  { id:"winter_gale", months:[12],     zh:"冬至极寒潮",   en:"Winter Solstice Surge", badge:"❄️", bonusMult:1.15, boostKinds:["narwhal","whale","crown"] },
];

function getActiveEvent(d = new Date()) {
  const m = d.getMonth() + 1;
  return SEASONAL_EVENTS.find(e => e.months.includes(m)) || null;
}

// 服务端用于 grab 合理性校验的轨迹估算（含宽容边界）
function estimateItemPos(it, elapsedSec, W = BASE_W) {
  const k = KINDS[it.kind];
  if (!k) return { x: it.x, y: it.y, tolX: 120, tolY: 120 };
  const t = Math.max(0, elapsedSec);
  let x = it.x + it.vx * t;
  let y = it.y;
  let tolX = 120;
  let tolY = 120;

  switch (k.move) {
    case "crawl": {
      // 在 [26, W - 26] 之间来回折返
      const span = Math.max(1, W - 52);
      const raw = (it.x - 26) + it.vx * t;
      const period = span * 2;
      let mod = ((raw % period) + period) % period;
      if (mod > span) mod = period - mod;
      x = 26 + mod;
      y = FLOOR_Y - 14;
      tolX = 135;
      tolY = 85;
      break;
    }
    case "drift":
      y = it.y - 10 * t;
      tolX = 135;
      tolY = 140;
      break;
    case "rise":
      y = it.y - 6 * t;
      tolX = 125;
      tolY = 110;
      break;
    case "jet":
      // 乌贼可短时 3.4x 喷水急冲，放宽横向容错
      tolX = 120 + Math.abs(it.vx) * Math.min(t, 3.0) * 1.6;
      tolY = 120;
      break;
    case "coin":
      // 只有金币与道具会被磁铁吸向钩子；水雷/破靴子不会被吸，保持常规校验半径
      if (it.kind === "coin" || k.power) {
        tolX = 460;
        tolY = 460;
      } else {
        tolX = 120;
        tolY = 120;
      }
      break;
    default:
      tolX = 130;
      tolY = 115;
  }
  return { x: clamp(x, -80, W + 80), y: clamp(y, SEA_Y, FLOOR_Y), tolX, tolY };
}

// ── server/room.mjs ──
/* 宝藏海湾 · 联机房间逻辑 (v2)
 *
 * 只有纯逻辑，不碰任何运行时 API，同一份代码给两处共用：
 *   - worker/index.js       Cloudflare Durable Object（线上）
 *   - server/local.mjs      Node + ws（本地开发和自动化测试）
 *
 * 复用 shared/catalog.mjs，保证物种、地图、倍率与客户端完全一致。
 */


const MAX_FISHERS = 8;
const MAX_SPECS   = 16;
const RECONNECT_GRACE_MS = 15000;

const SCENE_W = Object.fromEntries(Object.entries(SCENES).map(([k, v]) => [k, v.w]));
const MAP_W   = Object.fromEntries(Object.entries(MAPS).filter(([, v]) => v.w > 0).map(([k, v]) => [k, v.w]));
const MAP_MUL = Object.fromEntries(Object.entries(MAPS).map(([k, v]) => [k, v.mul || {}]));

// 联机出鱼表：排除 soloOnly（碎片、鲨鱼），其余（含鲸鱼/蝠鲼/海马/龙虾/海星及新增稀有物种）全部同步
const SPEC = Object.fromEntries(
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

class Room {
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

// ── worker/index.js ──
/* Cloudflare Worker + Durable Objects：线上联机与云端档案服务器
 *
 * - FishingRoom：每个房间一个 Durable Object 实例，复用 server/room.mjs。
 * - PlayerVault：全局 SQLite Durable Object，承载云端存档、战绩历史与周挑战榜单（无需额外配置 D1 即可在免费方案运行；若绑定了 env.DB 也可无缝扩展）。
 */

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
