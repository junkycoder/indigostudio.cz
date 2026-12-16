# indigostudio.cz

Statická vizitka studia **Indigo Studio s.r.o.** — jedna stránka, dark/light
(podle systému), mobile-friendly, OG share preview, poptávkový formulář.
Servíruje ji jeden Cloudflare Worker.

## Struktura

```
public/            statika (servíruje asset binding)
  index.html       vizitka — celá stránka (inline CSS + JS, žádný build)
  og.png           share preview 1200×630 (og-en.png, og-vi.png)
  logo.svg         logo celé (srdce s korunou, název, slogan „Tvoříme srdcem.") — světlé
  logo-dark.svg    totéž pro tmavé pozadí
  logo-horizontal(-dark).svg  vodorovná verze do lišty (bez sloganu)
  logo-mark(-dark).svg        samotná značka (srdce s korunou)
  logo.png         logo 1024×1024 na bílé (JSON-LD pro vyhledávače)
  favicon.svg      značka, v tmavém režimu prohlížeče světlejší
  media.html       pro média: logo ke stažení, barvy, pravidla použití (+ en/, vi/)
  kniha-navstev.html  kniha návštěv a počítadlo (en/vi: guestbook.html); kniha.css a kniha.js sdílí s úvodem
  print.css        tisk (Ctrl/Cmd+P) všech stránek: obsah jako dokument A4, vždy světle; na úvodu
                   sekce Kontakty jako vizitky 90×50 mm s ořezovými značkami
  podklady/        PNG loga ve vysokém rozlišení a ZIP se vším pro /media
  vanoce/          vánoční motivy (dodané webp, neupravovat) pro vanoce.js a /tynecko
  vanoce.js        sezónní vánoční výzdoba všech stránek (do 6. 1. 2027); rádio má odkaz v patičce, ne na větvi
  radio/           Rádio Indigo na radio.indigostudio.cz (stránka, přehrávač radio.js, stanice a noty stanice.js, og.png)
  snih.js          sníh (načítá ho vanoce.js): v pozadí, z kurzoru a kliknutím, závěje na horních hranách prvků
  og-vanoce*.png, og-tynecko*.png  vánoční share preview (do 6. 1. 2027)
  og-prani*.jpg, prani/  vánoční přání na odkazu ?prani (náhled pro sdílení, fotka do karty)
  apple-touch-icon.png
  robots.txt, sitemap.xml
  team/            fotky týmu (info.jpg / veronika.jpg / daniel.jpg) — viz team/README.txt
  en/, vi/         anglická a vietnamská verze všech stránek (/en/training, /vi/training …)
src/worker.js      Worker: servíruje public/ + bezpečnostní hlavičky + POST /api/poptavka
                   + přesměrování podle jazyka
src/kniha.js       kniha návštěv (POST /api/kniha, moderace) + počítadlo návštěvníků (D1 KNIHA)
src/mereni.js      měření návštěvnosti bez cookies (D1 MERENI, přehled /mereni); public/mereni.js v prohlížeči
scripts/og.svg     zdroj pro og.png (regenerace viz níž)
scripts/logo-zdroj.png  předloha loga od Veroniky (rastr), z ní vektorizované public/logo*.svg
wrangler.toml      Worker config (route, send_email binding)
```

Stack: vanilla HTML/CSS/JS, žádný build step, žádné frameworky.

## Vývoj

```bash
npm install
npm run dev        # wrangler dev — lokální náhled
```

## Deploy

**Automaticky (Cloudflare Workers Builds):** push do `main` → Cloudflare sám
nasadí. Bez tokenu a bez secretů. Jednorázové propojení v dashboardu:

1. CF dashboard → **Workers & Pages** → Worker `indigostudio` → **Settings** → **Builds**.
2. **Connect** → GitHub → repo `junkycoder/indigostudio.cz`, branch `main`.
3. Deploy command: `npx wrangler deploy` (build command nech prázdný, root `/`).
4. Save. Každý push do `main` se od teď nasadí automaticky.

**Ručně:**
```bash
npm run deploy     # wrangler deploy
```

## Poptávkový formulář

