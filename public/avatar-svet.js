/* Svět maskota Klementa a návštěvníka: mysl ve vlákně (Web Worker).
   Tělo je na stránce (avatar.js): kreslí, chodí, skáče, padá, měří stránku a hraje zvuky,
   protože DOM ani Web Audio ve vlákně nejsou. Tady se rozhoduje všechno ostatní: kam Klement
   půjde nebo skočí, co řekne, co nabídne návštěvníkovi, kam ho dovede (někdy za ručičku, i na
   jinou stránku) a na co se v prostoji zeptá sám.

   Klement zná web (SITE: stránky, místa na nich a co o nich říct), vede příběh (seznámení třemi
   kliky → prohlídka webu) a pamatuje si, co spolu viděli (mem). Vlákno k úložišti nemá přístup:
   paměť posílá stránce (cmd "save") a ta ji drží v sessionStorage karty, takže pokračuje i na
   další stránce a po zavření karty zmizí.

   Zprávy stránka → vlákno (ev): init, ready (tělo stojí a čeká), done (příkaz hotový, s výsledkem),
   poke (klik na Klementa), grab (chycen myší), you-poke (klik na návštěvníka: ukáže svou paměť),
   act (co návštěvník udělal: klik na odkaz, menu, psaní, odeslání, rychlé scrollování…; Klement
   na to jásá, diví se nebo se dětsky zaujme), activity (návštěvník něco dělá), vis (karta skrytá).
   Zprávy vlákno → stránka (cmd): pohyb (walk, jump, idle, guide, exit, enter, build, snowfight,
   screenball = koule do monitoru), say (bublina, případně s volbami pro návštěvníka), yousay
   (bublina návštěvníka: co ho Klement naučil), spawn (návštěvník přiletí), pose, probe, snow,
   glass (setřít nebo shodit koule ze skla), focus, nav, save. Pohybový příkaz je vždycky jen jeden,
   nový nahradí starý. */
"use strict";

var TEL = "tel:+420777407690";
var IDLE_MS = 18000;      // po jak dlouhém klidu se Klement sám na něco zeptá
var IDLE_GAP = 45000;     // nejkratší rozestup jeho otázek v prostoji
var XMAS = Date.now() < new Date(2027, 0, 7).getTime(); // sníh, sněhule a koledy do Tří králů

