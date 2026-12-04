// ── 联机客户端、撞船/缠线、大厅等待舱与团队战 ──
const PCOLORS = ["#7fd3ff", "#ffd166", "#ff9145", "#8bf5a8", "#d4699a", "#c6a2ff"];
const pColor = id => PCOLORS[Math.abs(id | 0) % PCOLORS.length];
const EMOJI = ["👍", "😂", "🎣", "😱"];

const NET = {
  ws: null, you: null, hostId: null, token: "", room: "", name: "", selectedMap: "auto",
  players: new Map(), hooks: new Map(),
  send(o) { if (NET.ws && NET.ws.readyState === 1) NET.ws.send(JSON.stringify(o)); },
};

let ramCd = 0, dazed = 0, tangleT = 0, ramCharge = null, ramTold = false;
let hookReportT = 0, qbarKey = "";
const boatX = h => (h.rsx != null ? h.rsx : h.rx);
const dazeMul = () => (dazed > 0 ? 0.4 : 1) * (tangleT > 0 ? 0.55 : 1);

function stepRam(dt) {
  ramCd = Math.max(0, ramCd - dt); dazed = Math.max(0, dazed - dt); tangleT = Math.max(0, tangleT - dt);
  if (ramCharge) {
    ramCharge.t += dt;
    if (!ramCharge.hit && ramCharge.t >= ramCharge.dur * 0.45) {
      ramCharge.hit = true;
      if (ramCharge.fx) {
        splash(shipHome + ramCharge.off, SEA_Y, 20, "#ffd9a6");
        shakeT = Math.max(shakeT, 0.26); beep(120, 0.22, "sawtooth", 0.06);
        setTimeout(() => beep(90, 0.16, "square", 0.05), 60);
      }
    }
    if (ramCharge.t >= ramCharge.dur) ramCharge = null;
  }
  const want = ramCharge ? ramCharge.off * Math.sin(Math.min(1, ramCharge.t / ramCharge.dur) * Math.PI) : 0;
  shipOff += (want - shipOff) * Math.min(1, dt * 14);
}

const isTeammate = id => {
  if (mpMode !== "team") return false;
  const me = NET.players.get(NET.you), other = NET.players.get(id);
  return !!(me && other && me.team && me.team === other.team);
};

const ramReady = () => online && !spectating && state === "playing" && ramCd <= 0 && dazed <= 0 && hook.state === "idle";
const inRamRange = h => Math.abs(boatX(h) - shipHome) <= RAM_RANGE;

function ramTargetAt(x, y) {
  if (!online || spectating) return null;
  if (y > SEA_Y + 8 || y < SEA_Y - 48) return null;
  let bestId = null, bd = 36;
  for (const [id, h] of NET.hooks) {
    if (!NET.players.has(id) || isTeammate(id)) continue;
    const d = Math.abs(boatX(h) - x);
    if (d < bd) { bd = d; bestId = id; }
  }
  return bestId;
}

function nearestRam() {
  let bestId = null, bd = Infinity;
  for (const [id, h] of NET.hooks) {
    if (!NET.players.has(id) || isTeammate(id)) continue;
    const d = Math.abs(boatX(h) - shipHome);
    if (d < bd) { bd = d; bestId = id; }
  }
  return bestId;
}

function tryRam(id) {
  if (!online || spectating || state !== "playing") return;
  const h = NET.hooks.get(id);
  if (!h || !NET.players.has(id) || isTeammate(id)) { pop(ship.x, SEA_Y - 40, t("ram_none"), "#a8c8da", 18); return; }
  if (dazed > 0) { pop(ship.x, SEA_Y - 40, t("ram_dazed"), "#ff9f6b", 18); return; }
  if (ramCd > 0) { pop(ship.x, SEA_Y - 40, t("ram_cd", { n: Math.ceil(ramCd) }), "#a8c8da", 18); return; }
  if (hook.state !== "idle") { pop(ship.x, SEA_Y - 40, t("ram_busy"), "#a8c8da", 18); return; }
  if (!inRamRange(h)) { pop(ship.x, SEA_Y - 40, t("ram_far"), "#a8c8da", 18); return; }
  ramCd = RAM_CD_CLIENT;
  ramCharge = { t:0, dur:0.5, off:clamp(boatX(h) - shipHome, -RAM_RANGE, RAM_RANGE), hit:false, fx:true };
  NET.send({ t:"ram", id });
}