`POST /api/poptavka` ({name, email, message}) → Worker pošle e-mail přes
**Resend** (HTTP API) na `info@indigostudio.cz`. Bez nastaveného `RESEND_API_KEY`
spadne na Cloudflare `send_email` fallback (`hromada.dan@gmail.com`). Honeypot
pole `company` + validace proti spamu. Adresy se mění v `src/worker.js`
(`MAIL_FROM` / `MAIL_TO` / `MAIL_TO_FALLBACK`). Nastavení mailu viz níž.

## Kniha návštěv a počítadlo

Kniha vypadá jako staré chatovací okno (IRC, XChat): lišta s názvem místnosti, téma, log zpráv
(čas, `<přezdívka>`, oddělovač dne, odpovědi studia od `@indg.cz`, dole váš příchod do místnosti),
vpravo počítadlo a lidé v místnosti, dole řádek pro psaní s emoji. Je na úvodu a na stránce
`/kniha-navstev` (`/en/guestbook`, `/vi/guestbook`) s delší historií po 30 zprávách. Odkaz „Celá historie ↗"
z úvodu ji otevře v menším samostatném okně: v Chromu a Edge okno „obraz v obraze" (Document Picture-in-Picture,
bez adresního řádku, drží se nad ostatními, zavře se s úvodní stránkou) s knihou v rámu, jinde vyskakovací okno.
`?okno=1` = jen chat přes celé okno, `noindex`, `X-Frame-Options: SAMEORIGIN` (jinde zůstává `DENY`).
Na telefonu a bez JS se otevře jako běžná stránka.
Logika v `src/kniha.js`, data v D1 `indigostudio-kniha` (binding `KNIHA`, schéma `migrations/kniha/`).

- **Zpráva:** `POST /api/kniha` (přezdívka, zpráva, `from` = home | book, honeypot `company`). Uloží se jako
  neschválená a na `info@indigostudio.cz` přijde přes Resend e-mail s odkazem na moderaci
  (`/api/kniha/moderace?t=…`): Zveřejnit, odpověď studia, Skrýt, Smazat. GET odkazu nic nemění.
  Neschválené zprávy se po 30 dnech samy smažou. Brzdy: 10 zpráv z připojení za den, 20 neschválených
  za hodinu celkem. Formulář funguje i bez JS (303 zpět s `?kniha=<stav>#chat`), `public/kniha.js` ho
  odesílá na pozadí, přidává výběr emoji a vlastní zprávu ukáže hned s poznámkou „čeká na schválení".
- **Počítadlo:** unikátní návštěvníci za den napříč webem. Počítá Worker jen skutečné otevření stránky
  (`Sec-Fetch-Dest: document`, bez robotů a přednačítání). Bez cookies a bez IP: otisk
  `sha256(denní sůl | IP | User-Agent)`, sůl i otisky se další den mažou. Den = pražský čas.
- **Zobrazení:** log, lidi a čísla vkládá Worker do HTML (HTMLRewriter) do prvků s `data-kniha`,
  úvod a kniha proto jdou bez `ETag` s `Cache-Control: private, no-cache`. Log má
  `flex-direction: column-reverse` (drží se dole i bez JS), proto je v HTML nejnovější řádek první.
  Pomalá nebo nedostupná databáze stránku nezdrží (1,5 s), počítadlo pak zůstane skryté.

Schéma (jednou, nová databáze):

```bash
npx wrangler d1 execute indigostudio-kniha --remote --file=migrations/kniha/0001_kniha.sql
```

Lokálně stejný příkaz s `--local`. Zápis přes web lokálně skončí hláškou „nejde uložit" (bez
`RESEND_API_KEY`); moderaci jde zkoušet na zápisu vloženém rovnou do lokální D1.

## Měření návštěvnosti bez cookies

Vlastní měření místo Google Analytics: bez cookies, bez identifikátoru návštěvníka, bez ukládání čehokoli
do zařízení a bez IP adres. Ukládají se **jen souhrnné počty za den** (tabulka `counts`: den, co, stránka,
upřesnění → kolikrát), data jen v EU (D1 `indigostudio-mereni` založená s `--jurisdiction eu`, binding
`MERENI`, schéma `migrations/mereni/`). Logika a seznam metrik v `src/mereni.js`, skript pro prohlížeč
`public/mereni.js`, přehled pro tým na `/mereni` (`public/mereni.html`, nikde neodkazovaný, `noindex`).

