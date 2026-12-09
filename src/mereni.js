// Měření návštěvnosti bez cookies (D1 indigostudio-mereni, binding MERENI, data jen v EU).
//
// Co se zaznamenává (sloupec type v tabulce events, schéma migrations/mereni/):
//   view    otevření stránky; zapisuje Worker na serveru, takže funguje i bez JavaScriptu a s blokátory
//   engage  jak dlouho byla stránka opravdu na očích a kam až se dočetlo (public/mereni.js při odchodu)
//   click   kliky na odkazy, tlačítka a nabídky i s místem na stránce (menu, patička, #sekce)
//   form    rozepsaný formulář (prohlížeč) a odeslaný formulář (server, jen když opravdu projde)
//   search  co lidé hledají v nabídce služeb na úvodu
//   short   otevření zkratky indg.cz/… (QR kódy z plakátů a vizitek)
//   error   chyba JavaScriptu na stránce
//
// Soukromí: žádné cookies, do zařízení návštěvníka se nic neukládá, IP adresa ani celý User-Agent
// se neukládají. Návštěvníka v rámci jednoho dne spojuje otisk sha256(sůl dne + IP + prohlížeč),
// stejný jako u počítadla v src/kniha.js. Sůl se další den maže, takže dny spolu spojit nejde
// a zpětně nejde zjistit, kdo web navštívil. Prohlížeče s Global Privacy Control nebo Do Not Track
// neměříme vůbec. Tým si měření na svých zařízeních vypne na /mereni (cookie mereni=ne).
//
//   POST /api/mereni           události z prohlížeče { p: cesta, pid, e: [{ t, k, n, a, v, v2 }] }
//   GET  /api/mereni/prehled   data pro přehled /mereni (?od=&do=&cesta=, Authorization: Bearer MERENI_KEY)

import { today, visitorHash } from "./kniha.js";

// podrobná data se drží 25 měsíců, aby šlo srovnávat meziročně
const KEEP_DAYS = 760;
// nová návštěva začíná po půlhodině bez otevření stránky
const SESSION_GAP = 30 * 60 * 1000;
// „právě teď" = událost za posledních 5 minut
const LIVE_MS = 5 * 60 * 1000;

const OWN_HOSTS = new Set(["indigostudio.cz", "www.indigostudio.cz", "radio.indigostudio.cz", "indg.cz", "www.indg.cz"]);
// stránky, které se neměří: přehled samotný, klientský PoC a kniha v samostatném okně (už započtená z úvodu)
const SKIP_PATHS = new Set(["/mereni", "/mereni.html"]);
const BOT_UA = /bot|crawl|spider|slurp|preview|headless|lighthouse|phantom|puppeteer|playwright/i;

// ---------- Kdy měřit ----------

// Prohlížeč, který si sledování nepřeje (GPC, DNT), nebo zařízení týmu (cookie z přehledu /mereni)
export function optedOut(request) {
  const h = request.headers;
  if (h.get("Sec-GPC") === "1" || h.get("DNT") === "1") return true;
  return /(?:^|;\s*)mereni=ne(?:;|$)/.test(h.get("Cookie") || "");
}

