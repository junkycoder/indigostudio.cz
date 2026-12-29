// Indigo Studio — jeden Worker servuje statickou vizitku indigostudio.cz
// a obsluhuje poptávkový formulář (POST /api/poptavka → e-mail přes Email Routing).

import { handleStatusboard } from "./statusboard.js";
import { handleOdber } from "./odber.js";
import { sendToTeam } from "./mail.js";
import { handleKniha, knihaView, loadKniha, knihaRewriter, countVisit } from "./kniha.js";
import { ARTICLES, handlePalce } from "./palce.js";
import { handleMereni, measured, mereniRewriter, optedOut, recordEvent, recordView, trackForm } from "./mereni.js";
import { handleMcp } from "./mcp.js";
import { WEBMENTION_ENDPOINT, handleWebmention, loadOhlasy, ohlasyRewriter } from "./webmention.js";

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "geolocation=(), microphone=(), camera=()",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains; preload",
};

// odesílatel poptávky — adresa v naší doméně; příjemce a záložní cesta v src/mail.js
const MAIL_FROM = "poptavka@indigostudio.cz";

// ----- Jazykové verze -----
// Čeština žije na kořeni (/hosting), angličtina a vietnamština pod /en/ a /vi/ se společnými
// anglickými adresami (/en/training, /vi/training). Klíč = česká cesta, hodnota = cesta pod
// jazykovou předponou. Nová přeložená stránka = řádek tady + hreflang a přepínač ve všech verzích.
const LANGS = ["cs", "en", "vi"];
const PAGES = {
  "/": "/",
  "/sluzby": "/services",
  "/hosting": "/hosting",
  "/skoleni": "/training",
  "/projekty": "/projects",
  "/projekty/mblue": "/projects/mblue",
  "/projekty/pasek": "/projects/pasek",
  "/projekty/aseko": "/projects/aseko",
  "/prevzeti-vyvoje": "/development-takeover",
  "/cookies": "/cookies",
  // pro média: logo, barvy, pravidla použití (podklady v /podklady/)
  "/media": "/media",
  // kniha návštěv + počítadlo (src/kniha.js)
  "/kniha-navstev": "/guestbook",
  // průvodce internetem: prohlížeč vs. vyhledávač, web, SEO, AI, e-mail
  "/pruvodce": "/guide",
  // článek: mrtvý internet a vlastní ostrůvek (renesance osobních webů)
  "/mrtvy-internet": "/dead-internet",
  // článek: jak přijímat platby (brány, QR, Apple Pay, pokladna)
  "/platby": "/payments",
  // článek: co je to PRD (zadání softwaru v době AI)
  "/prd": "/prd",
  // článek: jak posílat zboží (Česko, EU, USA, svět)
  "/doprava": "/shipping",
  // článek: kterou AI pustit do firmy (zákazy, data, firemní účty)
  "/vyber-ai": "/choosing-ai",
  // článek: jak na e-shop (vlastní e-shop, tržiště, povinnosti, 2027)
  "/eshop": "/ecommerce",
  // článek: měření návštěvnosti bez cookies a co smíte bez souhlasu
  "/navstevnost": "/analytics",
  // článek: používáme Starlink (ceny, rychlost, kdy se vyplatí, doporučení)
  "/starlink": "/starlink",
  // článek: MCP server (co to je, oprávnění, bezpečnost, provoz)
  "/mcp-server": "/mcp-server",
  // článek: jak fakturovat (náležitosti, programy, EET 2.0, e-faktura, platby, podvody)
  "/fakturace": "/invoicing",
  // článek: AI orchestrátor, nová práce s AI agenty (názvy, data, Česko, zákon)
  "/ai-orchestrator": "/ai-orchestrator",
  // článek: jak na QR kódy (výroba, platby, podvody, povinnosti od roku 2027)
  "/qr-kody": "/qr-codes",
  // rozšíření do prohlížeče Jen nezbytné: odmítá cookie lišty, ZIP a návod na instalaci
  "/jen-nezbytne": "/only-necessary",
  // kariéra: obchodní partner na provizi
  "/kariera": "/careers",
  // kampaň pro podniky z Týnecka (QR z plakátu), poptávky do 30. 11. 2026
  "/tynecko": "/tynecko",
};
// Články (palce a ohlasy z jiných webů): cesta v kterémkoli jazyce → česká adresa bez lomítka.
// Seznam článků je ARTICLES v src/palce.js, anglické a vietnamské adresy z PAGES.
const ARTICLE_PATHS = new Map(
  [...ARTICLES].flatMap((slug) => {
    const other = PAGES[`/${slug}`];
    return other ? [[`/${slug}`, slug], [`/en${other}`, slug], [`/vi${other}`, slug]] : [];
  })
);
const articleOf = (pathname) => ARTICLE_PATHS.get(pathname) || null;
// ----- Zkracovač indg.cz -----
// indg.cz/<cesta> vede na indigostudio.cz/<cesta> (i s parametry), takže indg.cz/hosting funguje
// bez dalšího nastavení. Vlastní zkratky na jiné cíle patří sem: klíč = cesta na indg.cz malými písmeny,
// hodnota = celá cílová adresa, např. "/t": "https://indigostudio.cz/tynecko?utm_source=plakat".
// Přesměrování je dočasné (302), aby šlo cíl zkratky později změnit bez mezipaměti v prohlížečích.
const SHORT_HOSTS = ["indg.cz", "www.indg.cz"];
// Ostatní subdomény indg.cz vedou na stejnou subdoménu indigostudio.cz i s cestou
// (corikali.indg.cz/x → corikali.indigostudio.cz/x), takže nová subdoména nepotřebuje nastavení.
// Chytá je route *.indg.cz/* (wrangler.toml) a DNS záznam * (AAAA 100::, přes proxy). Route běží
// i před vlastními doménami jiných Workerů na indg.cz: ty se pouštějí dál beze změny (nová = řádek tady).
const INDG_OWN_HOSTS = ["log.indg.cz"]; // Záznam práce (~/zaznam-prace)
// účet webu na Bluesky (Bridgy Fed), handle indg.cz
const ATPROTO_DID = "did:plc:xbjiqeblo2n7quudqtzcpma2";
const SHORT_LINKS = {
  // kampaň Týnecko (plakáty, vizitky)
  "/t": "https://indigostudio.cz/tynecko",
  // vánoční přání pro partnery a přátele (jazyk podle prohlížeče zařídí přesměrování české adresy)
  "/pf": "https://indigostudio.cz/?prani",
  // doporučující odkaz na Starlink (QR kód v obrázku a v článku /starlink, scripts/og-clanky.mjs);
  // změní-li se kód doporučení, stačí upravit tady, obrázky i QR zůstávají
  "/starlink": "https://starlink.com/?referral=RC-DF-7355203-43516-42&app_source=qr",
  // prodej auta, inzerát na Bazoši; po prodeji smazat
  "/auto": "https://auto.bazos.cz/inzerat/228285264/mitsubishi-space-runner-18-glxi-4x4-85-kw-bez-stk-na-opr.php",
};

