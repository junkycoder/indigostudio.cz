# CLAUDE.md — indigostudio.cz

Statická vizitka studia **Indigo Studio s.r.o.** na jednom Cloudflare Workeru.
Jedna stránka, žádný build step, žádné frameworky.

## Co to je

`indigostudio.cz` — minimalistická one-page vizitka:
- střídmě, vycentrovaně, na jeden viewport, mobile-friendly
- dark/light podle systému (`prefers-color-scheme`, bez přepínače)
- horní lišta: logo, „Naše služby", „Projekty a reference", přepínač jazyka (odkazy jako text)
- OG/Twitter share preview (`/og.png`, anglicky `/og-en.png`, vietnamsky `/og-vi.png`)
- kontakty na tým + firemní údaje
- tři jazyky: čeština na kořeni, angličtina pod `/en/`, vietnamština pod `/vi/` (viz „Jazykové verze")

## Struktura

- `public/index.html` — celá stránka (inline CSS + JS)
- `public/projekty.html` — feed: aplikace, případové studie, reference, ukázky
  (položka = `<li class="item" data-kind="app|case|reference|sample">`, šablony v komentáři;
  filtr ukazuje jen neprázdné kategorie)
- `public/hosting.html` — nabídka hostingu statických webů (doména, migrace, firemní e-mail,
  konektor na Weed); poptávkový formulář posílá na `POST /api/poptavka` (stejný endpoint
  jako poptávka na úvodu) — pole se skládají do textu zprávy
- `public/skoleni.html` — školení: nahoře vždy jedno aktuální (stav v `.status`), pod ním
  „Proběhlá školení" (záznam za ½ ceny, účastníci zdarma + článek; šablona v komentáři)
  a odběr novinek → `src/odber.js` (double opt-in, D1 `indigostudio-odber`, schéma
  `migrations/odber/`, potvrzovací e-mail přes Resend)
- `public/vanoce.js` — sezónní vánoční výzdoba všech stránek (motivy v `public/vanoce/` jsou
  dodané, neupravovat), připojená za doodles.js; po 6. 1. 2027 nic nevloží, pak ji ze stránek odpojit;
  stránku s vlastní výzdobou (`.xmas`, /tynecko) přeskočí. Větev je v rohu i na telefonu (50vw,
  klidně pod kartami a textem; `banka.webp` se nepoužívá). Visačka s reklamou na Rádio Indigo z větve zmizela
  10. 12. 2026 (překážela); rádio má odkaz „Rádio Indigo“ v patičce všech stránek (za Knihou návštěv, en/vi
  s `?lang=`) i na Záznamu práce. Dřívější hraní „Tiché noci" klikem na větev je pryč; hrací
  strojek z gramofonové desky (Web Audio) zůstal jen pro tlačítko koledy v kartě s přáním.
- Rádio Indigo (`radio.indigostudio.cz`, stejný Worker, route v `wrangler.toml`, `RADIO_HOST` v `src/worker.js`):
  `public/radio/index.html` (stránka, inline CSS), `radio.js` (syntéza nástrojů ve Web Audio, plánování not,
  rozhraní cs/en/vi podle `?lang=` / volby / prohlížeče), `stanice.js` (stanice a noty). Dvě stanice, přepínač
  na skříňce (volba v localStorage `radio-station`, `?stanice=` ji přebije).
  Vánoce se šesti koledami v šesti jazycích (Narodil se Kristus Pán, Jingle Bells, Stille Nacht, Щедрик,
  Adeste Fideles, Nos Galan), jen volná díla, žádné nahrávky; noty z ověřeného zdroje (česká koleda podle
  zápisu na cs/en Wikipedii). Pop: pět původních instrumentálních hitů, které 9. 12. 2026 složilo pět agentů
  AI podle letošních žánrů (synthpop, reggaeton, country pop, afrobeats, K-pop), na stránce přiznané jako
  „Rádio Indigo a AI“; nesmí citovat existující píseň. Zápis popu (`style: "pop"`, části `parts`, šestnáctinové
  vzorce bicích a doprovodu) v hlavičce stanice.js, vrstvy podle části `LAYERS` v radio.js. Zvuk: nástroje rozestavené ve stereu (`PAN`), korekce, jen jemná komprese
  a pojistka proti přebuzení na konci (tvrdá komprese zněla „useknutě a ploše“); hlasitost skladeb
  vyrovnává `gain` v záznamu skladby. Vysílání je „živé": pozice v programu = čas od `EPOCH` modulo délka
  programu, všichni slyší totéž; mezi skladbami znělka. Aby to sedělo i mezi zařízeními, přehrávač si
  srovná hodiny se serverem (`/radio/cas` ve Workeru), přičte zpoždění výstupu (`outputLatency`, AirPlay do
  HomePodu ~2 s; Safari ho nehlásí, proto pod tlačítkem ruční „Zpoždění reproduktoru“ 0–3 s v localStorage
  `radio-delay`, má přednost), odchylku nad 0,25 s za chodu přeladí a novou verzi `stanice.js` (ETag) načte bez přerušení. `?okno=1` = malé okno: jen skříňka
  (třída `okno` na `<html>`, nastaví ji skript v `<head>`). Na subdoméně se servíruje jen kořen, `/radio/*`
  a pár sdílených souborů (`RADIO_SHARED`), ostatní cesty 302 na indigostudio.cz; `indigostudio.cz/radio`
  301 na subdoménu. Sníh přes `/snih.js` (výjimka z pravidla níže). OG `public/radio/og.png`
  ze `scripts/og-radio.mjs`. Nová skladba = záznam v `SONGS`/`POP` (melodie, akordy, styl doprovodu, `gain`;
  hlasitost změřit renderem: refrén kolem −18,5 dB RMS, špičky pod −2,5 dB, aby nezasahovala pojistka),
  položka stupnice v `dial` stanice (koledy jazyk, pop žánr `song.dial`), `LANG_NAMES` v radio.js a štítek `.chip-<jazyk>`.
  Nová stanice = záznam ve `STATIONS` (název, `dial`, `texts` pro titulek, podnadpis a popis).
- `public/snih.js` — sníh, načítá ho vanoce.js (končí s ním, do stránek se nepřipojuje). Dvě plátna:
  pozadí (z-index -1, nad malůvkami, pod obsahem; vločky s hloubkou a paralaxou) a popředí
  (z-index 4, nad obsahem, pod nabídkami a bublinami). Z kurzoru sněží (pohybem víc), klik kamkoliv
  vyhodí hrst vloček, držené tlačítko sype dál; na dotyku klepnutí a tažení prstem. Vločky se usazují
  na horních hranách „krabic" (viditelný horní rámeček, vlastní pozadí, stín, tlačítka a pole),
  sesouvají se a přes okraje přepadají hroudy na hrany níž; klik na krabici sníh setřese, rychlý
  průjezd kurzorem ho rozhrne. Drcnutí o začátek nebo konec stránky (pružení: rychlý dojezd, kolečko,
  touchpad nebo prst za kraj, ne skok ani posuvné okno uvnitř) rozhodí ležící sníh v okně do vloček,
  které nesou jeho objem a znovu napadají. Závěje jsou na třetím plátně připnutém ke stránce (pás kolem okna
  v obalu po nejnižší hranu, aby stránku neprodloužil): Safari na iPhonu posouvá stránku mimo skript a na pevném
  plátně by závěje za hranami zaostávaly a doháněly je skoky. Závěje přilepených prvků (sticky Poptávka na úvodu)
  kreslí pevné plátno popředí. Když prvek se závějí zmizí nebo ztratí hranu (zavřená nabídka, odjetí myší
  i „přilepený“ hover po klepnutí na telefonu), sníh z něj hned vyletí do vloček (`watch` hlídá hrany se sněhem
  v okně, `scatter` je společný s drcnutím). Závěje si pamatuje karta prohlížeče (`sessionStorage["snih"]`, po
  stránkách, klíč hrany = cesta v DOM), takže vydrží obnovení i přechod jinam a zpět; zavřením karty
  zmizí. Ladění (hustota, strop závěje, sypný úhel…) v konstantách nahoře.
  Vypnuto pro `prefers-reduced-motion`.
- Vánoční share preview (do 6. 1. 2027): `og:image`/`twitter:image` vedou na `og-vanoce(-en|-vi).png`,
  /tynecko na `og-tynecko(-en|-vi).png`; zdroj `scripts/og-vanoce.mjs` (README „Regenerace OG obrázku").
  Výjimka: /prd, /vyber-ai, /eshop, /navstevnost, /starlink, /fakturace a /ai-orchestrator mají celoročně vlastní `og-prd(-en|-vi).png`, `og-vyber-ai(-en|-vi).png`,
  `og-eshop(-en|-vi).png`, `og-navstevnost(-en|-vi).png`, `og-starlink(-en|-vi).png`, `og-fakturace(-en|-vi).png` a `og-ai-orchestrator(-en|-vi).png`
  (zdroj `scripts/og-clanky.mjs`), po 6. 1. neměnit.
  Po 6. 1. vrátit na `og.png`/`og-en.png`/`og-vi.png` spolu s odpojením vanoce.js.
- Vánoční přání pro partnery a přátele (do 6. 1. 2027): `indigostudio.cz/?prani` (i `?pf`, na kterékoli
  stránce a v každém jazyce; zkratka `indg.cz/pf`). Nejdřív se ukáže karta s přáním (`GREETING` ve
  vanoce.js: fotka `public/prani/daniel-veronika.webp`, text cs/en/vi, tlačítko koledy, „Pokračovat na web"
  zavře a parametr z adresy zmizí). Náhled odkazu (titulek, popis, `og-prani(-en|-vi).jpg`) dosazuje
  Worker (`GREETING_META`), po 6. 1. sám přestane. Fotka do webu vždy bez metadat (iPhone ukládá GPS).
- Katalog návrhů stylu: `public/katalog/` = `/katalog` (i `indg.cz/katalog` přes zkracovač), veřejný,
  ale neodkazovaný: `noindex`, mimo `PAGES` a `sitemap.xml`, jen česky, bez vanoce.js a Klementa. Přehled
  `index.html` + jeden soubor na návrh (Ostré hrany, Plakát, Terminál, Noviny, Výkres, Teletext, Domovská
  stránka, Sutnar, Op-art, Proměnné písmo, Fenakistiskop, Metro, Titulky, Mocniny deseti, Pocta čtverci, Proudnice,
  City pop, Gel, Světelný prostor, Neon; od šestého inspirace z internetu, zdroj v přehledu i na stránce; 11 až 15
  animace SVG (SMIL), každý jinou technikou, zastavené při `prefers-reduced-motion` přes `pauseAnimations()`).
  Pravidla série: žádný přechod barev, žádný zaoblený roh a „nic se neopakuje“: barva, písmo ani metoda
  (rozvržení, výzdoba, interakce, zaměření) se neobjeví ve dvou návrzích ani v přehledu, uvnitř návrhu má
  každá barva i písmo jednu roli; podobné odstíny se hlídají vzdáleností barev (ΔE aspoň 10, u téměř černých
  a bílých 6). Od návrhu 16 smí návrh zaoblit roh a použít přechod nebo záři (přání zadavatele 13. 12. 2026), ale
  jen převzaté z doloženého stylu („kraď jako umělec, nekopíruj“): odkaz na styl na stránce, komentář v kódu
  u každého použití, každý návrh jinou technikou zaoblení a přechodu. Nový návrh = soubor + položka v přehledu;
  barvy, písma a metody předem porovnat s ostatními.
- Vánoční dárek pro klienta mBlue (iOS aplikace mBlue, repo `~/mblue-ios`): `public/mblue.html` = `/mblue`
  (zkratka `indg.cz/mblue` jde sama přes zkracovač), média v `public/mblue/` (dodané podklady, video bez
  osobních údajů). Jen česky, `noindex`, mimo `PAGES` a `sitemap.xml`, bez vanoce.js. Odkaz ke stažení
  je v HTML skrytý, dokud Apple aplikaci neschválí (návod v komentáři u `#download`). Sekce `#podpora`
  je Support URL a `/mblue/soukromi` Privacy Policy URL aplikace v App Store Connect: neměnit adresy.
  Videa (`*.mp4`) servíruje Worker s Range (206), jinak je Safari na iPhonu nepřehraje.
- Kniha návštěv a počítadlo = staré chatovací okno (IRC, XChat): lišta s místností (`#kniha-navstev`,
  en `#guestbook`, vi `#so-luu-but`), téma, log, vpravo počítadlo a „V místnosti", dole přezdívka + zpráva
  + emoji. Je na úvodu (sekce `#kniha`) a na `public/kniha-navstev.html` (`/en/guestbook`, `/vi/guestbook`),
  HTML okna je na všech šesti místech stejné (liší se texty, `from` a výška logu). „Celá historie ↗" na úvodu
  otevře knihu v menším samostatném okně (Chrome/Edge „obraz v obraze" bez adresního řádku, jinde popup;
  `?okno=1`: jen chat přes celé okno, smí se vložit do rámu z vlastního webu). Logika `src/kniha.js`,
  D1 `indigostudio-kniha` (binding `KNIHA`, schéma `migrations/kniha/`). Zprávy jdou na web až po schválení
  odkazem z e-mailu na info@ (Resend); odpověď studia píše `@indg.cz`. Počítadlo = unikátní návštěvníci
  za den bez cookies (denní sůl). Log, lidi a čísla vkládá Worker do prvků s `data-kniha` (HTMLRewriter),
  sdílené `public/kniha.css` a `public/kniha.js` (odeslání, emoji). Psát a číst umí i MCP server (`sign_guestbook`,
  `read_guestbook`). Emoji jsou výjimka z pravidla „bez emoji"
  jen v tomto okně (přání zadavatele). Odkaz „Kniha návštěv" je v patičce všech stránek. Okno (na úvodu celá
  sekce) má `data-nosnippet`: vzkazy nepatří do úryvků Googlu.
- Kanál článků (Atom): `public/feed.xml`, `public/en/feed.xml`, `public/vi/feed.xml` a sekce „Nejnovější články“
  na úvodu (mezi komentáři `CLANKY-NOVE:START/END`, nejnovější článek s vlastním OG obrázkem přes celou šířku,
  další tři jako karty, odkaz „Odebírat přes RSS“ a kopírování adresy). Obojí skládá
  `python3 .claude/skills/clanek/clanek.py --feed` z menu Články a hlaviček článků (JSON-LD, og:*), spouští se
  samo i při sestavení nového článku; ručně neupravovat. `<link rel="alternate" type="application/atom+xml">`
  je v hlavičce úvodu a článků, Worker posílá kanál jako `application/atom+xml`.
- Palce nahoru/dolů pod všemi články (průvodce, mrtvý internet, platby, PRD, doprava): prázdný
  `<div class="palce no-print" data-palce="<česká adresa bez />">` před sekcí `.closing` + `<script src="/palce.js" defer>`,
  stejné ve všech jazycích (výsledek je společný). Výsledek začíná na 42 (přání zadavatele). Logika `src/palce.js`
  (`GET/POST /api/palce`, povolené články v `ARTICLES`), tabulka `votes` v D1 `indigostudio-kniha`
  (`migrations/kniha/0002_palce.sql`). Čtenář = náhodný klíč v localStorage, žádná cookie. Nový článek = řádek v `ARTICLES` + prvek ve třech verzích.
- Ohlasy z jiných webů (Webmention, W3C) pod všemi články, hned pod palci: prázdný
  `<section class="ohlasy no-print" id="ohlasy" data-ohlasy="<česká adresa bez />">`, v hlavičce
  `<link rel="webmention" href="https://indigostudio.cz/api/webmention">` a `<link rel="stylesheet" href="/ohlasy.css">`
  (Worker u článků posílá endpoint i v hlavičce `Link`). Obsah (seznam, počty lajků a sdílení, ruční formulář
  „Napsali jste o článku…“, vysvětlení) vkládá Worker podle jazyka adresy, funguje bez JS. Logika `src/webmention.js`
  (`POST /api/webmention` → 202 a ověření na pozadí; formulář s `form=1` ověří hned a vrátí 303 s `?ohlas=<stav>#ohlasy`),
  tabulky `mentions` a `mention_hits` v D1 `indigostudio-kniha` (`migrations/kniha/0003_ohlasy.sql`). Ověření stáhne zdroj
  (5 s, 1 MB), najde odkaz na článek a z mikroformátů (h-entry, h-card) nebo meta značek vezme autora, titulek, datum
  a úryvek; žádné IP ani profilové obrázky. Nic se neukáže bez schválení odkazem z e-mailu na info@
  (`/api/webmention/moderace`); změněný zveřejněný ohlas jde ke schválení znovu, zmizelý zdroj (404, 410, bez odkazu)
  ohlas skryje. Lajky a sdílení jen jako počet, ohlasy společné pro všechny jazykové verze. Seznam článků = `ARTICLES`
  v `src/palce.js` + `PAGES`; `clanek.py` sekci u nového článku zapojí sám. Návrh a další fáze (Bridgy):
  `public/webmention-navrh-2026-12-10-550320a1.html` (neodkazovaná).
- Odesílání Webmention a mikroformáty: články mají značky microformats2 (`h-entry` na `<main>`, `p-name` na H1,
  `p-summary` perex, `e-content` `<article>`, `p-author h-card` jméno v řádku pod perexem, `dt-published` datum
  v nadtitulku, skrytý `u-url`), úvody `h-card` studia v patičce (`p.company`). Přidává je `microformats()`
  v `clanek.py` (i u nového článku). Po nasazení článku `clanek.py --webmention https://indigostudio.cz/<slug>`
  (`--nanecisto` jen najde endpointy) oznámí cizím webům z `<article>`, že na ně odkazujeme; jen česká verze,
  odkazy `rel="sponsored"` ne.
- Bridgy Fed (registrováno 10. 12. 2026, `fed.brid.gy/web/indigostudio.cz`): web je účet ve fediversu
  `@indg@indigostudio.cz` a na Bluesky `@indg.cz` (`did:plc:xbjiqeblo2n7quudqtzcpma2`, výchozí
  `indigostudio.cz.web.brid.gy`). Jméno ve fediversu dává `acct:indg@indigostudio.cz` v h-card úvodu (doména
  za zavináčem musí být indigostudio.cz, jinou most nepovolí). Handle na Bluesky: `indg.cz/.well-known/atproto-did`
  ve Workeru (`ATPROTO_DID`) + nastavení na fed.brid.gy/settings; přihlášení webu přes IndieAuth (indielogin.com,
  kód e-mailem na info@ díky `<link rel="me" href="mailto:info@…">` na úvodech). Tlačítko „Update profile“ na stránce
  mostu zkouší nastavit handle `indigostudio.cz`; dokud ta doména nemá záznam atproto, nic nezmění, takže
  pro indigostudio.cz atproto-did nezavádět. Od 15. 12. 2026 most `/feed.xml` nečte: smazání staženého článku
  /zaznam-prace šlo jen přes Webmention a po první Webmention most bere už jen oznámení. Nový článek proto mostu
  oznámit Webmentionem (`source` = česká adresa článku, `target` = `https://fed.brid.gy/`, endpoint
  `https://fed.brid.gy/webmention`, krok 8a skillu `/clanek`), smazaný článek (404/410) stejně; reakce odtud chodí
  jako ohlasy ke schválení.
  Profil = h-card úvodu (`u-photo` `podklady/indigo-studio-mark-square.png`, `p-note` = meta description); po změně
  profilu na stránce mostu „Update profile“. `/.well-known/webfinger` a `host-meta` vede Worker 302 na fed.brid.gy,
  ohlasy se zdrojem na brid.gy nemají denní strop na odesílatele. Ohlášení nového článku (sítě, firemní LinkedIn
  linkedin.com/company/indigostudiocz po schválení) je krok 8a skillu `/clanek`. Vypnutí: `#nobridge` v profilu
  na úvodu nebo e-mail z @indigostudio.cz.
- Měření návštěvnosti bez cookies (README „Měření návštěvnosti bez cookies"): `src/mereni.js`, D1
  `indigostudio-mereni` (binding `MERENI`, jurisdikce EU, schéma `migrations/mereni/`), přehled pro tým
  `/mereni` (`public/mereni.html`, klíč = secret `MERENI_KEY`). Otevření stránek zapisuje Worker, skript
  `public/mereni.js` vkládá Worker do každé HTML stránky sám (do stránek ho nepsat) a posílá čas na stránce,
  dočtení, kliky, rozepsané formuláře, hledání a chyby. **Ukládají se jen souhrnné počty za den** (tabulka
  `counts`), žádný otisk ani ID návštěvníka, nic do zařízení, žádná IP: po rešerši 9. 12. 2026 je to
  podmínka, aby měření obstálo bez souhlasu, jednotlivé události s identifikátorem nevracet. GPC/DNT
  a cookie `mereni=ne` (tlačítko „Neměřit mě“ v knize návštěv, `public/kniha.js`) se neměří ani
  nezapočtou do počítadla. Nový formulář: odeslání započítat
  přes `trackForm` ve `src/worker.js`, rozepsání si skript najde sám (`data-mereni` na `<form>` = název).
  Text o měření pro návštěvníky je v knize návštěv (`#jak-pocitame`, cs/en/vi) a v kapitole „Jak to děláme my“
  článku `/navstevnost` (en/vi `/analytics`): změna sběru = změna i tam.
- MCP server na `https://indigostudio.cz/mcp` (`src/mcp.js`, jen hlavní doména): Streamable HTTP bez relací
  a bez SSE, odpovědi jako JSON, CORS pro všechny. Umí obě éry protokolu: 2026-07-28 (bez handshaku, verze v `_meta`
  i v hlavičkách `MCP-Protocol-Version`/`Mcp-Method`/`Mcp-Name`, které musí sedět s tělem, `server/discover`, výsledky
  s `resultType` a `ttlMs`) i starší s `initialize` (2025-11-25 až 2024-11-05). Nová verze = `MODERN_VERSIONS`. Nástroje `search`, `list_pages`, `get_page` (stránka z `<main>` převedená
  na Markdown), `list_articles` (z `feed.xml`) a `get_company_info` (`COMPANY`, údaje z patičky); zdroje llms.txt a kanály.
  Stránky bere ze `sitemap.xml`, nová stránka nebo článek se tam objeví sám; neodkazované stránky (`/mereni`, `/mblue`…)
  přes MCP nejdou. Jediný zápis je kniha návštěv: `sign_guestbook` volá `addEntry` ze `src/kniha.js` (stejné brzdy
  jako formulář, schválení z e-mailu s „(MCP)“ v předmětu), `read_guestbook` čte jen schválené zápisy. Bez přihlášení,
  jiný zápis ani čtení z D1 tam nepatří (víc až s OAuth). Brzda 120 volání za minutu z jedné IP (`MCP_LIMIT`,
  `[[ratelimits]]` ve `wrangler.toml`), pak 429. Změna firemních údajů = i `COMPANY`. GET z prohlížeče ukáže krátký popis.
  Lokálně konfigurace „indigostudio worker – MCP“ (port 8805). Zmínka je v `llms.txt`.
- `public/doodles.js` — sdílené animované pozadí (malůvky), připojit `<script src="/doodles.js" defer>`;
  pro čtečky jeden statický popis motivů na konci `<body>` (bez aria-live)
- `public/sluzby.html` (`/en/services`, `/vi/services`) — přehled šesti služeb v kartách
  (software na míru, integrace, převzetí vývoje, hosting a provoz, weby pro podniky, školení);
  kotvy `#na-miru` atd. (en/vi `#custom`, `#integrations`, `#local-business`…) míří z menu
- `public/pruvodce.html` (`/en/guide`, `/vi/guide`) — Průvodce internetem: vzdělávací článek bez žargonu
  (internet, prohlížeč vs. vyhledávač, doména/hosting/web, SEO, AI modely/chatboti/agenti, e-mail
  a automatizace, slovníček); kotvy `#internet`, `#prohlizec`, `#web`, `#seo`, `#ai`, `#email`, `#slovnicek`
  jsou ve všech jazycích stejné. Není v menu služeb, odkaz je v patičce všech stránek.
- `public/mrtvy-internet.html` (`/en/dead-internet`, `/vi/dead-internet`) — článek (Daniel Hromada): historie
  internetu v Česku, teorie mrtvého internetu, renesance vlastních webů („ostrůvek“). Odkaz vede z průvodce
  (konec kapitoly 1), z menu Články a z patičky. Styly jako průvodce + časová osa `.timeline`.
- `public/kariera.html` (`/en/careers`, `/vi/careers`) — otevřené pozice (obchodní partner na provizi 10 %,
  smlouva o obchodním zastoupení); otevřeně vysvětluje, proč bez fixního platu. JSON-LD `JobPosting`
  (`validThrough` hlídat). Odkaz „Kariéra“ v patičce všech stránek.
- Rozšíření do prohlížeče **Jen nezbytné** (en Only Necessary, vi Chỉ cần thiết): kód v `rozsireni/jen-nezbytne/`
  (MV3, README tamtéž), na cookie liště zvolí odmítnutí, nebo jen nezbytné cookies. Pravidla: **nikdy nesouhlasí**
  (lišta jen se souhlasem zůstane), volbu „souhlas, nebo předplatné“ nechá být, nic nikam neposílá. Stránka
  `public/jen-nezbytne.html` (`/en/only-necessary`, `/vi/only-necessary`) s návodem na instalaci v režimu pro
  vývojáře, snímky okénka a ikona v `public/jen-nezbytne/`, ZIP `public/podklady/jen-nezbytne.zip` balí
  `sh scripts/rozsireni-zip.sh` (nová verze = `version` v manifestu, ZIP, verze a velikost na stránce a v JSON-LD).
  Banner na rozšíření je v kapitole 01 článku `/navstevnost` (`.promo`), položka v Projektech, záznam v `SITE`
  Klementa. Zatím jen ruční instalace; Chrome Web Store, Edge, Firefox a Safari později (účty a poplatky zakládá
  zadavatel).
- Menu „Naše služby" = panel ve dvou sloupcích (`<details class="nav-group mega">`), v každé
  stránce zvlášť mezi komentáři `MENU-SLUZBY:START/END`; liší se jen `aria-current="page"`
  u aktuální položky. Nadpisy sloupců jsou `<p class="mega-h">`, ne `<h3>` (osnova stránky má začínat H1),
  sloupec je `role="group"` s `aria-labelledby`. Změna menu = stejná úprava ve všech stránkách daného jazyka.
- `public/print.css` — tisk (Ctrl/Cmd+P) každé stránky: obsah aktuální stránky jako dokument A4, vždy světle
  (přebije barevné proměnné i tmavé logo) a úsporně: plochy barev se netisknou (kromě vzorníku a tmavých
  dlaždic na /media), Poptávka na úvodu je místo tlačítek kontakt textem; hlavička s kontaktem, patička
  s firemními údaji; skrývá navigaci,
  tlačítka, formuláře, stahování a výzdobu. Připojit `<link rel="stylesheet" href="/print.css" media="print">`
  na konec `<head>` (nová stránka taky). Třídy `.print-only` / `.no-print`. Na úvodu se místo hledání vypíše
  nabídka služeb (`.cap-print` skládá skript z `CAPS`) a sekce Kontakty se tiskne jako vizitky 90×50 mm
  s ořezovými značkami (`.bc-sheet` v sekci, 2×2: Office, Veronika, Daniel a Klement, jehož vizitka je jen
  na papíře, s e-mailem a bez telefonu); kniha návštěv se na úvodu netiskne.
- Menu „Články" (Průvodce internetem, Mrtvý internet, Jak přijímat platby, Co je to PRD? = `/prd`, en/vi `/prd`) = `<details class="nav-group">` za menu služeb,
  v každé stránce mezi komentáři `MENU-CLANKY:START/END`; nový článek = řádek ve všech stránkách daného jazyka.
  Pod 420 px se z „Projekty a reference" schová `.nav-more`, aby se menu vešlo na jeden řádek.
  V patičce je mrtvý internet česky záměrně jako „Mrtvej Internet" (přání zadavatele).
- Kopie hlavičky (menu služeb, článků, projekty, jazyk) a patičky je i na Záznamu práce (`log.indg.cz`,
  repo `~/zaznam-prace`, `public/index.html` a `public/en/index.html`, odkazy absolutní na indigostudio.cz,
  jen cs/en). Změna menu nebo patičky = stejná úprava i tam. Na Záznam práce vede jen odkaz v patičce
  všech stránek (za Rádiem Indigo, en/vi „Work log“ na `/en/`); článek o něm (`/zaznam-prace`) zadavatel
  15. 12. 2026 stáhl, do menu Články ani jako článek ho nevracet.
- `public/nav.js` — zavírá rozbalovací nabídky (služby, jazyk) kliknutím mimo a Escapem,
  bez skriptu fungují dál
- `public/cursors.js` — kurzory jen nad kartami: klasická šipka / ruka s kulatým odznakem
  (značka podle typu karty), připojit hned za doodles.js; nová karta = řádek v `CARDS`
- Maskot Klement (srdce s korunou ze značky) chodí po českých stránkách: `public/avatar.js` = tělo (SVG, fyzika
  kroků a skoků po horních hranách krabic, bubliny, zvuky ve Web Audio, měření stránky), `public/avatar-svet.js` =
  mysl ve Web Workeru (příběh, paměť, znalost webu `SITE`, repliky, otázky v prostoji, reakce na akce návštěvníka).
  Načítá ho nav.js (ne en/vi, ne `?okno=1`, `/mereni`, `/mblue`), netiskne se. Po třech klicích („Fujlek!“,
  „Kdesi?“, „Aháá!“) spadne postavička návštěvníka, Klement se ptá „Coceš?“ a vodí ho po webu (za ručičku nebo
  za sebou, na jinou stránku krajem okna); klik na návštěvníka ukáže, co se naučil. Paměť jen v `sessionStorage["klement"]`
  (karta), nic na server. Repliky šišlají záměrně a schválil je zadavatel (r → l, ch → c, š zůstává: „Ceš“), neopravovat;
  vykřičníky a hravý tón jsou u Klementa výjimka z pravidel textů. Nové místo na webu = záznam v `SITE` (sel, label,
  say, name, fact). Postavičky se nestaví nad ovládací prvky: když na hranu cíle nejde doskočit (na telefonu nad ní
  bývají odkazy z karty výš), zkusí krabici uvnitř cíle, pak obal, nakonec doběhne pod cíl; nabízí jen místa, která
  jsou na stránce vidět. Do 6. 1. 2027 sníh (API `window.__snih` ze snih.js: `piles`, `kick`, `take`, `burst`): oba
  mají sněhule, chůzí a doskokem rozkopávají závěje, v prostoji se občas koulují a Klement nabízí (střídavě s rádiem)
  postavit sněhuláka. Místo pro něj hledá `snowSpot` (široká hrana, nad ní žádný text ani ovládací prvek), hotový
  sněhulák se pamatuje po stránkách v `sessionStorage["klement"].snowmen` (kotva = cesta v DOM). Hotový sněhulák ožije (přání zadavatele
  17. 12. 2026): pozdraví, Klement žasne „Von mluví!“, pak se pohupuje, mrká, mává, občas poskočí a sám něco prohodí, na klik
  poskočí a odpoví; mluví spisovně a hlubším hláskem (repliky `SM_LINES` v avatar.js, nemá paměť ani příběh, proto ne ve vlákně). Když v prostoji
  stojí oba, Klement občas (nejvýš jednou za 2,5 min i přes stránky, `mem.glassAt`) hodí kouli do monitoru: zamíří
  přimhouřenýma očima ven z obrazovky, koule letí k návštěvníkovi a roste (perspektiva) a rozplácne se o „sklo“
  (vrstva `.av-glass` nad postavičkami a pod bublinami: placka v SVG s cákanci, kapkami a pramínky, po chvíli
  sklouzne dolů). Postavička návštěvníka sebou trhne a v její bublině vybere reakci: hodit ji zpátky (koulování
  s jedním hodem), setřít (zelená rukavice), ještě jednu (nejvýš tři za sebou), nebo „Nech toho“ (`mem.glass = "ne"`,
  do konce návštěvy už ne). Kurzor nebo prst placku přímo stírá (maska) a Klement se zaraduje. Choreografie
  (`build`, `snowfight`, `screenball`) jsou pohybové příkazy jako chůze; přeruší je klik nebo chycení a po sobě uklidí.
  Ladění: `window.__avatar` (tick, poke, spot) a `__avatar.brain.postMessage({ ev: "krav", id | ref })`
  (`id: "koule"` koulování, `id: "sklo"` koule do monitoru).
- `public/og.png` (zdroj `scripts/og.svg`), `favicon.svg`, `apple-touch-icon.png`
- Logo (od Veroniky, předloha `scripts/logo-zdroj.png`): `public/logo.svg` (celé se sloganem),
  `logo-horizontal.svg` (lišta), `logo-mark.svg` (srdce s korunou), ke každému `-dark.svg`
  pro tmavé pozadí; v HTML vždy přes `<picture>` se `<source media="(prefers-color-scheme: dark)">`.
  Barva značky Indigo `#2A018A` (tmavý režim `#B899FF`), text `#0C0D16`. Tabulka v README „Logo a barvy".
  Animované varianty (srdce tepe, barevné vlny; čisté CSS v SVG): `logo-horizontal-animated*.svg` v liště,
  `logo-animated*.svg` velké v patičce, `logo-mark-animated*.svg` jen ke stažení na /media.
  Generuje je `marketing/logo-animace/build.mjs` z výše uvedených SVG; GIF a MP4 dělá `video.mjs` tamtéž
  (zapíše je i do `public/podklady/` jako `indigo-studio-*-animated*.gif|mp4`).
- `public/media.html` — pro média: logo (SVG z `public/logo*.svg`, PNG a ZIP v `public/podklady/`),
  animované logo (bijící srdce: SVG, GIF, MP4; celé, vodorovné, srdce × světlé/tmavé), černobílá značka
  (`logo-mark-mono*.svg`, generuje `marketing/logo-animace/mono.mjs`), reklamní spoty s Klementem (sekce `#spoty`, devět spotů, zveřejněné 17.–19. 12. 2026, spot Nábor 18. 12. stažený,
  `public/podklady/indigo-studio-spot-*.mp4` 16–24 s 1080×1920 + náhled `.jpg`, na telefonu vodorovný pás, netiskne se;
  u každého odkaz na Short na YouTube), kanál YouTube **Indigo Studio `@indigostudiocz`** (účet indigo.studio.cz@gmail.com,
  v JSON-LD úvodů `sameAs` a v `COMPANY.social` v `src/mcp.js`; nová verze spotu = nové video, starou přepnout na soukromou),
  barvy, pravidla použití, kontakt; odkaz „Pro média" je v patičce všech stránek
- `public/team/` — fotky (`info.jpg`/`veronika.jpg`/`daniel.jpg`); chybí-li, web zobrazí iniciály
- `public/en/`, `public/vi/` — anglická a vietnamská kopie každé stránky (i `404.html`)
- `src/worker.js` — servíruje `public/` + bezpečnostní hlavičky + `POST /api/poptavka` + `/api/kniha`
  + přesměrování podle jazyka (`PAGES`, `languageRedirect`)
- Zkracovač `indg.cz` (+ `www.`, zóna ve stejném CF účtu, registrace Subreg): stejný Worker,
  `indg.cz/<cesta>` → 302 na `indigostudio.cz/<cesta>`; vlastní zkratky v `SHORT_LINKS` (`src/worker.js`).
  Ostatní subdomény `<sub>.indg.cz/<cesta>` → 302 na `<sub>.indigostudio.cz/<cesta>` (route `*.indg.cz/*`
  + DNS `*` AAAA 100:: přes proxy); když subdoména na indigostudio.cz nemá DNS, vede na úvod. Route běží
  i před vlastními doménami jiných Workerů na indg.cz (`log.indg.cz`): nová taková doména = řádek v `INDG_OWN_HOSTS`.
  Všechny zóny v účtu mají Always Use HTTPS a HSTS (6 měsíců, includeSubDomains) v Cloudflare, nová zóna je má vypnuté.
  `indg.cz/starlink` vede na náš doporučující odkaz Starlinku (QR kód v OG obrázku a v článku `/starlink`,
  matice `QR_STARLINK` v `scripts/og-clanky.mjs`): nový kód doporučení = jen změna cíle v `SHORT_LINKS`.
  Článek obsahuje reklamu (označená „Reklama“, `rel="sponsored"`); podle podmínek programu doporučení Starlinku
  ho nepropagovat placenou reklamou a nepoužívat logo Starlinku.
  Nameservery: Cloudflare přiděluje každé zóně vlastní dvojici — `indg.cz` má `alex`/`grace` ve vlastní
  sadě u Subregu (`SUB-20261129121702`), `indigostudio.cz` má `selah`/`syeef` (`SUB-20240522152301`).
  Volba Subregu „DNS přesměrování na Cloudflare" dá doméně tu druhou sadu a zóna pak zůstane „pending".
- Subdomény indigostudio.cz, jejichž projekt má vlastní doménu, vedou trvale (301, i s cestou) na ni: `OWN_DOMAINS`
  v `src/worker.js` (weed → webeditor.click, cipole → cipole.cz, signal-collector → signalcollector.app) + route
  `<sub>.indigostudio.cz/*` ve `wrangler.toml` (route běží před vlastní doménou Workeru jiného projektu). Nový projekt
  s doménou = řádek a route; corikali.indigostudio.cz → corikali.cz přidat, až bude corikali.cz aktivní.
  `mcp.weed.indigostudio.cz` (Worker `weed`, jiné API než mcp.webeditor.click) se nepřesměrovává.
- Online nástroje (`nastroje.`, subdomény nástrojů, `ceska-republika.`) tady nejsou: žijí
  v repozitáři `IndigoStudioCZ/nastroje` (`~/nastroje.indigostudio.cz`) na vlastním Workeru
  `nastroje`. Jejich domény do `wrangler.toml` nepřidávat — nasazení vizitky by si je přetáhlo.
- Weby místních podniků (`pho999.indigostudio.cz`, admin a e-maily zadání na `podniky.`) tady
  nejsou: žijí v soukromém repozitáři `IndigoStudioCZ/podniky` (`~/podniky.indigostudio.cz`)
  na Workeru `podniky`. Jejich domény do `wrangler.toml` nepřidávat.
- Klement jako produkt (`klement.indigostudio.cz` = prezentace, `avatar.indigostudio.cz` = Fabrika na avatary,
  ukázka, Loď, posádka Indiga) tady není: žije v `~/klement` (repo `IndigoStudioCZ/klement`) na Workeru `klement`
  (D1 `klement`). Motor tam je fork `public/avatar.js` + `avatar-svet.js` (`motor.js`, `mozek.js`, `postava.js`);
  Klement na tomto webu dál běží z původních souborů. Domény do `wrangler.toml` nepřidávat. Dev servery obou
  hostů jsou v `.claude/launch.json`.
- Květinová burza Benešov (`kvetiny.indigostudio.cz`, pilot tržiště pro květinářství) tady není:
  žije v `~/kvetiny.indigostudio.cz` na Workeru `kvetiny` (D1 `kvetiny`, R2 `kvetiny-foto`).
  Její doménu do `wrangler.toml` nepřidávat.
- Co říkali? (`corikali.indigostudio.cz`, stránka pilotu aplikace pro přeslechnutá hlášení a přihláška
  k testům) tady není: žije v `~/corikali.indigostudio.cz` (repo `IndigoStudioCZ/corikali`) na Workeru
  `corikali` (D1 `corikali` v EU). Její doménu do `wrangler.toml` nepřidávat. Dev server je v `.claude/launch.json`.
- `wrangler.toml` — Worker config (route `indigostudio.cz`, custom_domain, `send_email` binding)
- auto-deploy: Cloudflare Workers Builds (git push → CF nasadí, bez tokenu)

## Firemní údaje (zdroj pravdy pro texty na webu)

- Indigo Studio s.r.o., IČO 14389096, DIČ CZ14389096 (plátce DPH)
- Sídlo: Chudenická 1059/30, Hostivař, 102 00 Praha
- BÚ: 2802169026/2010 (Fio)
- Telefon (firemní, i WhatsApp): +420 777 407 690; Daniel +420 604 690 539,
  Veronika +420 737 176 622
- Kontakty: daniel@ / veronika@ / klement@ (Klement Pešek, AI agent studia) jsou uživatelé
  Google Workspace (Business Starter, od 29. 11. 2026, správce daniel@), info@ je skupina
  všech tří. MX vede na Google, CF Email Routing ale zůstává zapnutý kvůli podniky.
  (vypnutí by shodilo i subdoménu); detaily a co v CF neklikat v README „Email".
  `indigostudio.cz@gmail.com` už není firemní, je to Klementův osobní účet.

## Jazykové verze

- Adresy: česká `/skoleni` ↔ `/en/training` ↔ `/vi/training` — en i vi mají stejné anglické
  slugy. Zdroj pravdy pro mapování je `PAGES` v `src/worker.js`.
- Přesměrování (Worker): jen **české** adresy a jen při vstupu zvenku (ne při prokliku uvnitř
  webu, ne pro roboty a náhledy odkazů). Přednost má cookie `lang` z přepínače, jinak
  `Accept-Language`: cs/sk → čeština, vi → vietnamština, en i jakýkoli jiný jazyk → angličtina,
  bez hlavičky čeština. `/en/…` a `/vi/…` se nepřesměrovávají nikdy. 302 + `Vary`.
  `?lang=cs` na české adrese přesměrování vypne: odkazy zvenku, které mají ukázat českou
  verzi i cizincům (Klement na Redditu, chodí jen po českých stránkách).
- Přepínač jazyka = `<details class="nav-group nav-lang">` za hlavní navigací, CSS blok
  „přepínač jazyka" v každé stránce, cookie ukládá `public/nav.js` (technicky nezbytná, bez lišty).
- Každá stránka má v `<head>` `hreflang` cs/en/vi/x-default (x-default = česká adresa)
  a `og:locale` + `og:locale:alternate`; `sitemap.xml` má tytéž alternativy.
- Formuláře posílají `lang` (`/api/poptavka`, `/api/odber`): hlášky, potvrzovací e-mail
  odběru a návrat po potvrzení jsou v jazyce stránky; v poptávce je jazyk v předmětu.
- **Změna textu nebo vzhledu stránky = změna ve všech třech verzích.** Nová stránka =
  řádek v `PAGES`, tři soubory s `hreflang` a přepínačem, JSON-LD v `<head>`, záznam v `sitemap.xml`.
- Po věcné změně obsahu stránky aktualizovat `<lastmod>` v `sitemap.xml` (u článků i `dateModified`
  v JSON-LD). Logo pro strukturovaná data je `public/logo.png` (textové logo, ne favicon).
  `public/362b6bbd0fe9c5a3df0163585f568639.txt` je klíč IndexNow (Bing, Seznam), nemazat.
- Vietnamština oslovuje formálně („Quý khách", my = „chúng tôi"), angličtina věcně, americký pravopis.

## Pravidla

- **Stack je striktní:** vanilla HTML/CSS/JS, žádný build, žádné frameworky, žádné npm
  závislosti mimo `wrangler` (dev). Komentáře česky, identifikátory anglicky.
- **Texty na klienta:** vykání, stručně, asertivně, bez emoji a vykřičníků, bez žargonu.
- **Žádný box s barevným pruhem z jedné strany** (`border-left`/`border-top` v barvě a zaoblené rohy), nikde,
  ani v rozšířeních a okénkách (přání zadavatele 19. 12. 2026). Zvýraznění = tenký okraj kolem celého boxu
  a jemné pozadí, jako `.tip` v článcích.
- **Nový článek** = skill `/clanek` (`.claude/skills/clanek/`): rešerše, stopka, když zadání
  nesedí s realitou, psaní cs/en/vi, nezávislá kontrola faktů a `clanek.py --kontrola` (čísla
  v překladech, odkazy na zdroje); zveřejní se sám jen čistý článek. `clanek.py` stránky sestaví
  ze šablony posledního článku a zapojí je (menu, patičky, PAGES, sitemap, llms.txt, palce, Záznam práce).
- Po změně smoke test: `npx wrangler deploy --dry-run`.
- Deploy: push do main (Cloudflare Workers Builds) nebo `npm run deploy`.
- OG po úpravě `scripts/og.svg` přegenerovat (návod v README) — i `og-en.svg` a `og-vi.svg`.

## TODO od zadavatele

- Dodat fotky do `public/team/` (info/veronika/daniel.jpg).
- Google Workspace: do 13. 12. 2026 (konec zkušebního období) rozhodnout, jestli zůstává
  Business Starter; Veronika a Klement se poprvé přihlásí a nastaví si heslo.

## Záloha

Původní projekt **fakan** je v větvi `archive/fakan` a tagu `archive-fakan-2026-06-02`.