export function measured(request, url, env) {
  if (!env.MERENI || !env.KNIHA) return false;
  if (SKIP_PATHS.has(url.pathname) || url.pathname.startsWith("/lada-poc")) return false;
  if (url.searchParams.has("okno")) return false;
  // jen prohlížeče (všechny se hlásí jako Mozilla/5.0), ne curl, skripty a stahovače
  if (!/Mozilla\//.test(request.headers.get("User-Agent") || "")) return false;
  return !optedOut(request);
}

// skript pro prohlížeč do každé měřené stránky (public/mereni.js)
export function mereniRewriter() {
  return new HTMLRewriter().on("head", {
    element(el) {
      el.append('<script src="/mereni.js" defer></script>', { html: true });
    },
  });
}

// ---------- Zápis na serveru ----------

// Otevření stránky (jen skutečná navigace prohlížeče, rozhoduje src/worker.js)
export async function recordView(env, request, url, status) {
  try {
    const h = request.headers;
    const day = today();
    const visitor = await dayVisitor(env, day, request);
    const src = source(h.get("Referer"), url);
    const agent = agentInfo(h);
    const cf = request.cf || {};
    await env.MERENI.prepare(
      `INSERT INTO events (ts, day, visitor, type, path, name, value, lang, ref, utm_source, utm_medium, utm_campaign,
                           country, region, device, browser, os, blang)
       VALUES (?1, ?2, ?3, 'view', ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17)`
    )
      .bind(
        Date.now(), day, visitor, pagePath(url, url.pathname),
        // u chybějící stránky si pamatujeme, ze které naší stránky na ni vede odkaz
        status === 404 ? src.internal : null,
        status, langOf(url.pathname), src.ref, src.utm_source, src.utm_medium, src.utm_campaign,
        cf.country || null, cf.region || null, agent.device, agent.browser, agent.os, browserLang(h)
      )
      .run();
    await prune(env.MERENI, day);
  } catch (err) {
    console.log("mereni view:", err && err.message);
  }
}

// Událost, kterou vidí jen server: odeslaný formulář, otevřená zkratka indg.cz
export async function recordEvent(env, request, url, { type, kind = null, path, name = null }) {
  try {
    const day = today();
    const visitor = await dayVisitor(env, day, request);
    await env.MERENI.prepare(
      `INSERT INTO events (ts, day, visitor, type, kind, path, name) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`
    )
      .bind(Date.now(), day, visitor, type, kind, path, name)
      .run();
  } catch (err) {
    console.log("mereni event:", err && err.message);
  }
}

// Odeslaný formulář se započte, jen když opravdu prošel a přišel z naší stránky v prohlížeči
// (roboti vyplňující past na roboty dostanou taky „odesláno", ale bez Sec-Fetch-Site).
export function trackForm(env, ctx, request, url, res, name) {
  if (request.method !== "POST" || request.headers.get("Sec-Fetch-Site") !== "same-origin") return res;
  const location = res.headers.get("Location") || "";
  const ok = res.status === 200 || (res.status === 303 && /[?&]kniha=ok\b/.test(location));
  if (!ok || !measured(request, url, env)) return res;
  let path = "/";
  try {
    path = new URL(request.headers.get("Referer") || "").pathname;
  } catch {}
  ctx.waitUntil(recordEvent(env, request, url, { type: "form", kind: "sent", path: pagePath(url, path), name }));
  return res;
}

// ---------- API ----------

export async function handleMereni(request, env, url) {
  if (url.pathname === "/api/mereni") return collect(request, env, url);
  if (url.pathname === "/api/mereni/prehled") return report(request, env, url);
  return json({ error: "Not Found" }, 404);
}

// povolené druhy událostí z prohlížeče a jejich upřesnění
const KINDS = {
  engage: [null],
  click: ["out", "contact", "download", "link", "menu", "button"],
  form: ["start"],
  search: [null],
  error: [null],
};

async function collect(request, env, url) {
  const done = new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  if (request.method !== "POST") return json({ error: "Method Not Allowed" }, 405);
  if (!env.MERENI || !env.KNIHA || optedOut(request)) return done;
  const h = request.headers;
  // jen z vlastních stránek (sendBeacon posílá Sec-Fetch-Site, starší prohlížeče aspoň Origin)
  const site = h.get("Sec-Fetch-Site");
  if (site ? site !== "same-origin" : !sameOrigin(h.get("Origin"), url)) return json({ error: "Forbidden" }, 403);
  if (BOT_UA.test(h.get("User-Agent") || "")) return done;

  const text = await request.text();
  if (text.length > 8000) return json({ error: "Too Large" }, 413);
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    return json({ error: "bad" }, 400);
  }
  const path = typeof body?.p === "string" && body.p.startsWith("/") ? clip(body.p, 200) : "";
  const pid = typeof body?.pid === "string" && /^[a-z0-9]{6,16}$/.test(body.pid) ? body.pid : null;
  if (!path || !Array.isArray(body.e)) return json({ error: "bad" }, 400);
  const rows = body.e.slice(0, 20).map(cleanEvent).filter(Boolean);
  if (!rows.length) return done;

  const db = env.MERENI;
  const day = today();
  const visitor = await dayVisitor(env, day, request);
  const ts = Date.now();
  if (flooding(visitor, ts)) return done;
  const full = pagePath(url, path);
  await db.batch(
    rows.map((r) =>
      db
        .prepare(
          `INSERT INTO events (ts, day, visitor, pid, type, kind, path, name, area, value, value2)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)`
        )
        .bind(ts, day, visitor, pid, r.type, r.kind, full, r.name, r.area, r.value, r.value2)
    )
  );
  return done;
}

