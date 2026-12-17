/* Maskot Klement — tělo na stránce. Postavička ze značky (srdce s korunou) chodí po spodním
   okraji okna a po horních hranách „krabic“ (panel, karta, tlačítko), skáče, padá, jde chytit myší
   nebo prstem a hodit. Po třech klicích („Fujlek!“, „Kdesi?“, „Aháá!“) shora spadne postavička
   návštěvníka a Klement se ptá, co chce. Pak ho vodí po webu: oba doběhnou na místo (někdy za
   ručičku, jindy jde návštěvník za ním), na jinou stránku odejdou krajem okna a na nové přijdou.
   V prostoji se Klement sám ptá na kraviny (rádio, kupa sněhu, kdo kreslil logo…), o Vánocích se
   s návštěvníkem koulují a občas hodí kouli do monitoru: rozplácne se o sklo (setře ji kurzor, prst
   nebo rukavice návštěvníka).

   Mysl je ve vlákně (avatar-svet.js, Web Worker): příběh, paměť, znalost webu a všechna
   rozhodnutí. Tady je jen to, co vlákno neumí: kreslení, fyzika kroků a skoků, měření stránky
   (krabice, cíle, sníh ze snih.js), bubliny, zvuk (Web Audio, žádné nahrávky) a úložiště paměti
   (sessionStorage „klement“, karta prohlížeče). Tělo plní příkazy vlákna a hlásí, co se stalo.
   Do Tří králů mají oba sněhule.

   Načítá ho nav.js na českých stránkách (repliky jsou zatím jen české, anglické a vietnamské
   stránky ho nespustí). Netiskne se. Bez pohybu pro prefers-reduced-motion: stojí v pravém dolním
   rohu, na místo se jen odscrolluje. Ladění v konzoli: window.__avatar. */
