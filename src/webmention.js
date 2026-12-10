// Ohlasy z jiných webů pod články (Webmention, https://www.w3.org/TR/webmention/).
// D1 indigostudio-kniha (binding KNIHA), tabulky mentions a mention_hits (migrations/kniha/0003_ohlasy.sql).
//
//   POST /api/webmention               source, target (application/x-www-form-urlencoded) → 202, ověření na pozadí.
//                                      Ruční formulář pod článkem posílá navíc form=1: ověří se hned
//                                      a odpovědí je 303 zpět na článek s ?ohlas=<stav>#ohlasy.
//   GET  /api/webmention/moderace?t=   stránka pro tým: náhled ohlasu, Zveřejnit / Skrýt / Smazat
//   POST /api/webmention/moderace      provede akci; GET nic nemění, poštovní skenery odkazy z e-mailů otevírají
//
// Ověření: stáhne zdrojovou stránku (5 s, 1 MB), najde v ní odkaz na náš článek a z mikroformátů
// (h-entry, h-card) nebo meta značek vytáhne autora, titulek, datum a úryvek. Ukládá se jen prostý text
// z veřejné stránky, žádná IP ani obrázky. Na web jde ohlas až po schválení odkazem z e-mailu na info@.
// Když zdroj zmizí (404, 410) nebo odkaz odstraní a pošle oznámení znovu, ohlas se skryje.
//
// Stránka článku má prázdný <section data-ohlasy="<česká adresa>">, obsah do něj vkládá Worker
// (ohlasyRewriter): seznam, počty lajků a sdílení, formulář a vysvětlení. Funguje bez JavaScriptu.

import { sendToTeam } from "./mail.js";
import { esc, randomHex, sha256, today, visitorHash } from "./kniha.js";

export const WEBMENTION_ENDPOINT = "https://indigostudio.cz/api/webmention";
const SITE = "https://indigostudio.cz";
// zdroje z vlastního webu nejsou ohlasy (indg.cz jen přesměrovává sem)
const OWN_HOSTS = new Set(["indigostudio.cz", "www.indigostudio.cz", "indg.cz", "www.indg.cz"]);

const MAIL_FROM = "ohlasy@indigostudio.cz";
const FETCH_TIMEOUT = 5000; // doporučení specifikace
const MAX_BYTES = 1024 * 1024;
const MAX_URL = 2000;
const MAX = { title: 200, author: 100, excerpt: 280 };
const PER_SENDER_DAY = 30; // oznámení z jednoho připojení za den (každé = stažení cizí stránky)
const PENDING_HOUR = 20; // neschválených ohlasů za hodinu (brzda proti zahlcení schránky)
const PENDING_DAYS = 30; // neschválené ohlasy se pak samy smažou
const LIST_MAX = 30;
const DB_TIMEOUT = 1500; // stránka nikdy nečeká na databázi déle

