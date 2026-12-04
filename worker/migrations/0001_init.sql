-- Treasure Cove Phase 2 Schema (Cloudflare D1 / Durable Object SQLite)

CREATE TABLE IF NOT EXISTS players (
  id             TEXT PRIMARY KEY,
  handle         TEXT,
  recovery_hash  TEXT NOT NULL,
  xp             INTEGER NOT NULL DEFAULT 0,
  level          INTEGER NOT NULL DEFAULT 1,
  coins          INTEGER NOT NULL DEFAULT 0,
  shards         INTEGER NOT NULL DEFAULT 0,
  boat_json      TEXT NOT NULL DEFAULT '{}',
  best_json      TEXT NOT NULL DEFAULT '{}',
  seen_json      TEXT NOT NULL DEFAULT '[]',
  achv_json      TEXT NOT NULL DEFAULT '[]',
  unlocks_json   TEXT NOT NULL DEFAULT '{}',
  revision       INTEGER NOT NULL DEFAULT 1,
  created_at     INTEGER NOT NULL,
  updated_at     INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS matches (
  id             TEXT PRIMARY KEY,
  player_id      TEXT NOT NULL,
  mode           TEXT NOT NULL,
  room_code      TEXT,
  map_id         TEXT NOT NULL,
  scene_id       TEXT NOT NULL,
  dur_sec        INTEGER NOT NULL,
  score          INTEGER NOT NULL,
  rank_pos       INTEGER,
  team_win       INTEGER,
  coins_earned   INTEGER NOT NULL DEFAULT 0,
  xp_earned      INTEGER NOT NULL DEFAULT 0,
  summary_json   TEXT NOT NULL,
  played_at      INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_matches_player ON matches(player_id, played_at DESC);

CREATE TABLE IF NOT EXISTS challenge_scores (
  challenge_key  TEXT NOT NULL,
  player_id      TEXT NOT NULL,
  handle         TEXT NOT NULL,
  score          INTEGER NOT NULL,
  summary_json   TEXT NOT NULL,
  updated_at     INTEGER NOT NULL,
  PRIMARY KEY (challenge_key, player_id)
);
CREATE INDEX IF NOT EXISTS idx_challenge_top ON challenge_scores(challenge_key, score DESC);
