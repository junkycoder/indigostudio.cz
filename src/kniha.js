// Kniha návštěv a počítadlo návštěvníků (D1 indigostudio-kniha, binding KNIHA).
//
//   POST /api/kniha              { name, message, lang, from, company(honeypot) } → zpráva čeká na schválení
//                                a na info@ odejde e-mail s odkazem na moderaci. Bez JS jde o obyčejný
//                                formulář: odpovědí je 303 zpět (from = home | book) s ?kniha=<stav>#chat.
//   GET  /api/kniha/moderace?t=  stránka pro tým: náhled zápisu, odpověď, Zveřejnit / Uložit / Smazat
//   POST /api/kniha/moderace     provede akci; GET nic nemění, poštovní skenery odkazy z e-mailů otevírají
//   Zapsat (sign_guestbook) a číst (read_guestbook) umí i MCP server (src/mcp.js) přes addEntry
//   a latestEntries; zápis od AI asistenta prochází stejnými brzdami i schválením.
//
// Počítadlo: unikátní návštěvníci za den napříč celým webem (jen skutečné otevření stránky v prohlížeči,
// bez robotů a přednačítání). Bez cookies a bez ukládání IP: otisk = sha256(denní sůl + IP + prohlížeč),
// sůl i otisky se další den mažou.
//
// Kniha vypadá jako staré chatovací okno (IRC, XChat): místnost, téma, log zpráv, lidé, řádek pro psaní.
// Log, lidi i počítadlo vkládá Worker do HTML (HTMLRewriter), takže úvod a stránka knihy fungují
// i bez JavaScriptu; bez databáze zůstane statická záloha ze stránky.

import { sendToTeam } from "./mail.js";

export const KNIHA_PAGES = { cs: "/kniha-navstev", en: "/en/guestbook", vi: "/vi/guestbook" };
const HOMES = { "/": "cs", "/en/": "en", "/vi/": "vi" };
const LANGS = ["cs", "en", "vi"];

const MAIL_FROM = "kniha@indigostudio.cz";
const MAX = { name: 60, place: 60, message: 1000, reply: 1000 };
const HOME_ENTRIES = 8;
const PAGE_ENTRIES = 30;
const PER_VISITOR_DAY = 10; // zpráv z jednoho připojení za den
const PENDING_HOUR = 20; // neschválených zápisů za hodinu celkem (brzda proti zahlcení schránky)
const PENDING_DAYS = 30; // neschválené zápisy se pak samy smažou
const DB_TIMEOUT = 1500; // stránka nikdy nečeká na databázi déle

// texty pro návštěvníky podle jazyka stránky
const ROOMS = { cs: "#kniha-navstev", en: "#guestbook", vi: "#so-luu-but" };
const OP = "indg.cz"; // odpovědi studia píše „operátor místnosti"
const T = {
  cs: {
    locale: "cs-CZ",
    ok: "Děkujeme. Zprávu zveřejníme po schválení, obvykle ještě týž den.",
    missing: "Vyplňte prosím přezdívku a zprávu.",
    invalid: "Neplatný požadavek.",
    toomany: "Z vašeho připojení dnes už přišlo zpráv dost. Zkuste to prosím zítra.",
    busy: "Místnost je teď zahlcená. Zkuste to prosím za hodinu.",
    unavailable: "Zprávu teď nejde uložit. Napište nám prosím na info@indigostudio.cz.",
    join: (room, n) => `👋 Vstoupili jste do místnosti ${room}` + (n ? `. Jste návštěvník číslo ${n}.` : "."),
    empty: "Zatím tu nikdo nic nenapsal. Buďte první.",
    newer: "Novější zprávy",
    older: "Starší zprávy",
  },
  en: {
    locale: "en-US",
    ok: "Thank you. We will publish your message once it is approved, usually the same day.",
    missing: "Please fill in your nickname and message.",
    invalid: "Invalid request.",
    toomany: "Enough messages have come from your connection today. Please try again tomorrow.",
    busy: "The room is busy right now. Please try again in an hour.",
    unavailable: "Your message cannot be saved right now. Please write to info@indigostudio.cz.",
    join: (room, n) => `👋 You joined ${room}` + (n ? `. You are visitor number ${n}.` : "."),
    empty: "Nobody has written here yet. Be the first.",
    newer: "Newer messages",
    older: "Older messages",
  },
  vi: {
    locale: "vi-VN",
    ok: "Cảm ơn Quý khách. Chúng tôi sẽ đăng tin nhắn sau khi duyệt, thường ngay trong ngày.",
    missing: "Vui lòng điền biệt danh và tin nhắn.",
    invalid: "Yêu cầu không hợp lệ.",
    toomany: "Hôm nay đã có đủ tin nhắn từ kết nối của Quý khách. Vui lòng thử lại vào ngày mai.",
    busy: "Phòng đang quá tải. Vui lòng thử lại sau một giờ.",
    unavailable: "Hiện không thể lưu tin nhắn. Vui lòng viết thư tới info@indigostudio.cz.",
    join: (room, n) => `👋 Quý khách đã vào phòng ${room}` + (n ? `. Quý khách là vị khách thứ ${n}.` : "."),
    empty: "Chưa có ai viết gì ở đây. Quý khách hãy là người đầu tiên.",
    newer: "Tin nhắn mới hơn",
    older: "Tin nhắn cũ hơn",
  },
};
// stavy formuláře (JSON i ?kniha= po odeslání bez JS)
const STATES = ["ok", "missing", "invalid", "toomany", "busy", "unavailable"];
const LANG_NAMES = { cs: "čeština", en: "angličtina", vi: "vietnamština" };
const pickLang = (value) => (LANGS.includes(value) ? value : "cs");

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });

