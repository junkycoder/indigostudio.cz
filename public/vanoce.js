/* Vánoční výzdoba celého webu (sezónní, jen dekorace)
   Připojit za doodles.js: <script src="/vanoce.js" defer></script>
   Motivy v /vanoce/ jsou dodané hotové (webp s průhledností) — neupravovat, jen umisťovat.
   Po skončení sezóny (END) skript nic nevloží — stačí ho pak odpojit ze stránek.
   Stránka s vlastní výzdobou (prvek .xmas, např. /tynecko) se přeskočí, hudba ale hraje i z její větve.
   Sníh (pozadí, z kurzoru, závěje na hranách) je zvlášť v snih.js a načítá ho tenhle skript.

   Hudba z větve: klik nebo klepnutí na větev tam, kde není jiný ovládací prvek,
   potichu spustí „Tichou noc" jako hrací strojek z gramofonové desky — syntéza ve Web Audio, žádný
   zvukový soubor. Celou dobu je slyšet deska: praskání prachu, šum, škrábanec při každé otáčce
   a lehké kolísání otáček. Hraje dokola, dokud ji další klik (klepnutí) na větev nepozastaví:
   talíř se během chvilky zabrzdí a kousek couvne (škrábnutí) a hudba plynule ztichne.
   Dokud kurzor nebo prst na větvi zůstává, hudba pomalu zesiluje. Escape nebo přepnutí karty
   ji pozastaví také.
   Najetím myši hudbu pustit nejde (prohlížeč čeká na klik), proto se při najetí na větev vločka
   na fialové baňce promění v ikonu play, a když hudba hraje, v ikonu pauzy. */
