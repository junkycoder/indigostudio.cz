-- Měření návštěvnosti bez cookies (src/mereni.js) — samostatná D1 databáze indigostudio-mereni,
-- založená s jurisdikcí EU (data se ukládají a zpracovávají jen v Evropské unii).
-- wrangler d1 execute indigostudio-mereni --remote --file=migrations/mereni/0001_mereni.sql

-- Jeden řádek = jedna událost. Otevření stránky zapisuje Worker, co se děje na stránce posílá /mereni.js.
-- Žádná IP adresa, žádný celý User-Agent, nic, co by spojilo návštěvníka napříč dny.
CREATE TABLE IF NOT EXISTS events (
  id           INTEGER PRIMARY KEY,
  ts           INTEGER NOT NULL,   -- čas v ms od 1970 (UTC)
  day          TEXT NOT NULL,      -- YYYY-MM-DD v pražském čase
  visitor      TEXT NOT NULL,      -- denní otisk (sůl dne + IP + prohlížeč); sůl se další den maže
  pid          TEXT,               -- náhodné ID jednoho otevření stránky (drží ho jen paměť stránky)
  type         TEXT NOT NULL,      -- view | engage | click | form | search | short | error
  kind         TEXT,               -- click: out|contact|download|link|menu|button, form: start|sent
  path         TEXT NOT NULL,      -- cesta stránky; rádio s doménou (radio.indigostudio.cz/)
  name         TEXT,               -- co: cíl odkazu, popisek tlačítka, formulář, hledaný výraz, chyba
  area         TEXT,               -- kde na stránce: menu, patička, #sekce
  value        INTEGER,            -- view: HTTP stav, engage: aktivní sekundy
  value2       INTEGER,            -- engage: nejhlubší místo stránky v %
  -- jen u otevření stránky (view):
  lang         TEXT,               -- jazyk stránky cs/en/vi
  ref          TEXT,               -- odkud: doména odkazující stránky (bez cesty); u prokliků uvnitř webu nic
  utm_source   TEXT,
  utm_medium   TEXT,
  utm_campaign TEXT,
  country      TEXT,               -- ISO kód země podle Cloudflare
  region       TEXT,               -- kraj / stát, bez města
  device       TEXT,               -- mobil | tablet | počítač
  browser      TEXT,               -- rodina prohlížeče bez verze
  os           TEXT,               -- systém bez verze
  blang        TEXT                -- jazyk prohlížeče (dvě písmena)
);
CREATE INDEX IF NOT EXISTS idx_events_type_day ON events (type, day);
CREATE INDEX IF NOT EXISTS idx_events_visitor ON events (day, visitor, ts);
CREATE INDEX IF NOT EXISTS idx_events_ts ON events (ts);
