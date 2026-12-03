/* 宝藏海湾 · 共享游戏数据与纯函数目录 (Single Source of Truth)
 *
 * 客户端（经 scripts/build.mjs 内联打包）与服务端（server/room.mjs、worker/index.js）
 * 共用同一份物种、地图、天色、升级、道具、经验曲线与轨迹估算规则，彻底消除两端漂移。
 */

export const GAME_TIME       = 60;
export const DURATIONS       = [30, 60, 120];
export const FEVER_MULT      = 1.5;
export const SUPER_TIME      = 45;
export const SUPER_MULT      = 2;
export const OVER_HOLD       = 8;
export const READY_LOCK_OVER = 3; // 局末结算保护期（秒），防止误触瞬间重开
export const MAX_ITEMS       = 26;
export const MAX_CHAIN       = 8;
export const MAX_WINCH       = 3;
export const COIN_PER        = 12;
export const SHARD_MAX       = 5;
export const MEAL_VALUE      = 70;
export const MAX_MEALS       = 6;

export const RAM_CD_CLIENT   = 5;
export const RAM_CD_SERVER   = 4.5;
export const RAM_IMMUNE      = 2;
export const RAM_RANGE       = 200;
export const RAM_DAZE        = 1.0;
export const RAM_SHOVE       = 72;
export const TANGLE_X        = 34;
export const TANGLE_Y        = 64;

// 逻辑坐标系（服务器与联机客户端统一使用 BASE_W）
export const BASE_W  = 600;
export const MAX_W   = 2200;
export const H       = 980;
export const SEA_Y   = 210;
export const FLOOR_Y = H - 34; // 946
export const TOP     = SEA_Y + 40; // 250
export const SPAN    = FLOOR_Y - 30 - TOP; // 666

export const feverAt   = dur => Math.min(20, Math.max(10, Math.round(dur * 0.33)));
export const bonusCap  = dur => Math.round(dur * 0.42);
export const maxClock  = (dur, hullLv = 0) => dur + hullLv * 3 + bonusCap(dur) + 25;
export const timeBonus = score => score >= 400 ? 3 : score >= 150 ? 2 : score >= 60 ? 1 : 0;
export const clamp     = (v, a, b) => v < a ? a : v > b ? b : v;

