// ── UI 控制器：菜单分页、图鉴浏览器、档案/皮肤/历史、联机大厅、结算、成绩图与主循环 ──
const el = {
  score: document.getElementById("hud-score"),
  time:  document.getElementById("hud-time"),
  best:  document.getElementById("hud-best"),
  timeBoard: document.getElementById("board-time"),
  menu:  document.getElementById("overlay-menu"),
  lobby: document.getElementById("overlay-lobby"),
  over:  document.getElementById("overlay-over"),
  overScore: document.getElementById("over-score"),
  overTable: document.getElementById("over-table"),
  overBest:  document.getElementById("over-best"),
  sound: document.getElementById("btn-sound"),
  music: document.getElementById("btn-music"),
  full:  document.getElementById("btn-full"),
  lockBtn: document.getElementById("btn-lock"),
  lock:  document.getElementById("lock"),
  lockPw: document.getElementById("lock-pw"),
  lockBad: document.getElementById("lock-bad"),
  segDur: document.getElementById("seg-dur"),
  menuRank: document.getElementById("menu-rank"),
  overRank: document.getElementById("over-rank"),
  share: document.getElementById("btn-share"),
  mpSpec: document.getElementById("mp-spec"),
  mpCoop: document.getElementById("mp-coop"),
  daily: document.getElementById("btn-daily"),
  weekly: document.getElementById("btn-weekly"),
  dailyNote: document.getElementById("daily-note"),
  lang:  document.getElementById("btn-lang"),
  stage: document.getElementById("stage"),
  dexCount: document.getElementById("dex-count"),
  achvHead: document.getElementById("achv-head"),
  overDex:  document.getElementById("over-dex"),
  overCoins: document.getElementById("over-coins"),
  overXp:   document.getElementById("over-xp"),
  overUpsell: document.getElementById("over-upsell"),
  qbar: document.getElementById("qbar"),
  qbarRam: document.getElementById("qbar-ram"),
  qbarLeave: document.getElementById("qbar-leave"),
  overYardCoins: document.getElementById("over-yard-coins"),
  overYardList: document.getElementById("over-yard-list"),
  paneYard: document.getElementById("pane-yard"),
  shardPips: document.getElementById("shard-pips"),
  shardNote: document.getElementById("shard-note"),
  superBtn: document.getElementById("btn-super"),
  yardCoins: document.getElementById("yard-coins"),
  yardList:  document.getElementById("yard-list"),
  overTabs: document.getElementById("over-tabs"),
  paneSum:  document.getElementById("pane-sum"),
  paneFish: document.getElementById("pane-fish"),
  fishList: document.getElementById("fish-list"),
  overPlayers: document.getElementById("over-players"),
  mpRoom: document.getElementById("mp-room"),
  mpUrl:  document.getElementById("mp-url"),
  mpName: document.getElementById("mp-name"),
  overMiss: document.getElementById("over-miss"),
  overAchv: document.getElementById("over-achv"),
  card: document.getElementById("btn-card"),
  mpNote: document.getElementById("mp-note"),
  mpPanel: document.getElementById("mp-panel"),
  capLv: document.getElementById("cap-lv"),
  capTitle: document.getElementById("cap-title"),
  capXpFill: document.getElementById("cap-xp-fill"),
  capCoins: document.getElementById("cap-coins"),
  capShards: document.getElementById("cap-shards"),
  eventPill: document.getElementById("event-pill"),
  menuTabs: document.getElementById("menu-tabs"),
  soloMap: document.getElementById("solo-map"),
  dexFilters: document.getElementById("dex-filters"),
  dexGrid: document.getElementById("dex-grid"),
  dexDetail: document.getElementById("dex-detail"),
  achvGrid: document.getElementById("achv-grid"),
  profSummary: document.getElementById("prof-summary"),
  skinRow: document.getElementById("skin-row"),
  histList: document.getElementById("hist-list"),
  cloudStatus: document.getElementById("cloud-status"),
  cloudCodeIn: document.getElementById("cloud-code-in"),
  weeklyLb: document.getElementById("weekly-lb"),
  chkLock: document.getElementById("chk-lock"),
  lobbyTitle: document.getElementById("lobby-title"),
  lobbyRoomInfo: document.getElementById("lobby-room-info"),
  lobbyModeSeg: document.getElementById("lobby-mode-seg"),
  lobbyDurSeg: document.getElementById("lobby-dur-seg"),
  lobbyMap: document.getElementById("lobby-map"),
  lobbyTeamPick: document.getElementById("lobby-team-pick"),
  lobbyRoster: document.getElementById("lobby-roster"),
  btnLobbyReady: document.getElementById("btn-lobby-ready"),
  btnLobbyLaunch: document.getElementById("btn-lobby-launch"),
};
el.best.textContent = best;

let dexFilter = "all", repaintResults = null;

function syncHud() {
  syncQbar();
  el.score.textContent = score;
  el.time.textContent  = Math.ceil(timeLeft);
  el.timeBoard.classList.toggle("warn", state === "playing" && timeLeft <= 10);
}

function renderCapBar() {
  const { lv: clv, curXp, nextNeed } = playerLevel();
  el.capLv.textContent = `Lv.${clv}`;
  el.capTitle.textContent = captainTitle(clv, lang);
  el.capXpFill.style.width = nextNeed ? Math.min(100, Math.round((curXp / nextNeed) * 100)) + "%" : "100%";
  el.capCoins.textContent = boat.coins;
  el.capShards.textContent = `${shards}/${SHARD_MAX}`;
  const ev = getActiveEvent();
  if (ev) {
    el.eventPill.classList.remove("hidden");
    el.eventPill.textContent = `${ev.badge} ${lang === "en" ? ev.en : ev.zh} (×${ev.bonusMult})`;
  } else el.eventPill.classList.add("hidden");
}

function renderMapSelect(selectEl, currentVal) {
  const clv = playerLevel().lv;
  const opts = [`<option value="auto">${t("map_auto")}</option>`];
  for (const [id, mp] of Object.entries(MAPS)) {
    if (mp.w <= 0) continue;
    const lockedMap = clv < (mp.unlockLv || 1);
    const label = (lang === "en" ? mp.en : mp.zh) + (lockedMap ? " 🔒 " + t("map_lock", { lv: mp.unlockLv }) : "");
    opts.push(`<option value="${id}" ${lockedMap ? "disabled" : ""} ${currentVal === id ? "selected" : ""}>${label}</option>`);
  }
  selectEl.innerHTML = opts.join("");
}

