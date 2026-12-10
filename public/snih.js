/* Sníh (sezónní dekorace) — načítá ho vanoce.js, takže končí spolu s výzdobou po 6. 1. 2027.

   Tři vrstvy na třech plátnech, bez myši a bez čteček:
   1. Pozadí: řídké vločky nad malůvkami a pod obsahem (z-index -1). Mají hloubku — vzdálené
      jsou menší, průhlednější, padají pomaleji a při posunu stránky se hýbou méně (paralaxa).
   2. Kurzor: z kurzoru sněží, pohybem víc; kliknutí kamkoliv vyhodí hrst vloček a dokud se drží
      tlačítko, sype se dál. Pohyb kurzoru vločky kolem sebe rozfoukává. Na dotyku klepnutí
      a tažení prstem. Plátno je nad obsahem, ale pod nabídkami a bublinami (z-index 4).
   3. Závěje: vločky se usazují na horních hranách „krabic" — cokoli s viditelnou horní hranou
      (rámeček nahoře, vlastní pozadí, stín, tlačítka a pole formulářů, čáry). Na zaoblených
      rozích sníh sedí níž po oblouku. Sesouvá se podle sypného úhlu, výš než strop se neudrží
      a přepadá přes okraje — hroudy padají na další hrany níž. Kliknutí na krabici z ní sníh
      setřese, rychlý průjezd kurzorem závějí ho rozhrne.
      Závěje jsou na vlastním plátně připnutém ke stránce (pás kolem okna), takže jedou s obsahem
      i tam, kde prohlížeč posouvá stránku mimo skript (Safari na iPhonu): na pevném plátně by se
      od hran odtrhávaly a doháněly je skoky. Výjimka jsou přilepené prvky (position: sticky),
      ty stojí vůči oknu, a tak jejich závěje kreslí pevné plátno popředí.
   4. Drcnutí: když stránka narazí na svůj začátek nebo konec (odpruží), ležící sníh v okně se
      rozletí do vloček a napadá znovu.
   5. Zmizelý prvek: když prvek se závějí zmizí nebo ztratí viditelnou hranu (zavřená nabídka,
      odjetí myší, schovaný obsah), sníh z něj hned vyletí do vloček a napadá na to, co je vidět.
   Závěje si pamatuje karta prohlížeče (sessionStorage, pro každou stránku zvlášť, nic se
   neposílá), takže vydrží obnovení stránky i přechod jinam a zpět.
   Vypnuto pro prefers-reduced-motion; když vykreslování nestíhá, vloček se samo ubere. */