// texty pro čtenáře podle jazyka stránky (HTML, &nbsp; za krátkými slovy)
const T = {
  cs: {
    locale: "cs-CZ",
    title: "Ohlasy z&nbsp;jiných webů",
    empty: "Zatím tu žádné ohlasy nejsou.",
    kinds: { reply: "odpověď", mention: "zmínka", bookmark: "záložka" },
    likes: "Líbí se",
    reposts: "Sdílení",
    label: "Napsali jste o&nbsp;článku na&nbsp;svém webu? Vložte adresu stránky, po&nbsp;kontrole ji přidáme.",
    send: "Odeslat",
    how: "Jak ohlasy fungují",
    howText:
      'Ohlasy přicházejí přes otevřený standard <a href="https://www.w3.org/TR/webmention/">Webmention</a> nebo tímto formulářem. ' +
      "Ukládáme jen to, co je na&nbsp;vaší veřejné stránce: adresu, jméno autora, titulek a&nbsp;krátký úryvek. Zveřejníme je až po&nbsp;schválení. " +
      "Když stránku smažete nebo z&nbsp;ní odkaz odstraníte, pošlete nám ji znovu a&nbsp;ohlas zmizí. O&nbsp;odebrání můžete požádat i&nbsp;na&nbsp;info@indigostudio.cz. " +
      `Adresa pro oznámení: <code>${WEBMENTION_ENDPOINT}</code>`,
    states: {
      ok: "Děkujeme. Odkaz jsme našli, ohlas se&nbsp;ukáže po&nbsp;schválení.",
      exists: "Tento ohlas už u&nbsp;článku je.",
      nolink: "Na&nbsp;stránce jsme nenašli odkaz na&nbsp;tento článek. Zkontrolujte prosím adresu.",
      unreachable: "Stránku se&nbsp;nepodařilo načíst. Zkontrolujte prosím adresu.",
      invalid: "Zadejte prosím celou adresu stránky, začínající https://.",
      self: "Tady čekáme odkazy z&nbsp;jiných webů než indigostudio.cz.",
      toomany: "Z&nbsp;vašeho připojení dnes přišlo odkazů dost. Zkuste to prosím zítra.",
      busy: "Ohlasů teď přišlo hodně najednou. Zkuste to prosím za&nbsp;hodinu.",
      unavailable: "Ohlas teď nejde uložit. Napište nám prosím na&nbsp;info@indigostudio.cz.",
    },
  },
  en: {
    locale: "en-US",
    title: "Mentions from other sites",
    empty: "No mentions yet.",
    kinds: { reply: "reply", mention: "mention", bookmark: "bookmark" },
    likes: "Likes",
    reposts: "Reposts",
    label: "Have you written about this article on your site? Enter the page address and we will add it after a check.",
    send: "Send",
    how: "How mentions work",
    howText:
      'Mentions arrive through the open <a href="https://www.w3.org/TR/webmention/">Webmention</a> standard or through this form. ' +
      "We store only what is on your public page: its address, the author’s name, the title and a short excerpt. We publish them after approval. " +
      "If you delete the page or remove the link, send it to us again and the mention will disappear. You can also ask for removal at info@indigostudio.cz. " +
      `Endpoint: <code>${WEBMENTION_ENDPOINT}</code>`,
    states: {
      ok: "Thank you. We found the link, and the mention will appear after approval.",
      exists: "This mention is already listed.",
      nolink: "We could not find a link to this article on that page. Please check the address.",
      unreachable: "We could not load that page. Please check the address.",
      invalid: "Please enter the full page address, starting with https://.",
      self: "We are looking for links from sites other than indigostudio.cz.",
      toomany: "Enough links have come from your connection today. Please try again tomorrow.",
      busy: "Many mentions have arrived at once. Please try again in an hour.",
      unavailable: "The mention cannot be saved right now. Please write to info@indigostudio.cz.",
    },
  },
  vi: {
    locale: "vi-VN",
    title: "Phản hồi từ các trang web khác",
    empty: "Chưa có phản hồi nào.",
    kinds: { reply: "trả lời", mention: "nhắc đến", bookmark: "đánh dấu" },
    likes: "Lượt thích",
    reposts: "Lượt chia sẻ",
    label: "Quý khách đã viết về bài viết này trên trang web của mình? Vui lòng nhập địa chỉ trang, chúng tôi sẽ thêm sau khi kiểm tra.",
    send: "Gửi",
    how: "Phản hồi hoạt động như thế nào",
    howText:
      'Phản hồi đến qua tiêu chuẩn mở <a href="https://www.w3.org/TR/webmention/">Webmention</a> hoặc qua biểu mẫu này. ' +
      "Chúng tôi chỉ lưu những gì có trên trang công khai của Quý khách: địa chỉ, tên tác giả, tiêu đề và một đoạn trích ngắn. Chúng tôi đăng sau khi duyệt. " +
      "Nếu Quý khách xóa trang hoặc gỡ liên kết, vui lòng gửi lại địa chỉ cho chúng tôi và phản hồi sẽ biến mất. Quý khách cũng có thể yêu cầu gỡ bỏ qua info@indigostudio.cz. " +
      `Địa chỉ nhận thông báo: <code>${WEBMENTION_ENDPOINT}</code>`,
    states: {
      ok: "Cảm ơn Quý khách. Chúng tôi đã tìm thấy liên kết, phản hồi sẽ hiển thị sau khi được duyệt.",
      exists: "Phản hồi này đã có trong danh sách.",
      nolink: "Chúng tôi không tìm thấy liên kết đến bài viết này trên trang đó. Vui lòng kiểm tra lại địa chỉ.",
      unreachable: "Chúng tôi không tải được trang đó. Vui lòng kiểm tra lại địa chỉ.",
      invalid: "Vui lòng nhập đầy đủ địa chỉ trang, bắt đầu bằng https://.",
      self: "Chúng tôi chỉ nhận liên kết từ các trang web khác ngoài indigostudio.cz.",
      toomany: "Hôm nay đã có đủ liên kết từ kết nối của Quý khách. Vui lòng thử lại vào ngày mai.",
      busy: "Hiện có nhiều phản hồi cùng lúc. Vui lòng thử lại sau một giờ.",
      unavailable: "Hiện không thể lưu phản hồi. Vui lòng viết thư tới info@indigostudio.cz.",
    },
  },
};
// odpovědi pro odesílatele podle specifikace (strojové, anglicky)
const PROTOCOL = {
  invalid: [400, "Bad Request: source and target must be different http(s) URLs."],
  self: [400, "Bad Request: source is on indigostudio.cz."],
  target: [400, "Bad Request: target is not an indigostudio.cz article that accepts Webmentions."],
  toomany: [429, "Too Many Requests: try again tomorrow."],
  busy: [429, "Too Many Requests: try again in an hour."],
  unavailable: [503, "Service Unavailable."],
};
const KIND_NAMES = { reply: "odpověď", mention: "zmínka", bookmark: "záložka", like: "líbí se", repost: "sdílení" };
const LANG_OF = (pathname) => (pathname.startsWith("/en/") ? "en" : pathname.startsWith("/vi/") ? "vi" : "cs");

