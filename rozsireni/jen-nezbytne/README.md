# Jen nezbytné

Rozšíření do prohlížeče (Chrome, Edge, Brave a další na Chromiu, Manifest V3), které na cookie liště
zvolí to nejmenší, co nabízí: odmítnout vše, nebo jen nezbytné cookies. Anglicky *Only Necessary*,
vietnamsky *Chỉ cần thiết*. Stránka s návodem: [indigostudio.cz/jen-nezbytne](https://indigostudio.cz/jen-nezbytne)
(en/vi `/only-necessary`), ZIP ke stažení `public/podklady/jen-nezbytne.zip`.

## Pravidla chování

- **Nikdy nesouhlasí.** Klikne jen na odmítnutí, nebo v nastavení vypne volitelné účely a uloží volbu.
  Když lišta nabízí jen souhlas, nic neudělá a v okénku napíše proč (`noreject`).
- **„Souhlas, nebo předplatné“ (pay or OK) nechá být** (`paywall`): rozhodnutí je na člověku.
- Nic nikam neposílá, žádný `fetch`, žádný server. Ukládá jen počet odmítnutých lišt (`storage.local.count`)
  a weby, kde ho člověk vypnul (`storage.local.paused`). Stav záložky je v `storage.session`.
- Oprávnění jen `storage`, obsahové skripty na `<all_urls>` (Chrome to ukazuje jako „Číst a měnit veškerá
  vaše data na všech webech“; stránka webu to vysvětluje).

## Soubory

- `manifest.json`: MV3, `minimum_chrome_version` 111 (kvůli `world: "MAIN"`). Klíč pro Firefox
  (`browser_specific_settings`) chybí záměrně, aby Chrome v režimu pro vývojáře neukazoval varování.
- `rules.js`: pravidla pro známé správce souhlasu (`root`, `reject`, `settings`, `save`, případně `host`).
  Nové pravidlo = záznam v `JN_RULES`.
- `content.js`: jádro. Najde lištu (pravidla, pak obecně podle textu tlačítek a o cookies, i ve stínovém DOM
  a slotech), klikne na odmítnutí, případně otevře nastavení, vypne přepínače a uloží. Texty tlačítek
  porovnává po `norm()` (bez diakritiky, malá písmena) s regexy `REJECT`, `SETTINGS`, `SAVE`, `ACCEPT`
  ve více než 20 jazycích. Kontroluje každých 700 ms, po 15 s každé 2 s, nejdéle 45 s od poslední změny.
- `main.js`: pomocník v hlavním světě stránky. Kliká na odkazy `javascript:` (izolovaný svět je kvůli CSP
  spustit neumí; Usercentrics na Rohlíku).
- `background.js`: odznak ✓ na ikoně, počítadlo, stav záložky pro okénko.
- `popup.*`: okénko (stav, vypínač pro web, počet, odkazy). Texty v `_locales/{cs,en,vi}/messages.json`.
- `icons/`: `icon.svg` (48 a 128 px) a `icon-small.svg` (16 a 32 px) jsou zdroje, PNG se z nich dělají
  `rsvg-convert -w N -h N icon.svg > icon-N.png`.

## Vydání nové verze

1. Zvýšit `version` v `manifest.json`.
2. `sh scripts/rozsireni-zip.sh` (z kořene repa) zabalí ZIP do `public/podklady/` (soubory v kořeni archivu,
   bez README a SVG).
3. Na stránce `/jen-nezbytne` (cs/en/vi) přepsat verzi, datum a velikost v `.meta` a v JSON-LD
   (`softwareVersion`, `fileSize`), v `sitemap.xml` `<lastmod>`.

## Ladění

- Načíst rozbalené z této složky (`chrome://extensions`, režim pro vývojáře).
- Výpisy do konzole stránky: v konzoli service workeru rozšíření `chrome.storage.local.set({ debug: true })`,
  pak se v konzoli stránky ukazují řádky `[jen-nezbytne]` s nalezenou lištou, kroky a dobou kontroly.
- Testovalo se v Playwrightu (`channel: "chromium"`, `--load-extension`) na zhruba 60 webech (OneTrust,
  Cookiebot, Didomi, Usercentrics, CookieYes, Complianz, Seznam, Google, IKEA, Reddit, Microsoft, e-shopy
  na Shoptetu…) a na vlastních ukázkových lištách. Některé weby headless prohlížeč blokují (Alza, Heureka,
  Notino, ČSFD), ty je potřeba zkusit ručně.

## Později

Chrome Web Store (poplatek a účet zakládá zadavatel, od ledna 2027 povinná URL zásad soukromí), Edge Add-ons,
Firefox (`browser_specific_settings.gecko.id`, `data_collection_permissions: none`, pozadí přes `scripts`)
a Safari (App Store).