(function () {
  var END = new Date(2027, 0, 7);
  if (new Date() >= END || window.__snih) return;
  var mq = window.matchMedia;
  if (!mq || mq("(prefers-reduced-motion: reduce)").matches || !window.requestAnimationFrame) return;
  // pro maskota Klementa (avatar.js): kde leží sníh (vodí ke kupě), rozkopnutí závěje pod nohama,
  // nabrání sněhu (koule, sněhulák) a hrst vloček (rozprsklá koule). Souřadnice okna.
  window.__snih = {
    piles: function () {
      return ledges.filter(snowy).map(function (L) {
        for (var i = 0, v = 0; i < L.n; i++) v += L.h[i];
        return { el: L.el, vol: v };
      });
    },
    // noha v bodě (x, y) na hraně: kus závěje odletí ve směru chůze dir a napadá kousek dál
    kick: function (x, y, dir, power) {
      return dig(x - 8, x + 8, y, 0.55 * power, function (base, L, vol, n) {
        for (var i = 0; i < n; i++) {
          var p = flake(x + (Math.random() - 0.5) * 10, base - sy - 1 - Math.random() * 3,
            dir * (50 + Math.random() * 150 * power) + (Math.random() - 0.5) * 40, -60 - Math.random() * 170 * power, false);
          if (!p) break;
          p.crystal = false;
          p.r = 0.9 + Math.random() * 1.3;
          p.vol = vol / n;
          p.skip = L;
          p.until = time + 0.35;
          p.age = 1;
        }
      });
    },
    // nabere sníh z hrany v rozsahu x0–x1 (koule, sněhulák): vrátí objem v px², sníh z hrany zmizí
    take: function (x0, x1, y, share) {
      return dig(x0, x1, y, share || 0.7, null);
    },
    burst: function (x, y, n) { burst(x, y, n); },
  };
  // odebere sníh ze sloupců hran pod úsečkou x0–x1 ve výšce y (hrana do 5 px); fling(base, L, objem, počet vloček)
  function dig(x0, x1, y, share, fling) {
    var got = 0;
    for (var j = 0; j < visible.length; j++) {
      var L = visible[j], a = Math.max(0, Math.floor((x0 + sx - L.x) / COL)), b = Math.min(L.n - 1, Math.floor((x1 + sx - L.x) / COL));
      if (a > b) continue;
      var mid = (a + b) >> 1, base = L.y + L.off[mid];
      if (Math.abs(y + sy - base) > 5) continue;
      var g = 0;
      for (var i = a; i <= b; i++) {
        if (L.h[i] > 0.15) { var t = L.h[i] * share; L.h[i] -= t; g += t; }
      }
      if (g * COL < 0.4) continue;
      L.awake = 60;
      if (fling) fling(base, L, g * COL, Math.min(9, Math.ceil(g * COL / 1.5)));
      got += g * COL;
    }
    return got;
  }

  // ---- Ladění ----
  var COL = 2;              // šířka sloupce závěje (px)
  var REPOSE = 0.4;         // sypný úhel: největší rozdíl výšek sousedních sloupců (px)
  var EDGE = 2;             // kolik sněhu udrží samotný okraj (px), zbytek přepadá
  var CAP = 10;             // nejvyšší závěj (px); úzké prvky méně (6 % šířky)
  var FLAKE = 0.9;          // kolik sněhu přinese vločka o poloměru r: r² · FLAKE px²
  var BG = 1 / 15000;       // hustota vloček pozadí na px² okna (24–150 vloček)
  var IDLE = 16;            // vloček/s z kurzoru, který se právě hýbal…
  var IDLE_REST = 3;        // …a z kurzoru, který pár sekund stojí
  var TRAIL = 0.08;         // vloček/s navíc za každý px/s rychlosti kurzoru
  var BURST = 70;           // vloček na kliknutí (na dotyku 45)
  var HOLD = 130;           // vloček/s, dokud se drží tlačítko myši
  var MAX = 1100;           // nejvíc vloček v popředí naráz
  var KEEP = 30;            // pro kolik posledních stránek si karta pamatuje závěje
  var BUMP = 450;           // drcnutí: od jaké rychlosti posunu (px/s) je dojezd na konec stránky náraz…
  var PUSH = 36;            // …a kolik px kolečka, touchpadu nebo prstu za koncem stránky
  var TOSS = 500;           // nejvíc vloček z jednoho drcnutí
  var BAND = 0.6;           // plátno závějí přesahuje okno nahoru i dolů o tolik výšek okna (na počítači 160 px)

  var root = document.documentElement;
  var touch = mq("(hover: none)").matches;
  // prvky, které závěj nenesou (vlastní dekorace a pozadí webu)
  var IGNORE = ".snih, .xmas-deco, .doodles, .doodles-glow, .doodles-desc";
  var SKIP = /^(SCRIPT|STYLE|TEMPLATE|NOSCRIPT|CANVAS|IFRAME|VIDEO|AUDIO|BR|OPTION)$/;
  var FORM = /^(BUTTON|INPUT|SELECT|TEXTAREA)$/;

  var CSS = `
  /* ---- Sníh (snih.js): plátno pozadí pod obsahem, plátno popředí nad obsahem, bez myši ---- */
  .snih { position: fixed; top: 0; left: 0; pointer-events: none; user-select: none; }
  .snih-bg { z-index: -1; }
  .snih-fg { z-index: 4; }
  /* závěje: obal připnutý ke stránce (výška po nejnižší hranu, aby stránku neprodloužil), v něm pás plátna */
  .snih-page { position: absolute; z-index: 4; overflow: hidden; }
  .snih-page canvas { position: absolute; top: 0; left: 0; will-change: transform; }
  @media print { .snih { display: none; } }
  `;

  var bgCanvas, fgCanvas, bg, fg, W = 0, H = 0, dpr = 1;
  // plátno závějí: obal na stránce (poloha obalu na stránce wx/wy, výška wh), pás plátna od y = bandTop
  var pageWrap, pageCanvas, pg, wx = 0, wy = 0, wh = -1, bandTop = -1e9, bandM = 0, bandH = 0;
  var sprites, capTop, capBottom, capLine, puffAlpha;
  var drift = [], flakes = [], puffs = [];   // drift = pozadí, flakes = popředí (i hroudy)
  var ledges = [], byEl = new Map(), visible = [];
  // přilepené prvky (position: sticky) s hranami v nich: { el, x, y (poloha na stránce), ledges }
  var stuck = [];
  var time = 0, last = 0, wind = 0, frameNo = 0, quality = 1, cost = 0, slow = 0;
  var sx = 0, sy = 0, psy = 0;
  var mouse = { x: -1, y: -1, vx: 0, vy: 0, t: 0, moved: -9, inside: false, down: false }, speed = 0;
  var emitAcc = 0, fgWas = true, capsDirty = true, scanTimer = 0, finger = null;
  // drcnutí: rychlost posunu v minulém snímku, tlak za koncem stránky (směr, čas posledního
  // vstupu) a jestli smí drcnout (po drcnutí až po odjetí od konce nebo novým gestem)
  var vPrev = 0, push = 0, pushDir = 0, pushT = 0, armed = true;

  // ---- Barvy a předkreslené vločky ----
  function palette() {
    var light = mq("(prefers-color-scheme: light)").matches;
    // na bílém pozadí je sníh šedomodrý, aby byl vidět; závěje bílé s jemným obrysem
    var c = light ? "146, 163, 206" : "242, 245, 255";
    sprites = { dot: dotSprite(c), crystal: crystalSprite(c), clump: clumpSprite(c, light ? "#dbe2f2" : "#fbfcff") };
    capTop = light ? "#ffffff" : "rgba(250, 251, 255, 0.97)";
    capBottom = light ? "#d3dbee" : "rgba(200, 209, 236, 0.92)";
    capLine = light ? "rgba(96, 114, 168, 0.6)" : null;
    puffAlpha = light ? 0.2 : 0.28;
    capsDirty = true;
  }

  function sprite(size, paint) {
    var c = document.createElement("canvas");
    c.width = c.height = size;
    paint(c.getContext("2d"), size);
    return c;
  }
  // měkká tečka (drobné vločky, hroudy, obláček po kliknutí)
  function dotSprite(c) {
    return sprite(32, function (g, s) {
      var gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      gr.addColorStop(0, "rgba(" + c + ", 1)");
      gr.addColorStop(0.5, "rgba(" + c + ", 0.8)");
      gr.addColorStop(1, "rgba(" + c + ", 0)");
      g.fillStyle = gr;
      g.fillRect(0, 0, s, s);
    });
  }
  // hrouda: hustá koule s měkkým okrajem (na bílém pozadí světle šedomodrá, aby byla vidět)
  function clumpSprite(c, inner) {
    return sprite(32, function (g, s) {
      var gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      gr.addColorStop(0, inner);
      gr.addColorStop(0.5, inner);
      gr.addColorStop(0.72, "rgba(" + c + ", 0.9)");
      gr.addColorStop(1, "rgba(" + c + ", 0)");
      g.fillStyle = gr;
      g.fillRect(0, 0, s, s);
    });
  }
  // šesticípá hvězdička s větvičkami a jemnou září uprostřed
  function crystalSprite(c) {
    return sprite(64, function (g, s) {
      var gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s * 0.22);
      gr.addColorStop(0, "rgba(" + c + ", 0.55)");
      gr.addColorStop(1, "rgba(" + c + ", 0)");
      g.fillStyle = gr;
      g.fillRect(0, 0, s, s);
      g.translate(s / 2, s / 2);
      g.strokeStyle = "rgba(" + c + ", 1)";
      g.lineWidth = s * 0.055;
      g.lineCap = "round";
      for (var k = 0; k < 6; k++) {
        g.rotate(Math.PI / 3);
        g.beginPath();
        g.moveTo(0, 0); g.lineTo(0, -s * 0.45);
        g.moveTo(0, -s * 0.2); g.lineTo(-s * 0.1, -s * 0.3);
        g.moveTo(0, -s * 0.2); g.lineTo(s * 0.1, -s * 0.3);
        g.moveTo(0, -s * 0.32); g.lineTo(-s * 0.065, -s * 0.39);
        g.moveTo(0, -s * 0.32); g.lineTo(s * 0.065, -s * 0.39);
        g.stroke();
      }
    });
  }

  // ---- Plátna ----
  function canvas(cls) {
    var c = document.createElement("canvas");
    c.className = "snih " + cls;
    c.setAttribute("aria-hidden", "true");
    document.body.appendChild(c);
    return c;
  }

  // výška plátna jen roste: na telefonu se při posunu schovává lišta prohlížeče a plátno se
  // kvůli tomu nemá pokaždé zahodit a vyrobit znovu
  function size() {
    var w = root.clientWidth, h = window.innerHeight;
    if (w === W && h <= H) return;
    H = w === W ? Math.max(H, h) : h;
    W = w;
    // pozadí jsou rozmazané tečky, stačí mu běžné rozlišení (polovina paměti a práce)
    dpr = Math.min(window.devicePixelRatio || 1, touch ? 1.5 : 2);
    bandM = touch ? Math.round(H * BAND) : 160;
    bandH = H + 2 * bandM;
    [[bgCanvas, 1, H], [fgCanvas, dpr, H], [pageCanvas, dpr, bandH]].forEach(function (c) {
      c[0].width = Math.round(W * c[1]);
      c[0].height = Math.round(c[2] * c[1]);
      c[0].style.width = W + "px";
      c[0].style.height = c[2] + "px";
    });
    pageWrap.style.width = W + "px";
    bandTop = -1e9;
    var n = driftCount();
    while (drift.length < n) drift.push(driftFlake({}, true));
    drift.length = n;
    capsDirty = true;
  }

  // ---- Vločky ----
  function driftCount() {
    return Math.round(Math.min(150, Math.max(24, W * window.innerHeight * BG)) * quality);
  }

  // vločka pozadí; z = hloubka (0 daleko, 1 blízko)
  function driftFlake(p, anywhere) {
    var z = Math.random();
    p.z = z;
    p.r = 0.6 + z * z * 2;
    p.x = Math.random() * W;
    p.y = p.py = anywhere ? Math.random() * window.innerHeight : -6 - Math.random() * 30;
    p.fall = 12 + z * 30 + Math.random() * 6;
    p.vx = 0;
    p.vy = p.fall;
    p.drag = 1.5;
    p.sw = 4 + z * 10;
    p.sf = 0.6 + Math.random() * 1.2;
    p.ph = Math.random() * 6.3;
    p.a = 0.22 + z * 0.5;
    p.crystal = z > 0.8 && Math.random() < 0.35;
    p.rot = Math.random() * 6.3;
    p.vr = (Math.random() - 0.5) * 1.2;
    // jen ty nejbližší dopadnou na krabice (a jen na vnější, ne na prvky uvnitř karet)
    p.land = z > 0.65;
    return p;
  }

  // vločka popředí; big = hvězdička
  function flake(x, y, vx, vy, big) {
    if (flakes.length >= MAX * quality) return null;
    var crystal = big || Math.random() < 0.1;
    var r = crystal ? 2.2 + Math.random() * 2.2 : 0.8 + Math.random() * 1.8;
    var p = {
      x: x, y: y, py: y, vx: vx, vy: vy, r: r,
      fall: crystal ? 22 + Math.random() * 14 : 26 + r * 9 + Math.random() * 14,
      drag: 1.6 + Math.random() * 1.6,
      sw: 6 + Math.random() * 14, sf: 0.8 + Math.random() * 1.8, ph: Math.random() * 6.3,
      rot: Math.random() * 6.3, vr: (Math.random() - 0.5) * 3,
      crystal: crystal, clump: false, vol: 0, a: 0.75 + Math.random() * 0.25, age: 0,
      skip: null, until: 0,
    };
    flakes.push(p);
    return p;
  }

  // hrouda sněhu z okraje nebo setřesené závěje: těžší, padá rychleji, nese svůj objem sněhu
  function clump(x, y, vx, vy, vol, from) {
    var p = flake(x, y, vx, vy, false);
    if (!p) return null;
    p.crystal = false;
    p.clump = true;
    p.vol = vol;
    p.r = Math.max(1.2, Math.min(3.2, Math.sqrt(vol / FLAKE)));
    p.fall = 130 + p.r * 18;
    p.drag = 3;
    p.sw = 3;
    p.a = 0.96;
    p.age = 1;   // bez náběhu průhlednosti
    if (from) { p.skip = from; p.until = time + 1; }
    return p;
  }

  // pohyb: rychlost se blíží větru a pádové rychlosti, k tomu kolébání do stran a pohyb kurzoru
  function move(p, dt, push) {
    var k = 1 - Math.exp(-p.drag * dt);
    p.vx += (wind * (0.4 + p.r * 0.2) - p.vx) * k;
    p.vy += (p.fall - p.vy) * k;
    if (push && speed > 40) {
      var dx = p.x - mouse.x, dy = p.y - mouse.y, d2 = dx * dx + dy * dy;
      if (d2 < 10000) {
        var f = 1 - Math.sqrt(d2) / 100;
        f *= f * dt * 6;
        p.vx += mouse.vx * f;
        p.vy += mouse.vy * f;
      }
    }
    p.py = p.y;
    p.x += (p.vx + Math.sin(time * p.sf + p.ph) * p.sw) * dt;
    p.y += p.vy * dt;
    p.rot += p.vr * dt;
  }

  // ---- Vznik vloček z kurzoru ----
  function emit(dt) {
    if (!mouse.inside) return;
    var rest = time - mouse.moved;
    var idle = rest < 1.5 ? IDLE : rest > 4 ? IDLE_REST : IDLE + (IDLE_REST - IDLE) * (rest - 1.5) / 2.5;
    emitAcc += (idle + Math.min(speed, 2500) * TRAIL + (mouse.down ? HOLD : 0)) * dt * quality;
    while (emitAcc >= 1) {
      emitAcc--;
      var a = Math.random() * 6.283, d = Math.random() * 12;
      var vx = mouse.vx * 0.3 + (Math.random() - 0.5) * 40, vy = mouse.vy * 0.3 + Math.random() * 20;
      if (mouse.down) {
        // držené tlačítko: vločky stříkají do stran a nahoru
        var sa = -Math.PI / 2 + (Math.random() - 0.5) * 2.6, s = 60 + Math.random() * 160;
        vx += Math.cos(sa) * s;
        vy += Math.sin(sa) * s;
        d *= 0.5;
      }
      flake(mouse.x + Math.cos(a) * d, mouse.y + Math.sin(a) * d, vx, vy, false);
    }
  }

  // kliknutí: hrst vloček do všech stran (spíš nahoru) a obláček prašanu
  function burst(x, y, n) {
    n = Math.round(n * quality);
    for (var i = 0; i < n; i++) {
      var a = Math.random() * 6.283, s = 60 + Math.pow(Math.random(), 0.6) * 340;
      flake(x, y, Math.cos(a) * s, Math.sin(a) * s - 60, i < n * 0.1);
    }
    puffs.push({ x: x, y: y, age: 0 });
  }

  // ---- Krabice, na kterých se drží sníh ----
  function alpha(c) {
    if (!c || c === "transparent") return 0;
    var m = /\/\s*([\d.]+)(%?)\s*\)$/.exec(c) || /^rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)(%?)\)$/.exec(c);
    return m ? parseFloat(m[1]) / (m[2] ? 100 : 1) : 1;
  }

  // 2 = viditelná čára nahoře (rámeček), 1 = plocha (pozadí, stín, prvek formuláře), 0 = nic
  function edgeKind(el, s, pageBg) {
    if (parseFloat(s.borderTopWidth) >= 0.5 && s.borderTopStyle !== "none" && s.borderTopStyle !== "hidden" && alpha(s.borderTopColor) > 0.04) return 2;
    if (FORM.test(el.tagName)) return 1;
    if (alpha(s.backgroundColor) > 0.04 && s.backgroundColor !== pageBg) return 1;
    if (s.backgroundImage !== "none" || s.boxShadow !== "none") return 1;
    return 0;
  }

  function radius(v, r) {
    var n = parseFloat(v) || 0;
    if (v.indexOf("%") > 0) n = n / 100 * r.width;
    return Math.min(n, r.width / 2, r.height);
  }

  // hrana = sloupce po COL px v souřadnicích stránky; na zaobleném rohu klesá základna po oblouku
  // a kde je oblouk strmější než 45°, sníh už neleží
  function makeLedge(el, s, r, outer, key) {
    var left = r.left + sx, rl = radius(s.borderTopLeftRadius, r), rr = radius(s.borderTopRightRadius, r);
    var x = left + rl * 0.29, w = r.width - rl * 0.29 - rr * 0.29;
    var n = Math.max(2, Math.floor(w / COL));
    x += (w - n * COL) / 2;
    var off = new Float32Array(n);
    for (var i = 0; i < n; i++) {
      var cx = x + (i + 0.5) * COL - left, d;
      if (cx < rl) { d = rl - cx; off[i] = rl - Math.sqrt(Math.max(0, rl * rl - d * d)); }
      else if (r.width - cx < rr) { d = rr - (r.width - cx); off[i] = rr - Math.sqrt(Math.max(0, rr * rr - d * d)); }
    }
    return {
      el: el, key: key, left: left, w: r.width, hgt: r.height, x: x, y: r.top + sy, n: n, off: off, h: new Float32Array(n),
      cap: Math.min(CAP, Math.max(3, n * COL * 0.06)), spill: [0, 0], next: [3, 3], awake: 0, outer: outer, stick: null,
    };
  }

  function scan() {
    scanTimer = 0;
    if (!document.body) return;
    sx = window.scrollX;
    sy = window.scrollY;
    var pageBg = getComputedStyle(document.body).backgroundColor, found = [], groups = [];
    (function walk(parent, inside, path, stick) {
      var seen = {};
      for (var el = parent.firstElementChild; el; el = el.nextElementSibling) {
        if (el instanceof SVGElement || SKIP.test(el.tagName) || el.matches(IGNORE)) continue;
        // klíč pro paměť: id, jinak značka a pořadí mezi stejnými sourozenci (bez skriptů a výzdoby,
        // které se vkládají až za běhu); počítá se i se skrytými, aby se pořadí neměnilo
        var tag = el.tagName.toLowerCase(), nth = seen[tag] = (seen[tag] || 0) + 1;
        var key = el.id ? "#" + el.id : path + ">" + tag + ":" + nth;
        // sbalený <details>: obsah kromě nadpisu je skrytý, ale prohlížeč mu rozměry nechává
        if (parent.tagName === "DETAILS" && !parent.open && tag !== "summary") continue;
        var s = getComputedStyle(el);
        // pevně umístěné prvky se s posunem stránky nehýbou; nabídky a bubliny nad plátnem přeskočit
        if (s.display === "none" || s.position === "fixed") continue;
        if (s.position === "absolute" && +s.zIndex >= 4) continue;
        // přilepený prvek jede s obrazovkou: jeho hrany se posouvají každý snímek (follow)
        var g = stick;
        if (s.position === "sticky" && !stick) {
          var sr = el.getBoundingClientRect();
          groups.push(g = { el: el, x: sr.left + sx, y: sr.top + sy, ledges: [] });
        }
        var ledge = false;
        if (s.display !== "inline" && s.display !== "contents" && s.visibility === "visible" && +s.opacity > 0.3) {
          var kind = edgeKind(el, s, pageBg);
          if (kind) {
            var r = el.getBoundingClientRect();
            if (r.width >= 28 && r.height >= (kind === 2 ? 1 : 12) && r.top + sy > 30) {
              var L = makeLedge(el, s, r, !inside, key);
              L.stick = g;
              // hrana jen díky barvě pozadí (podbarvení při najetí myší): její sytost pro watch
              L.bga = kind === 1 && !FORM.test(el.tagName) && s.backgroundImage === "none" && s.boxShadow === "none" &&
                s.backgroundColor !== pageBg ? alpha(s.backgroundColor) : 0;
              found.push(L);
              ledge = true;
            }
          }
        }
        // obsah posuvného okna (např. log knihy návštěv) se hýbe nezávisle na stránce
        var scrolls = /auto|scroll/.test(s.overflowX + s.overflowY) &&
          (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1);
        if (!scrolls && el.firstElementChild) walk(el, inside || ledge, key, g);
      }
    })(document.body, false, "", null);

    // stejná hrana dvakrát (karta a její první prvek) → nechat širší
    found.sort(function (a, b) { return a.y - b.y; });
    var keep = [];
    for (var i = 0; i < found.length; i++) {
      var L = found[i], dup = false;
      for (var j = keep.length - 1; j >= 0 && L.y - keep[j].y < 3; j--) {
        var K = keep[j], overlap = Math.min(L.left + L.w, K.left + K.w) - Math.max(L.left, K.left);
        if (overlap > 0.6 * Math.min(L.w, K.w)) {
          if (L.w > K.w) keep[j] = L;
          dup = true;
          break;
        }
      }
      if (!dup) keep.push(L);
    }
    if (keep.length > 250) keep.length = 250;

    // napadaný sníh zůstává na svých prvcích, i když se změnila šířka; uložený z minula
    // se vrátí na prvek, jakmile se poprvé objeví
    var map = new Map();
    keep.forEach(function (L) {
      var old = byEl.get(L.el);
      if (old) {
        for (var k = 0; k < L.n; k++) L.h[k] = old.h[Math.min(old.n - 1, Math.floor(k * old.n / L.n))];
        L.spill = old.spill;
        L.awake = 30;
      } else if (saved && saved[L.key]) {
        restore(L, saved[L.key]);
        delete saved[L.key];
        L.awake = 30;
      }
      map.set(L.el, L);
    });
    // hrany se sněhem, které zmizely dřív, než si toho všiml watch: v okně sníh rozptýlit
    var gone = [], vh = window.innerHeight;
    byEl.forEach(function (L, el) {
      if (!map.has(el) && snowy(L) && L.y > sy - 40 && L.y - L.cap < sy + vh + 40) gone.push(L);
    });
    if (gone.length) scatter(gone, 0.4);
    ledges = keep;
    byEl = map;
    keep.forEach(function (L) { if (L.stick) L.stick.ledges.push(L); });
    stuck = groups.filter(function (G) { return G.ledges.length; });
    fit();
    capsDirty = true;
  }

  // obal plátna závějí sahá jen po nejnižší hranu (ta je vždycky nad koncem stránky),
  // takže stránku neprodlouží; pás plátna pod ním obal ořízne
  function fit() {
    var r = pageWrap.getBoundingClientRect(), max = 0;
    wx = r.left + window.scrollX;
    wy = r.top + window.scrollY;
    for (var i = 0; i < ledges.length; i++) {
      var L = ledges[i];
      if (!L.stick) max = Math.max(max, L.y + Math.min(6, L.hgt));
    }
    var h = Math.max(0, Math.floor(max - wy));
    if (h !== wh) { wh = h; pageWrap.style.height = h + "px"; }
  }

  // přilepené prvky: posunout jejich hrany tam, kde prvek právě je (každý snímek, kdy se stránka hne)
  function follow(x, y) {
    var any = false;
    for (var i = 0; i < stuck.length; i++) {
      var G = stuck[i];
      if (!G.el.isConnected) continue;
      var r = G.el.getBoundingClientRect(), dx = r.left + x - G.x, dy = r.top + y - G.y;
      if (!dx && !dy) continue;
      G.x += dx;
      G.y += dy;
      for (var k = 0; k < G.ledges.length; k++) {
        var L = G.ledges[k];
        L.left += dx;
        L.x += dx;
        L.y += dy;
      }
      any = true;
    }
    return any;
  }

  function scheduleScan(delay) {
    if (!scanTimer) scanTimer = setTimeout(scan, delay || 700);
  }

  // prvky se mohou posunout (načtení písma, rozbalení, najetí myší): průběžně dorovnat polohu
  function remeasure() {
    size();
    var x = window.scrollX, y = window.scrollY;
    if (follow(x, y)) capsDirty = true;   // přilepené napřed, ať se jejich posun nepočítá dvakrát
    for (var i = ledges.length - 1; i >= 0; i--) {
      var L = ledges[i];
      if (!L.el.isConnected) { scheduleScan(50); continue; }
      var r = L.el.getBoundingClientRect();
      if (r.width < 1 || Math.abs(r.width - L.w) > 0.5) { scheduleScan(50); continue; }
      var dx = r.left + x - L.left, dy = r.top + y - L.y;
      if (dx || dy) {
        L.left += dx;
        L.x += dx;
        L.y += dy;
        capsDirty = true;
      }
    }
    fit();
  }

  // ---- Závěje: dopad, sesouvání, přepadávání ----
  function landing(p, outerOnly) {
    var x = p.x + sx;
    for (var j = 0; j < visible.length; j++) {
      var L = visible[j];
      if ((outerOnly && !L.outer) || (L === p.skip && time < p.until)) continue;
      var i = Math.floor((x - L.x) / COL);
      if (i < 0 || i >= L.n) continue;
      // povrch sněhu v souřadnicích stránky; vločka ho za poslední snímek překročila shora
      var s = L.y + L.off[i] - L.h[i];
      if (p.py + psy <= s && p.y + sy >= s) {
        deposit(L, i, p.vol || p.r * p.r * FLAKE);
        return true;
      }
    }
    return false;
  }

  // vločka se rozprskne do pěti sloupců
  var SPREAD = [0.1, 0.2, 0.4, 0.2, 0.1];
  function deposit(L, i, vol) {
    var v = vol / COL, n = L.n;
    for (var k = 0; k < 5; k++) {
      var c = i + k - 2;
      L.h[c < 0 ? 0 : c >= n ? n - 1 : c] += v * SPREAD[k];
    }
    L.awake = 120;
  }

  // nad stropem se sníh sune k bližšímu okraji, o sloupec za snímek
  function over(L, i, dir) {
    var e = L.h[i] - L.cap;
    if (e <= 0) return 0;
    L.h[i] = L.cap;
    var j = i + dir;
    if (j < 0 || j >= L.n) spill(L, dir, e * COL);
    else L.h[j] += e;
    return e;
  }

  function settle(L) {
    var h = L.h, n = L.n, mid = (n - 1) / 2, moved = 0, i, k, d, m;
    for (i = 0; i <= mid; i++) moved += over(L, i, -1);
    for (i = n - 1; i > mid; i--) moved += over(L, i, 1);
    for (var pass = 0; pass < 2; pass++) {
      var fwd = (frameNo + pass) & 1;
      for (k = 0; k < n - 1; k++) {
        i = fwd ? k : n - 2 - k;
        d = h[i] - h[i + 1];
        if (d > REPOSE) { m = (d - REPOSE) / 2; h[i] -= m; h[i + 1] += m; moved += m; }
        else if (d < -REPOSE) { m = (-d - REPOSE) / 2; h[i] += m; h[i + 1] -= m; moved += m; }
      }
      if (h[0] > EDGE) { moved += h[0] - EDGE; spill(L, -1, (h[0] - EDGE) * COL); h[0] = EDGE; }
      if (h[n - 1] > EDGE) { moved += h[n - 1] - EDGE; spill(L, 1, (h[n - 1] - EDGE) * COL); h[n - 1] = EDGE; }
    }
    if (moved < 0.01) L.awake--;
    else if (L.awake < 20) L.awake = 20;
  }

  // co přeteče přes okraj, se sbírá a jednou za čas spadne jako hrouda
  function spill(L, dir, vol) {
    var k = dir < 0 ? 0 : 1;
    L.spill[k] += vol;
    if (L.spill[k] < L.next[k]) return;
    var v = L.spill[k], i = dir < 0 ? 0 : L.n - 1;
    L.spill[k] = 0;
    L.next[k] = 2 + Math.random() * 8;
    clump(L.x - sx + (dir < 0 ? -1.5 : L.n * COL + 1.5), L.y - sy + L.off[i] - L.h[i],
      dir * (12 + Math.random() * 30) + wind * 0.5, 10 + Math.random() * 25, v, L);
  }

  // kliknutí na krabici z ní sníh setřese (vyskočí a spadne dolů před ní)
  function shake(L) {
    var n = L.n, h = L.h, step = Math.max(2, Math.ceil(n / 50));
    for (var i = 0; i < n; i += step) {
      var v = 0, end = Math.min(n, i + step);
      for (var k = i; k < end; k++) { v += h[k]; h[k] = 0; }
      if (v * COL < 0.3) continue;
      clump(L.x - sx + (i + step / 2) * COL, L.y - sy + L.off[i] - v / step,
        (Math.random() - 0.5) * 80, -60 - Math.random() * 140, v * COL, L);
    }
    L.awake = 0;
    L.spill = [0, 0];
    capsDirty = true;
  }

  function knock(el) {
    for (; el && el !== document.body; el = el.parentElement) {
      var L = byEl.get(el);
      if (L) return shake(L);
    }
  }

  // rychlý průjezd kurzorem závějí sníh rozhrne
  function sweep() {
    if (!mouse.inside || speed < 280) return;
    var x = mouse.x + sx, y = mouse.y + sy;
    for (var j = 0; j < visible.length; j++) {
      var L = visible[j], c = Math.floor((x - L.x) / COL);
      if (c < -4 || c > L.n + 3) continue;
      var k = Math.min(L.n - 1, Math.max(0, c)), base = L.y + L.off[k];
      if (y > base + 2 || y < base - L.h[k] - 8) continue;
      var got = 0, i;
      for (i = Math.max(0, c - 5); i <= Math.min(L.n - 1, c + 5); i++) {
        if (L.h[i] > 0.15) { var t = L.h[i] * 0.8; L.h[i] -= t; got += t; }
      }
      if (got * COL < 0.6) continue;
      L.awake = 60;
      var n = Math.min(10, Math.ceil(got * COL / 2));
      for (i = 0; i < n; i++) {
        var p = flake(mouse.x + (Math.random() - 0.5) * 12, base - sy - 2,
          mouse.vx * (0.3 + Math.random() * 0.4), mouse.vy * 0.3 - 30 - Math.random() * 70, false);
        if (!p) break;
        p.crystal = false;
        p.r = 0.9 + Math.random() * 1.1;
        p.vol = got * COL / n;
        p.skip = L;
        p.until = time + 0.8;
        p.age = 1;
      }
    }
  }

  // ---- Drcnutí na začátku a konci stránky ----
  function maxScroll() {
    return (document.scrollingElement || root).scrollHeight - window.innerHeight;
  }

  // je stránka na kraji ve směru dir (1 = dole, -1 = nahoře)? Na stránce bez posuvníku obojí.
  function atEdge(y, dir, max) {
    return dir > 0 ? y >= max - 2 : y <= 2;
  }

  // kolečko nebo prst nad posuvným oknem (log knihy návštěv), které se ještě může posunout
  // nebo posun stránce nepředá, stránku netlačí
  function innerScroll(el, dir) {
    for (; el && el.nodeType === 1 && el !== document.body && el !== root; el = el.parentElement) {
      if (el.scrollHeight <= el.clientHeight + 1) continue;
      var s = getComputedStyle(el);
      if (s.overflowY !== "auto" && s.overflowY !== "scroll") continue;
      if (s.overscrollBehaviorY && s.overscrollBehaviorY !== "auto") return true;
      if (dir > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0) return true;
    }
    return false;
  }

  // vstup tlačí stránku dál, než může (d > 0 dolů): tlak se sčítá a drcnutí odpálí snímek
  function shove(d, target) {
    var now = performance.now() / 1000, dir = d > 0 ? 1 : -1;
    // nové gesto (pauza ve vstupu) smí drcnout znovu; doznívající setrvačnost touchpadu ne
    if (now - pushT > 0.25) { push = 0; armed = true; }
    pushT = now;
    if (!d || !atEdge(window.scrollY, dir, maxScroll()) || innerScroll(target, dir)) { push = 0; return; }
    if (dir !== pushDir) { push = 0; pushDir = dir; }
    push += Math.abs(d);
  }

  // každý snímek: dojela stránka prudce na kraj, hlásí prohlížeč posun za kraj (Safari),
  // nebo vstup tlačí za kraj? Pak drcne (jednou, znovu až po odjetí od kraje nebo novým gestem).
  function jolt(dsy, dt, vh) {
    var v = dsy / dt, prev = vPrev;
    vPrev = v;
    if (dsy) {
      var max = maxScroll(), dir = dsy > 0 ? 1 : -1;
      if (!atEdge(sy, 1, max) && !atEdge(sy, -1, max)) { armed = true; return; }
      // skok (kotva, klávesa End, obnovení stránky) není náraz, stránka se nepohnula plynule
      if (!armed || Math.abs(dsy) > vh * 0.8) return;
      var hit = Math.max(dir * v, dir * prev), over = dir > 0 ? sy - max : -sy;
      if (atEdge(sy, dir, max) && !atEdge(psy, dir, max) && hit > BUMP) return bump(0.1 + hit / 3000);
      if (over > 2) return bump(over / 60);
    }
    if (armed && push > PUSH) bump(0.25 + push / 200);
  }

  function bump(power) {
    armed = false;
    push = 0;
    scatter(visible, Math.max(0.25, Math.min(1, power)));
  }

  // ležící sníh na daných hranách se rozletí do vloček; ty nesou jeho objem, takže
  // když dopadnou, zase se usadí (napadá znovu)
  function scatter(list, power) {
    var room = Math.min(TOSS * quality, MAX * quality - flakes.length), total = 0, i, j, L;
    for (j = 0; j < list.length; j++) {
      L = list[j];
      for (i = 0; i < L.n; i++) total += L.h[i];
    }
    total *= COL;
    if (room < 20 || total < 2) return;
    var per = Math.max(1.5, total / room);   // kolik sněhu (px²) nese jedna vločka
    for (j = 0; j < list.length; j++) {
      L = list[j];
      var acc = 0, last = 0, ox = L.x - sx, oy = L.y - sy;
      for (i = 0; i < L.n; i++) {
        var h = L.h[i];
        if (h <= 0) continue;
        L.h[i] = 0;
        acc += h * COL;
        last = i;
        for (; acc >= per; acc -= per) fly(ox + (i + Math.random()) * COL, oy + L.off[i] - Math.random() * h, per, power);
      }
      if (acc > 0.3) fly(ox + (last + 0.5) * COL, oy + L.off[last], acc, power);
      L.awake = 0;
      L.spill = [0, 0];
    }
    capsDirty = true;
  }

  // ---- Prvek se závějí zmizel ----
  // zavřená nabídka, konec najetí myší (i „přilepený" hover po klepnutí na telefonu), schovaný
  // obsah: sníh z prvku hned vyletí do vloček a napadá na to, co je vidět. Hlídají se jen hrany
  // se sněhem v okně: po vstupu nebo změně stránky chvíli všechny, jinak pár za snímek dokola.
  var watchAll = 0, watchAt = 0;
  function wake() { watchAll = 30; }

  function snowy(L) {
    for (var i = 0; i < L.n; i++) if (L.h[i] > 0.12) return true;
    return false;
  }

  // stejná měřítka jako při hledání hran (scan), jen mírnější, ať sníh neodlétá zbytečně
  function lost(L, pageBg) {
    var el = L.el;
    if (!el.isConnected) return true;
    var r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return true;
    var s = getComputedStyle(el);
    if (s.visibility !== "visible" || +s.opacity <= 0.3 || !edgeKind(el, s, pageBg)) return true;
    // podbarvení právě mizí (přechod po odjetí myší): sníh odletí hned, ne až bude průhledné
    if (L.bga && alpha(s.backgroundColor) < L.bga * 0.75 && s.backgroundImage === "none" && s.boxShadow === "none") return true;
    return !!el.checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  }

  function drop(L) {
    var i = ledges.indexOf(L);
    if (i >= 0) ledges.splice(i, 1);
    if (byEl.get(L.el) === L) byEl.delete(L.el);
    if (L.stick && (i = L.stick.ledges.indexOf(L)) >= 0) L.stick.ledges.splice(i, 1);
    if ((i = visible.indexOf(L)) >= 0) visible.splice(i, 1);
    capsDirty = true;
  }

  function watch() {
    var n = visible.length, budget = watchAll > 0 ? n : 4, gone = null, pageBg = null, k;
    if (watchAll > 0) watchAll--;
    for (k = 0; k < n && budget > 0; k++) {
      var L = visible[(watchAt + k) % n];
      if (!snowy(L)) continue;
      budget--;
      if (!pageBg) pageBg = getComputedStyle(document.body).backgroundColor;
      if (lost(L, pageBg)) (gone || (gone = [])).push(L);
    }
    watchAt = n ? (watchAt + k) % n : 0;
    if (!gone) return;
    scatter(gone, 0.4);
    gone.forEach(drop);
    scheduleScan();   // co se objevilo místo nich (nebo až se prvek vrátí), najde příští hledání hran
  }

  // vločka vyletí nahoru a do stran, tím výš, čím prudší bylo drcnutí
  function fly(x, y, vol, power) {
    var a = -Math.PI / 2 + (Math.random() - 0.5) * 1.7, s = (90 + Math.random() * 300) * (0.35 + power * 0.65);
    var p = flake(x, y, Math.cos(a) * s + wind * 0.5, Math.sin(a) * s, false);
    if (!p) return;
    p.crystal = false;
    p.r = 0.8 + Math.random() * 1.5;
    p.fall = 26 + p.r * 9 + Math.random() * 14;
    p.drag = 1.1 + Math.random() * 0.9;   // lehčí než vločka z kurzoru: vyletí výš a snáší se déle
    p.vol = vol;
    p.age = 1;   // bez náběhu průhlednosti, sníh tam už byl
  }

  // ---- Paměť: závěje přežijí obnovení stránky i přechod jinam a zpět ----
  // sessionStorage["snih"] = { "/cesta": { t: čas uložení, d: { klíč hrany: výšky sloupců } } }
  var saved = null;   // uložené závěje této stránky, které ještě nenašly svůj prvek

  function readAll() {
    try { return JSON.parse(sessionStorage.getItem("snih")) || {}; } catch (e) { return {}; }
  }

  function load() {
    var p = readAll()[location.pathname];
    saved = p && p.d || null;
  }

  // výška sloupce po čtvrt pixelu jako jeden znak: "0" = nic, "X" = 10 px
  function encode(h) {
    var s = "", any = false;
    for (var i = 0; i < h.length; i++) {
      var q = Math.min(40, Math.round(h[i] * 4));
      if (q) any = true;
      s += String.fromCharCode(48 + q);
    }
    return any ? s : null;
  }

  // jiná šířka prvku (jiné okno) → výšky se rozprostřou na nový počet sloupců
  function restore(L, str) {
    var m = str.length;
    for (var k = 0; k < L.n; k++) L.h[k] = Math.max(0, str.charCodeAt(Math.min(m - 1, Math.floor(k * m / L.n))) - 48) / 4;
  }

  function save() {
    var d = {}, k, any = false;
    if (saved) for (k in saved) { d[k] = saved[k]; any = true; }
    for (var i = 0; i < ledges.length; i++) {
      var e = encode(ledges[i].h);
      if (e) { d[ledges[i].key] = e; any = true; }
    }
    var all = readAll();
    if (any) all[location.pathname] = { t: Date.now(), d: d };
    else delete all[location.pathname];
    var pages = Object.keys(all).sort(function (a, b) { return all[b].t - all[a].t; });
    for (k = KEEP; k < pages.length; k++) delete all[pages[k]];
    try { sessionStorage.setItem("snih", JSON.stringify(all)); } catch (e) {}
  }

  // ---- Kreslení ----
  // k = měřítko plátna (pozadí 1, popředí dpr)
  function drawFlakes(g, k, list, fade) {
    var dot = sprites.dot, cr = sprites.crystal, turned = false;
    g.setTransform(k, 0, 0, k, 0, 0);
    for (var i = 0; i < list.length; i++) {
      var p = list[i], a = p.a * fade, s;
      if (p.age < 0.15) a *= p.age / 0.15;   // vločka z kurzoru se objeví plynule
      g.globalAlpha = a;
      if (p.crystal) {
        var c = Math.cos(p.rot) * k, n = Math.sin(p.rot) * k;
        s = p.r * 2.4;
        g.setTransform(c, n, -n, c, p.x * k, p.y * k);
        g.drawImage(cr, -s, -s, s * 2, s * 2);
        turned = true;
      } else {
        if (turned) { g.setTransform(k, 0, 0, k, 0, 0); turned = false; }
        s = p.r * (p.clump ? 2.4 : 2.2);
        g.drawImage(p.clump ? sprites.clump : dot, p.x - s, p.y - s, s * 2, s * 2);
      }
    }
    g.setTransform(k, 0, 0, k, 0, 0);
    g.globalAlpha = 1;
  }

  // závěj = vyhlazený obrys nahoře (oblé tvary místo zubů po sloupcích), na koncích u okraje prvku
  // mírný převis, dole po hraně prvku (i po oblouku zaobleného rohu)
  // g = plátno, stick = závěje přilepených prvků (pevné plátno) nebo ostatní (plátno na stránce),
  // x0, y0 = kde je levý horní roh plátna na stránce, h0 = jeho výška
  var prof = new Float32Array(256);
  function drawCaps(g, stick, x0, y0, h0) {
    for (var j = 0; j < ledges.length; j++) {
      var L = ledges[j], h = L.h, n = L.n, a = 0, b = n - 1, i;
      if (!L.stick !== !stick || L.y < y0 - 20 || L.y - L.cap - 20 > y0 + h0) continue;
      while (a < n && h[a] < 0.12) a++;
      if (a >= n) continue;
      while (h[b] < 0.12) b--;
      if (prof.length < n) prof = new Float32Array(n * 2);
      for (i = a; i <= b; i++) {
        prof[i] = (h[i > 1 ? i - 2 : 0] + 2 * h[i > 0 ? i - 1 : 0] + 3 * h[i] +
          2 * h[i < n - 1 ? i + 1 : n - 1] + h[i < n - 2 ? i + 2 : n - 1]) / 9;
      }
      var ox = L.x - x0, oy = L.y - y0;
      var ax = ox + a * COL, ay = oy + L.off[a], px = ox + (a + 0.5) * COL, py = ay - prof[a];
      var top = Math.min(oy - 0.5, py);
      // horní obrys zvlášť: ve světlém režimu se obtahuje jen on, ne hrana prvku pod sněhem
      var line = new Path2D();
      line.moveTo(ax, ay + 0.5);
      line.quadraticCurveTo(ax - (a === 0 ? Math.min(2.5, prof[a] * 0.8) : 0), py, px, py);
      for (i = a + 1; i <= b; i++) {
        var nx = ox + (i + 0.5) * COL, ny = oy + L.off[i] - prof[i];
        line.quadraticCurveTo(px, py, (px + nx) / 2, (py + ny) / 2);
        px = nx;
        py = ny;
        if (py < top) top = py;
      }
      line.lineTo(px, py);
      var x1 = ox + (b + 1) * COL, y1 = oy + L.off[b];
      line.quadraticCurveTo(x1 + (b === n - 1 ? Math.min(2.5, prof[b] * 0.8) : 0), py, x1, y1 + 0.5);
      var body = new Path2D(line);
      for (i = b; i >= a; i -= 3) body.lineTo(ox + (i + 0.5) * COL, oy + L.off[i] + 0.5);
      body.closePath();
      var gr = g.createLinearGradient(0, top, 0, oy + 1);
      gr.addColorStop(0, capTop);
      gr.addColorStop(1, capBottom);
      g.fillStyle = gr;
      if (capLine) {
        // bílá závěj na bílé kartě: jemný stín a tenký obrys, aby byla vidět
        g.shadowColor = "rgba(52, 64, 120, 0.3)";
        g.shadowBlur = 3 * dpr;
        g.fill(body);
        g.shadowColor = "transparent";
        g.shadowBlur = 0;
        g.strokeStyle = capLine;
        g.lineWidth = 0.8;
        g.stroke(line);
      } else g.fill(body);
    }
  }

  function drawPuffs(dt) {
    var dot = sprites.dot;
    for (var i = puffs.length - 1; i >= 0; i--) {
      var q = puffs[i];
      q.age += dt;
      if (q.age > 0.45) { puffs.splice(i, 1); continue; }
      var u = q.age / 0.45, R = 6 + 46 * (1 - Math.pow(1 - u, 3));
      fg.globalAlpha = puffAlpha * (1 - u);
      fg.drawImage(dot, q.x - R, q.y - R, R * 2, R * 2);
    }
    fg.globalAlpha = 1;
  }

  // pás plátna závějí posunout, až se okno přiblíží k jeho okraji; předsunutý ve směru posunu,
  // protože na telefonu stránka ujede dřív, než se o tom skript dozví
  function place() {
    var lead = Math.max(-0.7, Math.min(0.7, vPrev * 0.12 / bandM)) * bandM;
    var want = Math.max(0, Math.round(sy - bandM + lead));
    if (Math.abs(want - bandTop) <= bandM * 0.5) return false;
    bandTop = want;
    pageCanvas.style.transform = "translate3d(0, " + (bandTop - wy) + "px, 0)";
    return true;
  }

  // ---- Snímek ----
  function view() {
    visible.length = 0;
    var top = sy - 40, bottom = sy + window.innerHeight + 40;
    for (var i = 0; i < ledges.length; i++) {
      var L = ledges[i];
      if (L.y > top && L.y - L.cap < bottom) visible.push(L);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    tick(now);
  }

  function tick(now) {
    var dt = (now - last) / 1000;
    last = now;
    if (!(dt > 0)) return;
    if (dt > 0.1) dt = 0.1;   // po návratu na kartu nedohánět
    var started = performance.now(), i, p;
    frameNo++;
    time += dt;
    psy = sy;
    sx = window.scrollX;
    sy = window.scrollY;
    var dsy = sy - psy, vh = window.innerHeight, moved = stuck.length > 0 && follow(sx, sy);
    wind = 3 + 10 * Math.sin(time / 9) + 6 * Math.sin(time / 3.7 + 1);
    speed = Math.sqrt(mouse.vx * mouse.vx + mouse.vy * mouse.vy);
    var calm = Math.exp(-dt * 6);
    mouse.vx *= calm;
    mouse.vy *= calm;

    view();
    emit(dt);
    sweep();
    jolt(dsy, dt, vh);
    watch();

    // pozadí: paralaxa při posunu stránky, dole a nahoře dokola
    for (i = 0; i < drift.length; i++) {
      p = drift[i];
      move(p, dt, p.z > 0.4);
      p.y -= dsy * (0.1 + p.z * 0.3);
      if (p.land && landing(p, true)) driftFlake(p, false);
      else if (p.y > vh + 30) { driftFlake(p, false); }
      else if (p.y < -30) { p.y += vh + 50; p.py = p.y; }
      if (p.x < -20) p.x += W + 40;
      else if (p.x > W + 20) p.x -= W + 40;
    }

    // popředí
    for (i = flakes.length - 1; i >= 0; i--) {
      p = flakes[i];
      p.age += dt;
      move(p, dt, !p.clump);
      if (landing(p, false) || p.y > vh + 20 || p.x < -60 || p.x > W + 60 || p.age > 30) {
        flakes[i] = flakes[flakes.length - 1];
        flakes.pop();
      }
    }

    for (i = 0; i < visible.length; i++) {
      if (visible[i].awake > 0) { settle(visible[i]); capsDirty = true; }
    }

    bg.setTransform(1, 0, 0, 1, 0, 0);
    bg.clearRect(0, 0, W, H);
    drawFlakes(bg, 1, drift, Math.min(1, time / 1.5));

    // závěje na stránce překreslit jen při změně sněhu nebo posunu pásu, jinak jedou se stránkou samy
    if (place() || capsDirty) {
      pg.setTransform(dpr, 0, 0, dpr, 0, 0);
      pg.clearRect(0, 0, W, bandH);
      drawCaps(pg, false, wx, bandTop, bandH);
    }

    // popředí kreslit, jen když se v něm něco děje (a jednou navíc, aby se dočistilo)
    var busy = flakes.length > 0 || puffs.length > 0 || (stuck.length > 0 && (capsDirty || moved));
    if (busy || fgWas) {
      fg.setTransform(dpr, 0, 0, dpr, 0, 0);
      fg.clearRect(0, 0, W, H);
      if (stuck.length) drawCaps(fg, true, sx, sy, H);
      drawFlakes(fg, dpr, flakes, 1);
      drawPuffs(dt);
    }
    fgWas = busy;
    capsDirty = false;

    // když snímek dlouho trvá, ubrat vloček (nejvýš na třetinu)
    cost = cost * 0.95 + (performance.now() - started) * 0.05;
    if (cost > 7 && time > 3) {
      if (++slow > 90) {
        slow = 0;
        quality = Math.max(0.35, quality * 0.75);
        drift.length = Math.min(drift.length, driftCount());
      }
    } else slow = 0;
  }

  // ---- Vstupy ----
  function listen() {
    document.addEventListener("pointermove", function (e) {
      if (e.pointerType === "touch") return;
      var now = performance.now();
      if (mouse.inside) {
        var dt = Math.max(8, now - mouse.t) / 1000;
        mouse.vx = mouse.vx * 0.6 + (e.clientX - mouse.x) / dt * 0.4;
        mouse.vy = mouse.vy * 0.6 + (e.clientY - mouse.y) / dt * 0.4;
      }
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.t = now;
      mouse.moved = time;
      mouse.inside = true;
    }, { passive: true });
    document.addEventListener("mouseout", function (e) {
      if (!e.relatedTarget) mouse.inside = mouse.down = false;
    });
    document.addEventListener("pointerdown", function (e) {
      if (!e.isPrimary) return;
      var tap = e.pointerType === "touch";
      burst(e.clientX, e.clientY, tap ? 45 : BURST);
      knock(e.target);
      if (!tap && e.button === 0) mouse.down = true;
    }, { passive: true });
    document.addEventListener("pointerup", function () { mouse.down = false; });
    window.addEventListener("blur", function () { mouse.down = false; });

    // tažení prstem (i posouvání stránky): vločka zhruba na každých 14 px cesty
    document.addEventListener("touchstart", function (e) {
      var t = e.touches[0];
      finger = { x: t.clientX, y: t.clientY, d: 0 };
    }, { passive: true });
    document.addEventListener("touchmove", function (e) {
      var t = e.touches[0];
      if (!t || !finger) return;
      var dx = t.clientX - finger.x, dy = t.clientY - finger.y;
      // prst táhne nahoru = stránka jede dolů; na kraji to je tlak za konec stránky
      if (e.touches.length === 1) shove(-dy, e.target);
      finger.d += Math.sqrt(dx * dx + dy * dy);
      finger.x = t.clientX;
      finger.y = t.clientY;
      for (var n = 0; finger.d >= 14 && n < 4; n++) {
        finger.d -= 14;
        flake(t.clientX + (Math.random() - 0.5) * 16, t.clientY + (Math.random() - 0.5) * 16,
          dx * 2 + (Math.random() - 0.5) * 40, dy * 2 + Math.random() * 20, false);
      }
      finger.d %= 14;
    }, { passive: true });

    // kolečko a touchpad za koncem stránky (na Macu odpruží); zoom gestem (ctrl) a posun do stran ne
    document.addEventListener("wheel", function (e) {
      if (e.ctrlKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      shove(e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1), e.target);
    }, { passive: true });

    // uložit závěje při odchodu (přechod, obnovení, zavření) i při schování karty
    window.addEventListener("pagehide", save);
    document.addEventListener("visibilitychange", function () { if (document.hidden) save(); });

    window.addEventListener("resize", function () { size(); scheduleScan(250); });
    var scheme = mq("(prefers-color-scheme: light)");
    if (scheme.addEventListener) scheme.addEventListener("change", palette);

    // nové nebo změněné prvky → znovu najít hrany (nejvýš jednou za 0,7 s)
    if (window.MutationObserver) {
      new MutationObserver(function (list) {
        for (var i = 0; i < list.length; i++) {
          var t = list[i].target;
          if (t !== root && !(t.nodeType === 1 && t.closest(IGNORE))) { wake(); return scheduleScan(); }
        }
      }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "hidden", "open", "style"] });
    }
    document.addEventListener("toggle", function () { wake(); scheduleScan(60); }, true);
    document.addEventListener("transitionend", function () { wake(); remeasure(); }, true);
    // vstupy, po kterých se prvky obvykle schovají nebo změní (najetí myší, klepnutí, fokus, klávesy)
    ["pointerover", "pointerout", "pointerdown", "pointerup", "focusin", "focusout", "keydown"].forEach(function (t) {
      document.addEventListener(t, wake, { passive: true, capture: true });
    });
    window.addEventListener("load", function () { scheduleScan(100); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { scheduleScan(100); });
    setInterval(remeasure, 500);
  }

  function mount() {
    var style = document.createElement("style");
    style.textContent = CSS;
    document.head.appendChild(style);
    bgCanvas = canvas("snih-bg");
    pageWrap = document.createElement("div");
    pageWrap.className = "snih snih-page";
    pageWrap.setAttribute("aria-hidden", "true");
    pageCanvas = pageWrap.appendChild(document.createElement("canvas"));
    document.body.appendChild(pageWrap);
    fgCanvas = canvas("snih-fg");
    bg = bgCanvas.getContext("2d");
    fg = fgCanvas.getContext("2d");
    pg = pageCanvas.getContext("2d");
    if (!bg || !fg || !pg) return;
    palette();
    size();
    load();
    listen();
    scheduleScan(150);
    last = performance.now();
    requestAnimationFrame(frame);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
  else mount();
})();