Proč souhrny: rešerše z 9. 12. 2026 (EDPB 2/2023 odst. 33, ÚOOÚ, CNIL, Digitální omnibus) ukázala, že
skript s denním otiskem návštěvníka by v Česku bez souhlasu neobstál a otisk je pseudonymní osobní údaj.
Měření proto běží ve variantě B: co vidí server sám, počítá server; skript posílá jen anonymní počty;
každý si měření může vypnout. První verze (jednotlivé události s denním otiskem) běžela jen ráno
9. 12. 2026 a její tabulka `events` je smazaná (`0002_souhrny.sql`). Změna sběru = změna i textu
„Jak měříme návštěvnost“ v knize návštěv (`#jak-pocitame`, cs/en/vi).

- **Otevření stránky** započte Worker na serveru (navigace prohlížeče podle `Sec-Fetch-Dest`, bez robotů
  a přednačítání, i odpověď 304 z mezipaměti). Funguje bez JavaScriptu i s blokátory. Počítá zobrazení
  po hodinách, 404 (s odkazující stránkou nebo doménou) a prokliky mezi stránkami (z Refereru).
- **Návštěva** = otevření stránky, které nepřišlo prokliknutím z našeho webu. Jen u ní se počítá zdroj
  (`utm_source`, jinak doména odkazujícího webu, jinak přímo; i `gclid`, `fbclid`, `?prani`), kampaň
  (`utm_*`) a hrubé údaje o zařízení (země a kraj z Cloudflare, typ zařízení, rodina prohlížeče a systému,
  jazyk prohlížeče). Údaje o zařízení jen za celý web, ne po stránkách. Odchody přehled jen odhadne
  (zobrazení minus prokliky dál).
- **Co se děje na stránce** posílá `public/mereni.js` (`sendBeacon` na `POST /api/mereni`, bez ID):
  aktivní čas a dosažené mezníky dočtení 25/50/75/100 %, kliky na odkazy, tlačítka a menu s místem
  na stránce (menu, patička, `#sekce`), rozepsané formuláře, hledání v nabídce služeb na úvodu
  (s e-mailem nebo číslem se zahodí), chyby JS. Skript do HTML vkládá Worker (HTMLRewriter), do stránek
  ho není potřeba psát. Vlastní název prvku: `data-mereni="…"`, vlastní oblast: `data-mereni-oblast="…"`.
- **Na serveru** se navíc započte odeslaný formulář (jen když projde: poptávka, odběr, kniha) a otevření
  zkratky `indg.cz/…` (QR kódy).
- **Lidé** v přehledu = počítadlo knihy návštěv (`KNIHA`, tabulka `visits`: denní unikáty z otisku se solí,
  která se další den maže). Jen za celý web.
- **Neměří se:** prohlížeče s Global Privacy Control nebo Do Not Track, `/mereni`, `/lada-poc`,
  kniha v samostatném okně (`?okno`) a kdokoli s cookie `mereni=ne`: návštěvníci si ji uloží tlačítkem
  „Neměřit mě“ v knize návštěv (`#jak-pocitame`, `public/kniha.js`), tým v přehledu. Takový prohlížeč
  nezapočte ani počítadlo.
- **Přehled** bere data z `GET /api/mereni/prehled?od=&do=&cesta=` s hlavičkou
  `Authorization: Bearer <MERENI_KEY>`. Klíč je secret Workeru, prohlížeč týmu si ho pamatuje
  (lze ho předat i odkazem `/mereni#klic=…`, z adresy hned zmizí). Přehled se sám neobnovuje (šetří čtení D1).
- **Online nástroje** (repozitář `IndigoStudioCZ/nastroje`, vlastní Worker) zapisují do stejné databáze
  stejným způsobem, stránky s doménou (`dph.indigostudio.cz/`, `nastroje.indigostudio.cz/dph`). Navíc
  `tool_use` (nástroj se opravdu použil: na stránce, v náhledu v přehledu nástrojů, v aplikaci)
  a `app_open` (otevření jako nainstalovaná aplikace). Přehled je ukazuje v kartě „Online nástroje“.
