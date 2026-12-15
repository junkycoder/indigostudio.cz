---
name: clanek
description: Nový článek na indigostudio.cz. Nejdřív deep research (rešerše na webu s čísly a zdroji) a ověření, jestli zadání sedí s realitou; když nesedí, článek se nepíše. Pak popularizační článek pro majitele malých firem v češtině, angličtině a vietnamštině, nezávislá kontrola faktů a odkazů, a teprve když vše projde, zapojení do webu (menu Články, patičky, PAGES, sitemap, llms.txt, palce, Záznam práce), commit a push, pak ohlášení (Webmention, fediverse a Bluesky přes Bridgy Fed, příspěvek na firemní LinkedIn po schválení). Použij, když uživatel napíše „udělej deep research a článek o…“, „napiš článek na web o…“, „nový článek…“, nebo dá titulek a tezi k ověření.
argument-hint: <téma, případně titulek, úhel pohledu, teze k ověření>
---

# Nový článek na indigostudio.cz

**Zadání: $ARGUMENTS**

Postup vychází z článků, které už na webu jsou: Průvodce internetem (`/pruvodce`), Mrtvý internet
(`/mrtvy-internet`), Jak přijímat platby (`/platby`), Co je to PRD? (`/prd`) a Jak posílat zboží
(`/doprava`). Nový článek má působit, jako by ho psal stejný autor ve stejné sérii.

**Pravda má přednost před zadáním.** Uživatel sám říká, že občas napíše něco, co nesedí s realitou,
a nechce publikovat za každou cenu. Článek, který stojí na omylu, se nepíše. Článek s nedoloženými
fakty se nezveřejní. Když něco nesedí, řekni to rovně („Tohle nesedí: …“), ne opatrně mezi řádky.

Jedna věta zadání stačí. Neptej se předem. Když je něco nejasné (úhel pohledu, pro koho, titulek),
napiš do chatu 1–3 otázky, u každé výchozí volbu, podle které zatím pokračuješ, a pracuj dál.
Odpovědi zapracuj, až přijdou. Nepoužívej blokující dialog.

## 1. Rešerše

1. Podle zadání urči **titulek** (pracovní, česky) a **úhel**. Výchozí úhel: majitel malé české firmy,
   živnostník nebo malý e-shop, který tomu nerozumí a chce vědět, co má udělat. U praktických témat
   piš ze dvou pohledů, jako u plateb: co musí zařídit podnikatel a jak to vidí jeho zákazník.
2. Vypiš si **předpoklady zadání**: výslovná tvrzení („PRD se už nepoužívá“, „boxy vytlačily kurýry“)
   i to, co zadání mlčky bere jako dané (služba existuje, zákon platí, trend je skutečný, čísla
   sedí). Každý předpoklad je teze k ověření, ne fakt.
3. **Rychlé ověření předem.** Když je po 2–3 hledáních (`WebSearch`) zjevné, že zadání stojí na omylu,
   nespouštěj celou rešerši a jdi rovnou na stopku v kroku 2.
4. Spusť skill `anthropic-skills:deep-research` s českým zadáním: téma, cílovka, předpoklady k ověření
   (ať je rešerše výslovně potvrdí, nebo vyvrátí), 3–5 oblastí (Česko jako první, pak EU, svět,
   praxe, legislativa, co se mění příští rok), „uveď konkrétní čísla s datem a zdroji, výstup česky“.
   Podklady patří do `research_notes/<Titulek>/`, souhrnná zpráva s návrhem osnovy článku na konci
   do `reports/<Titulek>.md`. Když skill není k dispozici, udělej totéž sám: 3–5 souběžných agentů
   `general-purpose`, každý jedna oblast, a pak jeden, který podklady shrne do zprávy.
5. Co po rešerši chtít:
   - stav k aktuálnímu měsíci a roku, starší data označit rokem, výhled na příští rok;
   - české a primární zdroje přednostně (úřady, ČNB, ČSÚ, APEK, zákony, ceníky poskytovatelů),
     u každého čísla URL;
   - praktické kroky, ceny jako rozpětí, nejistá a protichůdná data jasně označit, mezery přiznat.
