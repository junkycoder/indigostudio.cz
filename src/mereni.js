// Měření návštěvnosti bez cookies a bez identifikátoru (D1 indigostudio-mereni, binding MERENI, data jen v EU).
//
// Ukládají se jen souhrnné počty za den (tabulka counts, schéma migrations/mereni/): každá událost přičte
// k řádku „den, co, stránka, upřesnění“. Jednotlivé návštěvy, přesné časy ani cesty jednotlivých lidí se
// neukládají a nic návštěvníky nespojuje: žádné cookies, otisk ani ID. Je to varianta B z rešerše
// z 9. 12. 2026 (README „Měření návštěvnosti bez cookies“): co vidí server sám, počítá server, skript
// na stránce posílá jen anonymní počty.
//
// metric      path               k                                       zapisuje
// view        stránka            ''                       (hour 0–23)    server: otevření stránky
// visit       vstupní stránka    ''                       (hour 0–23)    server: otevření, které nepřišlo z našeho webu
// source      vstupní stránka    kampaň (utm_source) nebo doména odkazujícího webu, '' = přímo
// campaign    vstupní stránka    utm_source \t utm_medium \t utm_campaign
// flow        cílová stránka     stránka, ze které vedl proklik
// 404         chybějící adresa   odkud na ni vedl odkaz (naše stránka nebo cizí doména)
// country, region, device, browser, os, blang     path '' (celý web), jednou za návštěvu
// short       zkratka indg.cz    cíl zkratky                             server
// form_sent   stránka            název formuláře                         server: formulář opravdu prošel
// engaged     stránka            ''                                      skript: otevření, které nahlásilo čas
// secs        stránka            ''   (n = sekundy)                      skript: aktivní čas na stránce
// depth       stránka            25 | 50 | 75 | 100                      skript: kam až se dočetlo (% výšky)
// click       stránka            druh \t místo \t prvek                  skript
// form_start  stránka            název formuláře                         skript: rozepsaný formulář
// search      stránka            hledaný výraz                           skript: hledání v nabídce služeb
// error       stránka            chyba \t soubor:řádek                   skript: chyba JavaScriptu
// tool_use    nástroj s doménou  stranka | nahled | aplikace             online nástroje (repo IndigoStudioCZ/nastroje):
// app_open    nástroj s doménou  ''                                      použití nástroje, otevření jako nainstalovaná aplikace
//
// IP adresa slouží jen v paměti jako brzda proti zahlcení a nikam se neukládá. Prohlížeče s Global Privacy
// Control nebo Do Not Track neměříme. Kdo měřen být nechce, vypne si to tlačítkem v knize návštěv
// (#jak-pocitame), tým na /mereni: cookie mereni=ne, kterou prohlížeč uloží jen na žádost.
//
//   POST /api/mereni           události z prohlížeče { p: cesta, e: [{ t, k, n, a, v, d, f }] }
//   GET  /api/mereni/prehled   data pro přehled /mereni (?od=&do=&cesta=, Authorization: Bearer MERENI_KEY)

// souhrny se drží 25 měsíců, aby šlo srovnávat meziročně
const KEEP_DAYS = 760;

const OWN_HOSTS = new Set(["indigostudio.cz", "www.indigostudio.cz", "radio.indigostudio.cz", "indg.cz", "www.indg.cz"]);
// stránky, které se neměří: přehled samotný
const SKIP_PATHS = new Set(["/mereni", "/mereni.html"]);
const BOT_UA = /bot|crawl|spider|slurp|preview|headless|lighthouse|phantom|puppeteer|playwright/i;

// ---------- Kdy měřit ----------

// Prohlížeč, který si sledování nepřeje (GPC, DNT), nebo kdo si měření vypnul (cookie mereni=ne)
export function optedOut(request) {
  const h = request.headers;
  if (h.get("Sec-GPC") === "1" || h.get("DNT") === "1") return true;
  return /(?:^|;\s*)mereni=ne(?:;|$)/.test(h.get("Cookie") || "");
}

