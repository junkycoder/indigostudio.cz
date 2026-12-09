/* Rádio Indigo — stanice a jejich playlisty (radio.indigostudio.cz)
   Sdílí je přehrávač (radio.js) i visačka na vánoční větvi (vanoce.js), která ukazuje, co právě hraje.

   Koledy jsou volná díla (melodie i texty starší než sto let, autoři zemřeli před více než
   70 lety), pop jsou původní skladby rádia. Nic se nestahuje jako nahrávka: noty přehrává prohlížeč syntézou ve Web Audio.

   Vysílání je pro všechny posluchače stejné: pozice v programu = čas od EPOCH modulo délka programu.
   Program stanice = skladby v pořadí playlistu, mezi nimi znělka (JINGLE s), pak znovu dokola.

   Zápis skladby:
   - melody: dvojice „tón délka v dobách", R = pauza, „|" je jen oddělovač taktů pro čitelnost
   - chords: jeden akord na chordBeats dob („-" = bez doprovodu), doprovod skládá radio.js podle style
     (march = basa a akordy na střídačku s rolničkami, waltz = rozložené akordy ve třídobém taktu,
     hymn = varhany, bounce = poskakující basa a akordy, pastorale = dudácká prodleva (drone) pod
     tichými akordy a harfou, voices = jen vypsané hlasy bez akordů)
   - lead: nástroj melodie v jednotlivých opakováních (repeats), dokola
   - voices: další hlasy pro style voices, každý přes celou délku jednoho opakování
   - line: první verš v původním jazyce (jen k zobrazení); year je nepovinný
   - gain: vyrovnání hlasitosti mezi skladbami (1 = beze změny; flétna a varhany jsou tišší než rolničky)

   Zápis popu (style "pop", stanice Pop): celá skladba je jedna melodie (repeats 1, takty po 4 dobách),
   parts = jeden znak na takt (i intro, v sloka, p předrefrén, c refrén, b bridge, o outro) a podle části
   hrají vrstvy (radio.js, LAYERS); lead = nástroj melodie podle části, double = zdvojení v refrénu
   o oktávu výš; groove = bicí, bass/comp/arp = šestnáctinové vzorce na jeden takt (x úder, o slabší,
   1/3/5/8 tón akordu, - drží, . ticho); swing posouvá liché šestnáctiny; dial = žánr na stupnici. */
