-- Palce nahoru/dolů pod články (src/palce.js) — ve stejné databázi jako kniha návštěv,
-- protože sdílí denní sůl pro brzdu proti zahlcení.
-- wrangler d1 execute indigostudio-kniha --remote --file=migrations/kniha/0002_palce.sql

-- Jeden řádek = jeden čtenář u jednoho článku. Čtenář = sha256 náhodného klíče, který si drží
-- prohlížeč v localStorage (žádná cookie). Výsledek článku = 42 + součet hodnot.
CREATE TABLE IF NOT EXISTS votes (
  article TEXT NOT NULL,                 -- česká adresa článku bez lomítka (prd, pruvodce…)
  voter   TEXT NOT NULL,
  value   INTEGER NOT NULL,              -- 1, -1, nebo 0 (hlas vzatý zpět)
  day     TEXT NOT NULL,                 -- den prvního hlasu (brzda: nových čtenářů z jednoho připojení za den)
  ip      TEXT,                          -- denní otisk připojení; se solí dne ztrácí smysl
  PRIMARY KEY (article, voter)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS idx_votes_ip ON votes (article, day, ip);