// ---------- API ----------

export async function handleKniha(request, env, url) {
  if (url.pathname === "/api/kniha") {
    if (request.method !== "POST") return json({ error: "Method Not Allowed" }, 405);
    return submit(request, env, url);
  }
  if (url.pathname === "/api/kniha/moderace") {
    if (request.method === "GET" || request.method === "POST") return moderate(request, env, url);
    return json({ error: "Method Not Allowed" }, 405);
  }
  return json({ error: "Not Found" }, 404);
}

async function submit(request, env, url) {
  // fetch posílá JSON, formulář bez JS klasická pole — odpověď podle toho
  const isJson = (request.headers.get("Content-Type") || "").includes("application/json");
  let body;
  try {
    body = isJson ? await request.json() : Object.fromEntries(await request.formData());
  } catch {
    return isJson ? json({ error: T.cs.invalid }, 400) : back(url, "cs", "book", "invalid");
  }
  const lang = pickLang(body?.lang);
  const t = T[lang];
  const respond = (code, status = 200) =>
    isJson ? json(code === "ok" ? { ok: true, message: t.ok } : { error: t[code] }, status) : back(url, lang, body?.from, code);

  // honeypot — bot vyplní skryté pole; tváříme se, že je odesláno
  if (typeof body?.company === "string" && body.company.trim() !== "") return respond("ok");

  const code = await addEntry(env, request, { name: body?.name, place: body?.place, message: body?.message, lang });
  return respond(code, ENTRY_STATUS[code]);
}

const ENTRY_STATUS = { ok: 200, missing: 400, toomany: 429, busy: 429, unavailable: 503 };

// Zápis ke schválení: společný pro formulář výše i MCP server (src/mcp.js, via = "mcp").
// Vrací stav z STATES. Brzdy platí pro obě cesty stejně, na web jde zápis až po schválení z e-mailu.
export async function addEntry(env, request, { name, place, message, lang, via }) {
  name = clean(name, MAX.name, false);
  place = clean(place, MAX.place, false);
  message = clean(message, MAX.message, true);
  lang = pickLang(lang);
  if (!name || !message) return "missing";

  if (!env.KNIHA || !(env.RESEND_API_KEY || env.SEB)) return "unavailable";
  const db = env.KNIHA;

  const visitor = await visitorHash(db, today(), request, false);
  const [mine, recent] = await db.batch([
    db.prepare(`SELECT COUNT(*) AS n FROM entries WHERE visitor = ?1 AND created_at > datetime('now', '-1 day')`).bind(visitor),
    db.prepare(`SELECT COUNT(*) AS n FROM entries WHERE status = 'pending' AND created_at > datetime('now', '-1 hour')`),
  ]);
  if ((mine.results[0]?.n || 0) >= PER_VISITOR_DAY) return "toomany";
  if ((recent.results[0]?.n || 0) >= PENDING_HOUR) return "busy";

  const token = randomHex(32);
  const row = await db
    .prepare(
      `INSERT INTO entries (name, place, message, lang, mod_hash, visitor)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6) RETURNING id`
    )
    .bind(name, place || null, message, lang, await sha256(token), visitor)
    .first();

  try {
    const origin = new URL(request.url).origin;
    await sendModeration(env, { name, place, message, lang, via, link: `${origin}/api/kniha/moderace?t=${token}` });
  } catch (err) {
    // bez e-mailu by zápis nikdo neschválil — raději ho nenecháme viset
    console.log("kniha send error:", err && err.message);
    await db.prepare(`DELETE FROM entries WHERE id = ?1`).bind(row.id).run();
    return "unavailable";
  }
  return "ok";
}

