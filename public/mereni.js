// Měření bez cookies: co se děje na stránce (server část v src/worker.js a src/mereni.js).
// Otevření stránky zapisuje server, tenhle skript posílá jen čas na stránce, dočtení, kliky,
// rozepsané formuláře, hledání v nabídce služeb a chyby. Server z nich jen přičítá souhrnné počty.
// Skript nic neukládá do zařízení (žádné cookies, localStorage ani sessionStorage) a neposílá
// žádný identifikátor, ani otevření stránky. Vkládá ho Worker.
(() => {
  const nav = navigator;
  // kdo si sledování nepřeje (Global Privacy Control, Do Not Track), toho neměříme vůbec
  if (nav.globalPrivacyControl || nav.doNotTrack === "1" || window.doNotTrack === "1" || nav.webdriver) return;
  // kdo si měření vypnul (kniha návštěv #jak-pocitame, tým na /mereni), má cookie mereni=ne
  const optedOut = () => /(?:^|;\s*)mereni=ne(?:;|$)/.test(document.cookie);
  if (optedOut()) return;

  const ENDPOINT = "/api/mereni";
  const IDLE = 5 * 60 * 1000; // po pěti minutách bez pohybu se čas přestane počítat
  const path = location.pathname;

  function send(events) {
    // vypnutí platí hned, i na stránce, která už je otevřená
    if (optedOut()) return;
    const body = JSON.stringify({ p: path, e: events });
    try {
      if (nav.sendBeacon && nav.sendBeacon(ENDPOINT, body)) return;
      fetch(ENDPOINT, { method: "POST", body, keepalive: true, credentials: "same-origin" }).catch(() => {});
    } catch {}
  }

  const text = (s, max) => String(s || "").replace(/\s+/g, " ").trim().slice(0, max);

  // ---------- Čas na stránce a dočtení ----------
  // počítá se jen čas, kdy je stránka vidět a člověk se během posledních pěti minut pohnul
  const now = () => performance.now();
  let active = 0;
  let sentMs = 0;
  let since = document.visibilityState === "visible" ? now() : 0;
  let last = now();
  let depth = 0;
  // dočtení se posílá jen jako dosažené mezníky (25, 50, 75, 100 % výšky), každý jednou
  const MILESTONES = [25, 50, 75, 100];
  let sentMilestones = 0;
  let first = true;

  const settle = (t) => {
    if (since) active += Math.max(0, Math.min(t, last + IDLE) - since);
  };
  const touch = () => {
    const t = now();
    if (since && t - last > IDLE) {
      settle(t);
      since = t;
    }
    last = t;
  };
  let depthQueued = false;
  const measureDepth = () => {
    depthQueued = false;
    const el = document.documentElement;
    const height = Math.max(el.scrollHeight, document.body ? document.body.scrollHeight : 0);
    const seen = height <= innerHeight ? 100 : ((scrollY + innerHeight) / height) * 100;
    depth = Math.max(depth, Math.min(100, Math.round(seen)));
  };

  addEventListener(
    "scroll",
    () => {
      touch();
      if (!depthQueued) {
        depthQueued = true;
        requestAnimationFrame(measureDepth);
      }
    },
    { passive: true }
  );
  for (const type of ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"]) {
    addEventListener(type, touch, { passive: true, capture: true });
  }
  if (document.readyState === "complete") measureDepth();
  else addEventListener("load", measureDepth, { once: true });

  function flush() {
    const t = now();
    settle(t);
    since = document.visibilityState === "visible" ? t : 0;
    const secs = Math.round((active - sentMs) / 1000);
    const reached = MILESTONES.filter((m) => depth >= m).length;
    if (secs < 1 && reached <= sentMilestones) return;
    sentMs += Math.max(0, secs) * 1000;
    const d = MILESTONES.slice(sentMilestones, reached);
    sentMilestones = Math.max(sentMilestones, reached);
    // f: první hlášení z tohoto otevření stránky (server z toho počítá průměr času a podíl dočtení)
    send([{ t: "engage", v: Math.max(0, secs), d, f: first ? 1 : 0 }]);
    first = false;
  }
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      flush();
      since = 0;
    } else {
      since = now();
      last = since;
    }
  });
  addEventListener("pagehide", flush);

  // ---------- Kliky ----------

  // kde na stránce: vlastní značka, menu, patička, nebo nejbližší sekce s id
  function area(el) {
    const marked = el.closest("[data-mereni-oblast]");
    if (marked) return marked.getAttribute("data-mereni-oblast");
    if (el.closest(".site-header, .site-nav, .nav-group")) return "menu";
    if (el.closest("footer")) return "patička";
    const section = el.closest("section[id], article[id], aside[id], form[id], div[id]");
    if (section) return "#" + section.id;
    const labelled = el.closest("section[aria-labelledby]");
    if (labelled) return "#" + labelled.getAttribute("aria-labelledby").split(" ")[0];
    return "stránka";
  }

  function label(el) {
    return text(el.getAttribute("data-mereni") || el.getAttribute("aria-label") || el.textContent || el.title, 80);
  }

  const DOWNLOAD = /\.(?:pdf|zip|png|jpe?g|webp|gif|svg|mp4|mov|docx?|xlsx?|pptx?|ics|vcf|txt)$/i;

  function linkEvent(a) {
    let u;
    try {
      u = new URL(a.href, location.href);
    } catch {
      return null;
    }
    if (u.protocol === "mailto:") return { k: "contact", n: "e-mail " + text(u.pathname, 60) };
    if (u.protocol === "tel:") return { k: "contact", n: "telefon " + text(u.pathname, 30) };
    if (!/^https?:$/.test(u.protocol)) return null;
    const own = u.host === location.host || /(^|\.)indigostudio\.cz$|(^|\.)indg\.cz$/.test(u.hostname);
    if (/(^|\.)wa\.me$|whatsapp\.com$/.test(u.hostname)) return { k: "contact", n: "WhatsApp" };
    const where = own ? (u.host === location.host ? "" : u.hostname) + u.pathname : u.hostname.replace(/^www\./, "") + u.pathname.replace(/\/$/, "");
    if (a.hasAttribute("download") || DOWNLOAD.test(u.pathname) || (own && /^\/(?:podklady|stahnout)\//.test(u.pathname))) {
      return { k: "download", n: text(where, 120) };
    }
    if (!own) return { k: "out", n: text(where, 120) };
    // odkaz na místo na téže stránce: jen kotva
    if (u.host === location.host && u.pathname === location.pathname && u.hash) return { k: "link", n: text(u.hash, 80) };
    return { k: "link", n: text(where + (u.hash || ""), 120) };
  }

  function onClick(ev) {
    if (ev.type === "auxclick" && ev.button !== 1) return;
    const el = ev.target instanceof Element ? ev.target.closest("a[href], button, summary, [role=button], [data-mereni]") : null;
    if (!el) return;
    let event = null;
    if (el.matches("a[href]")) {
      event = linkEvent(el);
      if (event && el.hasAttribute("data-mereni")) event.n = text(el.getAttribute("data-mereni"), 120);
    } else if (el.matches("summary")) {
      const details = el.parentElement;
      // nabídka se počítá jen při otevření
      if (details && details.open) return;
      event = { k: details && details.closest(".site-header, .site-nav, .nav-group, nav") ? "menu" : "button", n: label(el) };
    } else {
      event = { k: "button", n: label(el) };
    }
    if (!event || !event.n) return;
    event.t = "click";
    event.a = area(el);
    send([event]);
  }
  document.addEventListener("click", onClick, true);
  document.addEventListener("auxclick", onClick, true);

  // ---------- Formuláře ----------
  // rozepsání se hlásí jednou za formulář; odeslání zapíše server, když opravdu projde
  const FORM_NAMES = { "offer-form": "poptavka", "signup-form": "odber", "chat-form": "kniha" };
  const started = new WeakSet();
  function formName(form) {
    const own = form.getAttribute("data-mereni");
    if (own) return own;
    const action = (form.getAttribute("action") || "").split("/").filter(Boolean).pop();
    if (action) return action;
    for (const cls of form.classList) if (FORM_NAMES[cls]) return FORM_NAMES[cls];
    return form.id || "formular";
  }

  // hledání v nabídce služeb (úvod): co lidé hledají, až dopíšou; e-maily a čísla server zahodí
  let searchTimer = 0;
  let lastSearch = "";
  function reportSearch(input) {
    clearTimeout(searchTimer);
    const q = text(input.value, 60).toLowerCase();
    if (q.length < 2 || q === lastSearch) return;
    lastSearch = q;
    send([{ t: "search", n: q, a: area(input) }]);
  }

  document.addEventListener(
    "input",
    (ev) => {
      const el = ev.target;
      if (!(el instanceof Element)) return;
      if (el.matches("input[type=search]")) {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(() => reportSearch(el), 1500);
        return;
      }
      const form = el.closest("form");
      if (!form || started.has(form) || el.matches("[type=hidden]")) return;
      started.add(form);
      send([{ t: "form", k: "start", n: formName(form), a: area(form) }]);
    },
    true
  );
  document.addEventListener(
    "change",
    (ev) => {
      if (ev.target instanceof Element && ev.target.matches("input[type=search]")) reportSearch(ev.target);
    },
    true
  );

  // ---------- Chyby ----------
  // jen chyby našich skriptů, nejvýš tři za stránku
  let errors = 0;
  function reportError(message, file, line) {
    if (errors >= 3 || !message || /^Script error\.?$/i.test(message)) return;
    let where = "";
    try {
      const u = new URL(file || location.href);
      if (u.host !== location.host) return;
      where = u.pathname + (line ? ":" + line : "");
    } catch {
      return;
    }
    errors += 1;
    send([{ t: "error", n: text(message, 160), a: where }]);
  }
  addEventListener("error", (ev) => {
    if (ev instanceof ErrorEvent) reportError(ev.message, ev.filename, ev.lineno);
  });
  addEventListener("unhandledrejection", (ev) => {
    const r = ev.reason;
    // přerušený přechod mezi stránkami (View Transitions) je běžný stav prohlížeče, ne chyba webu
    if (r && (r.name === "AbortError" || /transition/i.test(r.message || ""))) return;
    const at = r && r.stack ? /(https?:\/\/[^\s)]+?):(\d+):\d+/.exec(r.stack) : null;
    reportError(r && r.message ? r.message : String(r), at ? at[1] : location.href, at ? at[2] : 0);
  });
})();