// ---------- API ----------

// articleOf(pathname) → česká adresa článku bez lomítka, nebo null (mapu drží src/worker.js z PAGES a ARTICLES)
export async function handleWebmention(request, env, url, ctx, articleOf) {
  if (url.pathname === "/api/webmention") {
    if (request.method !== "POST") {
      return new Response("Webmention endpoint of indigostudio.cz. Send a POST with source and target.\n", {
        status: 405,
        headers: { Allow: "POST", "Content-Type": "text/plain; charset=utf-8" },
      });
    }
    return receive(request, env, url, ctx, articleOf);
  }
  if (url.pathname === "/api/webmention/moderace") {
    if (request.method === "GET" || request.method === "POST") return moderate(request, env, url);
    return new Response("Method Not Allowed", { status: 405 });
  }
  return new Response("Not Found", { status: 404 });
}

async function receive(request, env, url, ctx, articleOf) {
  let body;
  try {
    body = Object.fromEntries(await request.formData());
  } catch {
    body = {};
  }
  const isForm = body.form === "1";
  const target = parseTarget(body.target, articleOf);
  // ruční formulář: výsledek ukáže článek; odesílatel podle specifikace dostane stavový kód
  const respond = (code) => {
    if (isForm) {
      // relativní adresa: wrangler dev dosazuje do url produkční doménu, lokálně by se odešlo na web
      const page = target ? target.path : "/";
      return new Response(null, { status: 303, headers: { Location: `${page}?ohlas=${code}#ohlasy`, "Cache-Control": "no-store" } });
    }
    if (code === "accepted") return new Response("Accepted: the mention will be verified and moderated.\n", { status: 202, headers: TEXT });
    const [status, text] = PROTOCOL[code] || [400, "Bad Request."];
    return new Response(text + "\n", { status, headers: TEXT });
  };

  // honeypot formuláře — bot vyplní skryté pole; tváříme se, že je odesláno
  if (isForm && typeof body.company === "string" && body.company.trim() !== "") return respond("ok");
  if (!target) return respond(isForm ? "invalid" : "target");
  const source = parseSource(body.source);
  if (!source) return respond("invalid");
  if (OWN_HOSTS.has(new URL(source).hostname)) return respond("self");
  if (!env.KNIHA) return respond("unavailable");

  const db = env.KNIHA;
  const day = today();
  const sender = await visitorHash(db, day, request, false);
  const [hits, recent] = await db.batch([
    db
      .prepare(
        `INSERT INTO mention_hits (day, sender, n) VALUES (?1, ?2, 1)
         ON CONFLICT (day, sender) DO UPDATE SET n = n + 1 RETURNING n`
      )
      .bind(day, sender),
    db.prepare(`SELECT COUNT(*) AS n FROM mentions WHERE status = 'pending' AND checked_at > datetime('now', '-1 hour')`),
  ]);
  // Bridgy (reakce z Bluesky a Mastodonu) posílá vše z několika málo adres; zdroj na brid.gy
  // podvrhnout nejde, ověření ho stejně stáhne, a strop neschválených za hodinu platí dál
  const bridgy = /(^|\.)brid\.gy$/.test(new URL(source).hostname);
  if (!bridgy && (hits.results[0]?.n || 0) > PER_SENDER_DAY) return respond("toomany");
  if ((recent.results[0]?.n || 0) >= PENDING_HOUR) return respond("busy");

  const job = { source, target: target.url, article: target.article, origin: url.origin };
  if (!isForm) {
    // specifikace: ověřovat asynchronně, odesílatel dostane hned 202
    ctx.waitUntil(processMention(env, job).catch((err) => console.log("webmention:", err && err.message)));
    ctx.waitUntil(cleanup(db, day));
    return respond("accepted");
  }
  ctx.waitUntil(cleanup(db, day));
  return respond(await processMention(env, job).catch(() => "unavailable"));
}