// text pro návštěvníka podle stavu zápisu (MCP ho vrací agentovi)
export function entryText(lang, code) {
  return T[pickLang(lang)][code] || T[pickLang(lang)].invalid;
}

// nejnovější schválené zápisy (MCP nástroj read_guestbook); stejné údaje, jaké ukazuje web
export async function latestEntries(env, limit) {
  if (!env.KNIHA) return null;
  const { results } = await env.KNIHA.prepare(
    `SELECT name, place, message, lang, reply, created_at FROM entries
      WHERE status = 'published' ORDER BY id DESC LIMIT ?1`
  )
    .bind(limit)
    .all();
  return results.map((e) => ({
    name: e.name,
    place: e.place || null,
    message: e.message,
    lang: e.lang,
    date: utc(e.created_at).toISOString(),
    reply: e.reply || null,
  }));
}

// formulář bez JS: zpět na úvod nebo stránku knihy, výsledek ukáže Worker podle ?kniha=
function back(url, lang, from, code) {
  const page = from === "home" ? Object.keys(HOMES).find((p) => HOMES[p] === lang) : KNIHA_PAGES[lang];
  return Response.redirect(new URL(`${page}?kniha=${code}#chat`, url.origin), 303);
}

// jeden řádek bez řídicích znaků; vzkaz smí mít zalomení, ale nejvýš jeden prázdný řádek za sebou.
// Spojovače ZWJ/ZWNJ zůstávají, jinak by se rozpadla skládaná emoji (👩‍💻).
function clean(value, max, multiline) {
  let s = String(value ?? "").normalize("NFC").replace(/\r\n?/g, "\n");
  s = multiline ? s.replace(/[^\S\n]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n") : s.replace(/\s+/g, " ");
  return s.replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b\u200e\u200f\u2028\u2029\u202a-\u202e\u2066-\u2069]/g, "").trim().slice(0, max).trim();
}

async function sendModeration(env, { name, place, message, lang, via, link }) {
  const text =
    `Nový zápis v knize návštěv indigostudio.cz čeká na schválení.\n\n` +
    `Jméno:  ${name}\n` +
    (place ? `Odkud:  ${place}\n` : "") +
    `Jazyk:  ${LANG_NAMES[lang]}\n` +
    (via === "mcp" ? `Cesta:  MCP server (napsal AI asistent návštěvníka)\n` : "") +
    `\n` +
    `Vzkaz:\n${message}\n\n` +
    `Zveřejnit, odpovědět nebo smazat:\n${link}\n\n` +
    `—\nBez schválení se zápis na webu neukáže a po ${PENDING_DAYS} dnech se sám smaže.\n`;
  const subject = `Kniha návštěv${via === "mcp" ? " (MCP)" : ""} — ${name}`;
  await sendToTeam(env, { from: MAIL_FROM, subject, text, tag: "kniha" });
}

// ---------- Moderace (jen pro tým, odkaz z e-mailu) ----------

async function moderate(request, env, url) {
  let token = url.searchParams.get("t") || "";
  let action = "";
  let replyText = null;
  if (request.method === "POST") {
    const form = await request.formData().catch(() => null);
    token = String(form?.get("t") || "");
    action = String(form?.get("action") || "");
    replyText = clean(form?.get("reply"), MAX.reply, true);
  }
  if (!env.KNIHA || !/^[0-9a-f]{64}$/.test(token)) return modPage({ flash: "Odkaz je neplatný." }, 404);

  const db = env.KNIHA;
  const hash = await sha256(token);
  let flash = "";
  if (action === "publish" || action === "save") {
    await db
      .prepare(
        `UPDATE entries SET status = 'published', reply = ?2, published_at = COALESCE(published_at, datetime('now'))
          WHERE mod_hash = ?1`
      )
      .bind(hash, replyText || null)
      .run();
    flash = action === "publish" ? "Zápis je zveřejněný." : "Odpověď je uložená.";
  } else if (action === "hide") {
    // skrytý zápis se na rozdíl od neschváleného sám nemaže
    await db.prepare(`UPDATE entries SET status = 'hidden' WHERE mod_hash = ?1`).bind(hash).run();
    flash = "Zápis je skrytý, na webu se neukazuje.";
  } else if (action === "delete") {
    await db.prepare(`DELETE FROM entries WHERE mod_hash = ?1`).bind(hash).run();
    return modPage({ flash: "Zápis je smazaný." });
  }

  const entry = await db
    .prepare(`SELECT id, name, place, message, lang, status, reply, created_at FROM entries WHERE mod_hash = ?1`)
    .bind(hash)
    .first();
  if (!entry) return modPage({ flash: "Zápis už neexistuje." }, 404);
  return modPage({ entry, token, flash, origin: url.origin });
}