export function measured(request, url, env) {
  if (!env.MERENI) return false;
  if (SKIP_PATHS.has(url.pathname) || url.pathname.startsWith("/lada-poc")) return false;
  // kniha v samostatném okně je už započtená ze stránky, která ji otevřela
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

// ---------- Zápis ----------

// Otevření stránky (jen skutečná navigace prohlížeče, rozhoduje src/worker.js)
export async function recordView(env, request, url, status) {
  try {
    const h = request.headers;
    const now = pragueNow();
    const path = pagePath(url.hostname, url.pathname);
    const src = source(h.get("Referer"), url);
    const rows = [];
    if (status >= 400) {
      // u chybějící stránky si pamatujeme, odkud na ni vede odkaz
      rows.push(["404", path, src.internal || src.ref || ""]);
    } else {
      rows.push(["view", path, "", 1, now.hour]);
      // proklik uvnitř webu: bez Refereru ho prozradí aspoň Sec-Fetch-Site
      const site = h.get("Sec-Fetch-Site");
      const inside = src.internal || (!src.ref && (site === "same-origin" || site === "same-site"));
      if (inside) {
        if (src.internal && src.internal !== path) rows.push(["flow", path, src.internal]);
      } else {
        const agent = agentInfo(h);
        const cf = request.cf || {};
        rows.push(
          ["visit", path, "", 1, now.hour],
          ["source", path, src.utm_source || src.ref || ""],
          ["country", "", cf.country || ""],
          ["device", "", agent.device],
          ["browser", "", agent.browser],
          ["os", "", agent.os],
          ["blang", "", browserLang(h)]
        );
        if (cf.region) rows.push(["region", "", `${cf.country || ""}\t${clip(cf.region, 60)}`]);
        if (src.utm_source || src.utm_medium || src.utm_campaign) {
          rows.push(["campaign", path, [src.utm_source, src.utm_medium, src.utm_campaign].map((v) => v || "").join("\t")]);
        }
      }
    }
    await bump(env.MERENI, rows, now);
  } catch (err) {
    console.log("mereni view:", err && err.message);
  }
}

// Událost, kterou vidí jen server: odeslaný formulář (type form, kind sent), otevřená zkratka indg.cz (short)
export async function recordEvent(env, request, url, { type, kind = null, path, name = null }) {
  try {
    const metric = type === "form" ? `form_${kind}` : type;
    await bump(env.MERENI, [[metric, clip(path, 200), clip(name, 200)]], pragueNow());
  } catch (err) {
    console.log("mereni event:", err && err.message);
  }
}

// Odeslaný formulář se započte, jen když opravdu prošel a přišel z naší stránky v prohlížeči
// (roboti vyplňující past na roboty dostanou taky „odesláno", ale bez Sec-Fetch-Site).
export function trackForm(env, ctx, request, url, res, name) {
  if (request.method !== "POST" || request.headers.get("Sec-Fetch-Site") !== "same-origin") return res;
  const location = res.headers.get("Location") || "";
  const ok = res.status === 200 || (res.status === 303 && /[?&](?:kniha|ohlas)=ok\b/.test(location));
  if (!ok || !measured(request, url, env)) return res;
  let path = "/";
  try {
    path = new URL(request.headers.get("Referer") || "").pathname;
  } catch {}
  ctx.waitUntil(recordEvent(env, request, url, { type: "form", kind: "sent", path: pagePath(url.hostname, path), name }));
  return res;
}

// Přičte počty jedním dotazem do D1. rows = [[metric, path, k, n = 1, hour = -1]]
async function bump(db, rows, now) {
  if (!rows.length) return;
  await db.batch(
    rows.map(([metric, path, k = "", n = 1, hour = -1]) =>
      db
        .prepare(
          `INSERT INTO counts (day, metric, path, k, hour, n) VALUES (?1, ?2, ?3, ?4, ?5, ?6)
           ON CONFLICT (day, metric, path, k, hour) DO UPDATE SET n = n + excluded.n`
        )
        .bind(now.day, metric, path, k || "", hour, n)
    )
  );
  await prune(db, now.day);
}

// ---------- API ----------

export async function handleMereni(request, env, url) {
  if (url.pathname === "/api/mereni") return collect(request, env, url);
  if (url.pathname === "/api/mereni/prehled") return report(request, env, url);
  return json({ error: "Not Found" }, 404);
}

const CLICK_KINDS = new Set(["out", "contact", "download", "link", "menu", "button"]);
const DEPTHS = [25, 50, 75, 100];

async function collect(request, env, url) {
  const done = new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  if (request.method !== "POST") return json({ error: "Method Not Allowed" }, 405);
  if (!env.MERENI || optedOut(request)) return done;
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
  if (!path || !Array.isArray(body.e)) return json({ error: "bad" }, 400);
  if (flooding(h.get("CF-Connecting-IP") || "", Date.now())) return done;
  const full = pagePath(url.hostname, path);
  const rows = body.e.slice(0, 20).flatMap((e) => eventRows(e, full));
  await bump(env.MERENI, rows.slice(0, 40), pragueNow());
  return done;
}

// Událost z prohlížeče → řádky k přičtení (neznámé a podezřelé se zahodí)
function eventRows(e, path) {
  const type = String(e?.t || "");
  if (type === "engage") {
    const rows = [];
    if (e.f === 1) rows.push(["engaged", path]);
    const secs = int(e.v, 0, 1800);
    if (secs) rows.push(["secs", path, "", secs]);
    if (Array.isArray(e.d)) {
      for (const d of new Set(e.d.map(Number))) if (DEPTHS.includes(d)) rows.push(["depth", path, String(d)]);
    }
    return rows;
  }
  // clip nahradí i tabulátory, takže oddělovač v k nikdo nepodstrčí
  const name = clip(e?.n, type === "error" ? 160 : 120);
  const area = clip(e?.a, 80);
  if (!name) return [];
  if (type === "click") {
    const kind = String(e.k || "");
    return CLICK_KINDS.has(kind) ? [["click", path, `${kind}\t${area}\t${name}`]] : [];
  }
  if (type === "form") {
    return e.k === "start" && /^[a-z0-9-]{1,30}$/.test(name) ? [["form_start", path, name]] : [];
  }
  if (type === "search") {
    const q = name.toLowerCase();
    // hledaný výraz s e-mailem nebo dlouhým číslem (telefon, číslo účtu) se neukládá
    if (q.length < 2 || /@|\d{5,}/.test(q.replace(/\s+/g, ""))) return [];
    return [["search", path, q]];
  }
  if (type === "error") return [["error", path, `${name}\t${area}`]];
  return [];
}

// ---------- Přehled ----------

async function report(request, env, url) {
  if (request.method !== "GET") return json({ error: "Method Not Allowed" }, 405);
  if (!env.MERENI_KEY) return json({ error: "Přehled není nastavený (chybí MERENI_KEY)." }, 503);
  if (!(await authorized(request, env.MERENI_KEY))) return json({ error: "Neplatný klíč." }, 401);
  if (!env.MERENI) return json({ error: "Chybí databáze měření." }, 503);

  const now = pragueNow().day;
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
  // q: dotaz s filtrem stránky (?3), site: vždy za celý web
  const q = (sql, a = from, b = to) => db.prepare(sql).bind(a, b, path);
  const site = (sql) => db.prepare(sql).bind(from, to);
  const queries = {
    summary: q(SUMMARY),
    prev: q(SUMMARY, prevFrom, prevTo),
    series: q(days === 1 ? SERIES_HOURLY : SERIES_DAILY),
    pages: q(PAGES),
    outflow: site(OUTFLOW),
    sources: q(byKey("source")),
    campaigns: q(byKey("campaign")),
    searches: q(byKey("search", 60)),
    countries: site(dimension("country")),
    regions: site(dimension("region")),
    devices: site(dimension("device")),
    browsers: site(dimension("browser")),
    oss: site(dimension("os")),
    blangs: site(dimension("blang")),
    langs: q(LANGS),
    clicks: q(CLICKS),
    forms: q(FORMS),
    notFound: q(NOT_FOUND),
    shorts: site(SHORTS),
    errors: q(ERRORS),
    tools: q(TOOLS),
    flows: q(FLOWS),
    todayTotals: db.prepare(TODAY).bind(now),
  };
  const keys = Object.keys(queries);
  const results = await db.batch(Object.values(queries));
  const data = Object.fromEntries(keys.map((k, i) => [k, results[i].results]));
  data.summary = data.summary[0];
  data.prev = data.prev[0];
  data.todayTotals = data.todayTotals[0];
  data.people = await people(env, from, to, prevFrom, prevTo);
  data.range = { from, to, days, prevFrom, prevTo, path, today: now, hourly: days === 1 };
  return json(data);
}

// Lidé = počítadlo v knize návštěv (src/kniha.js): unikátní zařízení za den, jen za celý web
async function people(env, from, to, prevFrom, prevTo) {
  if (!env.KNIHA) return null;
  const k = env.KNIHA;
  const [cur, prev, series] = await k.batch([
    k.prepare(`SELECT COALESCE(SUM(count), 0) AS n FROM visits WHERE day BETWEEN ?1 AND ?2`).bind(from, to),
    k.prepare(`SELECT COALESCE(SUM(count), 0) AS n FROM visits WHERE day BETWEEN ?1 AND ?2`).bind(prevFrom, prevTo),
    k.prepare(`SELECT day, count AS n FROM visits WHERE day BETWEEN ?1 AND ?2 ORDER BY day`).bind(from, to),
  ]);
  return { n: cur.results[0].n, prev: prev.results[0].n, days: series.results };
}

const RANGE = `day BETWEEN ?1 AND ?2`;
const PATH = `(?3 IS NULL OR path = ?3)`;
// součet jedné metriky v řádcích dotazu (metrika je pevný text z tohoto souboru, ne vstup)
const sum = (metric, extra = "") => `COALESCE(SUM(CASE WHEN metric = '${metric}'${extra} THEN n END), 0)`;

const SUMMARY = `
SELECT ${sum("view")} AS views, ${sum("visit")} AS visits, ${sum("engaged")} AS engaged, ${sum("secs")} AS secs,
       ${sum("depth", " AND k = '50'")} AS half, ${sum("depth", " AND k = '100'")} AS read,
       ${sum("form_sent")} AS sent, ${sum("click", " AND k LIKE 'contact' || char(9) || '%'")} AS contacts
  FROM counts
 WHERE ${RANGE} AND ${PATH} AND metric IN ('view', 'visit', 'engaged', 'secs', 'depth', 'form_sent', 'click')`;

const SERIES_DAILY = `
SELECT day AS t, ${sum("visit")} AS visits, ${sum("view")} AS views
  FROM counts WHERE ${RANGE} AND ${PATH} AND metric IN ('view', 'visit') GROUP BY day ORDER BY day`;

// po hodinách (rozsah jeden den), hodina je v pražském čase
const SERIES_HOURLY = `
SELECT hour AS t, ${sum("visit")} AS visits, ${sum("view")} AS views
  FROM counts WHERE ${RANGE} AND ${PATH} AND metric IN ('view', 'visit') GROUP BY hour ORDER BY hour`;

const PAGES = `
SELECT path, ${sum("view")} AS views, ${sum("visit")} AS visits, ${sum("engaged")} AS engaged, ${sum("secs")} AS secs,
       ${sum("depth", " AND k = '50'")} AS half, ${sum("depth", " AND k = '100'")} AS read
  FROM counts WHERE ${RANGE} AND ${PATH} AND metric IN ('view', 'visit', 'engaged', 'secs', 'depth')
 GROUP BY path HAVING views > 0 ORDER BY views DESC LIMIT 60`;

// kolikrát se ze stránky prokliklo dál (odchody = zobrazení minus prokliky, jen odhad)
const OUTFLOW = `
SELECT k AS path, SUM(n) AS n FROM counts WHERE metric = 'flow' AND ${RANGE} GROUP BY k`;

function byKey(metric, limit = 30) {
  return `
SELECT k, SUM(n) AS n FROM counts WHERE metric = '${metric}' AND ${RANGE} AND ${PATH}
 GROUP BY k ORDER BY n DESC LIMIT ${limit}`;
}

// údaje o zařízení se počítají jen za celý web (ne po stránkách), aby souhrn nepopisoval jednoho člověka
function dimension(metric) {
  return `
SELECT k, SUM(n) AS n FROM counts WHERE metric = '${metric}' AND ${RANGE}
 GROUP BY k ORDER BY n DESC LIMIT 30`;
}

const LANGS = `
SELECT CASE WHEN path = '/en' OR path LIKE '/en/%' THEN 'en' WHEN path = '/vi' OR path LIKE '/vi/%' THEN 'vi' ELSE 'cs' END AS k,
       SUM(n) AS n
  FROM counts WHERE metric = 'visit' AND ${RANGE} AND ${PATH} GROUP BY 1 ORDER BY n DESC`;

const CLICKS = `
SELECT path, k, SUM(n) AS n FROM counts WHERE metric = 'click' AND ${RANGE} AND ${PATH}
 GROUP BY path, k ORDER BY n DESC LIMIT 300`;

const FORMS = `
SELECT k AS name, path, ${sum("form_start")} AS started, ${sum("form_sent")} AS sent
  FROM counts WHERE metric IN ('form_start', 'form_sent') AND ${RANGE} AND ${PATH}
 GROUP BY k, path ORDER BY sent DESC, started DESC`;

const NOT_FOUND = `
SELECT path, SUM(n) AS n, GROUP_CONCAT(DISTINCT NULLIF(k, '')) AS refs
  FROM counts WHERE metric = '404' AND ${RANGE} AND ${PATH} GROUP BY path ORDER BY n DESC LIMIT 30`;

// zkratky indg.cz nefiltrujeme podle stránky (jejich cesta je cesta zkratky)
const SHORTS = `
SELECT path, k AS name, SUM(n) AS n FROM counts WHERE metric = 'short' AND ${RANGE}
 GROUP BY path, k ORDER BY n DESC LIMIT 30`;

const ERRORS = `
SELECT path, k, SUM(n) AS n FROM counts WHERE metric = 'error' AND ${RANGE} AND ${PATH}
 GROUP BY path, k ORDER BY n DESC LIMIT 30`;

// kudy lidé chodí: prokliky mezi stránkami (bez vazby na to, kdo kliká)
const FLOWS = `
SELECT k AS from_path, path AS to_path, SUM(n) AS n
  FROM counts WHERE metric = 'flow' AND ${RANGE} AND (?3 IS NULL OR path = ?3 OR k = ?3)
 GROUP BY k, path ORDER BY n DESC LIMIT 40`;

// Online nástroje (repozitář IndigoStudioCZ/nastroje) zapisují do stejné tabulky: stránky s doménou
// (dph.indigostudio.cz/, nastroje.indigostudio.cz/dph), tool_use s k = stranka | nahled | aplikace
// (nástroj se opravdu použil) a app_open (otevřeno jako nainstalovaná aplikace). Rádio sem nepatří.
const TOOLS = `
SELECT path, ${sum("view")} AS views,
       ${sum("tool_use", " AND k = 'stranka'")} AS page, ${sum("tool_use", " AND k = 'nahled'")} AS preview,
       ${sum("tool_use", " AND k = 'aplikace'")} AS app, ${sum("app_open")} AS opens
  FROM counts
 WHERE ${RANGE} AND ${PATH} AND metric IN ('view', 'tool_use', 'app_open')
   AND path NOT LIKE '/%' AND path NOT LIKE 'radio.indigostudio.cz%'
 GROUP BY path HAVING views + page + preview + app + opens > 0
 ORDER BY page + preview + app DESC, views DESC LIMIT 60`;

const TODAY = `
SELECT ${sum("view")} AS views, ${sum("visit")} AS visits FROM counts WHERE day = ?1 AND metric IN ('view', 'visit')`;

// ---------- Pomocné ----------

// den a hodina v pražském čase z jednoho okamžiku (aby k sobě vždy seděly)
const PRAGUE = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Prague",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  hourCycle: "h23",
});
function pragueNow() {
  const p = Object.fromEntries(PRAGUE.formatToParts(new Date()).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) % 24 };
}