// ---- Znalost webu ----
// Místo = "cesta#klíč" (bez klíče = začátek stránky). sel = selektor na stránce, label = jak se na
// místo zeptá návštěvník, say = co Klement řekne, když tam dorazí. Klement šišlá: r → l, ř → ž,
// č → c, š → s, ch → c (repliky neopravovat na spisovné).
var ARTICLE = {
  ask: "Cetls to?",
  places: {
    palce: { name: "Palce pod článkem", sel: ".palce", label: "Chci dát palec", say: "Dej palec!" },
    slovnicek: { sel: "#h-slovnicek, #slovnicek", label: "Kde je slovníček?", say: "Slovnícek!" },
    konec: { name: "Kontakt pod článkem", sel: "#poptavka, .closing", label: "Chci to probrat", say: "Napiš nám!" },
  },
  offer: ["#palce", "#slovnicek", "/#clanky", "#konec"],
};
function article(label, say) {
  return { label: label, say: say, ask: ARTICLE.ask, places: ARTICLE.places, offer: ARTICLE.offer, article: true };
}
var SITE = {
  "/": {
    name: "Úvod", label: "Zpátky na úvod", say: "Tady to známe!",
    places: {
      hledat: { name: "Hledání služeb", sel: "#capQ", label: "Co umíte?", say: "Napiš, co lešíš!", field: true },
      poptavka: { name: "Poptávka", sel: "#poptavka", label: "Chci poslat poptávku", say: "Tady nám napiš!" },
      reference: { name: "Reference", sel: "#reference", label: "Pro koho pracujete?", say: "Tihle nám věží!" },
      clanky: { name: "Nejnovější články", sel: "#clanky", label: "Co píšete?", say: "Naše clánky!" },
      otazky: { name: "Časté otázky a cena", sel: "#otazky", label: "Kolik to stojí?", say: "Tady je cena!", fact: "Nabídka nic nestojí" },
      kniha: { name: "Kniha návštěv", sel: "#chat-msg", label: "Napsat do knihy návštěv", say: "Napiš vzkaz!", field: true },
    },
    offer: ["/sluzby", "#otazky", "#poptavka", "/projekty", TEL],
  },
  "/sluzby": {
    name: "Služby", label: "Co umíte?", say: "Tohle umíme!",
    places: {
      "na-miru": { sel: "#na-miru", label: "Software na míru", say: "Na míru!" },
      integrace: { name: "Integrace", sel: "#integrace", label: "Propojit nástroje", say: "Plopojíme to!" },
      prevzeti: { name: "Převzetí projektu", sel: "#prevzeti", label: "Převzít projekt", say: "Pževezmeme to!" },
      hosting: { sel: "#hosting", label: "Hosting a provoz", say: "Hlídáme to!" },
      podniky: { sel: "#podniky", label: "Web pro podnik", say: "Weby pro podniky!" },
      skoleni: { sel: "#skoleni", label: "Školení", say: "Naucíme vás!" },
      jak: { name: "Jak spolupracujete", sel: "#jak", label: "Jak spolupracujete?", say: "Takhle to děláme!" },
      tech: { name: "Na čem stavíte", sel: "#tech", label: "Na čem stavíte?", say: "Na tomhle stavíme!" },
      poptavka: { name: "Poptávka", sel: "#poptavka", label: "Chci poptat", say: "Napiš nám!" },
    },
    offer: ["#jak", "#tech", "/projekty", "#poptavka"],
  },
  "/projekty": {
    name: "Projekty", label: "Ukažte projekty", say: "Naše plojekty!",
    places: { feed: { name: "Projekty a reference", sel: "#feed", label: "Co jste udělali?", say: "Koukej!" } },
    offer: ["#feed", "/sluzby", "/#poptavka", TEL],
  },
  "/hosting": {
    label: "Hosting webu", say: "Tady bydlí weby!",
    places: { poptavka: { name: "Poptávka hostingu", sel: "#poptavka", label: "Chci hosting", say: "Napiš, jaký web máš!" } },
    offer: ["#poptavka", "/sluzby", TEL],
  },
  "/prevzeti-vyvoje": {
    label: "Převzetí vývoje", say: "Pževezmeme to!",
    places: {
      jak: { name: "Jak probíhá převzetí", sel: "#s2", label: "Jak převzetí probíhá?", say: "Takhle to plobíhá!" },
      kde: { name: "Převzaté projekty", sel: "#s3", label: "Kde jste to dělali?", say: "Tady uz jsme to dělali!" },
    },
    offer: ["#jak", "#kde", "/#poptavka"],
  },
  "/skoleni": {
    label: "Školení", say: "Naucíme vás to!",
    places: {
      co: { name: "Co se na školení naučím", sel: "#s3", label: "Co se naučím?", say: "Tohle dostaneš!" },
      odber: { name: "Odběr novinek o školení", sel: "#odber-email", label: "Dejte vědět o termínu", say: "Napiš mail!", field: true },
      probehla: { sel: "#s4", label: "Proběhlá školení", say: "Uz bylo!" },
    },
    offer: ["#co", "#odber", "#probehla"],
  },
  "/kariera": {
    name: "Kariéra", label: "Hledáte lidi?", say: "Hledáme paltáka!", ask: "Ceš k nám?",
    places: {
      provize: { name: "Provize obchodního partnera", sel: "#provize", label: "Kolik se dá vydělat?", say: "Deset plocent!", fact: "Obchodní partner má 10 % provize" },
      proc: { name: "Proč bez fixního platu", sel: "#proc-provize", label: "Proč bez fixu?", say: "Tady to vysvětlujem!" },
      prihlaska: { name: "Přihláška", sel: "#prihlaska", label: "Chci se přihlásit", say: "Ozvi se!" },
    },
    offer: ["#provize", "#proc", "#prihlaska"],
  },
  "/kniha-navstev": {
    label: "Kniha návštěv", say: "Kniha návštěv!", ask: "Napíšeš?",
    places: {
      vzkaz: { name: "Psaní vzkazu", sel: "#chat-msg", label: "Napsat vzkaz", say: "Sem napiš!", field: true },
      pocitani: { name: "Počítání návštěv bez cookies", sel: "#jak-pocitame", label: "Jak počítáte návštěvy?", say: "Bez sušenek!" },
    },
    offer: ["#vzkaz", "#pocitani", "/"],
  },
  "/media": {
    label: "Pro média", say: "Pro novináže!",
    places: {
      logo: { sel: "#logo", label: "Logo ke stažení", say: "To jsem já!", fact: "Klement je srdce z loga" },
      spoty: { name: "Reklamní spoty", sel: "#spoty", label: "Spoty s Klementem", say: "Hlaju ve filmu!", fact: "Klement hraje v reklamních spotech" },
      barvy: { sel: "#barvy", label: "Barvy značky", say: "Indigo!" },
      kontakt: { sel: "#kontakt", label: "Kontakt pro média", say: "Piš sem!" },
    },
    offer: ["#logo", "#spoty", "#barvy", "#kontakt"],
  },
  "/tynecko": {
    label: "Web pro Týnecko", say: "Web jako dálek!",
    places: { poptavka: { name: "Web jako dárek", sel: "#poptavka", label: "Chci web jako dárek", say: "Napiš nám!" } },
    offer: ["#poptavka", TEL],
  },
  "/pruvodce": article("Průvodce internetem", "Plůvodce!"),
  "/mrtvy-internet": article("Mrtvý internet", "Mltvej intelnet!"),
  "/platby": article("Jak přijímat platby", "Penízky!"),
  "/prd": article("Co je to PRD?", "Co je PLD?"),
  "/doprava": article("Jak posílat zboží", "Balíky!"),
  "/eshop": article("Jak na e-shop", "E-šop!"),
  "/navstevnost": article("Měření bez cookies", "Bez sušenek!"),
  "/starlink": article("Starlink", "Intelnet z nebe!"),
  "/vyber-ai": article("Kterou AI do firmy", "AI do filmy!"),
  "/cookies": article("Cookie lišta", "Tady to vysvětlujem!"),
  "/jen-nezbytne": {
    label: "Rozšíření proti cookie lištám", say: "Plyč s lištama!",
    places: { stahnout: { name: "Stáhnout rozšíření", sel: "#stahnout", label: "Chci rozšíření", say: "Tady si ho stáhni!" } },
    offer: ["#stahnout", "/navstevnost", TEL],
  },
};
var OTHER = { label: "", say: "", places: {}, offer: ["/sluzby", "/#poptavka", TEL] };

