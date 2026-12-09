-- Měření jen v souhrnných počtech (varianta B po rešerši z 9. 12. 2026, README „Měření návštěvnosti bez cookies“).
-- Místo jednotlivých událostí s denním otiskem se ukládá jen „den, co, stránka, upřesnění → kolikrát“.
-- Žádný otisk, ID ani přesný čas; hodina jen u zobrazení a návštěv (graf po hodinách).
-- wrangler d1 execute indigostudio-mereni --remote --file=migrations/mereni/0002_souhrny.sql

CREATE TABLE IF NOT EXISTS counts (
  day    TEXT NOT NULL,                -- YYYY-MM-DD v pražském čase
  metric TEXT NOT NULL,                -- co se počítá (seznam v src/mereni.js)
  path   TEXT NOT NULL DEFAULT '',     -- stránka ('' = celý web)
  k      TEXT NOT NULL DEFAULT '',     -- upřesnění: zdroj, země, prvek, výraz…
  hour   INTEGER NOT NULL DEFAULT -1,  -- 0–23 u zobrazení a návštěv, jinak -1
  n      INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, metric, path, k, hour)
) WITHOUT ROWID;

-- jednotlivé události s denním otiskem z prvních hodin měření (9. 12. 2026) se mažou
DROP TABLE IF EXISTS events;