6. Zprávu pošli uživateli (`SendUserFile`). `research_notes/` a `reports/` jsou místní podklady,
   necommitují se.

## 2. Stopka: sedí zadání s realitou?

Podle zprávy vynes ke každému předpokladu verdikt a napiš ho do chatu spolu s hlavními zjištěními:

| Verdikt | Co dál |
|---|---|
| **platí** | piš článek |
| **platí napůl** (jádro sedí, něco přehání nebo je zastaralé) | piš s opraveným závěrem a v chatu jednou větou řekni, co se oproti zadání mění (u PRD: „platí jen napůl“) |
| **neplatí** (zdroje říkají opak) | **nepiš** |
| **nedá se doložit** (chybí spolehlivé zdroje, téma stojí na dohadech a anekdotách) | **nepiš** |

Když článek nepíšeš: napiš, jak to podle zdrojů doopravdy je (se zdroji), navrhni 1–2 jiné úhly,
které zdroje unesou, a skonči otázkou, jestli psát některý z nich. Do repa nic nepiš.

Když uživatel chtěl jen rešerši, skonči po stopce v každém případě a zeptej se, jestli psát článek.

## 3. Psaní (česky)

### Pro koho a jak

- Čtenář je majitel malé firmy v Česku, ne programátor. Popularizačně a bez žargonu: odborný pojem
  hned vysvětli jednou větou, nebo ho dej do slovníčku.
- Vykání („Nemusíte nabízet všechny dopravce“). Krátké věty, asertivně, věcně. Bez emoji, bez
  vykřičníků, bez marketingových superlativů. Za studio mluví „my“ jen tam, kde je to přirozené.
- **Jen to, co je ve zprávě se zdrojem.** Žádná čísla, data ani tvrzení z paměti. Co zpráva vede
  jako nejisté, piš jako nejisté. Odhad podávej jako odhad a řekni čí.
- Konkrétní čísla s rokem nebo měsícem. Ceny, které se mění, jako rozpětí a s radou, kde si spočítat
  přesnou cenu. Nejistotu přiznej („Termíny se mohou posunout.“, „Jde většinou o zkušenosti z praxe,
  ne o výzkum.“).
- Jména firem a služeb piš přesně tak, jak je napíše uživatel (krycí jména jsou záměr, ne překlep).
  Naše ceny do článků nepatří.
- Odkaz na související článek, kde se téma potká (doprava → platby u dobírky, průvodce → mrtvý internet).
- Česká typografie: „uvozovky“, pomlčka –, mezera v tisících (18 000), procenta s mezerou (56,6 %).
  `&nbsp;` za krátká slova v `<main>` doplní skript, v titulku a popisu se nepíšou.
- Autor je vždy Daniel Hromada. AI jako autora nezmiňuj.

### Kostra

Délka dosavadních článků: 6–11 kapitol, 1 000–2 700 slov, čtení na 8–14 minut (zhruba slova / 180,
zaokrouhlit nahoru, slovem). Poslední kapitola je obvykle Slovníček.

```html
<main>
  <div class="container">
    <nav class="crumbs" aria-label="Drobečková navigace">
      <a href="/">Úvod</a><span class="sep">/</span><span aria-current="page">{krátký název}</span>
    </nav>

    <header class="hero">
      <p class="eyebrow">Článek · 9. prosince 2026</p>
      <h1>{titulek}</h1>
      <p class="lead">{3–4 věty: proč to čtenáře pálí a co v článku najde. Končí „Projdeme…“ nebo „Vysvětlíme…“}</p>
      <p class="byline">Daniel Hromada, Indigo Studio · čtení na deset minut</p>
    </header>

    <nav class="toc" aria-label="Obsah">
      <ol>
        <li><a href="#{id}"><span class="n">1</span>{název kapitoly}</a></li>
      </ol>
    </nav>

    <article class="guide">
      <section class="chapter" id="{id}" aria-labelledby="h-{id}">
        <p class="num">01</p>
        <h2 id="h-{id}">{název kapitoly}</h2>
        <p>…</p>
        <p class="src">Zdroje: <a href="…" rel="noopener">{název zdroje}</a> (2026), …</p>
      </section>
    </article>

    <section class="closing" id="poptavka" aria-labelledby="closing-title">
      <div>
        <h2 id="closing-title">{otázka, např. Chcete platby na&nbsp;svém webu?}</h2>
        <p>{2 věty: co pro to uděláme my}</p>
      </div>
      <div class="actions">
        <a class="button ghost" href="/sluzby#{kotva}">{služba}</a>
        <a class="button" data-mail="{předmět}" href="mailto:info@indigostudio.cz?subject={předmět v URL}">Napsat na&nbsp;info@indigostudio.cz</a>
      </div>
    </section>
  </div>
</main>
```