// ----- Subdomény indigostudio.cz s vlastní doménou -----
// Projekt, který dostal vlastní doménu, má starou adresu jen jako přesměrování (301) se zachovanou cestou.
// Většinu z nich obsluhují Workery jiných projektů (vlastní domény Workerů): route <sub>.indigostudio.cz/*
// ve wrangler.toml běží před nimi, takže stačí řádek tady a route. Nový projekt s doménou = obojí.
const OWN_DOMAINS = {
  // Web Editor: starší buildy appky a opsané odkazy; nový web si staré cesty (/soukromi, /stahnout/…) přeloží sám
  "weed.indigostudio.cz": "webeditor.click",
  // Čí pole (Worker cipole)
  "cipole.indigostudio.cz": "cipole.cz",
  // Signal Collector (Worker signal-collector, sám dřív přesměrovával dočasně)
  "signal-collector.indigostudio.cz": "signalcollector.app",
};

// Subdoména indg.cz → stejná subdoména indigostudio.cz. Když tam žádná není (překlep, stará adresa),
// vede na úvod, aby návštěvník neskončil na chybě DNS. Dočasně (302) jako zkratky.
async function indgSubdomain(url) {
  const host = url.hostname.replace(/\.indg\.cz$/, ".indigostudio.cz");
  // má-li subdoména vlastní doménu, rovnou na ni (bez mezikroku přes indigostudio.cz)
  if (Object.hasOwn(OWN_DOMAINS, host)) return Response.redirect(`https://${OWN_DOMAINS[host]}${url.pathname}${url.search}`, 302);
  const target = (await hostExists(host)) ? `https://${host}${url.pathname}${url.search}` : "https://indigostudio.cz/";
  return Response.redirect(target, 302);
}