// ---- Repliky ----
// Ručně laděné hlásky (slabiky [výška od, do, délka s], pre/post = šum na začátku/konci);
// ostatní repliky dostanou hlásek z textu (voice).
var LINES = [
  { text: "Fujlek!", syl: [[780, 740, 0.1], [860, 560, 0.17]], pre: 0.05 },
  { text: "Kdesi?", syl: [[620, 590, 0.1], [700, 1060, 0.17]] },
  { text: "Aháá!", syl: [[560, 650, 0.09], [720, 1000, 0.12], [1000, 640, 0.2]] },
];
var TUNED = {
  "Coceš?": { syl: [[600, 560, 0.11], [680, 1020, 0.15]], post: 0.12 },
  "Pustíme lálio?": { syl: [[600, 580, 0.08], [680, 650, 0.1], [620, 600, 0.08], [700, 680, 0.1], [640, 620, 0.08], [720, 1080, 0.16]] },
  "Hulá!": { syl: [[640, 700, 0.1], [760, 1100, 0.18]] },
};
var ASK = "Coceš?";

// hlásek z textu: slabika na skupinu samohlásek, otázka na konci stoupá, zvolání klesá
function voice(text) {
  if (TUNED[text]) return { text: text, syl: TUNED[text].syl, pre: TUNED[text].pre, post: TUNED[text].post };
  var groups = text.toLowerCase().match(/[aeiouyáéíóúůýě]+/g) || ["a"];
  var n = Math.min(groups.length, 9), q = /\?\s*$/.test(text), ex = /!\s*$/.test(text), syl = [];
  for (var i = 0; i < n; i++) {
    var base = 610 + ((i * 3) % 5) * 18 - i * 5, d = /[áéíóúůý]/.test(groups[i]) ? 0.13 : 0.09;
    if (i < n - 1) syl.push([base, base - 20 + (i % 2) * 40, d]);
    else if (q) syl.push([base + 60, 1040, 0.16]);
    else if (ex) syl.push([base + 220, 560, 0.18]);
    else syl.push([base, base - 70, 0.15]);
  }
  var line = { text: text, syl: syl };
  if (/^[sšfcč]/i.test(text)) line.pre = 0.05;
  if (/[sšcč][?!.]*$/i.test(text)) line.post = 0.1;
  return line;
}
function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
function rand(a, b) { return a + Math.random() * (b - a); }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

// ---- Stav ----
var page = null;          // { path, phone, reduce } ze stránky
var site = OTHER;         // znalost aktuální stránky
var found = {};           // které selektory na stránce opravdu jsou (probe)
var mem = {};             // paměť karty
var body = {};            // poslední hlášení těla (poloha, krabice, návštěvník…)
var hidden = false;
var lastActivity = Date.now(), lastIdleAsk = 0;

function post(m) { postMessage(m); }
function save() { post({ cmd: "save", mem: mem }); }

// ---- Příkazy tělu a čekání na výsledek ----
var seq = 0, waits = {}, motorId = 0;
var MOTOR = { walk: 1, jump: 1, idle: 1, guide: 1, exit: 1, enter: 1, build: 1, snowfight: 1, screenball: 1 };
function send(cmd, args) {
  var m = args || {};
  m.cmd = cmd;
  m.id = ++seq;
  if (MOTOR[cmd]) motorId = m.id;
  post(m);
  return m.id;
}

// ---- Scénáře: jeden běží, nový (klik, otázka v prostoji) ten starý zruší ----
var CANCEL = {};
var script = null;
function run(fn) {
  if (script) kill(script);
  var s = script = { dead: false, waits: [] };
  fn(s).catch(function (err) { if (err !== CANCEL) console.error(err); }).then(function () {
    if (script !== s) return;
    script = null;
    send("idle", { ms: 500 }); // pak zase volné chování (wander)
  });
}
function kill(s) {
  s.dead = true;
  s.waits.forEach(function (id) { var r = waits[id]; delete waits[id]; if (r) r(null); });
}
// pošle příkaz a počká na jeho výsledek; zrušený scénář skončí výjimkou
function call(s, cmd, args) {
  var id = send(cmd, args);
  s.waits.push(id);
  return new Promise(function (res) { waits[id] = res; }).then(function (r) {
    if (s.dead) throw CANCEL;
    return r || {};
  });
}
function say(s, text) { return call(s, "say", voice(text)); }
// otázka s volbami pro návštěvníka; vrátí id zvolené volby, nebo null (zavřel bublinu)
function ask(s, text, items) {
  var m = voice(text);
  m.list = items;
  return call(s, "say", m).then(function (r) { return r.choice || null; });
}
function stay(s) { send("idle", { ms: 600000 }); }
function pose(cls, ms) { post({ cmd: "pose", cls: cls, ms: ms || 1400 }); }
function sleep(s, ms) {
  return new Promise(function (res) { setTimeout(res, ms); }).then(function () { if (s.dead) throw CANCEL; });
}

