/* Vánoční výzdoba celého webu (sezónní, jen dekorace)
   Připojit za doodles.js: <script src="/vanoce.js" defer></script>
   Motivy v /vanoce/ jsou dodané hotové (webp s průhledností) — neupravovat, jen umisťovat.
   Po skončení sezóny (END) skript nic nevloží — stačí ho pak odpojit ze stránek.
   Stránka s vlastní výzdobou (prvek .xmas, např. /tynecko) se přeskočí, hudba ale hraje i z její větve.

   Hudba z větve: klik nebo klepnutí na větev (na telefonu na baňku) tam, kde není jiný ovládací prvek,
   potichu spustí „Tichou noc" jako hrací strojek — syntéza ve Web Audio, žádný zvukový soubor.
   Dokud kurzor nebo prst na větvi zůstává, hudba pomalu zesiluje; po odchodu chvíli hraje dál
   a pak sama ztichne. Escape nebo přepnutí karty ji utlumí hned. */
(function () {
  // poslední den výzdoby je 6. 1. (Tři králové), od 7. 1. 2027 nic
  var END = new Date(2027, 0, 7);
  if (new Date() >= END) return;

  // větev v pravém horním rohu; na telefonu místo ní jen baňka zavěšená pod lištou
  // (<picture> → prohlížeč stáhne jen jeden z obou souborů)
  var PHONE = "(max-width: 560px)";
  var HTML =
    '<picture class="xmas-deco" aria-hidden="true">' +
      '<source media="' + PHONE + '" srcset="/vanoce/banka.webp" width="1254" height="1254">' +
      '<img src="/vanoce/vetev-roh-ozdoba.webp" alt="" width="1448" height="1086" decoding="async" fetchpriority="low">' +
    "</picture>";

  // ---- Noty: Tichá noc (F. X. Gruber, 1818, volné dílo), C dur, 3/4 ----
  // melodie = dvojice „tón délka v dobách"
  var TUNE =
    "G4 1.5 A4 .5 G4 1 E4 3  G4 1.5 A4 .5 G4 1 E4 3  D5 2 D5 1 B4 3  C5 2 C5 1 G4 3 " +
    "A4 2 A4 1 C5 1.5 B4 .5 A4 1 G4 1.5 A4 .5 G4 1 E4 3 " +
    "A4 2 A4 1 C5 1.5 B4 .5 A4 1 G4 1.5 A4 .5 G4 1 E4 3 " +
    "D5 2 D5 1 F5 1.5 D5 .5 B4 1 C5 3 E5 3  C5 1.5 G4 .5 E4 1 G4 1.5 F4 .5 D4 1 C4 6";
  // doprovod: akord na každý z 24 taktů, rozložený do tří dob (basa, kvinta, tercie/septima)
  var CHORDS = "C C C C G G7 C C F F C C F F C C G7 G7 C C C G7 C C";
  var VOICING = { C: "C3 G3 E4", G: "G2 D3 B3", G7: "G2 F3 B3", F: "F2 C3 A3" };
  var BEAT = 60 / 84;   // tempo 84 dob za minutu
  var LOOP = 25 * 3;    // 24 taktů + takt ticha, pak znovu od začátku

  // ---- Hlasitost ----
  // START = podíl plné hlasitosti hned po spuštění, za RISE s držení na větvi hraje naplno;
  // po odchodu ještě LINGER s hraje stejně, pak za FADE s ztichne. VOLUME = plná hlasitost (0–1).
  var START = 0.3, RISE = 12, LINGER = 8, FADE = 6, VOLUME = 0.55;

  var CSS = `
  /* ---- Vánoční výzdoba (vanoce.js) ----
     V pravém horním rohu stránky hned pod lištou (top nastavuje skript podle výšky lišty),
     pod obsahem (z-index -1 = nad malůvkami, pod kartami a textem), bez myši a bez čteček. */
  .xmas-deco { position: absolute; z-index: -1; top: 0; right: 0; pointer-events: none; user-select: none; }
  .xmas-deco img { display: block; width: min(30vw, 380px); height: auto; opacity: 0; transition: opacity 0.8s ease; transform-origin: 100% 0; }
  .xmas-deco.is-loaded img { opacity: 1; }
  @media ${PHONE} {
    /* baňka visí za poutko z dolní hrany lišty */
    .xmas-deco { margin-top: -14px; right: 14px; }
    .xmas-deco img { width: 64px; transform-origin: 50% 0; }
  }
  /* hudba z větve: nad větví kurzor ruky (skript ví, kde má motiv neprůhledná místa);
     při hraní se větev pohupuje do taktu, baňka na telefonu se houpe */
  html.xmas-hover { cursor: pointer; }
  html.xmas-music .xmas-deco img { animation: xmas-sway ${(3 * BEAT).toFixed(3)}s ease-in-out infinite alternate; }
  @media ${PHONE} { html.xmas-music .xmas-deco img { animation-name: xmas-swing; } }
  @keyframes xmas-sway { from { rotate: -1.2deg; } to { rotate: 1.2deg; } }
  @keyframes xmas-swing { from { rotate: -7deg; } to { rotate: 7deg; } }
  @media (prefers-reduced-motion: reduce) { .xmas-deco img { transition: none; } html.xmas-music .xmas-deco img { animation: none; } }
  @media print { .xmas-deco { display: none; } }
  `;

  function decorate() {
    document.body.insertAdjacentHTML("beforeend", HTML);

    var deco = document.body.lastElementChild;
    var img = deco.querySelector("img");
    var show = function () { deco.classList.add("is-loaded"); };
    if (img.complete && img.naturalWidth) show();
    else img.addEventListener("load", show);

    // kotva = dolní hrana lišty (na telefonu má lišta dva řádky); stránka bez lišty → úplně nahoře
    var header = document.querySelector(".site-header");
    if (header) {
      var place = function () {
        deco.style.top = header.getBoundingClientRect().bottom + window.scrollY + "px";
      };
      place();
      if (window.ResizeObserver) new ResizeObserver(place).observe(header);
    }
    return img;
  }

  // ---- Hrací strojek (Web Audio) ----
  function midi(note) {
    return 12 * (+note[1] + 1) + { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[note[0]];
  }

  // partitura = [doba, MIDI tón, síla úhozu], seřazená podle času
  function score() {
    var events = [], t = 0, p = TUNE.trim().split(/\s+/);
    for (var i = 0; i < p.length; i += 2) {
      events.push([t, midi(p[i]), 1]);
      t += +p[i + 1];
    }
    CHORDS.split(" ").forEach(function (chord, bar) {
      VOICING[chord].split(" ").forEach(function (note, beat) {
        events.push([bar * 3 + beat, midi(note), beat ? 0.3 : 0.42]);
      });
    });
    return events.sort(function (a, b) { return a[0] - b[0]; });
  }

  // tón hracího strojku: základní tón, tichá oktáva a krátké kovové cinknutí (poměr, síla, doznění v s)
  var PARTIALS = [[1, 1, 1.8], [2, 0.16, 0.6], [6.27, 0.05, 0.12]];

  function musicBox(onChange) {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;

    var ctx, bus, out, events, timer;
    var playing = false, engaged = false, quick = false;
    var idx, loop, t0, last, level, fade, idle;

    function init() {
      ctx = new AC();
      out = ctx.createGain();
      out.gain.value = 0;
      out.connect(ctx.destination);
      // omezovač, aby se při plné hlasitosti a dozvuku nic nepřebudilo
      var limit = ctx.createDynamicsCompressor();
      limit.threshold.value = -10;
      limit.ratio.value = 8;
      limit.connect(out);
      bus = ctx.createGain();
      bus.connect(limit);
      // dozvuk: konvoluce s uměle vyrobenou ozvěnou (šum s doznívající obálkou), ztlumené výšky
      var len = Math.floor(ctx.sampleRate * 2.6), ir = ctx.createBuffer(2, len, ctx.sampleRate);
      for (var c = 0; c < 2; c++) {
        var d = ir.getChannelData(c);
        for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 4);
      }
      var verb = ctx.createConvolver();
      verb.buffer = ir;
      var tone = ctx.createBiquadFilter();
      tone.type = "lowpass";
      tone.frequency.value = 3200;
      var wet = ctx.createGain();
      wet.gain.value = 0.3;
      bus.connect(verb);
      verb.connect(tone);
      tone.connect(wet);
      wet.connect(limit);
      events = score();
    }

    function pluck(note, t, velocity) {
      var f = 440 * Math.pow(2, (note - 69) / 12), stretch = note < 60 ? 1.4 : 1;
      PARTIALS.forEach(function (p) {
        var osc = ctx.createOscillator(), env = ctx.createGain(), decay = p[2] * stretch;
        osc.frequency.value = f * p[0];
        env.gain.setValueAtTime(0, t);
        env.gain.linearRampToValueAtTime(0.36 * velocity * p[1], t + 0.004);
        env.gain.exponentialRampToValueAtTime(0.0001, t + decay);
        osc.connect(env);
        env.connect(bus);
        osc.start(t);
        osc.stop(t + decay + 0.02);
      });
    }

    function resume() {
      if (!playing || ctx.state === "running") return;
      var p = ctx.resume();
      if (p && p.catch) p.catch(function () {});
    }

    function stop() {
      if (!playing) return;
      clearInterval(timer);
      playing = false;
      out.gain.cancelScheduledValues(ctx.currentTime);
      out.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
      setTimeout(function () { if (!playing) ctx.suspend(); }, 400);
      onChange(false);
    }

    function tick() {
      var now = performance.now(), dt = Math.min(0.25, (now - last) / 1000);
      last = now;
      // zvuk ještě neodemčený (na dotyku až zvednutím prstu); když se neodemkne, potichu skončit
      if (ctx.state !== "running") {
        if (!engaged && (idle += dt) > 2) stop();
        return;
      }

      if (engaged) { level = Math.min(1, level + dt / RISE); idle = 0; }
      else idle += dt;
      var up = !quick && idle < LINGER;
      fade = up ? Math.min(1, fade + dt / 1.2) : Math.max(0, fade - dt / (quick ? 0.5 : FADE));
      if (!up && !fade) return stop();
      var volume = VOLUME * fade * fade * (START + (1 - START) * level * level);
      out.gain.setTargetAtTime(volume, ctx.currentTime, 0.06);

      // noty na nejbližších 0,3 s dopředu, přesné načasování obstará zvukové vlákno;
      // co se kvůli zaseknuté stránce nestihlo, se přeskočí (žádné hromadné dohánění)
      var ahead = ctx.currentTime + 0.3;
      if (!t0) t0 = ctx.currentTime + 0.05;
      for (;;) {
        var e = events[idx], t = t0 + (loop * LOOP + e[0]) * BEAT;
        if (t > ahead) break;
        if (t > ctx.currentTime - 0.05) pluck(e[1], t, e[2]);
        if (++idx === events.length) { idx = 0; loop++; }
      }
    }

    return {
      start: function () {
        if (!ctx) init();
        quick = false;
        idle = 0;
        if (!playing) {
          playing = true;
          idx = loop = t0 = level = fade = 0;
          last = performance.now();
          timer = setInterval(tick, 50);
          onChange(true);
        }
        resume();
      },
      resume: function () { if (ctx) resume(); },
      engage: function (on) { engaged = on; },
      hush: function () { quick = true; },
      stop: stop,
    };
  }

  // ---- Kde hudba reaguje ----
  // jen na neprůhledných místech motivu, kde je větev opravdu vidět: ne nad lištou, odkazem, tlačítkem,
  // formulářem ani kartou a ne pod prvkem s vlastním pozadím (větev je pod obsahem, ten ji tam zakrývá)
  var CONTROLS = 'a, button, input, select, textarea, label, summary, details, form, [role="button"], [role="link"], ' +
    '[tabindex]:not([tabindex="-1"]), [contenteditable], .site-header, .card, .cap-block, .offer, .closing, .item';

  function covered(el) {
    for (; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
      if (el.matches(CONTROLS)) return true;
      var s = getComputedStyle(el), bg = s.backgroundColor;
      if (s.backgroundImage !== "none" || !(bg === "transparent" || /,\s*0\)$/.test(bg))) return true;
    }
    return false;
  }

  // průhlednost motivu: obrázek zmenšený do malého plátna, alfa podle polohy kurzoru
  var masks = new WeakMap();
  function opaque(img, x, y) {
    var r = img.getBoundingClientRect();
    if (x < r.left || x >= r.right || y < r.top || y >= r.bottom || !img.naturalWidth) return false;
    var src = img.currentSrc || img.src, m = masks.get(img);
    if (!m || m.src !== src) {
      try {
        var w = Math.min(160, img.naturalWidth), h = Math.round(w * img.naturalHeight / img.naturalWidth);
        var canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        var g = canvas.getContext("2d");
        g.drawImage(img, 0, 0, w, h);
        m = { src: src, w: w, h: h, alpha: g.getImageData(0, 0, w, h).data };
        masks.set(img, m);
      } catch (err) {
        return true;
      }
    }
    var px = Math.floor((x - r.left) / r.width * m.w), py = Math.floor((y - r.top) / r.height * m.h);
    return m.alpha[(py * m.w + px) * 4 + 3] > 32;
  }

  function listen(imgs, music) {
    var root = document.documentElement;
    var hover = false, hold = null, mx = -1, my = -1, frame = 0;

    var onImg = function (x, y) {
      for (var i = 0; i < imgs.length; i++) if (opaque(imgs[i], x, y)) return true;
      return false;
    };
    var update = function () {
      music.engage(hover || hold !== null);
      root.classList.toggle("xmas-hover", hover);
    };
    // myš: po pohybu nebo posunu stránky v nejbližším snímku zjistit, jestli je kurzor nad větví
    var recheck = function () {
      if (frame) return;
      frame = requestAnimationFrame(function () {
        frame = 0;
        hover = mx >= 0 && onImg(mx, my) && !covered(document.elementFromPoint(mx, my));
        update();
      });
    };
    var letGo = function (e) {
      if (e.pointerId !== hold) return;
      hold = null;
      update();
    };

    document.addEventListener("pointerdown", function (e) {
      if (!e.isPrimary || e.button !== 0 || !onImg(e.clientX, e.clientY) || covered(e.target)) return;
      if (e.pointerType === "touch") hold = e.pointerId;
      else hover = true;
      music.start();
      update();
    });
    // na dotyku smí zvuk začít až zvednutím prstu (dřív to prohlížeč nepovolí)
    document.addEventListener("pointerup", function (e) { letGo(e); music.resume(); });
    document.addEventListener("touchend", music.resume, { passive: true });
    document.addEventListener("pointercancel", letGo);
    document.addEventListener("pointermove", function (e) {
      if (e.pointerType === "touch") {
        if (e.pointerId === hold && !onImg(e.clientX, e.clientY)) letGo(e);
        return;
      }
      mx = e.clientX;
      my = e.clientY;
      recheck();
    }, { passive: true });
    document.addEventListener("mouseout", function (e) {
      if (e.relatedTarget) return;
      mx = -1;
      recheck();
    });
    window.addEventListener("scroll", function () { if (mx >= 0) recheck(); }, { passive: true });

    document.addEventListener("keydown", function (e) { if (e.key === "Escape") music.hush(); });
    document.addEventListener("visibilitychange", function () { if (document.hidden) music.stop(); });
    window.addEventListener("pagehide", music.stop);
  }

  function mount() {
    var style = document.createElement("style");
    style.textContent = CSS;
    document.head.appendChild(style);

    var own = document.querySelector(".xmas");
    var imgs = own ? [].slice.call(document.querySelectorAll("img.xmas")) : [decorate()];
    var music = musicBox(function (on) { document.documentElement.classList.toggle("xmas-music", on); });
    if (music && imgs.length) listen(imgs, music);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
  else mount();
})();