// Existuje adresa? Dotaz DNS přes HTTPS na Cloudflare (výsledek 5 min v mezipaměti).
// Při chybě dotazu radši přesměruje, jako by existovala.
async function hostExists(host) {
  try {
    const res = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(host)}&type=A`, {
      headers: { Accept: "application/dns-json" },
      cf: { cacheTtl: 300, cacheEverything: true },
    });
    const dns = await res.json();
    return dns.Status === 0 && Array.isArray(dns.Answer) && dns.Answer.length > 0;
  } catch {
    return true;
  }
}

// ----- Rádio Indigo (radio.indigostudio.cz) -----
// Stránka a přehrávač jsou v public/radio/ (noty v stanice.js, syntéza v radio.js). Na subdoméně se
// servíruje jen rádio a pár sdílených souborů, ostatní cesty vedou na stejnou adresu hlavního webu.
// Na indigostudio.cz zůstávají jen skripty v /radio/ (visačka na vánoční větvi z nich čte, co hraje).
const RADIO_HOST = "radio.indigostudio.cz";
const RADIO_SHARED = new Set([
  "/favicon.svg",
  "/apple-touch-icon.png",
  "/logo-horizontal.svg",
  "/logo-horizontal-dark.svg",
  "/snih.js",
  "/robots.txt",
  "/mereni.js",
]);

// ----- Vánoční přání (do 6. 1. 2027, končí s vánoční výzdobou) -----
// Odkaz s ?prani (nebo ?pf) na kterékoli stránce ukáže nejdřív přání (public/vanoce.js). Náhled odkazu
// pro sdílení tu dostane vlastní titulek, popis a obrázek (og-prani*.jpg ze scripts/og-vanoce.mjs);
// og:url míří na adresu s ?prani, jinak by si Facebook načetl náhled stránky bez přání.
// Po změně obrázku zvednout GREETING_OG_VERSION: sítě a messengery si náhled pamatují podle adresy.
const GREETING_END = Date.UTC(2027, 0, 7);
const GREETING_OG_VERSION = 2;
const GREETING_META = {
  cs: {
    title: "Veselé Vánoce a PF 2027 | Indigo Studio",
    description: "Vánoční přání od Daniela a Veroniky z Indigo Studia.",
    image: "og-prani.jpg",
    alt: "Veselé Vánoce a PF 2027 od Daniela a Veroniky, Indigo Studio",
  },
  en: {
    title: "Merry Christmas and Happy 2027 | Indigo Studio",
    description: "A Christmas greeting from Daniel and Veronika at Indigo Studio.",
    image: "og-prani-en.jpg",
    alt: "Merry Christmas and Happy 2027 from Daniel and Veronika, Indigo Studio",
  },
  vi: {
    title: "Chúc mừng Giáng sinh và năm mới 2027 | Indigo Studio",
    description: "Lời chúc Giáng sinh từ Daniel và Veronika, Indigo Studio.",
    image: "og-prani-vi.jpg",
    alt: "Chúc mừng Giáng sinh và năm mới 2027 từ Daniel và Veronika, Indigo Studio",
  },
};
const isGreeting = (url) => Date.now() < GREETING_END && (url.searchParams.has("prani") || url.searchParams.has("pf"));

// fotka do karty s přáním (stejná cesta jako GREETING_PHOTO ve vanoce.js): přednačte se hned z hlavičky,
// jinak by se začala stahovat až po skriptu, který kartu skládá
const GREETING_PHOTO = "/prani/daniel-veronika.webp";

function greetingRewriter(url) {
  const m = GREETING_META[pathLang(url.pathname)];
  const image = `https://indigostudio.cz/${m.image}?v=${GREETING_OG_VERSION}`;
  const content = (value) => ({ element(el) { el.setAttribute("content", value); } });
  const preload = `<link rel="preload" as="image" href="${GREETING_PHOTO}" type="image/webp" fetchpriority="high">`;
  return new HTMLRewriter()
    .on("title", {
      element(el) {
        el.setInnerContent(m.title);
        el.after(preload, { html: true });
      },
    })
    .on('meta[property="og:title"]', content(m.title))
    .on('meta[name="twitter:title"]', content(m.title))
    .on('meta[property="og:description"]', content(m.description))
    .on('meta[name="twitter:description"]', content(m.description))
    .on('meta[property="og:image"]', content(image))
    .on('meta[name="twitter:image"]', content(image))
    .on('meta[property="og:image:alt"]', content(m.alt))
    .on('meta[property="og:url"]', content(`https://indigostudio.cz${url.pathname}?prani`));
}