const TEXT = { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" };

// cíl = náš článek v kterémkoli jazyce; kotva, parametry, .html a lomítko na konci nehrají roli
function parseTarget(value, articleOf) {
  const u = toUrl(value);
  if (!u || !OWN_HOSTS.has(u.hostname) || u.hostname.endsWith("indg.cz")) return null;
  const path = normPath(u.pathname);
  const article = articleOf(path);
  return article ? { path, article, url: SITE + path } : null;
}

// zdroj = cizí veřejná stránka; bez kotvy, ne adresa v místní síti
function parseSource(value) {
  const u = toUrl(value);
  if (!u || u.username || u.password) return null;
  const host = u.hostname;
  if (!host.includes(".") || /^[\d.]+$/.test(host) || host.startsWith("[") || /\.(local|localhost|internal|home|lan)$/.test(host)) return null;
  u.hash = "";
  return u.href;
}

function toUrl(value) {
  const s = String(value ?? "").trim();
  if (!s || s.length > MAX_URL) return null;
  try {
    const u = new URL(s);
    return u.protocol === "https:" || u.protocol === "http:" ? u : null;
  } catch {
    return null;
  }
}

function normPath(pathname) {
  let p = pathname.replace(/\/index\.html?$/, "/").replace(/\.html?$/, "");
  if (p.length > 1) p = p.replace(/\/+$/, "");
  return p || "/";
}

// Ověří zdroj a podle výsledku založí, aktualizuje nebo skryje ohlas. Vrací stav pro formulář.
async function processMention(env, { source, target, article, origin }) {
  const db = env.KNIHA;
  const found = await verify(source, target);
  const existing = await db
    .prepare(`SELECT id, status, kind, author, author_url, title, excerpt, published FROM mentions WHERE source = ?1 AND target = ?2`)
    .bind(source, target)
    .first();

  if (found.status !== "ok") {
    // zdroj zmizel nebo už neodkazuje → ohlas pryč z webu (specifikace: 410 nebo 200 bez odkazu)
    if (existing && (found.status === "gone" || found.status === "nolink")) {
      await db.prepare(`UPDATE mentions SET status = 'gone', checked_at = datetime('now') WHERE id = ?1`).bind(existing.id).run();
    }
    return found.status === "nolink" ? "nolink" : "unreachable";
  }

  const m = found.mention;
  const same =
    existing &&
    ["kind", "author", "author_url", "title", "excerpt", "published"].every((k) => (existing[k] || "") === (m[k] || ""));
  if (existing && existing.status === "hidden") {
    // skrytý zůstává skrytý; odesílateli to neříkáme
    await db.prepare(`UPDATE mentions SET checked_at = datetime('now') WHERE id = ?1`).bind(existing.id).run();
    return "ok";
  }
  if (existing && existing.status === "published" && same) {
    await db.prepare(`UPDATE mentions SET checked_at = datetime('now') WHERE id = ?1`).bind(existing.id).run();
    return "exists";
  }
  if (existing && existing.status === "pending") {
    // odkaz z prvního e-mailu platí dál, jen se obnoví náhled
    await db
      .prepare(
        `UPDATE mentions SET kind = ?2, author = ?3, author_url = ?4, title = ?5, excerpt = ?6, published = ?7,
                checked_at = datetime('now') WHERE id = ?1`
      )
      .bind(existing.id, m.kind, m.author || null, m.author_url || null, m.title || null, m.excerpt || null, m.published || null)
      .run();
    return "ok";
  }

  // nový ohlas, změněný zveřejněný nebo vrácený zmizelý → (znovu) ke schválení. E-mail jde první:
  // bez něj by ohlas nikdo neschválil, a když neodejde, databáze zůstane beze změny.
  const token = randomHex(32);
  try {
    await sendModeration(env, { ...m, source, target, changed: Boolean(existing), link: `${origin}/api/webmention/moderace?t=${token}` });
  } catch (err) {
    console.log("webmention send error:", err && err.message);
    return "unavailable";
  }
  const values = [m.kind, m.author || null, m.author_url || null, m.title || null, m.excerpt || null, m.published || null, await sha256(token)];
  if (existing) {
    await db
      .prepare(
        `UPDATE mentions SET kind = ?2, author = ?3, author_url = ?4, title = ?5, excerpt = ?6, published = ?7,
                mod_hash = ?8, status = 'pending', checked_at = datetime('now') WHERE id = ?1`
      )
      .bind(existing.id, ...values)
      .run();
  } else {
    await db
      .prepare(
        `INSERT INTO mentions (article, target, source, kind, author, author_url, title, excerpt, published, mod_hash)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
         ON CONFLICT (source, target) DO NOTHING`
      )
      .bind(article, target, source, ...values)
      .run();
  }
  return "ok";
}

// staré neschválené ohlasy a včerejší brzdy pryč
async function cleanup(db, day) {
  try {
    await db.batch([
      db.prepare(`DELETE FROM mention_hits WHERE day < ?1`).bind(day),
      db.prepare(`DELETE FROM mentions WHERE status = 'pending' AND checked_at < datetime('now', ?1)`).bind(`-${PENDING_DAYS} days`),
    ]);
  } catch (err) {
    console.log("webmention cleanup:", err && err.message);
  }
}

// ---------- Ověření zdroje ----------

// → { status: "ok", mention } | { status: "nolink" | "gone" | "error" }
async function verify(source, target) {
  let res;
  try {
    res = await fetch(source, {
      redirect: "follow",
      signal: AbortSignal.timeout(FETCH_TIMEOUT),
      headers: {
        "User-Agent": "IndigoStudio-Webmention/1.0 (+https://indigostudio.cz)",
        Accept: "text/html, application/xhtml+xml;q=0.9, text/plain;q=0.5",
      },
    });
  } catch {
    return { status: "error" };
  }
  if (res.status === 410 || res.status === 404) return { status: "gone" };
  if (!res.ok || !res.body) return { status: "error" };

  let bytes;
  try {
    bytes = await readLimited(res.body, MAX_BYTES);
  } catch {
    return { status: "error" };
  }
  const type = res.headers.get("Content-Type") || "";
  const base = res.url || source;
  if (!/html|xml/i.test(type)) {
    // prostý text: stačí, že adresa článku v něm je
    return new TextDecoder().decode(bytes).includes(target) ? { status: "ok", mention: { kind: "mention" } } : { status: "nolink" };
  }
  const page = await readPage(bytes, type, base, target);
  if (!page.linked) return { status: "nolink" };
  return { status: "ok", mention: summarize(page, base) };
}

async function readLimited(stream, max) {
  const reader = stream.getReader();
  const chunks = [];
  let size = 0;
  while (size < max) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    size += value.byteLength;
  }
  if (size >= max) await reader.cancel().catch(() => {});
  const out = new Uint8Array(Math.min(size, max));
  let at = 0;
  for (const c of chunks) {
    const part = c.subarray(0, Math.min(c.byteLength, out.length - at));
    out.set(part, at);
    at += part.byteLength;
    if (at >= out.length) break;
  }
  return out;
}

