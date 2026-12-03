import test from "node:test";
import assert from "node:assert/strict";
import {
  KINDS, MAPS, SCENES, UPGRADES, SKINS,
  DURATIONS, maxClock, bonusCap, feverAt,
  levelFromXp, captainTitle, localDateKey, isoWeekKey,
  getWeeklyChallenge, getActiveEvent, estimateItemPos, BASE_W,
} from "../shared/catalog.mjs";
import { SPEC, MAP_W, MAP_MUL } from "../server/room.mjs";

test("KINDS and server SPEC remain synchronized", () => {
  for (const [id, k] of Object.entries(KINDS)) {
    assert.ok(k.name && k.en, `${id} has bilingual names`);
    assert.ok(Array.isArray(k.depth) && k.depth.length === 2, `${id} has valid depth`);
    if (k.soloOnly) {
      assert.equal(SPEC[id], undefined, `soloOnly kind ${id} excluded from server SPEC`);
    } else {
      assert.ok(SPEC[id], `multiplayer kind ${id} exists in server SPEC`);
      assert.equal(SPEC[id].score, k.score, `${id} score matches`);
    }
  }
  assert.ok(SPEC.whale && SPEC.manta && SPEC.lobster && SPEC.seahorse && SPEC.starfish, "previously missing species synced");
  assert.ok(SPEC.oarfish && SPEC.narwhal && SPEC.ghostjelly && SPEC.magmacrab && SPEC.amphora && SPEC.crown, "new rare/relic species synced");
});

test("MAPS and server MAP_W/MAP_MUL match", () => {
  for (const [id, mp] of Object.entries(MAPS)) {
    if (mp.w > 0) assert.equal(MAP_W[id], mp.w, `MAP_W[${id}] matches`);
    assert.deepEqual(MAP_MUL[id], mp.mul || {}, `MAP_MUL[${id}] matches`);
  }
});

test("120s round clock cap does not truncate at 99s", () => {
  assert.ok(maxClock(120, 0) > 120 + bonusCap(120));
  assert.equal(feverAt(30), 10);
  assert.equal(feverAt(60), 20);
  assert.equal(feverAt(120), 20);
});

test("XP progression, titles, local date, weekly and seasonal schedules", () => {
  assert.equal(levelFromXp(0).lv, 1);
  assert.ok(levelFromXp(5000).lv >= 5);
  assert.ok(captainTitle(25, "en").length > 0);
  assert.match(localDateKey(new Date("2026-12-04T00:30:00")), /^\d{4}-\d{2}-\d{2}$/);
  assert.match(isoWeekKey(new Date("2026-12-04T12:00:00Z")), /^\d{4}-W\d{2}$/);
  const wk = getWeeklyChallenge(new Date("2026-12-04T12:00:00Z"));
  assert.ok(wk.key && wk.map && wk.scene);
  const ev = getActiveEvent(new Date("2026-12-04T12:00:00Z"));
  assert.equal(ev.id, "winter_gale");
});

test("estimateItemPos bounds crawl items inside canvas", () => {
  const pos = estimateItemPos({ kind: "crab", x: 500, y: 932, vx: 40 }, 10, BASE_W);
  assert.ok(pos.x >= 26 && pos.x <= BASE_W - 26);
});
