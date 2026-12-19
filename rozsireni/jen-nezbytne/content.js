// Jen nezbytné: najde cookie lištu a zvolí na ní co nejmenší souhlas.
//
// Postup na jedné liště:
//   1. „Odmítnout vše“ / „Jen nezbytné“, když je nabízí.
//   2. Jinak podrobné nastavení, v něm vypnout přepínače a uložit volbu.
//   3. Když lišta nabízí jen souhlas, nebo předplatné, nedělá nic. Souhlas za člověka nikdy nedá.
// Lištu pozná podle pravidel pro známé nástroje (rules.js), jinak podle textu a umístění.
// Běží v izolovaném světě rozšíření na každé stránce i v rámech. Nic nikam neposílá:
// zprávy jdou jen do pozadí rozšíření (fajfka na ikoně a počítadlo).
(() => {
  "use strict";
  if (globalThis.__jenNezbytne) return;
  globalThis.__jenNezbytne = true;

  const ext = globalThis.browser ?? globalThis.chrome;
  const RULES = globalThis.JN_RULES || [];
  const IS_TOP = window === window.top;

  const WATCH_MS = 45000; // jak dlouho po načtení lištu hlídáme
  const SETTLE_MS = 400; //  lišta musí být vidět aspoň tak dlouho, než klikneme (CMP si připojí obsluhu)
  const GAP_MS = 800; //     pauza mezi dvěma kroky
  const GONE_MS = 1200; //   jak dlouho musí lišta zmizet, aby to platilo
  const MAX_STEPS = 12; //   pojistka proti zacyklení
  const MAX_TOGGLES = 400;
  let DEBUG = false; // zapne se v úložišti rozšíření: chrome.storage.local.set({ debug: true })
  const log = (...a) => DEBUG && console.debug("[jen-nezbytne]", location.hostname, ...a);

  // ---------- texty tlačítek ----------

  // Bez diakritiky, malými písmeny, bez interpunkce na krajích.
  const norm = (s) =>
    (s || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[łŁ]/g, "l")
      .replace(/[đĐ]/g, "d")
      .replace(/ß/g, "ss")
      .replace(/[’`´]/g, "'")
      .toLowerCase()
      .replace(/[\s\u00a0]+/g, " ")
      .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");

  // Odmítnout / jen nezbytné. Ukotvené vzory musí sedět na celý text tlačítka.
  const REJECT = [
    // čeština
    /^(vse |vsechny? )?(odmitnout|zamitnout|zakazat)( vse| vsechny?)?( volitelne| nepovinne| ostatni| doplnkove| nepotrebne| nenezbytne| marketingove| analyticke)?( soubory)?( cookies?)?( a zavrit)?$/,
    /^(nesouhlasim|nesouhlasit)( se vsim| se vsemi| s nicim)?$/,
    /^(odmitam|nepovolit( nic| vse| volitelne)?|ne,? (dekuji|diky))$/,
    /^(povolit |prijmout |souhlasit s |pokracovat s |ulozit )?(jen|pouze|jenom) (nezbytne|nutne|nezbytnymi|nutnymi|technicke|funkcni|nezbytne nutne)( cookies?| soubory cookies?| a zavrit)?$/,
    /^pokracovat bez (souhlasu|prijeti|cookies)/,
    // slovenština
    /^(vsetko |vsetky )?odmietnut( vsetko| vsetky( cookies?)?| cookies?| volitelne)?$/,
    /^(povolit |prijat |pokracovat s )?(iba|len|vylucne) (nevyhnutne|nutne|potrebne|technicke)( cookies?| subory cookies?)?$/,
    /^nesuhlasim$/,
    // angličtina
    /^(reject|decline|deny|refuse|disallow)( all)?( optional| non-?essential| additional| unnecessary| marketing| other| non-?necessary)?( cookies)?( and close)?$/,
    /^(reject|decline|deny|refuse) everything$/,
    /^(i )?(do not|don't) (agree|accept|consent)$/,
    /^disagree( to all| with all| and close)?$/,
    /^(accept|allow|use|continue with|save) (only )?(strictly )?(necessary|essential|required|functional)( cookies)?( only)?$/,
    /^(only|just) (the )?(strictly )?(necessary|essential|required|functional)( cookies)?$/,
    /^(strictly )?(necessary|essential|required) (cookies )?only$/,
    /^continue without (accepting|agreeing|consent|cookies)/,
    // němčina
    /^(alle |alles )?ablehnen( und schliessen| und weiter)?$/,
    /^alle (optionalen |zusatzlichen )?(cookies )?ablehnen$/,
    /^(nur |ausschliesslich )(technisch )?(notwendige|essenzielle|essentielle|erforderliche|funktionale)( cookies)?( akzeptieren| zulassen| erlauben| verwenden)?$/,
    /^(notwendige|essenzielle|erforderliche) cookies (akzeptieren|zulassen|erlauben)$/,
    /^(weiter|fortfahren) ohne (einwilligung|zustimmung|akzeptieren)/,
    /^nicht (einverstanden|zustimmen)$/,
    /^verweigern$/,
    // francouzština
    /^(tout )?refuser( tout| tous| les cookies| et fermer)?$/,
    /^continuer sans (accepter|consentir)/,
    /^(accepter )?(uniquement|seulement) (les )?(cookies )?(necessaires|essentiels|strictement necessaires)$/,
    /^je refuse$/,
    // španělština, italština, portugalština
    /^rechazar( todo| todas| todas las cookies| cookies)?$/,
    /^(aceptar )?(solo|solamente) (las )?(cookies )?(necesarias|esenciales|tecnicas)$/,
    /^(continuar sin aceptar|no acepto|denegar)$/,
    /^rifiuta( tutto| tutti| tutte| e chiudi)?$/,
    /^(accetta )?(solo|soltanto) (i )?(cookie )?(necessari|tecnici|essenziali)$/,
    /^continua senza accettare$/,
    /^(rejeitar|recusar)( tudo| todos)?$/,
    /^(aceitar )?apenas (os )?(cookies )?(necessarios|essenciais)$/,
    // polština, nizozemština, maďarština, rumunština
    /^odrzuc( wszystko| wszystkie)?$/,
    /^(zaakceptuj |akceptuj )?tylko (niezbedne|wymagane)$/,
    /^nie zgadzam sie$/,
    /^(alles |alle cookies )?(weigeren|afwijzen)$/,
    /^(accepteer )?alleen (noodzakelijke|functionele|essentiele)( cookies)?$/,
    /^(osszes |mindet )?elutasit/,
    /^csak (a )?(szukseges|elengedhetetlen)/,
    /^respinge( tot| toate)?$/,
    /^(accepta )?doar (cele )?necesare$/,
    // severské a baltské jazyky
    /^(avvisa|neka|avvis|afvis|hylkaa|atmesti|noraidit|keeldu)( alla| alle| kaikki| visus| visu| koik)?$/,
    /^(endast|bara|kun|vain) (nodvandiga|nodvendige|valttamattomat)$/,
    // jihoslovanské jazyky, řečtina, cyrilice
    /^(odbij|odbaci|zavrni|odbiti)( sve| vse)?$/,
    /^samo (nuzni|nujni|neophodni|potrebni)$/,
    /^απορριψη( ολων)?$/,
    /^(отхвърляне|отклонить|отказаться|відхилити)( всички| все| всі)?$/,
    /^(только|лише|само) (необходимые|необхідні|необходими)$/,
    // vietnamština
    /^tu choi( tat ca)?$/,
    /^(chi )?(chap nhan |cho phep )?(cookie )?(can thiet|bat buoc)( thoi)?$/,
  ];

  const REJECT_ANY = new RegExp(REJECT.map((re) => "(?:" + re.source + ")").join("|"));

  // Podrobné nastavení lišty.
  const SETTINGS = [
    /^(nastaveni|upravit|prizpusobit|spravovat|nastavit|vlastni nastaveni|podrobne nastaveni|dalsi moznosti|vice moznosti|podrobnosti|zobrazit (podrobnosti|ucely|detaily))( cookies?| souhlasu| volby| preference| predvoleb)?$/,
    /^(nastaveni|spravovat|upravit) (cookies?|souboru cookies?|souhlasu|soukromi|volby|voleb|preferenci|predvoleb)$/,
    /^(nastavenia|prisposobit|spravovat|upravit)( cookies?| suhlasu)?$/,
    /^(cookie )?(settings|preferences|options)$/,
    /^(customi[sz]e|manage|personali[sz]e|configure|adjust|change|set)( cookies?| cookie settings| options| preferences| settings| choices| my choices| consent)?$/,
    /^(more options|let me choose|show purposes|cookie preferences|privacy settings)$/,
    /^(einstellungen|anpassen|konfigurieren|mehr optionen|optionen( verwalten)?|details|praferenzen)( verwalten| anpassen)?$/,
    /^(individuelle )?(datenschutz-?|cookie-?)?einstellungen( verwalten| anpassen)?$/,
    /^(parametres|personnaliser|parametrer|plus d'options)( les cookies)?$/,
    /^gerer( mes)?( choix| preferences| cookies| les cookies)?$/,
    /^(configurar|configuracion|personalizar|gestionar|mas opciones|ajustes)( cookies)?$/,
    /^(impostazioni|personalizza|gestisci|piu opzioni|preferenze)( cookie)?$/,
    /^(ustawienia|dostosuj|zarzadzaj|wiecej opcji)( cookies?)?$/,
    /^(instellingen|aanpassen|beheren|voorkeuren|meer opties)$/,
    /^(cai dat|tuy chinh|quan ly)( cookie)?$/,
  ];

  // Uložení volby v podrobném nastavení.
  const SAVE = [
    /^(ulozit|potvrdit)( nastaveni| volby| volbu| vyber| preference| moje volby| moji volbu| a zavrit| a pokracovat| zmeny)?$/,
    /^(povolit|prijmout|souhlasit s) (vyber|vybrane|zvolene|vybranymi)( cookies)?$/,
    /^(ulozit|potvrdit)( nastavenia| vyber| volby)?$/,
    /^(save|confirm|submit|apply)( settings| preferences| choices| my choices| selection| and close| and exit| & exit| changes| my preferences)?$/,
    /^(allow|accept) (selection|selected)( cookies)?$/,
    /^(speichern|bestatigen)$/,
    /^(auswahl|einstellungen) (speichern|bestatigen|erlauben|akzeptieren|zulassen)$/,
    /^(ausgewahlte|auswahl) (akzeptieren|zulassen|erlauben)$/,
    /^(enregistrer|valider|confirmer|sauvegarder)( mes choix| et fermer| mes preferences)?$/,
    /^(guardar|confirmar)( configuracion| preferencias| y salir| seleccion)?$/,
    /^(salva|conferma)( e esci| preferenze| impostazioni| scelte)?$/,
    /^(zapisz|potwierdz)( ustawienia| wybor| wybory)?$/,
    /^(opslaan|bevestigen|keuze opslaan|voorkeuren opslaan)$/,
    /^(luu|xac nhan)( cai dat| lua chon)?$/,
  ];

  // Souhlas. Tlačítko s takovým textem nikdy nemačkáme, pokud zároveň neříká „jen nezbytné“.
  const ACCEPT =
    /\b(accept|allow|agree|ok|okay|got it|prijmout|povolit|souhlasim|souhlas|rozumim|prijat|akzeptieren|zustimmen|einverstanden|zulassen|accepter|j'accepte|aceptar|acepto|accetta|accetto|akceptuj|zaakceptuj|zgadzam|accepteren|akkoord|aceitar|elfogad|accepta|godta|hyvaksy|chap nhan|dong y|souhlasit)\b/;
  const NECESSARY =
    /(necess|nezbytn|nutn|nevyhnut|essen|requir|notwendig|erforderlich|technick|tecnic|niezbedn|noodzakelijk|szukseges|can thiet|bat buoc|nodvend|nodvand|necesar|valttamat|selection|selected|vyber|vybran|auswahl|ausgewahlt|seleccion|selezion)/;
  const ALL = /\b(all|vse|vsechn\w*|vsetk\w*|alle[sn]?|tout|tous|todo|todas|tutto|tutti|wszystk\w*|tat ca|minden|toate|kaikki)\b/;

  // „Souhlas, nebo předplatné“: tady se nerozhoduje za člověka.
  const PAYWALL =
    /(predplatn|predplatit|subscri|abonn|abonier|abo ohne|pur[- ]abo|contentpass|werbefrei|ohne werbung|sans pub|bez reklam|ad[- ]free|without ads|zaplat|paid|(kc|eur|€|\$|£) ?(\/ ?|za |per |pro |par )?(mesic|month|monat|mois|mes)\b)/;

  // Text, podle kterého poznáme cookie lištu.
  const COOKIE = /(cooki|kuki|куки|evaste|kakor|cookie)/;
  const CONSENT = /(consent|souhlas|suhlas|einwilligung|zustimmung|consentement|consentimiento|consenso|zgod|toestemming|consentimento|hozzajarul|dong y|privacy|soukrom|datenschutz|confidentialite|privacidad|prywatn)/;
  const PURPOSE = /(partner|ucel|purpose|zweck|finalit|finalidad|reklam|advert|werbung|publicit|analyt|statist|measure|mereni|personali|tracking|sledov|zpracov|vendor|dodavatel|ukladani|storage|speicher|zarizeni|device|gerat)/;

  // ---------- DOM ----------

  const CANDIDATES = [
    "[id*=cookie i]", "[class*=cookie i]", "[id*=consent i]", "[class*=consent i]",
    "[id*=gdpr i]", "[class*=gdpr i]", "[id*=privacy i]", "[class*=privacy i]",
    "[id*=cmp i]", "[class*=cmp i]", "[id*=souhlas i]", "[class*=souhlas i]",
    "[aria-label*=cookie i]", "[aria-label*=consent i]", "[aria-label*=souhlas i]", "[aria-label*=privacy i]",
    "[role=dialog]", "[role=alertdialog]", "[aria-modal=true]", "dialog[open]",
  ].join(",");

  const CLICKABLE =
    "button, a, [role=button], [role=link], input[type=button], input[type=submit], [onclick], [tabindex]:not(input,select,textarea), [class*=btn i], [class*=button i], [id*=button i], [id*=btn i]";

  const TOGGLES =
    "input[type=checkbox]:checked:not(:disabled), [role=switch][aria-checked=true]:not([aria-disabled=true]), [role=checkbox][aria-checked=true]:not([aria-disabled=true])";

  function visible(el) {
    if (!el || !el.isConnected) return false;
    if (el.checkVisibility && !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false;
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1;
  }

  function onScreen(el) {
    if (!visible(el)) return false;
    const r = el.getBoundingClientRect();
    return r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;
  }

  // Rodič ve vykresleném stromu: přes slot do shadow DOM i ze shadow DOM k hostiteli.
  const up = (n) => n.assignedSlot || n.parentElement || n.parentNode?.host || null;

  function inside(node, scope) {
    for (let n = node; n; n = up(n)) if (n === scope) return true;
    return false;
  }

  // Dokument a všechny shadow rooty v něm (otevřené i zavřené, pokud to prohlížeč dovolí).
  // Mimochodem posbírá vlastní prvky typu <ikea-cookie-consent>, i ty mohou být lišta.
  const SHADOWY = /cmp|consent|cookie|gdpr|privacy/i;
  let customHosts = [];
  function roots() {
    const out = [document];
    customHosts = [];
    for (let i = 0; i < out.length; i++) {
      for (const el of out[i].querySelectorAll("*")) {
        const custom = el.localName.includes("-");
        if (custom && SHADOWY.test(el.localName)) customHosts.push(el);
        let sr = el.shadowRoot;
        if (!sr && (el.id || custom || SHADOWY.test(el.getAttribute("class") || ""))) {
          try {
            sr = ext?.dom?.openOrClosedShadowRoot?.(el) || el.openOrClosedShadowRoot || null;
          } catch {
            sr = null;
          }
        }
        if (sr) out.push(sr);
      }
    }
    return out;
  }

  function queryAll(selector, rootList) {
    const out = [];
    for (const r of rootList) {
      try {
        out.push(...r.querySelectorAll(selector));
      } catch {
        return out; // neplatný selektor v pravidle
      }
    }
    return out;
  }

  // Prvky uvnitř lišty včetně jejích shadow rootů a obsahu vloženého do slotů.
  function within(scopes, selector, rootList) {
    const out = [];
    const add = (base) => {
      out.push(...base.querySelectorAll(selector));
      for (const slot of base.querySelectorAll("slot")) {
        for (const el of slot.assignedElements({ flatten: true })) {
          if (el.matches(selector)) out.push(el);
          out.push(...el.querySelectorAll(selector));
        }
      }
    };
    for (const scope of scopes) {
      try {
        add(scope);
      } catch {
        return out;
      }
      for (const r of rootList) {
        if (r !== document && inside(r.host, scope)) add(r);
      }
    }
    return [...new Set(out)];
  }

  // Klikatelné prvky lišty, včetně vlastních tlačítek typu <ccm-button>.
  function clickables(scopes, rootList) {
    const custom = within(scopes, "*", rootList).filter((el) => el.localName.includes("-") && /button|btn/.test(el.localName));
    return [...new Set([...within(scopes, CLICKABLE, rootList), ...custom])];
  }

  function textOf(el) {
    const t = el.innerText || el.value || el.getAttribute("aria-label") || el.title || "";
    return norm(t);
  }

  function deepText(el, rootList) {
    let t = el.innerText || "";
    for (const r of rootList) if (r !== document && inside(r.host, el)) t += " " + (r.textContent || "");
    return norm(t.slice(0, 6000));
  }

  function isCookieText(t) {
    return COOKIE.test(t) || (CONSENT.test(t) && PURPOSE.test(t));
  }

  // Lišta bývá připnutá k oknu nebo je to dialog. V rámu (lišta v iframe) stačí cokoli.
  function overlayish(el) {
    if (!IS_TOP) return true;
    for (let n = el, i = 0; n && i < 40; n = up(n), i++) {
      if (n === document.body || n === document.documentElement) return false;
      if (n.matches?.("dialog, [role=dialog], [role=alertdialog], [aria-modal=true]")) return true;
      const pos = getComputedStyle(n).position;
      if (pos === "fixed" || pos === "sticky") return true;
    }
    return false;
  }

  // Celý překryv, ve kterém lišta je (nejvyšší připnutý předek). Podle něj se pozná
  // „souhlas, nebo předplatné“, i když nabídka předplatného je ve vedlejší kartě.
  function overlayRoot(el) {
    let top = el;
    for (let n = el, i = 0; n && i < 40; n = up(n), i++) {
      if (n === document.body || n === document.documentElement) break;
      // Obal nulové velikosti (role=dialog kolem připnutého okna u Googlu) přeskočíme.
      if (n.matches?.("dialog, [role=dialog], [aria-modal=true]")) {
        if (visible(n)) top = n;
      } else {
        const pos = getComputedStyle(n).position;
        if ((pos === "fixed" || pos === "sticky") && visible(n)) top = n;
      }
    }
    return top;
  }

  // Odkaz, který vede pryč ze stránky, není tlačítko lišty.
  function navigatesAway(el) {
    if (el.localName !== "a") return false;
    const href = el.getAttribute("href");
    if (!href || href === "#" || href.startsWith("#") || href.startsWith("javascript:")) return false;
    try {
      const u = new URL(href, location.href);
      return !(u.origin === location.origin && u.pathname === location.pathname);
    } catch {
      return false;
    }
  }

  // ---------- nalezení lišty ----------

  // { name, scopes: [prvky lišty], rule? }
  function findBanner(rootList) {
    for (const rule of RULES) {
      if (rule.host) {
        if (rule.host.test(location.hostname) && document.body && visible(document.body)) {
          const t = deepText(document.body, rootList);
          if (t.length > 20) return { name: rule.name, rule, scopes: [document.body] };
        }
        continue;
      }
      if (!rule.root) continue;
      const scopes = queryAll(rule.root, rootList).filter(onScreen);
      if (scopes.length) return { name: rule.name, rule, scopes };
    }

    const found = [];
    for (const el of [...queryAll(CANDIDATES, rootList), ...customHosts]) {
      if (el === document.body || el === document.documentElement) continue;
      if (!onScreen(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 120 || r.height < 30) continue;
      if (IS_TOP && r.height > innerHeight * 1.5) continue;
      if (!overlayish(el)) continue;
      const t = deepText(el, rootList);
      if (t.length < 40 || !isCookieText(t)) continue;
      if (!clickables([el], rootList).some(visible)) continue; // lišta bez tlačítek není lišta
      found.push(el);
    }
    // Lišta bez „cookie“ v názvech prvků (Google, Reddit): od tlačítka „Odmítnout“ nahoru
    // k připnutému oknu, které mluví o cookies.
    if (!found.length && IS_TOP) {
      const root = fromButtons(rootList);
      if (root) found.push(root);
    }
    // Lišta v samostatném rámu (iframe od nástroje na souhlas).
    if (!found.length && !IS_TOP && document.body && onScreen(document.body)) {
      const t = deepText(document.body, rootList);
      if (t.length >= 40 && t.length < 8000 && isCookieText(t)) found.push(document.body);
    }
    const outer = found.filter((el) => !found.some((o) => o !== el && inside(el, o)));
    if (outer.length) return { name: null, scopes: [outer[0]] };
    return null;
  }

  function fromButtons(rootList) {
    for (const r of rootList) {
      for (const el of r.querySelectorAll("button, [role=button], a, input[type=button], input[type=submit]")) {
        const raw = el.textContent || el.value || "";
        if (!raw || raw.length > 80) continue;
        if (!REJECT_ANY.test(norm(raw)) || !visible(el) || navigatesAway(el)) continue;
        const root = overlayRoot(el);
        if (root === el || !overlayish(root) || !onScreen(root)) continue;
        const t = deepText(root, rootList);
        if (t.length >= 40 && isCookieText(t)) return root;
      }
    }
    return null;
  }

  // ---------- tlačítka ----------

  const clicked = new WeakMap(); // kolikrát jsme na prvek klikli

  function usable(el) {
    return visible(el) && !el.disabled && el.getAttribute("aria-disabled") !== "true" && (clicked.get(el) || 0) < 2;
  }

  function matchText(el, kind) {
    if (navigatesAway(el)) return false;
    const t = textOf(el);
    if (!t || t.length > 60) return false;
    if (kind === "reject") return REJECT.some((re) => re.test(t)) && !(ACCEPT.test(t) && !NECESSARY.test(t));
    if (kind === "save") return SAVE.some((re) => re.test(t)) && !ALL.test(t);
    if (kind === "settings") return SETTINGS.some((re) => re.test(t));
    if (kind === "accept") return ACCEPT.test(t) && !REJECT.some((re) => re.test(t));
    return false;
  }

  function find(banner, kind, rootList) {
    const sel = banner.rule?.[kind];
    if (sel) {
      const hit = queryAll(sel, rootList).find(
        (el) => usable(el) && (banner.rule.host || banner.scopes.some((s) => inside(el, s)))
      );
      if (hit) return hit;
    }
    const hits = clickables(banner.scopes, rootList).filter((el) => usable(el) && matchText(el, kind));
    if (kind !== "reject" || hits.length < 2) return hits[0] || null;
    // „Odmítnout vše“ má přednost před „Nesouhlasit“ u jednotlivého účelu.
    const score = (el) => (ALL.test(textOf(el)) ? 2 : NECESSARY.test(textOf(el)) ? 1 : 0);
    const best = hits.reduce((b, el) => (score(el) > score(b) ? el : b));
    // Bez „vše“: stejné tlačítko u každého účelu (Nesouhlasit, Nesouhlasit…) zmáčkneme naráz.
    if (score(best) === 0) {
      const same = hits.filter((el) => textOf(el) === textOf(best));
      if (same.length > 1) best.jnSame = same;
    }
    return best;
  }

  // Popisek přepínače: <label for>, aria-labelledby, aria-label.
  function toggleLabel(el) {
    const parts = [];
    if (el.labels) for (const l of el.labels) parts.push(l.innerText);
    const by = el.getAttribute("aria-labelledby");
    if (by) for (const id of by.split(/\s+/)) parts.push(el.getRootNode().getElementById?.(id)?.innerText || "");
    parts.push(el.getAttribute("aria-label") || "", el.title || "");
    return norm(parts.join(" ")).slice(0, 120);
  }

  // Vypne zapnuté přepínače v nastavení. Nezbytné bývají zamčené, a když ne, necháme je být.
  function uncheck(banner, rootList) {
    let n = 0;
    for (const el of within(banner.scopes, TOGGLES, rootList)) {
      if (n >= MAX_TOGGLES) break;
      const label = toggleLabel(el);
      if (label.length < 60 && /(nezbytn|nutn|nevyhnut|necessary|essential|required|notwendig|erforderlich|technick|strictly|funkcni|can thiet)/.test(label)) continue;
      el.click();
      n++;
    }
    return n;
  }

  function click(el) {
    clicked.set(el, (clicked.get(el) || 0) + 1);
    try {
      el.focus?.({ preventScroll: true });
    } catch {}
    if (el.localName.includes("-")) {
      let sr = el.shadowRoot;
      try {
        sr ||= ext?.dom?.openOrClosedShadowRoot?.(el) || el.openOrClosedShadowRoot || null;
      } catch {}
      const inner = sr?.querySelector("button, [role=button], a, input[type=button], input[type=submit]");
      if (inner) el = inner;
    }
    // Odkaz „javascript:…“ spustí jen svět stránky (main.js).
    if (el.localName === "a" && /^\s*javascript:/i.test(el.getAttribute("href") || "")) {
      el.dispatchEvent(new CustomEvent("jen-nezbytne:click", { bubbles: true, composed: true }));
      return;
    }
    el.click();
  }

  // ---------- zprávy pro pozadí rozšíření ----------

  function send(msg) {
    try {
      ext.runtime.sendMessage(msg)?.catch?.(() => {});
    } catch {
      stop(); // rozšíření bylo mezitím vypnuto nebo aktualizováno
    }
  }

  function topHost() {
    if (IS_TOP) return location.hostname;
    const a = location.ancestorOrigins;
    try {
      if (a && a.length) return new URL(a[a.length - 1]).hostname;
      if (document.referrer) return new URL(document.referrer).hostname;
    } catch {}
    return "";
  }

  // ---------- hlavní smyčka ----------

  const S = {
    steps: 0,
    lastStep: 0,
    rejected: false, // klikli jsme na odmítnutí
    opened: false, //   otevřeli jsme podrobné nastavení
    toggled: false, // vypnuli jsme přepínače
    saved: false, //   uložili jsme volbu
    name: null,
    goneSince: 0,
    noted: false,
  };
  const seen = new WeakMap(); // kdy jsme lištu poprvé viděli
  const started = Date.now();
  let timer = 0;
  let stopped = false;

  function stop() {
    stopped = true;
    clearTimeout(timer);
  }

  function note(kind) {
    if (S.noted) return;
    log("note", kind, S.name);
    S.noted = true;
    send({ t: "note", note: kind, cmp: S.name });
  }

  function tick() {
    if (stopped) return;
    const now = Date.now();
    // Po čase přestaneme hlídat, když se nic neděje (lišta nepřišla, nebo s ní nic nenaděláme).
    if (now - started > WATCH_MS && now - S.lastStep > 10000) return stop();

    const rootList = roots();
    let banner = findBanner(rootList);
    // Podrobné nastavení v téže liště už o cookies mluvit nemusí (jen „Analytické“, „Uložit“).
    if (!banner && S.opened && S.scopes?.some(onScreen)) banner = { name: S.name, scopes: S.scopes.filter(onScreen) };
    // Po odmítnutí se počítá, že lišta zmizela, i když na stránce zůstalo něco „cookie“
    // bez jediného tlačítka k volbě (nadpis, plovoucí ikonka).
    const actionable = (b) => ["reject", "save", "settings", "accept"].some((k) => find(b, k, rootList));

    if (!banner || ((S.rejected || S.saved) && !actionable(banner))) {
      if (S.rejected || S.saved) {
        S.goneSince ||= now;
        if (now - S.goneSince >= GONE_MS) {
          log("done", S.name);
          send({ t: "done", cmp: S.name, how: S.opened ? "settings" : "reject" });
          stop();
        }
      }
      return;
    }
    S.goneSince = 0;
    if (banner.name) S.name = banner.name;

    if (S.steps >= MAX_STEPS) return stop();
    if (now - S.lastStep < GAP_MS) return;
    const first = banner.scopes[0];
    if (!seen.has(first)) {
      seen.set(first, now);
      log("lišta", banner.name || "obecná", first);
    }
    if (now - seen.get(first) < SETTLE_MS) return;

    const step = (el, what) => {
      log(what, banner.name || "obecná", JSON.stringify(textOf(el)), el.jnSame ? el.jnSame.length + "×" : "");
      for (const one of el.jnSame || [el]) click(one);
      delete el.jnSame;
      S.steps++;
      S.lastStep = Date.now();
      if (what) S[what] = true;
      if (what === "opened") S.scopes = banner.scopes;
      if (what === "rejected" || what === "saved") send({ t: "clicked", cmp: S.name, how: S.opened ? "settings" : "reject" });
    };

    // 1. Odmítnout vše / jen nezbytné.
    const reject = find(banner, "reject", rootList);
    if (reject) return step(reject, "rejected");

    // 2. V nastavení vypnout přepínače a uložit.
    if (S.opened || S.rejected) {
      if (!S.toggled) {
        S.toggled = true;
        if (uncheck(banner, rootList)) {
          S.lastStep = Date.now();
          return;
        }
      }
      const save = find(banner, "save", rootList);
      if (save) return step(save, "saved");
    }

    // 3. Podrobné nastavení, jen na první vrstvě, která nabízí souhlas (ne plovoucí ikonka
    //    „Nastavení cookies“ ani poděkování po uložení volby).
    const text = banner.scopes.map((s) => deepText(overlayRoot(s), rootList)).join(" ");
    if (PAYWALL.test(text)) {
      note("paywall");
      return stop(); // tady za člověka nerozhodujeme, není co hlídat
    }
    if (!S.steps) {
      const accept = find(banner, "accept", rootList);
      const settings = accept && find(banner, "settings", rootList);
      if (settings) return step(settings, "opened");
      if (accept) return note("noreject");
    }
  }

  // V ladicím režimu měří, kolik času kontrola stojí.
  let spent = 0;
  let ticks = 0;
  function timed() {
    const t = performance.now();
    tick();
    spent += performance.now() - t;
    if (++ticks % 20 === 0) log("čas", ticks, "kontrol, průměr", (spent / ticks).toFixed(1), "ms");
  }

  // Kontrola každých 0,7 s, po prvních 15 s každé 2 s (lišty se obvykle ukážou hned).
  function loop() {
    if (stopped) return;
    (DEBUG ? timed : tick)();
    timer = setTimeout(loop, Date.now() - started < 15000 ? 700 : 2000);
  }

  function start() {
    if (IS_TOP) send({ t: "hello", host: location.hostname });
    loop();
  }

  // Vypnuto na tomto webu?
  const host = topHost();
  try {
    ext.storage.local.get(["paused", "debug"]).then(
      ({ paused, debug }) => {
        DEBUG = !!debug;
        if (paused && host && paused[host]) {
          if (IS_TOP) send({ t: "hello", host, paused: true });
          return;
        }
        start();
      },
      () => start()
    );
  } catch {
    start();
  }
})();