function cleanEvent(e) {
  const type = String(e?.t || "");
  if (!Object.hasOwn(KINDS, type)) return null;
  const kind = e.k == null ? null : String(e.k);
  if (!KINDS[type].includes(kind)) return null;
  let name = clip(e.n, type === "error" ? 160 : 120) || null;
  const area = clip(e.a, 80) || null;
  let value = null;
  let value2 = null;
  if (type === "engage") {
    value = int(e.v, 0, 1800);
    value2 = int(e.v2, 0, 100);
  } else if (!name) {
    return null;
  }
  if (type === "form" && !/^[a-z0-9-]{1,30}$/.test(name)) return null;
  if (type === "search") {
    name = name.toLowerCase();
    // hledaný výraz s e-mailem nebo dlouhým číslem (telefon, číslo účtu) se neukládá
    if (name.length < 2 || /@|\d{5,}/.test(name.replace(/\s+/g, ""))) return null;
  }
  return { type, kind, name, area, value, value2 };
}

// ---------- Přehled ----------

async function report(request, env, url) {
  if (request.method !== "GET") return json({ error: "Method Not Allowed" }, 405);
  if (!env.MERENI_KEY) return json({ error: "Přehled není nastavený (chybí MERENI_KEY)." }, 503);
  if (!(await authorized(request, env.MERENI_KEY))) return json({ error: "Neplatný klíč." }, 401);
  if (!env.MERENI) return json({ error: "Chybí databáze měření." }, 503);

  const now = today();
  const isDay = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
  let to = isDay(url.searchParams.get("do")) ? url.searchParams.get("do") : now;
  let from = isDay(url.searchParams.get("od")) ? url.searchParams.get("od") : shiftDay(to, -29);
  if (from > to) [from, to] = [to, from];
  const days = Math.min(dayDiff(from, to) + 1, KEEP_DAYS);
  from = shiftDay(to, -(days - 1));
  const prevTo = shiftDay(from, -1);
  const prevFrom = shiftDay(prevTo, -(days - 1));
  const path = clip(url.searchParams.get("cesta"), 200) || null;

  const db = env.MERENI;
  const q = (sql, a = from, b = to) => db.prepare(sql).bind(a, b, path);
  const queries = {
    summary: q(SUMMARY),
    prev: q(SUMMARY, prevFrom, prevTo),
    series: q(days === 1 ? SERIES_HOURLY : SERIES_DAILY),
    pages: q(PAGES),
    engagePages: q(ENGAGE_PAGES),
    entries: q(ENTRIES),
    exits: q(EXITS),
    sources: q(SOURCES),
    campaigns: q(CAMPAIGNS),
    countries: q(dimension("country")),
    regions: q(REGIONS),
    devices: q(dimension("device")),
    browsers: q(dimension("browser")),
    oss: q(dimension("os")),
    blangs: q(dimension("blang")),
    langs: q(dimension("lang")),
    clicks: q(CLICKS),
    forms: q(FORMS),
    formSources: q(FORM_SOURCES),
    searches: q(SEARCHES),
    notFound: q(NOT_FOUND),
    shorts: q(SHORTS),
    errors: q(ERRORS),
    flows: q(FLOWS),
    live: db.prepare(LIVE).bind(Date.now() - LIVE_MS),
    liveTotal: db.prepare(`SELECT COUNT(DISTINCT visitor) AS n FROM events WHERE ts > ?1`).bind(Date.now() - LIVE_MS),
  };
  const keys = Object.keys(queries);
  const results = await db.batch(Object.values(queries));
  const data = Object.fromEntries(keys.map((k, i) => [k, results[i].results]));
  data.summary = data.summary[0];
  data.prev = data.prev[0];
  data.liveTotal = data.liveTotal[0]?.n || 0;
  data.range = { from, to, days, prevFrom, prevTo, path, today: now, hourly: days === 1 };
  return json(data);
}