// Projde stránku HTMLRewriterem: odkaz na cíl (a jeho druh) a údaje z mikroformátů a meta značek.
// Mikroformáty zjednodušeně: první h-entry, autor z jeho p-author, titulek a text mimo vnořené
// h-card/h-cite. Jeden průchod se zásobníkem otevřených prvků: HTMLRewriter dovolí na prvku jen
// jednu obsluhu konce značky, takže ji registruje jen obsluha "*" a texty se rozdělují podle zásobníku.
const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);
const SKIP_TEXT = new Set(["script", "style", "noscript", "template", "svg"]);
const CAP_MAX = { name: 600, summary: 1500, content: 3000, author: 400, authorName: 400, published: 100, title: 600 };
const META = {
  author: ["name", "author"],
  site: ["property", "og:site_name"],
  ogTitle: ["property", "og:title"],
  description: ["name", "description"],
  ogDescription: ["property", "og:description"],
  published: ["property", "article:published_time"],
};

async function readPage(bytes, type, base, target) {
  const want = urlKey(target);
  const page = { linked: false, kinds: new Set(), meta: {}, authorHref: "", text: {} };
  const stack = []; // otevřené prvky: { tag, cls }
  const caps = {}; // klíč → prvek, jehož text se sbírá (vždy jen první nalezený)
  const matches = (href) => {
    try {
      return urlKey(new URL(decode(href), base).href) === want;
    } catch {
      return false;
    }
  };
  const ancestor = (test) => stack.some(test);

  const rw = new HTMLRewriter()
    .on("*", {
      element(el) {
        const tag = el.tagName;
        const cls = new Set((el.getAttribute("class") || "").split(/\s+/).filter(Boolean));
        const node = { tag, cls };
        const start = (key) => {
          if (!caps[key]) caps[key] = node;
        };
        const inEntry = ancestor((e) => e.cls.has("h-entry"));
        // p-name uvnitř h-card nebo h-cite patří autorovi nebo citaci, ne příspěvku
        const nested = ancestor((e) => e.cls.has("h-card") || e.cls.has("h-cite"));
        const inAuthor = ancestor((e) => e.cls.has("p-author"));
        const href = el.getAttribute("href");

        if ((tag === "a" || tag === "link") && href && matches(href)) {
          page.linked = true;
          for (const e of [node, ...stack]) {
            if (e.cls.has("u-in-reply-to")) page.kinds.add("reply");
            if (e.cls.has("u-repost-of")) page.kinds.add("repost");
            if (e.cls.has("u-like-of")) page.kinds.add("like");
            if (e.cls.has("u-bookmark-of")) page.kinds.add("bookmark");
          }
        }
        if (tag === "meta") {
          for (const [key, [attr, value]] of Object.entries(META)) {
            if (!page.meta[key] && (el.getAttribute(attr) || "").toLowerCase() === value) page.meta[key] = el.getAttribute("content") || "";
          }
        }
        if (tag === "title" && !ancestor((e) => e.tag === "svg")) start("title");
        if (inEntry && !nested && !cls.has("h-card") && !cls.has("h-cite")) {
          if (cls.has("p-name")) start("name");
          if (cls.has("p-summary")) start("summary");
          if (cls.has("e-content")) start("content");
        }
        if (inEntry && cls.has("p-author")) {
          start("author");
          if (tag === "a" && href && !page.authorHref) page.authorHref = href;
        }
        if (inEntry && inAuthor && cls.has("p-name")) start("authorName");
        if (inEntry && inAuthor && cls.has("u-url") && href && !page.authorHref) page.authorHref = href;
        if (inEntry && cls.has("dt-published")) {
          if (!page.meta.dt) page.meta.dt = el.getAttribute("datetime") || "";
          start("published");
        }

        if (VOID.has(tag)) return;
        stack.push(node);
        try {
          // i nezavřené vnořené prvky (implicitní konec <p>, <li>) končí s rodičem
          el.onEndTag(() => {
            const i = stack.lastIndexOf(node);
            if (i >= 0) stack.length = i;
          });
        } catch {
          stack.pop();
        }
      },
    })
    .onDocument({
      text(chunk) {
        if (!chunk.text || ancestor((e) => SKIP_TEXT.has(e.tag))) return;
        for (const [key, node] of Object.entries(caps)) {
          const have = page.text[key] || "";
          if (have.length < CAP_MAX[key] && stack.includes(node)) page.text[key] = have + chunk.text;
        }
      },
    });

  await rw.transform(new Response(bytes, { headers: { "Content-Type": type } })).arrayBuffer();
  return page;
}

