---
name: clanek
description: Nový článek na indigostudio.cz. Nejdřív deep research (rešerše na webu s čísly a zdroji), podle ní popularizační článek pro majitele malých firem v češtině, angličtině a vietnamštině, zapojený do menu Články, patiček, PAGES, sitemap, llms.txt, palců a Záznamu práce; pak kontrola, commit a push. Použij, když uživatel napíše „udělej deep research a článek o…“, „napiš článek na web o…“, „nový článek…“, nebo dá titulek a tezi k ověření.
argument-hint: <téma, případně titulek, úhel pohledu, teze k ověření>
---

# Nový článek na indigostudio.cz

**Zadání: $ARGUMENTS**

Postup vychází z článků, které už na webu jsou: Průvodce internetem (`/pruvodce`), Mrtvý internet
(`/mrtvy-internet`), Jak přijímat platby (`/platby`), Co je to PRD? (`/prd`) a Jak posílat zboží
(`/doprava`). Nový článek má působit, jako by ho psal stejný autor ve stejné sérii.

Jedna věta zadání stačí. Neptej se předem. Když je něco nejasné (úhel pohledu, pro koho, titulek),
napiš do chatu 1–3 otázky, u každé výchozí volbu, podle které zatím pokračuješ, a pracuj dál.
Odpovědi zapracuj, až přijdou. Nepoužívej blokující dialog.

## 1. Rešerše

1. Podle zadání urči **titulek** (pracovní, česky) a **úhel**. Výchozí úhel: majitel malé české firmy,
   živnostník nebo malý e-shop, který tomu nerozumí a chce vědět, co má udělat. U praktických témat
   piš ze dvou pohledů, jako u plateb: co musí zařídit podnikatel a jak to vidí jeho zákazník.
2. Když zadání obsahuje tvrzení („PRD se už nepoužívá“, „boxy vytlačily kurýry“), je to **teze
   k ověření**, ne fakt. Ověř ji a podle zdrojů uprav závěr. Uživateli napiš, jestli platí, platí
   napůl, nebo neplatí (u PRD: „platí jen napůl“).
3. Spusť skill `anthropic-skills:deep-research` s českým zadáním: téma, cílovka, 3–5 oblastí
   (Česko jako první, pak EU, svět, praxe, legislativa, co se mění příští rok), „uveď konkrétní čísla
   s datem a zdroji, výstup česky“. Podklady patří do `research_notes/<Titulek>/`, souhrnná zpráva
   s návrhem osnovy článku na konci do `reports/<Titulek>.md`. Když skill není k dispozici, udělej
   totéž sám: 3–5 souběžných agentů `general-purpose`, každý jedna oblast, a pak jeden, který podklady
   shrne do zprávy.
4. Co po rešerši chtít:
   - stav k aktuálnímu měsíci a roku, starší data označit rokem, výhled na příští rok;
   - české zdroje přednostně (úřady, ČNB, ČSÚ, APEK, zákony, ceníky poskytovatelů, odborná média),
     u každého čísla URL;
   - praktické kroky, ceny jako rozpětí, nejistá a protichůdná data jasně označit.
5. Zprávu pošli uživateli (`SendUserFile`) a v chatu shrň hlavní zjištění v několika odrážkách.
   `research_notes/` a `reports/` jsou místní podklady, necommitují se.
6. Když uživatel chtěl rešerši **i** článek („udělej deep research a článek“), pokračuj rovnou psaním.
   Když chtěl jen rešerši, skonči tady a zeptej se, jestli psát článek.

## 2. Psaní (česky)

### Pro koho a jak

- Čtenář je majitel malé firmy v Česku, ne programátor. Popularizačně a bez žargonu: odborný pojem
  hned vysvětli jednou větou, nebo ho dej do slovníčku.
- Vykání („Nemusíte nabízet všechny dopravce“). Krátké věty, asertivně, věcně. Bez emoji, bez
  vykřičníků, bez marketingových superlativů. Za studio mluví „my“ jen tam, kde je to přirozené.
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
  rok nebo měsíc.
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

## 3. Překlad

- **en:** věcně, americký pravopis. Eyebrow `Article · December 9, 2026`, byline
  `Daniel Hromada, Indigo Studio · 10-minute read`, zdroje `Sources:`, drobečky `Home` (`/en/`),
  `aria-label="Breadcrumb"`.