// Návštěvy = otevření stránek jednoho návštěvníka bez pauzy delší než půl hodiny.
// v: zobrazení s příznakem začátku (new) a konce (last) návštěvy, s: číslo návštěvy (sid),
// sess: návštěvy s počtem stránek a příznakem, jestli prošly filtrovanou stránkou (hit).
const SESSIONS = `
WITH v AS (
  SELECT day, visitor, ts, path, ref, utm_source, utm_medium, utm_campaign,
         CASE WHEN LAG(ts) OVER w IS NULL OR ts - LAG(ts) OVER w > ${SESSION_GAP} THEN 1 ELSE 0 END AS new,
         CASE WHEN LEAD(ts) OVER w IS NULL OR LEAD(ts) OVER w - ts > ${SESSION_GAP} THEN 1 ELSE 0 END AS last,
         LAG(path) OVER w AS prev_path
    FROM events
   WHERE type = 'view' AND value < 400 AND day BETWEEN ?1 AND ?2
  WINDOW w AS (PARTITION BY day, visitor ORDER BY ts)
),
s AS (
  SELECT *, SUM(new) OVER (PARTITION BY day, visitor ORDER BY ts ROWS UNBOUNDED PRECEDING) AS sid FROM v
),
sess AS (
  SELECT day, visitor, sid, COUNT(*) AS views,
         MAX(CASE WHEN ?3 IS NULL OR path = ?3 THEN 1 ELSE 0 END) AS hit
    FROM s GROUP BY day, visitor, sid
)`;

const VIEWS = `type = 'view' AND value < 400 AND day BETWEEN ?1 AND ?2 AND (?3 IS NULL OR path = ?3)`;
const IN_RANGE = `day BETWEEN ?1 AND ?2 AND (?3 IS NULL OR path = ?3)`;

const SUMMARY = `${SESSIONS}
SELECT
  (SELECT COUNT(DISTINCT day || visitor) FROM s WHERE ?3 IS NULL OR path = ?3) AS visitors,
  (SELECT COUNT(*) FROM s WHERE ?3 IS NULL OR path = ?3) AS views,
  (SELECT COUNT(*) FROM sess WHERE hit = 1) AS visits,
  (SELECT COUNT(*) FROM sess WHERE hit = 1 AND views = 1) AS bounces,
  (SELECT AVG(secs) FROM (SELECT MIN(SUM(value), 1800) AS secs FROM events
     WHERE type = 'engage' AND ${IN_RANGE} GROUP BY pid)) AS secs,
  (SELECT COUNT(*) FROM events WHERE type = 'form' AND kind = 'sent' AND ${IN_RANGE}) AS sent,
  (SELECT COUNT(*) FROM events WHERE type = 'click' AND kind = 'contact' AND ${IN_RANGE}) AS contacts`;

const SERIES_DAILY = `
SELECT day AS t, COUNT(DISTINCT visitor) AS visitors, COUNT(*) AS views
  FROM events WHERE ${VIEWS} GROUP BY day ORDER BY day`;

// po hodinách (rozsah jeden den): hodina v UTC, na pražský čas ji převede přehled
const SERIES_HOURLY = `
SELECT ts / 3600000 AS t, COUNT(DISTINCT visitor) AS visitors, COUNT(*) AS views
  FROM events WHERE ${VIEWS} GROUP BY t ORDER BY t`;

const PAGES = `
SELECT path, COUNT(*) AS views, COUNT(DISTINCT day || visitor) AS visitors
  FROM events WHERE type = 'view' AND value < 400 AND day BETWEEN ?1 AND ?2 AND (?3 IS NULL OR path = ?3)
 GROUP BY path ORDER BY views DESC LIMIT 60`;

// aktivní čas a dočtení na jedno otevření stránky (pid), omezené na 30 minut
const ENGAGE_PAGES = `
SELECT path, COUNT(*) AS n, AVG(secs) AS secs, AVG(depth) AS depth FROM (
  SELECT path, pid, MIN(SUM(value), 1800) AS secs, MAX(value2) AS depth
    FROM events WHERE type = 'engage' AND ${IN_RANGE} GROUP BY path, pid
) GROUP BY path`;