- **Úklid:** souhrny starší než 25 měsíců se mažou jednou denně.

Jednorázové nastavení:

```bash
npx wrangler d1 execute indigostudio-mereni --remote --file=migrations/mereni/0001_mereni.sql
npx wrangler d1 execute indigostudio-mereni --remote --file=migrations/mereni/0002_souhrny.sql
npx wrangler secret put MERENI_KEY
```

Lokálně migrace s `--local` a klíč v `.dev.vars` (`MERENI_KEY=…`, necommitovat).

## Logo a barvy

Logo navrhla Veronika (předloha `scripts/logo-zdroj.png`), na web je převedené do vektoru
(potrace). Barvy jsou odebrané pipetou z loga:

| | světlý režim | tmavý režim |
|---|---|---|
| Indigo (značka, „Studio", akcent) | `#2A018A` | `#B899FF` |
| Text („Indigo", slogan) | `#0C0D16` | `#F4F2FA` |
| Tlačítka (plná) | `#2A018A`, bílý text | `#B899FF`, text `#0E0C16` |

Logo existuje jen pro světlé pozadí, tmavé varianty (`*-dark.svg`) mají stejné tvary
ve světlejších barvách. Stránky přepínají variantu přes `<picture>` a
`prefers-color-scheme`.

Pro novináře a partnery je vše ke stažení na [/media](https://indigostudio.cz/media).
Po změně loga přegenerovat `public/podklady/` (PNG přes `rsvg-convert`, ZIP se SVG, PNG a `barvy.txt`).
Animované logo: `node marketing/logo-animace/build.mjs` (SVG) a `node marketing/logo-animace/video.mjs`
(GIF a MP4, zapíše je i do `public/podklady/`); do ZIPu patří i animovaná SVG (`*-animated*.svg`).
Černobílá značka (srdce v půlce tepu se šedými vlnami, jako tónovaná ikona iOS aplikace):
`node marketing/logo-animace/mono.mjs` (po `build.mjs`) zapíše `public/logo-mark-mono*.svg` a PNG do `public/podklady/`.

### Regenerace OG obrázku

Po úpravě `scripts/og.svg` (a jazykových kopií `og-en.svg`, `og-vi.svg`):
```bash
for f in og og-en og-vi; do node -e "const s=require('sharp');s(require('fs').readFileSync('scripts/$f.svg')).png().toFile('public/$f.png')"; done
```

Vánoční varianty (`public/og-vanoce*.png` pro celý web, `public/og-tynecko*.png` pro /tynecko,
`public/og-prani*.jpg` pro odkaz s vánočním přáním `?prani`) skládá `scripts/og-vanoce.mjs` z loga
ve `scripts/og*.svg`, motivů v `public/vanoce/` a fotky v `public/prani/`.
Renderuje je headless Chrome, protože sharp webp ve SVG nevykreslí:
```bash
node scripts/og-vanoce.mjs
```
Jen jedna sada (`vanoce`, `tynecko` nebo `prani`):
```bash
node scripts/og-vanoce.mjs prani
```
Články s vlastním obrázkem (`public/og-prd*.png` pro /prd, `public/og-vyber-ai*.png` pro /vyber-ai, `public/og-eshop*.png` pro /eshop, `public/og-navstevnost*.png` pro /navstevnost, `public/og-starlink*.png` pro /starlink s QR kódem na `indg.cz/starlink`, `public/og-fakturace*.png` pro /fakturace, `public/og-ai-orchestrator*.png` pro /ai-orchestrator)
generuje `scripts/og-clanky.mjs` (celovektorové, sharp); nový článek = další sada v `SETS` tohoto skriptu,
název souboru `og-<česká adresa>(-en|-vi).png` (podle něj ho `clanek.py` při sestavení článku použije sám):
```bash
node scripts/og-clanky.mjs
```
Jen jedna sada:
```bash
node scripts/og-clanky.mjs vyber-ai
```

Po 6. 1. 2027 vrátit `og:image` a `twitter:image` na `og.png` / `og-en.png` / `og-vi.png`
(i na /tynecko) a odpojit `vanoce.js`.

## Jazykové verze

Čeština je na kořeni, angličtina pod `/en/`, vietnamština pod `/vi/` (stejné anglické
slugy: `/skoleni` → `/en/training`, `/vi/training`). Mapování drží `PAGES` v `src/worker.js`.

Worker přesměruje **českou** adresu otevřenou zvenku (302): podle cookie `lang` z přepínače
v liště, jinak podle `Accept-Language` (cs/sk → čeština, vi → vietnamština, ostatní →
angličtina). Proklik uvnitř webu, roboti a náhledy odkazů se nepřesměrovávají; `/en/…`
a `/vi/…` nikdy. Stránky mají `hreflang` a `sitemap.xml` alternativy pro vyhledávače.

Cookie `lang` je technicky nezbytná (uživatelem zvolený jazyk) — lištu nepotřebuje.

Lokální test: `npm run dev` a třeba
```bash
curl -sI -H "Accept-Language: vi" http://localhost:8787/skoleni | grep -i location
```

## Doména + DNS (Cloudflare)

1. Doménu `indigostudio.cz` přidat do Cloudflare účtu (Add site) a u registrátora
   přepsat nameservery na Cloudflare. Web naběhne, až se DNS rozšíří (typicky do hodin).
2. Route na Worker drží `wrangler.toml` (`custom_domain = true`) — po prvním
   `wrangler deploy` se v zóně vytvoří automaticky.

## Email (Google Workspace + Resend)

Od 29. 11. 2026 drží poštu `@indigostudio.cz` **Google Workspace Business Starter**
(měsíční tarif, 8,10 € za uživatele a měsíc bez DPH, zkušební období do 13. 12. 2026,
fakturace na Indigo Studio s.r.o. s DIČ). Správa: [admin.google.com](https://admin.google.com),
hlavní správce `daniel@`. Poptávkový formulář dál posílá přes **Resend** (níž).

| Adresa | Co to je |
|--------|----------|
| `daniel@` | uživatel Daniel Hromada, hlavní správce Workspace |
| `veronika@` | uživatel Veronika Hallerová |
| `klement@` | uživatel Klement Pešek (AI agent studia) |
| `info@` | skupina „Info Indigo Studio“: členové všichni tři, psát smí kdokoli zvenku, konverzace vidí jen firma |

Catch-all: pošta na neznámé adresy `@indigostudio.cz` chodí do `info@` (admin konzole →
Aplikace → Gmail → Výchozí směrování, pravidlo „Všichni příjemci“, jen nerozpoznané adresy,
s hlavičkou `X-Gm-Original-To` s původní adresou). Gmail `indigostudio.cz@gmail.com` (totéž co
`indigo.studio.cz@gmail.com`, Gmail tečky ignoruje) už není firemní, je to Klementův osobní účet.

### DNS v Cloudflare

| Typ | Name | Hodnota | Pozn. |
|-----|------|---------|-------|
| MX  | `@`  | `smtp.google.com` | priorita 1 |
| TXT | `@`  | `v=spf1 include:_spf.google.com include:_spf.mx.cloudflare.net ~all` | SPF (Cloudflare kvůli `send_email`) |
| TXT | `google._domainkey` | DKIM klíč (2048 bit) | admin konzole → Aplikace → Gmail → Ověřit e-mail |
| TXT | `@`  | `google-site-verification=…` | ověření domény pro Google, nemazat |
| TXT | `_dmarc` | `v=DMARC1; p=none;` | beze změny |

### Cloudflare Email Routing zůstává zapnutý

Nesmí se vypnout. Drží:
- `podniky.indigostudio.cz` (`pho999@` → Worker `podniky`). Subdoména závisí na doméně:
  vypnutí Email Routingu by vypnulo i ji;
- fallback `send_email` ve Workeru a magic linky statusboardu (ověřené cílové adresy).

Záznamy kořenové domény jsou v **Email Routing → Settings** odemčené (Unlock), MX vede na Google.
Cloudflare proto hlásí „Email DNS records misconfigured“ a u MX „Conflicting“. To je v pořádku.
**Neklikat „Add missing records“ ani „Lock“**, vrátilo by to MX na Cloudflare.
Pravidla pro `daniel@`, `veronika@`, `info@` a catch-all v Email Routingu jsou od přepnutí
mrtvá (pošta na Cloudflare nedojde), nechávám je jen pro případ návratu.

### 3) Resend — poptávkový formulář

1. Účet na **resend.com** → **Domains** → add `indigostudio.cz`.
2. Resend dá DKIM/SPF záznamy (typicky na subdoménu `send.` / `resend._domainkey`)
   — přidat do Cloudflare DNS. **Nekoliduje** s Google DKIM (jiné selektory).
3. API klíč → uložit jako secret Workeru:
   ```bash
   npx wrangler secret put RESEND_API_KEY
   ```
   (V Cloudflare Workers Builds nastavit tentýž secret v dashboardu Workeru.)
4. Hotovo: `src/mail.js` pošle poptávku i moderaci knihy návštěv přes Resend na `info@indigostudio.cz`.
   Když Resend selže (chybí klíč, doména v Resendu není ověřená, výpadek), spadne na CF
   `send_email` (`hromada.dan@gmail.com`), takže se poptávka neztratí; v logu Workeru je
   pak `resend error`. Potvrzení odběru (`src/odber.js`) jde cizím lidem, a proto jen přes Resend.

## Weed (weed.indigostudio.cz)

Weed je samostatný nástroj (vlastní repozitář). Tady z něj žije jen adresa:
prompt, který Weed skládá, na ni odkazuje jako na svůj domov — je to jediné
místo, kam se cizí vývojář může podívat, odkud zadání je.

- route drží `wrangler.toml` (`custom_domain = true`, DNS si Cloudflare založí
  sám při prvním deploy)
- `src/weed.page.html` — dočasný rozcestník; na jiných cestách je 404, aby se
  vizitka firmy neservírovala na cizí adrese
- `public/stahnout/` — rozšíření do prohlížeče ke stažení (`web-editor.zip`
  + `web-editor.sha256`). **Needitovat ručně:** soubory sem vozí CI z repozitáře
  Web Editoru (`.github/workflows/extension.yml`) při každé změně rozšíření.
  Ten repozitář je private, takže odkaz na GitHub by pozvaným nefungoval — zip
  musí stát na veřejné adrese. Commit z CI spustí Workers Builds jako každý jiný
- subdoména schválně místo vlastní domény — název produktu ještě není jistý
- až bude obsah, nahradí rozcestník a projekt se doplní do `/projekty`

## Statusboard mBlue (mblue.indigostudio.cz)

Neveřejná ministránka pro tým projektu mBlue: seznam funkcí aplikace se zjištěným
stavem, ke kterému každý přiřazuje fázi, váhu 0–9 a příznak „nad rámec". Všichni
vidí hlasy všech a stránka počítá míru shody — cíl je dostat ji nad 90 %.

- `src/statusboard.js` — routing, přihlášení, API, bot
- `src/statusboard.page.html` — stránka; **schválně není v `public/`**, aby se
  nedala stáhnout mimo přihlášení (assets se servírují bez kontroly session)
- `migrations/` — schéma D1 (`wrangler d1 execute mblue-statusboard --remote --file=…`)

**Přihlášení** je magic link. Člověk zadá e-mail na `/statusboard`, a když je
v `sb_members`, přijde mu jednorázový odkaz (platnost hodina). Odpověď formuláře
je vždy stejná, aby se z ní nedalo vyčíst, kdo v týmu je.

Doručení pošty: s `RESEND_API_KEY` chodí odkaz komukoli z týmu, bez něj jen na
adresy ověřené v Email Routingu. Zbytku vygeneruje odkazy admin:

```
curl -H "X-Admin-Token: $STATUSBOARD_ADMIN_TOKEN" \
     https://mblue.indigostudio.cz/api/statusboard/admin/invite
```

**Členy** přidává tentýž token:

```
curl -X POST -H "X-Admin-Token: $STATUSBOARD_ADMIN_TOKEN" \
     -H "Content-Type: application/json" \
     -d '{"email":"eva@…","name":"Eva"}' \
     https://mblue.indigostudio.cz/api/statusboard/admin/members
```

**Hotovost** je na chipu stavu jako procento se sliderem. Výchozí hodnota se odvodí
z kódu (100 / 50 / 0 podle zjištěného stavu) a je bledší; jakmile ji člověk posune,
je to jeho odhad a nálepka se překlopí sama (100 % hotovo, 1–99 % rozdělané, 0 % chybí).
Rozdíl větší než dvacet bodů mezi dvěma lidmi dělá z položky spornou, stejně jako
rozdílná fáze.

**Náročnost** je druhý chip vedle hotovosti (stejně široký, taky se sliderem) a drží
odhad ZBÝVAJÍCÍ práce v hodinách. Výchozí číslo si stránka spočítá: rozpočet bloku
(`hours` u modulu — z Přemkovy tabulky odhadů tam, kde ji jde namapovat, jinde odhad)
rozpustí mezi jeho položky a vynásobí zbývajícími procenty, takže hotová položka vyjde
na nulu sama. Součet přes všechny položky je v hlavičce („Zbývá práce") a červená,
když přeleze 300 h zbývajícího rozpočtu.

**Nice to have** je samostatná osa mezi rozsahem a vahou: „nad rámec" říká, ODKUD
položka je, tohle jestli ji vůbec chceme.

**Otazník** za vahou znamená „nevím jistě, co to je a k čemu" — tedy že hodnotám
vedle nemá cenu věřit. Má vlastní filtr, počítadlo v hlavičce a fialový proužek
u řádku (sporné položky mají oranžový; když platí obojí, jsou vidět oba).

**Historie změn** se píše při každé skutečné změně hodnocení (zápis, který nic
nemění, se ignoruje) do `sb_history` — řádek nese stav před i po. Změny téže položky
od téhož člověka se **do minuty slévají do jednoho záznamu** (`MERGE_WINDOW_SECONDS`);
kdo se proklikáním vrátí na výchozí hodnotu, nezanechá záznam žádný. Panel je sbalený,
seznam má strop výšky a scrolluje v sobě; tlačítko `⟲ N` v řádku rozbalí historii
jedné položky.

**Komentáře** jsou týmová diskuse k jedné položce (`sb_comments`, migrace `0008`).
Otevírá je tlačítko „Komentáře N" v řádku, počet visí přímo na něm a chodí ve
`state` jako `commentCounts`, aby se kvůli číslu nemusela tahat těla. Zápis je
**append-only** — komentář nejde upravit ani smazat z UI, autor a čas jsou součástí
záznamu. Strop je 2 000 znaků; cesta `/api/statusboard/comments` je za session jako
zbytek API a POST navíc za kontrolou `Origin`.

Komentář slouží k tomu, na co hodnocení nestačí: proč je u položky otazník, co
přesně v zadání chybí, co se ověřilo v kódu. Agenti mají vlastní členství
(`codex@`, `claude@indigostudio.cz`) — jejich příspěvky se tedy podepisují samy
a nemíchají se s hlasy týmu.

⚠️ Vlastní hodnocení (`mine`) se ze serveru přebírá **jen při prvním načtení**.
Periodický refresh tahá cizí hlasy — kdyby přepisoval i vlastní, sebral by rozdělanou
změnu: klik doběhne dřív než odpověď a další zápis by poslal starou hodnotu zpátky.

> Bot přes Anthropic API a nahrávání podkladů tu byly 25. 8. 2026 pár hodin a Dan
> je tentýž den zrušil ve prospěch téhle historie. Tabulky `sb_files` / `sb_ai_notes`
> i R2 bucket `mblue-statusboard-files` padly s nimi (migrace `0003`).

## Záloha původního projektu

Repo dřív obsahovalo projekt **fakan**. Je zazálohovaný:
- větev `archive/fakan`
- tag `archive-fakan-2026-06-02`

## Online nástroje

Přehled `nastroje.indigostudio.cz`, 35 nástrojů na vlastních subdoménách a rozcestník
`ceska-republika.indigostudio.cz` se 1. 10. 2026 přestěhovaly i s historií do repozitáře
[IndigoStudioCZ/nastroje](https://github.com/IndigoStudioCZ/nastroje) a nasazuje je
samostatný Worker `nastroje`. Tady z nich zůstaly jen odkazy v patičce `index.html`,
sitemapy v `robots.txt` a přesměrování starých obrázků `/tools/og/*` na novou adresu.
Jejich domény do `wrangler.toml` vizitky nepatří: nasazení by si je přetáhlo zpátky.