// roboti a náhledy odkazů dostanou vždy adresu, na kterou se ptají (indexace jde přes hreflang)
const BOTS = /bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|whatsapp|telegram|discord|slack|linkedin|lighthouse|headless/i;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // subdomény indigostudio.cz s vlastní doménou trvale na ni
    if (Object.hasOwn(OWN_DOMAINS, url.hostname)) {
      return Response.redirect(`https://${OWN_DOMAINS[url.hostname]}${url.pathname}${url.search}`, 301);
    }

    // subdomény indg.cz (kromě zkracovače a vlastních domén jiných Workerů) na indigostudio.cz
    if (url.hostname.endsWith(".indg.cz") && !SHORT_HOSTS.includes(url.hostname)) {
      if (INDG_OWN_HOSTS.includes(url.hostname)) return fetch(request);
      return indgSubdomain(url);
    }

    // Bluesky: indg.cz je handle účtu webu přemostěného přes Bridgy Fed (ověření domény přes HTTPS,
    // https://atproto.com/specs/handle). DID patří účtu indigostudio.cz.web.brid.gy, neměnit.
    if (url.hostname === "indg.cz" && url.pathname === "/.well-known/atproto-did") {
      return new Response(ATPROTO_DID, {
        headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600", "Access-Control-Allow-Origin": "*" },
      });
    }

    // zkracovač: vlastní zkratka, jinak stejná cesta na indigostudio.cz
    if (SHORT_HOSTS.includes(url.hostname)) {
      // velikost písmen nerozhoduje (telefony rády píšou první písmeno velké)
      const path = (url.pathname.length > 1 ? url.pathname.replace(/\/+$/, "") : url.pathname).toLowerCase();
      const target = Object.hasOwn(SHORT_LINKS, path) ? SHORT_LINKS[path] : `https://indigostudio.cz${url.pathname}${url.search}`;
      // měření: kolikrát se zkratka otevřela (QR z plakátu, vizitky), robotí náhledy odkazů ne
      if (isPageView(request) && measured(request, url, env)) {
        ctx.waitUntil(recordEvent(env, request, url, { type: "short", path, name: target }));
      }
      return Response.redirect(target, 302);
    }

    // Rádio Indigo má vlastní subdoménu; na hlavním webu jeho stránka jen přesměruje
    if (url.hostname === RADIO_HOST) return radio(request, env, url, ctx);
    if (url.pathname === "/radio" || url.pathname === "/radio/" || url.pathname === "/radio/index.html") {
      return Response.redirect(`https://${RADIO_HOST}/${url.search}`, 301);
    }

    // Jedna kanonická adresa: http a www trvale na https://indigostudio.cz,
    // aby vyhledávače neviděly tentýž web pod třemi adresami. Schéma bereme z hlavičky Cloudflare,
    // protože wrangler dev dosazuje do url produkční doménu a lokální vývoj běží na http.
    if (url.hostname === "www.indigostudio.cz" || (url.hostname === "indigostudio.cz" && request.headers.get("X-Forwarded-Proto") === "http")) {
      return Response.redirect(`https://indigostudio.cz${url.pathname}${url.search}`, 301);
    }

    // Bridgy Fed (https://fed.brid.gy/docs): web jako účet ve fediversu s adresou @indigostudio.cz@indigostudio.cz.
    // WebFinger a host-meta i s parametry vede na most; ten si profil bere z h-card na úvodu a články z kanálu Atom.
    if (url.hostname === "indigostudio.cz" && (url.pathname === "/.well-known/webfinger" || url.pathname.startsWith("/.well-known/host-meta"))) {
      return Response.redirect(`https://fed.brid.gy${url.pathname}${url.search}`, 302);
    }

    // Online nástroje se odstěhovaly do vlastního Workeru (IndigoStudioCZ/nastroje).
    // Dřív sdílené náhledy odkazují na obrázky OG tady, proto je přesměruj na novou adresu.
    if (url.pathname.startsWith("/tools/og/")) {
      return Response.redirect(`https://nastroje.indigostudio.cz${url.pathname}`, 301);
    }

    // Statusboard mBlue žije na vlastní subdoméně a je celý za přihlášením.
    // Na apexu ho schválně nespouštíme — jedna adresa, jedno místo.
    if (url.hostname === "mblue.indigostudio.cz") {
      if (url.pathname === "/" || url.pathname === "") {
        return Response.redirect(new URL("/statusboard", url.origin), 302);
      }
      return handleStatusboard(request, env, url);
    }

    // měření návštěvnosti bez cookies: události z prohlížeče a data pro přehled /mereni (src/mereni.js)
    if (url.pathname === "/api/mereni" || url.pathname.startsWith("/api/mereni/")) {
      return handleMereni(request, env, url);
    }

    // odběr novinek o školeních (double opt-in, D1 + Resend)
    if (url.pathname === "/api/odber" || url.pathname.startsWith("/api/odber/")) {
      const res = await handleOdber(request, env, url);
      return url.pathname === "/api/odber" ? trackForm(env, ctx, request, url, res, "odber") : res;
    }

    // kniha návštěv: zápis, moderace odkazem z e-mailu
    if (url.pathname === "/api/kniha" || url.pathname.startsWith("/api/kniha/")) {
      const res = await handleKniha(request, env, url);
      return url.pathname === "/api/kniha" ? trackForm(env, ctx, request, url, res, "kniha") : res;
    }

    // palce nahoru/dolů pod články (src/palce.js)
    if (url.pathname === "/api/palce") {
      return handlePalce(request, env, url);
    }

    // ohlasy z jiných webů pod články: Webmention, ruční formulář, moderace (src/webmention.js)
    if (url.pathname === "/api/webmention" || url.pathname.startsWith("/api/webmention/")) {
      const res = await handleWebmention(request, env, url, ctx, articleOf);
      return url.pathname === "/api/webmention" ? trackForm(env, ctx, request, url, res, "ohlasy") : res;
    }

    // MCP server (src/mcp.js): veřejný obsah webu a kniha návštěv pro agenty, jen na hlavní doméně
    if (url.hostname === "indigostudio.cz" && (url.pathname === "/mcp" || url.pathname === "/mcp/")) {
      return handleMcp(request, env);
    }

    if (url.pathname === "/api/poptavka") {
      if (request.method !== "POST") return json({ error: "Method Not Allowed" }, 405);
      return trackForm(env, ctx, request, url, await handlePoptavka(request, env), "poptavka");
    }

    // /rampa byla nahrazena článkem /cookies — starý odkaz (i z rozeslaného mailu)
    // trvale přesměruj na aktuální obsah.
    if (url.pathname === "/rampa" || url.pathname === "/rampa/" || url.pathname === "/rampa.html") {
      return Response.redirect(new URL("/cookies", url.origin), 301);
    }

    // Klientský PoC má vlastní stránku; HTML asset se servíruje interně jako TXT,
    // aby ho automatická kanonizace Cloudflare neposílala zpět do smyčky.
    if (url.pathname === "/lada-poc") {
      return Response.redirect(new URL("/lada-poc/", url.origin), 307);
    }

    // Česká adresa otevřená zvenku → jazyková verze podle volby v přepínači (cookie lang)
    // nebo jazyka prohlížeče. Anglické a vietnamské adresy se nepřesměrovávají nikdy.
    const redirect = languageRedirect(request, url);
    if (redirect) return redirect;

    let assetRequest = request;
    const isLadaPoc = url.pathname === "/lada-poc/";
    if (isLadaPoc) {
      const assetUrl = new URL(request.url);
      assetUrl.pathname = "/lada-poc/page.txt";
      assetRequest = new Request(assetUrl, request);
    }

    // Ověřovací soubor Google Search Console musí odpovědět 200 přesně na /googleXXXX.html.
    // Assets by .html přesměrovaly na adresu bez přípony, proto se ptáme rovnou na ni.
    if (/^\/google[0-9a-f]+\.html$/.test(url.pathname)) {
      const assetUrl = new URL(request.url);
      assetUrl.pathname = url.pathname.slice(0, -".html".length);
      assetRequest = new Request(assetUrl, request);
    }

    // Úvod a kniha návštěv dostanou do HTML počítadlo a zápisy. Data se načítají souběžně se statikou;
    // podmíněné hlavičky pryč, jinak by assets vrátily 304 a prohlížeč ukázal staré číslo.
    const view = request.method === "GET" || request.method === "HEAD" ? knihaView(url.pathname) : null;
    const countable = isPageView(request);
    // počítadlo nezapočte, kdo si měření vypnul nebo posílá GPC/DNT (číslo uvidí dál)
    const counted = countable && !optedOut(request);
    let knihaData = null;
    // článek dostane do <section data-ohlasy> zveřejněné ohlasy z jiných webů a formulář
    const article = request.method === "GET" || request.method === "HEAD" ? articleOf(url.pathname) : null;
    const ohlasyData = article ? loadOhlasy(env, article) : null;
    if (view) knihaData = loadKniha(env, ctx, request, url, view, counted);
    if (view || article) {
      const h = new Headers(request.headers);
      h.delete("If-None-Match");
      h.delete("If-Modified-Since");
      assetRequest = new Request(assetRequest, { headers: h });
    }

    // statika + bezpečnostní hlavičky
    const res = await env.ASSETS.fetch(assetRequest);
    const headers = new Headers(res.headers);
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) headers.set(k, v);
    if (isLadaPoc) headers.set("Content-Type", "text/html; charset=utf-8");
    // kanál článků (Atom, skládá ho clanek.py --feed): čtečky RSS chtějí správný typ
    if (/^\/(?:(?:en|vi)\/)?feed\.xml$/.test(url.pathname)) headers.set("Content-Type", "application/atom+xml; charset=utf-8");
    if ((headers.get("Content-Type") || "").startsWith("text/html")) {
      headers.set("Content-Language", pathLang(url.pathname));
      // česká stránka může pro jiný jazyk prohlížeče odpovědět přesměrováním
      if (url.pathname in PAGES) headers.append("Vary", "Accept-Language, Cookie");
      // strojově čitelné odkazy pro agenty (RFC 8288); články ohlašují i adresu pro Webmention
      headers.set(
        "Link",
        '<https://indigostudio.cz/llms.txt>; rel="describedby"; type="text/plain", <https://indigostudio.cz/sitemap.xml>; rel="sitemap"; type="application/xml"' +
          (article ? `, <${WEBMENTION_ENDPOINT}>; rel="webmention"` : "")
      );
    }
    // Assets kanonizují adresy (/hosting.html, /hosting/) přes 307; vyhledávačům patří trvalé 301.
    if (res.status === 307) return new Response(null, { status: 301, headers });
    if (res.status === 200 && /\.mp4$/i.test(url.pathname)) return videoResponse(request, res, headers);

    const isHtml = (headers.get("Content-Type") || "").startsWith("text/html");
    const isPage = res.status === 200 && isHtml;
    // Měření: otevření stránky (i chybějící, i z mezipaměti prohlížeče přes 304) zapíše server,
    // do HTML se vloží skript, který posílá, co se na stránce děje. Přehled samotný se neměří.
    const measure = measured(request, url, env);
    const opened = countable && (((res.status === 200 || res.status === 404) && isHtml) || (res.status === 304 && !/\.(?!html$)\w+$/.test(url.pathname)));
    if (measure && opened) ctx.waitUntil(recordView(env, request, url, res.status === 304 ? 200 : res.status));
    const track = (response) => (measure && isHtml && (res.status === 200 || res.status === 404) ? mereniRewriter().transform(response) : response);
    // vánoční přání: jiný náhled pro sdílení než stejná stránka bez parametru → bez společných validátorů
    const greet = isPage && isGreeting(url);
    if (greet) {
      headers.delete("ETag");
      headers.delete("Last-Modified");
    }
    if (view && isPage) {
      // obsah se mění s každou návštěvou — bez validátorů, prohlížeč si vždy řekne o čerstvý
      headers.delete("ETag");
      headers.delete("Last-Modified");
      headers.set("Cache-Control", "private, no-cache");
      // kniha v režimu okna se vkládá do okna „obraz v obraze" z úvodu (public/kniha.js) — jen z vlastního webu
      if (view === "book" && url.searchParams.has("okno")) {
        headers.set("X-Frame-Options", "SAMEORIGIN");
        headers.set("Content-Security-Policy", "frame-ancestors 'self'");
      }
      const out = new Response(res.body, { status: res.status, statusText: res.statusText, headers });
      const page = knihaRewriter(knihaData, pathLang(url.pathname), view, url).transform(out);
      return track(greet ? greetingRewriter(url).transform(page) : page);
    }
    // počítadlo návštěvníků: ostatní stránky webu se jen započtou na pozadí (i stránka z mezipaměti, 304)
    if ((isPage || (res.status === 304 && opened)) && counted) ctx.waitUntil(countVisit(env, request));
    if (article && isPage) {
      // ohlasy přibývají po schválení — bez validátorů, ať prohlížeč nevrací starou verzi
      headers.delete("ETag");
      headers.delete("Last-Modified");
      headers.set("Cache-Control", "private, no-cache");
      const out = new Response(res.body, { status: res.status, statusText: res.statusText, headers });
      const page = ohlasyRewriter(ohlasyData, url).transform(out);
      return track(greet ? greetingRewriter(url).transform(page) : page);
    }
    const out = new Response(res.body, { status: res.status, statusText: res.statusText, headers });
    return track(greet ? greetingRewriter(url).transform(out) : out);
  },
};