function summarize(page, base) {
  const t = page.text;
  const m = page.meta;
  const kind = ["reply", "repost", "like", "bookmark"].find((k) => page.kinds.has(k)) || "mention";
  const title = plain(t.name || m.ogTitle || t.title, MAX.title);
  let excerpt = plain(t.summary || t.content || m.description || m.ogDescription, MAX.excerpt);
  // krátké poznámky mívají titulek shodný s textem (nebo jeho zkrácený začátek)
  const bare = (s) => s.replace(/…$/, "");
  if (excerpt && title && (excerpt === title || (title.endsWith("…") && excerpt.startsWith(bare(title))) || (excerpt.endsWith("…") && title.startsWith(bare(excerpt))))) excerpt = "";
  const author = plain(t.authorName || t.author || m.author, MAX.author);
  let authorUrl = "";
  if (page.authorHref) {
    try {
      const u = new URL(decode(page.authorHref), base);
      if (u.protocol === "https:" || u.protocol === "http:") authorUrl = u.href.slice(0, MAX_URL);
    } catch {}
  }
  return {
    kind,
    title,
    excerpt,
    author: author || plain(m.site, MAX.author),
    author_url: author ? authorUrl : "",
    published: isoDay(m.dt || plain(t.published, 100) || m.published),
  };
}

// klíč adresy pro porovnání odkazu s cílem: bez schématu, www, kotvy, parametrů, .html a lomítka na konci
function urlKey(href) {
  const u = new URL(href);
  return `${u.hostname.toLowerCase().replace(/^www\./, "")}${normPath(u.pathname)}`;
}

function isoDay(value) {
  const s = String(value || "").trim();
  if (!s) return "";
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(s) ? `${s}T12:00:00Z` : s);
  if (Number.isNaN(d.getTime()) || d.getUTCFullYear() < 1991 || d.getTime() > Date.now() + 2 * 86400000) return "";
  return d.toISOString().slice(0, 10);
}

// HTMLRewriter vrací text i atributy tak, jak jsou v HTML: entity je potřeba převést
const ENTITIES = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", hellip: "…",
  laquo: "«", raquo: "»", bdquo: "„", ldquo: "“", rdquo: "”", lsquo: "‘", rsquo: "’", sbquo: "‚",
  copy: "©", reg: "®", trade: "™", euro: "€", shy: "", middot: "·", bull: "•", times: "×",
};
function decode(s) {
  return String(s ?? "").replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, e) => {
    if (e[0] === "#") {
      const code = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return code > 0 && code < 0x110000 ? String.fromCodePoint(code) : "";
    }
    return Object.hasOwn(ENTITIES, e.toLowerCase()) ? ENTITIES[e.toLowerCase()] : all;
  });
}

