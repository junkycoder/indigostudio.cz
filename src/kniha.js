// Kniha návštěv a počítadlo návštěvníků (D1 indigostudio-kniha, binding KNIHA).
//
//   POST /api/kniha              { name, place, message, lang, company(honeypot) } → zápis čeká na schválení
//                                a na info@ odejde e-mail s odkazem na moderaci. Bez JS jde o obyčejný
//                                formulář: odpovědí je 303 zpět na stránku knihy s ?kniha=<stav>#zapsat.
//   GET  /api/kniha/moderace?t=  stránka pro tým: náhled zápisu, odpověď, Zveřejnit / Uložit / Smazat
//   POST /api/kniha/moderace     provede akci; GET nic nemění, poštovní skenery odkazy z e-mailů otevírají
//
// Počítadlo: unikátní návštěvníci za den napříč celým webem (jen skutečné otevření stránky v prohlížeči,
// bez robotů a přednačítání). Bez cookies a bez ukládání IP: otisk = sha256(denní sůl + IP + prohlížeč),
// sůl i otisky se další den mažou. Číslo i zápisy vkládá Worker do HTML (HTMLRewriter), takže úvod
// a stránka knihy fungují i bez JavaScriptu; bez databáze zůstane statická záloha ze stránky.

export const KNIHA_PAGES = { cs: "/kniha-navstev", en: "/en/guestbook", vi: "/vi/guestbook" };
const HOMES = { "/": "cs", "/en/": "en", "/vi/": "vi" };
const LANGS = ["cs", "en", "vi"];

const MAIL_FROM = "kniha@indigostudio.cz";
const MAIL_TO = "info@indigostudio.cz";
const MAX = { name: 60, place: 60, message: 1000, reply: 1000 };
const HOME_ENTRIES = 2;
const PAGE_ENTRIES = 20;
const PER_VISITOR_DAY = 3; // zápisů z jednoho připojení za den
const PENDING_HOUR = 20; // neschválených zápisů za hodinu celkem (brzda proti zahlcení schránky)
const PENDING_DAYS = 30; // neschválené zápisy se pak samy smažou
const DB_TIMEOUT = 1500; // stránka nikdy nečeká na databázi déle