// ---- Místa ----
// "cesta#klíč" → { path, key, ref, place, page }
function placeOf(ref) {
  var i = ref.indexOf("#"), path = i < 0 ? ref : ref.slice(0, i) || page.path, key = i < 0 ? "" : ref.slice(i + 1);
  var pg = SITE[path] || OTHER, pl = key ? (pg.places || {})[key] || null : null;
  return { path: path, key: key, ref: path + (key ? "#" + key : ""), place: pl, page: pg };
}
function labelOf(p) { return p.place ? p.place.label : p.page.label; }
// jak si místo zapamatuje návštěvník (u článků s názvem článku)
function nameOf(p) {
  var n = p.place ? p.place.name || p.place.label : p.page.name || p.page.label;
  return p.place && p.page.article ? n + " (" + p.page.label + ")" : n;
}
// co se návštěvník naučil: navštívená místa (mem.log, nejnovější na konci) a fakta (mem.facts)
function learn(fact) {
  mem.facts = (mem.facts || []).filter(function (f) { return f !== fact; });
  mem.facts.push(fact);
  if (mem.facts.length > 12) mem.facts.shift();
  save();
}
function usable(p) {
  if (!p.page.label && !p.place) return false;
  if (p.path !== page.path) return true;
  return p.key ? !!(p.place && found[p.place.sel]) : true;
}
// volby podle stránky + „něco nového“, co spolu ještě neviděli
function offer() {
  var items = [];
  site.offer.forEach(function (ref) {
    if (ref === TEL) return items.push({ id: TEL, label: "Spojit s člověkem", act: { href: TEL } });
    var p = placeOf(ref);
    if (usable(p) && !(p.path === page.path && !p.key)) items.push({ id: p.ref, label: labelOf(p) });
  });
  if (items.length < 5 && unseen().length) items.push({ id: "novinka", label: "Ukaž mi něco nového" });
  return items;
}
// místa, která spolu ještě neviděli (nejdřív na téhle stránce)
function unseen() {
  var here = [], away = [];
  Object.keys(SITE).forEach(function (path) {
    var pg = SITE[path];
    if (pg.article && path !== page.path) { if (!mem.seen[path]) away.push(path); return; }
    if (path !== page.path && !mem.seen[path]) away.push(path);
    Object.keys(pg.places).forEach(function (key) {
      var ref = path + "#" + key, p = placeOf(ref);
      if (mem.seen[ref] || pg.article) return;
      if (path === page.path) { if (usable(p)) here.push(ref); }
      else away.push(ref);
    });
  });
  return here.concat(away);
}
function seen(ref) {
  mem.seen[ref] = (mem.seen[ref] || 0) + 1;
  mem.log = (mem.log || []).filter(function (r) { return r !== ref; });
  mem.log.push(ref);
  if (mem.log.length > 30) mem.log.shift();
  save();
}

// dovede návštěvníka na místo: na téhle stránce doběhnou, jinak odejdou krajem okna a na nové
// stránce přijdou (paměť nese, kam jdou); hold = za ručičku, jinak jde návštěvník za ním
function goPlace(s, ref, hold) {
  var p = placeOf(ref);
  if (hold === undefined) hold = Math.random() < 0.5;
  return say(s, hold ? "Dej lucicku!" : pick(["Za mnou!", "Pojď!", "Ukázu ti to!"])).then(function () {
    if (p.path !== page.path) {
      return call(s, "exit", { hold: hold }).then(function (r) {
        mem.pending = { ref: p.ref, hold: hold, side: r.side || 1 };
        save();
        post({ cmd: "nav", href: p.path });
        return sleep(s, 60000); // stránka odchází
      });
    }
    return arrive(s, p, hold);
  });
}
function arrive(s, p, hold) {
  var sel = p.place ? p.place.sel : "h1";
  return call(s, "guide", { sel: sel, hold: hold }).then(function (r) {
    if (!r.ok) return say(s, "Hmm, nikde!");
    var again = mem.seen[p.ref];
    seen(p.ref);
    if (p.place && p.place.fact) learn(p.place.fact);
    pose("point", 1800);
    var line = p.place ? p.place.say : p.page.say;
    var first = again && Math.random() < 0.5 ? say(s, "Zase tady!") : Promise.resolve();
    return first.then(function () { return say(s, line || "Tadá!"); }).then(function () {
      if (p.place && p.place.field) post({ cmd: "focus", sel: sel });
    });
  });
}