function renderRanks(target, hi) {
  const mine = ranks.filter(r => r.dur === roundTime).slice(0, 5);
  target.innerHTML = `<span class="r-hd">${t("rank_hd", { d: roundTime })}</span>` + (mine.length
    ? mine.map((r, i) => {
        const me = hi && r.sc === hi.sc && r.at === hi.at ? " r-me" : "";
        const d  = new Date(r.at), day = `${d.getMonth() + 1}/${d.getDate()}`;
        return `<span class="${me}">${["🥇","🥈","🥉"][i] || (i + 1) + "."}</span>` +
               `<span class="${me}">${day}${r.mode === "mp" ? t("mode_mp") : r.mode === "daily" ? " · ⭐" : r.mode === "weekly" ? " · 🏆" : ""}</span>` +
               `<span class="r-sc${me}">${r.sc}</span>`;
      }).join("")
    : `<span>—</span><span>${t("rank_empty")}</span><span class="r-sc">0</span>`);
}

function fishThumb(id, px = 62) {
  const k = KINDS[id], dpr = Math.min(2, window.devicePixelRatio || 1);
  const c = document.createElement("canvas");
  c.width = c.height = Math.round(px * dpr);
  const g = c.getContext("2d");
  g.scale(dpr, dpr); g.translate(px / 2, px / 2);
  const sc = Math.min(px / (k.hw * 2), px / (k.hh * 2)) * 0.84;
  g.scale(sc, sc);
  try { ART[k.art](g, { kind: k, id, t: 0, wob: 0.5, vx: 1 }); } catch (_) {}
  return c;
}

function renderBestiary() {
  el.dexCount.textContent = `${seen.size} / ${KIND_IDS.length}`;
  el.achvHead.innerHTML = t("achv_head", { a: `<b>${achv.size}</b>`, b: ACHIEVEMENTS.length });
  el.dexGrid.innerHTML = "";
  const list = KIND_IDS.filter(id => {
    const isGot = seen.has(id);
    if (dexFilter === "got") return isGot;
    if (dexFilter === "miss") return !isGot;
    if (dexFilter === "rare") return ["rare", "legendary", "relic"].includes(KINDS[id].rarity);
    return true;
  });
  for (const id of list) {
    const k = KINDS[id], isGot = seen.has(id);
    const card = document.createElement("div");
    card.className = "dex-card" + (isGot ? "" : " locked");
    card.appendChild(fishThumb(id, 46));
    const info = document.createElement("div");
    const rar = t("rarity_" + (k.rarity || "common"));
    info.innerHTML = `<div class="dc-n">${isGot ? kindName(id) : "???"}</div>` +
                     `<div class="dc-v">${k.label != null ? k.label : t("pts", { n: k.score })}</div>` +
                     `<div class="dc-s">${rar}</div>`;
    card.appendChild(info);
    card.addEventListener("click", () => {
      el.dexDetail.classList.remove("hidden");
      if (!isGot) {
        const habitats = Object.entries(MAPS).filter(([, mp]) => mp.w > 0 && (!mp.mul || mp.mul[id] !== 0))
          .slice(0, 4).map(([, mp]) => lang === "en" ? mp.en : mp.zh).join(", ");
        el.dexDetail.innerHTML = `<b>???</b> · ${rar}<br>${t("dex_locked_hint", { maps: habitats || mapName("open") })}`;
      } else {
        const st = PROFILE.dexStats[id] || { count: 1, bestPts: k.score };
        el.dexDetail.innerHTML = `<b>${kindName(id)}</b> · ${rar}<br>` +
          `<span style="color:#ffd24a">${t("dex_stat_line", { c: st.count, b: st.bestPts, s: k.score })}</span><br>${factOf(id)}`;
      }
    });
    el.dexGrid.appendChild(card);
  }
  el.achvGrid.innerHTML = ACHIEVEMENTS.map(a =>
    `<div class="achv-item${achv.has(a.id) ? " on" : ""}">${achv.has(a.id) ? "🏅" : "🔒"} ${achvName(a)}</div>`
  ).join("");
}

