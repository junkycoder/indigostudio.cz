/* Rádio Indigo — stanice a jejich playlisty (radio.indigostudio.cz)
   Sdílí je přehrávač (radio.js) i visačka na vánoční větvi (vanoce.js), která ukazuje, co právě hraje.

   Všechny skladby jsou volná díla (melodie i texty starší než sto let, autoři zemřeli před více než
   70 lety). Nic se nestahuje jako nahrávka: noty přehrává prohlížeč syntézou ve Web Audio.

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
   - gain: vyrovnání hlasitosti mezi skladbami (1 = beze změny; flétna a varhany jsou tišší než rolničky) */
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

  var STATIONS = [
    {
      id: "vanoce",
      name: { cs: "Vánoce", en: "Christmas", vi: "Giáng sinh" },
      songs: SONGS,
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