// ---- Rozhovor po kliku ----
function radioItems() {
  return XMAS
    ? [{ id: "radio:vanoce", label: "Jo, koledy", act: { radio: "vanoce" } }, { id: "radio:pop", label: "Jo, pop", act: { radio: "pop" } }, { id: "ne", label: "Teď ne" }]
    : [{ id: "radio:pop", label: "Jo, pusť", act: { radio: "pop" } }, { id: "ne", label: "Teď ne" }];
}
function radio(s) {
  return ask(s, "Pustíme lálio?", radioItems()).then(function (c) {
    if (c && c.indexOf("radio:") === 0) { mem.radio = "open"; learn("Indigo má vlastní rádio"); pose("happy"); return say(s, "Hulá!"); }
    if (c === "ne") { mem.radio = "no"; save(); return say(s, "Tak jindy!"); }
    if (!mem.radio) { mem.radio = "asked"; save(); }
  });
}
// sněhulák: vybere místo na hraně v okně, oba tam doběhnou a opravdu ho postaví (na stránce zůstane)
function snowmanHere() { return XMAS && !(mem.snowmen && mem.snowmen[page.path]); }
function snowman(s) {
  return ask(s, "Postavíme sněhuláka?", [{ id: "jo", label: "Jo, postavíme" }, { id: "ne", label: "Teď ne" }]).then(function (c) {
    if (c !== "jo") return c === "ne" ? say(s, "Tak jindy!") : null;
    return call(s, "snowspot").then(function (r) {
      if (!r.ok) return say(s, "Tady není místo!");
      return say(s, "Pojď!")
        .then(function () { return call(s, "guide", { sel: "@stavba", hold: true }); })
        .then(function (g) { return g.ok ? call(s, "build") : { ok: false }; })
        .then(function (b) {
          if (!b.ok) return say(s, "Hmm!");
          mem.snowmen = mem.snowmen || {};
          mem.snowmen[page.path] = b.save;
          learn("Spolu jsme postavili sněhuláka");
          pose("happy", 1600);
          return say(s, "Tadá!").then(function () { return sleep(s, 500); }).then(function () { return say(s, "Je kálovský!"); })
            // sněhulák ožije a pozdraví, Klement žasne
            .then(function () { return call(s, "smwake"); })
            .then(function (w) {
              if (!w.ok) return;
              learn("Sněhulák, kterého postavíte, ožije a mluví");
              pose("wow", 1300);
              return sleep(s, 300).then(function () { return say(s, "Von mluví!"); });
            });
        });
    });
  });
}
// koulování: bez ptaní, v prostoji, když oba stojí
var lastFight = 0;
function snowfight(s) {
  lastFight = Date.now();
  return say(s, pick(["Koulovacka!", "Chyť!", "Pozol!"]))
    .then(function () { return call(s, "snowfight", { rounds: 3 + Math.floor(Math.random() * 3) }); })
    .then(function (r) { if (r.ok) { pose("happy", 1400); return say(s, pick(["Mám tě!", "Hihi!", "Tlefa!"])); } });
}
// koule do monitoru: v prostoji, když stojí oba; Klement trefí sklo „do obličeje“ a návštěvník
// (jeho postavička) vybere, jak zareaguje: hodí ji zpátky, setře ji, chce další, nebo ho zarazí
// („Nech toho“ platí do konce návštěvy)
var GLASS_HIT = ["Plesk! Mám tě!", "Tlefa do okna!", "Hihi, lovnou do obliceje!", "Bác! Pžímo do skla!"];
function screenball(s, n) {
  n = n || 1;
  mem.glassAt = Date.now();
  save();
  return call(s, "screenball").then(function (r) {
    if (!r.ok) return;
    if (!mem.glass) { mem.glass = 1; learn("Klement trefí i monitor"); }
    if (body.you !== "stand") return say(s, pick(GLASS_HIT));
    return ask(s, pick(GLASS_HIT), [
      { id: "zpet", label: "Hodím ti ji zpátky" },
      { id: "setru", label: "Setřu to" },
      { id: "jeste", label: "Ještě jednu" },
      { id: "nech", label: "Nech toho" },
    ]).then(function (c) {
      if (c === "zpet") {
        return call(s, "snowfight", { rounds: 1, you: true, sure: true }).then(function (f) {
          if (!f.ok) return say(s, "Tady není místo!");
          return say(s, pick(["Au! Jsme kvit!", "Hihi, tlefa!"]));
        });
      }
      if (c === "setru") {
        return call(s, "glass", { act: "wipe" }).then(function (w) {
          if (!w.ok) return say(s, "Uz je cisto!");
          pose("happy", 1400);
          return say(s, pick(["Cisto!", "Jako nové!"]));
        });
      }
      if (c === "jeste") {
        if (n >= 3) { pose("oops", 1300); return say(s, "Uz mě bolí luka!"); }
        pose("happy", 1200);
        return say(s, "Hulá!").then(function () { return screenball(s, n + 1); });
      }
      if (c === "nech") {
        mem.glass = "ne";
        save();
        post({ cmd: "glass", act: "slide" });
        pose("oops", 1300);
        return say(s, "Plomiň!").then(function () { return say(s, "Uz nebudu!"); });
      }
    });
  });
}
function glassOk() { return XMAS && !page.reduce && mem.glass !== "ne" && Date.now() - (mem.glassAt || 0) > 150000; }
function conversation(s) {
  mem.asks = (mem.asks || 0) + 1;
  save();
  // každá třetí otázka je nabídka: rádio, nebo (o Vánocích) sněhulák, střídavě
  if (mem.asks % 3 === 0) {
    var r = mem.radio !== "open", m = snowmanHere();
    if (r && m) return (mem.asks / 3) % 2 ? radio(s) : snowman(s);
    if (r) return radio(s);
    if (m) return snowman(s);
  }
  return ask(s, site.ask || ASK, offer()).then(function (c) { return answer(s, c); });
}
function answer(s, c) {
  if (!c || c === TEL) return;
  if (c === "novinka") {
    var list = unseen();
    if (!list.length) return say(s, "Uz jsme všechno viděli!");
    return goPlace(s, list[0]);
  }
  return goPlace(s, c);
}

function intro(s) {
  var line = LINES[mem.step || 0];
  mem.step = (mem.step || 0) + 1;
  save();
  var p = call(s, "say", line);
  if (mem.step < LINES.length) return p;
  // po „Aháá!“ shora spadne návštěvník, Klement ho sleduje a po dopadu se zeptá
  mem.met = true;
  learn("Klement je maskot Indigo Studia");
  return p.then(function () { return call(s, "spawn", { quiet: false }); })
    .then(function () { return sleep(s, 450); })
    .then(function () { pose("happy"); return conversation(s); });
}