// radio.indigostudio.cz: kořen = stránka rádia (public/radio/), /radio/* a sdílené soubory jako statika,
// cokoli jiného na hlavní web (radio.indigostudio.cz/hosting → indigostudio.cz/hosting)
async function radio(request, env, url, ctx) {
  if (request.headers.get("X-Forwarded-Proto") === "http") {
    return Response.redirect(`https://${RADIO_HOST}${url.pathname}${url.search}`, 301);
  }
  if (url.pathname === "/radio" || url.pathname === "/radio/" || url.pathname === "/radio/index.html") {
    return Response.redirect(`https://${RADIO_HOST}/${url.search}`, 301);
  }
  // přesný čas serveru: přehrávače na různých zařízeních podle něj srovnají hodiny
  if (url.pathname === "/radio/cas") {
    return new Response(JSON.stringify({ t: Date.now() }), {
      headers: { ...SECURITY_HEADERS, "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  }
  // měření: události z přehrávače (kliky, čas na stránce)
  if (url.pathname === "/api/mereni") return handleMereni(request, env, url);
  const page = url.pathname === "/" || url.pathname === "/index.html";
  if (!page && !url.pathname.startsWith("/radio/") && !RADIO_SHARED.has(url.pathname)) {
    return Response.redirect(`https://indigostudio.cz${url.pathname}${url.search}`, 302);
  }
  const assetUrl = new URL(request.url);
  assetUrl.pathname = page ? "/radio/" : url.pathname;
  const res = await env.ASSETS.fetch(new Request(assetUrl, request));
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) headers.set(k, v);
  if (res.status === 307) return new Response(null, { status: 301, headers });
  const out = new Response(res.body, { status: res.status, statusText: res.statusText, headers });
  if (!page || !measured(request, url, env)) return out;
  if (isPageView(request) && (res.status === 200 || res.status === 304)) ctx.waitUntil(recordView(env, request, url, 200));
  return res.status === 200 ? mereniRewriter().transform(out) : out;
}

// Safari na iPhonu přehraje <video> jen ze serveru, který na Range odpoví výřezem (206).
// Assets binding Range ignoruje a vrací celý soubor, proto výřez děláme tady (videa na webu mají jednotky MB).
async function videoResponse(request, res, headers) {
  headers.set("Accept-Ranges", "bytes");
  const range = /^bytes=(\d*)-(\d*)$/.exec((request.headers.get("Range") || "").trim());
  if (!range || (range[1] === "" && range[2] === "")) return new Response(res.body, { status: 200, headers });
  const body = new Uint8Array(await res.arrayBuffer());
  const size = body.length;
  let start;
  let end;
  if (range[1] === "") {
    start = Math.max(0, size - Number(range[2]));
    end = size - 1;
  } else {
    start = Number(range[1]);
    end = range[2] === "" ? size - 1 : Math.min(Number(range[2]), size - 1);
  }
  if (start > end || start >= size) {
    headers.set("Content-Range", `bytes */${size}`);
    headers.delete("Content-Length");
    return new Response(null, { status: 416, headers });
  }
  headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
  headers.set("Content-Length", String(end - start + 1));
  return new Response(request.method === "HEAD" ? null : body.slice(start, end + 1), { status: 206, headers });
}

// Skutečné otevření stránky v prohlížeči: navigace na dokument, ne robot ani přednačtení.
// Sec-Fetch-Dest posílají všechny současné prohlížeče, jednoduché roboty a skripty ne.
function isPageView(request) {
  if (request.method !== "GET") return false;
  const h = request.headers;
  if (h.get("Sec-Fetch-Dest") !== "document") return false;
  if (h.get("Sec-Purpose") || /prefetch|prerender/i.test(h.get("Purpose") || "")) return false;
  return !BOTS.test(h.get("User-Agent") || "");
}

// jazyk stránky podle předpony adresy
function pathLang(pathname) {
  const m = /^\/(en|vi)(?:\/|$)/.exec(pathname);
  return m ? m[1] : "cs";
}

function languageRedirect(request, url) {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const target = PAGES[url.pathname];
  if (target === undefined) return null;

  // ?lang=cs = odkaz zvenku chce výslovně českou verzi (Klement chodí jen po českých stránkách).
  if (url.searchParams.get("lang") === "cs") return null;

  // Proklik uvnitř webu (i přepínačem jazyka) nepřesměrováváme — kdo je tu, vybral si sám.
  const referer = request.headers.get("Referer");
  if (referer) {
    try {
      if (new URL(referer).host === url.host) return null;
    } catch {}
  }
  if (BOTS.test(request.headers.get("User-Agent") || "")) return null;

  const lang = preferredLang(request);
  if (lang === "cs") return null;
  return new Response(null, {
    status: 302,
    headers: {
      Location: new URL(`/${lang}${target}${url.search}`, url.origin).href,
      "Cache-Control": "private, no-store",
      Vary: "Accept-Language, Cookie",
    },
  });
}

// Volba z přepínače (cookie lang) má přednost. Jinak Accept-Language: slovenština padá
// k češtině, kdo nechce ani jeden z našich jazyků, dostane angličtinu. Bez hlavičky čeština.
function preferredLang(request) {
  const cookie = /(?:^|;\s*)lang=(cs|en|vi)(?:;|$)/.exec(request.headers.get("Cookie") || "");
  if (cookie) return cookie[1];

  const ranked = (request.headers.get("Accept-Language") || "")
    .split(",")
    .map((part) => {
      const [tag, ...params] = part.trim().split(";");
      const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      return { lang: tag.trim().toLowerCase().split("-")[0], q: q ? Number(q.slice(2)) : 1 };
    })
    .filter((t) => t.lang && t.lang !== "*" && t.q > 0)
    .sort((a, b) => b.q - a.q);
  if (!ranked.length) return "cs";

  for (const { lang } of ranked) {
    if (lang === "cs" || lang === "sk") return "cs";
    if (LANGS.includes(lang)) return lang;
  }
  return "en";
}

// hlášky formuláře v jazyce stránky, ze které poptávka přišla (body.lang)
const POPTAVKA_ERRORS = {
  cs: {
    invalid: "Neplatný požadavek.",
    missing: "Vyplňte prosím jméno, e-mail i zprávu.",
    email: "Zadejte prosím platný e-mail.",
    failed: "Odeslání se nezdařilo. Napište prosím na info@indigostudio.cz.",
  },
  en: {
    invalid: "Invalid request.",
    missing: "Please fill in your name, email and message.",
    email: "Please enter a valid email address.",
    failed: "Sending failed. Please write to info@indigostudio.cz.",
  },
  vi: {
    invalid: "Yêu cầu không hợp lệ.",
    missing: "Vui lòng điền họ tên, email và nội dung tin nhắn.",
    email: "Vui lòng nhập địa chỉ email hợp lệ.",
    failed: "Gửi không thành công. Vui lòng viết thư tới info@indigostudio.cz.",
  },
};
// do e-mailu pro nás, ať je hned vidět, v jakém jazyce odpovědět
const LANG_NAMES = { cs: "čeština", en: "angličtina", vi: "vietnamština" };

async function handlePoptavka(request, env) {
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: POPTAVKA_ERRORS.cs.invalid }, 400);
  }

  const lang = LANGS.includes(body?.lang) ? body.lang : "cs";
  const t = POPTAVKA_ERRORS[lang];

  // honeypot — bot vyplní skryté pole; tváříme se, že je odesláno
  if (body && typeof body.company === "string" && body.company.trim() !== "") {
    return json({ ok: true });
  }

  const name = String(body?.name ?? "").trim().slice(0, 100);
  const email = String(body?.email ?? "").trim().replace(/[\r\n]/g, "").slice(0, 200);
  const message = String(body?.message ?? "").trim().slice(0, 5000);

  if (!name || !email || !message) return json({ error: t.missing }, 400);
  if (!EMAIL_RE.test(email)) return json({ error: t.email }, 400);

  const ip = request.headers.get("CF-Connecting-IP") || "neznámá";

  try {
    await sendToTeam(env, {
      from: MAIL_FROM,
      replyTo: `${name.replace(/[\r\n]/g, "")} <${email}>`,
      subject: buildSubject(name, lang),
      text: buildText({ name, email, message, ip, lang }),
      tag: "poptavka",
    });
  } catch (err) {
    console.log("poptavka send error:", err && err.message);
    return json({ error: t.failed }, 502);
  }

  return json({ ok: true });
}

// --- text poptávky ---
function buildSubject(name, lang) {
  return `Poptávka z webu — ${name}` + (lang === "cs" ? "" : ` [${lang.toUpperCase()}]`);
}

function buildText({ name, email, message, ip, lang }) {
  return (
    `Nová poptávka z indigostudio.cz\n\n` +
    `Jméno:  ${name}\n` +
    `E-mail: ${email}\n` +
    `Jazyk:  ${LANG_NAMES[lang]}\n\n` +
    `Zpráva:\n${message}\n\n` +
    `—\nOdesláno z webového formuláře, IP: ${ip}\n`
  );
}
