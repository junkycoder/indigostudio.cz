-- Ohlasy z jiných webů pod články (Webmention, src/webmention.js) — ve stejné databázi jako kniha
-- návštěv a palce, protože sdílí denní sůl pro brzdu proti zahlcení.
-- wrangler d1 execute indigostudio-kniha --remote --file=migrations/kniha/0003_ohlasy.sql

-- Jeden řádek = jedna cizí stránka, která odkazuje na jeden náš článek. Ukládá se jen to, co je
-- na veřejné zdrojové stránce, a ukáže se až po schválení odkazem z e-mailu (status 'published').
CREATE TABLE IF NOT EXISTS mentions (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  article      TEXT NOT NULL,                     -- česká adresa článku bez lomítka (jako palce)
  target       TEXT NOT NULL,                     -- naše adresa, na kterou zdroj odkazuje (i /en/…, /vi/…)
  source       TEXT NOT NULL,                     -- cizí stránka s odkazem
  kind         TEXT NOT NULL DEFAULT 'mention',   -- mention | reply | like | repost | bookmark
  author       TEXT,
  author_url   TEXT,
  title        TEXT,
  excerpt      TEXT,                              -- prostý text, nejvýš 280 znaků
  published    TEXT,                              -- datum zdroje (YYYY-MM-DD), když ho stránka uvádí
  status       TEXT NOT NULL DEFAULT 'pending',   -- pending | published | hidden | gone
  mod_hash     TEXT NOT NULL UNIQUE,              -- sha256 odkazu pro moderaci z e-mailu
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  checked_at   TEXT NOT NULL DEFAULT (datetime('now')),  -- poslední ověření zdroje
  published_at TEXT,
  UNIQUE (source, target)
);
CREATE INDEX IF NOT EXISTS idx_mentions_article ON mentions (article, status);
CREATE INDEX IF NOT EXISTS idx_mentions_status ON mentions (status, checked_at);

-- Brzda: kolik oznámení dnes přišlo z jednoho připojení (i neúspěšných, každé znamená stažení cizí
-- stránky). Otisk = denní sůl + IP, starší dny se mažou, IP se neukládá.
CREATE TABLE IF NOT EXISTS mention_hits (
  day    TEXT NOT NULL,
  sender TEXT NOT NULL,
  n      INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, sender)
) WITHOUT ROWID;
