-- Kniha návštěv a počítadlo návštěvníků — samostatná D1 databáze indigostudio-kniha.
-- wrangler d1 execute indigostudio-kniha --remote --file=migrations/kniha/0001_kniha.sql

-- Zápisy do knihy. Zveřejní se až po schválení odkazem z e-mailu (status 'published').
CREATE TABLE IF NOT EXISTS entries (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  name         TEXT NOT NULL,
  place        TEXT,                              -- nepovinné „odkud jste"
  message      TEXT NOT NULL,
  lang         TEXT NOT NULL,                     -- jazyk stránky, ze které zápis přišel (cs/en/vi)
  status       TEXT NOT NULL DEFAULT 'pending',   -- pending | published | hidden (skrytý se sám nemaže)
  reply        TEXT,                              -- nepovinná odpověď studia
  mod_hash     TEXT NOT NULL UNIQUE,              -- sha256 odkazu pro moderaci z e-mailu
  visitor      TEXT,                              -- denní otisk návštěvníka (brzda proti zahlcení), ne IP
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  published_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_entries_published ON entries (status, id);
CREATE INDEX IF NOT EXISTS idx_entries_visitor ON entries (visitor, created_at);

-- Počítadlo: jeden řádek na den. Celkový počet = součet všech dnů.
CREATE TABLE IF NOT EXISTS visits (
  day   TEXT PRIMARY KEY,                         -- YYYY-MM-DD v pražském čase
  count INTEGER NOT NULL DEFAULT 0
);

-- Kdo už dnes byl započten: otisk = sha256(denní sůl + IP + prohlížeč).
-- Sůl i otisky se další den mažou, zpětně tedy nejde zjistit, kdo web navštívil.
CREATE TABLE IF NOT EXISTS visitors (
  day  TEXT NOT NULL,
  hash TEXT NOT NULL,
  PRIMARY KEY (day, hash)
) WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS salts (
  day  TEXT PRIMARY KEY,
  salt TEXT NOT NULL
);

-- Nový návštěvník dne rovnou přičte den — stránka tak dělá jediný zápis.
CREATE TRIGGER IF NOT EXISTS visitor_counted AFTER INSERT ON visitors
BEGIN
  INSERT OR IGNORE INTO visits (day, count) VALUES (NEW.day, 0);
  UPDATE visits SET count = count + 1 WHERE day = NEW.day;
END;