const ENTRIES = `${SESSIONS}
SELECT s.path, COUNT(*) AS n, SUM(x.views = 1) AS bounces
  FROM s JOIN sess x USING (day, visitor, sid)
 WHERE s.new = 1 AND x.hit = 1 GROUP BY s.path ORDER BY n DESC LIMIT 20`;

const EXITS = `${SESSIONS}
SELECT s.path, COUNT(*) AS n
  FROM s JOIN sess x USING (day, visitor, sid)
 WHERE s.last = 1 AND x.hit = 1 GROUP BY s.path ORDER BY n DESC LIMIT 20`;

// zdroj návštěvy: kampaň (utm), odkazující web, zkratka indg.cz otevřená těsně předtím, jinak přímo
const SOURCES = `${SESSIONS}
SELECT COALESCE(s.utm_source, s.ref,
         (SELECT 'indg.cz' || e.path FROM events e
           WHERE e.type = 'short' AND e.day = s.day AND e.visitor = s.visitor AND e.ts BETWEEN s.ts - 120000 AND s.ts
           ORDER BY e.ts DESC LIMIT 1)) AS source,
       COUNT(*) AS visits, COUNT(DISTINCT s.day || s.visitor) AS visitors, SUM(x.views = 1) AS bounces
  FROM s JOIN sess x USING (day, visitor, sid)
 WHERE s.new = 1 AND x.hit = 1 GROUP BY source ORDER BY visits DESC LIMIT 30`;

const CAMPAIGNS = `${SESSIONS}
SELECT s.utm_source AS source, s.utm_medium AS medium, s.utm_campaign AS campaign, COUNT(*) AS visits
  FROM s JOIN sess x USING (day, visitor, sid)
 WHERE s.new = 1 AND x.hit = 1 AND (s.utm_campaign IS NOT NULL OR s.utm_source IS NOT NULL)
 GROUP BY 1, 2, 3 ORDER BY visits DESC LIMIT 30`;

// sloupce jsou pevný seznam (country, device…), ne vstup od uživatele
function dimension(column) {
  return `
SELECT ${column} AS k, COUNT(DISTINCT day || visitor) AS n
  FROM events WHERE ${VIEWS} GROUP BY k ORDER BY n DESC LIMIT 30`;
}

const REGIONS = `
SELECT country, region, COUNT(DISTINCT day || visitor) AS n
  FROM events WHERE ${VIEWS} AND region IS NOT NULL GROUP BY country, region ORDER BY n DESC LIMIT 30`;

const CLICKS = `
SELECT kind, name, area, path, COUNT(*) AS n, COUNT(DISTINCT day || visitor) AS visitors
  FROM events WHERE type = 'click' AND ${IN_RANGE}
 GROUP BY kind, name, area, path ORDER BY n DESC LIMIT 300`;

const FORMS = `
SELECT name, path,
       COUNT(DISTINCT CASE WHEN kind = 'start' THEN day || visitor END) AS started,
       SUM(kind = 'sent') AS sent
  FROM events WHERE type = 'form' AND ${IN_RANGE}
 GROUP BY name, path ORDER BY sent DESC, started DESC`;

// odkud přišli ti, kdo formulář odeslali (začátek jejich návštěvy)
const FORM_SOURCES = `${SESSIONS}
SELECT f.name,
       (SELECT COALESCE(s.utm_source, s.ref) FROM s
         WHERE s.day = f.day AND s.visitor = f.visitor AND s.new = 1 AND s.ts <= f.ts
         ORDER BY s.ts DESC LIMIT 1) AS source,
       COUNT(*) AS n
  FROM events f
 WHERE f.type = 'form' AND f.kind = 'sent' AND f.day BETWEEN ?1 AND ?2 AND (?3 IS NULL OR f.path = ?3)
 GROUP BY f.name, source ORDER BY n DESC LIMIT 30`;

const SEARCHES = `
SELECT name, COUNT(*) AS n, COUNT(DISTINCT day || visitor) AS visitors
  FROM events WHERE type = 'search' AND ${IN_RANGE}
 GROUP BY name ORDER BY n DESC LIMIT 60`;