- `id` kapitol česky bez diakritiky (`doma`, `cena`, `historie`), ve všech třech jazycích stejné.
- Pod každou kapitolou s fakty `<p class="src">Zdroje: …</p>`: jméno zdroje jako odkaz, v závorce
  rok nebo měsíc. Každé číslo v kapitole musí mít zdroj v jejím odstavci Zdroje.
- Palce (`data-palce`) do `<main>` psát nemusíš, skript je vloží před závěrečnou výzvu.
- Kotvy služeb pro závěr: `#na-miru`, `#integrace`, `#prevzeti`, `#hosting`, `#podniky`, `#skoleni`
  (en/vi `/en/services#custom`, `#integrations`, `#takeover`, `#hosting`, `#local-business`, `#training`),
  nebo celá stránka (`/hosting`, `/skoleni`).

### Hotové prvky (styly už ve stránce jsou)

Markup zkopíruj z článku, kde se prvek používá (`grep -n 'class="facts"' public/*.html`).

| Prvek | K čemu | Vzor |
|---|---|---|
| `.facts` > `.fact` (`<strong>` + `<span>`) | 3–6 velkých čísel na začátku | doprava, platby |
| `.tip` (`<strong>` + `<p>`) | praktické doporučení, „rozumné minimum“ | doprava, platby |
| `ul.list` s `<strong>` na začátku položky | výčet s krátkým vysvětlením | doprava |
| `ol.parts` (`<li><h3>` + `<p>`) | možnosti nebo kroky jako karty | doprava, prd |
| `.compare` > `.cmp` | srovnání dvou věcí vedle sebe | pruvodce, platby |
| `.flow` > `.flow-step` | postup v krocích | pruvodce, platby |
| `.timeline` | historie v letech | mrtvy-internet, prd |
| `.ctable-wrap` > `table.ctable` | tabulka (země, ceny, pravidla) | doprava |
| `.paymock`, `.shipmock` | ukázka pokladny nebo výběru dopravy | platby, doprava |
| `.mock` | okno prohlížeče s vyhledávačem | pruvodce |
| `dl.glossary` (`<div><dt><dd>`) | slovníček | doprava, platby |

Nový vizuální prvek jen tehdy, když text bez něj nejde pochopit. Jeho styly napiš do `extra.css`
s komentářem `/* ---- Článek {Název}: {co to je} ---- */` a se stejnými proměnnými (`--surface`,
`--border`, `--accent`, `--fg-muted`…). Skript upozorní na třídy bez stylu.

Hotový text ulož do scratchpadu jako `main-cs.html` (celé `<main>…</main>`).

## 4. Kontrola faktů

Ověřuje někdo jiný než autor: spusť **nového** agenta `general-purpose` (ne fork). Nedávej mu
zprávu z rešerše ani své závěry, jen hotový text, aby ověřoval proti zdrojům, a ne proti podkladům,
ze kterých text vznikl. Zadání:

> Jsi nezávislý ověřovatel faktů. Přečti článek `{cesta k main-cs.html}` (HTML, česky, web
> indigostudio.cz, stav k {měsíc rok}). Autorovi nevěř.
> 1. Vypiš každé ověřitelné tvrzení: číslo, procento, cenu, datum, lhůtu, zákon nebo nařízení a co
>    z něj plyne, co firma nebo služba nabízí a od kdy, historický údaj, „první, největší, nejvíc“.
> 2. U každého otevři zdroje z odstavce „Zdroje:“ pod jeho kapitolou a najdi místo, kde to stojí.
>    Když tam není, hledej na webu, přednostně primární zdroj (úřad, zákon, ceník, studie).
>    Údaj bývá ve sbalené části stránky (rozbalovací seznam oznámení): prohledej celý text stránky
>    včetně skrytého, ne jen to, co je vidět. Web, který robota nepustí, otevři ve vestavěném
>    prohlížeči. Ověření proti robotům (CAPTCHA, „Just a moment…“) neobcházej, hledej jiný zdroj.
> 3. Verdikt: POTVRZENO (zdroj říká totéž), JINAK (zdroj říká něco jiného: co a kde),
>    ZASTARALÉ (dnes platí něco jiného), PŘEHNANÉ (zdroj je opatrnější, např. odhad podaný jako
>    fakt), NEDOLOŽENO (spolehlivý zdroj jsi nenašel).
> 4. Odkaz, který nejde otevřít nebo nevede na uvedený obsah, označ.
> Tabulku (tvrzení | kapitola | verdikt | URL | poznámka) ulož do `{reports/<Titulek> – kontrola faktů.md}`
> a vrať počty verdiktů a seznam všeho, co není POTVRZENO. V článku nic neopravuj.

Co s výsledkem:
- **JINAK, ZASTARALÉ:** oprav podle zdroje a zdroj doplň do odstavce Zdroje.
- **PŘEHNANÉ:** zmírni (odhad jako odhad, s tím, kdo ho dělá).
- **NEDOLOŽENO:** vyškrtni, nebo přepiš tak, aby netvrdil víc, než jde doložit.
- Když oprava mění závěr článku nebo vyvrací předpoklad zadání, vrať se ke stopce v kroku 2.
- Když bylo oprav víc než pět, pusť kontrolu znovu na celý opravený text.

## 5. Překlad a kontrola překladu

Překládej až text, který prošel kontrolou faktů.

- **en:** věcně, americký pravopis. Eyebrow `Article · December 9, 2026`, byline
  `Daniel Hromada, Indigo Studio · 10-minute read`, zdroje `Sources:`, drobečky `Home` (`/en/`),
  `aria-label="Breadcrumb"`.
- **vi:** formálně, čtenář „Quý khách“, my „chúng tôi“. Eyebrow `Bài viết · 9 tháng 12, 2026`,
  byline `Daniel Hromada, Indigo Studio · đọc trong mười phút`, zdroje `Nguồn:`, drobečky
  `Trang chủ` (`/vi/`), `aria-label="Đường dẫn"`.
- Čtenáři en a vi podnikají v Česku (vietnamská komunita). České služby a úřady nech v originále
  a vysvětli, případně přidej mezinárodní název v závorce (Zásilkovna (Packeta)).
- Překlad nic nepřidává ani neubírá: stejná tvrzení, stejná čísla, stejné zdroje.
- Adresy: česká `/{slovo}`, en a vi stejný anglický slug (`/doprava` → `/en/shipping`, `/vi/shipping`).

Pak připrav `spec.json` (vzor a popis polí je v hlavičce skriptu) a spusť kontrolu, která nic nestaví:

```bash
python3 .claude/skills/clanek/clanek.py <scratchpad>/spec.json --kontrola
```

- **Čísla:** vypíše čísla, která jsou jen v některé jazykové verzi, s kontextem. Jiný zápis je
  v pořádku (14:00 a 2 p.m., 90. léta a 1990s), jiný údaj nebo věta navíc v překladu se opraví.
- **Odkazy:** `NEFUNGUJE` (404, neexistující doména) nahraď funkčním zdrojem, nebo tvrzení vyškrtni.
  „Robota nepustí“ otevři ve vestavěném prohlížeči (`get_page_text`) a ověř, že stránka existuje
  a říká to, co tvrdíme.

## 6. Stopka: smí se to zveřejnit?