function ramHit(byId) {
  const h = NET.hooks.get(byId), from = h ? boatX(h) : ship.x, dir = hook.x >= from ? 1 : -1;
  dazed = RAM_DAZE;
  if (hook.state !== "idle") hook.x = clamp(hook.x + dir * RAM_SHOVE, 20, W - 20);
  if (struggle) struggle.stall = Math.max(struggle.stall, 0.6);
  ramCharge = { t:0, dur:0.55, off:dir * 40, hit:true, fx:false };
  shakeT = Math.max(shakeT, 0.36); pop(ship.x, SEA_Y + 70, t("ram_hit"), "#ff9f6b", 22); beep(110, 0.26, "sawtooth", 0.06);
  if (navigator.vibrate) try { navigator.vibrate(110); } catch (_) {}
}

function stepTangle(dt) {
  if (!online || spectating || hook.state === "idle") return;
  for (const [id, h] of NET.hooks) {
    if (!NET.players.has(id) || h.st === "idle") continue;
    if (isTeammate(id)) continue; // 队友之间避免互卡缠线
    const dx = hook.x - h.rx, dy = hook.y - h.ry;
    if (Math.abs(dx) >= TANGLE_X || Math.abs(dy) >= TANGLE_Y) continue;
    const first = tangleT <= 0; tangleT = 0.4;
    const dir = Math.abs(dx) > 2 ? Math.sign(dx) : (NET.you > id ? 1 : -1);
    hook.x = clamp(hook.x + dir * 95 * dt, 20, W - 20);
    if (first) { pop(hook.x, hook.y - 40, t("tangle"), "#ffd24a", 19); beep(240, 0.1, "square", 0.035); }
    break;
  }
}

function netHookReport(dt) {
  hookReportT -= dt; if (hookReportT > 0) return; hookReportT = 0.1;
  NET.send({ t:"hook", x:Math.round(hook.x), y:Math.round(hook.y), st:hook.state, n:hook.catches.length, s:Math.round(ship.x) });
}

function netLerpHooks(dt) {
  const k = Math.min(1, dt * 12);
  for (const h of NET.hooks.values()) { h.rx += (h.x - h.rx) * k; h.ry += (h.y - h.ry) * k; h.rsx += (h.sx - h.rsx) * k; }
}

function netItem(w) {
  const kind = KINDS[w.kind]; if (!kind) return;
  items.push({ id:w.kind, netId:w.id, kind, dir:w.vx >= 0 ? 1 : -1, x:w.x, y:w.y, vx:w.vx, wob:Math.random() * Math.PI * 2, t:0, life:w.life, dart:0 });
}

function netDrop(netId) {
  const i = items.findIndex(it => it.netId === netId); if (i >= 0) items.splice(i, 1);
  const c = hook.catches.findIndex(it => it.netId === netId);
  if (c >= 0) {
    hook.catches.splice(c, 1);
    // 修复：如果高分大货被抢走，及时清理遗留 QTE 状态
    if (struggle && !hook.catches.some(it => itemScore(it) >= 400)) struggle = null;
  }
  hook.pull = pullSpeed();
}

function netNote(text, cls = "") { el.mpNote.textContent = text; el.mpNote.className = "mp-note" + (cls ? " " + cls : ""); }

function netEnter(targetState = "playing") {
  online = true; daily = false; weekly = false; superRun = false;
  resizeCanvas();
  items = []; pops = []; sparks = [];
  hook = { state:"idle", x:W/2, y:SEA_Y, catches:[], pull:0 };
  struggle = null; combo = 0; score = 0; caught = {}; earned = {}; newSeen = []; curCastChain = 0;
  ramCd = 0; dazed = 0; tangleT = 0; ramCharge = null; shipOff = 0;
  roundStat = { maxChain:0, maxCombo:0, powersUsed:0, score:0, mineHits:0, scene, caught:{}, mpRank:0, mpPlayers:0, sharkMeals:0, rams:0, rareCatches:0, teamWin:false };
  mineHits = 0; powersSeen.clear();
  state = targetState;
  el.menu.classList.add("hidden");
  el.over.classList.add("hidden");
  el.lobby.classList.toggle("hidden", targetState !== "lobby");
}

function leaveOnline() {
  NET.token = "";
  if (NET.ws) { try { NET.ws.close(1000, "Leave"); } catch (_) {} NET.ws = null; }
  online = false; spectating = false; state = "menu";
  NET.hooks.clear(); NET.players.clear();
  el.lobby.classList.add("hidden"); el.over.classList.add("hidden"); el.menu.classList.remove("hidden");
  resizeCanvas(); syncHud();
}