const NOT_FOUND = `
SELECT path, COUNT(*) AS n, GROUP_CONCAT(DISTINCT COALESCE(name, ref)) AS refs
  FROM events WHERE type = 'view' AND value = 404 AND ${IN_RANGE}
 GROUP BY path ORDER BY n DESC LIMIT 30`;

// zkratky indg.cz nefiltrujeme podle stránky (jejich cesta je cesta zkratky)
const SHORTS = `
SELECT path, name, COUNT(*) AS n, COUNT(DISTINCT day || visitor) AS visitors
  FROM events WHERE type = 'short' AND day BETWEEN ?1 AND ?2 AND (?3 IS NULL OR ?3 IS NOT NULL)
 GROUP BY path, name ORDER BY n DESC LIMIT 30`;

const ERRORS = `
SELECT name, area, path, COUNT(*) AS n, COUNT(DISTINCT day || visitor) AS visitors
  FROM events WHERE type = 'error' AND ${IN_RANGE}
 GROUP BY name, area, path ORDER BY n DESC LIMIT 30`;

// kudy lidé chodí: přechody mezi stránkami v rámci jedné návštěvy
const FLOWS = `${SESSIONS}
SELECT prev_path AS from_path, path AS to_path, COUNT(*) AS n
  FROM v
 WHERE new = 0 AND prev_path IS NOT NULL AND prev_path <> path AND (?3 IS NULL OR path = ?3 OR prev_path = ?3)
 GROUP BY prev_path, path ORDER BY n DESC LIMIT 40`;

const LIVE = `
SELECT path, COUNT(DISTINCT visitor) AS n
  FROM events WHERE ts > ?1 AND type IN ('view', 'engage', 'click', 'form', 'search')
 GROUP BY path ORDER BY n DESC LIMIT 20`;

// ---------- Pomocné ----------

async function dayVisitor(env, day, request) {
  return (await visitorHash(env.KNIHA, day, request, true)).slice(0, 16);
}

// Brzda proti zahlcení: jedno zařízení smí poslat nejvýš 60 dávek za minutu (počítá se v paměti izolátu,
// na běžné čtení stránky stačí jednotky, skript posílá při kliku a při odchodu).
const FLOOD_LIMIT = 60;
const recent = new Map();
function flooding(visitor, ts) {
  const minute = Math.floor(ts / 60000);
  const entry = recent.get(visitor);
  if (!entry || entry.minute !== minute) {
    if (recent.size > 5000) recent.clear();
    recent.set(visitor, { minute, n: 1 });
    return false;
  }
  entry.n += 1;
  return entry.n > FLOOD_LIMIT;
}

// staré události pryč jednou denně (stačí jednou za izolát a den)
let prunedDay = null;
async function prune(db, day) {
  if (prunedDay === day) return;
  prunedDay = day;
  await db.prepare(`DELETE FROM events WHERE day < date(?1, ?2)`).bind(day, `-${KEEP_DAYS} days`).run();
}

// rádio má vlastní subdoménu: jeho stránky se ukládají i s doménou
function pagePath(url, path) {
  return url.hostname === "radio.indigostudio.cz" ? `radio.indigostudio.cz${path}` : clip(path, 200);
}

function langOf(pathname) {
  const m = /^\/(en|vi)(?:\/|$)/.exec(pathname);
  return m ? m[1] : "cs";
}

// aplikace v Androidu posílají místo webu identifikátor balíčku
const APPS = {
  "com.google.android.gm": "Gmail",
  "com.google.android.googlequicksearchbox": "google.com",
  "com.linkedin.android": "linkedin.com",
  "com.facebook.katana": "facebook.com",
  "com.facebook.orca": "Messenger",
  "org.telegram.messenger": "Telegram",
  "com.slack": "Slack",
  "com.whatsapp": "WhatsApp",
};
const REF_ALIASES = { "t.co": "x.com", "twitter.com": "x.com", "lnkd.in": "linkedin.com", "m.me": "Messenger" };