// texty pro návštěvníky podle jazyka stránky
const T = {
  cs: {
    locale: "cs-CZ",
    date: { day: "numeric", month: "numeric", year: "numeric" },
    ok: "Děkujeme. Zápis zveřejníme po schválení, obvykle ještě týž den.",
    missing: "Vyplňte prosím jméno a vzkaz.",
    invalid: "Neplatný požadavek.",
    toomany: "Z vašeho připojení dnes už přišlo zápisů dost. Zkuste to prosím zítra.",
    busy: "Kniha je teď zahlcená. Zkuste to prosím za hodinu.",
    unavailable: "Zápis teď nejde uložit. Napište nám prosím na info@indigostudio.cz.",
    reply: "Odpověď Indigo Studia",
    empty: "Zatím tu nikdo není. Zapište se jako první.",
    newer: "Novější zápisy",
    older: "Starší zápisy",
    visitor: (n) => `Jste návštěvník číslo ${n}`,
  },
  en: {
    locale: "en-US",
    date: { month: "short", day: "numeric", year: "numeric" },
    ok: "Thank you. We will publish your entry once it is approved, usually the same day.",
    missing: "Please fill in your name and message.",
    invalid: "Invalid request.",
    toomany: "Enough entries have come from your connection today. Please try again tomorrow.",
    busy: "The guestbook is busy right now. Please try again in an hour.",
    unavailable: "Your entry cannot be saved right now. Please write to info@indigostudio.cz.",
    reply: "Reply from Indigo Studio",
    empty: "No entries yet. Be the first to sign.",
    newer: "Newer entries",
    older: "Older entries",
    visitor: (n) => `You are visitor number ${n}`,
  },
  vi: {
    locale: "vi-VN",
    date: { day: "2-digit", month: "2-digit", year: "numeric" },
    ok: "Cảm ơn Quý khách. Chúng tôi sẽ đăng lời nhắn sau khi duyệt, thường ngay trong ngày.",
    missing: "Vui lòng điền tên và lời nhắn.",
    invalid: "Yêu cầu không hợp lệ.",
    toomany: "Hôm nay đã có đủ lời nhắn từ kết nối của Quý khách. Vui lòng thử lại vào ngày mai.",
    busy: "Sổ lưu bút đang quá tải. Vui lòng thử lại sau một giờ.",
    unavailable: "Hiện không thể lưu lời nhắn. Vui lòng viết thư tới info@indigostudio.cz.",
    reply: "Trả lời từ Indigo Studio",
    empty: "Chưa có lời nhắn nào. Quý khách hãy là người đầu tiên.",
    newer: "Lời nhắn mới hơn",
    older: "Lời nhắn cũ hơn",
    visitor: (n) => `Quý khách là vị khách thứ ${n}`,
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
    return isJson ? json({ error: T.cs.invalid }, 400) : back(url, "cs", "invalid");
  }
  const lang = pickLang(body?.lang);
  const t = T[lang];
  const respond = (code, status = 200) =>
    isJson ? json(code === "ok" ? { ok: true, message: t.ok } : { error: t[code] }, status) : back(url, lang, code);

  // honeypot — bot vyplní skryté pole; tváříme se, že je odesláno
  if (typeof body?.company === "string" && body.company.trim() !== "") return respond("ok");

  const name = clean(body?.name, MAX.name, false);
  const place = clean(body?.place, MAX.place, false);
  const message = clean(body?.message, MAX.message, true);
  if (!name || !message) return respond("missing", 400);

  if (!env.KNIHA || !env.RESEND_API_KEY) return respond("unavailable", 503);
  const db = env.KNIHA;

  const visitor = await visitorHash(db, today(), request, false);
  const [mine, recent] = await db.batch([
    db.prepare(`SELECT COUNT(*) AS n FROM entries WHERE visitor = ?1 AND created_at > datetime('now', '-1 day')`).bind(visitor),
    db.prepare(`SELECT COUNT(*) AS n FROM entries WHERE status = 'pending' AND created_at > datetime('now', '-1 hour')`),
  ]);
  if ((mine.results[0]?.n || 0) >= PER_VISITOR_DAY) return respond("toomany", 429);
  if ((recent.results[0]?.n || 0) >= PENDING_HOUR) return respond("busy", 429);

  const token = randomHex(32);
  const row = await db
    .prepare(
      `INSERT INTO entries (name, place, message, lang, mod_hash, visitor)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6) RETURNING id`
    )
    .bind(name, place || null, message, lang, await sha256(token), visitor)
    .first();

  try {
    await sendModeration(env, { name, place, message, lang, link: `${url.origin}/api/kniha/moderace?t=${token}` });
  } catch (err) {
    // bez e-mailu by zápis nikdo neschválil — raději ho nenecháme viset
    console.log("kniha send error:", err && err.message);
    await db.prepare(`DELETE FROM entries WHERE id = ?1`).bind(row.id).run();
    return respond("unavailable", 502);
  }
  return respond("ok");
}

// formulář bez JS: zpět na stránku knihy, výsledek ukáže Worker podle ?kniha=
function back(url, lang, code) {
  return Response.redirect(new URL(`${KNIHA_PAGES[lang]}?kniha=${code}#zapsat`, url.origin), 303);
}