function goOnline(useToken = "") {
  let url = el.mpUrl.value.trim();
  const room = ((el.mpRoom.value.trim() || "LOBBY").toUpperCase().replace(/[^A-Z0-9_-]/g, "") || "LOBBY").slice(0, 16);
  if (!url) { netNote(t("net_need_url"), "err"); return; }
  url = url.replace(/^https:\/\//i, "wss://").replace(/^http:\/\//i, "ws://");
  if (!/^wss?:\/\//i.test(url)) url = "wss://" + url.replace(/^\/+/, "");
  url = url.replace(/\/+$/, ""); if (!/\/room$/.test(url)) url += "/room";
  try { localStorage.setItem(NET_KEY, url); } catch (_) {}

  const name = (el.mpName.value.trim() || NET.name || t("nick") + Math.floor(Math.random() * 90 + 10)).slice(0, 12);
  NET.name = name; el.mpName.value = name;
  try { localStorage.setItem(NAME_KEY, name); } catch (_) {}
  NET.room = room; el.mpRoom.value = room;
  netNote(t("net_connecting", { room }));

  let ws;
  try {
    const q = `room=${encodeURIComponent(room)}&name=${encodeURIComponent(name)}&v=2&lv=${playerLevel().lv}&skin=${encodeURIComponent(PROFILE.selectedSkin)}` +
              (el.mpSpec.checked ? "&spec=1" : "") + (useToken ? `&token=${encodeURIComponent(useToken)}` : "");
    ws = new WebSocket(`${url}?${q}`);
  } catch (e) { netNote(t("net_bad_url", { e: e.message }), "err"); return; }
  NET.ws = ws;

  ws.onopen  = () => netNote(t("net_connected", { room }), "ok");
  ws.onerror = () => netNote(t("net_fail"), "err");
  ws.onclose = () => {
    if (NET.ws !== ws) return;
    NET.ws = null;
    if (!online) { netNote(t("net_closed"), "err"); return; }
    // 对局中断线：尝试带 token 自动重连一次
    if (state === "playing" && NET.token) {
      const tok = NET.token;
      NET.token = "";
      setTimeout(() => { if (!NET.ws && online) goOnline(tok); }, 900);
      return;
    }
    online = false; spectating = false; resizeCanvas(); state = "menu";
    NET.hooks.clear(); NET.players.clear();
    el.lobby.classList.add("hidden"); el.over.classList.add("hidden"); el.menu.classList.remove("hidden");
    netNote(t("net_dropped"), "err"); syncHud();
  };
  ws.onmessage = ev => { let m; try { m = JSON.parse(ev.data); } catch (_) { return; } netHandle(m); };
}

function netHandle(m) {
  switch (m.t) {
    case "error":
      netNote(m.msg || m.code || "Error", "err");
      break;

    case "welcome":
      NET.you = m.you; NET.hostId = m.hostId; if (m.token) NET.token = m.token;
      spectating = !!m.spec; specCount = m.specs || 0;
      mpMode = m.mode || (m.coop ? "coop" : "ffa");
      coop = mpMode === "coop"; coopTarget = m.target || 0;
      mpTeams = m.teams || { red: 0, blue: 0 };
      NET.selectedMap = m.selectedMap || "auto";
      NET.players = new Map((m.players || []).map(p => [p.id, p]));
      netEnter(m.state === "playing" ? "playing" : "lobby");
      items = []; (m.items || []).forEach(netItem);
      timeLeft = m.time; fever = !!m.fever;
      if (m.dur) { roundTime = m.dur; renderDurSeg(); }
      if (m.map) gmap = MAPS[m.map] ? m.map : "open";
      if (m.scene) setScene(m.scene);
      netNote(spectating ? t("net_spectating", { room: NET.room }) : t("net_connected", { room: NET.room }), "ok");
      el.stage.classList.toggle("fever", !!m.fever);
      if (m.state === "playing") {
        if (!ramTold && !spectating) { ramTold = true; ramHint(); }
      } else {
        if (el.mpCoop.checked && mpMode === "ffa" && NET.hostId === NET.you) {
          NET.send({ t:"lobby_cfg", mode:"coop", dur: roundTime });
        }
        renderLobby();
      }
      syncHud();
      break;

    case "lobby":
      NET.hostId = m.hostId; specCount = m.specs || 0;
      mpMode = m.mode || (m.coop ? "coop" : "ffa"); coop = mpMode === "coop";
      if (m.dur) { roundTime = m.dur; renderDurSeg(); }
      NET.selectedMap = m.selectedMap || "auto";
      NET.players = new Map((m.players || []).map(p => [p.id, p]));
      if (state !== "playing") {
        state = "lobby"; el.over.classList.add("hidden"); el.lobby.classList.remove("hidden");
        renderLobby();
      }
      syncHud();
      break;

    case "joined":
      specCount = m.specs || 0;
      if (m.hostId) NET.hostId = m.hostId;
      if (m.p.spec) { pop(W / 2, SEA_Y + 130, t("pop_join_spec", { name: m.p.name }), "#9be7ff", 18); break; }
      NET.players.set(m.p.id, m.p);
      if (state === "lobby") renderLobby();
      else pop(W / 2, SEA_Y + 130, t("pop_join", { name: m.p.name }), "#9be7ff", 19);
      break;

    case "rejoined":
      pop(W / 2, SEA_Y + 130, `${m.name} ↺`, "#8bf5a8", 18);
      break;

    case "left":
      specCount = m.specs || 0;
      if (m.hostId) NET.hostId = m.hostId;
      NET.players.delete(m.id); NET.hooks.delete(m.id);
      if (state === "lobby") renderLobby();
      break;

    case "start":
      netEnter("playing");
      timeLeft = m.time; fever = false; bonusGiven = 0;
      mpMode = m.mode || (m.coop ? "coop" : "ffa");
      coop = mpMode === "coop"; coopTarget = m.target || 0; coopTeam = 0;
      mpTeams = m.teams || { red: 0, blue: 0 };
      if (m.dur) { roundTime = m.dur; renderDurSeg(); }
      if (m.map) gmap = MAPS[m.map] ? m.map : "open";
      if (m.scene) { setScene(m.scene); announceScene(); }
      if (!ramTold && !spectating) { ramTold = true; ramHint(); }
      el.stage.classList.remove("fever");
      NET.players = new Map((m.players || []).map(p => [p.id, p]));
      syncHud();
      break;

    case "spawn": (m.items || []).forEach(netItem); break;
    case "despawn": (m.ids || []).forEach(netDrop); break;

    case "grabbed": {
      const mine = m.by === NET.you;
      if (m.kind === "puffer" || m.kind === "mine") applyBurst(m.kind, m.x, m.y);
      const p = NET.players.get(m.by); if (p) p.score = m.score;
      if (m.teams) mpTeams = m.teams;
      timeLeft = m.time;
      if (mine) {
        score = m.score; combo = m.combo;
        roundStat.maxCombo = Math.max(roundStat.maxCombo, combo);
        const it = hook.catches.find(c => c.netId === m.id), kind = KINDS[m.kind];
        if (kind.hazard) { hazardHit({ kind, id: m.kind }, hook.x, SEA_Y + 16); syncHud(); break; }
        if (kind.power) {
          if (m.kind === "ink") { pop(hook.x, SEA_Y + 16, t("ink_use"), "#c6a2ff", 21); beep(520, 0.18, "square", 0.05); }
          else activatePower(m.kind, hook.x, SEA_Y + 16);
          syncHud(); break;
        }
        curCastChain++;
        roundStat.maxChain = Math.max(roundStat.maxChain, curCastChain);
        recordLocalCatch(m.kind, m.gained);
        pop(hook.x, SEA_Y + 16, t("pop_gain", { name: kindName(m.kind), n: m.gained }), kind.color || "#ffd24a");
        if (m.bonus > 0) {
          pop(hook.x + 70, SEA_Y + 40, `+${m.bonus}s`, "#8bf5a8", 21);
          el.timeBoard.classList.add("boost"); clearTimeout(land.boostT);
          land.boostT = setTimeout(() => el.timeBoard.classList.remove("boost"), 700);
        }
        if (!seen.has(m.kind)) {
          seen.add(m.kind); newSeen.push(kindName(m.kind)); saveSeen();
          pop(hook.x, SEA_Y + 108, t("pop_dex", { name: kindName(m.kind) }), "#9be7ff", 20);
        }
        caught[m.kind] = (caught[m.kind] || 0) + 1;
        earned[m.kind] = (earned[m.kind] || 0) + m.gained;
        if (!it) pop(hook.x, SEA_Y + 60, t("pop_won"), "#ffd24a", 19);
      } else {
        const had = hook.catches.some(c => c.netId === m.id);
        netDrop(m.id);
        if (m.kind === "ink" && !spectating && !isTeammate(m.by)) inkSplat();
        if (had) pop(hook.x, hook.y - 30, t("pop_stolen"), "#ff9f6b", 19);
      }
      syncHud();
      break;
    }

    case "emote": emotes.set(m.by, { e: m.e, t: performance.now() / 1000 }); break;

    case "rammed":
      if (m.to === NET.you && !spectating) ramHit(m.by);
      else if (m.by === NET.you) {
        roundStat.rams = (roundStat.rams || 0) + 1;
        const who = NET.players.get(m.to);
        pop(ship.x, SEA_Y - 60, t("ram_did", { name: who ? who.name : "?" }), "#ffd24a", 20);
      } else {
        const h = NET.hooks.get(m.to);
        if (h) { splash(h.rx, SEA_Y, 14, "#ffd9a6"); beep(130, 0.16, "sawtooth", 0.04); }
      }
      break;

    case "hooks":
      for (const [idStr, v] of Object.entries(m.h || {})) {
        const id = +idStr; if (id === NET.you) continue;
        const sx = v[4] != null ? v[4] : v[0];
        const h = NET.hooks.get(id) || { x:v[0], y:v[1], rx:v[0], ry:v[1], st:v[2], n:v[3], sx, rsx:sx };
        h.x = v[0]; h.y = v[1]; h.st = v[2]; h.n = v[3]; h.sx = sx;
        NET.hooks.set(id, h);
      }
      break;

    case "tick":
      timeLeft = m.time; specCount = m.specs || 0;
      mpMode = m.mode || (m.coop ? "coop" : "ffa");
      coop = mpMode === "coop"; coopTarget = m.target || 0; coopTeam = m.team || 0;
      if (m.teams) mpTeams = m.teams;
      if (m.fever !== fever) {
        fever = m.fever; bgmRate(); el.stage.classList.toggle("fever", fever);
        if (fever) {
          pop(W / 2, SEA_Y + 90, t("pop_fever"), "#ffb35e", 27);
          [660, 830, 990, 1240].forEach((f, i) => setTimeout(() => beep(f, 0.16, "square", 0.05), i * 80));
        }
      }
      (m.players || []).forEach(p => {
        const cur = NET.players.get(p.id);
        if (cur) cur.score = p.score; else NET.players.set(p.id, p);
        if (p.id === NET.you) score = p.score;
      });
      syncHud();
      break;

    case "over":
      state = "over"; struggle = null; dazed = 0; tangleT = 0; ramCharge = null; shipOff = 0;
      showPane("sum");
      NET.players = new Map((m.players || []).map(p => [p.id, p]));
      showOnlineResults(m, false);
      break;
  }
}

function syncQbar() {
  const show = online && state === "playing";
  const cd   = Math.ceil(ramCd);
  const who  = show && !spectating ? nearestRam() : null;
  const ok   = who != null && ramReady() && inRamRange(NET.hooks.get(who));
  const key  = `${show}|${spectating}|${cd}|${ok}`;
  if (key === qbarKey) return;
  qbarKey = key;
  el.qbar.classList.toggle("hidden", !show);
  el.qbarRam.style.display = spectating ? "none" : "";
  el.qbarRam.classList.toggle("dim", !ok);
  el.qbarRam.classList.toggle("cd", cd > 0);
  el.qbarRam.textContent = cd > 0 ? cd : "💥";
}

const ramHint = () => setTimeout(() => { if (online && state === "playing") pop(W / 2, SEA_Y + 150, t("ram_tip"), "#9be7ff", 16); }, 1600);
function ramNearest() { const who = nearestRam(); if (who == null) pop(ship.x, SEA_Y - 40, t("ram_none"), "#a8c8da", 18); else tryRam(who); }
function sendEmote(i) { if (!online || !EMOJI[i]) return; emotes.set(NET.you, { e:i, t:performance.now() / 1000 }); NET.send({ t:"emote", e:i }); }

function drawEmotes() {
  const now = performance.now() / 1000;
  for (const [id, em] of emotes) {
    if (now - em.t > 2.2) { emotes.delete(id); continue; }
    const h = NET.hooks.get(id);
    const x = id === NET.you ? ship.x : (h ? boatX(h) : W / 2);
    const y = SEA_Y - 52 - (now - em.t) * 22;
    ctx.globalAlpha = Math.max(0, 1 - (now - em.t) / 2.2);
    ctx.font = "30px 'Segoe UI Emoji','Apple Color Emoji',sans-serif"; ctx.textAlign = "center";
    ctx.fillText(EMOJI[em.e] || "👍", x, y);
    ctx.globalAlpha = 1;
  }
}

function drawRemotes() {
  const canRam = ramReady();
  for (const [id, h] of NET.hooks) {
    const p = NET.players.get(id); if (!p) continue;
    const col = mpMode === "team" ? (p.team === "red" ? "#ff6b5a" : "#58b8ff") : pColor(id);
    const bx  = boatX(h);
    ctx.strokeStyle = col; ctx.globalAlpha = 0.75; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(bx, SEA_Y - 14); ctx.quadraticCurveTo((bx + h.rx) / 2, (SEA_Y - 14 + h.ry) / 2 + 16, h.rx, h.ry); ctx.stroke();
    ctx.globalAlpha = 1; ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(bx - 15, SEA_Y - 16); ctx.lineTo(bx + 15, SEA_Y - 16); ctx.lineTo(bx + 9, SEA_Y - 6); ctx.lineTo(bx - 9, SEA_Y - 6); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(h.rx, h.ry, 4, 0, Math.PI * 2); ctx.fill();
    ctx.font = "700 12px 'Segoe UI','PingFang SC',sans-serif"; ctx.textAlign = "center";
    const w = ctx.measureText(p.name).width + 10;
    ctx.fillStyle = "rgba(3,18,32,.55)"; pill(ctx, bx - w / 2, SEA_Y - 34, w, 15, 5); ctx.fill();
    ctx.fillStyle = col; ctx.fillText(p.name, bx, SEA_Y - 23);

    if (canRam && !isTeammate(id) && inRamRange(h)) {
      ctx.font = "16px 'Segoe UI Emoji','Apple Color Emoji',sans-serif"; ctx.textAlign = "center";
      ctx.globalAlpha = 0.65 + Math.sin(waveT * 6) * 0.3; ctx.fillText("💥", bx, SEA_Y - 40); ctx.globalAlpha = 1;
    }
    if (tangleT > 0 && hook.state !== "idle" && h.st !== "idle" && !isTeammate(id) &&
        Math.abs(hook.x - h.rx) < TANGLE_X + 40 && Math.abs(hook.y - h.ry) < TANGLE_Y + 30) {
      const mx = (hook.x + h.rx) / 2, my = (hook.y + h.ry) / 2;
      ctx.strokeStyle = "#ffd24a"; ctx.lineWidth = 2.2; ctx.lineJoin = "round"; ctx.beginPath();
      for (let i = 0; i <= 10; i++) {
        const a = i / 10 * Math.PI * 2 + waveT * 2, r = i % 2 ? 4.5 : 11;
        i ? ctx.lineTo(mx + Math.cos(a) * r, my + Math.sin(a) * r) : ctx.moveTo(mx + Math.cos(a) * r, my + Math.sin(a) * r);
      }
      ctx.closePath(); ctx.stroke();
    }
  }
  if (NET.players.size) {
    const list = [...NET.players.values()].sort((a, b) => b.score - a.score).slice(0, 6);
    ctx.textAlign = "right"; ctx.font = "700 13px 'Segoe UI','PingFang SC',sans-serif";
    let y = SEA_Y + 26;
    for (const p of list) {
      const badge = mpMode === "team" ? (p.team === "red" ? "🔴 " : "🔵 ") : "";
      const txt = `${badge}${p.name} ${p.score}`;
      const w = ctx.measureText(txt).width + 12;
      ctx.fillStyle = "rgba(3,18,32,.5)"; pill(ctx, W - 12 - w, y - 12, w, 17, 5); ctx.fill();
      ctx.fillStyle = p.id === NET.you ? "#ffd24a" : (mpMode === "team" ? (p.team === "red" ? "#ff8b7d" : "#7fd3ff") : pColor(p.id));
      ctx.fillText(txt, W - 18, y); y += 21;
    }
    if (specCount > 0) {
      const txt = t("watching", { n: specCount }), w = ctx.measureText(txt).width + 12;
      ctx.fillStyle = "rgba(3,18,32,.5)"; pill(ctx, W - 12 - w, y - 12, w, 17, 5); ctx.fill();
      ctx.fillStyle = "#a8c8da"; ctx.fillText(txt, W - 18, y);
    }
    ctx.textAlign = "center";
  }
}