// ---- Otázky v prostoji („kraviny“) ----
// ok = smí se teď zeptat; každá jednou za návštěvu, kromě „neviděli jsme“
var KRAVINY = [
  { id: "radio", ok: function () { return !mem.radio; }, run: radio },
  {
    id: "snih", ok: function () { return XMAS; },
    run: function (s) {
      // jen když leží kupa sněhu daleko (ať opravdu někam jdou); jinak jiná kravina
      return call(s, "snow").then(function (r) {
        if (!r.ok) {
          mem.krav.snih = 0;
          var alt = KRAVINY.filter(function (k) { return k.id !== "snih" && (k.again || !mem.krav[k.id]) && k.ok(); });
          if (!alt.length) return;
          var k = pick(alt);
          mem.krav[k.id] = (mem.krav[k.id] || 0) + 1;
          save();
          return k.run(s);
        }
        return ask(s, "Ceš něco ukázat?", [{ id: "jo", label: "Jo, ukaž" }, { id: "ne", label: "Teď ne" }]).then(function (c) {
          if (c !== "jo") return c === "ne" ? say(s, "Tak jindy!") : null;
          return say(s, "Dej lucicku!")
            .then(function () { return call(s, "guide", { sel: "@snih", hold: true }); })
            .then(function (g) {
              if (!g.ok) return say(s, "Hmm, roztál!");
              pose("point", 1800);
              learn("Na webu sněží do Tří králů");
              return say(s, "Koukej!")
                .then(function () { pose("happy", 1600); post({ cmd: "pose", who: "you", cls: "hop", ms: 450 }); return say(s, "Kupa sněhu!"); })
                .then(function () { return sleep(s, 700); })
                .then(function () { return say(s, "Hezká, ne?"); });
            });
        });
      });
    },
  },
  { id: "snehulak", ok: snowmanHere, run: snowman },
  {
    id: "logo", ok: function () { return page.path !== "/media"; },
    run: function (s) {
      return ask(s, "Víš, kdo kleslil logo?", [{ id: "kdo", label: "Kdo?" }, { id: "nevim", label: "Nevím" }]).then(function (c) {
        if (!c) return;
        learn("Logo nakreslila Veronika");
        return say(s, "Velonika!")
          .then(function () { return ask(s, "Já jsem z něj! Ukázu ti ho?", [{ id: "jo", label: "Jo, ukaž" }, { id: "ne", label: "Teď ne" }]); })
          .then(function (c2) { if (c2 === "jo") return goPlace(s, "/media#logo", true); });
      });
    },
  },
  {
    id: "susenka", ok: function () { return page.path !== "/cookies"; },
    run: function (s) {
      return ask(s, "Nemáš sušenku?", [{ id: "ne", label: "Nemám" }, { id: "na", label: "Na, tady" }]).then(function (c) {
        if (!c) return;
        if (c === "na") pose("happy");
        return say(s, c === "na" ? "Mňam!" : "Nevadí!")
          .then(function () { learn("Indigo nemá cookie lištu"); return ask(s, "My cookies lištu nemáme!", [{ id: "proc", label: "Proč?" }, { id: "aha", label: "Aha" }]); })
          .then(function (c2) { if (c2 === "proc") return goPlace(s, "/cookies"); });
      });
    },
  },
  {
    id: "koruna", ok: function () { return true; },
    run: function (s) {
      return ask(s, "Líbí se ti moje koluna?", [{ id: "jo", label: "Moc" }, { id: "ujde", label: "Ujde" }]).then(function (c) {
        learn("Klement nosí korunu");
        if (c === "jo") { pose("happy", 1600); return say(s, "Jsem kálovský!"); }
        if (c === "ujde") { pose("r-spin", 720); return say(s, "Hmpf!"); }
      });
    },
  },
  {
    id: "kniha", ok: function () { return page.path !== "/kniha-navstev" && page.path !== "/"; },
    run: function (s) {
      return ask(s, "Napíšeš mi do knihy?", [{ id: "jo", label: "Jo" }, { id: "ne", label: "Teď ne" }]).then(function (c) {
        if (c === "jo") return goPlace(s, "/kniha-navstev#vzkaz");
        if (c === "ne") return say(s, "Tak jindy!");
      });
    },
  },
  {
    id: "nevideli", again: true, ok: function () { return unseen().length > 0; },
    run: function (s) {
      var list = unseen().slice(0, 2).map(function (ref) { return { id: ref, label: labelOf(placeOf(ref)) }; });
      list.push({ id: "ne", label: "Teď ne" });
      return ask(s, "Tohle jsme ještě neviděli!", list).then(function (c) {
        if (c && c !== "ne") return goPlace(s, c);
      });
    },
  },
];
function idleQuestion() {
  var list = KRAVINY.filter(function (k) { return (k.again || !mem.krav[k.id]) && k.ok(); });
  if (!list.length) return;
  var k = pick(list);
  mem.krav[k.id] = (mem.krav[k.id] || 0) + 1;
  save();
  run(function (s) { stay(s); pose("wave", 1500); return k.run(s); });
}
setInterval(function () {
  if (!page) return;
  if (script || hidden || Date.now() - lastActivity < IDLE_MS || Date.now() - lastIdleAsk < IDLE_GAP) return;
  if (body.you === "stand") {
    lastIdleAsk = Date.now();
    // o Vánocích občas hodí kouli do monitoru (nejvýš jednou za dvě a půl minuty i přes stránky)
    if (glassOk() && Math.random() < 0.3) run(screenball);
    // nebo se začnou koulovat (nejvýš jednou za dvě minuty)
    else if (XMAS && !page.reduce && Date.now() - lastFight > 120000 && Math.random() < 0.4) run(snowfight);
    else idleQuestion();
  }
  else if (body.you === "none" && !mem.step && !mem.hint) {
    // ještě se neznají: jednou za návštěvu zamává a pozdraví (ať je jasné, že se na něj dá kliknout)
    lastIdleAsk = Date.now();
    mem.hint = 1;
    save();
    run(function (s) { stay(s); pose("wave", 1800); return say(s, "Ahoj!"); });
  }
}, 1000);