// Brzda proti zahlcení: jedno připojení smí poslat nejvýš 60 dávek za minutu. Počítá se jen v paměti
// izolátu podle IP adresy, která se nikam neukládá; na běžné čtení stránky stačí jednotky dávek.
const FLOOD_LIMIT = 60;
const recent = new Map();
function flooding(ip, ts) {
  const minute = Math.floor(ts / 60000);
  const entry = recent.get(ip);
  if (!entry || entry.minute !== minute) {
    if (recent.size > 5000) recent.clear();
    recent.set(ip, { minute, n: 1 });
    return false;
  }
  entry.n += 1;
  return entry.n > FLOOD_LIMIT;
}

// staré souhrny pryč jednou denně (stačí jednou za izolát a den)
let prunedDay = null;
async function prune(db, day) {
  if (prunedDay === day) return;
  prunedDay = day;
  await db.prepare(`DELETE FROM counts WHERE day < date(?1, ?2)`).bind(day, `-${KEEP_DAYS} days`).run();
}

// rádio má vlastní subdoménu: jeho stránky se ukládají i s doménou
function pagePath(host, path) {
  return host === "radio.indigostudio.cz" ? `radio.indigostudio.cz${clip(path, 180)}` : clip(path, 200);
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
// kampaň z utm_* a známé značky reklamních kliků. U prokliku uvnitř webu naše cesta.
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
          out.internal = pagePath(host, u.pathname);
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
  return m ? m[1].toLowerCase() : "";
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

// jeden řádek bez řídicích znaků (i tabulátoru), oříznutý na délku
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