// Odkud návštěvník přišel: jen doména odkazující stránky (cesta může prozradit, co na ní kdo dělal),
// kampaň z utm_* a známé značky reklamních kliků. U prokliku uvnitř webu jen naše cesta (pro 404).
function source(referer, url) {
  const p = url.searchParams;
  const param = (k) => clip(p.get(k), 60).toLowerCase() || null;
  const out = {
    ref: null,
    internal: null,
    utm_source: param("utm_source") || param("ref") || param("source"),
    utm_medium: param("utm_medium"),
    utm_campaign: param("utm_campaign"),
  };
  if (p.has("gclid") && !out.utm_source) Object.assign(out, { utm_source: "google", utm_medium: out.utm_medium || "cpc" });
  if ((p.has("prani") || p.has("pf")) && !out.utm_campaign) out.utm_campaign = "prani";
  if (referer) {
    try {
      const u = new URL(referer);
      if (u.protocol === "android-app:") {
        out.ref = APPS[u.hostname] || clip(u.hostname, 80);
      } else if (/^https?:$/.test(u.protocol)) {
        const host = u.hostname.toLowerCase();
        if (OWN_HOSTS.has(host) || host === url.hostname) {
          out.internal = clip(u.pathname, 200);
        } else {
          const bare = host.replace(/^(?:www|m|l|lm|mobile|out)\./, "");
          out.ref = REF_ALIASES[bare] || clip(bare, 80);
        }
      }
    } catch {}
  }
  if (!out.ref && p.has("fbclid")) out.ref = "facebook.com";
  return out;
}

// hrubé údaje o zařízení: rodina prohlížeče a systému bez verzí, typ zařízení
function agentInfo(h) {
  const ua = h.get("User-Agent") || "";
  const browser =
    /FBAN|FBAV|FB_IAB/.test(ua) ? "Facebook (aplikace)"
    : /Instagram/.test(ua) ? "Instagram (aplikace)"
    : /LinkedInApp/.test(ua) ? "LinkedIn (aplikace)"
    : /SznProhlizec|Seznam/.test(ua) ? "Seznam"
    : /Edg(?:e|A|iOS)?\//.test(ua) ? "Edge"
    : /OPR\/|Opera|OPT\//.test(ua) ? "Opera"
    : /SamsungBrowser/.test(ua) ? "Samsung Internet"
    : /YaBrowser/.test(ua) ? "Yandex"
    : /Firefox\/|FxiOS/.test(ua) ? "Firefox"
    : /CriOS|Chrome\//.test(ua) ? "Chrome"
    : /Safari\//.test(ua) ? "Safari"
    : "jiný";
  const os =
    /iPhone|iPad|iPod/.test(ua) ? "iOS"
    : /Android/.test(ua) ? "Android"
    : /Windows/.test(ua) ? "Windows"
    : /CrOS/.test(ua) ? "ChromeOS"
    : /Macintosh|Mac OS X/.test(ua) ? "macOS"
    : /Linux/.test(ua) ? "Linux"
    : "jiný";
  const device =
    /iPad|Tablet|PlayBook|Silk/.test(ua) || (/Android/.test(ua) && !/Mobile/.test(ua)) ? "tablet"
    : h.get("Sec-CH-UA-Mobile") === "?1" || /Mobi|iPhone|iPod|Android/.test(ua) ? "mobil"
    : "počítač";
  return { browser, os, device };
}

function browserLang(h) {
  const m = /^\s*([a-z]{2})/i.exec(h.get("Accept-Language") || "");
  return m ? m[1].toLowerCase() : null;
}

function sameOrigin(origin, url) {
  if (!origin) return false;
  try {
    return new URL(origin).host === url.host;
  } catch {
    return false;
  }
}

async function authorized(request, key) {
  const given = (request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!given) return false;
  // porovnání otisků stejné délky v konstantním čase
  const [a, b] = await Promise.all([digest(given), digest(key)]);
  return crypto.subtle.timingSafeEqual(a, b);
}

async function digest(value) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
}

// jeden řádek bez řídicích znaků, oříznutý na délku
function clip(value, max) {
  if (value == null) return "";
  return String(value)
    .normalize("NFC")
    .replace(/[\u0000-\u001f\u007f\u200b\u200e\u200f\u2028\u2029\u202a-\u202e\u2066-\u2069]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)
    .trim();
}

function int(value, min, max) {
  const n = Math.round(Number(value));
  return Number.isFinite(n) ? Math.min(Math.max(n, min), max) : null;
}

function shiftDay(day, delta) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

function dayDiff(a, b) {
  return Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