(function () {
  if (window.__avatar || (document.documentElement.lang || "cs").slice(0, 2) !== "cs" || !window.Worker) return;

  // ---- ladění ----
  var SPEED = 48;        // chůze, px/s
  var RUN = 150;         // běh, když někam vede
  var GRAVITY = 2300;    // px/s²
  var EDGE = 10;         // odstup od kraje okna
  var FOOT = 76 / 80;    // kde v SVG (viewBox 64×80) jsou chodidla
  var FLOOR_GAP = 4;     // chodidla nad spodním okrajem okna
  var VOLUME = 0.22;     // hlasitost zvuků
  var SAY_MS = 2400;     // jak dlouho bublina zůstane
  var YOU_G = 1500;      // gravitace pádu návštěvníka (měkčí než Klementova)
  var LAG = 230;         // o kolik ms jde návštěvník za Klementem, když ho nedrží za ruku
  // ruka v ruce: dlaně po natočení paží (.hold) ve zlomku šířky postavičky (Klement levá, návštěvník pravá)
  var HAND_K = 8.3 / 64, HAND_Y = 59.4 / 64;
  var XMAS = Date.now() < new Date(2027, 0, 7).getTime(); // sněhule do Tří králů
  var RADIO_URL = "https://radio.indigostudio.cz/", RADIO_W = 360, RADIO_H = 420;
  var PATH = location.pathname.replace(/\.html$/, "").replace(/\/index$/, "/").replace(/(.)\/$/, "$1");

  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var W = 56, H = 70, YW = 50, YH = 63;
  function measure() {
    var s = innerWidth < 560 ? 0.8 : 1;
    W = Math.round(56 * s); H = Math.round(70 * s);
    YW = Math.round(W * 0.9); YH = Math.round(H * 0.9);
    btn.style.width = W + "px"; btn.style.height = H + "px";
    youEl.style.width = YW + "px"; youEl.style.height = YH + "px";
  }

  // ---- postavička ----
  // sněhule (jen do Tří králů): bota se špičkou dopředu a bílá kožešinka, kreslí se přes chodidlo
  var BOOT = '<g class="av-boot"><path d="M24.6 65.6h6.4v5.4c2.4.2 4.3 1.5 4.3 3.6v.4c0 .7-.5 1.1-1.2 1.1h-8.6c-.6 0-.9-.4-.9-1Z"/>' +
    '<rect x="23.8" y="63.4" width="8" height="3.6" rx="1.8"/></g>';
  var BOOT_R = BOOT.replace('class="av-boot"', 'class="av-boot" transform="translate(10 0)"');
  // flip/tilt/squash/react = skupiny uvnitř SVG (kreslí se jako vektor, zůstane ostrá)
  var SVG =
    '<svg viewBox="0 0 64 80" aria-hidden="true" focusable="false"><g class="av-flip"><g class="av-tilt"><g class="av-squash">' +
      '<ellipse class="av-shadow" cx="32" cy="76.6" rx="13" ry="2.2"/>' +
      '<g class="av-react">' +
        '<g class="av-leg av-leg-l"><path d="M27 56v16"/><ellipse cx="28.6" cy="73.6" rx="4.4" ry="2.5"/>' + BOOT + '</g>' +
        '<g class="av-leg av-leg-r"><path d="M37 56v16"/><ellipse cx="38.6" cy="73.6" rx="4.4" ry="2.5"/>' + BOOT_R + '</g>' +
        '<g class="av-bob">' +
          '<g class="av-crown"><path d="M23.5 25 22 12.5l5.5 5L32 9l4.5 8.5 5.5-5L40.5 25Z"/>' +
            '<circle cx="22" cy="11.5" r="2"/><circle cx="32" cy="8" r="2"/><circle cx="42" cy="11.5" r="2"/></g>' +
          '<path class="av-body" d="M32 63C15 51.5 8 41.5 8 32.5 8 24.5 13.8 19 20.8 19c4.8 0 8.6 2.6 11.2 6.6C34.6 21.6 38.4 19 43.2 19 50.2 19 56 24.5 56 32.5 56 41.5 49 51.5 32 63Z"/>' +
          '<g class="av-arm av-arm-l"><path d="M11.5 40 5.5 48"/><circle cx="4.8" cy="49" r="2.7"/></g>' +
          '<g class="av-arm av-arm-r"><path d="M52.5 40l6 8"/><circle cx="59.2" cy="49" r="2.7"/></g>' +
          '<g class="av-eyes">' +
            '<ellipse class="av-eye" cx="25" cy="35" rx="4.3" ry="5"/><ellipse class="av-eye" cx="39" cy="35" rx="4.3" ry="5"/>' +
            '<g class="av-pupils"><circle cx="25.4" cy="35.6" r="2.4"/><circle cx="39.4" cy="35.6" r="2.4"/></g>' +
          '</g>' +
          '<g class="av-happy"><path d="M21 37q4-6 8 0"/><path d="M35 37q4-6 8 0"/></g>' +
          '<ellipse class="av-cheek" cx="18.8" cy="43" rx="3" ry="1.8"/><ellipse class="av-cheek" cx="45.2" cy="43" rx="3" ry="1.8"/>' +
          '<path class="av-mouth" d="M28.5 44.5q3.5 3.6 7 0"/>' +
          '<path class="av-mouth-open" d="M28 43.2h8q-.6 5.4-4 5.4t-4-5.4Z"/>' +
        '</g>' +
      '</g>' +
    '</g></g></g></svg>';

  // návštěvník: kulatý, oranžový, s klíčkem na hlavě (stejná mřížka 64×80, chodidla na 76)
  var SVG_YOU =
    '<svg viewBox="0 0 64 80" aria-hidden="true" focusable="false"><g class="yo-flip"><g class="yo-squash">' +
      '<ellipse class="av-shadow" cx="32" cy="76.6" rx="12" ry="2.1"/>' +
      '<g class="yo-dust"><circle cx="13" cy="74" r="3.6"/><circle cx="51" cy="74" r="3.6"/><circle cx="6" cy="71" r="2.3"/><circle cx="58" cy="71" r="2.3"/></g>' +
      '<g class="av-leg yo-leg-l"><path d="M27 58v14"/><ellipse cx="28.6" cy="73.6" rx="4.4" ry="2.5"/>' + BOOT + '</g>' +
      '<g class="av-leg yo-leg-r"><path d="M37 58v14"/><ellipse cx="38.6" cy="73.6" rx="4.4" ry="2.5"/>' + BOOT_R + '</g>' +
      '<g class="yo-bob">' +
        '<g class="yo-sprout"><path d="M32 27c0-4 .5-7 2-9"/><path d="M34 18c-1-4 2-7 7-7 0 4-3 7-7 7Z"/><path d="M33.5 19c-3-.5-6-3-5.5-6.5 3 .2 5.6 2.6 5.5 6.5Z"/></g>' +
        '<circle class="yo-body" cx="32" cy="44" r="18.5"/>' +
        '<g class="av-arm yo-arm-l"><path d="M14.5 46 9 53"/><circle cx="8.3" cy="54" r="2.6"/></g>' +
        '<g class="av-arm yo-arm-r"><path d="M49.5 46l5.5 7"/><circle cx="55.7" cy="54" r="2.6"/></g>' +
        '<g class="yo-eyes"><ellipse class="av-eye" cx="25.5" cy="41" rx="4" ry="4.7"/><ellipse class="av-eye" cx="38.5" cy="41" rx="4" ry="4.7"/>' +
          '<g class="yo-pupils"><circle cx="25.9" cy="41.6" r="2.3"/><circle cx="38.9" cy="41.6" r="2.3"/></g></g>' +
        '<ellipse class="av-cheek" cx="20" cy="49" rx="2.8" ry="1.7"/><ellipse class="av-cheek" cx="44" cy="49" rx="2.8" ry="1.7"/>' +
        '<path class="yo-mouth" d="M28.8 50q3.2 3.2 6.4 0"/>' +
        '<ellipse class="yo-mouth-o" cx="32" cy="51.5" rx="2.2" ry="2.8"/>' +
      '</g>' +
    '</g></g></svg>';

  var CSS = [
    // --av-line obrys komiksové bubliny, --av-pop její tvrdý stín
    ".av-root { --av-body: #2a018a; --av-ink: #0c0d16; --av-mouth: #fff; --av-crown: #ffbf1f; --av-crown-line: #d98a00; --av-cheek: #ff5fa8;",
    "  --av-line: #0c0d16; --av-paper: #fff; --av-pop: #0c0d16; --yo-body: #ff7a45; --yo-leaf: #3ddc84; --yo-leaf-line: #1f9d57; --yo-dust: #bdb9cc; }",
    "@media (prefers-color-scheme: dark) { .av-root { --av-body: #b899ff; --av-mouth: #0e0c16; --av-pop: #b899ff; --yo-body: #ff9a62; --yo-dust: #4a4560; } }",
    ".av { position: fixed; left: 0; top: 0; z-index: 21; padding: 0; margin: 0; border: 0; background: none; cursor: grab; touch-action: none; -webkit-tap-highlight-color: transparent; -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; }",
    ".av:focus-visible { outline: 2px solid var(--accent, #2a018a); outline-offset: 3px; border-radius: 14px; }",
    ".av svg { display: block; width: 100%; height: 100%; overflow: visible; }",
    ".av-flip { transform-origin: 32px 40px; }",
    ".av-tilt { transform-origin: 32px 8px; transition: transform .15s; }",
    ".av-squash, .av-react { transform-origin: 32px 76px; }",
    ".av-squash { transition: transform .14s; }",
    ".av-shadow { fill: var(--av-ink); opacity: .16; transition: opacity .2s; }",
    ".av-body, .av-leg ellipse, .av-arm circle { fill: var(--av-body); }",
    ".av-leg path, .av-arm path { stroke: var(--av-body); stroke-width: 3.4; stroke-linecap: round; fill: none; }",
    ".av-crown path { fill: var(--av-crown); stroke: var(--av-crown-line); stroke-width: 1.2; stroke-linejoin: round; }",
    ".av-crown circle { fill: var(--av-crown); stroke: var(--av-crown-line); stroke-width: 1; }",
    ".av-eye { fill: #fff; }",
    ".av-pupils { fill: var(--av-ink); }",
    ".av-cheek { fill: var(--av-cheek); opacity: .55; transition: opacity .15s; }",
    ".av-mouth { fill: none; stroke: var(--av-mouth); stroke-width: 2.2; stroke-linecap: round; }",
    ".av-happy path { fill: none; stroke: var(--av-mouth); stroke-width: 2.6; stroke-linecap: round; }",
    ".av-mouth-open { fill: #3b0a2a; stroke: var(--av-mouth); stroke-width: 1.4; stroke-linejoin: round; transform-origin: 32px 43.5px; }",
    ".av-happy, .av-mouth-open { opacity: 0; }",
    // pivoty končetin (jednotky viewBoxu)
    ".av-leg-l { transform-origin: 27px 56px; } .av-leg-r { transform-origin: 37px 56px; }",
    ".av-arm-l { transform-origin: 11.5px 40px; } .av-arm-r { transform-origin: 52.5px 40px; }",
    ".av-crown { transform-origin: 32px 25px; transform: rotate(-7deg); }",
    ".av-eyes { transform-origin: 32px 35px; transition: transform .07s; }",
    ".av-pupils { transition: transform .12s; }",
    ".av-leg, .av-arm { transition: transform .18s; }",
    // chůze
    ".av.walk .av-leg-l { animation: av-step .46s ease-in-out infinite alternate; }",
    ".av.walk .av-leg-r { animation: av-step .46s ease-in-out infinite alternate-reverse; }",
    ".av.walk .av-arm-l { animation: av-swing .46s ease-in-out infinite alternate-reverse; }",
    ".av.walk .av-arm-r { animation: av-swing .46s ease-in-out infinite alternate; }",
    ".av.walk .av-bob { animation: av-bob .23s ease-in-out infinite alternate; }",
    "@keyframes av-step { from { transform: rotate(-26deg); } to { transform: rotate(26deg); } }",
    "@keyframes av-swing { from { transform: rotate(-22deg); } to { transform: rotate(22deg); } }",
    "@keyframes av-bob { from { transform: translateY(0); } to { transform: translateY(-1.8px); } }",
    // skok, pád, držení
    ".av.air .av-leg-l { transform: rotate(-20deg); } .av.air .av-leg-r { transform: rotate(16deg); }",
    ".av.air .av-arm-l, .av.drag .av-arm-l { transform: rotate(75deg); }",
    ".av.air .av-arm-r, .av.drag .av-arm-r { transform: rotate(-75deg); }",
    ".av.air .av-shadow, .av.drag .av-shadow { opacity: 0; }",
    ".av.drag { cursor: grabbing; }",
    ".av.drag .av-leg-l { animation: av-kick .2s ease-in-out infinite alternate; }",
    ".av.drag .av-leg-r { animation: av-kick .2s ease-in-out infinite alternate-reverse; }",
    "@keyframes av-kick { from { transform: rotate(-14deg); } to { transform: rotate(14deg); } }",
    ".av.crouch .av-squash { transform: scale(1.1, .84); }",
    ".av.land .av-squash { animation: av-land .26s ease-out; }",
    "@keyframes av-land { 0% { transform: scale(1.16, .8); } 60% { transform: scale(.95, 1.06); } 100% { transform: none; } }",
    // mávání, mrkání
    ".av.wave .av-arm-r { animation: av-wave .3s ease-in-out infinite alternate; }",
    "@keyframes av-wave { from { transform: rotate(-55deg); } to { transform: rotate(-105deg); } }",
    ".av.blink .av-eyes { transform: scaleY(.1); }",
    // reakce na dotyk: radost (očka ^^, otevřená pusa, ruce nahoru) + jeden z pohybů
    ".av.happy .av-eyes, .av.happy .av-mouth { opacity: 0; }",
    ".av.happy .av-happy, .av.happy .av-mouth-open { opacity: 1; }",
    ".av.happy .av-cheek { opacity: .95; }",
    ".av.happy .av-arm-l { animation: av-cheer-l .22s ease-in-out infinite alternate; }",
    ".av.happy .av-arm-r { animation: av-cheer-r .22s ease-in-out infinite alternate; }",
    "@keyframes av-cheer-l { from { transform: rotate(55deg); } to { transform: rotate(105deg); } }",
    "@keyframes av-cheer-r { from { transform: rotate(-55deg); } to { transform: rotate(-105deg); } }",
    ".av.talk .av-mouth-open { animation: av-talk .11s ease-in-out infinite alternate; }",
    "@keyframes av-talk { from { transform: scale(1, .45); } to { transform: scale(1, 1.1); } }",
    ".av.r-shake .av-react { animation: av-shake .62s ease-in-out; }",
    "@keyframes av-shake { 0%, 100% { transform: none; } 12% { transform: translateX(-3px) rotate(-10deg); } 26% { transform: translateX(3px) rotate(9deg); }" +
      " 40% { transform: translateX(-3px) rotate(-8deg); } 54% { transform: translateX(2px) rotate(6deg); } 68% { transform: translateX(-2px) rotate(-4deg); } 82% { transform: translateX(1px) rotate(2deg); } }",
    ".av.r-squish .av-react { animation: av-squish .7s ease-out; }",
    "@keyframes av-squish { 0% { transform: none; } 18% { transform: scale(1.28, .68); } 40% { transform: scale(.84, 1.22); } 60% { transform: scale(1.1, .9); } 80% { transform: scale(.97, 1.04); } 100% { transform: none; } }",
    ".av.r-spin .av-react { animation: av-spin .56s ease-in-out; transform-origin: 32px 40px; }",
    "@keyframes av-spin { 0% { transform: none; } 25% { transform: scale(0.05, 1.04); } 50% { transform: scale(-1, 1); } 75% { transform: scale(-0.05, 1.04); } 100% { transform: none; } }",
    // bublina „Coceš?“: komiks s obrysem a tvrdým stínem, ocásek míří na postavičku
    ".av-tip { position: fixed; left: 0; top: 0; z-index: 26; padding: .3rem .95rem .38rem; border: 2.5px solid var(--av-line); border-radius: 22px; background: var(--av-paper); color: #0c0d16;" +
      " filter: drop-shadow(3px 3px 0 var(--av-pop)); font-size: 1.3rem; font-weight: 800; line-height: 1.2; white-space: normal; max-width: min(250px, 72vw); text-wrap: balance; pointer-events: none; rotate: -4deg;" +
      " transform-origin: var(--tail, 12px) 100%; animation: av-in .4s cubic-bezier(.3, 1.7, .55, 1) both; }",
    ".av-tip[hidden] { display: none; }",
    ".av-tip.tail::before, .av-tip.tail::after { content: ''; position: absolute; }",
    ".av-tip.tail::before { left: var(--tail, 8px); bottom: -15px; width: 24px; height: 15px; background: var(--av-line); clip-path: polygon(25% 0, 100% 0, 0 100%); }",
    ".av-tip.tail::after { left: calc(var(--tail, 8px) + 3.5px); bottom: -10.5px; width: 17px; height: 11.5px; background: var(--av-paper); clip-path: polygon(35.3% 0, 100% 0, 0 100%); }",
    // bublina vlevo od postavičky: ocásek zrcadlově (špička vpravo dole míří na postavičku)
    ".av-tip.left { rotate: 4deg; }",
    ".av-tip.left.tail::before { left: calc(var(--tail, 8px) - 24px); clip-path: polygon(0 0, 75% 0, 100% 100%); }",
    ".av-tip.left.tail::after { left: calc(var(--tail, 8px) - 20.5px); clip-path: polygon(0 0, 64.7% 0, 100% 100%); }",
    // bublina návštěvníka s volbami: tvrdý stín v jeho barvě
    ".av-you-say { filter: drop-shadow(3px 3px 0 var(--yo-body)); font-size: .95rem; font-weight: 700; padding: .5rem .55rem .55rem; pointer-events: auto; white-space: normal; max-width: none; z-index: 27; }",
    ".av-choices { display: flex; flex-direction: column; gap: 6px; }",
    ".av-choices button { font: inherit; font-size: .9rem; font-weight: 700; text-align: left; padding: .32rem .8rem; border: 2px solid var(--av-line); border-radius: 999px; background: #fff; color: #2a018a; cursor: pointer; white-space: nowrap; touch-action: manipulation; -webkit-tap-highlight-color: transparent; transition: transform .1s, background .1s; }",
    ".av-choices button:hover, .av-choices button:focus-visible { background: #ffe9dc; transform: translate(-1px, -1px); outline: none; }",
    ".av-choices button.picked { background: var(--yo-body); color: #0c0d16; }",
    "@media (pointer: coarse) { .av-choices { gap: 7px; } .av-choices button { padding: .5rem .9rem; } .av-choices button:hover { transform: none; } }",
    // návštěvník
    ".av-you { position: fixed; left: 0; top: 0; z-index: 20; pointer-events: none; --av-body: var(--yo-body); }",
    ".av-you[hidden] { display: none; }",
    ".av-you svg { display: block; width: 100%; height: 100%; overflow: visible; }",
    ".yo-flip { transform-origin: 32px 40px; } .yo-squash { transform-origin: 32px 76px; }",
    ".yo-body { fill: var(--yo-body); }",
    ".yo-sprout path:first-child { fill: none; stroke: var(--yo-leaf-line); stroke-width: 1.8; stroke-linecap: round; }",
    ".yo-sprout path + path { fill: var(--yo-leaf); stroke: var(--yo-leaf-line); stroke-width: 1; }",
    ".yo-pupils { fill: var(--av-ink); transition: transform .12s; }",
    ".yo-mouth { fill: none; stroke: var(--av-ink); stroke-width: 2.2; stroke-linecap: round; }",
    ".yo-mouth-o { fill: #3b0a2a; opacity: 0; }",
    ".yo-dust { fill: var(--yo-dust); opacity: 0; transform-origin: 32px 74px; }",
    ".yo-leg-l { transform-origin: 27px 58px; } .yo-leg-r { transform-origin: 37px 58px; }",
    ".yo-arm-l { transform-origin: 14.5px 46px; } .yo-arm-r { transform-origin: 49.5px 46px; }",
    ".yo-eyes { transform-origin: 32px 41px; transition: transform .07s; }",
    ".av-you.blink .yo-eyes { transform: scaleY(.1); }",
    ".av-you.fall .av-shadow { opacity: 0; }",
    ".av-you.fall .yo-mouth { opacity: 0; } .av-you.fall .yo-mouth-o { opacity: 1; }",
    ".av-you.fall .yo-arm-l { animation: av-cheer-l .16s ease-in-out infinite alternate; }",
    ".av-you.fall .yo-arm-r { animation: av-cheer-r .16s ease-in-out infinite alternate; }",
    ".av-you.fall .yo-leg-l { animation: av-kick .14s ease-in-out infinite alternate; }",
    ".av-you.fall .yo-leg-r { animation: av-kick .14s ease-in-out infinite alternate-reverse; }",
    ".av-you.stand .yo-bob { animation: yo-breathe 1.4s ease-in-out infinite alternate; transform-origin: 32px 62px; }",
    "@keyframes yo-breathe { from { transform: none; } to { transform: scale(1.025, .975); } }",
    ".av-you.land .yo-squash { animation: av-land .3s ease-out; }",
    ".av-you.land .yo-dust { animation: yo-dust .5s ease-out; }",
    "@keyframes yo-dust { from { opacity: .8; transform: scale(.5); } to { opacity: 0; transform: scale(1.35); } }",
    ".av-you.hop .yo-squash { animation: yo-hop .4s ease-out; }",
    "@keyframes yo-hop { 0% { transform: none; } 30% { transform: translateY(-9px) scale(.95, 1.06); } 60% { transform: none; } 75% { transform: scale(1.1, .9); } 100% { transform: none; } }",
    // sněhule: Klement červené, návštěvník zelené, obě s kožešinkou
    ".av-root { --boot: #e8384f; --boot-line: #a5122a; } .av-you { --boot: #19b36b; --boot-line: #0b7344; }",
    ".av-boot { display: none; } .av-root.xmas .av-boot { display: inline; } .av-root.xmas .av-leg ellipse { display: none; }",
    ".av-boot path { fill: var(--boot); stroke: var(--boot-line); stroke-width: .8; stroke-linejoin: round; }",
    ".av-boot rect { fill: #fff; stroke: #d6d1e6; stroke-width: .6; }",
    // běh, ruka v ruce (dlaně se potkají, viz HAND_K a HAND_Y), ukazování
    ".av.run.walk .av-leg-l, .av.run.walk .av-leg-r, .av.run.walk .av-arm-l, .av.run.walk .av-arm-r { animation-duration: .26s; }",
    ".av.run.walk .av-bob { animation-duration: .13s; }",
    ".av.hold .av-arm-l { animation: none !important; transform: rotate(-20deg) !important; }",
    ".av.point .av-arm-r { animation: none !important; transform: rotate(-62deg) !important; }",
    // návštěvník v pohybu (za ruku nebo za Klementem)
    ".av-you.walk .yo-leg-l { animation: av-step .46s ease-in-out infinite alternate; }",
    ".av-you.walk .yo-leg-r { animation: av-step .46s ease-in-out infinite alternate-reverse; }",
    ".av-you.walk .yo-arm-l { animation: av-swing .46s ease-in-out infinite alternate-reverse; }",
    ".av-you.walk .yo-arm-r { animation: av-swing .46s ease-in-out infinite alternate; }",
    ".av-you.walk .yo-bob { animation: av-bob .23s ease-in-out infinite alternate; }",
    ".av-you.run.walk .yo-leg-l, .av-you.run.walk .yo-leg-r, .av-you.run.walk .yo-arm-l, .av-you.run.walk .yo-arm-r { animation-duration: .26s; }",
    ".av-you.run.walk .yo-bob { animation-duration: .13s; }",
    ".av-you.air .yo-leg-l { transform: rotate(-20deg); } .av-you.air .yo-leg-r { transform: rotate(16deg); }",
    ".av-you.air .yo-arm-l { transform: rotate(75deg); } .av-you.air .yo-arm-r { transform: rotate(-75deg); }",
    ".av-you.air .av-shadow { opacity: 0; }",
    ".av-you.hold .yo-arm-r { animation: none !important; transform: rotate(-41deg) !important; }",
    // údiv: velké oči, pusa do O, ruce nahoru a poskok; zvědavost: nakloní hlavu a dá ruku k bradě
    ".av.wow .av-eyes { transform: scale(1.28); }",
    ".av.wow .av-mouth { opacity: 0; } .av.wow .av-mouth-open { opacity: 1; }",
    ".av.wow .av-arm-l { animation: none; transform: rotate(72deg); } .av.wow .av-arm-r { animation: none; transform: rotate(-72deg); }",
    ".av.wow .av-react { animation: av-wow .55s ease-out; }",
    "@keyframes av-wow { 30% { transform: translateY(-9px) scale(1.06); } 60% { transform: scale(.96, 1.04); } }",
    ".av.curious .av-react { animation: av-curious 1.3s ease-in-out; }",
    "@keyframes av-curious { 20%, 72% { transform: rotate(-12deg); } 46% { transform: rotate(-8deg) translateY(-2px); } }",
    ".av.curious .av-arm-r { animation: none; transform: rotate(-118deg); }",
    // „A jéje“: ruce za hlavu, přimhouřené oči, pusa do O, kroutí hlavou
    ".av.oops .av-arm-l { animation: none; transform: rotate(140deg); } .av.oops .av-arm-r { animation: none; transform: rotate(-140deg); }",
    ".av.oops .av-eyes { transform: scaleY(.45); }",
    ".av.oops .av-mouth { opacity: 0; } .av.oops .av-mouth-open { opacity: 1; transform: scale(.75); }",
    ".av.oops .av-react { animation: av-oops .9s ease-in-out; }",
    "@keyframes av-oops { 15%, 55% { transform: rotate(-7deg); } 35%, 75% { transform: rotate(7deg); } }",
    // návštěvníka jde vzít myší nebo prstem a přenést; klik = jeho bublina s tím, co se naučil
    ".av-you.stand { pointer-events: auto; cursor: grab; touch-action: none; -webkit-tap-highlight-color: transparent; -webkit-user-select: none; user-select: none; }",
    ".av-you.drag { pointer-events: auto; cursor: grabbing; }",
    ".av-you.drag .av-shadow { opacity: 0; } .av-you.drag .yo-mouth { opacity: 0; } .av-you.drag .yo-mouth-o { opacity: 1; }",
    ".av-you.drag .yo-arm-l { transform: rotate(75deg); } .av-you.drag .yo-arm-r { transform: rotate(-75deg); }",
    ".av-you.drag .yo-leg-l { animation: av-kick .14s ease-in-out infinite alternate; } .av-you.drag .yo-leg-r { animation: av-kick .14s ease-in-out infinite alternate-reverse; }",
    ".av-you-say.mem { max-width: min(280px, 82vw); }",
    ".av-mem-h { margin: 0 .2rem .35rem; font-weight: 800; }",
    ".av-mem-h:empty, .av-mem-x:empty { display: none; }",
    ".av-mem-x { margin: .35rem .2rem 0; font-size: .85rem; font-weight: 600; }",
    ".av-mem-x small { display: block; opacity: .7; font-weight: 600; }",
    ".av-mem-x ul { margin: .15rem 0 0; padding-left: 1.1em; } .av-mem-x b { display: block; margin-top: .3rem; font-weight: 800; }",
    ".av-you-say.mem .av-choices button { white-space: normal; }",
    "@keyframes av-in { from { opacity: 0; transform: scale(.2); } 60% { opacity: 1; } to { opacity: 1; transform: none; } }",
    ".av-root.scan * { pointer-events: none !important; }",
    "@media print { .av-root { display: none !important; } }",
    // koulování a stavění: nabrat (scoop), hodit (throw), plácat (pat), nést nad hlavou (carry), zásah (hit)
    ".av.scoop .av-squash, .av-you.scoop .yo-squash { transform: scale(1.08, .86); }",
    ".av.scoop .av-arm-l, .av-you.scoop .yo-arm-l { animation: none; transform: rotate(-38deg); }",
    ".av.scoop .av-arm-r, .av-you.scoop .yo-arm-r { animation: none; transform: rotate(38deg); }",
    ".av.throw .av-arm-r, .av-you.throw .yo-arm-r { animation: av-throw .42s ease-in-out; }",
    "@keyframes av-throw { 40% { transform: rotate(-165deg); } 75% { transform: rotate(-55deg); } }",
    ".av.pat .av-arm-r, .av-you.pat .yo-arm-r { animation: av-pat .26s ease-in-out infinite alternate; }",
    ".av.pat .av-arm-l, .av-you.pat .yo-arm-l { animation: av-pat-l .26s ease-in-out infinite alternate-reverse; }",
    "@keyframes av-pat { from { transform: rotate(-15deg); } to { transform: rotate(-95deg); } }",
    "@keyframes av-pat-l { from { transform: rotate(15deg); } to { transform: rotate(95deg); } }",
    ".av.carry .av-arm-l, .av-you.carry .yo-arm-l { animation: none !important; transform: rotate(150deg) !important; }",
    ".av.carry .av-arm-r, .av-you.carry .yo-arm-r { animation: none !important; transform: rotate(-150deg) !important; }",
    ".av-you.hit .yo-squash { animation: av-land .3s ease-out; } .av-you.hit .yo-mouth { opacity: 0; } .av-you.hit .yo-mouth-o { opacity: 1; }",
    ".av-ball { position: fixed; left: 0; top: 0; z-index: 22; border-radius: 50%; pointer-events: none;" +
      " background: radial-gradient(circle at 35% 30%, #fff 0 38%, #e6e9f7 72%, #c7cbe4); box-shadow: 0 1px 2px rgba(20, 0, 60, .25); }",
    ".av-ball::after { content: ''; position: absolute; left: 58%; top: 52%; width: 20%; height: 20%; border-radius: 50%; background: rgba(150, 155, 190, .45); }",
    // sněhulák: stojí na hraně krabice pod postavičkami, části naskakují při stavění
    ".av-snowman { position: fixed; left: 0; top: 0; z-index: 19; pointer-events: none; }",
    ".av-snowman svg { display: block; width: 100%; height: 100%; overflow: visible; }",
    ".av-snowman g { opacity: 0; transform-box: fill-box; transform-origin: 50% 100%; }",
    ".av-snowman g.on { opacity: 1; animation: sm-pop .38s cubic-bezier(.3, 1.6, .5, 1); }",
    ".av-snowman.done g { opacity: 1; animation: none; }",
    "@keyframes sm-pop { from { transform: scale(.2); } }",
    ".sm-ball circle { fill: #fbfcff; stroke: #c3c7e0; stroke-width: 1; }",
    ".sm-arms path { fill: none; stroke: #7a4a22; stroke-width: 1.8; stroke-linecap: round; }",
    ".sm-btn circle, .sm-eyes circle { fill: #1b1626; }",
    ".sm-scarf path { fill: var(--av-body); }",
    ".sm-nose path { fill: #ff8a1f; stroke: #d9600a; stroke-width: .5; stroke-linejoin: round; }",
    ".sm-crown path { fill: var(--av-crown); stroke: var(--av-crown-line); stroke-width: .8; stroke-linejoin: round; }",
    // živý sněhulák (po postavení): pohupuje se, mrká, mává, poskakuje a mluví; klik = replika
    ".av-snowman g.on g { opacity: 1; }",
    ".sm-mouth circle, .sm-mouth-o ellipse { fill: #1b1626; }",
    ".av-snowman g.sm-mouth-o, .av-snowman.done g.sm-mouth-o { opacity: 0; }",
    ".av-snowman.talk g.sm-mouth { opacity: 0; }",
    ".av-snowman.talk g.sm-mouth-o { animation: sm-talk .22s steps(1) infinite; }",
    "@keyframes sm-talk { 0% { opacity: 1; } 50% { opacity: 0; } }",
    ".av-snowman.alive svg { transform-origin: 50% 100%; animation: sm-sway 3.2s ease-in-out infinite; pointer-events: auto; cursor: pointer; -webkit-tap-highlight-color: transparent; }",
    "@keyframes sm-sway { 0%, 100% { transform: rotate(-2.5deg); } 50% { transform: rotate(2.5deg); } }",
    ".av-snowman.hop { animation: sm-hop .5s cubic-bezier(.3, .7, .4, 1); }",
    "@keyframes sm-hop { 0%, 100% { translate: 0 0; } 18% { translate: 0 2px; } 50% { translate: 0 -14px; } 82% { translate: 0 1px; } }",
    ".av-snowman g.sm-eyes { transform-origin: 50% 50%; transition: transform .07s; }",
    ".av-snowman.blink g.sm-eyes { transform: scaleY(.15); }",
    ".av-snowman g.sm-arm-l { transform-origin: 100% 100%; } .av-snowman g.sm-arm-r { transform-origin: 0 100%; }",
    ".av-snowman.alive.talk g.sm-arm-l, .av-snowman.alive.wave g.sm-arm-l { animation: sm-wave-l .3s ease-in-out infinite alternate; }",
    ".av-snowman.alive.talk g.sm-arm-r, .av-snowman.alive.wave g.sm-arm-r { animation: sm-wave-r .3s ease-in-out infinite alternate; }",
    "@keyframes sm-wave-l { from { transform: rotate(8deg); } to { transform: rotate(-22deg); } }",
    "@keyframes sm-wave-r { from { transform: rotate(-8deg); } to { transform: rotate(22deg); } }",
    // živý sněhulák stojí před postavičkami (ať ho Klement nezakryje) a jeho bublina je nad Klementovou
    ".av-snowman.alive { z-index: 22; }",
    ".av-sm-say { filter: drop-shadow(3px 3px 0 #8cc6ff); font-size: 1.1rem; z-index: 27; }",
    // koule do monitoru: míří na návštěvníka (přimhouří oči, kouká z obrazovky ven), koule letí k oknu
    // (nad bublinami) a rozplácne se o sklo: vrstva nad postavičkami, pod bublinami
    ".av.aim .av-eyes { transform: scaleY(.55); }",
    ".av.aim .av-tilt { transform: rotate(-6deg); }",
    ".av.aim .av-cheek { opacity: .95; }",
    ".av-ball.near { z-index: 28; box-shadow: 0 6px 14px rgba(20, 0, 60, .28); }",
    ".av-glass { position: fixed; left: 0; top: 0; width: 100%; height: 100%; z-index: 25; pointer-events: none; overflow: hidden; }",
    // na bílé stránce výraznější okraj a stín, ať je sníh vidět; v tmavém režimu jemnější
    ".av-splat { position: absolute; left: 0; top: 0; filter: drop-shadow(0 3px 6px rgba(30, 20, 80, .4)); }",
    ".sp-edge { stop-color: #a9b4df; } .sp-halo { fill: rgba(150, 165, 222, .42); }",
    "@media (prefers-color-scheme: dark) { .av-splat { filter: drop-shadow(0 2px 4px rgba(30, 20, 80, .3)); } .sp-edge { stop-color: #c5cdea; } .sp-halo { fill: rgba(205, 214, 242, .5); } }",
    ".av-splat svg { display: block; width: 100%; height: 100%; overflow: visible; }",
    // středy SVG jsou v 0 0 (viewBox kolem nuly): rozplácnutí i kapky rostou od místa dopadu
    ".sp-in, .sp-drop { transform-box: view-box; transform-origin: 0 0; }",
    ".sp-in { animation: sp-hit .42s cubic-bezier(.2, 1.5, .45, 1) both; }",
    "@keyframes sp-hit { 0% { transform: scale(.3); } 40% { transform: scale(1.14, .9); } 70% { transform: scale(.96, 1.04); } 100% { transform: none; } }",
    ".sp-drop { animation: sp-spray .34s ease-out both; }",
    "@keyframes sp-spray { from { transform: scale(.15); opacity: 0; } 30% { opacity: 1; } }",
    ".sp-hi { fill: #fff; opacity: .85; }",
    ".sp-speck { fill: #cdd4ec; }",
    ".sp-drip { stroke: #e6eaf7; stroke-linecap: round; } .sp-bead { fill: #f2f4fc; }",
    ".av-flash { position: absolute; left: 0; top: 0; width: 100%; height: 100%; animation: sp-flash .4s ease-out forwards; }",
    "@keyframes sp-flash { from { opacity: 1; } to { opacity: 0; } }",
    // rukavice návštěvníka (zelená jako jeho sněhule), stírá sklo
    ".av-mitt { position: absolute; left: 0; top: 0; --boot: #19b36b; --boot-line: #0b7344; filter: drop-shadow(0 3px 4px rgba(20, 0, 60, .3)); }",
    ".av-mitt svg { display: block; width: 100%; height: 100%; animation: av-in .3s cubic-bezier(.3, 1.7, .55, 1) both; }",
    ".av-mitt.off svg { animation: sp-flash .3s ease-out forwards; }",
    ".mt-hand, .mt-thumb { fill: var(--boot); stroke: var(--boot-line); stroke-width: 1.4; stroke-linejoin: round; }",
    ".mt-band { fill: none; stroke: #fff; stroke-width: 3; stroke-linecap: round; stroke-dasharray: .1 6; }",
    ".mt-cuff { fill: #fff; stroke: #d6d1e6; stroke-width: 1.2; }",
    "@media (prefers-reduced-motion: reduce) { .av *, .av-tip, .av-you *, .av-snowman, .av-snowman * { animation: none !important; transition: none !important; } }",
    "@media print { .av, .av-tip, .av-you { display: none !important; } }",
  ].join("\n");

  // ---- DOM ----
  var style = document.createElement("style");
  style.textContent = CSS;
  document.head.appendChild(style);

  var root = document.createElement("div");
  root.className = "av-root" + (XMAS ? " xmas" : "");
  root.innerHTML =
    '<div class="av-you" aria-hidden="true" hidden>' + SVG_YOU + "</div>" +
    '<button class="av" type="button" aria-label="Klement, maskot Indigo Studia">' + SVG + "</button>" +
    '<div class="av-tip tail" role="status" hidden></div>' +
    '<div class="av-tip av-sm-say tail" role="status" hidden></div>' +
    '<div class="av-tip av-you-say tail" role="group" aria-label="Co chcete?" hidden><p class="av-mem-h"></p><div class="av-choices"></div><div class="av-mem-x"></div></div>' +
    '<div class="av-glass" aria-hidden="true"></div>';
  document.body.appendChild(root);

  var btn = root.querySelector(".av");
  var flip = root.querySelector(".av-flip");
  var tilt = root.querySelector(".av-tilt");
  var pupils = root.querySelector(".av-pupils");
  var tip = root.querySelector(".av-tip");
  var smSay = root.querySelector(".av-sm-say");
  var youEl = root.querySelector(".av-you");
  var youFlip = root.querySelector(".yo-flip");
  var youPupils = root.querySelector(".yo-pupils");
  var youSay = root.querySelector(".av-you-say");
  var choices = root.querySelector(".av-choices");
  var memHead = root.querySelector(".av-mem-h");
  var memExtra = root.querySelector(".av-mem-x");
  var glass = root.querySelector(".av-glass");
  measure();

  // ---- stav ----
  var st = {
    x: -66, y: 0,          // levý horní roh postavičky v okně
    vx: 0, vy: 0,
    dir: 1,                // 1 = doprava, -1 = doleva
    mode: "idle",          // walk | idle | prep | air | drag
    ground: null,          // krabice pod nohama (null = spodní okraj okna)
    target: 0,             // cílový střed při chůzi
    speed: SPEED,
    until: 0,              // konec čekání / přípravy na skok
    jump: null,            // { vx, vy } po přípravě
    landables: [],         // krabice, na které může dopadnout
    extra: null,           // cíl doprovodu: dá se na něj doskočit, i když to není krabice
    free: false,           // smí z okna ven (odchod a příchod přes kraj)
    look: { x: 0, y: 0 },  // kam se dívá (−1…1)
    reactUntil: 0,         // do kdy reaguje na dotyk (nechodí)
    aim: false,            // míří koulí na návštěvníka: kouká z obrazovky ven
  };
  // návštěvník: none → fall (přiletí shora) → stand; hold = za ruku, trail = jde za Klementem
  var you = { state: "none", x: 0, y: 0, vy: 0, ground: null, landables: [], hist: [], spawnId: 0 };
  var motor = null;        // právě prováděný pohybový příkaz z vlákna
  var gotMotor = false, readySent = false;
  var t0 = performance.now(), now = t0;
  var pointer = { x: -1, y: -1, t: 0 };

  function vw() { return document.documentElement.clientWidth; }
  function floorY() { return innerHeight - FLOOR_GAP; }
  function feet() { return st.y + H * FOOT; }
  function cx() { return st.x + W / 2; }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function setMode(m) {
    st.mode = m;
    btn.classList.toggle("walk", m === "walk");
    btn.classList.toggle("air", m === "air");
    btn.classList.toggle("drag", m === "drag");
    btn.classList.toggle("crouch", m === "prep");
  }
  function pulse(cls, ms) {
    btn.classList.remove(cls);
    void btn.offsetWidth; // restart animace
    btn.classList.add(cls);
    clearTimeout(pulse[cls]);
    pulse[cls] = setTimeout(function () { btn.classList.remove(cls); }, ms);
  }

  // ---- krabice, po kterých jde chodit ----
  // viditelná horní hrana (rámeček, vlastní pozadí nebo stín), dost široká, v okně a nezakrytá
  function alpha(c) {
    if (!c || c === "transparent") return 0;
    var m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return 1;
    var p = m[1].split(/[\s,/]+/).filter(Boolean);
    return p.length > 3 ? parseFloat(p[3]) : 1;
  }
  // krabice s viditelnou horní hranou: rámeček, vlastní pozadí nebo stín
  function hasEdge(cs) {
    return (parseFloat(cs.borderTopWidth) >= 1 && cs.borderTopStyle !== "none" && alpha(cs.borderTopColor) > 0.05) ||
      alpha(cs.backgroundColor) > 0.05 || cs.boxShadow !== "none";
  }
  function findPlatforms() {
    var out = [], vh = innerHeight, w = vw();
    var all = document.body.getElementsByTagName("*");
    root.classList.add("scan");
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (root.contains(el) || el instanceof SVGElement) continue;
      var r = el.getBoundingClientRect();
      if (r.width < 110 || r.height < 26 || r.top < H + 24 || r.top > vh - 70 || r.left < -2 || r.right > w + 2) continue;
      var cs = getComputedStyle(el);
      if (cs.position === "fixed" || cs.visibility === "hidden" || parseFloat(cs.opacity) < 0.5) continue;
      if (!hasEdge(cs)) continue;
      var hit = document.elementFromPoint(r.left + r.width / 2, r.top + 3);
      if (!hit || !el.contains(hit)) continue;
      out.push(el);
    }
    root.classList.remove("scan");
    return out;
  }
  function rectOf(el) {
    if (!el || !el.isConnected) return null;
    var r = el.getBoundingClientRect();
    return r.width && r.height ? r : null;
  }

  // krabice v okně pro vlákno (stačí změřit jednou za chvíli)
  var platCache = { t: -1e9, els: [] }, lastEls = [];
  function platforms() {
    var t = performance.now();
    if (t - platCache.t > 700) platCache = { t: t, els: findPlatforms() };
    return platCache.els;
  }
  // hlášení těla vláknu: kde je Klement, na čem stojí, kde je návštěvník a kam se dá skočit
  function report() {
    var els = platforms(), g = rectOf(st.ground), w = vw(), list = [];
    lastEls = els;
    els.forEach(function (el, i) { var r = rectOf(el); if (r) list.push({ i: i, l: r.left, r: r.right, t: r.top }); });
    function idx(el) { if (!el) return -1; var i = els.indexOf(el); return i < 0 ? -2 : i; }
    return {
      c: cx(), feet: feet(), vw: w, vh: innerHeight, floor: floorY(), W: W,
      lo: g ? g.left + W / 2 + 4 : EDGE + W / 2, hi: g ? g.right - W / 2 - 4 : w - EDGE - W / 2,
      ground: idx(st.ground), gl: g ? g.left : 0, gr: g ? g.right : w,
      you: you.state, yc: you.x + YW / 2, yfeet: you.y + YH * FOOT, yground: idx(you.ground),
      gap: youGap(), plats: list,
    };
  }

  // ---- pohyb ----
  function fall(vx, vy) {
    st.ground = null;
    st.vx = vx; st.vy = vy;
    st.landables = findPlatforms();
    if (st.extra) st.landables.push(st.extra);
    setMode("air");
  }
  function land(el, y) {
    if (el) puffSnow(cx(), y);
    st.ground = el;
    st.y = y - H * FOOT;
    st.vx = st.vy = 0;
    st.extra = null;
    pulse("land", 260);
    setMode("idle");
    st.until = now + rand(300, 900);
  }
  // kam až smí dojít (na zemi zůstane v okně, pokud zrovna neodchází)
  function reach(x) { return !st.free && !st.ground ? clamp(x, EDGE + W / 2, vw() - EDGE - W / 2) : x; }
  function walkTo(target) {
    st.target = reach(target);
    st.dir = st.target > cx() ? 1 : -1;
    setMode("walk");
  }
  function jumpTo(el, r, x) {
    var lo = r.left + W / 2 + 6, hi = r.right - W / 2 - 6;
    var tx = x !== undefined ? x : clamp(clamp(cx(), lo, hi) + rand(-40, 40), lo, hi);
    var dx = tx - cx(), dy = r.top - feet();
    var T = clamp(0.42 + Math.abs(dy) / 1300 + Math.abs(dx) / 1400, 0.45, 0.9);
    st.jump = { vx: dx / T, vy: (dy - 0.5 * GRAVITY * T * T) / T };
    st.dir = dx >= 0 ? 1 : -1;
    st.until = now + 170;
    setMode("prep");
  }
  function setRun(on) { st.speed = on ? RUN : SPEED; btn.classList.toggle("run", on); }

  function update(dt) {
    var w = vw();
    if (st.mode === "drag") return;

    if (st.mode === "prep") {
      if (now >= st.until) { fall(st.jump.vx, st.jump.vy); }
      return;
    }

    if (st.mode === "air") {
      var oldFeet = feet();
      st.vy += GRAVITY * dt;
      st.x += st.vx * dt;
      st.y += st.vy * dt;
      if (!st.free) {
        if (st.x < 0) { st.x = 0; st.vx = Math.abs(st.vx) * 0.4; }
        if (st.x > w - W) { st.x = w - W; st.vx = -Math.abs(st.vx) * 0.4; }
      }
      if (Math.abs(st.vx) > 30) st.dir = st.vx > 0 ? 1 : -1;
      if (st.vy > 0) {
        var nf = feet(), c = cx(), er = st.extra && rectOf(st.extra);
        for (var i = 0; i < st.landables.length; i++) {
          var r = rectOf(st.landables[i]);
          // skok na cíl doprovodu: hrany nad cílem cestou dolů přeletí (jinak přistane o kartu výš)
          if (er && st.landables[i] !== st.extra && r && r.top < er.top - 2 && c > er.left && c < er.right) continue;
          if (r && c > r.left + 8 && c < r.right - 8 && oldFeet <= r.top + 1 && nf >= r.top && r.top > H * 0.6) {
            return land(st.landables[i], r.top);
          }
        }
        if (nf >= floorY()) return land(null, floorY());
      }
      return;
    }

    // stojí nebo jde: drží se hrany pod sebou
    var gy = floorY();
    if (st.ground) {
      var g = rectOf(st.ground);
      var c2 = cx();
      if (!g) return fall(0, 0);
      if (g.top > gy) { st.ground = null; }              // krabice odjela pod okno → je na zemi
      else if (g.top < H * 0.6) return fall(0, 0);        // krabice odjela nahoru → spadne
      else if (c2 < g.left + 6 || c2 > g.right - 6) return fall(st.dir * st.speed * 1.4, -160); // přešlápl okraj
      else gy = g.top;
    }
    st.y = gy - H * FOOT;
    if (!st.ground && !st.free) st.x = clamp(st.x, Math.min(st.x, EDGE), w - W - EDGE);

    if (now < st.reactUntil) {
      if (st.mode !== "idle") setMode("idle");
      return;
    }
    if (st.mode === "walk") {
      var d = st.target - cx();
      var step = st.speed * dt;
      if (Math.abs(d) <= step) { st.x += d; setMode("idle"); st.until = now; }
      else { st.dir = d > 0 ? 1 : -1; st.x += st.dir * step; }
    }
    drive();
  }

  // ---- příkazy z vlákna: pohyb ----
  // pohyb je vždycky jen jeden; hotový nahlásí vláknu (done), bez příkazu tělo nahlásí, že stojí (ready)
  function startMotor(m) {
    abortMotor();
    // čekání z předchozího příkazu (třeba dlouhé „stůj a poslouchej“) neplatí
    if (st.mode === "idle" || st.mode === "walk") st.until = Math.min(st.until, now);
    motor = { id: m.id, type: m.cmd, arg: m };
    gotMotor = true;
    readySent = false;
    if (reduce && m.cmd !== "idle") return still(m);
    if (m.cmd === "walk") {
      motor.x = m.x;
      if (st.mode === "idle" || st.mode === "walk") walkTo(m.x);
    } else if (m.cmd === "jump") {
      var el = lastEls[m.plat], r = rectOf(el);
      if (!r || st.mode === "air" || st.mode === "drag" || st.mode === "prep") return finish({ ok: false });
      var jd = (r.left + r.right) / 2 >= cx() ? 1 : -1;
      var jx = freeX(r, clamp(cx(), r.left + W / 2 + 6, r.right - W / 2 - 6) + rand(-40, 40), 0, 0, jd);
      if (jx === null) return finish({ ok: false });
      jumpTo(el, r, jx);
    } else if (m.cmd === "idle") {
      if (st.mode === "walk") setMode("idle");
      st.until = now + m.ms;
    } else if (m.cmd === "guide") startGuide(m);
    else if (m.cmd === "exit") startExit(m);
    else if (m.cmd === "enter") startEnter(m);
    else if (m.cmd === "build") choreo(build);
    else if (m.cmd === "snowfight") choreo(snowfight);
    else if (m.cmd === "screenball") choreo(screenball);
  }
  // bez pohybu (prefers-reduced-motion): jen výsledek, na místo se odscrolluje
  function still(m) {
    if (m.cmd === "guide") {
      var el = target(m.sel);
      if (el) el.scrollIntoView({ block: "center" });
      return finish({ ok: !!el });
    }
    if (m.cmd === "enter" && you.state === "none") placeYouStill();
    if (m.cmd === "snowfight" || m.cmd === "screenball") return finish({ ok: false });
    if (m.cmd === "build") {
      // bez pohybu: sněhulák stojí hned celý
      if (!plan) return finish({ ok: false });
      lastBuilt = makeMan(plan.el, plan.fx, plan.k, true);
      return finish({ ok: true, save: { key: domPath(plan.el), fx: plan.fx } });
    }
    finish({ ok: true, side: 1 });
  }
  function finish(res) {
    var m = motor;
    motor = null;
    if (m) reply(m.id, res);
  }
  function abortMotor() {
    if (!motor) return;
    var t = motor.type;
    motor = null;
    if (t === "guide" || t === "exit" || t === "enter") { st.extra = null; st.free = false; setRun(false); releaseYou(); }
    if (SHOWS[t]) endShow();
    if (st.mode === "walk") setMode("idle");
  }
  function ready() {
    if (readySent || !gotMotor || motor || st.mode !== "idle" || now < st.until || now < st.reactUntil) return;
    readySent = true;
    tell({ ev: "ready", body: report() });
  }
  // každý snímek, kdy stojí nebo jde po zemi či krabici
  function drive() {
    var resting = st.mode === "idle" && now >= st.until;
    if (!motor) { if (resting) ready(); return; }
    var t = motor.type;
    if (t === "guide") return guideStep();
    if (SHOWS[t]) return; // choreografie (níž) si pohyb řídí sama
    if (!resting) return;
    if (t === "idle" || t === "jump") return finish({ ok: true });
    // walk, exit, enter: dojít (i když cestou spadl z krabice)
    var tx = reach(motor.x);
    if (Math.abs(tx - cx()) > 2) return walkTo(tx);
    if (t === "walk") return finish({ ok: true });
    if (t === "enter") { st.free = false; setRun(false); releaseYou(); return finish({ ok: true }); }
    if (t === "exit") {
      if (!motor.off) motor.off = now;
      else if (now - motor.off > 300) finish({ side: motor.side });
    }
  }

  // ---- doprovod: doběhnout s návštěvníkem na místo ----
  function query(sel) {
    if (sel === "@snih") return snowEl;
    if (sel === "@stavba") return plan && plan.el;
    try { return document.querySelector(sel); } catch (e) { return null; }
  }
  // prvek k doběhnutí; prázdný (nulová výška) nahradí rodič
  function target(sel) {
    var el = query(sel);
    while (el && el !== document.body && !rectOf(el)) el = el.parentElement;
    return el && el !== document.body ? el : null;
  }
  // vlastní plynulý posun stránky (řízený časem snímků, takže sedí s během postaviček);
  // kolečko, prst nebo klávesa návštěvníka ho přeruší
  var scrollAnim = null;
  function scrollToY(y) {
    var from = scrollY, d = Math.abs(y - from);
    if (d < 24) return;
    if (reduce) return scrollTo(0, y);
    scrollAnim = { from: from, to: y, t0: now, dur: clamp(450 + d * 0.22, 500, 1500) };
  }
  function stepScroll() {
    if (!scrollAnim) return;
    var k = Math.min(1, (now - scrollAnim.t0) / scrollAnim.dur);
    var e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    scrollTo(0, scrollAnim.from + (scrollAnim.to - scrollAnim.from) * e);
    if (k >= 1) scrollAnim = null;
  }
  ["wheel", "touchstart", "keydown"].forEach(function (t) {
    addEventListener(t, function () { scrollAnim = null; }, { passive: true });
  });
  function maxScroll() { return (document.scrollingElement || document.documentElement).scrollHeight - innerHeight; }
  function trailGap() { return W * 0.6 + YW * 0.65; }
  // ovládací prvky stránky: postavičky se nad ně nestaví (zakryly by je a braly by jim kliky)
  // nad tyhle se postavičky nestaví (zakryly by je); když u cíle není volno, doprovod doběhne pod něj
  var CONTROLS = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, label, [contenteditable="true"], [role="button"]';
  function controlRects() {
    var out = [];
    Array.prototype.forEach.call(document.querySelectorAll(CONTROLS), function (el) {
      if (root.contains(el)) return;
      var r = el.getBoundingClientRect();
      if (r.width && r.height && r.bottom > 0 && r.top < innerHeight) out.push(r);
    });
    return out;
  }
  // místo na hraně r (střed x), kde postavičky nad hranou nic nezakryjí; prefer = kam by šel nejradši,
  // back/front = kolik místa potřebuje za zády a před sebou (návštěvník), d = odkud přibíhá
  function freeX(r, prefer, back, front, d) {
    var ctl = controlRects(), best = null;
    var lo = r.left + W / 2 + 6, hi = r.right - W / 2 - 6;
    for (var x = lo; x <= hi; x += 8) {
      var x0 = x - W / 2 - (d > 0 ? back : front), x1 = x + W / 2 + (d > 0 ? front : back);
      if (x0 < r.left - 4 || x1 > r.right + 4) continue;
      var hit = ctl.some(function (c) { return c.right > x0 && c.left < x1 && c.bottom > r.top - H * 0.92 && c.top < r.top - 1; });
      if (!hit && (best === null || Math.abs(x - prefer) < Math.abs(best - prefer))) best = x;
    }
    return best;
  }
  // kam na cíl doskočit: kousek od kraje, ze kterého přibíhá, s místem pro návštěvníka za zády
  // a tak, aby nic nezakryli; null = na téhle hraně takové místo není
  function landingX(r) {
    if (motor && motor.fx !== undefined) return r.left + motor.fx * r.width; // místo vybrané předem (stavba)
    var d = (r.left + r.right) / 2 >= cx() ? 1 : -1;
    var room = you.state === "hold" ? W * 0.76 + YW * 0.5 : you.state === "trail" ? trailGap() + YW * 0.5 : 0;
    return freeX(r, cx() + d * 40, room, 0, d);
  }
  // 1. vezme návštěvníka (za ruku, nebo ten jde za ním) a stránka sjede, aby byl cíl ve výšce ~40 %;
  //    mezitím běží směrem pod cíl. Daleko (přes víc než okno) nejdřív oba odběhnou krajem okna,
  //    stránka mezitím ujede a z kraje u cíle zase přiběhnou: ať je vidět, že opravdu někam jdou.
  // 2. doskočí na horní hranu cíle; 3. pustí ruku
  function startGuide(m) {
    var el = target(m.sel);
    if (!el) return finish({ ok: false });
    var r = el.getBoundingClientRect();
    motor.el = el;
    if (m.sel === "@stavba" && plan) motor.fx = plan.stand;
    motor.phase = "scroll";
    motor.t0 = now;
    motor.tries = 0;
    motor.still = 0;
    motor.lastY = scrollY;
    motor.want = clamp(scrollY + r.top - innerHeight * 0.42, 0, Math.max(0, maxScroll()));
    takeYou(m.hold);
    setRun(true);
    if (Math.abs(motor.want - scrollY) > innerHeight * 1.1) {
      motor.phase = "out";
      st.free = true;
      motor.x = cx() < vw() / 2 ? -W * 2 - trailGap() : vw() + W * 2 + trailGap();
      if (st.mode === "idle" || st.mode === "walk") walkTo(motor.x);
    } else scrollToY(motor.want);
  }
  function guideStep() {
    var r = rectOf(motor.el);
    if (!r && motor.phase !== "out" && motor.phase !== "travel") return guideEnd(false);
    if (motor.phase === "out") {
      if (st.mode !== "idle" || now < st.until) return;
      if (Math.abs(motor.x - cx()) > 2) return walkTo(motor.x);
      scrollToY(motor.want);
      motor.phase = "travel";
      motor.t0 = now;
      return;
    }
    if (motor.phase === "travel") {
      if (scrollAnim && now - motor.t0 < 2500) return;
      r = rectOf(motor.el);
      if (!r) return guideEnd(false);
      // z kraje okna blíž k cíli
      var side = (r.left + r.right) / 2 < vw() / 2 ? -1 : 1;
      st.ground = null;
      st.x = side < 0 ? -W * 1.5 : vw() + W * 0.5;
      st.y = floorY() - H * FOOT;
      st.dir = -side;
      you.hist = [];
      if (you.state === "trail") you.x = cx() - st.dir * trailGap() - YW / 2;
      else if (you.state === "hold") you.x = st.dir > 0 ? st.x + HAND_K * W - HAND_Y * YW : st.x + (1 - HAND_K) * W - (1 - HAND_Y) * YW;
      you.y = st.y + H * FOOT - YH * FOOT;
      motor.phase = "in";
      motor.x = side < 0 ? Math.max(vw() * 0.2, trailGap() + W) : Math.min(vw() * 0.8, vw() - trailGap() - W);
      walkTo(motor.x);
      return;
    }
    if (motor.phase === "in") {
      if (st.mode !== "idle" || now < st.until) return;
      if (Math.abs(motor.x - cx()) > 2) return walkTo(motor.x);
      st.free = false;
      motor.phase = "approach";
      return;
    }
    if (motor.phase === "scroll") {
      var y = scrollY;
      motor.still = Math.abs(y - motor.lastY) < 0.5 ? motor.still + 1 : 0;
      motor.lastY = y;
      var tx = landingX(r);
      if (tx === null) tx = (r.left + r.right) / 2;
      if (st.mode === "idle" && now >= st.until && Math.abs(tx - cx()) > 40) walkTo(tx);
      if ((!scrollAnim && motor.still > 3) || now - motor.t0 > 3200) motor.phase = "approach";
      return;
    }
    if (motor.phase === "approach") {
      if (st.mode === "idle" && now < st.until) return;
      if (st.ground === motor.el) {
        if (motor.fx !== undefined) {
          var sx2 = r.left + motor.fx * r.width;
          if (Math.abs(sx2 - cx()) > 4) { if (st.mode !== "walk") walkTo(sx2); return; }
        }
        setMode("idle"); motor.phase = "arrive"; motor.t0 = now; return;
      }
      if (motor.under || r.top > floorY() - 10 || r.top < H * 0.6 + 4) {
        // na hranu nejde doskočit (je u kraje okna): doběhne pod ni
        var fx = clamp((r.left + r.right) / 2, W / 2 + EDGE, vw() - W / 2 - EDGE);
        if (Math.abs(fx - cx()) > 4) { if (st.mode !== "walk") walkTo(fx); return; }
        setMode("idle"); motor.phase = "arrive"; motor.t0 = now; return;
      }
      if (++motor.tries > 4) { motor.under = true; return; } // doskok nevychází: doběhne pod cíl
      var lx = landingX(r);
      if (lx === null) {
        // na hraně by něco zakryli (na telefonu odkazy z patičky karty nad cílem): nejdřív krabice uvnitř cíle
        var inner = innerLedge(motor.el);
        if (inner) {
          motor.el = inner;
          motor.tries--;
          var ir = inner.getBoundingClientRect();
          if (ir.top < H * 0.6 + 4 || ir.top > floorY() - 10) {
            motor.want = clamp(scrollY + ir.top - innerHeight * 0.42, 0, Math.max(0, maxScroll()));
            scrollToY(motor.want);
            motor.phase = "scroll";
            motor.t0 = now;
            motor.still = 0;
          }
          return;
        }
        // pak o patro výš, na hranu obalu (třeba pole nad polem ve formuláři)
        for (var up = motor.el.parentElement, n = 0; up && up !== document.body && n < 5; up = up.parentElement, n++) {
          var ur = rectOf(up);
          if (ur && ur.top < r.top - 4 && ur.width >= W * 2) {
            motor.el = up;
            motor.tries--;
            if (ur.top < H + 20) {
              // hrana obalu je moc vysoko v okně: stránka ještě kousek sjede
              motor.want = clamp(scrollY + ur.top - innerHeight * 0.42, 0, Math.max(0, maxScroll()));
              scrollToY(motor.want);
              motor.phase = "scroll";
              motor.t0 = now;
              motor.still = 0;
            }
            return;
          }
        }
        motor.under = true; // nikde volno: doběhne pod cíl
        return;
      }
      st.extra = motor.el;
      jumpTo(motor.el, r, lx);
      return;
    }
    if (motor.phase === "arrive" && now - motor.t0 > (you.state === "trail" ? 480 : 260)) guideEnd(true);
  }
  // nejvyšší krabice uvnitř cíle, na kterou jde doskočit, aniž by něco zakryli
  function innerLedge(box) {
    var all = box.getElementsByTagName("*"), best = null;
    for (var i = 0; i < all.length && i < 400; i++) {
      var el = all[i];
      if (el instanceof SVGElement) continue;
      var r = el.getBoundingClientRect();
      if (r.width < W * 2 || r.height < 20) continue;
      var cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || parseFloat(cs.opacity) < 0.5 || !hasEdge(cs) || landingX(r) === null) continue;
      if (!best || r.top < best.top) best = { el: el, top: r.top };
    }
    return best && best.el;
  }
  function guideEnd(ok) {
    st.extra = null;
    setRun(false);
    releaseYou();
    finish({ ok: ok });
  }
  // odchod na jinou stránku: oba odběhnou nejbližším krajem okna (pak vlákno přepne stránku)
  function startExit(m) {
    takeYou(m.hold);
    setRun(true);
    st.free = true;
    motor.side = cx() < vw() / 2 ? -1 : 1;
    motor.x = motor.side < 0 ? -W * 2 - trailGap() : vw() + W * 2 + trailGap();
    if (st.mode === "idle" || st.mode === "walk") walkTo(motor.x);
  }
  // příchod z jiné stránky: z kraje okna, kudy předtím odešli, spolu doběhnou kousek dovnitř
  function startEnter(m) {
    var side = m.side < 0 ? -1 : 1;
    st.free = true;
    st.ground = null;
    st.x = side < 0 ? -W * 2 : vw() + W;
    st.y = floorY() - H * FOOT;
    st.dir = -side;
    setMode("idle");
    st.until = 0;
    if (you.state === "none" || you.state === "coming") { you.state = "stand"; youEl.hidden = false; }
    takeYou(m.hold);
    you.x = st.x - st.dir * trailGap();
    you.y = st.y + H * FOOT - YH * FOOT;
    setRun(true);
    motor.x = side < 0 ? vw() * 0.26 : vw() * 0.74;
    walkTo(motor.x);
  }

  // ---- návštěvník ----
  function setYou(state) {
    you.state = state;
    youEl.className = "av-you " + state;
  }
  function hopYou() { youEl.classList.remove("hop"); void youEl.offsetWidth; youEl.classList.add("hop"); }
  function takeYou(hold) {
    btn.classList.toggle("hold", !!hold && you.state !== "none");
    if (you.state === "none" || you.state === "coming") return;
    you.state = hold ? "hold" : "trail";
    you.hist = [];
  }
  // pustí ruku: stojí vedle Klementa na stejné hraně, nebo (ještě ve vzduchu) dopadne sám
  function releaseYou() {
    btn.classList.remove("hold");
    if (you.state !== "hold" && you.state !== "trail") return;
    var grounded = st.mode === "idle" || st.mode === "walk";
    if (grounded && Math.abs(you.y + YH * FOOT - feet()) < 3) {
      var g = rectOf(st.ground);
      you.ground = st.ground;
      if (g) you.x = clamp(you.x, g.left - YW * 0.2, g.right - YW * 0.8);
      you.x = clamp(you.x, 4, vw() - YW - 4);
      setYou("stand");
    } else {
      you.ground = null;
      you.vy = 0;
      you.landables = findPlatforms();
      if (st.ground) you.landables.push(st.ground);
      setYou("fall");
    }
  }
  function placeYouStill() {
    youEl.hidden = false;
    you.ground = null;
    you.x = clamp(st.x - youGap(), 4, vw() - YW - 4);
    you.y = floorY() - YH * FOOT;
    setYou("stand");
  }
  // přiletí shora vedle Klementa (strana s víc místem na jeho hraně)
  function spawnYou(id, quiet) {
    if (you.state !== "none" && you.state !== "coming") return reply(id);
    var w = vw(), c = cx(), r = rectOf(st.ground);
    var lo = r ? Math.max(r.left, 0) : 0, hi = r ? Math.min(r.right, w) : w;
    var gap = youGap();
    var side = hi - c >= c - lo ? 1 : -1;
    var x = c + side * gap;
    if (x + YW / 2 > hi - 4 || x - YW / 2 < lo + 4) { side = -side; x = c + side * gap; }
    var fits = x - YW / 2 >= lo && x + YW / 2 <= hi;
    you.ground = fits ? st.ground : null;
    you.landables = [];
    you.x = clamp(x - YW / 2, 4, w - YW - 4);
    you.vy = 0;
    you.spawnId = id;
    if (st.mode === "walk") setMode("idle"); // zastaví se a kouká
    st.until = Math.max(st.until, now + 2500);
    st.dir = side;
    youEl.hidden = false;
    var gy = groundYou();
    if (reduce) return landYou(you.ground, gy);
    you.y = -YH - 30;
    setYou("fall");
    var T = Math.sqrt(2 * Math.max(100, gy - (you.y + YH * FOOT)) / YOU_G);
    if (audio()) whistle(ac.currentTime + 0.01, T);
  }
  function groundYou() {
    var g = rectOf(you.ground);
    if (you.ground && (!g || g.top < YH * 0.6 || g.top > floorY())) { you.ground = null; g = null; }
    return g ? g.top : floorY();
  }
  function landYou(el, gy) {
    if (el) puffSnow(you.x + YW / 2, gy);
    you.ground = el;
    you.y = gy - YH * FOOT;
    you.vy = you.vx = 0;
    if (you.thrown) { you.thrown = false; if (audio()) thump(ac.currentTime + 0.01); tell({ ev: "act", kind: "you-land" }); }
    setYou("stand");
    youEl.classList.add("land");
    setTimeout(function () { youEl.classList.remove("land"); }, 520);
    if (you.spawnId) {
      if (audio()) thump(ac.currentTime + 0.01);
      var id = you.spawnId;
      you.spawnId = 0;
      reply(id);
    }
  }
  function histAt(t) {
    var h = you.hist;
    for (var i = h.length - 1; i >= 0; i--) if (h[i].t <= t) return h[i];
    return h[0] || { x: st.x, y: st.y, dir: st.dir, mode: st.mode };
  }
  function updateYou(dt) {
    if (you.state === "fall") {
      var old = you.y + YH * FOOT;
      you.vy += YOU_G * dt;
      you.y += you.vy * dt;
      if (you.vx) {
        you.x += you.vx * dt;
        if (you.x < 0) { you.x = 0; you.vx = Math.abs(you.vx) * 0.4; }
        if (you.x > vw() - YW) { you.x = vw() - YW; you.vx = -Math.abs(you.vx) * 0.4; }
      }
      var nf = you.y + YH * FOOT, yc = you.x + YW / 2;
      if (you.vy > 0) {
        var list = you.ground ? [you.ground].concat(you.landables) : you.landables;
        for (var i = 0; i < list.length; i++) {
          var r = rectOf(list[i]);
          if (r && yc > r.left + 6 && yc < r.right - 6 && old <= r.top + 1 && nf >= r.top && r.top > YH * 0.6) return landYou(list[i], r.top);
        }
        if (nf >= floorY()) landYou(null, floorY());
      }
    } else if (you.state === "stand") {
      if (you.hop) {
        // přeskok na jiné místo stejné hrany (při stavění sněhuláka)
        var hk = Math.min(1, (now - you.hop.t0) / 450), hy = groundYou();
        you.x = you.hop.x0 + (you.hop.x1 - you.hop.x0) * hk;
        you.y = hy - YH * FOOT - Math.sin(hk * Math.PI) * 30;
        if (hk >= 1) { you.hop = null; youEl.classList.add("land"); setTimeout(function () { youEl.classList.remove("land"); }, 320); }
        return;
      }
      var had = you.ground, gy2 = groundYou();
      if (had && !you.ground && gy2 > you.y + YH * FOOT + 2) {
        // krabice pod ním odjela: spadne na zem
        you.vy = 0;
        you.landables = [];
        setYou("fall");
        hideChoices();
        return;
      }
      you.y = gy2 - YH * FOOT;
      you.x = clamp(you.x, 4, vw() - YW - 4);
    } else if (you.state === "hold" || you.state === "trail") {
      // za ruku: dlaně u sebe; za Klementem: jde jeho cestou o kousek později
      var lag = you.state === "trail";
      var p = lag ? histAt(now - LAG) : { x: st.x, y: st.y, dir: st.dir, mode: st.mode };
      var tx = lag ? p.x + W / 2 - p.dir * trailGap() - YW / 2
        : p.dir > 0 ? p.x + HAND_K * W - HAND_Y * YW : p.x + (1 - HAND_K) * W - (1 - HAND_Y) * YW;
      you.x += (tx - you.x) * Math.min(1, dt * 12);
      you.y = p.y + H * FOOT - YH * FOOT;
      var cls = "av-you " + you.state + (p.mode === "walk" ? " walk" : "") + (p.mode === "air" ? " air" : "") + (st.speed === RUN ? " run" : "");
      if (youEl.className !== cls) youEl.className = cls;
    }
  }
  function renderYou() {
    youEl.style.transform = "translate(" + snap(you.x) + "px," + snap(you.y) + "px)";
    var yc = you.x + YW / 2, dir = cx() >= yc ? 1 : -1;
    youFlip.style.transform = dir < 0 ? "scale(-1, 1)" : "";
    // oči: při pádu dolů, jinak na Klementa
    var lx = 0, ly = 1;
    if (you.state !== "fall") {
      var ex = cx() - yc, ey = st.y + H * 0.4 - (you.y + YH * 0.5), ed = Math.hypot(ex, ey) || 1;
      lx = (ex / ed) * dir; ly = ey / ed;
    }
    youPupils.style.transform = "translate(" + (lx * 1.6).toFixed(2) + "px," + (ly * 1.8).toFixed(2) + "px)";
    if (!youSay.hidden) {
      // volby na straně od Klementa; na úzkém displeji by se s jeho bublinou překryly → nad ni
      var s = youSide();
      placeBubble(youSay, yc, you.y + YH * 0.25, you.y + YH * FOOT, s || 1, true);
      if (!tip.hidden) {
        var a = youSay.getBoundingClientRect(), b = tip.getBoundingClientRect();
        if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) {
          var up = b.top - 10 - youSay.offsetHeight;
          if (up >= 8) youSay.style.top = Math.round(up) + "px";
        }
      }
    }
  }

  // oči: za kurzorem, když je blízko a hýbe se; jinak kam se zrovna dívá
  var eye = { x: 0, y: 0 };
  function render() {
    // poloha zaokrouhlená na pixely displeje: na zlomcích pixelu prohlížeč postavičku rozmaže
    btn.style.transform = "translate(" + snap(st.x) + "px," + snap(st.y) + "px)";
    flip.style.transform = st.dir < 0 ? "scale(-1, 1)" : "";

    var lx = st.look.x, ly = st.look.y;
    var c = cx(), m = st.y + H * 0.45;
    if (st.mode === "walk" || st.mode === "air") { lx = 1; ly = st.mode === "air" ? (st.vy < 0 ? -0.7 : 0.7) : 0; }
    else if (you.state === "fall" || you.state === "stand" || you.state === "drag") {
      // sleduje návštěvníka (při pádu kouká nahoru za ním)
      var ex = you.x + YW / 2 - c, ey = you.y + YH * 0.5 - m, ed = Math.hypot(ex, ey) || 1;
      if (st.mode === "idle" && !motor && Math.abs(ex) > 10) st.dir = ex > 0 ? 1 : -1;
      lx = (ex / ed) * st.dir; ly = ey / ed;
    }
    else if (now - pointer.t < 2500) {
      var dx = pointer.x - c, dy = pointer.y - m, dist = Math.hypot(dx, dy);
      if (dist < 360 && dist > 1) {
        if (st.mode === "idle" && Math.abs(dx) > 30) st.dir = dx > 0 ? 1 : -1;
        lx = (dx / dist) * st.dir; ly = dy / dist;
      }
    }
    if (st.aim) { lx = 0; ly = 0; } // míří na návštěvníka: kouká z obrazovky ven
    eye.x += (lx - eye.x) * 0.2; eye.y += (ly - eye.y) * 0.2;
    pupils.style.transform = "translate(" + (eye.x * 1.7).toFixed(2) + "px," + (eye.y * 1.9).toFixed(2) + "px)";

    if (!tip.hidden) placeTip();
    if (you.state !== "none" && you.state !== "coming") renderYou();
    renderBalls();
    renderMen();
    renderSplats();
  }
  function snap(v) { var d = devicePixelRatio || 1; return Math.round(v * d) / d; }

  // bublina nad hlavou, ocásek míří na postavičku; side 1 = bublina vpravo od ní, −1 = vlevo;
  // keep = nepřeklápět na druhou stranu, jen posunout do okna; když se nevejde nahoru, bez ocásku pod ní
  function placeBubble(el, ax, top, bottom, side, keep) {
    var w = vw(), bw = el.offsetWidth, bh = el.offsetHeight;
    var x = side > 0 ? ax - 22 : ax + 22 - bw;
    if (!keep && x + bw > w - 8) { side = -1; x = ax + 22 - bw; }
    if (!keep && x < 8) { side = 1; x = ax - 22; }
    x = clamp(x, 8, w - bw - 8);
    var y = top - 18 - bh, below = y < 8;
    if (below) y = bottom + 10;
    el.classList.toggle("tail", !below);
    el.classList.toggle("left", side < 0);
    el.style.left = Math.round(x) + "px";
    el.style.top = Math.round(y) + "px";
    var tail = side > 0 ? clamp(ax - x - 6, 6, bw - 34) : clamp(ax - x + 6, 34, bw - 6);
    el.style.setProperty("--tail", tail.toFixed(0) + "px");
  }
  // strana, kde je návštěvník (1 vpravo od Klementa, −1 vlevo, 0 není)
  function youSide() {
    if (you.state === "none" || you.state === "coming") return 0;
    return you.x + YW / 2 >= cx() ? 1 : -1;
  }
  function placeTip() {
    var s = youSide();
    placeBubble(tip, cx(), st.y + H * 0.06, st.y + H * FOOT, s ? -s : 1, !!s);
  }
  // rozestup Klement–návštěvník (středy); na úzkém displeji větší, aby se jejich bubliny nepřekryly
  function youGap() {
    return Math.max(W * 0.6 + YW * 0.65, vw() < 560 ? Math.min(vw() * 0.36, 150) : 0);
  }

  function step(dt) {
    stepScroll();
    update(dt);
    runJobs();
    stepBalls(dt);
    stepSplats();
    snowKick();
    if (you.state === "trail") {
      you.hist.push({ t: now, x: st.x, y: st.y, dir: st.dir, mode: st.mode });
      while (you.hist.length > 2 && now - you.hist[0].t > 700) you.hist.shift();
    }
    updateYou(dt);
  }
  var last = t0;
  function frame(t) {
    now = t;
    var dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    step(dt);
    render();
    requestAnimationFrame(frame);
  }

  // mrkání
  (function blink() {
    setTimeout(function () {
      pulse("blink", 140);
      if (!youEl.hidden && Math.random() < 0.8) setTimeout(function () {
        youEl.classList.add("blink");
        setTimeout(function () { youEl.classList.remove("blink"); }, 140);
      }, rand(150, 700));
      blink();
    }, rand(2200, 5500));
  })();

  // ---- zvuky (Web Audio, žádné soubory) ----
  var ac = null, master = null;
  function audio() {
    if (!ac) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return null;
      ac = new AC();
      master = ac.createGain();
      master.gain.value = VOLUME;
      master.connect(ac.destination);
    }
    if (ac.state === "suspended") ac.resume();
    return ac;
  }
  function env(g, t, peak, a, d) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  }
  // pisknutí gumové hračky: oblouk výšky tónu nahoru a zpátky
  function squeak(t, f) {
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = "triangle";
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 1.9, t + 0.06);
    o.frequency.exponentialRampToValueAtTime(f * 1.35, t + 0.16);
    env(g, t, 0.8, 0.012, 0.18);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + 0.2);
  }
  // boing: sinus s chvěním, výška vyskočí nahoru
  function boing(t, k) {
    k = k || 1;
    var o = ac.createOscillator(), g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(170 * k, t);
    o.frequency.exponentialRampToValueAtTime(520 * k, t + 0.16);
    o.frequency.exponentialRampToValueAtTime(380 * k, t + 0.4);
    lfo.frequency.value = 17; lg.gain.value = 45 * k;
    lfo.connect(lg); lg.connect(o.frequency);
    env(g, t, 0.9, 0.01, 0.42);
    o.connect(g); g.connect(master);
    o.start(t); lfo.start(t); o.stop(t + 0.45); lfo.stop(t + 0.45);
  }
  // juchů při otočce: plynule nahoru
  function whee(t) {
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = "triangle";
    o.frequency.setValueAtTime(480, t);
    o.frequency.exponentialRampToValueAtTime(1500, t + 0.34);
    env(g, t, 0.5, 0.03, 0.4);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + 0.42);
  }
  // slabika drobného hlásku: pravoúhlý tón přes pásmový filtr (zní jako hlas), lehké vibrato
  function syllable(t, f0, f1, d, peak) {
    var o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
    var lfo = ac.createOscillator(), lg = ac.createGain();
    o.type = "square";
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + d);
    lfo.frequency.value = 26; lg.gain.value = f0 * 0.03;
    lfo.connect(lg); lg.connect(o.frequency);
    f.type = "bandpass"; f.frequency.value = 1500; f.Q.value = 1.3;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak || 0.55, t + 0.018);
    g.gain.setValueAtTime(peak || 0.55, t + d * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(f); f.connect(g); g.connect(master);
    o.start(t); lfo.start(t); o.stop(t + d + 0.02); lfo.stop(t + d + 0.02);
  }
  // hihihi při třesení
  function giggle(t) {
    for (var i = 0; i < 4; i++) syllable(t + i * 0.075, 1180 - i * 70, 1080 - i * 70, 0.055, 0.4);
  }
  // šum přes filtr: šišlavé š (pásmová propust), plesknutí (dolní propust)
  function noise(t, d, type, freq, peak) {
    var n = Math.ceil(ac.sampleRate * d), buf = ac.createBuffer(1, n, ac.sampleRate), ch = buf.getChannelData(0);
    for (var i = 0; i < n; i++) ch[i] = Math.random() * 2 - 1;
    var s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = buf;
    f.type = type; f.frequency.value = freq; f.Q.value = 1.4;
    env(g, t, peak, 0.02, d);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t); s.stop(t + d);
  }
  // replika hláskem: slabiky za sebou, vrací délku v sekundách
  function speak(line) {
    var len = (line.pre ? line.pre * 0.8 : 0) + (line.post || 0);
    line.syl.forEach(function (x) { len += x[2] + 0.02; });
    if (!audio()) return len;
    var p = rand(0.95, 1.08), t0a = ac.currentTime + 0.01, t = t0a;
    if (line.pre) { noise(t, line.pre, "bandpass", 2600, 0.12); t += line.pre * 0.8; }
    line.syl.forEach(function (x) { syllable(t, x[0] * p, x[1] * p, x[2]); t += x[2] + 0.02; });
    if (line.post) { noise(t - 0.01, line.post, "bandpass", 3200, 0.22); t += line.post; }
    return t - t0a;
  }
  // fíííu při pádu
  function whistle(t, d) {
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(1900, t);
    o.frequency.exponentialRampToValueAtTime(420, t + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.28, t + 0.08);
    g.gain.setValueAtTime(0.28, t + d * 0.8);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + d + 0.02);
  }
  // žuch: hluboké bum, plesknutí a pisknutí
  function thump(t) {
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(170, t);
    o.frequency.exponentialRampToValueAtTime(52, t + 0.2);
    env(g, t, 1, 0.005, 0.25);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + 0.27);
    noise(t, 0.1, "lowpass", 900, 0.35);
    squeak(t + 0.06, 1250);
  }
  // jásot, údiv („óóó“), zvědavé „hm?“
  function cheer(snd) {
    if (!snd || !audio()) return;
    var t = ac.currentTime + 0.01;
    if (snd === "yay") { squeak(t, 900); squeak(t + 0.09, 1250); giggle(t + 0.2); }
    else if (snd === "wow") { syllable(t, 430, 940, 0.2); syllable(t + 0.21, 940, 650, 0.26); }
    else if (snd === "curious") { syllable(t, 520, 470, 0.11); syllable(t + 0.16, 560, 900, 0.17); }
    else if (snd === "whee") whee(t);
  }
  function sound(kind) {
    if (!audio()) return;
    var t = ac.currentTime + 0.01;
    squeak(t, rand(760, 1000));
    if (kind === "hop") boing(t + 0.05);
    else if (kind === "squish") boing(t + 0.02, 0.75);
    else if (kind === "spin") whee(t + 0.04);
    else if (kind === "shake") giggle(t + 0.12);
  }

  // Rádio Indigo v malém samostatném okně, stejně jako visačka ve vanoce.js (openRadio): okno
  // „indigo-radio“ už otevřené se jen ukáže a přepne stanici; na telefonu celá stránka v nové kartě
  function openRadio(id) {
    var full = RADIO_URL + "?stanice=" + id + "&lang=cs";
    if (matchMedia("(max-width: 760px)").matches) return window.open(full, "_blank", "noopener");
    var left = Math.round((screen.availLeft || 0) + screen.availWidth - RADIO_W - 40);
    var top = Math.round((screen.availTop || 0) + 80);
    var win = window.open("", "indigo-radio", "popup,width=" + RADIO_W + ",height=" + RADIO_H + ",left=" + left + ",top=" + top);
    if (!win) return window.open(full, "_blank", "noopener");
    try {
      if (win.location.href === "about:blank") win.location.replace(RADIO_URL + "?okno=1&stanice=" + id + "&lang=cs");
    } catch (err) {
      win.postMessage({ radio: "station", id: id }, RADIO_URL.replace(/\/$/, ""));
    }
    win.focus();
  }
  // ---- dotyk: reakce a zvuk hned, co řekne, rozhodne vlákno ----
  var REACTIONS = ["shake", "hop", "squish", "spin"];
  var pokes = 0, lastPoke = -1e9, tipTimer, sayCmd = null;
  function poke() {
    var real = performance.now();
    if (real - lastPoke < 250) return;
    if (you.state === "fall") return; // kouká nahoru, nerušit
    lastPoke = real;
    // poprvé se vždycky zatřese, pak náhodně (ne dvakrát stejně za sebou)
    var kind = pokes ? REACTIONS[Math.floor(Math.random() * REACTIONS.length)] : "shake";
    if (kind === poke.last) kind = REACTIONS[(REACTIONS.indexOf(kind) + 1) % REACTIONS.length];
    poke.last = kind;
    pokes++;
    if (reduce) kind = "none";
    abortMotor();
    st.reactUntil = now + 1500;
    if (st.mode === "walk") setMode("idle");
    pulse("happy", 1400);
    REACTIONS.forEach(function (r) { btn.classList.remove("r-" + r); });
    if (kind === "hop") { if (st.mode === "idle") fall(0, -560); }
    else if (kind !== "none") pulse("r-" + kind, 720);
    sound(kind);
    tell({ ev: "poke", body: report() });
    hideChoices();
  }
  function grabbed() {
    abortMotor();
    releaseYou();
    readySent = false;
    tell({ ev: "grab" });
    hideChoices();
  }

  // výraz na pokyn vlákna; při procházce se na chvíli zastaví (při vedení ne)
  function pose(cls, ms, snd) {
    var busy = motor && (motor.type === "guide" || motor.type === "exit" || motor.type === "enter");
    if (!busy && (st.mode === "idle" || st.mode === "walk") && (cls === "wow" || cls === "curious" || cls === "oops")) {
      st.reactUntil = Math.max(st.reactUntil, now + Math.min(ms, 1100));
    }
    if (!reduce || cls === "happy") pulse(cls, ms);
    cheer(snd);
  }

  // ---- bubliny ----
  // replika Klementa; s volbami (m.list) je pak dostane návštěvník do své bubliny.
  // Hotovo = dořekl (bez voleb), nebo návštěvník vybral či bublinu zavřel ({ choice }).
  function say(m) {
    if (sayCmd) hideChoices();
    var delay = Math.max(0, lastPoke + 350 - performance.now()); // po kliku nejdřív pisknutí
    delay = Math.max(delay, smFree - performance.now()); // nepřekřikuje sněhuláka
    setTimeout(function () {
      tip.textContent = m.text;
      tip.hidden = false;
      smHide(); // Klement mluví: bublina sněhuláka (už přečtená) pryč
      tip.style.animation = "none"; void tip.offsetWidth; tip.style.animation = "";
      placeTip();
      var d = speak(m);
      pulse("talk", d * 1000);
      clearTimeout(tipTimer);
      if (m.list) {
        sayCmd = m;
        setTimeout(function () { if (sayCmd === m) showChoices(m); }, d * 1000 + 250);
      } else {
        tipTimer = setTimeout(hideTip, SAY_MS);
        setTimeout(function () { reply(m.id); }, d * 1000 + 150);
      }
    }, delay);
  }
  function hideTip() { tip.hidden = true; clearTimeout(tipTimer); }
  function showChoices(m) {
    if (you.state !== "stand") {
      sayCmd = null;
      reply(m.id, { choice: null });
      tipTimer = setTimeout(hideTip, SAY_MS);
      return;
    }
    choices.textContent = "";
    memHead.textContent = memExtra.textContent = "";
    youSay.classList.remove("mem");
    m.list.forEach(function (item) {
      var b = document.createElement("button");
      b.type = "button";
      b.textContent = item.label;
      b.addEventListener("click", function () { choose(b, item); });
      choices.appendChild(b);
    });
    youSay.hidden = false;
    youSay.style.animation = "none"; void youSay.offsetWidth; youSay.style.animation = "";
    hopYou();
    renderYou();
  }
  // zavřel bez volby (Escape, klik jinam, nový klik na Klementa…)
  // bublina návštěvníka po kliknutí na něj: co mu Klement ukázal (jde se tam vrátit) a co ví
  function showMemory(m) {
    if (sayCmd) hideChoices();
    hideTip();
    sayCmd = m;
    youSay.classList.add("mem");
    memHead.textContent = m.title || "";
    choices.textContent = memExtra.textContent = "";
    m.list.forEach(function (item) {
      var b = document.createElement("button");
      b.type = "button";
      b.textContent = item.label;
      b.addEventListener("click", function () { choose(b, item); });
      choices.appendChild(b);
    });
    if (m.more) { var sm = document.createElement("small"); sm.textContent = m.more; memExtra.appendChild(sm); }
    if (m.facts && m.facts.length) {
      var h = document.createElement("b"), ul = document.createElement("ul");
      h.textContent = m.factsTitle;
      m.facts.forEach(function (f) { var li = document.createElement("li"); li.textContent = f; ul.appendChild(li); });
      memExtra.appendChild(h);
      memExtra.appendChild(ul);
    }
    youSay.hidden = false;
    youSay.style.animation = "none"; void youSay.offsetWidth; youSay.style.animation = "";
    hopYou();
    if (audio()) { var t = ac.currentTime + 0.01; syllable(t, 600, 780, 0.12); syllable(t + 0.14, 780, 640, 0.14); }
    renderYou();
    // bez míst k návratu se po chvíli zavře sama
    if (!m.list.length) setTimeout(function () { if (sayCmd === m) hideChoices(); }, 3200);
  }
  function hideChoices() {
    var m = sayCmd;
    sayCmd = null;
    if (!youSay.hidden) { youSay.hidden = true; hideTip(); }
    if (m) reply(m.id, { choice: null });
  }
  function choose(b, item) {
    Array.prototype.forEach.call(choices.children, function (x) { x.disabled = true; });
    b.classList.add("picked");
    if (audio()) squeak(ac.currentTime + 0.01, 1100);
    hopYou();
    pulse("happy", 900);
    // rádio a telefon hned v obsluze kliknutí (okno by jinak prohlížeč zablokoval)
    if (item.act && item.act.radio) openRadio(item.act.radio);
    if (item.act && item.act.href) location.href = item.act.href;
    var m = sayCmd;
    sayCmd = null;
    setTimeout(function () {
      youSay.hidden = true;
      hideTip();
      if (m) reply(m.id, { choice: item.id });
    }, 450);
  }
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !youSay.hidden) hideChoices(); });
  document.addEventListener("pointerdown", function (e) {
    if (!youSay.hidden && !youSay.contains(e.target) && !btn.contains(e.target) && !youEl.contains(e.target)) hideChoices();
  });

  // kupa sněhu: závěj ze snih.js na hraně dost široké pro oba a hlavně daleko (aby se opravdu šlo,
  // ne jen podalo ruce); z dalekých ta největší, se vzdáleností jako mírnou výhodou
  var snowEl = null;
  function snow() {
    var piles = window.__snih && window.__snih.piles ? window.__snih.piles() : [], best = null, far = Math.max(450, innerHeight * 0.7);
    piles.forEach(function (p) {
      var r = rectOf(p.el);
      if (!r || r.width < W * 2.5 || p.vol < 40) return;
      var d = Math.hypot((r.left + r.right) / 2 - cx(), r.top - feet());
      p.score = p.vol * (1 + d / 2000);
      if (d >= far && (!best || p.score > best.score)) best = p;
    });
    snowEl = best ? best.el : null;
    return { ok: !!best };
  }

  // ---- sníh pod nohama: chůze ho rozkopává, doskok rozhodí (snih.js, jen o Vánocích) ----
  var kickT = 0, ykickT = 0;
  function snowApi() { return window.__snih && window.__snih.kick ? window.__snih : null; }
  function snowKick() {
    var S = snowApi();
    if (!S) return;
    var gap = st.speed === RUN ? 70 : 110, power = st.speed === RUN ? 1 : 0.6;
    if (st.mode === "walk" && st.ground && now - kickT > gap) {
      kickT = now;
      S.kick(cx() + st.dir * W * 0.12, feet(), st.dir, power);
    }
    if ((you.state === "hold" || you.state === "trail") && youEl.classList.contains("walk") && now - ykickT > gap) {
      ykickT = now;
      var d = you.state === "trail" ? histAt(now - LAG).dir : st.dir;
      S.kick(you.x + YW / 2 + d * YW * 0.12, you.y + YH * FOOT, d, power);
    }
  }
  function puffSnow(x, y) {
    var S = snowApi();
    if (S) { S.kick(x - 7, y, -1, 0.9); S.kick(x + 7, y, 1, 0.9); }
  }

  // ---- choreografie (koulování, stavba): čekání na čas snímků a podmínky ----
  // každý krok si ověří alive(m): když pohyb přebil jiný příkaz (klik, chycení), choreografie skončí
  var jobs = [], STOP = {}, SHOWS = { build: 1, snowfight: 1, screenball: 1 };
  function until(cond) { return new Promise(function (res) { jobs.push({ cond: cond, res: res }); }); }
  function wait(ms) { var t = now + ms; return until(function () { return now >= t; }); }
  function runJobs() {
    for (var i = jobs.length - 1; i >= 0; i--) {
      if (jobs[i].cond()) { var j = jobs[i]; jobs.splice(i, 1); j.res(); }
    }
  }
  function alive(m) { if (motor !== m) throw STOP; }
  function choreo(fn) {
    var m = motor;
    fn(m).then(function (res) { if (motor === m) finish(res || { ok: true }); }, function (e) {
      if (e === STOP) return;
      console.error("Klement:", e);
      if (motor === m) { endShow(); finish({ ok: false }); }
    });
  }
  // úklid po přerušení: koule pryč, rozestavěný sněhulák pryč (rozpláclá koule na skle zůstane)
  function endShow() {
    balls.slice().forEach(dropBall);
    btn.classList.remove("carry", "pat", "aim");
    st.aim = false;
    youEl.classList.remove("carry", "pat");
    you.hop = null;
    st.extra = null;
    if (building) { building.el.remove(); men.splice(men.indexOf(building), 1); building = null; }
  }
  function youPulse(cls, ms) {
    youEl.classList.remove(cls);
    void youEl.offsetWidth;
    youEl.classList.add(cls);
    clearTimeout(youPulse[cls]);
    youPulse[cls] = setTimeout(function () { youEl.classList.remove(cls); }, ms);
  }
  function hopYouTo(x) {
    you.hop = { x0: you.x, x1: x, t0: now };
    if (audio()) boing(ac.currentTime + 0.01, 1.2);
    return until(function () { return !you.hop; });
  }
  // zvuky sněhu: křupnutí (nabrat), švih (hod), plesk (zásah), plácnutí (stavba)
  function crunch() { if (audio()) noise(ac.currentTime + 0.01, 0.13, "lowpass", 1400, 0.3); }
  function swoosh() { if (audio()) noise(ac.currentTime + 0.01, 0.22, "bandpass", 2600, 0.12); }
  function splatSnd() { if (audio()) noise(ac.currentTime + 0.01, 0.1, "lowpass", 800, 0.45); }
  function patSnd() { if (audio()) noise(ac.currentTime + 0.01, 0.05, "lowpass", 1100, 0.22); }

  // ---- koule ----
  var balls = [];
  function makeBall(r) {
    var el = document.createElement("div");
    el.className = "av-ball";
    root.appendChild(el);
    var b = { el: el, x: -99, y: -99, r: r, fly: null, pos: null, rot: 0 };
    sizeBall(b, r);
    balls.push(b);
    return b;
  }
  function sizeBall(b, r) { b.r = r; b.el.style.width = b.el.style.height = (2 * r).toFixed(1) + "px"; }
  function dropBall(b) { var i = balls.indexOf(b); if (i >= 0) balls.splice(i, 1); b.el.remove(); }
  // let po oblouku do (tx, ty) za T s
  function throwBall(b, tx, ty, T) {
    var g = 1500, f = { x0: b.x, y0: b.y, vx: (tx - b.x) / T, vy: (ty - b.y - 0.5 * g * T * T) / T, g: g, t: 0, T: T };
    b.fly = f;
    b.pos = null;
    return until(function () { return f.t >= f.T; });
  }
  // let k návštěvníkovi: koule míří ze stránky ven na místo (tx, ty) na skle, kde má poloměr r1.
  // Perspektiva: stálou rychlostí se blíží, takže dlouho visí u Klementa a roste, pak se přiřítí.
  function zoomBall(b, tx, ty, r1, T) {
    var z = { x0: b.x, y0: b.y, x1: tx, y1: ty, r0: b.r, s1: r1 / b.r, t: 0, T: T };
    b.zoom = z;
    b.pos = null;
    return until(function () { return z.t >= z.T; });
  }
  function stepBalls(dt) {
    balls.forEach(function (b) {
      if (b.zoom) {
        var z = b.zoom;
        z.t = Math.min(z.T, z.t + dt);
        var u = z.t / z.T, s = 1 / (1 - u * (1 - 1 / z.s1)), q = (s - 1) / (z.s1 - 1);
        b.x = z.x0 + (z.x1 - z.x0) * q;
        b.y = z.y0 + (z.y1 - z.y0) * q - Math.sin(Math.PI * u) * 70 * (1 - q); // nejdřív obloukem nahoru
        sizeBall(b, z.r0 * s);
        b.rot += 420 * dt;
        if (z.t >= z.T) b.zoom = null;
      } else if (b.fly) {
        var f = b.fly;
        f.t = Math.min(f.T, f.t + dt);
        b.x = f.x0 + f.vx * f.t;
        b.y = f.y0 + f.vy * f.t + 0.5 * f.g * f.t * f.t;
        b.rot += f.vx * dt * 3;
        if (f.t >= f.T) b.fly = null;
      } else if (b.pos) { var p = b.pos(); b.x = p[0]; b.y = p[1]; }
    });
  }
  function renderBalls() {
    balls.forEach(function (b) {
      b.el.style.transform = "translate(" + snap(b.x - b.r) + "px," + snap(b.y - b.r) + "px) rotate(" + Math.round(b.rot) + "deg)";
    });
  }
  function splat(x, y, n) { var S = snowApi(); if (S) S.burst(x, y, n); splatSnd(); }
  // ruka vpředu (ke druhému) a temeno hlavy
  function handK() { return { x: cx() + st.dir * W * 0.46, y: st.y + H * 0.5 }; }
  function headK() { return { x: cx(), y: st.y + H * 0.07 }; }
  function handY() { var d = cx() >= you.x + YW / 2 ? 1 : -1; return { x: you.x + YW / 2 + d * YW * 0.42, y: you.y + YH * 0.6 }; }
  function headY() { return { x: you.x + YW / 2, y: you.y + YH * 0.3 }; }
  function scoopAt(x, y) { var S = snowApi(); if (S) S.take(x - 12, x + 12, y, 0.35); crunch(); }

  // ---- koulování: střídavě po sobě hodí pár koulí, občas vedle ----
  // arg.rounds = počet hodů, arg.you = první hází návštěvník, arg.sure = nikdo se netrefí vedle
  function snowfight(m) {
    if (you.state !== "stand") return Promise.resolve({ ok: false });
    var yc = you.x + YW / 2, d = cx() - yc, start = Promise.resolve();
    if (Math.abs(d) < 110 || Math.abs(d) > 280) {
      // odstoupí na 160 px (na své hraně, jinak na druhou stranu)
      var g = rectOf(st.ground), lo = g ? g.left + W / 2 + 4 : EDGE + W / 2, hi = g ? g.right - W / 2 - 4 : vw() - EDGE - W / 2;
      var s = d >= 0 ? 1 : -1, tx = yc + s * 160;
      if (tx < lo || tx > hi) { s = -s; tx = yc + s * 160; }
      if (tx < lo || tx > hi) return Promise.resolve({ ok: false });
      walkTo(tx);
      start = until(function () { return st.mode !== "walk"; }).then(function () { return wait(250); });
    }
    var rounds = m.arg.rounds || 4, i = 0, off = m.arg.you ? 1 : 0;
    function round() {
      alive(m);
      if (i >= rounds) return { ok: true };
      var fromK = (i + off) % 2 === 0;
      i++;
      return throwOne(m, fromK).then(function () { return wait(rand(350, 750)); }).then(round);
    }
    return start.then(function () {
      alive(m);
      if (Math.abs(cx() - (you.x + YW / 2)) < 90) return { ok: false };
      return round();
    });
  }
  function throwOne(m, fromK) {
    st.dir = you.x + YW / 2 > cx() ? 1 : -1;
    if (fromK) { pulse("scoop", 380); scoopAt(cx(), feet()); }
    else { youPulse("scoop", 380); scoopAt(you.x + YW / 2, you.y + YH * FOOT); }
    var b;
    return wait(400).then(function () {
      alive(m);
      if (fromK) pulse("throw", 420); else youPulse("throw", 420);
      return wait(250);
    }).then(function () {
      alive(m);
      var h = fromK ? handK() : handY(), miss = !m.arg.sure && Math.random() < 0.22;
      var t = fromK ? { x: you.x + YW / 2, y: you.y + YH * 0.45 } : { x: cx(), y: st.y + H * 0.45 };
      if (miss) { t.x += (t.x > h.x ? 1 : -1) * rand(35, 70); t.y = fromK ? you.y + YH * FOOT : feet(); }
      b = makeBall(4.5 * W / 56);
      b.x = h.x; b.y = h.y;
      swoosh();
      return throwBall(b, t.x, t.y, clamp(Math.abs(t.x - h.x) / 330, 0.38, 0.7)).then(function () {
        dropBall(b);
        splat(t.x, t.y, miss ? 14 : 24);
        if (miss) return fromK ? pulse("oops", 900) : hopYou();
        if (fromK) { youPulse("hit", 500); hopYou(); }
        else { pulse("r-squish", 720); pulse("happy", 1000); if (audio()) giggle(ac.currentTime + 0.08); }
      });
    });
  }

  // ---- koule do monitoru: nabere, uplácá, zvedne nad hlavu, zamíří na návštěvníka a hodí ----
  // koule letí ze stránky ven (roste), rozplácne se o sklo „do obličeje“ a postavička návštěvníka sebou trhne
  function screenball(m) {
    var b, k = W / 56, R = clamp(Math.min(vw(), innerHeight) * 0.16, 60, 105);
    var tx = vw() * rand(0.36, 0.64), ty = innerHeight * rand(0.28, 0.42);
    var start = st.mode === "idle" ? Promise.resolve() : until(function () { return st.mode === "idle"; });
    return start.then(function () {
      alive(m);
      st.dir = tx >= cx() ? 1 : -1;
      pulse("scoop", 400);
      scoopAt(cx(), feet());
      return wait(420);
    }).then(function () {
      alive(m);
      b = makeBall(3 * k);
      b.pos = function () { return [cx() + st.dir * W * 0.06, st.y + H * 0.6]; };
      btn.classList.add("pat");
      var i = 0;
      return (function pack() {
        alive(m);
        if (i >= 3) return;
        i++;
        sizeBall(b, (3 + i * 0.6) * k);
        patSnd();
        return wait(260).then(pack);
      })();
    }).then(function () {
      alive(m);
      btn.classList.remove("pat");
      btn.classList.add("carry", "aim");
      st.aim = true;
      b.pos = function () { var h = headK(); return [h.x, h.y - b.r + 2]; };
      if (audio()) giggle(ac.currentTime + 0.25);
      return wait(850);
    }).then(function () {
      alive(m);
      btn.classList.remove("carry");
      pulse("throw", 420);
      return wait(170);
    }).then(function () {
      alive(m);
      b.el.classList.add("near");
      incoming(0.7);
      return zoomBall(b, tx, ty, R * 0.55, 0.7);
    }).then(function () {
      alive(m);
      dropBall(b);
      makeSplat(tx, ty, R);
      glassHit(tx, ty);
      youPulse("hit", 520);
      hopYou();
      btn.classList.remove("aim");
      st.aim = false;
      return wait(220);
    }).then(function () {
      alive(m);
      pulse("happy", 1500);
      pulse("r-squish", 720);
      if (audio()) giggle(ac.currentTime + 0.02);
      return wait(450);
    }).then(function () { return { ok: true }; });
  }

  // ---- sklo monitoru: rozpláclé koule ----
  // Placka sněhu (SVG, viewBox kolem nuly, 100 jednotek = poloměr R v px): nepravidelný kruh, rozstřik
  // do stran (jazyky s kapkou na konci), kapky kolem, odlesk, zrníčka a pramínky, které stékají dolů.
  // Drží se na skle a pomalu sjíždí; po chvíli sklouzne dolů z okna. Kurzor nebo prst ji setře
  // (maska: čáry tahu), rukavice návštěvníka ji smaže celou (wipeGlass).
  var splats = [], splatN = 0, smear = null, lastSqueak = 0;
  function f1(v) { return v.toFixed(1); }
  // uzavřená hladká křivka přes body (Catmull-Rom převedený na Bézierovy křivky)
  function smooth(pts) {
    var n = pts.length, d = "M" + f1(pts[0][0]) + " " + f1(pts[0][1]);
    for (var i = 0; i < n; i++) {
      var p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
      d += "C" + f1(p1[0] + (p2[0] - p0[0]) / 6) + " " + f1(p1[1] + (p2[1] - p0[1]) / 6) + " " +
        f1(p2[0] - (p3[0] - p1[0]) / 6) + " " + f1(p2[1] - (p3[1] - p1[1]) / 6) + " " + f1(p2[0]) + " " + f1(p2[1]);
    }
    return d + "Z";
  }
  function makeSplat(x, y, R) {
    var id = "av-sp" + (++splatN), i, j, a, r, c, s, pts = [], arms = "", lumps = "", drops = "", specks = "", drips = "", dl = [], dirs = [];
    // hrbolatá placka
    for (i = 0; i < 16; i++) {
      a = i / 16 * 6.283 + rand(-0.12, 0.12);
      r = rand(76, 98);
      pts.push([Math.cos(a) * r, Math.sin(a) * r * 0.94]);
    }
    // hrudky po okraji
    var nl = 6 + Math.floor(Math.random() * 4);
    for (i = 0; i < nl; i++) {
      a = rand(0, 6.283); r = rand(70, 94);
      lumps += '<circle cx="' + f1(Math.cos(a) * r) + '" cy="' + f1(Math.sin(a) * r) + '" r="' + f1(rand(13, 27)) + '"/>';
    }
    // pár cákanců: jazyk se prohnutě zúží a končí kapkou
    var nf = 3 + Math.floor(Math.random() * 3), a0 = rand(0, 6.283);
    for (i = 0; i < nf; i++) {
      a = a0 + i / nf * 6.283 + rand(-0.45, 0.45);
      dirs.push(a);
      c = Math.cos(a); s = Math.sin(a);
      var len = rand(108, 142), bw = rand(13, 19), tw = rand(3.5, 5.5), b0 = 72, mid = b0 + (len - b0) * 0.45;
      arms += '<path d="M' + f1(c * b0 - s * bw) + " " + f1(s * b0 + c * bw) +
        "Q" + f1(c * mid - s * tw * 1.2) + " " + f1(s * mid + c * tw * 1.2) + " " + f1(c * len - s * tw) + " " + f1(s * len + c * tw) +
        "L" + f1(c * len + s * tw) + " " + f1(s * len - c * tw) +
        "Q" + f1(c * mid + s * tw * 1.2) + " " + f1(s * mid - c * tw * 1.2) + " " + f1(c * b0 + s * bw) + " " + f1(s * b0 - c * bw) + 'Z"/>' +
        '<circle cx="' + f1(c * len) + '" cy="' + f1(s * len) + '" r="' + f1(tw * 1.7) + '"/>';
    }
    // kapky: víc ve směru cákanců, zbytek všude kolem
    var nd = 14 + Math.floor(Math.random() * 7);
    for (i = 0; i < nd; i++) {
      j = i % (nf + 2);
      a = j < nf ? dirs[j] + rand(-0.3, 0.3) : rand(0, 6.283);
      r = j < nf ? rand(140, 190) : rand(108, 160);
      drops += '<circle class="sp-drop" cx="' + f1(Math.cos(a) * r) + '" cy="' + f1(Math.sin(a) * r) + '" r="' + f1(rand(2.5, j < nf ? 6 : 9)) + '"/>';
    }
    for (i = 0; i < 9; i++) {
      a = rand(0, 6.283); r = rand(10, 70);
      specks += '<circle cx="' + f1(Math.cos(a) * r) + '" cy="' + f1(Math.sin(a) * r) + '" r="' + f1(rand(1.5, 4)) + '"/>';
    }
    // pramínky ze spodního okraje (rozestavené, ať se nepřekrývají)
    var nr = 3 + Math.floor(Math.random() * 2);
    for (i = 0; i < nr; i++) {
      var dx = -60 + 120 * (i + rand(0.2, 0.8)) / nr, w = rand(6, 11), y0 = Math.sqrt(85 * 85 - dx * dx) * 0.94 - 8;
      dl.push({ x: dx, y0: y0, L: rand(40, 115), d: rand(500, 2500), w: w, y: y0 });
      drips += '<line class="sp-drip" x1="' + f1(dx) + '" y1="' + f1(y0) + '" x2="' + f1(dx) + '" y2="' + f1(y0) + '" stroke-width="' + f1(w) + '"/>' +
        '<circle class="sp-bead" cx="' + f1(dx) + '" cy="' + f1(y0) + '" r="' + f1(w * 0.68) + '"/>';
    }
    var hi = pts.map(function (p) { return [p[0] * 0.5 - 22, p[1] * 0.46 - 26]; });
    var halo = pts.map(function (p) { return [p[0] * 1.1, p[1] * 1.1 + 3]; });
    var el = document.createElement("div");
    el.className = "av-splat";
    var S = 3.6 * R;
    el.style.width = el.style.height = S.toFixed(1) + "px";
    el.innerHTML = '<svg viewBox="-180 -180 360 360" aria-hidden="true"><defs>' +
      '<radialGradient id="' + id + 'g" gradientUnits="userSpaceOnUse" cx="-20" cy="-25" r="190"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#f5f7fd"/><stop class="sp-edge" offset="1"/></radialGradient>' +
      '<mask id="' + id + 'm" maskUnits="userSpaceOnUse" x="-260" y="-260" width="520" height="640"><rect x="-260" y="-260" width="520" height="640" fill="#fff"/>' +
      '<g class="sp-wipe" fill="none" stroke="#000" stroke-linecap="round" stroke-linejoin="round"></g></mask></defs>' +
      '<g mask="url(#' + id + 'm)"><g class="sp-in"><path class="sp-halo" d="' + smooth(halo) + '"/>' +
      '<g fill="url(#' + id + 'g)">' + arms + lumps + '<path d="' + smooth(pts) + '"/>' + drops + "</g>" +
      '<path class="sp-hi" d="' + smooth(hi) + '"/><g class="sp-speck">' + specks + "</g></g>" +
      "<g>" + drips + "</g></g></svg>";
    glass.appendChild(el);
    var lines = el.querySelectorAll(".sp-drip"), beads = el.querySelectorAll(".sp-bead");
    dl.forEach(function (d, j) { d.line = lines[j]; d.bead = beads[j]; });
    var sp = { el: el, wipeG: el.querySelector(".sp-wipe"), x: x, y: y, R: R, S: S, born: now, phase: "stuck", dy: 0, op: 1, drips: dl, smeared: 0, marks: 0 };
    splats.push(sp);
    // na skle nejvýš tři: nejstarší sjede
    var stuck = splats.filter(function (p) { return p.phase === "stuck"; });
    if (stuck.length > 3) slideSplat(stuck[0]);
    return sp;
  }
  function slideSplat(sp) {
    if (sp.phase !== "stuck") return;
    sp.phase = "slide";
    sp.t0 = now;
    sp.dy0 = sp.dy;
  }
  function fadeSplat(sp) {
    sp.phase = "fade";
    sp.t0 = now;
    sp.op0 = sp.op;
  }
  function stepSplats() {
    for (var i = splats.length - 1; i >= 0; i--) {
      var sp = splats[i], age = now - sp.born, t = (now - sp.t0) / 1000, run = 0;
      if (sp.phase === "stuck") {
        sp.dy = 14 * (1 - Math.exp(-age / 6000)); // pomalu se sesouvá
        // po chvíli sklouzne dolů (ne dokud návštěvník vybírá, jak zareaguje)
        if (age > 11000 && (youSay.hidden || age > 30000)) slideSplat(sp);
      } else if (sp.phase === "slide") {
        sp.dy = sp.dy0 + 0.5 * 1500 * t * t;
        sp.op = clamp(1 - t / 0.9, 0, 1);
        run = t * 60;
      } else if (sp.phase === "fade") {
        sp.op = clamp(sp.op0 * (1 - t / 0.45), 0, 1);
      } else if (sp.phase === "wipe") stepWipe(sp);
      if ((sp.phase === "slide" || sp.phase === "fade") && sp.op <= 0) {
        sp.el.remove();
        splats.splice(i, 1);
        continue;
      }
      if (sp.phase === "wipe") continue;
      // pramínky stékají, na konci kapka
      sp.drips.forEach(function (d) {
        var y = d.y0 + d.L * (1 - Math.exp(-Math.max(0, age - d.d) / 2600)) + run;
        if (Math.abs(y - d.y) < 0.3) return;
        d.y = y;
        d.line.setAttribute("y2", f1(y));
        d.bead.setAttribute("cy", f1(y));
      });
    }
  }
  function renderSplats() {
    splats.forEach(function (sp) {
      sp.el.style.transform = "translate(" + snap(sp.x - sp.S / 2) + "px," + snap(sp.y + sp.dy - sp.S / 2) + "px)";
      sp.el.style.opacity = sp.op < 1 ? sp.op.toFixed(3) : "";
    });
  }
  // dopad: tupé žuch o sklo, plesk sněhu a tiché cinknutí; sklo se na okamžik rozsvítí
  function glassHit(x, y) {
    var f = document.createElement("div");
    f.className = "av-flash";
    f.style.background = "radial-gradient(circle at " + Math.round(x) + "px " + Math.round(y) + "px, rgba(255, 255, 255, .6), rgba(255, 255, 255, 0) " +
      Math.round(Math.max(vw(), innerHeight) * 0.45) + "px)";
    glass.appendChild(f);
    setTimeout(function () { f.remove(); }, 450);
    if (!audio()) return;
    var t = ac.currentTime + 0.01, o = ac.createOscillator(), g = ac.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(46, t + 0.2);
    env(g, t, 1, 0.004, 0.24);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + 0.26);
    noise(t, 0.18, "lowpass", 700, 0.7);
    noise(t + 0.01, 0.09, "bandpass", 2400, 0.2);
    var o2 = ac.createOscillator(), g2 = ac.createGain();
    o2.type = "sine";
    o2.frequency.value = 2650;
    env(g2, t + 0.005, 0.06, 0.002, 0.4);
    o2.connect(g2); g2.connect(master);
    o2.start(t); o2.stop(t + 0.42);
  }
  // koule se blíží: šum stoupá a sílí
  function incoming(T) {
    if (!audio()) return;
    var t = ac.currentTime + 0.01, n = Math.ceil(ac.sampleRate * T), buf = ac.createBuffer(1, n, ac.sampleRate), ch = buf.getChannelData(0);
    for (var i = 0; i < n; i++) ch[i] = Math.random() * 2 - 1;
    var s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = buf;
    f.type = "bandpass"; f.Q.value = 1.2;
    f.frequency.setValueAtTime(500, t);
    f.frequency.exponentialRampToValueAtTime(2600, t + T);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.04, t + T * 0.6);
    g.gain.exponentialRampToValueAtTime(0.35, t + T);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t); s.stop(t + T);
  }
  // vrznutí rukavice nebo prstu po skle
  function squeakGlass() {
    if (!audio()) return;
    var t = ac.currentTime + 0.01, o = ac.createOscillator(), g = ac.createGain();
    o.type = "triangle";
    o.frequency.setValueAtTime(rand(1500, 1900), t);
    o.frequency.exponentialRampToValueAtTime(rand(2300, 2800), t + 0.09);
    env(g, t, 0.16, 0.01, 0.12);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + 0.14);
    noise(t, 0.12, "bandpass", 3600, 0.08);
  }

  // rukavice návštěvníka setře sklo: cik cak přes placku (maska se maže za ní)
  var MITT = '<svg viewBox="0 0 64 80" aria-hidden="true"><path class="mt-thumb" d="M18 47c-8 1-13-4-12-10 1-6 8-7 12-2Z"/>' +
    '<path class="mt-hand" d="M16 56V30C16 16 23 7 33 7s18 9 18 23v26Z"/><path class="mt-band" d="M20 44h28"/>' +
    '<rect class="mt-cuff" x="12" y="54" width="42" height="15" rx="7.5"/></svg>';
  var WIPE = [[-150, -150], [150, -120], [-150, -55], [150, -15], [-150, 55], [150, 95], [-130, 165], [110, 215]];
  function wipeSplat(sp) {
    var segs = [], total = 0;
    for (var i = 1; i < WIPE.length; i++) { var l = Math.hypot(WIPE[i][0] - WIPE[i - 1][0], WIPE[i][1] - WIPE[i - 1][1]); segs.push(l); total += l; }
    var line = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
    line.setAttribute("points", WIPE.join(" "));
    line.setAttribute("stroke-width", "110");
    line.setAttribute("stroke-dasharray", f1(total) + " " + f1(total));
    line.setAttribute("stroke-dashoffset", f1(total));
    sp.wipeG.appendChild(line);
    var mitt = document.createElement("div");
    mitt.className = "av-mitt";
    mitt.innerHTML = MITT;
    var mw = sp.R * 0.95;
    mitt.style.width = mw.toFixed(1) + "px";
    mitt.style.height = (mw * 1.25).toFixed(1) + "px";
    glass.appendChild(mitt);
    sp.phase = "wipe";
    sp.wipe = { line: line, segs: segs, total: total, mitt: mitt, mw: mw, t0: now, dur: 1800, leg: -1 };
    stepWipe(sp);
    renderSplats();
    return until(function () { return sp.phase !== "wipe"; });
  }
  function stepWipe(sp) {
    var w = sp.wipe, p = clamp((now - w.t0) / w.dur, 0, 1), d = w.total * p, i = 0;
    w.line.setAttribute("stroke-dashoffset", f1(w.total - d));
    while (i < w.segs.length - 1 && d > w.segs[i]) { d -= w.segs[i]; i++; }
    var a = WIPE[i], b = WIPE[i + 1], q = Math.min(1, d / w.segs[i]), k = sp.R / 100;
    var px = sp.x + (a[0] + (b[0] - a[0]) * q) * k, py = sp.y + sp.dy + (a[1] + (b[1] - a[1]) * q) * k;
    w.mitt.style.transform = "translate(" + snap(px - w.mw * 33 / 64) + "px," + snap(py - w.mw * 1.25 * 30 / 80) + "px) rotate(" + (Math.sin(p * 18) * 9).toFixed(1) + "deg)";
    if (i !== w.leg) { w.leg = i; squeakGlass(); }
    if (p < 1) return;
    var m = w.mitt;
    m.classList.add("off");
    setTimeout(function () { m.remove(); }, 320);
    sp.wipe = null;
    fadeSplat(sp);
  }
  // všechny placky na skle jedna po druhé; false = nebylo co stírat (už sklouzly)
  function wipeGlass() {
    var list = splats.filter(function (p) { return p.phase === "stuck"; });
    return list.reduce(function (pr, sp) {
      return pr.then(function () { return sp.phase === "stuck" ? wipeSplat(sp) : null; });
    }, Promise.resolve()).then(function () { return list.length > 0; });
  }
  // kurzor nebo prst přes placku: setře pruh; setřená skoro celá zmizí (Klement se zaraduje)
  addEventListener("pointermove", function (e) {
    if (!splats.length) { smear = null; return; }
    var prev = smear;
    smear = { x: e.clientX, y: e.clientY, t: e.timeStamp };
    if (!prev || e.timeStamp - prev.t > 120) return;
    splats.forEach(function (sp) {
      if (sp.phase !== "stuck" || now - sp.born < 450) return;
      var k = sp.R / 100, ox = sp.x, oy = sp.y + sp.dy;
      var ax = (prev.x - ox) / k, ay = (prev.y - oy) / k, bx = (smear.x - ox) / k, by = (smear.y - oy) / k;
      var len = Math.hypot(bx - ax, by - ay);
      if (len < 3 || Math.min(Math.hypot(ax, ay), Math.hypot(bx, by)) > 230) return;
      var l = document.createElementNS("http://www.w3.org/2000/svg", "line");
      l.setAttribute("x1", f1(ax)); l.setAttribute("y1", f1(ay));
      l.setAttribute("x2", f1(bx)); l.setAttribute("y2", f1(by));
      l.setAttribute("stroke-width", "52");
      sp.wipeG.appendChild(l);
      if (Math.min(Math.hypot(ax, ay), Math.hypot(bx, by)) < 120) sp.smeared += len * 52;
      if (len > 12 && now - lastSqueak > 170) { lastSqueak = now; squeakGlass(); }
      if (++sp.marks > 400 || sp.smeared > 52000) {
        fadeSplat(sp);
        tell({ ev: "act", kind: "wiped" });
      }
    });
  }, { passive: true });

  // ---- sněhulák ----
  var SM_SVG = '<svg viewBox="0 0 60 70" aria-hidden="true">' +
    '<g class="sm-ball sm-b1"><circle cx="30" cy="55" r="15"/></g>' +
    '<g class="sm-arms"><g class="sm-arm-l"><path d="M20.5 32 9 24M12.5 26.4 9 27.6"/></g><g class="sm-arm-r"><path d="M39.5 32 51 24M47.5 26.4 51 27.6"/></g></g>' +
    '<g class="sm-ball sm-b2"><circle cx="30" cy="33" r="11"/></g>' +
    '<g class="sm-btn"><circle cx="30" cy="30" r="1.3"/><circle cx="30" cy="36" r="1.3"/></g>' +
    '<g class="sm-ball sm-b3"><circle cx="30" cy="16" r="8.5"/></g>' +
    '<g class="sm-scarf"><path d="M21.5 23.4c5.5 2.2 11.5 2.2 17 0l.6 3.2c-6 2.3-12.2 2.3-18.2 0Z"/><path d="M33.4 26.1l2.7 7.6-3.6.6-1.5-7.6Z"/></g>' +
    '<g class="sm-eyes"><circle cx="27" cy="14.5" r="1.3"/><circle cx="33" cy="14.5" r="1.3"/></g>' +
    '<g class="sm-nose"><path d="M30 16.6 37.5 18.2 30 19.6Z"/></g>' +
    '<g class="sm-mouth"><circle cx="26.6" cy="20.6" r=".7"/><circle cx="28.2" cy="21.6" r=".7"/><circle cx="30" cy="22" r=".7"/><circle cx="31.8" cy="21.6" r=".7"/><circle cx="33.4" cy="20.6" r=".7"/></g>' +
    '<g class="sm-mouth-o"><ellipse cx="30" cy="21.4" rx="1.9" ry="1.5"/></g>' +
    '<g class="sm-crown"><path d="M25.5 8.6 24.5 3l3.2 2.6L30 1.5l2.3 4.1L35.5 3l-1 5.6Z"/></g>' +
    "</svg>";
  var men = [], building = null, plan = null;
  function makeMan(anchor, fx, k, done) {
    var e = document.createElement("div");
    e.className = "av-snowman" + (done ? " done" : "");
    e.innerHTML = SM_SVG;
    e.style.width = 60 * k + "px";
    e.style.height = 70 * k + "px";
    root.insertBefore(e, root.firstChild);
    var sm = { el: e, anchor: anchor, fx: fx, k: k, on: function (cls) { e.querySelector("." + cls).classList.add("on"); } };
    men.push(sm);
    return sm;
  }
  function renderMen() {
    men.forEach(function (sm) {
      var r = rectOf(sm.anchor);
      sm.el.style.visibility = r ? "" : "hidden";
      if (r) {
        sm.x = r.left + sm.fx * r.width;
        sm.top = r.top - 70 * sm.k + 1;
        sm.el.style.transform = "translate(" + snap(sm.x - 30 * sm.k) + "px," + snap(sm.top) + "px)";
      }
      sm.seen = !!r && sm.top > 0 && r.top < innerHeight;
    });
    if (smTalk && !smSay.hidden) placeSmSay(smTalk);
  }
  // živý sněhulák: po postavení (a po návratu na stránku) se pohupuje, mrká, občas poskočí nebo
  // něco řekne; klik na něj = poskok a replika. Mluví spisovně (nešišlá, to dělá jen Klement),
  // hlubším a pomalejším hláskem. Repliky jsou tady, ne ve vlákně: sněhulák nemá paměť ani příběh.
  var SM_HELLO = "Ahoj! Děkuju, že jste mě postavili.";
  var SM_LINES = [
    "Brr. Ale je mi tu dobře.",
    "Mám korunku jako Klement.",
    "Šála v barvě Indiga mi sluší, že?",
    "Mrkev mi nesnězte, prosím.",
    "Hop, hop. Takhle se zahřívám.",
    "Do Tří králů tu vydržím.",
    "Hihi, to lechtá.",
    "Opatrně, jsem jen ze sněhu.",
    "Hlavně ať netaju.",
    "Odsud je krásný výhled.",
    "Klemente, zahrajeme si na schovávanou?",
    "Mám studené nohy. Vlastně nemám nohy.",
  ];
  var lastBuilt = null, smTalk = null, smTimer = 0, smLast = "";
  var smFree = 0; // do kdy Klement čeká se svou replikou (sněhulák mluví a bublina se čte)
  function smHide() {
    clearTimeout(smTimer);
    if (!smTalk) return;
    smTalk.el.classList.remove("talk", "wave");
    smSay.hidden = true;
    smTalk = null;
  }
  function wake(sm) {
    if (!sm || sm.alive) return sm;
    sm.alive = true;
    sm.el.classList.add("alive");
    sm.el.querySelector("svg").addEventListener("click", function (e) {
      e.stopPropagation();
      smHop(sm);
      if (!smTalk) smSpeak(sm, smLine());
    });
    return sm;
  }
  function smLine() {
    var a = SM_LINES.filter(function (x) { return x !== smLast; });
    return (smLast = a[Math.floor(Math.random() * a.length)]);
  }
  function smHop(sm, twice) {
    if (reduce) return;
    sm.el.classList.remove("hop");
    void sm.el.offsetWidth;
    sm.el.classList.add("hop");
    if (audio()) boing(ac.currentTime + 0.02, 0.55);
    setTimeout(function () {
      sm.el.classList.remove("hop");
      if (twice) smHop(sm);
    }, 520);
  }
  // hlas sněhuláka: jako Klementův, ale o oktávu níž a pomaleji
  function smVoice(text) {
    var g = text.toLowerCase().match(/[aeiouyáéíóúůýě]+/g) || ["a"], n = Math.min(g.length, 10), syl = [];
    var q = /\?\s*$/.test(text), ex = /!/.test(text);
    for (var i = 0; i < n; i++) {
      var base = 300 + ((i * 3) % 5) * 12 - i * 3, d = /[áéíóúůý]/.test(g[i]) ? 0.17 : 0.12;
      if (i < n - 1) syl.push([base, base - 15 + (i % 2) * 30, d]);
      else if (q) syl.push([base + 40, 520, 0.2]);
      else if (ex || i === 0) syl.push([base + 120, 280, 0.22]);
      else syl.push([base, base - 50, 0.2]);
    }
    return { syl: syl };
  }
  function placeSmSay(sm) {
    var side = sm.x >= cx() ? 1 : -1; // bublina na odvrácené straně od Klementa
    placeBubble(smSay, sm.x, sm.top + 4 * sm.k, sm.top + 70 * sm.k, side, false);
  }
  function smSpeak(sm, text, wave) {
    return new Promise(function (done) {
      clearTimeout(smTimer);
      if (smTalk) smTalk.el.classList.remove("talk", "wave");
      smTalk = sm;
      smSay.textContent = text;
      smSay.hidden = false;
      smSay.style.animation = "none"; void smSay.offsetWidth; smSay.style.animation = "";
      placeSmSay(sm);
      var d = speak(smVoice(text));
      sm.el.classList.add("talk");
      if (wave) sm.el.classList.add("wave");
      setTimeout(function () { sm.el.classList.remove("talk"); }, d * 1000);
      var read = d * 1000 + 700 + text.length * 35; // dořekne a jde to v klidu přečíst
      smFree = performance.now() + read;
      setTimeout(done, read);
      smTimer = setTimeout(smHide, Math.max(SAY_MS + 600, read + 1500));
    });
  }
  // mrkání a nálady v prostoji: občas poskočí, někdy dvakrát, a někdy něco prohodí
  (function smBlink() {
    setTimeout(function () {
      men.forEach(function (sm) {
        if (!sm.alive) return;
        sm.el.classList.add("blink");
        setTimeout(function () { sm.el.classList.remove("blink"); }, 150);
      });
      smBlink();
    }, rand(2600, 5200));
  })();
  (function smIdle() {
    setTimeout(function () {
      var live = men.filter(function (sm) { return sm.alive && sm.seen; });
      if (live.length && !document.hidden && !reduce) {
        var sm = live[Math.floor(Math.random() * live.length)], r = Math.random();
        smHop(sm, r < 0.35);
        // nemluví přes Klementa ani přes vlastní bublinu
        if (r > 0.5 && tip.hidden && youSay.hidden && !smTalk) setTimeout(function () { smSpeak(sm, smLine()); }, 300);
      }
      smIdle();
    }, rand(9000, 18000));
  })();
  // kotva sněhuláka pro paměť: cesta v DOM (pořadí potomků od body)
  function domPath(el) {
    var p = [];
    for (; el && el !== document.body; el = el.parentElement) p.unshift(Array.prototype.indexOf.call(el.parentElement.children, el));
    return p.join("/");
  }
  function fromPath(key) {
    var el = document.body;
    String(key).split("/").forEach(function (i) { el = el && el.children[+i]; });
    return el && el !== document.body ? el : null;
  }
  function hits(ctl, a, b, top, h) {
    return ctl.some(function (c) { return c.right > a && c.left < b && c.bottom > top - h * 0.92 && c.top < top - 1; });
  }
  // je v bodě opravdový obsah (text, obrázek), ne jen pozadí nebo výplň krabice?
  var DECOR = ".snih, .xmas-deco, .doodles, .doodles-glow, .doodles-desc, canvas"; // výzdoba: zakrýt nevadí
  function isContent(el) {
    if (el instanceof SVGElement || /^(IMG|VIDEO|PICTURE|IFRAME|INPUT|TEXTAREA|SELECT|BUTTON)$/.test(el.tagName)) return true;
    for (var n = el.firstChild; n; n = n.nextSibling) if (n.nodeType === 3 && n.nodeValue.trim()) return true;
    return false;
  }
  // místo pro sněhuláka na celé stránce (doprovod tam pak dovede): široká hrana krabice, nad ní
  // co nejmíň obsahu (text, obrázky; výplň jiné krabice nevadí), žádný ovládací prvek a vedle
  // místo pro oba; z vhodných nejbližší
  function snowSpot() {
    plan = null;
    var k = W / 56, sw = 34 * k, sh = 70 * k, room = W + YW * 0.9 + 8, best = null;
    var all = document.body.getElementsByTagName("*"), content = [], ctl = [], cands = [];
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (root.contains(el) || (el instanceof SVGElement && el.ownerSVGElement) || el.closest(DECOR)) continue;
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      if (el.matches(CONTROLS)) ctl.push(r);
      else if (isContent(el)) content.push({ el: el, r: r });
      if (r.width < sw + room + 20 || r.height < 26 || r.top + scrollY < 160 || el.closest("header, .site-header, nav")) continue;
      var cs = getComputedStyle(el);
      if (cs.position === "fixed" || cs.position === "sticky" || cs.visibility === "hidden" || parseFloat(cs.opacity) < 0.5) continue;
      if (hasEdge(cs)) cands.push({ el: el, r: r });
    }
    cands.forEach(function (c) {
      var r = c.r;
      for (var x = r.left + sw / 2 + 6; x <= r.right - sw / 2 - 6; x += 18) {
        var sides = [-1, 1].filter(function (s) {
          var a = s < 0 ? x - sw / 2 - room : x + sw / 2, b = s < 0 ? x - sw / 2 : x + sw / 2 + room;
          return a >= r.left + 4 && b <= r.right - 4 && !hits(ctl, a, b, r.top, H);
        });
        if (!sides.length || hits(ctl, x - 30 * k, x + 30 * k, r.top, sh)) continue;
        var n = 0;
        for (var a = 0; a < 4; a++) for (var b = 0; b < 5; b++) {
          var px = x - 30 * k + 60 * k * (a + 0.5) / 4, py = r.top - sh + sh * (b + 0.5) / 5;
          if (content.some(function (t) { return px > t.r.left && px < t.r.right && py > t.r.top && py < t.r.bottom && !t.el.contains(c.el); })) n++;
        }
        var score = n * 10 + Math.abs(r.top - feet()) / 60 + Math.abs(x - cx()) / 40;
        if (!best || score < best.score) best = { el: c.el, r: r, x: x, side: sides[0], score: score, n: n };
      }
    });
    if (!best || best.n > 3) return { ok: false };
    plan = { el: best.el, k: k, fx: (best.x - best.r.left) / best.r.width,
      stand: (best.x + best.side * (sw / 2 + W / 2 + 4) - best.r.left) / best.r.width };
    return { ok: true };
  }
  // stavba: spodní kouli Klement s návštěvníkem uplácají ze sněhu kolem, prostřední návštěvník
  // nabere a hodí nahoru, hlavu Klement vynese výskokem, pak ozdoby (oči, mrkev, knoflíky, ruce,
  // šála v barvě Indiga a korunka)
  function build(m) {
    var P = plan, r = P && rectOf(P.el);
    if (!r) return Promise.resolve({ ok: false });
    var k = P.k, x0 = r.left + P.fx * r.width, top = r.top, b;
    var sm = building = makeMan(P.el, P.fx, k, false);
    var toMan = x0 > cx() ? 1 : -1;
    st.dir = toMan;
    var go = Promise.resolve();
    if ((you.x + YW / 2 - cx()) * toMan > 0) {
      // návštěvník stojí, kde má být sněhulák: přeskočí Klementa na druhou stranu
      go = hopYouTo(clamp(cx() - toMan * (W * 0.5 + YW * 0.45) - YW / 2, r.left - YW * 0.2, r.right - YW * 0.8));
    }
    function grow(ball, from, to, steps, ms, where) {
      var i = 0;
      return (function next() {
        alive(m);
        if (i >= steps) return;
        i++;
        sizeBall(ball, (from + (to - from) * i / steps) * k);
        if (where) where();
        patSnd();
        return wait(ms).then(next);
      })();
    }
    return go.then(function () {
      alive(m);
      st.dir = toMan;
      // 1. spodní koule
      b = makeBall(3 * k);
      b.pos = function () { return [x0, top - b.r]; };
      btn.classList.add("pat");
      youEl.classList.add("pat");
      return grow(b, 3, 15, 6, 380, function () { var S = snowApi(); if (S) S.take(x0 - 34 * k, x0 + 34 * k, top, 0.3); });
    }).then(function () {
      alive(m);
      btn.classList.remove("pat");
      youEl.classList.remove("pat");
      dropBall(b);
      sm.on("sm-b1");
      // 2. prostřední: návštěvník
      youPulse("scoop", 420);
      scoopAt(you.x + YW / 2, you.y + YH * FOOT);
      return wait(420);
    }).then(function () {
      alive(m);
      b = makeBall(3 * k);
      youEl.classList.add("carry");
      b.pos = function () { var h = headY(); return [h.x, h.y - b.r + 3]; };
      return grow(b, 3, 11, 4, 300);
    }).then(function () {
      alive(m);
      youEl.classList.remove("carry");
      youPulse("throw", 420);
      return wait(220).then(function () { swoosh(); return throwBall(b, x0, top - 33 * k, 0.5); });
    }).then(function () {
      alive(m);
      dropBall(b);
      sm.on("sm-b2");
      patSnd();
      // 3. hlava: Klement ji nabere, vyskočí a položí nahoru
      pulse("scoop", 420);
      scoopAt(cx(), feet());
      return wait(420);
    }).then(function () {
      alive(m);
      b = makeBall(3 * k);
      btn.classList.add("carry");
      b.pos = function () { var h = headK(); return [h.x, h.y - b.r + 2]; };
      return grow(b, 3, 8.5, 3, 300);
    }).then(function () {
      alive(m);
      st.extra = st.ground;
      if (st.mode === "idle") fall(0, -440);
      return wait(190);
    }).then(function () {
      alive(m);
      btn.classList.remove("carry");
      swoosh();
      return throwBall(b, x0, top - 16 * k, 0.3);
    }).then(function () {
      alive(m);
      dropBall(b);
      sm.on("sm-b3");
      patSnd();
      return until(function () { return st.mode === "idle"; }).then(function () { st.extra = null; return wait(250); });
    }).then(function () {
      // 4. ozdoby: střídají se
      var parts = ["sm-eyes", "sm-nose", "sm-mouth", "sm-btn", "sm-arms", "sm-scarf", "sm-crown"], i = 0;
      st.dir = x0 > cx() ? 1 : -1;
      return (function deco() {
        alive(m);
        if (i >= parts.length) return;
        if (i % 2) hopYou(); else pulse("point", 500);
        sm.on(parts[i]);
        if (audio()) squeak(ac.currentTime + 0.01, 1100 + i * 90);
        i++;
        return wait(380).then(deco);
      })();
    }).then(function () {
      building = null;
      sm.el.classList.add("done");
      lastBuilt = sm;
      return { ok: true, save: { key: domPath(P.el), fx: P.fx } };
    });
  }

  // ---- vlákno (mysl) ----
  var brain = new Worker("/avatar-svet.js");
  function tell(m) { brain.postMessage(m); }
  function reply(id, res) { if (id) tell({ ev: "done", id: id, res: res || {}, body: report() }); }
  brain.onerror = function (e) { console.error("Klement: vlákno", e.message); };
  brain.onmessage = function (e) {
    var m = e.data;
    switch (m.cmd) {
      case "walk": case "jump": case "idle": case "guide": case "exit": case "enter": case "build": case "snowfight": case "screenball":
        return startMotor(m);
      case "glass":
        if (m.act === "wipe") return wipeGlass().then(function (ok) { reply(m.id, { ok: ok }); });
        if (m.act === "slide") splats.forEach(slideSplat);
        return reply(m.id);
      case "snowspot": return reply(m.id, snowSpot());
      case "smwake":
        // hotový sněhulák ožije a pozdraví; hotovo, až dořekne
        if (!lastBuilt || men.indexOf(lastBuilt) < 0) return reply(m.id, { ok: false });
        wake(lastBuilt);
        return smSpeak(lastBuilt, SM_HELLO, true).then(function () { reply(m.id, { ok: true }); });
      case "snowmen":
        m.list.forEach(function (x) { var a = fromPath(x.key); if (a) wake(makeMan(a, x.fx, W / 56, true)); });
        return;
      case "say": return say(m);
      case "spawn": return spawnYou(m.id, m.quiet);
      case "pose":
        if (m.who === "you") return hopYou();
        return pose(m.cls, m.ms || 1400, m.snd);
      case "yousay": return showMemory(m);
      case "probe":
        var found = {};
        // jen to, co je na stránce opravdu vidět (na telefonu bývá část schovaná)
        m.sels.forEach(function (s) { found[s] = !!rectOf(query(s)); });
        return reply(m.id, { found: found });
      case "snow": return reply(m.id, snow());
      case "focus":
        var el = query(m.sel);
        if (el && el.focus) el.focus({ preventScroll: true });
        return;
      case "nav": location.href = m.href; return;
      case "save":
        try { sessionStorage.setItem("klement", JSON.stringify(m.mem)); } catch (err) {}
        return;
    }
  };
  // návštěvník něco dělá (pro otázky v prostoji), nejvýš jednou za 1,5 s
  var lastAct = 0;
  function activity() {
    var t = performance.now();
    if (t - lastAct < 1500) return;
    lastAct = t;
    tell({ ev: "activity" });
  }
  addEventListener("scroll", activity, { passive: true });
  addEventListener("keydown", activity);
  addEventListener("pointerdown", activity, { passive: true });
  document.addEventListener("visibilitychange", function () { tell({ ev: "vis", hidden: document.hidden }); });

  // ---- myš a prst: klik = reakce, tažení = chytit a hodit ----
  var press = null, suppressClick = false, samples = [];
  btn.addEventListener("pointerdown", function (e) {
    if (e.button !== 0 || reduce) return;
    press = { x: e.clientX, y: e.clientY, ox: e.clientX - st.x, oy: e.clientY - st.y, moved: false };
    btn.setPointerCapture(e.pointerId);
  });
  btn.addEventListener("pointermove", function (e) {
    if (!press) return;
    if (!press.moved && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 6) {
      press.moved = true;
      hideTip();
      grabbed();
      st.ground = null;
      setMode("drag");
      samples = [];
      if (audio()) squeak(ac.currentTime + 0.01, 1150); // ijé, chytili mě
    }
    if (press.moved) {
      var px = st.x;
      st.x = e.clientX - press.ox;
      st.y = e.clientY - press.oy;
      samples.push({ x: st.x, y: st.y, t: e.timeStamp });
      while (samples.length > 2 && e.timeStamp - samples[0].t > 90) samples.shift();
      var swing = clamp((st.x - px) * -2.2, -28, 28);
      tilt.style.transform = "rotate(" + swing.toFixed(1) + "deg)";
    }
  });
  function release() {
    if (!press) return;
    if (press.moved) {
      suppressClick = true;
      setTimeout(function () { suppressClick = false; }, 0);
      tilt.style.transform = "";
      var a = samples[0], b = samples[samples.length - 1], vx = 0, vy = 0;
      if (a && b && b.t > a.t) { vx = (b.x - a.x) / ((b.t - a.t) / 1000); vy = (b.y - a.y) / ((b.t - a.t) / 1000); }
      fall(clamp(vx, -1400, 1400), clamp(vy, -1600, 1200));
    }
    press = null;
  }
  btn.addEventListener("pointerup", release);
  btn.addEventListener("pointercancel", release);
  btn.addEventListener("click", function () {
    if (!suppressClick) poke();
  });
  addEventListener("pointermove", function (e) {
    if (e.pointerType === "mouse") { pointer.x = e.clientX; pointer.y = e.clientY; pointer.t = now; }
    activity();
  }, { passive: true });

  // návštěvník: tažení = přenést a hodit (Klement žasne), klik = jeho bublina s pamětí
  var ypress = null, ysamples = [];
  youEl.addEventListener("pointerdown", function (e) {
    if (e.button !== 0 || you.state !== "stand") return;
    ypress = { x: e.clientX, y: e.clientY, ox: e.clientX - you.x, oy: e.clientY - you.y, moved: false };
    youEl.setPointerCapture(e.pointerId);
  });
  youEl.addEventListener("pointermove", function (e) {
    if (!ypress) return;
    if (!ypress.moved && Math.hypot(e.clientX - ypress.x, e.clientY - ypress.y) > 6) {
      ypress.moved = true;
      hideChoices();
      setYou("drag");
      you.ground = null;
      ysamples = [];
      if (audio()) squeak(ac.currentTime + 0.01, 1350);
      tell({ ev: "act", kind: "you-drag" });
    }
    if (ypress.moved) {
      you.x = clamp(e.clientX - ypress.ox, -YW * 0.3, vw() - YW * 0.7);
      you.y = clamp(e.clientY - ypress.oy, -YH * 0.3, floorY() - YH * FOOT);
      ysamples.push({ x: you.x, y: you.y, t: e.timeStamp });
      while (ysamples.length > 2 && e.timeStamp - ysamples[0].t > 90) ysamples.shift();
    }
  });
  function yrelease() {
    if (!ypress) return;
    var p = ypress;
    ypress = null;
    if (!p.moved) {
      if (sayCmd && youSay.classList.contains("mem")) return hideChoices(); // druhý klik bublinu zavře
      hopYou();
      return tell({ ev: "you-poke" });
    }
    var a = ysamples[0], b = ysamples[ysamples.length - 1], vx = 0, vy = 0;
    if (a && b && b.t > a.t) { vx = (b.x - a.x) / ((b.t - a.t) / 1000); vy = (b.y - a.y) / ((b.t - a.t) / 1000); }
    you.vx = clamp(vx, -1100, 1100);
    you.vy = clamp(vy, -1300, 900);
    you.landables = findPlatforms();
    you.thrown = true;
    setYou("fall");
  }
  youEl.addEventListener("pointerup", yrelease);
  youEl.addEventListener("pointercancel", yrelease);

  // ---- co návštěvník dělá: Klement jásá, žasne nebo zvědavě kouká (co a kdy, rozhodne vlákno) ----
  function mine(el) { return el instanceof Node && root.contains(el); }
  var lastType = 0;
  function actAt(kind, x, y) {
    if (x !== undefined) { pointer.x = x; pointer.y = y; pointer.t = now; } // podívá se tam
    tell({ ev: "act", kind: kind });
  }
  document.addEventListener("click", function (e) {
    var t = e.target;
    if (!(t instanceof Element) || mine(t)) return;
    var hit = t.closest("a[href], button, summary, input, textarea, select, label");
    if (!hit) { if (window.__snih) actAt("snow", e.clientX, e.clientY); return; } // klik do prázdna = hrst sněhu
    if (hit.matches("a[href]")) actAt("link", e.clientX, e.clientY);
    else if (hit.matches("button")) actAt("button", e.clientX, e.clientY);
  }, true);
  document.addEventListener("toggle", function (e) {
    if (e.target.open && !mine(e.target)) { var r = e.target.getBoundingClientRect(); actAt("menu", r.left + 20, r.top + 10); }
  }, true);
  document.addEventListener("focusin", function (e) {
    if (!mine(e.target) && e.target.matches && e.target.matches("input:not([type=checkbox]):not([type=radio]), textarea")) {
      var r = e.target.getBoundingClientRect();
      actAt("focus", r.left + 30, r.top + r.height / 2);
    }
  });
  document.addEventListener("input", function (e) {
    var t = performance.now();
    if (mine(e.target) || t - lastType < 1500) return;
    lastType = t;
    actAt("type");
  });
  var lastSubmit = -1e9, lastForm = null;
  document.addEventListener("submit", function (e) { lastSubmit = performance.now(); lastForm = e.target; actAt("submit"); }, true);
  // když odeslání selže: e-mail na info@ s tím, co návštěvník napsal (otevře se jeho pošta, nikam to neodchází)
  function mailFrom(form) {
    var parts = [];
    if (form) Array.prototype.forEach.call(form.querySelectorAll("textarea, input[type=text], input:not([type])"), function (f) {
      if (f.value.trim()) parts.push(f.value.trim());
    });
    return "mailto:info@indigostudio.cz?subject=" + encodeURIComponent("Zpráva z webu (" + PATH + ")") +
      (parts.length ? "&body=" + encodeURIComponent(parts.join("\n\n")) : "");
  }
  // chyba ve formuláři: prohlížeč nepustí nevyplněné pole (invalid), nebo stránka ukáže hlášku s třídou
  // err (kniha návštěv, hosting, školení); hláška bez err po odeslání = povedlo se
  document.addEventListener("invalid", function (e) {
    if (mine(e.target)) return;
    var r = e.target.getBoundingClientRect();
    actAt("invalid", r.left + 24, r.top + r.height / 2);
  }, true);
  new MutationObserver(function (list) {
    list.forEach(function (m) {
      var el = m.target.nodeType === 1 ? m.target : m.target.parentElement;
      var box = el && el.closest('[role="status"], [role="alert"], [aria-live]');
      if (!box || mine(box) || box.id === "capAnswer") return;
      var txt = box.textContent.trim();
      if (!txt || /(…|\.\.\.)$/.test(txt)) return; // „Odesílám…“
      if (box.classList.contains("err") || box.getAttribute("role") === "alert") {
        // nepovedlo se odeslat (síť, server) → „Ups!“ a nabídka e-mailu; jinak chyba v zadání → „A jéje!“
        if (/nezdařil|nepodařil|připojení/i.test(txt)) tell({ ev: "act", kind: "fail", mail: mailFrom(box.closest("form") || lastForm) });
        else actAt("invalid");
      }
      else if (performance.now() - lastSubmit < 20000) actAt("sent");
    });
  }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["class"] });
  document.addEventListener("copy", function () { actAt("copy"); });
  document.addEventListener("pointerup", function (e) {
    if (mine(e.target)) return;
    setTimeout(function () {
      var sel = getSelection(), txt = sel ? String(sel).trim() : "";
      if (txt.length > 3 && !(document.activeElement && /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName))) actAt("select");
    }, 30);
  });
  // rychlé scrollování a dojetí na konec stránky (ne když stránkou posouvá Klement)
  var sc = { y: scrollY, t: performance.now(), bottom: false };
  addEventListener("scroll", function () {
    var t = performance.now(), y = scrollY, v = Math.abs(y - sc.y) / Math.max(1, t - sc.t) * 1000;
    var mine2 = scrollAnim || (motor && motor.type === "guide");
    var bottom = maxScroll() > 300 && y >= maxScroll() - 4;
    if (!mine2 && t - sc.t < 120 && v > 3200) actAt("zoom");
    if (!mine2 && bottom && !sc.bottom) actAt("bottom");
    sc = { y: y, t: t, bottom: bottom };
  }, { passive: true });
  var rsz = { w: innerWidth, timer: 0 };
  addEventListener("resize", function () {
    clearTimeout(rsz.timer);
    rsz.timer = setTimeout(function () {
      if (Math.abs(innerWidth - rsz.w) > 60) actAt("resize"); // jen šířka (výška skáče s lištou prohlížeče)
      rsz.w = innerWidth;
    }, 400);
  });

  // ---- start ----
  addEventListener("resize", function () { measure(); st.x = clamp(st.x, st.free ? st.x : 0, st.free ? st.x : vw() - W); you.x = clamp(you.x, 4, vw() - YW - 4); });
  if (reduce) { st.x = vw() - W - 16; st.dir = -1; }
  st.y = floorY() - H * FOOT;
  setMode("idle");
  requestAnimationFrame(frame);
  var saved = {};
  try { saved = JSON.parse(sessionStorage.getItem("klement")) || {}; } catch (e) {}
  tell({ ev: "init", page: { path: PATH, reduce: reduce }, mem: saved, body: report() });

  // ladění v konzoli: __avatar.tick(ms) přetočí simulaci o ms, __avatar.poke() = klik
  window.__avatar = {
    st: st, you: you, report: report, poke: poke, brain: brain, spot: snowSpot, platforms: findPlatforms,
    motor: function () { return motor; },
    tick: function (ms) { for (var i = 0; i < ms / 16; i++) { now += 16; step(0.016); } render(); },
  };
})();