- **vi:** formálně, čtenář „Quý khách“, my „chúng tôi“. Eyebrow `Bài viết · 9 tháng 12, 2026`,
  byline `Daniel Hromada, Indigo Studio · đọc trong mười phút`, zdroje `Nguồn:`, drobečky
  `Trang chủ` (`/vi/`), `aria-label="Đường dẫn"`.
- Čtenáři en a vi podnikají v Česku (vietnamská komunita). České služby a úřady nech v originále
  a vysvětli, případně přidej mezinárodní název v závorce (Zásilkovna (Packeta)).
- Adresy: česká `/{slovo}`, en a vi stejný anglický slug (`/doprava` → `/en/shipping`, `/vi/shipping`).

## 4. Sestavení a zapojení

Do scratchpadu dej `main-cs.html`, `main-en.html`, `main-vi.html` (celé `<main>…</main>`), případně
`extra.css`, a `spec.json` (vzor a popis polí je v hlavičce skriptu):

```bash
python3 .claude/skills/clanek/clanek.py <scratchpad>/spec.json
```

Skript vezme jako šablonu poslední článek v menu a:
- postaví tři stránky (meta, hreflang, OG obrázek jako ostatní stránky, JSON-LD `Article`, styly,
  menu a patička s `aria-current`, přepínač jazyka, `<main>`, `&nbsp;` v češtině, palce),
- přidá odkaz do menu Články a patičky všech stránek ve všech jazycích,
- doplní `PAGES` v `src/worker.js`, `public/sitemap.xml`, `public/llms.txt`, `ARTICLES` v `src/palce.js`,
- přidá odkaz do hlavičky a patičky Záznamu práce (`~/zaznam-prace`, cs a en).

Je opakovatelný: po úpravě textu ho spusť znovu, přestaví jen tři stránky. Skončí-li s „PROBLÉMY“,
oprav příčinu a spusť ho znovu. Pole `llms` je jeden řádek: `- [Titulek](https://indigostudio.cz/{slug}): popularizační článek o…`
(výčet témat, jako u ostatních článků).

## 5. Kontrola

1. `npx wrangler deploy --dry-run`.
2. Náhled `preview_start` s `indigostudio static (auto port)`: česká, anglická i vietnamská stránka,
   počítač i mobil (`resize_window` mobile, pak zpět desktop), konzole bez nových chyb, nové prvky
   a tabulky na mobilu nepřetékají.
3. Přečti si českou verzi celou ještě jednou: překlepy, opakování, žargon, vykání, čísla se zdroji.

## 6. Commit, push, nasazení

- `indigostudio.cz`: přidej jen soubory článku a zapojení (`public`, `src/worker.js`, `src/palce.js`),
  ne podklady z rešerše. Zpráva ve stylu
  `Nový článek {Titulek} (cs/en/vi): {hlavní témata čárkami}`, v těle
  `Odkaz v menu Články a v patičkách všech stránek, PAGES, sitemap, llms.txt.` Push do main nasadí
  Cloudflare sám.
- `~/zaznam-prace`: commit `Hlavička a patička: odkaz na článek {Titulek}`, push a pak
  `npx wrangler deploy` (Záznam práce se po pushi sám nenasazuje).
- Po nasazení ověř na ostrém webu: `/{slug}`, `/en/{slug}`, `/vi/{slug}` vrací 200, odkaz je v menu
  na `https://indigostudio.cz/` a na `https://log.indg.cz/`.

## 7. Předání

V závěru napiš: adresy článku (odkazy na soubory), seznam kapitol, hlavní zjištění z rešerše,
jestli platí teze ze zadání, a co je potřeba ověřit (ceny ze srovnávačů, data zákonů, která se
mohou posunout). Pak nabídni jako další krok:
- **vlastní OG obrázek** k článku (`scripts/og-clanky.mjs`, vzor `og-prd`, návod v README
  „Regenerace OG obrázku“), do té doby má článek obecný obrázek jako ostatní stránky;
- **příspěvek na LinkedIn** k článku: koncept do `~/fakan.cz/private/linkedin/prispevky.md`
  Danielovými slovy, krátké věty, bez emoji, vykřičníků a hashtagů; zveřejnit až po jeho „ano“.