Zveřejni sám, bez ptaní, jen když platí všechno:
- předpoklady zadání **platí** nebo **platí napůl** a napůl jsi uživateli řekl;
- po opravách v textu nezůstalo nic, co kontrola faktů nevedla jako POTVRZENO;
- žádný odkaz na zdroj nevede na 404 a stránky, které robota nepustí, jsi ověřil v prohlížeči;
- rozdíly čísel mezi jazyky jsou jen jiný zápis.

Jinak **nezveřejňuj**: do repa nic nezapisuj, nic necommituj. Napiš, co je sporné (tvrzení, co říká
zdroj, co navrhuješ), pošli tabulku kontroly faktů (`SendUserFile`) a zeptej se, jestli to zveřejnit
s navrženou úpravou, nebo jinak. Zveřejni až po výslovném „ano“.

## 7. Sestavení, zapojení a technická kontrola

```bash
python3 .claude/skills/clanek/clanek.py <scratchpad>/spec.json
```

Skript vezme jako šablonu poslední článek v menu a:
- postaví tři stránky (meta, hreflang, OG obrázek jako ostatní stránky, JSON-LD `Article`, styly,
  menu a patička s `aria-current`, přepínač jazyka, `<main>`, `&nbsp;` v češtině, palce),
- přidá odkaz do menu Články a patičky všech stránek ve všech jazycích,
- doplní `PAGES` v `src/worker.js`, `public/sitemap.xml`, `public/llms.txt`, `ARTICLES` v `src/palce.js`,
- přidá odkaz do hlavičky a patičky Záznamu práce (`~/zaznam-prace`, cs a en).
- přestaví kanál článků `public/feed.xml`, `public/en/feed.xml`, `public/vi/feed.xml` (Atom) a blok
  „Nejnovější články“ na úvodu všech tří jazyků (mezi značkami `CLANKY-NOVE`): nejnovější článek s vlastním
  OG obrázkem přes celou šířku, další tři jako karty. Samostatně: `clanek.py --feed`.

Je opakovatelný: po úpravě textu ho spusť znovu, přestaví jen tři stránky. Skončí-li s „PROBLÉMY“,
oprav příčinu a spusť ho znovu. Pole `llms` je jeden řádek: `- [Titulek](https://indigostudio.cz/{slug}): popularizační článek o…`
(výčet témat, jako u ostatních článků).

Pak:
1. `npx wrangler deploy --dry-run`.
2. Náhled `preview_start` s `indigostudio static (auto port)`: česká, anglická i vietnamská stránka,
   počítač i mobil (`resize_window` mobile, pak zpět desktop), konzole bez nových chyb, nové prvky
   a tabulky na mobilu nepřetékají.
3. Přečti si českou verzi celou ještě jednou: překlepy, opakování, žargon, vykání.

## 8. Commit, push, nasazení

- `indigostudio.cz`: přidej jen soubory článku a zapojení (`public`, `src/worker.js`, `src/palce.js`),
  ne podklady z rešerše. Zpráva ve stylu
  `Nový článek {Titulek} (cs/en/vi): {hlavní témata čárkami}`, v těle
  `Odkaz v menu Články a v patičkách všech stránek, PAGES, sitemap, llms.txt.` a výsledek kontroly
  faktů jednou větou. Push do main nasadí Cloudflare sám.
- `~/zaznam-prace`: commit `Hlavička a patička: odkaz na článek {Titulek}`, push a pak
  `npx wrangler deploy` (Záznam práce se po pushi sám nenasazuje).
- Po nasazení ověř na ostrém webu: `/{slug}`, `/en/{slug}`, `/vi/{slug}` vrací 200, odkaz je v menu
  na `https://indigostudio.cz/` a na `https://log.indg.cz/`.
- Až článek na ostrém webu běží, oznam ho webům, na které odkazuje (Webmention, jen česká verze):
  `python3 .claude/skills/clanek/clanek.py --webmention https://indigostudio.cz/{slug}`.
  Většina zdrojů endpoint nemá, to je v pořádku; do předání napiš, kolik oznámení odešlo a kam.

## 8a. Ohlášení na sítích

Web má vlastní účty, které článek nesou dál. Fediverse a Bluesky jdou po oznámení mostu, LinkedIn jen po schválení.

