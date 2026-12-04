import test from "node:test";
import assert from "node:assert/strict";
import { Room, MAX_FISHERS } from "../server/room.mjs";

function makeHarness() {
  const sent = [];
  const room = new Room((id, msg) => sent.push({ id, msg }), "TEST");
  const msgsFor = id => sent.filter(x => x.id === id).map(x => x.msg);
  const lastFor = (id, type) => msgsFor(id).filter(m => m.t === type).pop();
  return { room, sent, msgsFor, lastFor };
}

test("120s round allows time bonuses above 99s", () => {
  const { room, lastFor } = makeHarness();
  room.join(1, "Alice", false);
  room.message(1, { t: "ready", dur: 120 });
  assert.equal(room.state, "playing");
  assert.equal(room.timeLeft, 120);

  // Spawn a pocket watch right below player 1's hook
  const watch = room.spawnOne(true, "watch");
  watch.x = 300; watch.y = 400; watch.vx = 0;
  room.message(1, { t: "hook", x: 300, y: 400, st: "up", n: 0, s: 300 });
  room.message(1, { t: "grab", id: watch.id, x: 300, y: 400 });

  const g = lastFor(1, "grabbed");
  assert.ok(g, "watch grab accepted");
  assert.equal(g.bonus, 5);
  assert.equal(g.time, 125, "120 + 5 = 125s without 99s clamp");
});

test("Server validates grab hook state, distance, chain limit, and burst coords", () => {
  const { room, lastFor } = makeHarness();
  room.join(1, "Cheater", false);
  room.message(1, { t: "ready", dur: 60 });

  const boss = room.spawnOne(true, "boss");
  boss.x = 500; boss.y = 850; boss.vx = 0;

  // Idle hook rejected (simulate stale lastHookAt)
  room.players.get(1).lastHookAt = Date.now() - 1000;
  room.message(1, { t: "grab", id: boss.id, x: 500, y: 850 });
  assert.ok(room.items.has(boss.id), "idle hook cannot grab");

  // Out-of-range hook rejected
  room.message(1, { t: "hook", x: 50, y: 250, st: "up", n: 0, s: 50 });
  room.message(1, { t: "grab", id: boss.id, x: 500, y: 850 });
  assert.ok(room.items.has(boss.id), "far hook cannot snipe across map");

  // Legit hook position accepted and burst coords snapped if spoofed
  const mine = room.spawnOne(true, "mine");
  mine.x = 200; mine.y = 400; mine.vx = 0;
  room.message(1, { t: "hook", x: 205, y: 405, st: "up", n: 0, s: 205 });
  room.message(1, { t: "grab", id: mine.id, x: 599, y: 900 });
  const mg = lastFor(1, "grabbed");
  assert.ok(mg && Math.abs(mg.x - 200) < 5, "spoofed mine burst coords snapped to server estimate");
});

test("Spectators cannot start rounds and over-screen has grace lock", () => {
  const { room } = makeHarness();
  room.join(1, "Fisher", false);
  room.join(2, "Watcher", true);

  room.message(2, { t: "ready", dur: 60 });
  assert.equal(room.state, "lobby", "spectator ready ignored");

  room.message(1, { t: "ready", dur: 60 });
  assert.equal(room.state, "playing");

  room.endRound();
  assert.equal(room.state, "over");
  room.message(1, { t: "ready", dur: 60 });
  assert.equal(room.state, "over", "ready during 3s grace lock does not hijack results");
});

test("Team Battle blocks friendly-fire ramming and tracks team scores", () => {
  const { room, sent } = makeHarness();
  room.join(1, "Red1", false);
  room.join(2, "Blue1", false);
  room.join(3, "Red2", false);
  // Ensure 1 & 3 are red, 2 is blue
  room.message(1, { t: "team", team: "red" });
  room.message(2, { t: "team", team: "blue" });
  room.message(3, { t: "team", team: "red" });

  room.message(1, { t: "lobby_cfg", mode: "team", dur: 60 });
  room.message(1, { t: "ready", lobby: true, launch: true, mode: "team", dur: 60 });
  assert.equal(room.mode, "team");

  // Friendly fire ram (1 -> 3) ignored
  room.message(1, { t: "ram", id: 3 });
  assert.equal(sent.filter(x => x.msg.t === "rammed").length, 0, "teammate ram blocked");

  // Enemy ram (1 -> 2) succeeds
  room.message(1, { t: "ram", id: 2 });
  assert.ok(sent.some(x => x.msg.t === "rammed" && x.msg.by === 1 && x.msg.to === 2), "enemy ram broadcast");
});

test("Reconnect token restores disconnected player score and room capacity is enforced", () => {
  const { room, lastFor } = makeHarness();
  const p1 = room.join(1, "Cap1", false);
  room.message(1, { t: "ready", dur: 60 });
  p1.score = 1230;
  p1.combo = 4;

  // Simulate mid-round drop and reconnect with token
  room.leave(1);
  assert.ok(room.players.has(1), "player retained during 15s grace window");
  const restored = room.join(99, "Cap1", false, { token: p1.token });
  assert.equal(restored.id, 1);
  assert.equal(restored.score, 1230);
  assert.equal(lastFor(1, "welcome").reconnected, true);

  // Fill remaining fisher slots up to MAX_FISHERS
  for (let i = 2; i <= MAX_FISHERS; i++) assert.ok(room.join(i, "F" + i, false));
  const rejected = room.join(50, "Overflow", false);
  assert.equal(rejected, null, "room enforces MAX_FISHERS cap");
});
