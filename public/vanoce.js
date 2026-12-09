/* Vánoční výzdoba celého webu (sezónní, jen dekorace)
   Připojit za doodles.js: <script src="/vanoce.js" defer></script>
   Motivy v /vanoce/ jsou dodané hotové (webp s průhledností) — neupravovat, jen umisťovat.
   Po skončení sezóny (END) skript nic nevloží — stačí ho pak odpojit ze stránek.
   Stránka s vlastní výzdobou (prvek .xmas, např. /tynecko) se přeskočí včetně visačky rádia
   (/tynecko má na větvi vlastní visačku s nabídkou).
   Sníh (pozadí, z kurzoru, závěje na hranách) je zvlášť v snih.js a načítá ho tenhle skript.

   Reklama na Rádio Indigo: z větve s baňkou visí na provázku visačka „Rádio Indigo, vánoční hity
   nonstop" s tím, co v rádiu právě hraje (čte /radio/stanice.js, stejný program jako rádio).
   Klik nebo klepnutí na visačku tam, kde ji nic nezakrývá, otevře radio.indigostudio.cz v nové kartě.
   Dřív tu větev po kliknutí hrála „Tichou noc"; hrací strojek zůstal jen pro kartu s přáním (?prani).

   Hrací strojek (karta s přáním): „Tichá noc" jako z gramofonové desky — syntéza ve Web Audio, žádný
   zvukový soubor. Celou dobu je slyšet deska: praskání prachu, šum, škrábanec při každé otáčce
   a lehké kolísání otáček. Hraje dokola, dokud ji tlačítko nepozastaví: talíř se během chvilky
   zabrzdí a kousek couvne (škrábnutí) a hudba plynule ztichne. Escape nebo přepnutí karty
   ji pozastaví také. */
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
  // START = podíl plné hlasitosti (koleda z přání hraje potichu; RISE = zesilování při engage),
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
  /* hudba (koleda z přání): větev se pohupuje do taktu */
  html.xmas-music .xmas-deco { animation: xmas-sway ${(3 * BEAT).toFixed(3)}s ease-in-out infinite alternate; }
  @keyframes xmas-sway { from { rotate: -1.2deg; } to { rotate: 1.2deg; } }
  /* ---- Visačka Rádia Indigo: visí na zlatém provázku z větve (bod HANG), pohupuje se.
     Rozměry v em, velikost řídí font-size obalu (na telefonu menší). Obal má nulovou šířku,
     jeho levý horní roh je bod závěsu, kolem něj se visačka otáčí. ---- */
  .xmas-radio {
    position: absolute; width: 0; height: 0; font-size: 9px; pointer-events: none; user-select: none;
    transform-origin: 0 0; animation: xr-sway 3.6s ease-in-out infinite alternate;
    filter: drop-shadow(0 0.4em 0.6em rgba(20, 0, 60, 0.35));
  }
  @keyframes xr-sway { from { rotate: -3deg; } to { rotate: 3deg; } }
  .xmas-radio::before {
    content: ""; position: absolute; left: -0.08em; top: 0; width: 0.16em; height: 3.6em; border-radius: 1px;
    background: linear-gradient(#e0bd4f, #a8811a);
  }
  .xr-tag {
    position: absolute; left: 0; top: 2.6em; transform: translateX(-50%); transition: transform 0.25s ease;
    display: flex; flex-direction: column; align-items: center; gap: 0.2em;
    width: 14em; padding: 2em 1em 1.1em; text-align: center; white-space: nowrap;
    font: 1em/1.25 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #2a018a;
    /* dírka s mosazným kroužkem, krémový papír, zkosené horní rohy */
    background:
      radial-gradient(circle at 50% 1em, transparent 0.32em, #c9a227 0.34em 0.5em, transparent 0.52em),
      linear-gradient(170deg, #fffdf6, #ffeec6);
    clip-path: polygon(2.2em 0, calc(100% - 2.2em) 0, 100% 2.2em, 100% 100%, 0 100%, 0 2.2em);
  }
  .xr-live { display: inline-flex; align-items: center; gap: 0.45em; font-size: 0.85em; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; color: #d6283f; }
  .xr-live i { width: 0.65em; height: 0.65em; border-radius: 50%; background: #ff3b5c; animation: xr-live 1.6s ease-in-out infinite; }
  @keyframes xr-live { 50% { opacity: 0.35; } }
  .xr-name { font-family: Georgia, "Times New Roman", serif; font-style: italic; font-weight: 700; font-size: 1.75em; line-height: 1.05; }
  .xr-sub { font-size: 1.05em; font-weight: 600; color: #3b2a6e; }
  .xr-now {
    max-width: 100%; margin-top: 0.3em; padding: 0.25em 0.7em; border-radius: 0.9em; white-space: normal;
    font-size: 0.95em; font-weight: 600; line-height: 1.25; color: #fff; background: #2a018a;
  }
  .xr-url { margin-top: 0.15em; font-size: 0.85em; color: #6c5f8f; }
  /* odkaz na druhou stanici: jantarová pilulka jako předvolba na skříňce rádia */
  .xr-pop {
    margin-top: 0.35em; padding: 0.25em 0.8em; border-radius: 0.9em; font-size: 0.95em; font-weight: 800;
    color: #3a0d00; background: #ffc24d; box-shadow: 0 0.15em 0 #c98a17; transition: background 0.2s ease, transform 0.2s ease;
  }
  .xmas-radio.is-pop .xr-pop { background: #ffd57a; transform: scale(1.06); }
  html.xmas-radio-hover { cursor: pointer; }
  .xmas-radio.is-hover .xr-tag { transform: translateX(-50%) translateY(0.25em) scale(1.05); }
  @media ${PHONE} {
    .xmas-radio { font-size: 7px; }
    .xmas-radio::before { height: 2.6em; }
    .xr-tag { top: 1.6em; width: 15.5em; padding-bottom: 0.9em; }
    /* pilulka Pop jen na počítači: na telefonu by visačka zasahovala do textu, klepnutí stejně otevře celou
       stránku rádia s přepínačem stanic */
    .xr-sub, .xr-url, .xr-pop { display: none; }
  }
  @media (prefers-reduced-motion: reduce) {
    .xmas-deco img { transition: none; }
    html.xmas-music .xmas-deco, .xmas-radio, .xr-live i { animation: none; }
    .xr-tag { transition: none; }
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
    .has-photo .xg-body { align-self: center; padding: 2.4rem 2.4rem 2.2rem 2.2rem; }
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
  @media print { .xmas-deco, .xmas-radio, .xmas-greeting { display: none; } }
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

  // ---- Visačka Rádia Indigo ----
  // Visí z větve pod obsahem (jako větev samotná), takže klik hlídá dokument: zásah do visačky
  // tam, kde není ovládací prvek, lišta, karta ani prvek s vlastním pozadím (ten ji zakrývá).
  var MOTIF_W = 1448;
  // místa závěsu v px motivu vetev-roh-ozdoba.webp: pod baňkou, nebo (když tam visačku zakrývá obsah,
  // třeba karta Poptávka na užším monitoru) pod pravým koncem větve. Na telefonu by visačka pod
  // větví ležela přes nadpis, proto je menší a připnutá nahoře na větvi, nad začátkem obsahu.
  var SPOTS = [{ x: 1022, y: 702 }, { x: 1215, y: 1050 }], SPOTS_PHONE = [{ x: 985, y: 40 }];
  var RADIO_URL = "https://radio.indigostudio.cz/";
  var RADIO_TEXT = {
    cs: { live: "Živě", name: "Rádio Indigo", sub: "Vánoční hity nonstop", now: "Hraje: ", soon: "Za chvíli: ", pop: "Nově i\u00a0stanice Pop ›" },
    en: { live: "Live", name: "Radio Indigo", sub: "Christmas hits, nonstop", now: "Playing: ", soon: "Up next: ", pop: "New: Pop station ›" },
    vi: { live: "Trực tiếp", name: "Radio Indigo", sub: "Nhạc Giáng sinh liên tục", now: "Đang phát: ", soon: "Sắp phát: ", pop: "Mới: kênh Pop ›" },
  };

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

  function radioTag(img, t) {
    var tag = document.createElement("span");
    tag.className = "xmas-radio";
    tag.setAttribute("aria-hidden", "true");
    // reklama na rádio nepatří do úryvků ve vyhledávání ani do AI odpovědí
    tag.setAttribute("data-nosnippet", "");
    tag.innerHTML = '<span class="xr-tag"><span class="xr-live"><i></i>' + t.live + "</span>" +
      '<b class="xr-name">' + t.name + '</b><span class="xr-sub">' + t.sub + "</span>" +
      '<span class="xr-now" hidden></span><span class="xr-pop">' + t.pop + '</span><span class="xr-url">radio.indigostudio.cz</span></span>';
    img.insertAdjacentElement("afterend", tag);
    // vybere místo, kde visačku zakrývá nejméně obsahu (vzorky v rozích a uprostřed), a nechá ji
    // celou v okně, jinak by šla stránka posouvat do strany
    var place = function () {
      var k = img.offsetWidth / MOTIF_W, box = img.getBoundingClientRect(), card = tag.firstChild;
      var w = card.offsetWidth, h = card.offsetHeight, dy = card.offsetTop, max = document.documentElement.clientWidth - 6;
      var spots = window.matchMedia && matchMedia(PHONE).matches ? SPOTS_PHONE : SPOTS, best = null;
      spots.forEach(function (spot) {
        var x = Math.min(box.left + spot.x * k, max - w / 2), y = box.top + spot.y * k, hits = 0;
        [[0.5, 0.5], [0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8]].forEach(function (p) {
          var py = y + dy + p[1] * h;
          if (py >= 0 && py < window.innerHeight && covered(document.elementFromPoint(x - w / 2 + p[0] * w, py))) hits++;
        });
        if (!best || hits < best.hits) best = { x: x, y: y, hits: hits };
      });
      tag.style.left = img.offsetLeft + best.x - box.left + "px";
      tag.style.top = img.offsetTop + best.y - box.top + "px";
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("load", place);
    if (window.ResizeObserver) new ResizeObserver(place).observe(img);
    return tag;
  }

  // najetí myší = visačka se nadzvedne a kurzor je ruka, klik = rádio v nové kartě
  // Rádio v malém samostatném okně (obyčejné vyskakovací okno: jde minimalizovat a hraje dál, velikost
  // drží přesně). Rádio v něm má režim okna (?okno=1, jen skříňka). Okno už otevřené (i z jiné stránky
  // webu) se jen ukáže, nenačítá se znovu, aby hudba nepřestala hrát. Na telefonu, s modifikátorem,
  // nebo když prohlížeč okno nepovolí: celá stránka rádia v nové kartě. Visačka otevírá stanici Vánoce,
  // pilulka „stanice Pop" stanici Pop; už otevřenému oknu stanici přepne zprávou (bez načtení, hraje dál).
  var RADIO_W = 360, RADIO_H = 420;
  function openRadio(lang, tab, id) {
    var full = RADIO_URL + "?stanice=" + id + "&lang=" + lang;
    if (tab || window.matchMedia("(max-width: 760px)").matches) return window.open(full, "_blank", "noopener");
    var left = Math.round((screen.availLeft || 0) + screen.availWidth - RADIO_W - 40);
    var top = Math.round((screen.availTop || 0) + 80);
    // prázdná adresa: existující okno stejného jména vrátí beze změny, jinak otevře nové prázdné
    var win = window.open("", "indigo-radio", "popup,width=" + RADIO_W + ",height=" + RADIO_H + ",left=" + left + ",top=" + top);
    if (!win) return window.open(full, "_blank", "noopener");
    try {
      // nové okno je prázdné (stejný původ), okno s rádiem je cizí původ a čtení adresy vyhodí chybu
      if (win.location.href === "about:blank") win.location.replace(RADIO_URL + "?okno=1&stanice=" + id + "&lang=" + lang);
    } catch (err) {
      // rádio už v okně hraje: jen přepnout stanici
      win.postMessage({ radio: "station", id: id }, RADIO_URL.replace(/\/$/, ""));
    }
    win.focus();
  }

  function radioLinks(tags, lang) {
    var root = document.documentElement, hover = null, mx = -1, my = -1, frame = 0;
    var at = function (x, y, target) {
      for (var i = 0; i < tags.length; i++) {
        var r = tags[i].firstChild.getBoundingClientRect();
        if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) {
          return covered(target || document.elementFromPoint(x, y)) ? null : tags[i];
        }
      }
      return null;
    };
    // je bod na pilulce stanice Pop?
    var onPop = function (tag, x, y) {
      var r = tag.querySelector(".xr-pop").getBoundingClientRect();
      return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    };
    var sync = function (tag) {
      if (tag !== hover) {
        if (hover) hover.classList.remove("is-hover", "is-pop");
        hover = tag;
        if (tag) tag.classList.add("is-hover");
        root.classList.toggle("xmas-radio-hover", !!tag);
      }
      if (tag) tag.classList.toggle("is-pop", onPop(tag, mx, my));
    };
    var recheck = function () {
      if (frame) return;
      frame = requestAnimationFrame(function () {
        frame = 0;
        sync(mx >= 0 ? at(mx, my) : null);
      });
    };
    document.addEventListener("pointermove", function (e) {
      if (e.pointerType === "touch") return;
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
    document.addEventListener("click", function (e) {
      var tag = e.button === 0 && !e.defaultPrevented && at(e.clientX, e.clientY, e.target);
      if (!tag) return;
      openRadio(lang, e.metaKey || e.ctrlKey || e.shiftKey, onPop(tag, e.clientX, e.clientY) ? "pop" : "vanoce");
    });
  }

  // co v rádiu právě hraje: program stanice z /radio/stanice.js, načtený až v klidu po stránce
  function nowPlaying(tags, t) {
    var later = window.requestIdleCallback || function (f) { setTimeout(f, 1500); };
    later(function () {
      var script = document.createElement("script");
      script.src = "/radio/stanice.js";
      script.onload = function () {
        var R = window.IndigoRadio;
        if (!R) return;
        var update = function () {
          var air = R.onAir(R.STATIONS[0]), song = air.item.song, text = t.now;
          if (!song) {
            song = air.next.song;
            text = t.soon;
          }
          tags.forEach(function (tag) {
            var n = tag.querySelector(".xr-now");
            n.textContent = text + song.title;
            n.hidden = false;
          });
        };
        update();
        setInterval(update, 5000);
      };
      document.head.appendChild(script);
    });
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

    // stránka s vlastní výzdobou (.xmas) si větev kreslí sama
    var branch = document.querySelector(".xmas") ? null : decorate();
    var onMusic = [];
    var music = musicBox(function (on) {
      document.documentElement.classList.toggle("xmas-music", on);
      onMusic.forEach(function (f) { f(on); });
    });
    if (window.HTMLDialogElement) greeting(music, onMusic);

    // visačka Rádia Indigo na větvi s baňkou (jen u výzdoby z tohoto skriptu, ne na /tynecko)
    if (branch) {
      var lang = (document.documentElement.lang || "cs").slice(0, 2);
      if (!RADIO_TEXT[lang]) lang = "cs";
      var tags = [radioTag(branch, RADIO_TEXT[lang])];
      radioLinks(tags, lang);
      nowPlaying(tags, RADIO_TEXT[lang]);
    }

    // sníh má vlastní skript (snih.js); načtený odsud skončí spolu s výzdobou
    var snow = document.createElement("script");
    snow.src = "/snih.js";
    document.head.appendChild(snow);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
  else mount();
})();