// prostý text na jeden řádek bez řídicích znaků, zkrácený po slovech
function plain(value, max) {
  let s = decode(value)
    .normalize("NFC")
    .replace(/[\u0000-\u001f\u007f\u200b\u200e\u200f\u2028\u2029\u202a-\u202e\u2066-\u2069]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (s.length > max) {
    s = s.slice(0, max - 1);
    const cut = s.lastIndexOf(" ");
    s = (cut > max * 0.6 ? s.slice(0, cut) : s).replace(/[\s,.;:–—-]+$/, "") + "…";
  }
  return s;
}

// ---------- E-mail a moderace (jen pro tým) ----------

async function sendModeration(env, m) {
  const text =
    (m.changed
      ? `Ohlas na článek indigostudio.cz se změnil (nebo se vrátil) a čeká na nové schválení.\n\n`
      : `Nový ohlas na článek indigostudio.cz čeká na schválení.\n\n`) +
    `Článek:  ${m.target}\n` +
    `Typ:     ${KIND_NAMES[m.kind] || m.kind}\n` +
    `Zdroj:   ${m.source}\n` +
    (m.author ? `Autor:   ${m.author}${m.author_url ? ` (${m.author_url})` : ""}\n` : "") +
    (m.published ? `Datum:   ${m.published}\n` : "") +
    (m.title ? `Titulek: ${m.title}\n` : "") +
    (m.excerpt ? `\nÚryvek:\n${m.excerpt}\n` : "") +
    `\nZveřejnit, skrýt nebo smazat:\n${m.link}\n\n` +
    `—\nBez schválení se ohlas na webu neukáže a po ${PENDING_DAYS} dnech se sám smaže.\n`;
  const who = m.author || hostOf(m.source);
  await sendToTeam(env, { from: MAIL_FROM, subject: `Ohlas na ${new URL(m.target).pathname} — ${who}`, text, tag: "ohlasy" });
}

async function moderate(request, env, url) {
  let token = url.searchParams.get("t") || "";
  let action = "";
  if (request.method === "POST") {
    const form = await request.formData().catch(() => null);
    token = String(form?.get("t") || "");
    action = String(form?.get("action") || "");
  }
  if (!env.KNIHA || !/^[0-9a-f]{64}$/.test(token)) return modPage({ flash: "Odkaz je neplatný." }, 404);

  const db = env.KNIHA;
  const hash = await sha256(token);
  let flash = "";
  if (action === "publish") {
    await db
      .prepare(`UPDATE mentions SET status = 'published', published_at = COALESCE(published_at, datetime('now')) WHERE mod_hash = ?1`)
      .bind(hash)
      .run();
    flash = "Ohlas je zveřejněný.";
  } else if (action === "hide") {
    // skrytý ohlas se na rozdíl od neschváleného sám nemaže a nové oznámení ho nevrátí
    await db.prepare(`UPDATE mentions SET status = 'hidden' WHERE mod_hash = ?1`).bind(hash).run();
    flash = "Ohlas je skrytý, na webu se neukazuje.";
  } else if (action === "delete") {
    await db.prepare(`DELETE FROM mentions WHERE mod_hash = ?1`).bind(hash).run();
    return modPage({ flash: "Ohlas je smazaný. Kdyby zdroj poslal oznámení znovu, přijde nový e-mail." });
  }

  const entry = await db
    .prepare(`SELECT article, target, source, kind, author, author_url, title, excerpt, published, status, created_at, checked_at FROM mentions WHERE mod_hash = ?1`)
    .bind(hash)
    .first();
  if (!entry) return modPage({ flash: "Ohlas už neexistuje." }, 404);
  return modPage({ entry, token, flash });
}

function modPage({ entry, token, flash }, status = 200) {
  const e = entry;
  const label = { published: "Zveřejněno", hidden: "Skryto z webu", pending: "Čeká na schválení", gone: "Zdroj zmizel nebo už neodkazuje" };
  const body = e
    ? `<p class="badge ${e.status === "published" ? "pub" : ""}">${label[e.status] || esc(e.status)}</p>
      <article>
        <p class="head"><strong>${esc(KIND_NAMES[e.kind] || e.kind)}</strong>${e.author ? ` · ${esc(e.author)}` : ""}${e.published ? ` · ${esc(e.published)}` : ""}</p>
        ${e.title ? `<p class="title">${esc(e.title)}</p>` : ""}
        ${e.excerpt ? `<p class="msg">${esc(e.excerpt)}</p>` : ""}
        <dl>
          <dt>Zdroj</dt><dd><a href="${esc(e.source)}" rel="noopener noreferrer nofollow" target="_blank">${esc(e.source)}</a></dd>
          ${e.author_url ? `<dt>Web autora</dt><dd>${esc(e.author_url)}</dd>` : ""}
          <dt>Článek</dt><dd><a href="${esc(e.target)}">${esc(e.target)}</a></dd>
          <dt>Přišlo</dt><dd>${esc(e.created_at)} UTC, ověřeno ${esc(e.checked_at)} UTC</dd>
        </dl>
      </article>
      <form method="post" action="/api/webmention/moderace">
        <input type="hidden" name="t" value="${token}">
        <div class="actions">
          ${e.status === "published" ? `<button class="ghost" name="action" value="hide">Skrýt z webu</button>` : `<button name="action" value="publish">Zveřejnit</button>`}
          ${e.status === "pending" ? `<button class="ghost" name="action" value="hide">Skrýt</button>` : ""}
          <button class="danger" name="action" value="delete">Smazat</button>
        </div>
      </form>
      <p class="foot">Lajky a sdílení se pod článkem ukazují jen jako počet, ostatní ohlasy se jménem autora, titulkem a úryvkem.</p>`
    : "";
  const html = `<!DOCTYPE html>
<html lang="cs"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>Ohlasy — moderace</title>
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
  .title { margin: 0 0 .4rem; font-weight: 600; }
  .msg { margin: 0 0 .6rem; overflow-wrap: anywhere; }
  dl { display: grid; grid-template-columns: max-content 1fr; gap: .2rem .8rem; margin: .6rem 0 0; font-size: .88rem; }
  dt { color: var(--muted); } dd { margin: 0; overflow-wrap: anywhere; } dd a { color: var(--accent); }
  .actions { display: flex; flex-wrap: wrap; gap: .5rem; margin-top: 1rem; }
  button { font: inherit; font-weight: 600; padding: .55rem 1rem; border-radius: 6px; border: 1px solid var(--accent); background: var(--accent); color: var(--bg); cursor: pointer; }
  button.ghost { background: none; color: var(--accent); }
  button.danger { background: none; color: #e5484d; border-color: #e5484d; margin-left: auto; }
  .foot { margin-top: 1.5rem; font-size: .85rem; color: var(--muted); }
</style></head>
<body><main>
  <h1>Ohlasy z jiných webů — moderace</h1>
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

// ---------- Stránka článku ----------

// Zveřejněné ohlasy článku; pomalá nebo nedostupná databáze stránku nezdrží (ukáže se jen formulář).
export function loadOhlasy(env, article) {
  if (!env.KNIHA) return Promise.resolve(null);
  const work = env.KNIHA.prepare(
    `SELECT kind, source, author, author_url, title, excerpt, published, created_at FROM mentions
      WHERE article = ?1 AND status = 'published'
      ORDER BY COALESCE(published, substr(created_at, 1, 10)) DESC, id DESC LIMIT 500`
  )
    .bind(article)
    .all()
    .then((r) => r.results)
    .catch((err) => (console.log("ohlasy load:", err && err.message), null));
  const timeout = new Promise((resolve) => setTimeout(() => resolve(null), DB_TIMEOUT));
  return Promise.race([work, timeout]);
}

// Vloží sekci do <section data-ohlasy> na stránce článku.
export function ohlasyRewriter(dataPromise, url) {
  const lang = LANG_OF(url.pathname);
  const t = T[lang];
  const state = url.searchParams.get("ohlas");
  return new HTMLRewriter().on("[data-ohlasy]", {
    async element(el) {
      const rows = await dataPromise;
      el.setAttribute("aria-labelledby", "ohlasy-title");
      el.setInnerContent(sectionHtml(rows, t, lang, SITE + normPath(url.pathname), state), { html: true });
    },
  });
}

function sectionHtml(rows, t, lang, target, state) {
  const date = new Intl.DateTimeFormat(t.locale, { day: "numeric", month: "numeric", year: "numeric", timeZone: "UTC" });
  const listed = (rows || []).filter((r) => r.kind !== "like" && r.kind !== "repost").slice(0, LIST_MAX);
  const likes = (rows || []).filter((r) => r.kind === "like").length;
  const reposts = (rows || []).filter((r) => r.kind === "repost").length;

  const items = listed
    .map((r) => {
      const day = r.published || String(r.created_at || "").slice(0, 10);
      const when = /^\d{4}-\d{2}-\d{2}$/.test(day) ? `<time datetime="${day}">${date.format(new Date(`${day}T12:00:00Z`))}</time>` : "";
      const host = hostOf(r.source);
      const who = r.author
        ? r.author_url
          ? `<a class="ohlas-author" href="${esc(r.author_url)}" rel="nofollow ugc">${esc(r.author)}</a>`
          : `<span class="ohlas-author">${esc(r.author)}</span>`
        : "";
      const meta = [who, `<span class="ohlas-host">${esc(host)}</span>`, when].filter(Boolean).join(" · ");
      return (
        `<li class="ohlas">` +
        `<p class="ohlas-meta"><span class="ohlas-kind">${t.kinds[r.kind] || t.kinds.mention}</span> ${meta}</p>` +
        `<p class="ohlas-title"><a href="${esc(r.source)}" rel="nofollow ugc">${esc(r.title || host)}</a></p>` +
        (r.excerpt ? `<blockquote class="ohlas-text" cite="${esc(r.source)}">${esc(r.excerpt)}</blockquote>` : "") +
        `</li>`
      );
    })
    .join("");
  const counts = [likes && `${t.likes}: ${likes}`, reposts && `${t.reposts}: ${reposts}`].filter(Boolean).join(" · ");
  const list = items ? `<ol class="ohlasy-list">${items}</ol>` : rows ? `<p class="ohlasy-empty">${t.empty}</p>` : "";
  const msg = state && t.states[state] ? `<p class="ohlasy-msg ${state === "ok" || state === "exists" ? "ok" : "err"}" role="status">${t.states[state]}</p>` : "";

  return (
    `<h2 id="ohlasy-title">${t.title}</h2>` +
    list +
    (counts ? `<p class="ohlasy-count">${counts}</p>` : "") +
    `<form class="ohlasy-form" method="post" action="/api/webmention" data-mereni="ohlasy">` +
    `<input type="hidden" name="target" value="${esc(target)}">` +
    `<input type="hidden" name="form" value="1">` +
    `<input class="hp" name="company" type="text" tabindex="-1" autocomplete="off" aria-hidden="true">` +
    `<label for="ohlasy-url">${t.label}</label>` +
    `<div class="ohlasy-row"><input id="ohlasy-url" name="source" type="url" required maxlength="${MAX_URL}" placeholder="https://" autocomplete="url">` +
    `<button type="submit">${t.send}</button></div>` +
    msg +
    `</form>` +
    `<details class="ohlasy-how"><summary>${t.how}</summary><p>${t.howText}</p></details>`
  );
}

function hostOf(href) {
  try {
    return new URL(href).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}