- **Fediverse `@indg@indigostudio.cz` a Bluesky `@indg.cz`** (Bridgy Fed, stránka mostu
  `https://fed.brid.gy/web/indigostudio.cz`): od 15. 12. 2026 most `/feed.xml` nečte (po Webmention, kterou se mazal
  stažený článek, čeká na oznámení u každého článku). Až článek na ostrém webu běží, oznam ho mostu, jen česká verze:
  `curl -s -X POST https://fed.brid.gy/webmention --data-urlencode "source=https://indigostudio.cz/{slug}" --data-urlencode "target=https://fed.brid.gy/"`
  (odpověď 202). Most z mikroformátů článku (`h-entry`) udělá příspěvek s odkazem. Za pár minut ověř, že je venku:
  `curl -s "https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed?actor=did:plc:xbjiqeblo2n7quudqtzcpma2&limit=5"`
  (hledej `https://indigostudio.cz/{slug}`). Most vezme jen stránku se zpětným odkazem na `https://fed.brid.gy`: skrytý
  `<a class="u-bridgy-fed" href="https://fed.brid.gy/" hidden="from-humans"></a>` v hlavičce článku vkládá `clanek.py` sám.
  Když příspěvek venku není, napiš do předání proč.
  Stažený článek se z fediversu a Bluesky maže stejně: nejdřív ať vrací 404 nebo 410, pak stejná Webmention.
- **Firemní LinkedIn** (`https://www.linkedin.com/company/indigostudiocz`, ID 145518073): připrav příspěvek
  za studio („my“, vykání, česky), 3–5 krátkých vět: co článek čtenáři vyřeší, jedno konkrétní číslo
  nebo zjištění z rešerše, odkaz `https://indigostudio.cz/{slug}` na konci (náhled s OG obrázkem si LinkedIn
  udělá sám). Bez emoji, vykřičníků a hashtagů, žádná čísla, která v článku nejsou. Koncept ulož do
  `marketing/linkedin/firma-prispevky.md` (nahoru, s datem a adresou článku) a ukaž ho v chatu.
  **Zveřejni až po výslovném „ano“ k tomuto konkrétnímu textu** (pravidlo „AI připraví, člověk potvrdí“).
  Pak v Claude in Chrome: zkontroluj, čí účet je přihlášený (odkaz `/in/…` ve feedu); správcem stránky je
  Daniel, profil s Klementem příspěvek za firmu nepošle, případně `select_browser` na Danielův profil.
  Na `https://www.linkedin.com/company/145518073/admin/page-posts/published/` zvol „Začít příspěvek“, ověř,
  že autor je Indigo Studio (ne Daniel osobně), vlož text, počkej na náhled odkazu a odešli. Do předání
  dej odkaz na zveřejněný příspěvek. Když „ano“ nepřijde, koncept zůstane v souboru a v předání.

## 9. Předání

V závěru napiš: adresy článku (odkazy na soubory), seznam kapitol, hlavní zjištění z rešerše,
verdikt k předpokladům zadání a výsledek kontroly faktů (kolik tvrzení, kolik potvrzeno, co se
opravilo nebo vyškrtlo, odkaz na tabulku). Zmiň, co se může brzy změnit (ceny, termíny zákonů).
Pak nabídni jako další krok:
- **vlastní OG obrázek** k článku (`scripts/og-clanky.mjs`, vzory `og-prd` a `og-vyber-ai`, návod v README
  „Regenerace OG obrázku“), do té doby má článek obecný obrázek jako ostatní stránky; soubor
  `public/og-<česká adresa>(-en|-vi).png` pak `clanek.py` při dalším sestavení použije sám;
- **osobní příspěvek Daniela na LinkedIn** k článku (vedle firemního z kroku 8a): koncept do
  `~/fakan.cz/private/linkedin/prispevky.md` Danielovými slovy, krátké věty, bez emoji, vykřičníků
  a hashtagů; zveřejnit až po jeho „ano“.

V předání uveď i stav ohlášení: kolik Webmention odešlo, jestli je článek už na Bluesky a ve fediversu,
a firemní LinkedIn (odkaz na příspěvek, nebo koncept čekající na schválení).