// 速度区间（客户端与服务端共用）
export const SPEED = {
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
export const KINDS = {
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

export const POWERS = {
  magnet:  { dur: 6 },
  bighook: { dur: 8, mult: 1.8 },
  turbo:   { dur: 10, mult: 1.6 },
  watch:   { time: 5 },
  ink:     { offense: true },
};

export const SCENES = {
  day:   { w:38, sky:["#8fd8f2","#d9f2fb"], sea:["#1d8fc4","#0e6395","#03203a"], cloud:"rgba(255,255,255,.75)", ray:0.07, bob:1 },
  dusk:  { w:20, sky:["#ff9e6b","#ffe0b5"], sea:["#2a6d92","#1b4a6b","#04182b"], cloud:"rgba(255,222,196,.7)",  ray:0.05, bob:1.2 },
  night: { w:25, sky:["#08152b","#1d3557"], sea:["#0d3550","#08243a","#010d18"], cloud:"rgba(200,215,240,.32)", ray:0.03, bob:1, dark:0.58 },
  storm: { w:17, sky:["#3f4d59","#8a9aa6"], sea:["#16607f","#0b4460","#021726"], cloud:"rgba(208,218,228,.55)", ray:0.02, bob:2.3, rain:true, bolt:true },
};

export const MAPS = {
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

export const UPGRADES = [
  { id:"line",  zh:"鱼线", en:"Line",  icon:"🧵", max:5, cost:l => 120 + l * 110, zhE:"收线速度 +8%/级",    enE:"+8% reel speed per level" },
  { id:"hook",  zh:"鱼钩", en:"Hook",  icon:"🪝", max:5, cost:l => 150 + l * 130, zhE:"命中范围 +9%/级",    enE:"+9% hook reach per level" },
  { id:"winch", zh:"绞盘", en:"Winch", icon:"⚙️", max:3, cost:l => 400 + l * 350, zhE:"一钩多串 1 个/级",   enE:"+1 to the chain limit per level" },
  { id:"hull",  zh:"船体", en:"Hull",  icon:"⛵", max:4, cost:l => 300 + l * 260, room:true, zhE:"每局 +3 秒/级",      enE:"+3s of round time per level" },
  { id:"luck",  zh:"运气", en:"Luck",  icon:"🍀", max:4, cost:l => 350 + l * 300, room:true, zhE:"大货出现率 +14%/级", enE:"+14% big-catch spawn rate per level" },
];

export const SKINS = [
  { id:"classic",    zh:"黑帆海盗船", en:"Black-Sail Brig",   unlockLv:1,  hull:"#8b5424", trim:"#6b3f1d", sail:"#22252b", flag:"#111111", glow:null },
  { id:"crimson",    zh:"赤红掠夺者", en:"Crimson Raider",    unlockLv:2,  hull:"#8b2624", trim:"#5a1412", sail:"#b82d24", flag:"#3b0c0a", glow:null },
  { id:"gilded",     zh:"黄金旗舰",   en:"Gilded Galleon",    unlockLv:5,  hull:"#b37f1c", trim:"#734d08", sail:"#f4dfa8", flag:"#6b3f1d", glow:"rgba(255,210,74,.28)" },
  { id:"icebreaker", zh:"极光破冰号", en:"Aurora Breaker",    unlockLv:8,  hull:"#3b6e8c", trim:"#22465c", sail:"#d9f2fb", flag:"#143a52", glow:"rgba(127,211,255,.25)" },
  { id:"ghost",      zh:"幽灵船",     en:"Spectral Schooner", unlockLv:12, hull:"#2d3e50", trim:"#1a2530", sail:"#7fd3ff", flag:"#0f1924", glow:"rgba(155,231,255,.35)" },
];

// 经验与军衔
export const xpForLevel = lv => lv <= 1 ? 0 : Math.round(150 * Math.pow(lv - 1, 1.45));

export function levelFromXp(totalXp) {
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

export const TITLES = [
  { lv:1,  zh:"见习水手", en:"Deckhand" },
  { lv:3,  zh:"甲板水手", en:"Able Seaman" },
  { lv:5,  zh:"水手长",   en:"Bosun" },
  { lv:8,  zh:"军需官",   en:"Quartermaster" },
  { lv:12, zh:"私掠船长", en:"Corsair Captain" },
  { lv:18, zh:"深海猎手", en:"Abyss Hunter" },
  { lv:25, zh:"黄金海盗王", en:"Sovereign of Gold" },
];

export function captainTitle(lv, lang = "zh") {
  let chosen = TITLES[0];
  for (const row of TITLES) if (lv >= row.lv) chosen = row;
  return lang === "en" ? chosen.en : chosen.zh;
}

// 本地时区 YYYY-MM-DD（修复原 toISOString() 在东八区早上 8 点前切日延迟的问题）
export function localDateKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function isoWeekKey(d = new Date()) {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((date - yearStart) / 86400000) + 1) / 7);
  return `${date.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

export const WEEKLY_MODIFIERS = [
  { id:"storm_trench", map:"trench", scene:"storm", zh:"暴风深海沟 · 大货双倍", en:"Stormy Trench · 2× Deep Catches", mul:{ angler:2, oarfish:2, boss:1.5 } },
  { id:"golden_wreck", map:"wreck",  scene:"dusk",  zh:"黄金沉船 · 宝箱与古物潮", en:"Golden Wreck · Relic Surge",       mul:{ coin:2, amphora:2.5, crown:2.5, mine:0.6 } },
  { id:"polar_hunt",   map:"polar",  scene:"night", zh:"极夜鲸潮 · 提灯捕鲸",     en:"Polar Night · Whale Tide",         mul:{ whale:2.2, narwhal:2.4, sword:1.6 } },
  { id:"reef_blitz",   map:"reef",   scene:"day",   zh:"珊瑚狂欢 · 零水雷串钩",   en:"Reef Blitz · Zero Mines",          mul:{ clown:1.8, small:1.8, puffer:1.8, mine:0, boot:0.2 } },
];

export function getWeeklyChallenge(d = new Date()) {
  const key = isoWeekKey(d);
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  const mod = WEEKLY_MODIFIERS[h % WEEKLY_MODIFIERS.length];
  return { key, seed: `treasureCove-weekly-${key}`, ...mod };
}

export const SEASONAL_EVENTS = [
  { id:"lunar_tide",  months:[1, 2],   zh:"新春潮汐祭",   en:"Lunar Tide Festival",   badge:"🏮", bonusMult:1.15, boostKinds:["king","coin","crown"] },
  { id:"coral_bloom", months:[5, 6],   zh:"珊瑚盛放季",   en:"Coral Bloom",           badge:"🪸", bonusMult:1.1,  boostKinds:["clown","seahorse","manta"] },
  { id:"ghost_fleet", months:[10, 11], zh:"幽灵船月",     en:"Phantom Armada Month",  badge:"👻", bonusMult:1.15, boostKinds:["ghostjelly","amphora","angler"] },
  { id:"winter_gale", months:[12],     zh:"冬至极寒潮",   en:"Winter Solstice Surge", badge:"❄️", bonusMult:1.15, boostKinds:["narwhal","whale","crown"] },
];

export function getActiveEvent(d = new Date()) {
  const m = d.getMonth() + 1;
  return SEASONAL_EVENTS.find(e => e.months.includes(m)) || null;
}

// 服务端用于 grab 合理性校验的轨迹估算（含宽容边界）
export function estimateItemPos(it, elapsedSec, W = BASE_W) {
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