(function () {
  // začátek vysílání (na čase nezáleží, jen musí být pro všechny stejný)
  var EPOCH = Date.UTC(2026, 11, 1) / 1000;
  // délka znělky mezi skladbami a doznění na konci skladby (s)
  var JINGLE = 4.5, TAIL = 1.6;

  var x = function (s, n) { return new Array(n + 1).join(s + " "); };

  // ---- Narodil se Kristus Pán (česká koleda z 15. století), F dur, 4/4 ----
  // Noty podle zápisu v článku na české i anglické Wikipedii; dnešní podoba se zvětšenou kvartou
  // na začátku (F → H), dál už B.
  var NS =
    "F4 1 F4 1 A4 1 B4 1 | C5 1 C5 1 C5 2 | B4 1 C5 1 D5 2 | C5 4 | " +
    "C5 1 C5 1 Bb4 1 Bb4 1 | A4 1 A4 1 G4 2 | A4 1 Bb4 1 A4 1 G4 1 | F4 4 | " +
    "A4 1 G4 1 A4 1 Bb4 1 | C5 2 F4 2 | A4 1 G4 1 A4 1 Bb4 1 | C5 2 F4 2 | " +
    "F4 2 D5 2 | C5 1 Bb4 1 A4 1 G4 1 | F4 4";

  // ---- Jingle Bells (James Lord Pierpont, 1857), C dur, 4/4 ----
  var JB_VERSE =
    "G4 1 E5 1 D5 1 C5 1 | G4 3 G4 .5 G4 .5 | G4 1 E5 1 D5 1 C5 1 | A4 4 | " +
    "A4 1 F5 1 E5 1 D5 1 | B4 4 | G5 1 G5 1 F5 1 D5 1 | E5 4 | " +
    "G4 1 E5 1 D5 1 C5 1 | G4 4 | G4 1 E5 1 D5 1 C5 1 | A4 3 A4 1 | " +
    "A4 1 F5 1 E5 1 D5 1 | G5 1 G5 1 G5 1 G5 1 | A5 1 G5 1 F5 1 D5 1 | C5 2 R 2 | ";
  var JB_CHORUS_A = "E5 1 E5 1 E5 2 | E5 1 E5 1 E5 2 | E5 1 G5 1 C5 1.5 D5 .5 | E5 4 | ";
  var JB_CHORUS =
    JB_CHORUS_A + "F5 1 F5 1 F5 1.5 F5 .5 | F5 1 E5 1 E5 1 E5 .5 E5 .5 | E5 1 D5 1 D5 1 E5 1 | D5 2 G5 2 | " +
    JB_CHORUS_A + "F5 1 F5 1 F5 1 F5 1 | F5 1 E5 1 E5 1 E5 .5 E5 .5 | G5 1 G5 1 F5 1 D5 1 | C5 4";

  // ---- Stille Nacht (Franz Xaver Gruber, 1818), C dur, 3/4 — stejné noty jako dřív hrací strojek ----
  var SN =
    "G4 1.5 A4 .5 G4 1 E4 3 | G4 1.5 A4 .5 G4 1 E4 3 | D5 2 D5 1 B4 3 | C5 2 C5 1 G4 3 | " +
    "A4 2 A4 1 C5 1.5 B4 .5 A4 1 G4 1.5 A4 .5 G4 1 E4 3 | " +
    "A4 2 A4 1 C5 1.5 B4 .5 A4 1 G4 1.5 A4 .5 G4 1 E4 3 | " +
    "D5 2 D5 1 F5 1.5 D5 .5 B4 1 C5 3 E5 3 | C5 1.5 G4 .5 E4 1 G4 1.5 F4 .5 D4 1 C4 6 | R 3";

  // ---- Щедрик (Mykola Leontovyč, 1916), g moll, 3/4 — čtyřtónový motiv a hlasy kolem něj ----
  var SH_MOTIF = "Bb4 1 A4 .5 Bb4 .5 G4 1";
  var SH_THIRD = "D5 1 C5 .5 D5 .5 Bb4 1";

  // ---- Adeste Fideles (John Francis Wade, kolem 1751), G dur, 4/4, s předtaktím ----
  var AF =
    "R 3 G4 1 | G4 2 D4 1 G4 1 | A4 2 D4 2 | B4 1 A4 1 B4 1 C5 1 | B4 2 A4 1 G4 1 | " +
    "G4 2 F#4 1 E4 1 | F#4 1 G4 1 A4 1 B4 1 | F#4 2 E4 1.5 D4 .5 | D4 4 | " +
    "D5 2 C5 1 B4 1 | C5 2 B4 2 | A4 1 B4 1 G4 1 A4 1 | F#4 1.5 E4 .5 D4 1 G4 1 | " +
    "G4 1 F#4 1 G4 1 A4 1 | G4 2 D4 1 B4 1 | B4 1 A4 1 B4 1 C5 1 | B4 2 A4 1 B4 1 | " +
    "C5 1 B4 1 A4 1 G4 1 | F#4 2 G4 1 C5 1 | B4 2 A4 1.5 G4 .5 | G4 4";

  // ---- Nos Galan (velšská lidová, tiskem 1794; anglicky Deck the Halls), C dur, 4/4 ----
  var NG_A = "G5 1.5 F5 .5 E5 1 D5 1 | C5 1 D5 1 E5 1 C5 1 | D5 .5 E5 .5 F5 .5 D5 .5 E5 1.5 D5 .5 | C5 1 B4 1 C5 2 | ";
  var NG =
    NG_A + NG_A +
    "D5 1.5 E5 .5 F5 1 D5 1 | E5 1.5 F5 .5 G5 1 D5 1 | E5 .5 F#5 .5 G5 1 A5 .5 B5 .5 C6 1 | B5 1 A5 1 G5 2 | " +
    "G5 1.5 F5 .5 E5 1 D5 1 | C5 1 D5 1 E5 1 C5 1 | A5 .5 A5 .5 A5 .5 A5 .5 G5 1.5 F5 .5 | E5 1 D5 1 C5 2";

  var SONGS = [
    {
      id: "narodil-se-kristus-pan",
      gain: 2,
      title: "Narodil se Kristus Pán",
      lang: "cs",
      by: { cs: "lidová z 15. století", en: "traditional, 15th century", vi: "dân ca, thế kỷ 15" },
      line: "Narodil se Kristus Pán, veselme se, z růže kvítek vykvet nám, radujme se",
      bpm: 100, meter: 4, repeats: 3,
      style: "pastorale", lead: ["flute", "bell", "brass"], drone: "F2 C3",
      melody: NS,
      chordBeats: 2,
      chords: "F G F F G G C C  F Bb F C F C F F  F C7 F F F C7 F F  F Bb C7 C F F",
    },
    {
      id: "jingle-bells",
      gain: 0.8,
      title: "Jingle Bells",
      lang: "en",
      by: "James Lord Pierpont",
      year: "1857",
      line: "Dashing through the snow, in a one-horse open sleigh",
      bpm: 132, meter: 4, repeats: 2,
      style: "march", lead: ["bell", "brass"],
      melody: JB_VERSE + JB_CHORUS,
      chordBeats: 4,
      chords: "C C C F Dm G G7 C C C C F Dm G7 G7 C  C C C C F C D7 G7 C C C C F C G7 C",
    },
    {
      id: "stille-nacht",
      gain: 1.05,
      title: "Stille Nacht",
      lang: "de",
      by: "Franz Xaver Gruber",
      year: "1818",
      line: "Stille Nacht, heilige Nacht, alles schläft, einsam wacht",
      bpm: 76, meter: 3, repeats: 2,
      style: "waltz", lead: ["bell", "flute"],
      melody: SN,
      chordBeats: 3,
      chords: "C C C C G G7 C C F F C C F F C C G7 G7 C C C G7 C C -",
    },
    {
      id: "shchedryk",
      gain: 0.92,
      title: "Щедрик",
      sub: "Shchedryk",
      lang: "uk",
      by: "Mykola Leontovyč",
      year: "1916",
      line: "Щедрик, щедрик, щедрівочка, прилетіла ластівочка",
      bpm: 132, meter: 3, repeats: 2,
      style: "voices", lead: ["pluck"],
      // ostinato celou dobu, pak terciový hlas, vysoké zvonky a klesající basa
      melody: x(SH_MOTIF, 27) + "G4 3",
      voices: [
        { inst: "bell", notes: "R 12 " + x(SH_THIRD, 20) + "R 12" },
        { inst: "glock", notes: "R 24 " + x("G5 3 F5 3 Eb5 3 D5 3", 2) + x("G5 1 F5 .5 G5 .5 D5 1", 4) + x("Bb5 1 A5 .5 Bb5 .5 G5 1", 4) + "R 12" },
        { inst: "bass", notes: "R 24 " + x("G2 3 F2 3 Eb2 3 D2 3", 4) + "G2 3 R 9" },
      ],
    },
    {
      id: "adeste-fideles",
      gain: 1.55,
      title: "Adeste Fideles",
      lang: "la",
      by: "John Francis Wade",
      year: "1751",
      line: "Adeste fideles, laeti triumphantes, venite, venite in Bethlehem",
      bpm: 88, meter: 4, repeats: 2,
      style: "hymn", lead: ["brass", "flute"],
      melody: AF,
      chordBeats: 2,
      chords: "- - G G D D G C G D Em C D G D A7 D D G G C G D G D7 G G D G G G C G D C Am D C G D G G",
    },
    {
      id: "nos-galan",
      gain: 0.83,
      title: "Nos Galan",
      sub: "Deck the Halls",
      lang: "cy",
      by: { cs: "lidová z Walesu", en: "Welsh traditional", vi: "dân ca xứ Wales" },
      year: "1794",
      line: "Oer yw'r gŵr sy'n methu caru, hen fynyddau annwyl Cymru",
      bpm: 126, meter: 4, repeats: 3,
      style: "bounce", lead: ["pluck", "glock", "brass"],
      melody: NG,
      chordBeats: 2,
      chords:
        "C C F C G7 C G7 C  C C F C G7 C G7 C  G7 G7 C G Em D7 G G  C C F C F G7 C C",
    },
  ];


  // ================= Stanice Pop =================
  // Původní instrumentální skladby (melodie, akordy, bicí, textový háček), které pro rádio složila AI
  // v žánrech, které letos hrají nejvíc. Žádná necituje existující píseň. Zápis popu: viz hlavička.
  // ---- synthpop (synthpop.js od agenta) ----
  var PAPER_SATELLITES = (function () {
    var SONG;
    // Paper Satellites – indie synthpop s nádechem 80. let, D dur / h moll, 118 bpm
    var REST4 = "R 4 | R 4 | R 4 | R 4";
    // instrumentální háček (pluck), rozložený akord nad slokovým postupem
    var HOOK = "F#5 .5 D5 .5 B4 .5 D5 .5 F#5 1 E5 1 | D5 .5 B4 .5 G4 .5 B4 .5 D5 2 | A4 .5 D5 .5 F#5 .5 D5 .5 E5 1 F#5 1 | E5 2 C#5 1 R 1";
    var HOOK_END = "F#5 .5 D5 .5 B4 .5 D5 .5 F#5 1 E5 1 | D5 .5 B4 .5 G4 .5 B4 .5 D5 2 | A4 .5 D5 .5 F#5 .5 D5 .5 E5 1 F#5 1 | D5 4";
    // sloka: nízko, vyprávěcí osminy s nádechy
    var VERSE1 = "R .5 F#4 .5 F#4 .5 E4 .5 D4 .5 E4 .5 F#4 1 | D4 1.5 B3 .5 B3 1 R 1 | R .5 A4 .5 A4 .5 F#4 .5 E4 .5 F#4 .5 A4 1 | C#4 .5 E4 1.5 R 2 | " +
                 "R .5 F#4 .5 F#4 .5 E4 .5 D4 .5 E4 .5 F#4 1 | D4 1.5 B3 .5 D4 .5 E4 .5 F#4 1 | A4 1 G4 .5 F#4 .5 E4 1 D4 1 | E4 2 R 2";
    var VERSE2 = "R .5 F#4 .5 F#4 .5 E4 .5 D4 .5 E4 .5 F#4 .5 A4 .5 | D4 1.5 B3 .5 B3 1 R 1 | R .5 A4 .5 A4 .5 F#4 .5 E4 .5 F#4 .5 A4 .5 B4 .5 | C#4 .5 E4 1.5 R 2 | " +
                 "R .5 F#4 .5 F#4 .5 E4 .5 D4 .5 E4 .5 F#4 1 | D4 1.5 B3 .5 D4 .5 E4 .5 F#4 1 | A4 1 G4 .5 F#4 .5 E4 1 D4 1 | E4 2 R 2";
    // předrefrén: stoupá k dominantě
    var PRE = "E4 .5 G4 .5 G4 .5 A4 .5 B4 1 R 1 | F#4 .5 A4 .5 A4 .5 B4 .5 D5 1 R 1 | D5 1 E5 1 D5 1 C#5 1 | C#5 1 R 1 E4 .5 A4 .5 C#5 .5 E5 .5";
    // refrén: háček A–D–F# s dlouhým tónem, otázka (C#) a odpověď (stoupá na A5)
    var CHORUS = "A4 .5 D5 .5 F#5 2 E5 1 | E5 1.5 D5 .5 C#5 2 | R .5 B4 .5 D5 .5 F#5 1.5 E5 .5 D5 .5 | D5 3 R 1 | " +
                 "A4 .5 D5 .5 F#5 2 E5 1 | E5 1.5 F#5 .5 A5 2 | F#5 1.5 E5 .5 D5 1 E5 1 | B4 1 A4 1 D5 2";
    var CHORUS_END = "A4 .5 D5 .5 F#5 2 E5 1 | E5 1.5 F#5 .5 A5 2 | R .5 B4 .5 D5 .5 F#5 1.5 E5 .5 D5 .5 | D5 3 R 1 | " +
                 "A4 .5 D5 .5 F#5 2 E5 1 | E5 1.5 F#5 .5 A5 2 | A5 1.5 F#5 .5 E5 1 D5 1 | A4 1 B4 1 D5 2";
    // bridge: snivé dlouhé tóny
    var BRIDGE = "B4 2 D5 2 | C#5 2 E5 2 | F#5 3 E5 1 | D5 4 | B4 1 D5 1 F#5 2 | E5 2 C#5 2 | B4 2 G4 2 | A4 3 R 1";

    var CH_V = "Bm7 Gmaj7 Dadd9 A";
    var CH_P = "Em7 Gmaj7 Asus4 A";
    var CH_C = "D A/C# Bm7 Gmaj7 D A/C# Bm7 Gmaj7";
    var CH_B = "Gmaj7 A F#m Bm7 Gmaj7 A Em7 Asus4";

    SONG = {
      id: "paper-satellites",
      title: "Paper Satellites",
      dial: "synthpop",
      lang: "en",
      line: "We were satellites made of paper and summer light",
      bpm: 118, meter: 4, repeats: 1,
      style: "pop",
      swing: 0,
      melody: [REST4, HOOK, VERSE1, PRE, CHORUS, HOOK, VERSE2, PRE, CHORUS, BRIDGE, CHORUS, CHORUS_END, HOOK_END].join(" | "),
      parts: "iiiiiiii vvvvvvvv pppp cccccccc iiii vvvvvvvv pppp cccccccc bbbbbbbb cccccccc cccccccc oooo",
      chordBeats: 4,
      chords: [CH_V, CH_V, CH_V, CH_V, CH_P, CH_C, CH_V, CH_V, CH_V, CH_P, CH_C, CH_B, CH_C,
               "D A/C# Bm7 Gmaj7 D A/C# Bm7 D", "Bm7 Gmaj7 Dadd9 D"].join(" "),
      lead: { i: "pluck", v: "vox", p: "vox", c: "synth", b: "epiano", o: "pluck" },
      double: "bell",
      groove: {
        kick:   "x...x...x...x...",
        snare:  "....x.......x...",
        clap:   "....o.......o...",
        hat:    "xoxoxoxoxoxoxoxo",
        open:   "..............x.",
        shaker: "",
        rim:    "",
      },
      bass: { inst: "synthbass", pattern: "1.1.1.1.1.1.8.1." },
      comp: { inst: "pad", pattern: "x-------x-------" },
      arp:  { inst: "glock", pattern: "1358531813585318" },
      pad: true,
    };
    return SONG;
  })();

  // ---- reggaeton (latin.js od agenta) ----
  var NOCHE_LILA = (function () {
    var SONG;
    // Noche Lila – původní reggaeton / latin pop, a moll, 94 bpm, dembow
    // Háček refrénu: opakovaný tón v rytmu 3-3-2 (E E D | C D E), odpověď padá na A.
    var HOOK_A = "E5 .75 E5 .75 D5 .5 C5 .75 D5 .75 E5 .5";      // Am
    var HOOK_F = "F5 .75 E5 .75 C5 .5 A4 1 R 1";                  // F, nádech
    var HOOK_C = "E5 .75 E5 .75 D5 .5 C5 .75 D5 .75 G5 .5";      // C, skok nahoru
    var HOOK_G = "G5 .75 F5 .75 D5 .5 B4 1 R 1";                  // G, otázka

    var INTRO = [HOOK_A, HOOK_F, HOOK_C, HOOK_G].join(" | ");

    var VERSE = [
      "R .5 E4 .25 G4 .25 A4 .5 A4 .25 G4 .25 A4 .75 C5 .25 B4 .5 A4 .5",   // Am
      "R .5 F4 .25 A4 .25 C5 .5 A4 .5 A4 1 R 1",                            // F
      "R .5 E4 .25 G4 .25 G4 .5 G4 .25 E4 .25 G4 .75 C5 .25 B4 .5 G4 .5",   // C
      "R .5 D4 .25 G4 .25 B4 .5 A4 .5 G4 1 R 1",                            // G
      "R .5 E4 .25 G4 .25 A4 .5 A4 .25 G4 .25 A4 .75 C5 .25 B4 .5 A4 .5",   // Am
      "R .5 F4 .25 A4 .25 C5 .5 D5 .5 C5 1 R 1",                            // F
      "R .5 G4 .25 A4 .25 C5 .5 C5 .25 B4 .25 C5 .75 D5 .25 E5 .5 D5 .5",   // C
      "B4 .75 A4 .75 G4 .5 R 2",                                            // G
    ].join(" | ");

    // předrefrén: stejný tvar v sekvenci po stupních nahoru (bez kopáku)
    var PRE = [
      "A4 .75 A4 .75 F4 .5 A4 .75 C5 .75 D5 .5",     // Dm
      "C5 .75 C5 .75 A4 .5 C5 .75 D5 .75 E5 .5",     // F
      "D5 .75 D5 .75 B4 .5 D5 .75 E5 .75 F5 .5",     // G
      "E5 1.5 D5 .5 B4 .5 G#4 .5 B4 .5 R .5",        // E7
    ].join(" | ");

    var CHORUS = [
      HOOK_A, HOOK_F, HOOK_C, HOOK_G,
      HOOK_A,
      "A5 .75 G5 .75 E5 .5 F5 .75 E5 .75 C5 .5",     // F, vrchol
      "E5 .75 D5 .75 C5 .5 G4 .75 C5 .75 D5 .5",     // C
      "D5 .75 B4 .75 G4 .5 R 2",                     // G
    ].join(" | ");

    var BRIDGE = [
      "C5 2 E5 1 D5 1",                // Fmaj7
      "B4 2 R 1 G4 .5 A4 .5",          // G
      "B4 1.5 G4 .5 B4 1 D5 1",        // Em7
      "C5 2 R 2",                      // Am
      "A4 .75 A4 .75 C5 .5 F5 1 E5 1", // Dm7
      "D5 2 R 1 B4 .5 C5 .5",          // G
      "B4 .75 A4 .75 B4 .5 E5 2",      // Esus4
      "G#4 .75 B4 .75 D5 .5 E5 1 R 1", // E7
    ].join(" | ");

    // poslední refrén: druhá polovina vystoupá až k C6
    var CHORUS_LAST = [
      HOOK_A, HOOK_F, HOOK_C, HOOK_G,
      "A5 .75 A5 .75 G5 .5 E5 .75 G5 .75 A5 .5",     // Am
      "C6 .75 A5 .75 G5 .5 F5 .75 E5 .75 C5 .5",     // F
      "E5 .75 D5 .75 C5 .5 G4 .75 C5 .75 D5 .5",     // C
      "D5 .75 B4 .75 G4 .5 R 2",                     // G
    ].join(" | ");

    var OUTRO = [
      HOOK_A,
      HOOK_F,
      "B4 .75 B4 .75 D5 .5 G#4 1 B4 1",              // E7
      "A4 2 R 2",                                    // Am
    ].join(" | ");

    var LOOP = "Am F C G ";
    SONG = {
      id: "noche-lila",
      title: "Noche Lila",
      dial: "latin",
      lang: "es",
      line: "Bajo la luz lila, la noche no se acaba",
      bpm: 94, meter: 4, repeats: 1,
      style: "pop",
      swing: 0,
      melody: [INTRO, VERSE, PRE, CHORUS, VERSE, PRE, CHORUS, BRIDGE, CHORUS_LAST, OUTRO].join(" | "),
      parts: "iiii vvvvvvvv pppp cccccccc vvvvvvvv pppp cccccccc bbbbbbbb cccccccc oooo",
      chordBeats: 4,
      chords:
        LOOP +                                   // intro
        LOOP + LOOP +                            // sloka
        "Dm F G E7 " +                           // předrefrén
        LOOP + LOOP +                            // refrén
        LOOP + LOOP +                            // sloka
        "Dm F G E7 " +                           // předrefrén
        LOOP + LOOP +                            // refrén
        "Fmaj7 G Em7 Am Dm7 G Esus4 E7 " +       // bridge
        LOOP + LOOP +                            // refrén
        "Am F E7 Am",                            // outro
      lead: { i: "marimba", v: "vox", p: "vox", c: "synth", b: "epiano", o: "marimba" },
      double: "pluck",
      groove: {
        kick:   "x...x...x...x...",   // kopák na každou dobu
        snare:  "...x..x....x..x.",   // dembow 3-3-2
        clap:   "....o.......x...",
        hat:    "x.x.x.x.x.x.x.x.",
        open:   "..............o.",
        shaker: ".o.o.o.o.o.o.o.o",
        rim:    "",
      },
      bass: { inst: "sub", pattern: "1..1..1.1..1..5." },   // 808 kopíruje dembow
      comp: { inst: "pluck", pattern: "...x..x....x..x." },
      arp:  { inst: "bell", pattern: "1..5..8.3..5..8." },
      pad: true,
    };
    return SONG;
  })();

  // ---- country pop (country.js od agenta) ----
  var TAILGATE_LANTERNS = (function () {
    var SONG;
    // Tailgate Lanterns: původní country-pop, G dur, 104 bpm
    // Intro: hvízdaný háček nad G C Em D (kytara brnká, šejkr nese „train beat“)
    var INTRO =
      "B4 .5 D5 .5 G5 1.5 F#5 .5 E5 .5 D5 .5 | E5 1 C5 .5 E5 .5 G5 1 R 1 | " +
      "B4 .5 E5 .5 G5 1.5 F#5 .5 E5 .5 D5 .5 | D5 1 E5 .5 D5 .5 A4 2";
    // Sloka: vyprávění v nízké poloze, fráze po dvou taktech s nádechem
    var VERSE1 =
      "R 1 D4 .5 D4 .5 G4 .5 G4 .5 A4 .5 B4 .5 | A4 1.5 F#4 .5 D4 2 | " +
      "R .5 E4 .5 G4 .5 B4 .5 B4 1 A4 .5 G4 .5 | G4 1 E4 1 R 2 | " +
      "R 1 D4 .5 D4 .5 G4 .5 B4 .5 D5 .5 B4 .5 | A4 1.5 A4 .5 F#4 1 D4 1 | " +
      "E4 .5 G4 .5 A4 1 B4 1 A4 .5 G4 .5 | E4 3 R 1";
    var VERSE2 =
      "R .5 D4 .5 D4 .5 D4 .5 G4 .5 G4 .5 A4 .5 B4 .5 | A4 1 A4 .5 F#4 .5 D4 2 | " +
      "R .5 E4 .5 G4 .5 B4 .5 B4 1 A4 .5 G4 .5 | G4 .5 E4 .5 E4 1 R 2 | " +
      "R .5 D4 .5 G4 .5 G4 .5 B4 1 D5 1 | D5 .5 C5 .5 A4 1 F#4 1 A4 1 | " +
      "G4 .5 F#4 .5 E4 1 G4 1 B4 1 | C5 1.5 B4 .5 G4 2";
    // Předrefrén: opakované tóny stoupají, na Dsus4 → D napětí
    var PRE =
      "B4 .5 B4 .5 B4 .5 C5 .5 B4 1 G4 1 | R .5 C5 .5 C5 .5 C5 .5 E5 1 D5 .5 C5 .5 | " +
      "B4 .5 B4 .5 B4 .5 D5 .5 D5 1 E5 .5 D5 .5 | A4 1 G4 1 F#4 1 A4 1";
    // Refrén: háček = skok G4 → D5 → G5 a dlouhé G5, odpověď krokem dolů; vrchol B5
    var HOOK = "G4 .5 G4 .5 D5 1 G5 2";
    var CHORUS =
      HOOK + " | G5 .5 E5 1 D5 .5 C5 1 R 1 | " +
      "R .5 E5 .5 E5 .5 F#5 .5 G5 1 F#5 .5 E5 .5 | F#5 1 E5 .5 D5 .5 D5 2 | " +
      HOOK + " | G5 .5 E5 1 D5 .5 C5 1 E5 1 | " +
      "R .5 E5 .5 G5 .5 A5 .5 B5 2 | A5 1 G5 1 F#5 .5 E5 .5 D5 1";
    var CHORUS_LAST =
      "G4 .5 B4 .5 D5 1 G5 2 | G5 .5 E5 1 D5 .5 C5 1 R 1 | " +
      "R .5 E5 .5 E5 .5 F#5 .5 G5 1 F#5 .5 E5 .5 | F#5 1 E5 .5 D5 .5 D5 2 | " +
      HOOK + " | G5 .5 E5 1 D5 .5 C5 1 E5 1 | " +
      "R .5 E5 .5 G5 .5 A5 .5 B5 2 | A5 1 G5 1 F#5 1 A5 1";
    // Mezihra: klidnější, bez bicích; sus4 (G5) se rozvede do tercie (F#5)
    var BRIDGE =
      "B4 1.5 A4 .5 G4 1 E4 1 | G4 1.5 E4 .5 E4 2 | " +
      "R .5 D4 .5 G4 .5 A4 .5 B4 1 D5 1 | A4 3 R 1 | " +
      "B4 .5 C5 .5 B4 .5 A4 .5 G4 1 B4 1 | E5 1 D5 1 C5 1 E5 1 | " +
      "D5 .5 E5 .5 G5 3 | F#5 2 R 2";
    // Outro: háček z intra, konec na G
    var OUTRO =
      "B4 .5 D5 .5 G5 1.5 F#5 .5 E5 .5 D5 .5 | E5 1 C5 .5 E5 .5 G5 1 R 1 | " +
      "D5 1 E5 .5 D5 .5 F#5 1 A5 1 | G5 3 R 1";

    // akordy po taktech (chordBeats 2: jeden symbol = půl taktu)
    var bars = function (s) {
      return s.split(",").map(function (b) {
        b = b.trim();
        return b.indexOf(" ") > 0 ? b : b + " -";
      }).join(" ");
    };
    var C_INTRO = bars("G, C, Em, Dsus4 D");
    var C_VERSE = bars("G, D, Em, C, G, D, Em, C");
    var C_PRE = bars("Em, C, G, Dsus4 D");
    var C_CHORUS = bars("G, C, Em, D, G, C, Em, Dsus4 D");
    var C_BRIDGE = bars("Em, C, G, D, Em, C, Dsus4, D");
    var C_OUTRO = bars("G, C, Dsus4 D, G");

    SONG = {
      id: "tailgate-lanterns",
      title: "Tailgate Lanterns",
      dial: "country",
      lang: "en",
      line: "Tailgate lanterns, and you singing off-key",
      bpm: 104, meter: 4, repeats: 1,
      style: "pop",
      swing: 0,
      melody: [INTRO, VERSE1, PRE, CHORUS, VERSE2, PRE, CHORUS, BRIDGE, CHORUS, CHORUS_LAST, OUTRO].join(" | "),
      parts: "iiii vvvvvvvv pppp cccccccc vvvvvvvv pppp cccccccc bbbbbbbb cccccccc cccccccc oooo",
      chordBeats: 2,
      chords: [C_INTRO, C_VERSE, C_PRE, C_CHORUS, C_VERSE, C_PRE, C_CHORUS, C_BRIDGE, C_CHORUS, C_CHORUS, C_OUTRO].join(" "),
      lead: { i: "whistle", v: "guitar", p: "guitar", c: "vox", b: "guitar", o: "whistle" },
      double: "guitar",
      groove: {
        kick:   "x.......x.......",   // stomp na 1 a 3
        snare:  "................",
        clap:   "....x.......x...",   // tlesk na 2 a 4
        hat:    "o.o.o.o.o.o.o.o.",
        open:   "..............o.",
        shaker: "xoxoxoxxxoxoxoxx",   // train beat po šestnáctinách s přízvuky
        rim:    "................",
      },
      bass: { inst: "bass", pattern: "1...5...1...5.3." },   // základ – kvinta
      comp: { inst: "guitar", pattern: "x...x.o...o.x.o." },   // brnkání dolů-dolů-nahoru
      arp: { inst: "pluck", pattern: "1.5.8.5.1.5.8.5." },     // banjo-like rozklad
      pad: true,
    };
    return SONG;
  })();

  // ---- afrobeats (afrobeats.js od agenta) ----
  var HARMATTAN_GLOW = (function () {
    var SONG;
    // Harmattan Glow – afrobeats × amapiano, A moll (dórsky nádech), 112 bpm
    // Háček: synkopa 3-3-2 sestupně po tónech akordu, sekvence o stupeň níž, odpověď stoupá na G5.
    var H1 = "E5 .75 C5 .75 A4 .5 R .5 C5 .25 D5 .25 E5 1";          // „Ea-sy now…“ (Fmaj7)
    var H2 = "D5 .75 B4 .75 G4 .5 R .5 A4 .25 B4 .25 D5 1";          // sekvence o stupeň níž (G)
    var H3 = "R .5 G5 .5 E5 .5 D5 .5 E5 1 D5 .5 B4 .5";              // odpověď (Em7)
    var H4 = "A4 1.5 G4 .5 A4 1 R 1";                                 // dosednutí (Am9)
    var H6 = "D5 .75 B4 .75 G4 .5 R .5 B4 .25 D5 .25 G5 1";          // obměna: vyšvihne se na G5
    var H7 = "E5 .5 G5 .5 R .25 G5 .25 E5 .5 D5 .5 E5 .5 B4 1";
    var H8 = "C5 .75 B4 .75 A4 1.5 R 1";
    var CHORUS = [H1, H2, H3, H4, H1, H6, H7, H8].join(" | ");
    // závěrečný refrén: druhá půlka o oktávu výš
    var H5F = "A5 .75 E5 .75 C5 .5 R .5 E5 .25 F5 .25 G5 1";
    var H6F = "G5 .75 D5 .75 B4 .5 R .5 D5 .25 E5 .25 G5 1";
    var H8F = "C5 .75 B4 .75 A4 2.5";
    var CHORUS_F = [H1, H2, H3, H4, H5F, H6F, H7, H8F].join(" | ");

    var INTRO = [H1, H2, "E5 .75 B4 .75 G4 .5 R 2", "A4 2 R 2"].join(" | ");
    var OUTRO = INTRO;

    var V1 = "R .5 E4 .25 G4 .25 A4 .5 G4 .25 A4 .75 R .5 C5 .5 A4 .5";  // otázka (Am9)
    var V2 = "R .5 F#4 .25 A4 .25 C5 .5 B4 .25 A4 .75 R 1.5";            // (D9)
    var V3 = "R .5 E4 .25 G4 .25 A4 .5 C5 .5 E5 .75 D5 .25 C5 1";         // odpověď
    var V4 = "A4 1.5 F#4 .5 A4 .5 R 1.5";
    var V5B = "R .5 E4 .25 G4 .25 A4 .5 G4 .25 A4 .25 C5 .5 E5 .5 D5 .5 C5 .5";
    var V7 = "R .5 A4 .25 C5 .25 E5 .5 D5 .25 C5 .75 A4 1.5";              // (Fmaj7)
    var V8 = "B4 1 D5 .5 B4 .5 G4 1 R 1";                                   // (G)
    var VERSE1 = [V1, V2, V3, V4, V1, V2, V7, V8].join(" | ");
    var VERSE2 = [V1, V2, V3, V4, V5B, V2, V7, V8].join(" | ");

    var PRE = [
      "F4 .5 A4 .5 R .5 A4 .5 C5 1 A4 1",
      "G4 .5 B4 .5 R .5 B4 .5 D5 1 B4 1",
      "A4 .5 C5 .5 R .5 C5 .5 E5 1 F5 1",
      "D5 .5 E5 .5 F5 .5 G5 1.5 R 1",
    ].join(" | ");

    var BRIDGE = [
      "A4 1.5 C5 .5 D5 2",
      "E5 1.5 D5 .5 B4 2",
      "C5 1 A4 .5 C5 .5 E5 2",
      "R 2 E5 .5 F5 .5 E5 1",
      "F5 1.5 E5 .5 D5 2",
      "G5 1.5 E5 .5 B4 2",
      "C5 1 E5 .5 G5 .5 A5 2",
      "G5 2 R 2",
    ].join(" | ");

    var C_HOOK = "Fmaj7 G Em7 Am9";
    var C_VERSE = "Am9 D9 Am9 D9 Am9 D9 Fmaj7 G";
    var C_PRE = "Dm9 Em7 Fmaj7 G";
    var C_CHORUS = C_HOOK + " " + C_HOOK;
    var C_BRIDGE = "Dm9 Em7 Fmaj7 - Dm9 Em7 Fmaj7 G";

    SONG = {
      id: "harmattan-glow",
      title: "Harmattan Glow",
      dial: "afrobeats",
      lang: "en",
      line: "Easy now, let the log drum carry you home",
      bpm: 112, meter: 4, repeats: 1,
      style: "pop",
      swing: 0.15,
      melody: [INTRO, VERSE1, PRE, CHORUS, VERSE2, PRE, CHORUS, BRIDGE, PRE, CHORUS, CHORUS_F, OUTRO].join(" | "),
      parts: "iiii vvvvvvvv pppp cccccccc vvvvvvvv pppp cccccccc bbbbbbbb pppp cccccccc cccccccc oooo",
      chordBeats: 4,
      chords: [C_HOOK, C_VERSE, C_PRE, C_CHORUS, C_VERSE, C_PRE, C_CHORUS, C_BRIDGE, C_PRE, C_CHORUS, C_CHORUS, C_HOOK].join(" "),
      lead: { i: "marimba", v: "marimba", p: "vox", c: "vox", b: "whistle", o: "marimba" },
      double: "whistle",
      groove: {
        kick:   "x.....x...x..o..",   // afrobeats synkopa
        snare:  "",
        clap:   "....x.......x...",   // 2 a 4
        hat:    "..o...o...o...x.",
        open:   "",
        shaker: "ooxoooxoooxooox.",   // šestnáctiny, přízvuk na „a“
        rim:    "x..x..x.x..x..x.",   // 3-3-2
      },
      bass: { inst: "logdrum", pattern: "1..1....5..8.3.." },
      comp: { inst: "epiano", pattern: "..x...xo..x...x." },
      arp:  { inst: "marimba", pattern: "1..5..8.5..3..5." },
      pad: true,
    };
    return SONG;
  })();

  // ---- K-pop (kpop.js od agenta) ----
  var PAPER_COMET = (function () {
    var SONG;
    // Rádio Indigo, stanice Pop: K-pop / taneční pop. Původní skladba.
    // A moll ve slokách, refrén v A dur (výlet do stejnojmenné duru), poslední refrén o půltón výš (B dur).
    var INTRO = "A4 .25 A4 .25 A4 .5 R .5 E4 .5 A4 .5 B4 .5 C5 1 | C5 .25 C5 .25 C5 .5 R .5 A4 .5 F4 1 R 1 | G4 .25 G4 .25 G4 .5 R .5 E4 .5 G4 .5 A4 .5 G4 1 | D5 .25 D5 .25 D5 .5 R .5 B4 .5 G4 1 R 1";
    var VERSE1 = "R .5 E4 .5 E4 .5 E4 .25 D4 .25 C4 .5 D4 .5 E4 1 | R .5 C4 .5 C4 .5 C4 .25 D4 .25 C4 .5 A3 .5 A3 1 | R .5 G4 .5 G4 .5 G4 .25 A4 .25 G4 .5 E4 .5 E4 1 | D4 .5 E4 .5 D4 1 B3 1 R 1 | R .5 E4 .5 E4 .5 E4 .25 G4 .25 A4 .5 G4 .5 E4 1 | R .5 F4 .5 F4 .5 F4 .25 G4 .25 A4 .5 G4 .5 F4 1 | R .5 E4 .5 G4 .5 B4 .5 C5 .5 G4 .5 E4 1 | D4 .75 D4 .25 B3 .5 D4 .5 G4 1 R 1";
    var VERSE2 = "R .5 E4 .5 E4 .5 E4 .25 D4 .25 C4 .5 D4 .5 E4 1 | R .5 C4 .5 C4 .5 C4 .25 D4 .25 C4 .5 A3 .5 A3 1 | R .5 G4 .5 G4 .5 G4 .25 A4 .25 G4 .5 E4 .5 E4 1 | D4 .5 E4 .5 G4 1 B4 1 R 1 | R .5 E4 .5 E4 .5 E4 .25 G4 .25 A4 .5 G4 .5 E4 1 | R .5 F4 .5 F4 .5 F4 .25 G4 .25 A4 .5 G4 .5 F4 1 | R .5 E4 .5 G4 .5 B4 .5 C5 .5 G4 .5 E4 1 | D4 .75 D4 .25 G4 .5 A4 .5 B4 1 R 1";
    var PRE1 = "A4 .5 A4 .5 A4 .5 G4 .5 F4 .5 A4 .5 D5 1 | B4 .5 B4 .5 B4 .5 A4 .5 G4 .5 B4 .5 E5 1 | C5 .5 C5 .5 C5 .5 D5 .5 C5 .5 A4 .5 F5 1 | E5 .25 E5 .25 E5 .25 E5 .25 G#4 .5 B4 .5 E5 1 R 1";
    var PRE2 = "A4 .5 A4 .5 A4 .5 G4 .5 F4 .5 A4 .5 D5 1 | B4 .5 B4 .5 B4 .5 A4 .5 G4 .5 B4 .5 E5 1 | C5 .5 C5 .5 C5 .5 D5 .5 C5 .5 A4 .5 F5 1 | F5 .25 F5 .25 F5 .25 F5 .25 A4 .5 C5 .5 Eb5 1 R 1";
    var CHORUS = "E5 .5 E5 .25 E5 .25 R .5 C#5 .5 E5 1 A5 1 | G#5 .75 F#5 .25 E5 .5 B4 .5 B4 .5 C#5 .5 R 1 | C#5 .5 C#5 .25 C#5 .25 R .5 A4 .5 C#5 1 F#5 1 | F#5 .75 E5 .25 D5 .5 A4 .5 A4 1 R 1 | E5 .5 E5 .25 E5 .25 R .5 C#5 .5 E5 1 A5 1 | B5 .75 A5 .25 G#5 .5 E5 .5 E5 .5 F#5 .5 G#5 1 | A5 1 G#5 .5 F#5 .5 F#5 1 E5 1 | R .5 D5 .5 E5 .5 F#5 .5 A5 2";
    var POST = "A5 .25 A5 .25 A5 .5 R .5 E5 .5 A5 .5 B5 .5 G#5 1 | B5 .25 B5 .25 B5 .5 R .5 G#5 .5 E5 1 R 1 | A5 .25 A5 .25 A5 .5 R .5 F#5 .5 A5 .5 B5 .5 A5 1 | F#5 .25 F#5 .25 F#5 .5 R .5 E5 .5 D5 1 R 1";
    var BRIDGE = "A4 2 C5 1 B4 1 | A4 2 R 2 | G4 2 E5 1 D5 1 | D5 2 R 2 | E5 .5 E5 .5 R 1 C5 1 E5 1 | F5 .5 F5 .5 R 1 C5 1 A4 1 | D5 .5 D5 .5 R 1 B4 1 D5 1 | R 4";
    var CHORUS_UP = "F5 .5 F5 .25 F5 .25 R .5 D5 .5 F5 1 Bb5 1 | A5 .75 G5 .25 F5 .5 C5 .5 C5 .5 D5 .5 R 1 | D5 .5 D5 .25 D5 .25 R .5 Bb4 .5 D5 1 G5 1 | G5 .75 F5 .25 Eb5 .5 Bb4 .5 Bb4 1 R 1 | F5 .5 F5 .25 F5 .25 R .5 D5 .5 F5 1 Bb5 1 | C6 .75 Bb5 .25 A5 .5 F5 .5 F5 .5 G5 .5 A5 1 | Bb5 1 A5 .5 G5 .5 G5 1 F5 1 | R .5 Eb5 .5 F5 .5 G5 .5 Bb5 2";
    var POST_UP = "Bb5 .25 Bb5 .25 Bb5 .5 R .5 F5 .5 Bb5 .5 C6 .5 A5 1 | C6 .25 C6 .25 C6 .5 R .5 A5 .5 F5 1 R 1 | Bb5 .25 Bb5 .25 Bb5 .5 R .5 G5 .5 Bb5 .5 C6 .5 Bb5 1 | G5 .25 G5 .25 G5 .5 R .5 F5 .5 Eb5 1 R 1";
    var OUTRO = "Bb4 .25 Bb4 .25 Bb4 .5 R .5 G4 .5 Bb4 .5 C5 .5 D5 1 | G4 .25 G4 .25 G4 .5 R .5 Eb4 .5 Bb4 1 R 1 | A4 .25 A4 .25 A4 .5 R .5 F4 .5 C5 1 R 1 | D5 1 Bb4 1 R 2";
    SONG = {
      id: "paper-comet",
      title: "Paper Comet",
      dial: "kpop",
      lang: "ko",
      line: "Fly, 종이 혜성처럼 밤을 날아가, 멈출 수 없어",
      bpm: 124, meter: 4, repeats: 1,
      style: "pop",
      swing: 0,
      melody: [INTRO, VERSE1, PRE1, CHORUS, POST, VERSE2, PRE1, CHORUS, POST,
        BRIDGE, PRE2, CHORUS_UP, POST_UP, POST_UP, OUTRO].join(" | "),
      parts: "iiii vvvvvvvv pppp cccccccc cccc vvvvvvvv pppp cccccccc cccc bbbbbbbb pppp cccccccc cccccccc oooo",
      chordBeats: 4,
      chords: "Am F C G Am F C G Am F C G Dm Em F E A E F#m7 Dmaj7 A E F#m7 Dmaj7 A E F#m7 D Am F C G Am F C G Dm Em F E A E F#m7 Dmaj7 A E F#m7 Dmaj7 A E F#m7 D Am F C G Am F G - Dm Em F F7 Bb F Gm7 Ebmaj7 Bb F Gm7 Ebmaj7 Bb F Gm7 Eb Bb F Gm7 Eb Gm Eb F Bb",
      lead: { i: "pluck", v: "vox", p: "synth", c: "synth", b: "vox", o: "pluck" },
      double: "bell",
      groove: {
        kick:   "x...x...x...x...",
        snare:  "....x.......x...",
        clap:   "....x.......x...",
        hat:    "xox.xox.xox.xox.",
        open:   "..x...x...x...x.",
        shaker: "",
        rim:    "",
      },
      bass: { inst: "synthbass", pattern: "1..1..1.1..1.58." },
      comp: { inst: "stab", pattern: "..x..x....x..x.." },
      arp:  { inst: "pluck", pattern: "1.5.8.5.3.5.8.5." },
      pad: true,
    };
    return SONG;
  })();

  var AI = { cs: "Rádio Indigo a\u00a0AI", en: "Radio Indigo & AI", vi: "Radio Indigo & AI" };
  // žánr do popisku a vyrovnání hlasitosti
  function pop(song, genre, gain) {
    song.genre = genre;
    song.by = AI;
    song.year = "2026";
    song.gain = gain;
    return song;
  }
  var POP = [
    pop(PAPER_SATELLITES, { cs: "synthpop", en: "synth-pop", vi: "synth-pop" }, 0.86),
    pop(NOCHE_LILA, { cs: "reggaeton", en: "reggaeton", vi: "reggaeton" }, 0.62),
    pop(TAILGATE_LANTERNS, { cs: "country pop", en: "country pop", vi: "country pop" }, 0.76),
    pop(HARMATTAN_GLOW, { cs: "afrobeats", en: "Afrobeats", vi: "Afrobeats" }, 0.85),
    pop(PAPER_COMET, { cs: "K-pop", en: "K-pop", vi: "K-pop" }, 0.85),
  ];

  // stanice: první je výchozí (a ukazuje ji visačka na vánoční větvi); dial = stupnice [kód, popisek, jazyk],
  // texts = texty stránky, které se u stanice liší od obecných v radio.js
  var STATIONS = [
    {
      id: "vanoce",
      name: { cs: "Vánoce", en: "Christmas", vi: "Giáng sinh" },
      dial: [["en", "English", "en"], ["cy", "Cymraeg", "cy"], ["la", "Latina", "la"], ["de", "Deutsch", "de"], ["cs", "Čeština", "cs"], ["uk", "Українська", "uk"]],
      songs: SONGS,
    },
    {
      id: "pop",
      name: { cs: "Pop", en: "Pop", vi: "Pop" },
      dial: [["synthpop", "Synthpop"], ["latin", "Latino"], ["country", "Country"], ["afrobeats", "Afrobeats"], ["kpop", "K-pop"]],
      songs: POP,
      texts: {
        title: { cs: "Rádio Indigo — pop nonstop", en: "Radio Indigo — pop, nonstop", vi: "Radio Indigo — nhạc pop phát liên tục" },
        tagline: {
          cs: "Pop nonstop. Pět původních hitů v\u00a0žánrech, které letos hrají nejvíc: synthpop, reggaeton, country, afrobeats a\u00a0K-pop.",
          en: "Pop, nonstop. Five original hits in this year's biggest sounds: synth-pop, reggaeton, country, Afrobeats and K-pop.",
          vi: "Nhạc pop phát liên tục. Năm bản hit nguyên tác theo những dòng nhạc thịnh hành nhất năm nay: synth-pop, reggaeton, country, Afrobeats và K-pop.",
        },
        jingleMeta: { cs: "Za chvíli další hit", en: "Another hit in a moment", vi: "Bản hit tiếp theo sắp bắt đầu" },
        about: {
          cs: "Původní skladby, které pro Rádio Indigo složila umělá inteligence. Nehrají se z\u00a0nahrávek: noty přehrává přímo váš prohlížeč. " +
            "Kdo poslouchá ve stejnou chvíli, slyší totéž, jako u\u00a0opravdového rádia.",
          en: "Original songs composed for Radio Indigo by artificial intelligence. Nothing is streamed from recordings: your browser plays the notes itself. " +
            "Everyone listening at the same moment hears the same thing, just like real radio.",
          vi: "Các bài hát nguyên tác do trí tuệ nhân tạo sáng tác cho Radio Indigo. Không phát từ bản ghi âm: trình duyệt của Quý vị tự chơi từng nốt nhạc. " +
            "Mọi người nghe cùng lúc đều nghe cùng một nội dung, như radio thật.",
        },
      },
    },
  ];

  // „G4 1 A4 .5 R 2" → [["G4", 1], ["A4", 0.5], ["R", 2]]
  function notes(str) {
    var p = str.replace(/\|/g, " ").trim().split(/\s+/), out = [];
    for (var i = 0; i + 1 < p.length; i += 2) out.push([p[i], +p[i + 1]]);
    return out;
  }

  function beats(str) {
    return notes(str).reduce(function (sum, n) { return sum + n[1]; }, 0);
  }

  // délka skladby v s: všechna opakování melodie + doznění
  function length(song) {
    return beats(song.melody) * song.repeats * 60 / song.bpm + TAIL;
  }

  // program stanice: skladby a znělky s časem začátku (s od začátku programu)
  var programs = {};
  function program(station) {
    if (programs[station.id]) return programs[station.id];
    var items = [], t = 0;
    station.songs.forEach(function (song, i) {
      var d = length(song);
      items.push({ type: "song", song: song, index: i, start: t, length: d });
      t += d;
      items.push({ type: "jingle", start: t, length: JINGLE });
      t += JINGLE;
    });
    return (programs[station.id] = { items: items, length: t });
  }

  // co hraje v čase now (s od 1. 1. 1970, výchozí = teď): položka programu a pozice v ní
  function onAir(station, now) {
    var p = program(station), s = now === undefined ? Date.now() / 1000 : now;
    var pos = ((s - EPOCH) % p.length + p.length) % p.length;
    for (var i = 0; i < p.items.length; i++) {
      var it = p.items[i];
      if (pos < it.start + it.length) return { item: it, next: p.items[(i + 1) % p.items.length], pos: pos, offset: pos - it.start };
    }
    return { item: p.items[0], next: p.items[1], pos: pos, offset: 0 };
  }

  window.IndigoRadio = {
    EPOCH: EPOCH,
    JINGLE: JINGLE,
    STATIONS: STATIONS,
    notes: notes,
    beats: beats,
    length: length,
    program: program,
    onAir: onAir,
  };
})();