// jeden řádek bez řídicích znaků; vzkaz smí mít zalomení, ale nejvýš jeden prázdný řádek za sebou
function clean(value, max, multiline) {
  let s = String(value ?? "").normalize("NFC").replace(/\r\n?/g, "\n");
  s = multiline ? s.replace(/[^\S\n]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n") : s.replace(/\s+/g, " ");
  return s.replace(/[\u0000-\u0009\u000b-\u001f\u007f​-‏‪-‮⁦-⁩]/g, "").trim().slice(0, max).trim();
}

async function sendModeration(env, { name, place, message, lang, link }) {
  const text =
    `Nový zápis v knize návštěv indigostudio.cz čeká na schválení.\n\n` +
    `Jméno:  ${name}\n` +
    (place ? `Odkud:  ${place}\n` : "") +
    `Jazyk:  ${LANG_NAMES[lang]}\n\n` +
    `Vzkaz:\n${message}\n\n` +
    `Zveřejnit, odpovědět nebo smazat:\n${link}\n\n` +
    `—\nBez schválení se zápis na webu neukáže a po ${PENDING_DAYS} dnech se sám smaže.\n`;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: `Indigo Studio <${MAIL_FROM}>`,
      to: [MAIL_TO],
      subject: `Kniha návštěv — ${name}`,
      text,
    }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Resend ${res.status}: ${detail.slice(0, 300)}`);
  }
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
          `SELECT name, place, message, lang, reply, created_at FROM entries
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
  const fill = (render) => ({
    async element(el) {
      const data = await dataPromise;
      if (data) render(el, data);
    },
  });
  return new HTMLRewriter()
    .on("[data-kniha-show]", fill((el) => el.removeAttribute("hidden")))
    .on('[data-kniha="counter"]', fill((el, d) => el.setInnerContent(odometer(d.stats.total, num, t), { html: true })))
    .on('[data-kniha="today"]', fill((el, d) => el.setInnerContent(num.format(d.stats.today))))
    .on('[data-kniha="since"]', fill((el, d) => d.stats.since && el.setInnerContent(formatDate(`${d.stats.since}T12:00:00Z`, t))))
    .on('[data-kniha="entries"]', fill((el, d) => el.setInnerContent(entriesHtml(d.entries, t, lang), { html: true })))
    .on('[data-kniha="pager"]', fill((el, d) => el.setInnerContent(view === "book" ? pagerHtml(d, t, lang) : "", { html: true })))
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
function odometer(total, num, t) {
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
  return `<span class="odo-digits" aria-hidden="true">${cells}</span><span class="vh">${esc(t.visitor(num.format(total)))}</span>`;
}

function entriesHtml(entries, t, lang) {
  if (!entries.length) return `<li class="entry-empty">${esc(t.empty)}</li>`;
  return entries
    .map((e) => {
      const when = new Date(`${e.created_at.replace(" ", "T")}Z`);
      const place = e.place ? `<span class="entry-place">${esc(e.place)}</span>` : "";
      const other = e.lang !== lang ? ` lang="${e.lang}"` : "";
      const reply = e.reply
        ? `<div class="entry-reply"><p class="entry-reply-by">${esc(t.reply)}</p><p${other}>${multiline(e.reply)}</p></div>`
        : "";
      return (
        `<li class="entry"><p class="entry-head"><strong class="entry-name">${esc(e.name)}</strong>${place}` +
        `<time datetime="${when.toISOString()}">${esc(formatDate(when, t))}</time></p>` +
        `<p class="entry-text"${other}>${multiline(e.message)}</p>${reply}</li>`
      );
    })
    .join("");
}

function pagerHtml({ page, more }, t, lang) {
  const base = KNIHA_PAGES[lang];
  const link = (p) => (p === 1 ? `${base}#zapisy` : `${base}?strana=${p}#zapisy`);
  const parts = [];
  if (page > 1) parts.push(`<a class="pager-newer" href="${link(page - 1)}">${esc(t.newer)}</a>`);
  if (more) parts.push(`<a class="pager-older" href="${link(page + 1)}">${esc(t.older)}</a>`);
  return parts.join("");
}

function formatDate(value, t) {
  return new Intl.DateTimeFormat(t.locale, { ...t.date, timeZone: "Europe/Prague" }).format(new Date(value));
}

// ---------- Otisk návštěvníka ----------

// dnešní datum v pražském čase, YYYY-MM-DD
function today() {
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
async function visitorHash(db, day, request, withAgent) {
  const salt = await daySalt(db, day);
  const ip = request.headers.get("CF-Connecting-IP") || "";
  const agent = withAgent ? request.headers.get("User-Agent") || "" : "";
  return (await sha256(`${salt}|${ip}|${agent}`)).slice(0, 32);
}

// ---------- Pomocné ----------

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

function multiline(s) {
  return esc(s).replace(/\n/g, "<br>");
}

function randomHex(bytes) {
  return [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function sha256(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