// ---- Reakce na to, co návštěvník dělá: jásot (happy), údiv (wow), dětské zaujetí (curious) ----
// poses = pohyb a výraz, snd = zvuk, lines = co občas řekne (p = pravděpodobnost, once = jednou za stránku)
var REACT = {
  link: { poses: ["curious"], snd: "curious", lines: ["Kam to vede?", "Jé, odkaz!"], p: 0.3 },
  button: { poses: ["happy"], snd: "yay", lines: ["Klik!", "Jé!"], p: 0.25 },
  menu: { poses: ["wow"], snd: "wow", lines: ["Óóó!", "Tolik věcí!"], p: 0.45 },
  zoom: { poses: ["wow", "happy"], snd: "whee", lines: ["Wíí!", "Jedem!"], p: 0.5 },
  bottom: { poses: ["wow"], snd: "wow", lines: ["Konec stlánky!", "Uz dál nic!"], p: 0.6, gap: 8000 },
  focus: { poses: ["curious"], snd: "curious", lines: ["Co píšeš?"], p: 0.9, once: true },
  type: { poses: ["curious"], gap: 1500 },
  submit: { poses: ["curious"], snd: "curious" },
  sent: { poses: ["happy"], snd: "yay", lines: ["Hulá!", "Odesláno!"], p: 1 },
  // chyba ve formuláři (nevyplněné pole, špatný e-mail, hláška s třídou err)
  invalid: { poses: ["oops"], lines: ["A jéje!"], p: 1, gap: 3000 },
  // odeslání selhalo: „Ups!“ a nabídne e-mail (scénář failed níž)
  fail: { poses: ["oops"], gap: 3000 },
  select: { poses: ["curious"], snd: "curious", lines: ["Co to je?", "Ukaž!"], p: 0.5 },
  copy: { poses: ["wow"], snd: "wow", lines: ["Kopíluješ?"], p: 0.6 },
  snow: { poses: ["happy"], snd: "yay", lines: ["Sníh!", "Vlocky!"], p: 0.35 },
  resize: { poses: ["wow"], snd: "wow", lines: ["Jéé, natahuje se to!"], p: 0.6 },
  "you-drag": { poses: ["wow"], snd: "wow", lines: ["Ty lítáš!", "Wíí!"], p: 0.9, gap: 1200 },
  "you-land": { poses: ["happy"], snd: "yay", lines: ["Hop!", "Dobže!"], p: 0.5, gap: 1200 },
  // návštěvník setřel kouli ze skla kurzorem nebo prstem
  wiped: { poses: ["happy"], snd: "yay", lines: ["Cisto!", "Jako nové!"], p: 0.8 },
};
var lastReact = 0, lastKind = {}, lastReactSay = 0, saidOnce = {};
function failed(s, mail) {
  return say(s, "Ups!").then(function () {
    if (body.you !== "stand") return;
    return ask(s, "Napíšeš maila?", [{ id: "mail", label: "Napsat maila", act: { href: mail } }, { id: "znovu", label: "Zkusím to znovu" }])
      .then(function (c) { if (c === "mail") { pose("happy"); return say(s, "Hulá!"); } if (c === "znovu") return say(s, "Dobže!"); });
  });
}
function react(kind, m) {
  // každá akce má vlastní odstup (gap), mezi různými stačí necelá vteřina
  var r = REACT[kind], t = Date.now();
  var urgent = kind === "invalid" || kind === "fail" || kind === "sent"; // výsledek formuláře má přednost
  if (!r || (!urgent && t - lastReact < 900) || t - (lastKind[kind] || 0) < (r.gap || 2500)) return;
  lastReact = lastKind[kind] = t;
  if (kind === "fail" && mem.met && !hidden) {
    post({ cmd: "pose", cls: "oops", ms: 1300 });
    return run(function (s) { return failed(s, m.mail); });
  }
  post({ cmd: "pose", cls: pick(r.poses), ms: 1300, snd: r.snd });
  if (kind === "sent") post({ cmd: "pose", who: "you", cls: "hop", ms: 450 });
  // mluví jen, když zrovna nic jiného neříká ani nikam nevede
  if (!r.lines || !mem.met || hidden || (r.once && saidOnce[kind])) return;
  if (script && kind !== "invalid") return; // chyba přebije i rozjetou kravinu
  if (t - lastReactSay < 9000 || Math.random() > r.p) return;
  lastReactSay = t;
  saidOnce[kind] = 1;
  run(function (s) { return say(s, pick(r.lines)); });
}

// klik na návštěvníka: jeho bublina s tím, co mu Klement ukázal (místa jdou znovu navštívit) a co ví
function memory(s) {
  var log = mem.log && mem.log.length ? mem.log : Object.keys(mem.seen); // starší paměť bez pořadí
  var items = log.filter(function (ref) { return placeOf(ref); }).slice(-5).reverse().map(function (ref) { return { id: ref, label: nameOf(placeOf(ref)) }; });
  var facts = (mem.facts || []).slice(-3).reverse();
  if (!items.length && !facts.length) {
    return call(s, "yousay", { title: "Zatím nic nevím.", list: [] }).then(function () { return say(s, "Klikni na mě!"); });
  }
  var more = log.length - items.length;
  return call(s, "yousay", {
    title: items.length ? "Klement mi ukázal:" : "", list: items,
    more: more > 0 ? "a ještě " + more + " " + (more < 5 ? "další" : "dalších") : "",
    factsTitle: items.length ? "A vím, že:" : "Už vím, že:", facts: facts,
  }).then(function (r) { if (r.choice) return goPlace(s, r.choice); });
}