function modPage({ entry, token, flash, origin }, status = 200) {
  const e = entry;
  const published = e && e.status === "published";
  const label = { published: "Zveřejněno", hidden: "Skryto z webu", pending: "Čeká na schválení" };
  const body = e
    ? `<p class="badge ${published ? "pub" : ""}">${label[e.status] || esc(e.status)}</p>
      <article>
        <p class="head"><strong>${esc(e.name)}</strong>${e.place ? ` · ${esc(e.place)}` : ""} · ${esc(LANG_NAMES[e.lang] || e.lang)} · ${esc(e.created_at)} UTC</p>
        <p class="msg" lang="${e.lang}">${multiline(e.message)}</p>
      </article>
      <form method="post" action="/api/kniha/moderace">
        <input type="hidden" name="t" value="${token}">
        <label for="reply">Odpověď studia (nepovinná, ukáže se pod zápisem)</label>
        <textarea id="reply" name="reply" rows="4" maxlength="${MAX.reply}">${esc(e.reply || "")}</textarea>
        <div class="actions">
          ${published
            ? `<button name="action" value="save">Uložit odpověď</button><button class="ghost" name="action" value="hide">Skrýt z webu</button>`
            : `<button name="action" value="publish">Zveřejnit</button>`}
          <button class="danger" name="action" value="delete" formnovalidate>Smazat</button>
        </div>
      </form>
      <p class="foot"><a href="${origin}${KNIHA_PAGES[e.lang] || KNIHA_PAGES.cs}">Kniha návštěv na webu</a></p>`
    : "";
  const html = `<!DOCTYPE html>
<html lang="cs"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>Kniha návštěv — moderace</title>
<style>
  :root { color-scheme: light dark; --accent: #2a018a; --fg: #0c0d16; --muted: #524f63; --bg: #fff; --surface: #f7f6fb; --border: rgba(12,13,22,.14); }
  @media (prefers-color-scheme: dark) { :root { --accent: #b899ff; --fg: #f1eff7; --muted: #aaa7b9; --bg: #0e0c16; --surface: #16131f; --border: rgba(255,255,255,.14); } }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 2rem 1.25rem; background: var(--bg); color: var(--fg); font: 16px/1.55 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
  main { max-width: 640px; margin: 0 auto; }
  h1 { font-size: 1.3rem; margin: 0 0 1rem; }
  .flash { padding: .7rem .9rem; border-radius: 6px; background: var(--surface); border: 1px solid var(--accent); margin-bottom: 1rem; }
  .badge { display: inline-block; font-size: .8rem; font-weight: 600; padding: .15rem .55rem; border-radius: 4px; background: var(--surface); border: 1px solid var(--border); margin: 0 0 .8rem; }
  .badge.pub { color: var(--accent); border-color: var(--accent); }
  article { padding: 1rem 1.1rem; border: 1px solid var(--border); border-radius: 8px; background: var(--surface); }
  .head { margin: 0 0 .5rem; color: var(--muted); font-size: .9rem; }
  .head strong { color: var(--fg); }
  .msg { margin: 0; white-space: normal; overflow-wrap: anywhere; }
  label { display: block; margin: 1.2rem 0 .35rem; font-size: .9rem; color: var(--muted); }
  textarea { width: 100%; font: inherit; color: inherit; background: var(--bg); border: 1px solid var(--border); border-radius: 6px; padding: .6rem .7rem; }
  .actions { display: flex; flex-wrap: wrap; gap: .5rem; margin-top: .8rem; }
  button { font: inherit; font-weight: 600; padding: .55rem 1rem; border-radius: 6px; border: 1px solid var(--accent); background: var(--accent); color: var(--bg); cursor: pointer; }
  button.ghost { background: none; color: var(--accent); }
  button.danger { background: none; color: #e5484d; border-color: #e5484d; margin-left: auto; }
  .foot { margin-top: 1.5rem; font-size: .9rem; } .foot a { color: var(--accent); }
</style></head>
<body><main>
  <h1>Kniha návštěv — moderace</h1>
  ${flash ? `<p class="flash" role="status">${esc(flash)}</p>` : ""}
  ${body}
</main></body></html>`;
  return new Response(html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
      // odkaz nese tajný token — nikam ho neposílat
      "Referrer-Policy": "no-referrer",
      "X-Frame-Options": "DENY",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

// ---------- Počítadlo ----------

// Které stránky dostávají data knihy (úvod = počítadlo + poslední zápisy, kniha = vše).
export function knihaView(pathname) {
  if (pathname in HOMES) return "home";
  if (Object.values(KNIHA_PAGES).includes(pathname)) return "book";
  return null;
}

// Započte návštěvníka dne (ostatní stránky webu, běží na pozadí přes waitUntil).
export async function countVisit(env, request) {
  if (!env.KNIHA) return;
  try {
    const day = today();
    const hash = await visitorHash(env.KNIHA, day, request, true);
    await env.KNIHA.prepare(`INSERT OR IGNORE INTO visitors (day, hash) VALUES (?1, ?2)`).bind(day, hash).run();
  } catch (err) {
    console.log("pocitadlo:", err && err.message);
  }
}

// Data pro stránku: případně započíst návštěvu, pak součty a zápisy — vše jedním dotazem do D1.
export function loadKniha(env, ctx, request, url, view, countable) {
  if (!env.KNIHA) return Promise.resolve(null);
  const work = (async () => {
    const db = env.KNIHA;
    const day = today();
    const page = view === "book" ? Math.min(Math.max(parseInt(url.searchParams.get("strana"), 10) || 1, 1), 1000) : 1;
    const limit = view === "book" ? PAGE_ENTRIES : HOME_ENTRIES;
    const stmts = [];
    if (countable) {
      const hash = await visitorHash(db, day, request, true);
      stmts.push(db.prepare(`INSERT OR IGNORE INTO visitors (day, hash) VALUES (?1, ?2)`).bind(day, hash));
    }
    stmts.push(
      db
        .prepare(
          `SELECT COALESCE(SUM(count), 0) AS total, MIN(day) AS since,
                  COALESCE(SUM(CASE WHEN day = ?1 THEN count END), 0) AS today
             FROM visits`
        )
        .bind(day),
      db
        .prepare(
          `SELECT name, place, message, lang, reply, created_at, published_at FROM entries
            WHERE status = 'published' ORDER BY id DESC LIMIT ?1 OFFSET ?2`
        )
        // o jeden víc, ať víme, jestli existuje další strana
        .bind(limit + 1, (page - 1) * limit)
    );
    const results = await db.batch(stmts);
    const stats = results[results.length - 2].results[0];
    const rows = results[results.length - 1].results;
    return { stats, entries: rows.slice(0, limit), more: rows.length > limit, page };
  })();
  // započtení návštěvy doběhne, i kdyby stránka odešla bez dat
  ctx.waitUntil(work.catch(() => {}));
  // pomalá nebo nedostupná databáze stránku nezdrží — ukáže se statická záloha
  const timeout = new Promise((resolve) => setTimeout(() => resolve(null), DB_TIMEOUT));
  return Promise.race([work.catch((err) => (console.log("kniha load:", err && err.message), null)), timeout]);
}

// Vloží data do stránky. Prvky se značkou data-kniha určuje HTML stránky; bez dat zůstanou beze změny.
export function knihaRewriter(dataPromise, lang, view, url) {
  const t = T[lang];
  const num = new Intl.NumberFormat(t.locale);
  const state = url.searchParams.get("kniha");
  // ?okno=1: kniha v samostatném menším okně (otevírá ho „Celá historie" z úvodu) — jen chat přes celé okno
  const okno = view === "book" && url.searchParams.has("okno");
  const fill = (render) => ({
    async element(el) {
      const data = await dataPromise;
      if (data) render(el, data);
    },
  });
  const rw = new HTMLRewriter();
  if (okno) {
    rw.on("html", { element: (el) => el.setAttribute("class", `${el.getAttribute("class") || ""} okno`.trim()) })
      .on("title", { element: (el) => el.setInnerContent(`${ROOMS[lang]} — Indigo Studio`) })
      .on("head", { element: (el) => el.append('<meta name="robots" content="noindex">', { html: true }) })
      // odkaz na vysvětlení počítadla vede mimo okno
      .on(".counter-note a", { element: (el) => el.setAttribute("target", "_blank") });
  }
  return rw
    .on("[data-kniha-show]", fill((el) => el.removeAttribute("hidden")))
    .on('[data-kniha="counter"]', fill((el, d) => el.setInnerContent(odometer(d.stats.total, num), { html: true })))
    .on('[data-kniha="today"]', fill((el, d) => el.setInnerContent(num.format(d.stats.today))))
    .on('[data-kniha="since"]', fill((el, d) => d.stats.since && el.setInnerContent(formatDay(`${d.stats.since}T12:00:00Z`, t))))
    .on('[data-kniha="log"]', fill((el, d) => el.setInnerContent(logHtml(d, t, lang, view, num, okno), { html: true })))
    .on('[data-kniha="nicks"]', fill((el, d) => el.setInnerContent(nicksHtml(d.entries), { html: true })))
    .on('[data-kniha="msg"]', {
      // výsledek formuláře bez JS (303 z /api/kniha)
      element(el) {
        if (!STATES.includes(state)) return;
        el.setInnerContent(t[state]);
        el.setAttribute("class", `${el.getAttribute("class") || ""} ${state === "ok" ? "ok" : "err"}`.trim());
      },
    });
}

// klasické počítadlo jako válečky: číslice se dotočí na svou hodnotu, úvodní nuly jsou tlumené
function odometer(total, num) {
  const digits = String(Math.max(0, total | 0)).padStart(6, "0");
  const firstReal = digits.search(/[1-9]/);
  const cells = [...digits]
    .map((d, i) => {
      const cls = ["d"];
      if (firstReal === -1 || i < firstReal) cls.push("z");
      if (i > 0 && (digits.length - i) % 3 === 0) cls.push("g");
      return `<span class="${cls.join(" ")}" style="--v:${d};--i:${i}"></span>`;
    })
    .join("");
  // čtečka přečte viditelný popisek nad počítadlem a pak jen číslo
  return `<span class="odo-digits" aria-hidden="true">${cells}</span><span class="vh">${esc(num.format(total))}</span>`;
}

// Log jako v IRC: čas, <přezdívka>, zpráva; odpověď studia píše @indg.cz hned pod zprávou,
// den odděluje řádek s datem a dole je váš příchod do místnosti. Log má flex-direction: column-reverse
// (drží se dole jako chat i bez JS), proto je v HTML nejnovější řádek první.
function logHtml({ entries, stats, page, more }, t, lang, view, num, okno) {
  const out = [];
  const base = KNIHA_PAGES[lang];
  // odkazy na další strany zůstanou v režimu okna
  const link = (p) => {
    const q = [p > 1 ? `strana=${p}` : "", okno ? "okno=1" : ""].filter(Boolean).join("&");
    return `${base}${q ? `?${q}` : ""}#chat`;
  };
  if (page > 1) {
    out.push(`<li class="line more"><a href="${link(page - 1)}">${esc(t.newer)}</a></li>`);
  } else {
    out.push(sysLine("join", new Date(), t.join(ROOMS[lang], stats.total ? num.format(stats.total) : ""), t, "→"));
  }
  if (!entries.length) out.push(sysLine("empty", null, t.empty, t, "*"));
  entries.forEach((e, i) => {
    const when = utc(e.created_at);
    const other = e.lang !== lang ? ` lang="${e.lang}"` : "";
    if (e.reply) {
      const at = e.published_at ? utc(e.published_at) : when;
      out.push(
        `<li class="line msg op">${timeTag(at, t)}<span class="nick"><span>@${OP}</span></span>` +
          `<span class="text"${other}>${multiline(e.reply)}</span></li>`
      );
    }
    const where = e.place ? ` title="${esc(e.place)}"` : "";
    out.push(
      `<li class="line msg">${timeTag(when, t)}<span class="nick" style="--h:${hue(e.name)}"${where}><span>${esc(e.name)}</span></span>` +
        `<span class="text"${other}>${multiline(e.message)}</span></li>`
    );
    // nový den nad první zprávou dne (v HTML za ní)
    const next = entries[i + 1];
    if (!next || dayKey(utc(next.created_at)) !== dayKey(when)) {
      out.push(`<li class="line day" role="separator"><span>${esc(formatDayLong(when, t))}</span></li>`);
    }
  });
  if (view === "book" && more) {
    out.push(`<li class="line more"><a href="${link(page + 1)}">${esc(t.older)}</a></li>`);
  }
  return out.join("");
}

function sysLine(kind, when, text, t, mark) {
  const time = when ? timeTag(when, t) : `<span class="time"></span>`;
  return `<li class="line sys ${kind}">${time}<span class="nick"><span>${mark}</span></span><span class="text">${esc(text)}</span></li>`;
}

// Lidé v místnosti: operátor a autoři zobrazených zpráv (bez opakování)
function nicksHtml(entries) {
  const seen = new Set();
  const nicks = [`<li class="op">@${OP}</li>`];
  for (const e of entries) {
    const key = e.name.toLocaleLowerCase();
    if (seen.has(key) || seen.size >= 12) continue;
    seen.add(key);
    nicks.push(`<li style="--h:${hue(e.name)}">${esc(e.name)}</li>`);
  }
  return nicks.join("");
}

// barva přezdívky odvozená ze jména (stejný výpočet má public/kniha.js pro čerstvě odeslanou zprávu)
function hue(name) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return h % 360;
}

const utc = (sqlTime) => new Date(`${sqlTime.replace(" ", "T")}Z`);
const dayKey = (date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Prague" }).format(date);

function timeTag(date, t) {
  const hm = new Intl.DateTimeFormat(t.locale, { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Europe/Prague" }).format(date);
  return `<time class="time" datetime="${date.toISOString()}" title="${esc(formatDay(date, t))}">${hm}</time>`;
}

function formatDay(value, t) {
  return new Intl.DateTimeFormat(t.locale, { dateStyle: "medium", timeZone: "Europe/Prague" }).format(new Date(value));
}

function formatDayLong(value, t) {
  return new Intl.DateTimeFormat(t.locale, { dateStyle: "full", timeZone: "Europe/Prague" }).format(new Date(value));
}


// ---------- Otisk návštěvníka ----------

// dnešní datum v pražském čase, YYYY-MM-DD
export function today() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Prague" }).format(new Date());
}

// Sůl dne: první požadavek nového dne ji vytvoří a uklidí včerejšek. V izolátu se drží v paměti.
let saltCache = null;
async function daySalt(db, day) {
  if (saltCache && saltCache.day === day) return saltCache.salt;
  const fresh = randomHex(16);
  const [, selected] = await db.batch([
    db.prepare(`INSERT OR IGNORE INTO salts (day, salt) VALUES (?1, ?2)`).bind(day, fresh),
    db.prepare(`SELECT salt FROM salts WHERE day = ?1`).bind(day),
  ]);
  const salt = selected.results[0]?.salt || fresh;
  saltCache = { day, salt };
  if (salt === fresh) {
    // po smazání soli už ze starých otisků nejde nic zjistit; neschválené staré zápisy pryč
    await db.batch([
      db.prepare(`DELETE FROM salts WHERE day < ?1`).bind(day),
      db.prepare(`DELETE FROM visitors WHERE day < ?1`).bind(day),
      db.prepare(`UPDATE entries SET visitor = NULL WHERE visitor IS NOT NULL AND created_at < datetime('now', '-2 days')`),
      db.prepare(`DELETE FROM entries WHERE status = 'pending' AND created_at < datetime('now', ?1)`).bind(`-${PENDING_DAYS} days`),
    ]);
  }
  return salt;
}

// withAgent: počítadlo rozlišuje i prohlížeč (víc lidí za jednou IP), brzda zápisů jen připojení
export async function visitorHash(db, day, request, withAgent) {
  const salt = await daySalt(db, day);
  const ip = request.headers.get("CF-Connecting-IP") || "";
  const agent = withAgent ? request.headers.get("User-Agent") || "" : "";
  return (await sha256(`${salt}|${ip}|${agent}`)).slice(0, 32);
}

// ---------- Pomocné ----------

export function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

function multiline(s) {
  return esc(s).replace(/\n/g, "<br>");
}

export function randomHex(bytes) {
  return [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function sha256(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