function renderProfilePane() {
  const { lv: clv, curXp, nextNeed } = playerLevel();
  el.profSummary.innerHTML = t("prof_stats", {
    name: (el.mpName.value.trim() || t("nick")),
    lv: clv, title: captainTitle(clv, lang),
    xp: PROFILE.xp, cur: curXp, need: nextNeed || "MAX",
    plays: PROFILE.plays, maps: unlockedMapIds().length,
    totalMaps: Object.values(MAPS).filter(m => m.w > 0).length,
  });
  el.skinRow.innerHTML = "";
  for (const s of SKINS) {
    const unlocked = clv >= s.unlockLv;
    const b = document.createElement("button");
    b.className = "skin-btn" + (PROFILE.selectedSkin === s.id ? " on" : "");
    b.disabled = !unlocked;
    b.textContent = (lang === "en" ? s.en : s.zh) + (unlocked ? "" : ` (Lv.${s.unlockLv})`);
    b.addEventListener("click", () => { PROFILE.selectedSkin = s.id; saveProfile(); renderProfilePane(); });
    el.skinRow.appendChild(b);
  }
  el.chkLock.checked = !!PROFILE.lockEnabled;
  el.cloudStatus.innerHTML = PROFILE.cloud.recoveryCode
    ? t("cloud_ok", { code: PROFILE.cloud.recoveryCode })
    : t("cloud_none");
  el.histList.innerHTML = PROFILE.history.length
    ? PROFILE.history.slice(0, 20).map(h => {
        const d = new Date(h.at), ds = `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
        return `<div class="hist-row"><span>${ds} · ${h.mode.toUpperCase()} · ${mapName(h.map)}</span><b>${h.score} pts (+${h.xp || 0} XP)</b></div>`;
      }).join("")
    : `<div class="mp-note">${t("hist_empty")}</div>`;
}

function showMenuTab(tab) {
  for (const b of el.menuTabs.querySelectorAll("button")) b.classList.toggle("on", b.dataset.mtab === tab);
  for (const id of ["play", "yard", "dex", "prof"]) {
    document.getElementById("mpane-" + id).classList.toggle("hidden", id !== tab);
  }
  if (tab === "yard") renderYard(el.yardList, el.yardCoins);
  if (tab === "dex")  renderBestiary();
  if (tab === "prof") renderProfilePane();
}

function renderLobby() {
  el.lobbyTitle.textContent = t("lobby_title", { room: NET.room });
  const isHost = NET.you === NET.hostId && !spectating;
  el.lobbyRoomInfo.textContent = `${NET.players.size} fishers · ${specCount} specs`;
  for (const b of el.lobbyModeSeg.querySelectorAll("button")) {
    b.classList.toggle("on", b.dataset.mode === mpMode);
    b.disabled = !isHost;
  }
  for (const b of el.lobbyDurSeg.querySelectorAll("button")) {
    b.classList.toggle("on", +b.dataset.ld === roundTime);
    b.disabled = !isHost;
  }
  renderMapSelect(el.lobbyMap, NET.selectedMap || "auto");
  el.lobbyMap.disabled = !isHost;
  el.lobbyTeamPick.classList.toggle("hidden", mpMode !== "team" || spectating);

  const me = NET.players.get(NET.you);
  el.lobbyRoster.innerHTML = [...NET.players.values()].map(p => {
    const teamTag = mpMode === "team" ? `<span class="team-pill ${p.team}">${p.team === "red" ? t("team_red") : t("team_blue")}</span>` : "";
    const hostTag = p.id === NET.hostId ? ` <small style="color:#ffd24a">${t("lobby_host")}</small>` : "";
    const rdy = p.ready ? `<span style="color:#8bf5a8">${t("lobby_ready_tag")}</span>` : `<span style="opacity:.65">${t("lobby_wait_tag")}</span>`;
    return `<div class="lobby-p"><span>${teamTag} <b>${p.name}</b> <small>Lv.${p.level || 1}</small>${hostTag}</span><span>${rdy}</span></div>`;
  }).join("");

  el.btnLobbyReady.style.display = spectating ? "none" : "";
  el.btnLobbyReady.textContent = (me && me.ready) ? t("lobby_unready") : t("lobby_ready");
  el.btnLobbyLaunch.style.display = isHost ? "" : "none";
}

function paintSoloResults(entry) {
  el.overMiss.innerHTML = missions.length
    ? t("miss_prefix") + missions.map(m =>
        m.done ? `<b style="color:#9be7ff">✔ ${missionText(m.def)} +${m.def.reward}</b>`
               : `<span style="opacity:.55">✕ ${missionText(m.def)}${prog(m)}</span>`
      ).join("　") : "";
  el.overScore.textContent = t("pts", { n: score });
  renderRanks(el.overRank, entry);
  const rows = Object.keys(KINDS).filter(k => caught[k]);
  const bonus = score - rows.reduce((a, k) => a + KINDS[k].score * caught[k], 0) - missionPoints;
  el.overTable.innerHTML = rows.length
    ? rows.map(k => `<span>${kindName(k)} ×${caught[k]}</span><span>${t("pts", { n: earned[k] })}</span>`).join("")
    : `<span>${t("nothing")}</span><span>${t("pts", { n: 0 })}</span>`;
  el.overDex.textContent = newSeen.length
    ? t("dex_new", { list: newSeen.join(lang === "en" ? ", " : "、"), a: seen.size, b: KIND_IDS.length })
    : (seen.size >= KIND_IDS.length ? t("dex_all") : t("dex_prog", { a: seen.size, b: KIND_IDS.length }));
  el.overBest.textContent = (bonus > 0 ? t("bonus_line", { n: bonus }) : "") +
    (score >= best && score > 0 ? t("newrec") : t("best_gap", { b: best, d: best - score }));
  paintAchvLine();
  el.overCoins.textContent = lastCoins > 0 ? t("coins_got", { n: lastCoins, total: boat.coins }) : "";
  const { lv: clv, curXp, nextNeed } = playerLevel();
  el.overXp.textContent = (lastLeveledUp ? t("xp_lvup", { lv: clv, title: captainTitle(clv, lang) }) + "  " : "") +
    t("xp_got", { xp: lastXp, lv: clv, cur: curXp, need: nextNeed || "MAX" });
  renderUpsell();
  renderFishPane();
}

function paintAchvLine() {
  el.overAchv.textContent = lastGotA.length
    ? t("achv_list", { list: lastGotA.map(id => achvName(ACHIEVEMENTS.find(a => a.id === id))).join(lang === "en" ? ", " : "、") })
    : t("achv_none");
}

function endGame() {
  state = "over"; struggle = null;
  const wasSuper = superRun; superRun = false;
  el.stage.classList.remove("superfever");
  showPane("sum");
  el.overPlayers.style.display = "none"; el.overRank.style.display = "";
  for (const m of missions) if (!m.done && m.def.clean && mineHits === 0) missionDone(m);
  if (score > best) { best = score; bests[roundTime] = best; saveBests(); }
  el.best.textContent = best;
  const modeTag = weekly ? "weekly" : daily ? "daily" : wasSuper ? "super" : "solo";
  const entry = recordScore(score, modeTag);
  if (daily) { saveDaily(score); refreshDaily(); }
  if (weekly) { saveWeekly(score); refreshDaily(); }
  if (wasSuper) pop(W / 2, SEA_Y + 150, t("super_over", { n: score }), "#ffd24a", 22);
  renderShards();
  lastCoins = coinsOn() ? coinsFor(score) : 0;
  if (lastCoins > 0) { boat.coins += lastCoins; saveBoat(); }
  awardProgression(modeTag, 0, 0, false);
  lastGotA = checkAchievements();
  paintSoloResults(entry);
  renderCapBar(); renderBestiary(); renderMapSelect(el.soloMap, selectedSoloMap);
  repaintResults = () => paintSoloResults(entry);
  el.over.classList.remove("hidden");
  score >= best && score > 0 ? fanfare() : beep(220, 0.35, "sawtooth", 0.05);
}

function showOnlineResults(m, repaint) {
  const list = m.players || [];
  const mine = list.find(p => p.id === NET.you);
  const rank = list.findIndex(p => p.id === NET.you) + 1;
  score = mine ? mine.score : score;
  if (score > best) { best = score; bests[roundTime] = best; saveBests(); }
  el.best.textContent = best;
  const entry = recordScore(score, "mp");
  el.overRank.style.display = ""; renderRanks(el.overRank, entry);
  el.overScore.textContent = t("pts", { n: score });
  el.overPlayers.style.display = "";
  el.overPlayers.innerHTML = list.map((p, i) => {
    const badge = mpMode === "team" ? (p.team === "red" ? "🔴 " : "🔵 ") : "";
    return `<span>${["🥇","🥈","🥉"][i] || (i + 1) + "."} ${badge}${p.name}${p.id === NET.you ? t("you") : ""}</span><span>${p.score}</span>`;
  }).join("");
  el.overTable.innerHTML = Object.keys(KINDS).filter(k => caught[k])
    .map(k => `<span>${kindName(k)} ×${caught[k]}</span><span>${t("pts", { n: earned[k] })}</span>`).join("")
    || `<span>${t("nothing_mp")}</span><span>${t("pts", { n: 0 })}</span>`;

  const myTeamWin = mpMode === "team" && mine && m.winnerTeam === mine.team;
  const coopWin = coop && coopTarget > 0 && (m.team || 0) >= coopTarget;
  if (!repaint) {
    lastCoins = coinsOn() ? coinsFor(score) : 0;
    if (lastCoins > 0) { boat.coins += lastCoins; saveBoat(); }
    awardProgression("mp_" + mpMode, rank, list.length, myTeamWin || coopWin);
    lastGotA = checkAchievements({ mpRank: rank, mpPlayers: list.length, teamWin: myTeamWin });
  }
  paintAchvLine();
  el.overCoins.textContent = lastCoins > 0 ? t("coins_got", { n: lastCoins, total: boat.coins }) : "";
  const { lv: clv, curXp, nextNeed } = playerLevel();
  el.overXp.textContent = (lastLeveledUp ? t("xp_lvup", { lv: clv, title: captainTitle(clv, lang) }) + "  " : "") +
    t("xp_got", { xp: lastXp, lv: clv, cur: curXp, need: nextNeed || "MAX" });
  renderUpsell(); renderFishPane();
  el.overMiss.innerHTML = "";
  el.overDex.textContent = newSeen.length
    ? t("dex_new", { list: newSeen.join(lang === "en" ? ", " : "、"), a: seen.size, b: KIND_IDS.length })
    : t("dex_prog", { a: seen.size, b: KIND_IDS.length });
  renderCapBar(); renderBestiary();
  if (mpMode === "team" && m.teams) {
    const key = m.winnerTeam === "red" ? "team_win_red" : m.winnerTeam === "blue" ? "team_win_blue" : "team_draw";
    el.overBest.textContent = t(key, { red: m.teams.red, blue: m.teams.blue });
  } else if (coop && coopTarget > 0) {
    const tm = m.team || list.reduce((a, p) => a + p.score, 0);
    el.overBest.textContent = t(tm >= coopTarget ? "coop_win" : "coop_lose", { team: tm, target: coopTarget });
  } else {
    el.overBest.textContent = list.length > 1 ? t("mp_rank", { n: list.length, r: rank }) : t("mp_alone");
  }
  repaintResults = () => showOnlineResults(m, true);
  el.over.classList.remove("hidden");
  if (!repaint) (rank === 1 && list.length > 1) || myTeamWin || coopWin ? fanfare() : beep(300, 0.3, "sawtooth", 0.05);
}

// ── 造船厂、碎片、鱼获详情、成绩图 ──
function renderFishPane() {
  const got = KIND_IDS.filter(k => caught[k]);
  el.fishList.innerHTML = "";
  if (!got.length) {
    const d = document.createElement("div"); d.className = "fish-empty"; d.textContent = t("fish_none");
    el.fishList.appendChild(d); return;
  }
  got.sort((a, b) => (KINDS[b].score || 0) - (KINDS[a].score || 0));
  for (const id of got) {
    const k = KINDS[id], card = document.createElement("div"); card.className = "fish-card";
    card.appendChild(fishThumb(id, 62));
    const body = document.createElement("div"); body.className = "fc-body";
    const val = k.label != null ? k.label : t("pts", { n: earned[id] || 0 });
    body.innerHTML = `<div class="fc-head"><span class="fc-n">${kindName(id)}</span><span class="fc-x">${t("fish_count", { n: caught[id] })}</span><span class="fc-v">${val}</span></div>` +
                     `<div class="fc-fact">${factOf(id)}</div>`;
    card.appendChild(body); el.fishList.appendChild(card);
  }
}

function renderShards() {
  el.shardPips.innerHTML = "";
  for (let i = 0; i < SHARD_MAX; i++) {
    const p = document.createElement("i"); if (i < shards) p.className = "on";
    el.shardPips.appendChild(p);
  }
  const ready = shards >= SHARD_MAX;
  el.shardNote.textContent = ready ? t("shard_ready") : t("shard_note", { n: shards, max: SHARD_MAX });
  el.superBtn.style.display = ready ? "" : "none";
}

function startSuper() {
  if (shards < SHARD_MAX) return;
  shards = 0; saveShards(); renderShards();
  superRun = true; daily = false; weekly = false; refreshDaily();
  startGame();
  pop(W / 2, SEA_Y + 120, t("super_go"), "#ffd24a", 30);
  pop(W / 2, SEA_Y + 165, t("super_sub"), "#fff3c4", 19);
  fanfare();
  [880, 1046, 1318, 1568].forEach((f, i) => setTimeout(() => beep(f, 0.18, "square", 0.05), i * 110));
}

function renderYard(listEl, coinsEl) {
  listEl = listEl || el.yardList; coinsEl = coinsEl || el.yardCoins;
  coinsEl.textContent = boat.coins; listEl.innerHTML = "";
  for (const u of UPGRADES) {
    const l = boat[u.id], maxed = l >= u.max, price = maxed ? 0 : u.cost(l);
    const row = document.createElement("div"); row.className = "up";
    const ico = document.createElement("div"); ico.className = "u-ico"; ico.textContent = u.icon;
    const body = document.createElement("div"); body.className = "u-body";
    const name = document.createElement("div"); name.className = "u-n"; name.textContent = `${lang === "en" ? u.en : u.zh}  ${t("yard_lv", { lv: l, max: u.max })}`;
    const eff = document.createElement("div"); eff.className = "u-e"; eff.textContent = (lang === "en" ? u.enE : u.zhE) + (u.room ? "  " + t("yard_solo") : "");
    const dots = document.createElement("div"); dots.className = "u-dots";
    for (let i = 0; i < u.max; i++) { const d = document.createElement("i"); if (i < l) d.className = "on"; dots.appendChild(d); }
    body.appendChild(name); body.appendChild(eff); body.appendChild(dots);
    const buy = document.createElement("button");
    if (maxed) { buy.textContent = t("yard_max"); buy.className = "maxed"; buy.disabled = true; }
    else {
      buy.textContent = t("yard_buy", { n: price }); buy.disabled = boat.coins < price;
      buy.addEventListener("click", e => { e.stopPropagation(); buyUpgrade(u.id); });
    }
    row.appendChild(ico); row.appendChild(body); row.appendChild(buy);
    listEl.appendChild(row);
  }
}

function renderYardAll() {
  renderCapBar();
  renderYard(el.yardList, el.yardCoins);
  if (!el.paneYard.classList.contains("hidden")) renderYard(el.overYardList, el.overYardCoins);
  renderUpsell();
}

function renderUpsell() {
  const box = el.overUpsell; box.innerHTML = ""; box.className = "upsell";
  const open = UPGRADES.filter(u => boat[u.id] < u.max);
  if (!open.length) { box.textContent = t("up_maxed").replace(/<\/?b>/g, ""); return; }
  const afford = open.filter(u => boat.coins >= u.cost(boat[u.id]));
  if (afford.length) {
    const u = afford.reduce((a, b) => b.cost(boat[b.id]) > a.cost(boat[a.id]) ? b : a);
    box.className = "upsell can";
    const span = document.createElement("span");
    span.innerHTML = t("up_can", { name: lang === "en" ? u.en : u.zh, lv: boat[u.id] + 1, n: u.cost(boat[u.id]) });
    const go = document.createElement("button"); go.textContent = t("up_go");
    go.addEventListener("click", e => { e.stopPropagation(); showPane("yard"); });
    box.appendChild(span); box.appendChild(go);
  } else {
    const u = open.reduce((a, b) => b.cost(boat[b.id]) < a.cost(boat[a.id]) ? b : a);
    const span = document.createElement("span");
    span.innerHTML = t("up_soon", { n: u.cost(boat[u.id]) - boat.coins, name: lang === "en" ? u.en : u.zh });
    box.appendChild(span);
  }
}

function buyUpgrade(id) {
  const u = UPGRADES.find(x => x.id === id); if (!u) return;
  const l = boat[id]; if (l >= u.max) return;
  const price = u.cost(l); if (boat.coins < price) return;
  boat.coins -= price; boat[id] = l + 1; saveBoat(); renderYardAll(); fanfare();
  pop(W / 2, SEA_Y + 150, t("yard_done", { name: lang === "en" ? u.en : u.zh, lv: boat[id] }), "#ffd24a", 21);
}

function showPane(which) {
  el.paneSum.classList.toggle("hidden", which !== "sum");
  el.paneFish.classList.toggle("hidden", which !== "fish");
  el.paneYard.classList.toggle("hidden", which !== "yard");
  for (const b of el.overTabs.querySelectorAll("button")) b.classList.toggle("on", b.dataset.pane === which);
  if (which === "fish") renderFishPane();
  if (which === "yard") renderYard(el.overYardList, el.overYardCoins);
}

function buildCard() {
  const c = document.createElement("canvas"); c.width = 900; c.height = 560;
  const g = c.getContext("2d"), SURF = 150;
  const sky = g.createLinearGradient(0, 0, 0, SURF); sky.addColorStop(0, "#0b2d4b"); sky.addColorStop(1, "#1d6a92");
  g.fillStyle = sky; g.fillRect(0, 0, 900, SURF);
  const sea = g.createLinearGradient(0, SURF, 0, 560); sea.addColorStop(0, "#0e6ea0"); sea.addColorStop(1, "#03203a");
  g.fillStyle = sea; g.fillRect(0, SURF, 900, 560 - SURF);
  g.strokeStyle = "rgba(230,250,255,.7)"; g.lineWidth = 3; g.beginPath(); g.moveTo(0, SURF); g.lineTo(900, SURF); g.stroke();
  g.strokeStyle = "#6b3f1d"; g.lineWidth = 10; g.strokeRect(5, 5, 890, 550);

  g.textAlign = "left"; g.fillStyle = "#ffd24a"; g.font = "900 34px 'Segoe UI','PingFang SC',sans-serif";
  g.fillText("🏴‍☠️ " + t("card_title"), 40, 70);
  g.fillStyle = "#cfe6f2"; g.font = "600 19px 'Segoe UI','PingFang SC',sans-serif";
  const mode = [roundTime + "s", daily ? t("card_mode_daily") : null, weekly ? t("weekly_btn") : null,
                online ? t("card_mode_mp") : null, t("sc_" + scene).replace(/　.*$/, "")].filter(Boolean).join("  ·  ");
  g.fillText(mode + "  ·  " + todayKey(), 40, 104);

  g.fillStyle = "#fff6dc"; g.font = "900 108px 'Segoe UI',sans-serif";
  const scoreTxt = String(score); g.fillText(scoreTxt, 40, 240);
  const scoreW = g.measureText(scoreTxt).width;
  g.fillStyle = "#ffd24a"; g.font = "900 30px 'Segoe UI','PingFang SC',sans-serif";
  g.fillText((t("pts", { n: "" }).trim() || "pts"), 54 + scoreW, 240);

  g.font = "700 20px 'Segoe UI','PingFang SC',sans-serif";
  const rows = Object.keys(KINDS).filter(k => caught[k]).sort((a, b) => KINDS[b].score - KINDS[a].score).slice(0, 6);
  rows.forEach((k, i) => {
    const x = 40 + (i % 2) * 300, y = 300 + Math.floor(i / 2) * 34;
    g.fillStyle = KINDS[k].color || KINDS[k].labelColor || "#e8f6ff";
    g.fillText(`${kindName(k)} ×${caught[k]}`, x, y);
  });

  const doneM = missions.filter(m => m.done);
  g.fillStyle = "#9be7ff"; g.font = "700 18px 'Segoe UI','PingFang SC',sans-serif";
  if (!online && doneM.length) {
    const sep = lang === "en" ? ", " : "、";
    g.fillText(t("card_missions") + (lang === "en" ? ": " : "：") + doneM.map(m => missionText(m.def)).join(sep).slice(0, 60), 40, 430);
  }
  g.fillStyle = "#cfe6f2";
  g.fillText(`${t("card_dex")} ${seen.size}/${KIND_IDS.length}  ·  Lv.${playerLevel().lv}  ·  ${t("card_best")} ${best}`, 40, 464);

  const art = [...rows.filter(k => KINDS[k].art === "fish"), ...rows.filter(k => KINDS[k].art !== "fish")].slice(0, 3);
  art.forEach((k, i) => {
    g.save(); g.translate(760, 250 + i * 95); g.scale(1.15, 1.15);
    try { ART[KINDS[k].art](g, { kind: KINDS[k], id: k, t: 0, wob: 0.5, vx: 1 }); } catch (_) {}
    g.restore();
  });
  g.fillStyle = "rgba(255,246,220,.55)"; g.font = "600 16px 'Segoe UI',sans-serif"; g.textAlign = "right";
  g.fillText(location.host + location.pathname, 860, 520);
  return c;
}

async function shareCard() {
  const done = msg => { el.card.textContent = msg; setTimeout(() => el.card.textContent = t("btn_card"), 1600); };
  let blob;
  try { const c = buildCard(); blob = await new Promise(res => c.toBlob(res, "image/png")); } catch (_) { done(t("share_failed")); return; }
  if (!blob) { done(t("share_failed")); return; }
  const file = new File([blob], "treasure-cove.png", { type: "image/png" });
  try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text: shareText() }); done(t("card_shared")); return; } } catch (_) {}
  const url = URL.createObjectURL(blob);
  if (window.self !== window.top) { showCard(url); done(t("card_shown")); return; }
  try {
    const a = document.createElement("a"); a.href = url; a.download = "treasure-cove-" + todayKey() + ".png";
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000); done(t("card_saved"));
  } catch (_) { showCard(url); done(t("card_shown")); }
}

function showCard(url) {
  const old = document.getElementById("card-view"); if (old) old.remove();
  const box = document.createElement("div"); box.id = "card-view";
  box.innerHTML = `<img src="${url}" alt=""><span>${t("card_longpress")}</span>`;
  box.addEventListener("click", e => { if (e.target.tagName !== "IMG") { box.remove(); URL.revokeObjectURL(url); } });
  document.body.appendChild(box);
}

function shareText() {
  const sep = lang === "en" ? ", " : "、";
  const lines = [t("share_head", { n: score, d: roundTime, mp: online ? t("share_mp") : "" })];
  if (daily) lines.push(t("share_daily", { date: todayKey() }));
  const got = Object.keys(KINDS).filter(k => caught[k]);
  if (got.length) lines.push(t("share_catch") + got.map(k => `${kindName(k)}×${caught[k]}`).join(sep));
  const doneM = missions.filter(m => m.done);
  if (!online && doneM.length) lines.push(t("share_miss") + doneM.map(m => missionText(m.def)).join(sep));
  lines.push(t("share_dex", { a: seen.size, b: KIND_IDS.length, best }));
  lines.push(location.origin + location.pathname);
  return lines.join("\n");
}

// ── 每日 / 每周挑战 ──
function refreshDaily() {
  if (dailyRec.date !== todayKey()) dailyRec = { date: todayKey(), best: 0, plays: 0 };
  const wk = getWeeklyChallenge();
  if (PROFILE.weeklyRec.key !== wk.key) PROFILE.weeklyRec = { key: wk.key, best: 0, plays: 0 };
  el.daily.classList.toggle("on", daily);
  el.weekly.classList.toggle("on", weekly);
  const showNote = daily || weekly;
  el.dailyNote.style.display = showNote ? "" : "none";
  if (daily) {
    el.dailyNote.innerHTML = t("daily_note") + "<br>" +
      (dailyRec.plays ? t("daily_best", { n: dailyRec.best, p: dailyRec.plays }) : t("daily_none"));
  } else if (weekly) {
    el.dailyNote.innerHTML = t("weekly_note", { mod: lang === "en" ? wk.en : wk.zh }) + "<br>" +
      (PROFILE.weeklyRec.plays ? t("weekly_best", { n: PROFILE.weeklyRec.best, p: PROFILE.weeklyRec.plays }) : t("daily_none"));
  }
  const fixed60 = daily || weekly;
  for (const b of el.segDur.querySelectorAll("button[data-d]")) { b.disabled = fixed60; b.style.opacity = fixed60 ? 0.4 : 1; }
  el.soloMap.disabled = fixed60;
}

function saveDaily(sc) {
  if (dailyRec.date !== todayKey()) dailyRec = { date: todayKey(), best: 0, plays: 0 };
  dailyRec.plays++; if (sc > dailyRec.best) dailyRec.best = sc;
  try { localStorage.setItem(DAILY_KEY, JSON.stringify(dailyRec)); } catch (_) {}
}
function saveWeekly(sc) {
  const wk = getWeeklyChallenge();
  if (PROFILE.weeklyRec.key !== wk.key) PROFILE.weeklyRec = { key: wk.key, best: 0, plays: 0 };
  PROFILE.weeklyRec.plays++; if (sc > PROFILE.weeklyRec.best) PROFILE.weeklyRec.best = sc;
  saveProfile();
}

function renderDurSeg() {
  for (const b of el.segDur.querySelectorAll("button[data-d]")) b.classList.toggle("on", +b.dataset.d === roundTime);
  el.time.textContent = Math.ceil(timeLeft);
}

// ── 语言、全屏、锁屏与事件绑定 ──
function applyLang() {
  document.documentElement.lang = lang === "zh" ? "zh-Hans" : "en";
  document.title = t("title");
  document.querySelectorAll("[data-i18n]").forEach(n => {
    const k = n.getAttribute("data-i18n"); if (n.tagName === "TITLE") return;
    n.innerHTML = t(k);
  });
  document.querySelectorAll("[data-ph]").forEach(n => { n.placeholder = t(n.getAttribute("data-ph")); });
  el.sound.title = t("t_sound"); el.music.title = t("t_music"); syncMusicBtn();
  el.lang.title = t("t_lang"); el.lang.textContent = lang === "zh" ? "EN" : "中";
  el.full.title = (isFs() || manualIm) ? t("t_full_exit") : t("t_full");
  refreshDaily(); renderCapBar(); renderMapSelect(el.soloMap, selectedSoloMap);
  renderBestiary(); renderRanks(el.menuRank); renderShards(); renderYardAll(); renderProfilePane();
  if (state === "lobby") renderLobby();
  if (!el.over.classList.contains("hidden") && repaintResults) repaintResults();
}

let manualIm = false;
const isFs = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
function syncImmersive() {
  const on = isFs() || manualIm;
  document.body.classList.toggle("immersive", on);
  el.full.textContent = on ? "⤢" : "⛶";
  el.full.title = on ? t("t_full_exit") : t("t_full");
  resizeCanvas();
}
const fsAllowed = () => {
  if (document.fullscreenEnabled !== undefined) return !!document.fullscreenEnabled;
  if (document.webkitFullscreenEnabled !== undefined) return !!document.webkitFullscreenEnabled;
  const root = document.documentElement;
  return !!(root.requestFullscreen || root.webkitRequestFullscreen);
};
async function toggleFullscreen() {
  try {
    if (isFs()) { await (document.exitFullscreen ? document.exitFullscreen() : document.webkitExitFullscreen?.()); manualIm = false; syncImmersive(); return; }
    if (manualIm) { manualIm = false; syncImmersive(); return; }
    const root = document.documentElement, req = root.requestFullscreen || root.webkitRequestFullscreen;
    if (!fsAllowed() || !req) { manualIm = true; syncImmersive(); return; }
    try { await req.call(root); } catch (_) {}
    try { await screen.orientation.lock("portrait"); } catch (_) {}
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    if (!isFs()) manualIm = true;
  } catch (_) { manualIm = true; }
  syncImmersive();
}

let resizePending = false;
const onResize = () => { if (resizePending) return; resizePending = true; requestAnimationFrame(() => { resizePending = false; resizeCanvas(); }); };
window.addEventListener("resize", onResize);
window.addEventListener("orientationchange", onResize);
if (window.visualViewport) { window.visualViewport.addEventListener("resize", onResize); window.visualViewport.addEventListener("scroll", onResize); }
document.addEventListener("fullscreenchange", syncImmersive);
document.addEventListener("webkitfullscreenchange", syncImmersive);

const canvasX = clientX => { const r = canvas.getBoundingClientRect(); return (clientX - r.left) * (W / r.width); };
const canvasY = clientY => { const r = canvas.getBoundingClientRect(); return (clientY - r.top) * (H / r.height); };

function requestStart() {
  superRun = false;
  if (online) NET.send({ t:"ready", dur: roundTime, coop: mpMode === "coop", mode: mpMode, map: NET.selectedMap });
  else startGame();
}

el.qbar.addEventListener("pointerdown", e => {
  const b = e.target.closest("button"); if (!b || locked) return;
  e.preventDefault(); e.stopPropagation();
  if (b === el.qbarRam) ramNearest();
  else if (b === el.qbarLeave) leaveOnline();
  else sendEmote(+b.dataset.e);
});

canvas.addEventListener("pointerdown", e => {
  if (locked) return; e.preventDefault();
  if (state === "playing" && struggle) { tapStruggle(); return; }
  if (state !== "playing") return;
  const x = canvasX(e.clientX), who = ramTargetAt(x, canvasY(e.clientY));
  if (who != null) { tryRam(who); return; }
  cast(x);
});

// 菜单与弹窗按钮事件
el.menuTabs.addEventListener("click", e => { const b = e.target.closest("button"); if (b) showMenuTab(b.dataset.mtab); });
el.dexFilters.addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  dexFilter = b.dataset.df;
  for (const x of el.dexFilters.querySelectorAll("button")) x.classList.toggle("on", x === b);
  el.dexDetail.classList.add("hidden"); renderBestiary();
});
el.soloMap.addEventListener("change", () => { selectedSoloMap = el.soloMap.value; });
document.getElementById("btn-start").addEventListener("click", e => { e.stopPropagation(); superRun = false; startGame(); });
document.getElementById("btn-again").addEventListener("click", e => { e.stopPropagation(); requestStart(); });
document.getElementById("btn-over-menu").addEventListener("click", e => {
  e.stopPropagation();
  if (online) { leaveOnline(); return; }
  state = "menu"; el.over.classList.add("hidden"); el.menu.classList.remove("hidden"); renderCapBar(); renderRanks(el.menuRank);
});
el.superBtn.addEventListener("click", e => { e.stopPropagation(); startSuper(); });
el.overTabs.addEventListener("click", e => { e.stopPropagation(); const b = e.target.closest("button"); if (b) showPane(b.dataset.pane); });
el.card.addEventListener("click", e => { e.stopPropagation(); shareCard(); });
el.share.addEventListener("click", async e => {
  e.stopPropagation(); const text = shareText();
  const done = msg => { el.share.textContent = msg; setTimeout(() => el.share.textContent = t("btn_share"), 1600); };
  try { if (navigator.share) { await navigator.share({ text }); done(t("share_shared")); return; } await navigator.clipboard.writeText(text); done(t("share_copied")); }
  catch (_) { try { const ta = document.createElement("textarea"); ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove(); done(t("share_copied")); } catch (_) { done(t("share_failed")); } }
});

el.segDur.addEventListener("click", e => {
  const b = e.target.closest("button[data-d]"); if (!b) return;
  roundTime = +b.dataset.d; try { localStorage.setItem(DUR_KEY, String(roundTime)); } catch (_) {}
  best = bestOf(roundTime); el.best.textContent = best;
  if (!online) timeLeft = roundTime;
  renderDurSeg(); renderRanks(el.menuRank); syncHud();
});

el.daily.addEventListener("click", () => {
  daily = !daily; if (daily) weekly = false;
  if (daily) { roundTime = 60; best = bestOf(60); el.best.textContent = best; timeLeft = 60; renderDurSeg(); renderRanks(el.menuRank); }
  refreshDaily(); syncHud();
});
el.weekly.addEventListener("click", () => {
  weekly = !weekly; if (weekly) daily = false;
  if (weekly) { roundTime = 60; best = bestOf(60); el.best.textContent = best; timeLeft = 60; renderDurSeg(); renderRanks(el.menuRank); }
  refreshDaily(); syncHud();
});

// 云端同步 & 排行榜 & 锁屏配置
document.getElementById("btn-cloud-sync").addEventListener("click", async () => {
  el.cloudStatus.textContent = "Syncing...";
  try {
    const p = await cloudSyncNow();
    el.cloudStatus.innerHTML = t("cloud_ok", { code: PROFILE.cloud.recoveryCode });
    renderCapBar(); renderProfilePane(); renderYardAll(); renderBestiary();
  } catch (err) { el.cloudStatus.textContent = t("cloud_err", { e: err.message }); }
});
document.getElementById("btn-cloud-rec").addEventListener("click", async () => {
  const code = el.cloudCodeIn.value.trim(); if (!code) return;
  el.cloudStatus.textContent = "Restoring...";
  try {
    await cloudRecoverCode(code);
    el.cloudStatus.innerHTML = t("cloud_ok", { code: PROFILE.cloud.recoveryCode });
    renderCapBar(); renderProfilePane(); renderYardAll(); renderBestiary(); renderRanks(el.menuRank);
  } catch (err) { el.cloudStatus.textContent = t("cloud_err", { e: err.message }); }
});
document.getElementById("btn-lb").addEventListener("click", async () => {
  el.weeklyLb.classList.toggle("hidden");
  if (el.weeklyLb.classList.contains("hidden")) return;
  const wk = getWeeklyChallenge();
  el.weeklyLb.innerHTML = `<span class="r-hd">${t("lb_hd", { key: wk.key })}</span><span>...</span><span></span><span></span>`;
  try {
    const data = await apiFetch("/api/leaderboard?key=" + encodeURIComponent("W:" + wk.key));
    const entries = data.entries || [];
    el.weeklyLb.innerHTML = `<span class="r-hd">${t("lb_hd", { key: wk.key })}</span>` + (entries.length
      ? entries.slice(0, 10).map((r, i) => `<span>${i + 1}.</span><span>${r.handle}</span><span class="r-sc">${r.score}</span>`).join("")
      : `<span>—</span><span>${t("lb_empty")}</span><span class="r-sc">0</span>`);
  } catch (_) {
    el.weeklyLb.innerHTML = `<span class="r-hd">${t("lb_hd", { key: wk.key })}</span><span>—</span><span>${t("lb_empty")}</span><span class="r-sc">0</span>`;
  }
});
el.chkLock.addEventListener("change", () => { PROFILE.lockEnabled = el.chkLock.checked; saveProfile(); });

// 联机大厅与输入
document.getElementById("btn-online").addEventListener("click", () => goOnline());
el.mpRoom.addEventListener("keydown", e => { if (e.key === "Enter") goOnline(); });
el.mpUrl.addEventListener("keydown",  e => { if (e.key === "Enter") goOnline(); });
el.mpName.addEventListener("keydown", e => { if (e.key === "Enter") goOnline(); });

el.lobbyModeSeg.addEventListener("click", e => {
  const b = e.target.closest("button"); if (b && NET.hostId === NET.you) NET.send({ t:"lobby_cfg", mode: b.dataset.mode });
});
el.lobbyDurSeg.addEventListener("click", e => {
  const b = e.target.closest("button"); if (b && NET.hostId === NET.you) NET.send({ t:"lobby_cfg", dur: +b.dataset.ld });
});
el.lobbyMap.addEventListener("change", () => {
  if (NET.hostId === NET.you) NET.send({ t:"lobby_cfg", map: el.lobbyMap.value });
});
document.getElementById("btn-team-red").addEventListener("click", () => NET.send({ t:"team", team:"red" }));
document.getElementById("btn-team-blue").addEventListener("click", () => NET.send({ t:"team", team:"blue" }));
el.btnLobbyReady.addEventListener("click", () => {
  const me = NET.players.get(NET.you);
  NET.send({ t:"ready", lobby:true, ready: !(me && me.ready), dur: roundTime, mode: mpMode, map: NET.selectedMap });
});
el.btnLobbyLaunch.addEventListener("click", () => {
  NET.send({ t:"ready", lobby:true, launch:true, dur: roundTime, mode: mpMode, map: NET.selectedMap });
});
document.getElementById("btn-lobby-leave").addEventListener("click", leaveOnline);
document.getElementById("btn-copy-invite").addEventListener("click", async e => {
  const btn = e.currentTarget;
  const link = `${location.origin}${location.pathname}?room=${encodeURIComponent(NET.room)}`;
  try { await navigator.clipboard.writeText(link); btn.textContent = t("lobby_copied"); setTimeout(() => btn.textContent = t("lobby_copy"), 1600); } catch (_) {}
});

function syncMusicBtn() { el.music.textContent = "🎵"; el.music.style.opacity = BGM.on ? 1 : 0.45; }
el.lang.addEventListener("click", e => { e.stopPropagation(); lang = lang === "zh" ? "en" : "zh"; try { localStorage.setItem(LANG_KEY, lang); } catch (_) {} applyLang(); });
el.full.addEventListener("click", e => { e.stopPropagation(); toggleFullscreen(); });
el.music.addEventListener("click", e => { e.stopPropagation(); BGM.on = !BGM.on; try { localStorage.setItem(MUSIC_KEY, BGM.on ? "1" : "0"); } catch (_) {} BGM.on ? bgmStart() : bgmStop(); syncMusicBtn(); });
el.sound.addEventListener("click", e => { e.stopPropagation(); soundOn = !soundOn; el.sound.textContent = soundOn ? "🔊" : "🔇"; });
["pointerdown", "keydown"].forEach(ev => {
  const once = () => { window.removeEventListener(ev, once); if (BGM.on && !bgmPlaying()) bgmStart(); };
  window.addEventListener(ev, once);
});

window.addEventListener("keydown", e => {
  if (locked) return;
  if (e.key === "f" || e.key === "F") {
    if (document.activeElement && (document.activeElement.tagName === "INPUT" || document.activeElement.tagName === "SELECT")) return;
    e.preventDefault(); toggleFullscreen(); return;
  }
  if (online && e.key >= "1" && e.key <= "4") {
    if (document.activeElement && document.activeElement.tagName === "INPUT") return;
    sendEmote(+e.key - 1); return;
  }
  if (online && (e.key === "r" || e.key === "R")) {
    if (document.activeElement && document.activeElement.tagName === "INPUT") return;
    e.preventDefault(); ramNearest(); return;
  }
  if (e.code !== "Space" && e.code !== "Enter") return;
  if (document.activeElement && document.activeElement.tagName === "INPUT") return;
  e.preventDefault();
  if (state === "playing" && struggle) { tapStruggle(); return; }
  if (state === "playing") cast(hook.x + rand(-120, 120));
});

// ── 可选锁屏 ──
const LOCK_PW = "fish@123", LOCK_KEY = "treasureCove.unlocked.v1";
let locked = false;
function lockScreen() {
  locked = true; try { sessionStorage.removeItem(LOCK_KEY); } catch (_) {}
  if (online && NET.ws) { try { NET.ws.close(); } catch (_) {} }
  el.lockBad.textContent = ""; el.lockPw.value = ""; el.lock.classList.remove("hidden"); el.lockBtn.style.opacity = 1; bgmStop();
  try { el.lockPw.focus(); } catch (_) {}
}
function tryUnlock() {
  if (el.lockPw.value === LOCK_PW) {
    locked = false; try { sessionStorage.setItem(LOCK_KEY, "1"); } catch (_) {}
    el.lock.classList.add("hidden"); el.lockPw.value = ""; el.lockBad.textContent = ""; el.lockBtn.style.opacity = 0.55;
    last = performance.now(); if (BGM.on) bgmStart();
    beep(880, 0.12, "triangle", 0.05); setTimeout(() => beep(1170, 0.14, "triangle", 0.05), 90);
    return true;
  }
  el.lockBad.textContent = t("lock_bad"); el.lockPw.value = "";
  el.lock.classList.remove("shake"); void el.lock.offsetWidth; el.lock.classList.add("shake");
  beep(160, 0.16, "sawtooth", 0.05); try { el.lockPw.focus(); } catch (_) {} return false;
}
el.lockBtn.addEventListener("click", e => { e.stopPropagation(); lockScreen(); });
document.getElementById("lock-go").addEventListener("click", e => { e.stopPropagation(); tryUnlock(); });
el.lockPw.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Enter") tryUnlock(); });
el.lock.addEventListener("click", e => e.stopPropagation());

function initLock() {
  const q = new URLSearchParams(location.search);
  const needLock = q.get("lock") === "1" || PROFILE.lockEnabled;
  let was = null; try { was = sessionStorage.getItem(LOCK_KEY); } catch (_) {}
  if (!needLock || was === "1") { locked = false; el.lock.classList.add("hidden"); el.lockBtn.style.opacity = 0.55; }
  else lockScreen();
}

// URL 参数与初始化
{
  const q = new URLSearchParams(location.search);
  try { el.mpUrl.value = q.get("server") || localStorage.getItem(NET_KEY) || DEFAULT_SERVER; } catch (_) { el.mpUrl.value = DEFAULT_SERVER; }
  try { el.mpName.value = q.get("name") || localStorage.getItem(NAME_KEY) || ""; } catch (_) {}
  if (q.get("room")) el.mpRoom.value = q.get("room").toUpperCase();
  if (q.get("spec") === "1") el.mpSpec.checked = true;
  if (q.get("room") && el.mpUrl.value) setTimeout(() => goOnline(), 30);
}

let last = performance.now(), lastDt = 0.016;
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now; lastDt = dt;
  if (!locked) update(dt);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (shakeT > 0) { shakeT = Math.max(0, shakeT - dt); const k = shakeT * 60; ctx.translate(rand(-k, k), rand(-k, k)); }
  draw();
  requestAnimationFrame(loop);
}

resizeCanvas();
applyLang();
refreshDaily();
renderDurSeg();
resetGame();
renderShards();
initLock();
requestAnimationFrame(loop);