// ---- Volné chování: kam dál, když nic nedělá (dřív decide v avatar.js) ----
var lastWander = "";
function act(cmd, args) { lastWander = cmd; return send(cmd, args); }
function wander(b) {
  var c = b.c, lo = b.lo, hi = b.hi, roll = Math.random();
  if (page.reduce) return act("idle", { ms: 5000 });
  // po chůzi vždycky chvíli postojí
  if (lastWander === "walk") return act("idle", { ms: rand(1200, 3800) });
  if (b.you === "stand") {
    // drží se u návštěvníka: daleko → dojde k němu, moc blízko → poodstoupí, jinak postává
    var sameLevel = Math.abs(b.yfeet - b.feet) < 14;
    if (!sameLevel) {
      if (b.yground >= 0) return act("jump", { plat: b.yground });
      if (b.yground === -1 && b.ground !== -1) return act("walk", { x: b.yc < c ? lo - b.W : hi + b.W });
    } else {
      var d = Math.abs(b.yc - c), gap = b.gap;
      if (d > gap + b.W * 1.2 || d < gap * 0.7) {
        var sd = d < gap * 0.7 ? (d > 4 ? Math.sign(c - b.yc) : (c - lo > hi - c ? -1 : 1)) : -Math.sign(b.yc - c);
        var to = clamp(b.yc + sd * gap, lo, hi);
        if ((to - b.yc) * sd < gap * 0.7) to = clamp(b.yc - sd * gap, lo, hi);
        if (Math.abs(to - c) > 12) return act("walk", { x: to });
      }
    }
    if (roll < 0.25) pose("wave", 1500);
    return act("idle", { ms: rand(1800, 4000) });
  }
  // skok na jinou krabici v dosahu
  if (roll < (b.ground !== -1 ? 0.28 : 0.42)) {
    var cands = b.plats.filter(function (p) {
      if (p.i === b.ground) return false;
      var dy = p.t - b.feet;
      if (dy > -40 && dy < 40) return false; // stejná výška = dojde pěšky
      if (dy < -360 || p.t > b.floor - 60) return false;
      return Math.abs(clamp(c, p.l + b.W / 2, p.r - b.W / 2) - c) < 340;
    });
    if (cands.length) return act("jump", { plat: pick(cands).i });
  }
  // z krabice seskočit přes okraj
  if (b.ground !== -1 && roll < 0.45) return act("walk", { x: c - b.gl < b.gr - c ? b.gl - b.W : b.gr + b.W });
  if (roll < 0.55) { pose("wave", 1500); return act("idle", { ms: rand(1500, 2200) }); }
  if (roll < 0.72) return act("idle", { ms: rand(1500, 3500) });
  var t = clamp(rand(lo, hi), lo, hi);
  if (Math.abs(t - c) < 60) t = clamp(c + (Math.random() < 0.5 ? -1 : 1) * rand(80, 220), lo, hi);
  act("walk", { x: t });
}

// ---- Začátek na stránce ----
function start() {
  run(function (s) {
    var p = mem.pending;
    // přišli spolu z jiné stránky: vejdou krajem okna, odkud šli, a dojdou na místo
    if (p && placeOf(p.ref).path === page.path) {
      delete mem.pending;
      save();
      return call(s, "enter", { side: -(p.side || 1), hold: p.hold }).then(function () {
        return arrive(s, placeOf(p.ref), p.hold);
      });
    }
    if (p) { delete mem.pending; save(); }
    return call(s, "walk", { x: body.vw * rand(0.18, 0.4) }).then(function () {
      if (!mem.met) return;
      // už se znají: návštěvník přiletí sám; na nové stránce Klement řekne, co tu je
      return call(s, "spawn", { quiet: true }).then(function () {
        pose("wave", 1500);
        if (mem.pages[page.path] === 1 && site.say) return sleep(s, 400).then(function () { return say(s, site.say); });
      });
    });
  });
}

// ---- Zprávy ze stránky ----
onmessage = function (e) {
  var m = e.data;
  if (m.body) body = m.body;
  switch (m.ev) {
    case "init":
      page = m.page;
      mem = m.mem || {};
      mem.seen = mem.seen || {};
      mem.krav = mem.krav || {};
      mem.pages = mem.pages || {};
      mem.pages[page.path] = (mem.pages[page.path] || 0) + 1;
      site = SITE[page.path] || OTHER;
      save();
      // sněhulák, kterého tu spolu postavili, na stránce stojí dál
      if (XMAS && mem.snowmen && mem.snowmen[page.path]) post({ cmd: "snowmen", list: [mem.snowmen[page.path]] });
      // které místa z mapy na stránce opravdu jsou
      var sels = Object.keys(site.places).map(function (k) { return site.places[k].sel; });
      var id = send("probe", { sels: sels });
      waits[id] = function (r) { found = (r && r.found) || {}; start(); };
      break;
    case "done":
      var w = waits[m.id];
      if (m.id === motorId) motorId = 0;
      if (w) { delete waits[m.id]; w(m.res || {}); }
      else if (!script && !motorId) wander(body);
      break;
    case "ready":
      if (!script && !motorId) wander(body);
      break;
    case "poke":
      lastActivity = Date.now();
      if (!mem.met) run(intro);
      else if (body.you === "none") run(function (s) {
        return call(s, "spawn", { quiet: true }).then(function () { return conversation(s); });
      });
      else run(conversation);
      break;
    case "grab":
      lastActivity = Date.now();
      if (script) { kill(script); script = null; }
      motorId = 0;
      break;
    case "activity":
      lastActivity = Date.now();
      break;
    case "act":
      react(m.kind, m);
      break;
    case "krav": // ladění: __avatar.brain.postMessage({ ev: "krav", id: "snih" })
      if (m.id === "koule") run(snowfight);
      if (m.id === "sklo") run(screenball);
      if (m.ref) run(function (s) { return goPlace(s, m.ref, m.hold); }); // ladění: { ev: "krav", ref: "#otazky" }
      KRAVINY.forEach(function (k) { if (k.id === m.id) run(function (s) { stay(s); return k.run(s); }); });
      break;
    case "you-poke":
      lastActivity = Date.now();
      run(memory);
      break;
    case "vis":
      hidden = m.hidden;
      break;
  }
};