(function () {
  // poslední den výzdoby je 6. 1. (Tři králové), od 7. 1. 2027 nic
  var END = new Date(2027, 0, 7);
  if (new Date() >= END) return;

  // větev v pravém horním rohu, na telefonu menší (klidně zajede pod karty a text)
  var PHONE = "(max-width: 560px)";
  var HTML =
    '<div class="xmas-deco" aria-hidden="true">' +
      '<img src="/vanoce/vetev-roh-ozdoba.webp" alt="" width="1448" height="1086" decoding="async" fetchpriority="low">' +
    "</div>";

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

  // ---- Hlasitost a deska ----
  // START = podíl plné hlasitosti hned po spuštění, za RISE s držení na větvi hraje naplno,
  // VOLUME = plná hlasitost (0–1). Deska: 33⅓ otáčky za minutu = REV s na otáčku,
  // LEAD = s úvodní drážky (jen praskání) před první notou, STOP = s, za které se talíř zastaví.
  var START = 0.3, RISE = 12, VOLUME = 0.55;
  var REV = 1.8, LEAD = 0.7, STOP = 0.7;

  var CSS = `
  /* ---- Vánoční výzdoba (vanoce.js) ----
     V pravém horním rohu stránky hned pod lištou (top nastavuje skript podle výšky lišty),
     pod obsahem (z-index -1 = nad malůvkami, pod kartami a textem), bez myši a bez čteček. */
  .xmas-deco { position: absolute; z-index: -1; top: 0; right: 0; pointer-events: none; user-select: none; transform-origin: 100% 0; }
  .xmas-deco img { display: block; width: min(30vw, 380px); height: auto; opacity: 0; transition: opacity 0.8s ease; }
  .xmas-deco.is-loaded img { opacity: 1; }
  @media ${PHONE} { .xmas-deco img { width: 50vw; } }
  /* hudba z větve: nad větví kurzor ruky (skript ví, kde má motiv neprůhledná místa);
     při hraní se větev pohupuje do taktu (celý obal, aby se s ní hýbal i play na baňce) */
  html.xmas-hover { cursor: pointer; }
  html.xmas-music .xmas-deco { animation: xmas-sway ${(3 * BEAT).toFixed(3)}s ease-in-out infinite alternate; }
  @keyframes xmas-sway { from { rotate: -1.2deg; } to { rotate: 1.2deg; } }
  /* play / pauza na baňce: výřez koule bez vločky (kreslí ho skript) a bílá ikona; při najetí
     se výřez prolne přes vločku a ikona se do ní dotočí (play, při hraní pauza).
     Kruhová maska = žádný šev. */
  .xmas-play {
    position: absolute; z-index: 0; pointer-events: none; opacity: 0; transition: opacity 0.3s ease;
    -webkit-mask-image: radial-gradient(closest-side, #000 92%, transparent);
    mask-image: radial-gradient(closest-side, #000 92%, transparent);
  }
  .xmas-play canvas, .xmas-play svg { position: absolute; inset: 0; width: 100%; height: 100%; }
  .xmas-play svg { filter: drop-shadow(0 1px 2px rgba(20, 0, 60, 0.5)); }
  .xmas-play path {
    fill: #f3efff; stroke: #f3efff; stroke-width: 14; stroke-linejoin: round; stroke-linecap: round;
    transform-box: fill-box; transform-origin: center; opacity: 0; transform: rotate(-60deg) scale(0.4);
    transition: opacity 0.25s ease, transform 0.4s cubic-bezier(0.34, 1.5, 0.64, 1);
  }
  .xmas-play .i-pause { fill: none; stroke-width: 28; }
  html.xmas-hover .xmas-play { opacity: 1; }
  html.xmas-hover:not(.xmas-music) .xmas-play .i-play,
  html.xmas-hover.xmas-music .xmas-play .i-pause { opacity: 1; transform: none; }
  @media (prefers-reduced-motion: reduce) {
    .xmas-deco img { transition: none; }
    html.xmas-music .xmas-deco { animation: none; }
    .xmas-play path { transform: none !important; transition: opacity 0.25s ease; }
  }
  /* ---- Vánoční přání (?prani): karta v modálním okně nad stránkou ---- */
  html:has(.xmas-greeting[open]) { overflow: hidden; }
  .xmas-greeting {
    width: min(100% - 32px, 460px); max-width: none; max-height: calc(100% - 32px); margin: auto;
    padding: 0; border: 0; background: transparent; color: var(--fg, #0c0d16); overflow: auto;
  }
  .xmas-greeting::backdrop { background: rgba(10, 6, 28, 0.62); -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px); }
  .xg-card {
    position: relative; overflow: hidden; text-align: center;
    background: var(--surface, #fff); border: 1px solid var(--border, rgba(12, 13, 22, 0.1)); border-radius: 22px;
    box-shadow: 0 30px 80px rgba(0, 0, 0, 0.35);
  }
  .xmas-greeting[open] .xg-card { animation: xg-in 0.6s var(--ease, ease) both; }
  @keyframes xg-in { from { opacity: 0; transform: translateY(14px) scale(0.98); } }
  .xg-branch { position: absolute; z-index: 1; top: 0; right: 0; width: 40%; height: auto; pointer-events: none; user-select: none; }
  /* fotka: na telefonu čtverec nahoře, na širší obrazovce levý sloupec na celou výšku karty */
  .xg-pic { position: relative; overflow: hidden; aspect-ratio: 1; background: #3b3640; --pos: 50% 12%; }
  /* rozmazaný náhled (inline base64) hned, pod ním šedá; okraje rozmazání schované za overflow */
  .xg-pic::before { content: ""; position: absolute; inset: -24px; background: var(--blur) var(--pos) / cover no-repeat; filter: blur(14px); }
  .xg-pic img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: var(--pos); opacity: 0; transition: opacity 0.5s ease; }
  .xg-pic img.is-loaded { opacity: 1; }
  .xg-mark { display: block; width: 72px; height: auto; margin: 2.2rem auto 0; }
  .xg-body { padding: 1.3rem 1.7rem 1.7rem; }
  .xmas-greeting.has-photo { width: min(100% - 32px, 780px); }
  @media (min-width: 700px) {
    .has-photo .xg-card { display: grid; grid-template-columns: 42% 1fr; text-align: left; }
    .has-photo .xg-pic { aspect-ratio: auto; min-height: 100%; }
    .has-photo .xg-pic { --pos: 50% 30%; }
    .has-photo .xg-branch { width: 30%; }
    .has-photo .xg-body { padding: 5.4rem 2.4rem 2.2rem 2.2rem; }
    .has-photo .xg-actions { justify-content: flex-start; }
  }
  .xg-kicker { font-size: 0.78rem; font-weight: 650; letter-spacing: 0.14em; text-transform: uppercase; color: var(--accent, #2a018a); }
  .xg-title { margin-top: 0.35rem; font-size: clamp(1.9rem, 7vw, 2.4rem); line-height: 1.1; letter-spacing: -0.02em; }
  .xg-text { margin-top: 0.85rem; font-size: 1.04rem; line-height: 1.6; color: var(--fg-muted, #524f63); text-wrap: pretty; }
  .xg-sign { margin-top: 1rem; font-family: Georgia, "Times New Roman", serif; font-style: italic; font-weight: 700; font-size: 1.3rem; color: var(--accent, #2a018a); }
  .xg-sign span { display: block; margin-top: 0.1rem; font: 600 0.85rem/1.4 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: var(--fg-muted, #524f63); }
  .xg-actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.6rem; margin-top: 1.4rem; }
  .xg-actions button {
    display: inline-flex; align-items: center; gap: 0.5rem; padding: 0.68rem 1.15rem; border-radius: 999px;
    font: inherit; font-size: 0.97rem; font-weight: 600; cursor: pointer; transition: background-color 0.2s ease, border-color 0.2s ease;
  }
  .xg-actions button:focus-visible { outline: 2px solid var(--accent, #2a018a); outline-offset: 3px; }
  /* tlačítko hudby = malá fialová baňka s play / pauzou */
  .xg-play { background: transparent; color: var(--fg, #0c0d16); border: 1px solid var(--border-strong, rgba(12, 13, 22, 0.2)); }
  .xg-play:hover { border-color: var(--accent, #2a018a); }
  .xg-play svg { width: 1.45em; height: 1.45em; padding: 0.3em; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #5b2fd6, #2a018a 70%); }
  .xg-play path { fill: #fff; stroke: #fff; stroke-width: 14; stroke-linejoin: round; stroke-linecap: round; }
  .xg-play .i-pause { fill: none; stroke-width: 28; }
  .xg-play .i-pause, .xg-play.is-playing .i-play { display: none; }
  .xg-play.is-playing .i-pause { display: inline; }
  .xg-go { background: var(--cta-bg, #2a018a); color: var(--on-accent, #fff); border: 1px solid transparent; }
  .xg-go:hover { background: var(--cta-bg-hover, #3b12b0); }
  @media (prefers-reduced-motion: reduce) { .xmas-greeting[open] .xg-card { animation: none; } }
  @media print { .xmas-deco, .xmas-play, .xmas-greeting { display: none; } }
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

  // ---- Hrací strojek na gramofonu (Web Audio) ----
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

    var ctx, bus, music, surface, events, timer, deck;
    var playing = false, engaged = false, stopping = 0;
    var idx, loop, t0, last, level, volume, wait;

    function init() {
      ctx = new AC();
      // zvuk desky: bez nejhlubších basů a ostrých výšek
      bus = ctx.createGain();
      var low = ctx.createBiquadFilter();
      low.type = "highpass";
      low.frequency.value = 60;
      var high = ctx.createBiquadFilter();
      high.type = "lowpass";
      high.frequency.value = 5500;
      bus.connect(low);
      low.connect(high);
      // omezovač, aby se při plné hlasitosti a dozvuku nic nepřebudilo
      music = ctx.createDynamicsCompressor();
      music.threshold.value = -10;
      music.ratio.value = 8;
      high.connect(music);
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
      high.connect(verb);
      verb.connect(tone);
      tone.connect(wet);
      wet.connect(music);
      surface = vinyl();
      events = score();
    }

    // povrch desky, 4 otáčky ve smyčce: tichý šum, praskání prachu, občas větší lupnutí
    // a škrábanec, který cvakne na stejném místě při každé otáčce
    function vinyl() {
      var rate = ctx.sampleRate, ms = rate / 1000, len = Math.floor(rate * REV * 4);
      var buf = ctx.createBuffer(2, len, rate);
      var crack = function (d, amp, tau) {
        var at = Math.floor(Math.random() * len), sign = Math.random() < 0.5 ? -1 : 1;
        for (var k = 0, n = Math.min(len - at, Math.ceil(tau * 6)); k < n; k++) {
          d[at + k] += amp * Math.exp(-k / tau) * (k ? (Math.random() * 2 - 1) * 0.7 + sign * 0.3 : sign);
        }
      };
      var scratch = new Float32Array(Math.ceil(4 * ms)), k, c, i;
      for (k = 0; k < scratch.length; k++) scratch[k] = 0.25 * Math.exp(-k / (0.8 * ms)) * (k ? Math.random() * 2 - 1 : 1);

      for (c = 0; c < 2; c++) {
        var d = buf.getChannelData(c), h = 0;
        for (i = 0; i < len; i++) {
          h = h * 0.7 + (Math.random() * 2 - 1) * 0.3;
          d[i] = h * 0.025;
        }
        // drobný prach ~18 za sekundu, větší lupnutí ~1 za sekundu (v každém kanálu jinde)
        for (i = 0; i < REV * 4 * 18; i++) crack(d, 0.015 + Math.pow(Math.random(), 3) * 0.1, (0.15 + Math.random() * 0.45) * ms);
        for (i = 0; i < REV * 4 * 0.9; i++) crack(d, 0.12 + Math.random() * 0.15, (1 + Math.random() * 2) * ms);
        for (var r = 0; r < 4; r++) {
          var at = Math.floor((r + 0.37) * REV * rate);
          for (k = 0; k < scratch.length; k++) d[at + k] += scratch[k] * (c ? 0.8 : 1);
        }
      }
      return buf;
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

    // jedno puštění desky: talíř (zpoždění = jeho rychlost, kolísání otáček), praskání povrchu,
    // dosednutí jehly a vlastní hlasitost — každé puštění má svoje, aby dobíhající zastavení
    // předchozího nepřekáželo novému
    function drop() {
      var t = ctx.currentTime;
      var d = { delay: ctx.createDelay(1), out: ctx.createGain(), wow: ctx.createOscillator(), noise: ctx.createBufferSource() };
      d.delay.delayTime.value = 0.003;
      d.out.gain.value = volume;
      d.delay.connect(d.out);
      d.out.connect(ctx.destination);
      // wow: zpoždění se jednou za otáčku nepatrně natáhne a zkrátí → tóny lehce plavou
      var depth = ctx.createGain();
      depth.gain.value = 0.0006;
      d.wow.frequency.value = 1 / REV;
      d.wow.connect(depth);
      depth.connect(d.delay.delayTime);
      d.wow.start(t);
      d.noise.buffer = surface;
      d.noise.loop = true;
      d.noise.connect(d.delay);
      d.noise.start(t, Math.random() * surface.duration);
      // dosednutí jehly: tlumené žuchnutí
      var thump = ctx.createOscillator(), env = ctx.createGain();
      thump.frequency.setValueAtTime(70, t);
      thump.frequency.exponentialRampToValueAtTime(35, t + 0.15);
      env.gain.setValueAtTime(0.35, t);
      env.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      thump.connect(env);
      env.connect(d.delay);
      thump.start(t);
      thump.stop(t + 0.2);
      music.connect(d.delay);
      return d;
    }

    function resume() {
      if (!playing || ctx.state === "running") return;
      var p = ctx.resume();
      if (p && p.catch) p.catch(function () {});
    }

    // pauza: talíř během STOP s zabrzdí a nakonec kousek couvne (škrábnutí), hlasitost plynule k nule.
    // Rychlost talíře 1 − 1,6·u² (u = 0…1) odpovídá zpoždění 1,6·u³/3·STOP; co je slyšet, se tím zpomalí.
    function pause() {
      if (!playing) return;
      clearInterval(timer);
      playing = false;
      onChange(false);
      var d = deck, t = ctx.currentTime, n = 64, lag = new Float32Array(n), fade = new Float32Array(n);
      for (var i = 0; i < n; i++) {
        var u = i / (n - 1);
        lag[i] = 0.003 + STOP * 1.6 * u * u * u / 3;
        fade[i] = volume * Math.pow(1 - u, 1.5);
      }
      d.delay.delayTime.cancelScheduledValues(t);
      d.delay.delayTime.setValueCurveAtTime(lag, t, STOP);
      d.out.gain.cancelScheduledValues(t);
      d.out.gain.setValueCurveAtTime(fade, t, STOP);
      stopping++;
      setTimeout(function () {
        try { music.disconnect(d.delay); } catch (err) { /* starší prohlížeč: uzel prostě zůstane potichu */ }
        d.noise.stop();
        d.wow.stop();
        d.out.disconnect();
        // uspat zvuk, až nic nehraje a ani nedobíhá žádné jiné zastavení
        if (!--stopping && !playing) ctx.suspend();
      }, STOP * 1000 + 150);
    }

    function tick() {
      var now = performance.now(), dt = Math.min(0.25, (now - last) / 1000);
      last = now;
      // zvuk ještě neodemčený (na dotyku až zvednutím prstu); když se neodemkne, potichu skončit
      if (ctx.state !== "running") {
        if (!engaged && (wait += dt) > 2) pause();
        return;
      }

      if (engaged) level = Math.min(1, level + dt / RISE);
      volume = VOLUME * (START + (1 - START) * level * level);
      deck.out.gain.setTargetAtTime(volume, ctx.currentTime, 0.06);

      // noty na nejbližších 0,3 s dopředu, přesné načasování obstará zvukové vlákno;
      // co se kvůli zaseknuté stránce nestihlo, se přeskočí (žádné hromadné dohánění)
      var ahead = ctx.currentTime + 0.3;
      if (!t0) t0 = ctx.currentTime + LEAD;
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
        if (!playing) {
          playing = true;
          idx = loop = t0 = level = wait = 0;
          volume = VOLUME * START;
          deck = drop();
          last = performance.now();
          timer = setInterval(tick, 50);
          onChange(true);
        }
        resume();
      },
      resume: function () { if (ctx) resume(); },
      engage: function (on) { engaged = on; },
      pause: pause,
      playing: function () { return playing; },
    };
  }

  // ---- Kde hudba reaguje ----
  // jen na neprůhledných místech motivu, kde je větev opravdu vidět: ne nad lištou, odkazem, tlačítkem,
  // formulářem ani kartou a ne pod prvkem s vlastním pozadím (větev je pod obsahem, ten ji tam zakrývá)
  var CONTROLS = 'a, button, input, select, textarea, label, summary, details, form, dialog, [role="button"], [role="link"], ' +
    '[tabindex]:not([tabindex="-1"]), [contenteditable], .site-header, .card, .cap-block, .offer, .closing, .item';

  function covered(el) {
    for (; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
      if (el.matches(CONTROLS)) return true;
      var s = getComputedStyle(el), bg = s.backgroundColor;
      if (s.backgroundImage !== "none" || !(bg === "transparent" || /,\s*0\)$/.test(bg))) return true;
    }
    return false;
  }

  // průhlednost motivu: obrázek zmenšený do malého plátna (null = nejde přečíst → bere se celý obdélník)
  var masks = new WeakMap();
  function mask(img) {
    var src = img.currentSrc || img.src, m = masks.get(img);
    if (m && m.src === src) return m;
    try {
      var w = Math.min(160, img.naturalWidth), h = Math.round(w * img.naturalHeight / img.naturalWidth);
      var canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      var g = canvas.getContext("2d");
      g.drawImage(img, 0, 0, w, h);
      m = { src: src, w: w, h: h, alpha: g.getImageData(0, 0, w, h).data };
    } catch (err) {
      m = { src: src, w: 0 };
    }
    masks.set(img, m);
    return m;
  }

  // body kolem kurzoru: střed a dva kruhy (v polovině a na okraji dosahu)
  var AROUND = [[0, 0]];
  for (var a = 0; a < 8; a++) {
    var ax = Math.cos(a * Math.PI / 4), ay = Math.sin(a * Math.PI / 4);
    AROUND.push([ax / 2, ay / 2], [ax, ay]);
  }

  // je bod (x, y) na motivu, s tolerancí reach px kolem? (aby se dalo trefit i mezi jehličí)
  function hit(img, x, y, reach) {
    var r = img.getBoundingClientRect();
    if (!img.naturalWidth || x < r.left - reach || x >= r.right + reach || y < r.top - reach || y >= r.bottom + reach) return false;
    var m = mask(img);
    if (!m.w) return true;
    for (var i = 0; i < AROUND.length; i++) {
      var px = x + AROUND[i][0] * reach, py = y + AROUND[i][1] * reach;
      if (px < r.left || px >= r.right || py < r.top || py >= r.bottom) continue;
      var u = Math.floor((px - r.left) / r.width * m.w), v = Math.floor((py - r.top) / r.height * m.h);
      if (m.alpha[(v * m.w + u) * 4 + 3] > 32) return true;
    }
    return false;
  }

  // tolerance zásahu větve v px; klepnutí kratší než TAP ms na hrající větev = pauza
  var REACH = 6, TAP = 350;

  function listen(imgs, music) {
    var root = document.documentElement;
    var hover = false, hold = null, held = 0, toggle = false, mx = -1, my = -1, frame = 0;

    var onImg = function (x, y) {
      for (var i = 0; i < imgs.length; i++) if (hit(imgs[i], x, y, REACH)) return true;
      return false;
    };
    var sync = function () {
      music.engage(hover || hold !== null);
      root.classList.toggle("xmas-hover", hover);
    };
    // myš: po pohybu nebo posunu stránky v nejbližším snímku zjistit, jestli je kurzor nad větví
    var recheck = function () {
      if (frame) return;
      frame = requestAnimationFrame(function () {
        frame = 0;
        hover = mx >= 0 && onImg(mx, my) && !covered(document.elementFromPoint(mx, my));
        sync();
      });
    };
    // prst z větve: krátké klepnutí na už hrající větev ji pozastaví, delší držení jen zesilovalo
    var letGo = function (e) {
      if (e.pointerId !== hold) return;
      hold = null;
      if (toggle && performance.now() - held < TAP) music.pause();
      sync();
    };
    var slipOff = function (e) {
      toggle = false;
      letGo(e);
    };

    // klik na větev: hraje → pauza, nehraje → hraj
    document.addEventListener("pointerdown", function (e) {
      if (!e.isPrimary || e.button !== 0 || !onImg(e.clientX, e.clientY) || covered(e.target)) return;
      if (e.pointerType === "touch") {
        hold = e.pointerId;
        held = performance.now();
        toggle = music.playing();
        if (!toggle) music.start();
      } else {
        hover = true;
        if (music.playing()) music.pause();
        else music.start();
      }
      sync();
    });
    // na dotyku smí zvuk začít až zvednutím prstu (dřív to prohlížeč nepovolí)
    document.addEventListener("pointerup", function (e) { letGo(e); music.resume(); });
    document.addEventListener("touchend", music.resume, { passive: true });
    // posun stránky prstem nebo sjetí z větve není klepnutí
    document.addEventListener("pointercancel", slipOff);
    document.addEventListener("pointermove", function (e) {
      if (e.pointerType === "touch") {
        if (e.pointerId === hold && !onImg(e.clientX, e.clientY)) slipOff(e);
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

    // Escape a skrytá karta = pauza (na pozadí prohlížeč brzdí časovače a hudba by drhla)
    // (Escape v otevřeném přání jen zavře přání, hudba hraje dál)
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !document.querySelector(".xmas-greeting[open]")) music.pause();
    });
    document.addEventListener("visibilitychange", function () { if (document.hidden) music.pause(); });
    window.addEventListener("pagehide", music.pause);
  }

  // ---- Play / pauza na baňce ----
  // Motiv se neupravuje: přes baňku se položí její výřez, ve kterém je vločka dopočítaná z okolní
  // barvy koule, a přes něj bílá ikona. Souřadnice jsou v px motivu vetev-roh-ozdoba.webp.
  var MOTIF_W = 1448;
  var FLAKE = { x: 1027, y: 572, r: 100 }; // střed vločky a poloměr výřezu (koule: střed 1022,577, r 130)

  // výřez koule (100 × 100 px) bez vločky: světlé body vločky + 3 px okolo (stín, vyhlazený okraj)
  // se vyplní nejdřív lineárně v řádku mezi okolními body koule a pak opakovaným průměrováním
  // se sousedy — vyjde hladké pokračování stínování koule
  function eraseFlake(img) {
    var n = 100, c = document.createElement("canvas");
    c.width = c.height = n;
    var g = c.getContext("2d");
    g.drawImage(img, FLAKE.x - FLAKE.r, FLAKE.y - FLAKE.r, 2 * FLAKE.r, 2 * FLAKE.r, 0, 0, n, n);
    var im = g.getImageData(0, 0, n, n), d = im.data, mask = new Uint8Array(n * n), i, j, x, y, k, ch;

    // vločka = světlé body (fialová koule má zelenou složku skoro nulovou), jen uvnitř 92 % výřezu
    for (y = 0; y < n; y++) {
      for (x = 0; x < n; x++) {
        i = y * n + x;
        if (Math.pow(x - n / 2 + 0.5, 2) + Math.pow(y - n / 2 + 0.5, 2) < Math.pow(0.46 * n, 2) && d[i * 4 + 1] > 55) mask[i] = 1;
      }
    }
    for (k = 0; k < 3; k++) {
      var m = mask.slice();
      for (y = 1; y < n - 1; y++) {
        for (x = 1; x < n - 1; x++) {
          i = y * n + x;
          if (!m[i] && (m[i - 1] | m[i + 1] | m[i - n] | m[i + n] | m[i - n - 1] | m[i - n + 1] | m[i + n - 1] | m[i + n + 1])) mask[i] = 1;
        }
      }
    }

    var px = new Float32Array(n * n * 3), list = [];
    for (i = 0; i < n * n; i++) {
      for (ch = 0; ch < 3; ch++) px[i * 3 + ch] = d[i * 4 + ch];
      if (mask[i]) list.push(i);
    }
    // maska nikdy nesahá k okraji výřezu, takže v řádku je vždy soused vlevo i vpravo
    for (y = 0; y < n; y++) {
      for (x = 0; x < n;) {
        if (!mask[y * n + x]) { x++; continue; }
        var a = y * n + x - 1, b = a + 1;
        while (mask[b]) b++;
        for (i = a + 1; i < b; i++) {
          var t = (i - a) / (b - a);
          for (ch = 0; ch < 3; ch++) px[i * 3 + ch] = px[a * 3 + ch] * (1 - t) + px[b * 3 + ch] * t;
        }
        x += b - a - 1;
      }
    }
    for (k = 0; k < 200; k++) {
      for (j = 0; j < list.length; j++) {
        i = list[j];
        for (ch = 0; ch < 3; ch++) px[i * 3 + ch] = (px[(i - 1) * 3 + ch] + px[(i + 1) * 3 + ch] + px[(i - n) * 3 + ch] + px[(i + n) * 3 + ch]) / 4;
      }
    }

    for (j = 0; j < list.length; j++) {
      i = list[j];
      for (ch = 0; ch < 3; ch++) d[i * 4 + ch] = px[i * 3 + ch];
    }
    g.putImageData(im, 0, 0);
    return c;
  }

  function playBadge(img) {
    var badge = document.createElement("span");
    badge.className = "xmas-play";
    badge.setAttribute("aria-hidden", "true");
    // play = trojúhelník posunutý trochu doprava (opticky na střed koule), pauza = dvě svislé čáry
    badge.innerHTML = '<svg viewBox="0 0 200 200"><path class="i-play" d="M78 56v88l76-44z"/>' +
      '<path class="i-pause" d="M76 64v72M124 64v72"/></svg>';
    img.insertAdjacentElement("afterend", badge);

    var place = function () {
      var k = img.offsetWidth / MOTIF_W;
      badge.style.left = img.offsetLeft + (FLAKE.x - FLAKE.r) * k + "px";
      badge.style.top = img.offsetTop + (FLAKE.y - FLAKE.r) * k + "px";
      badge.style.width = badge.style.height = 2 * FLAKE.r * k + "px";
    };
    place();
    window.addEventListener("resize", place);
    if (window.ResizeObserver) new ResizeObserver(place).observe(img);

    // výřez bez vločky se počítá jednou, až má prohlížeč volno (desítky ms)
    var paint = function () {
      var later = window.requestIdleCallback || function (f) { setTimeout(f, 300); };
      later(function () {
        try { badge.insertBefore(eraseFlake(img), badge.firstChild); }
        catch (err) { badge.remove(); }
      });
    };
    if (img.complete && img.naturalWidth) paint();
    else img.addEventListener("load", paint, { once: true });
  }

  // ---- Vánoční přání ----
  // Odkaz pro partnery a přátele: indigostudio.cz/?prani (také ?pf, zkratka indg.cz/pf), funguje na každé
  // stránce a v každém jazyce. Nejdřív se ukáže přání, „Pokračovat na web" ho zavře a parametr z adresy
  // zmizí (obnovení stránky už přání neukáže). Koledu tu pustí tlačítko — klik prohlížeč dovolí.
  // Náhled odkazu pro sdílení (titulek, popis, obrázek og-prani*.jpg) dosazuje Worker (GREETING_META).
  // Fotka do přání (750 × 1000, bez metadat; prázdné = místo ní srdce z loga). Worker ji při ?prani
  // přednačte z hlavičky stránky (GREETING_PHOTO ve workeru, držet stejnou cestu). Než dorazí, je
  // vidět rozmazaný náhled té samé fotky (15 × 20 px, webp v base64) a fotka se přes něj prolne.
  var GREETING_PHOTO = "/prani/daniel-veronika.webp";
  var GREETING_PHOTO_BLUR = "data:image/webp;base64,UklGRpYAAABXRUJQVlA4IIoAAABQBACdASoPABQAPt1apkyopSOiMAgBEBuJYwCdACIdxQdNEnZwVYU6OBWAAP4JCMw1HfmT1BVmyJfHN7XC2tDywssToxrQPdaX8zU9UzrtsFCxzqmm+q8F9hN0Em4SVNBmIkD3W0udXP7rffrV4cGuegP61wbzgEyoQ3OtoWNL4g8o6kkdb1fUAAA=";
  var GREETING = {
    cs: {
      kicker: "PF 2027",
      title: "Veselé Vánoce",
      text: "Děkujeme vám za letošní rok, za důvěru, spolupráci i přátelství. Přejeme klidné svátky " +
        "v kruhu blízkých a do roku 2027 hodně zdraví, radosti a dobrých nápadů.",
      sign: "Daniel a Veronika",
      photo: "Daniel a Veronika",
      play: "Pustit koledu",
      pause: "Pozastavit koledu",
      go: "Pokračovat na web",
    },
    en: {
      kicker: "Happy 2027",
      title: "Merry Christmas",
      text: "Thank you for this year, for your trust, collaboration and friendship. We wish you a peaceful " +
        "holiday season with the people you love, and plenty of health, joy and good ideas in 2027.",
      sign: "Daniel and Veronika",
      photo: "Daniel and Veronika",
      play: "Play a carol",
      pause: "Pause the carol",
      go: "Continue to the website",
    },
    vi: {
      kicker: "Chúc mừng năm mới 2027",
      title: "Chúc mừng Giáng sinh",
      text: "Cảm ơn Quý vị đã đồng hành cùng chúng tôi trong năm qua, vì sự tin tưởng, hợp tác và tình bạn. " +
        "Kính chúc Quý vị mùa lễ bình an bên những người thân yêu, cùng nhiều sức khỏe, niềm vui " +
        "và ý tưởng tốt đẹp trong năm 2027.",
      sign: "Daniel và Veronika",
      photo: "Daniel và Veronika",
      play: "Bật nhạc Giáng sinh",
      pause: "Tạm dừng nhạc",
      go: "Tiếp tục vào trang web",
    },
  };

  function greeting(music, onMusic) {
    var query = new URLSearchParams(location.search);
    if (!query.has("prani") && !query.has("pf")) return;
    var t = GREETING[(document.documentElement.lang || "cs").slice(0, 2)] || GREETING.cs;

    var dialog = document.createElement("dialog");
    dialog.className = "xmas-greeting" + (GREETING_PHOTO ? " has-photo" : "");
    dialog.setAttribute("aria-labelledby", "xg-title");
    dialog.setAttribute("aria-describedby", "xg-text");
    dialog.innerHTML =
      '<div class="xg-card">' +
        '<img class="xg-branch" src="/vanoce/vetev-roh-ozdoba.webp" alt="" width="1448" height="1086">' +
        (GREETING_PHOTO
          ? '<div class="xg-pic" style="--blur: url(' + GREETING_PHOTO_BLUR + ')"><img src="' + GREETING_PHOTO + '" alt="' +
            t.photo + '" width="750" height="1000" fetchpriority="high"></div>'
          : '<picture><source media="(prefers-color-scheme: dark)" srcset="/logo-mark-dark.svg">' +
            '<img class="xg-mark" src="/logo-mark.svg" alt="" width="72" height="72"></picture>') +
        '<div class="xg-body">' +
          '<p class="xg-kicker">' + t.kicker + "</p>" +
          '<h2 class="xg-title" id="xg-title">' + t.title + "</h2>" +
          '<p class="xg-text" id="xg-text">' + t.text + "</p>" +
          '<p class="xg-sign">' + t.sign + "<span>Indigo Studio</span></p>" +
          '<div class="xg-actions">' +
            (music
              ? '<button type="button" class="xg-play"><svg viewBox="0 0 200 200" aria-hidden="true">' +
                '<path class="i-play" d="M78 56v88l76-44z"/><path class="i-pause" d="M76 64v72M124 64v72"/></svg>' +
                "<span></span></button>"
              : "") +
            '<button type="button" class="xg-go" autofocus>' + t.go + "</button>" +
          "</div>" +
        "</div>" +
      "</div>";
    document.body.appendChild(dialog);

    // fotka se prolne přes rozmazaný náhled, až je celá načtená (z mezipaměti hned)
    var photo = dialog.querySelector(".xg-pic img");
    if (photo) {
      var shown = function () { photo.classList.add("is-loaded"); };
      if (photo.complete && photo.naturalWidth) shown();
      else photo.addEventListener("load", shown);
    }

    var close = function () { dialog.close(); };
    dialog.querySelector(".xg-go").addEventListener("click", close);
    // klik vedle karty (na ztmavené pozadí) přání také zavře
    dialog.addEventListener("click", function (e) { if (e.target === dialog) close(); });
    dialog.addEventListener("close", function () {
      query.delete("prani");
      query.delete("pf");
      var rest = query.toString();
      history.replaceState(history.state, "", location.pathname + (rest ? "?" + rest : "") + location.hash);
    });

    if (music) {
      var button = dialog.querySelector(".xg-play"), label = button.querySelector("span");
      var show = function (on) {
        label.textContent = on ? t.pause : t.play;
        button.classList.toggle("is-playing", on);
      };
      show(music.playing());
      onMusic.push(show);
      button.addEventListener("click", function () {
        if (music.playing()) music.pause();
        else music.start();
      });
    }
    dialog.showModal();
  }

  function mount() {
    var style = document.createElement("style");
    style.textContent = CSS;
    document.head.appendChild(style);

    var own = document.querySelector(".xmas");
    var imgs = own ? [].slice.call(document.querySelectorAll("img.xmas")) : [decorate()];
    var onMusic = [];
    var music = musicBox(function (on) {
      document.documentElement.classList.toggle("xmas-music", on);
      onMusic.forEach(function (f) { f(on); });
    });
    if (music && imgs.length) listen(imgs, music);
    if (window.HTMLDialogElement) greeting(music, onMusic);
    // play / pauza na baňce jen tam, kde se dá najet myší (dotyk najetí nemá)
    if (music && window.matchMedia && matchMedia("(hover: hover)").matches) {
      imgs.forEach(function (img) { if (/vetev-roh-ozdoba/.test(img.getAttribute("src"))) playBadge(img); });
    }

    // sníh má vlastní skript (snih.js); načtený odsud skončí spolu s výzdobou
    var snow = document.createElement("script");
    snow.src = "/snih.js";
    document.head.appendChild(snow);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
  else mount();
})();
