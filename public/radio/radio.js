/* Rádio Indigo — přehrávač (radio.indigostudio.cz)
   Stanice a noty jsou v stanice.js. Tady je syntéza nástrojů ve Web Audio, plánování not podle
   „živého" času a rozhraní stránky.

   Živé vysílání: pozice v programu se počítá z hodin (stanice.js, onAir), takže kdo poslouchá
   ve stejnou chvíli, slyší totéž. Aby to platilo i mezi zařízeními: hodiny se srovnají se serverem
   (/radio/cas), počítá se se zpožděním výstupu (reproduktor, Bluetooth), odchylka se průběžně hlídá
   a při nové verzi stanic (stanice.js) se program načte znovu bez přerušení. Puštění = naladění: krátký šum a hvizd ladění, hudba se do toho
   prolne od místa, kde vysílání právě je. Pauza hudbu plynule ztlumí; program mezitím běží dál.
   Na pozadí (jiná karta) se noty plánují víc dopředu, aby hudba nedrhla při zpomalených časovačích. */
(function () {
  var R = window.IndigoRadio;
  if (!R) return;
  var station = R.STATIONS[0], PROGRAM;

  // ---- Texty ----
  var LANGS = ["cs", "en", "vi"];
  var LANG_NAMES = {
    cs: { cs: "čeština", en: "Czech", vi: "tiếng Séc" },
    en: { cs: "angličtina", en: "English", vi: "tiếng Anh" },
    de: { cs: "němčina", en: "German", vi: "tiếng Đức" },
    uk: { cs: "ukrajinština", en: "Ukrainian", vi: "tiếng Ukraina" },
    la: { cs: "latina", en: "Latin", vi: "tiếng Latinh" },
    cy: { cs: "velština", en: "Welsh", vi: "tiếng Wales" },
    es: { cs: "španělština", en: "Spanish", vi: "tiếng Tây Ban Nha" },
    ko: { cs: "korejština", en: "Korean", vi: "tiếng Hàn" },
  };
  var T = {
    cs: {
      title: "Rádio Indigo — vánoční hity nonstop",
      name: "Rádio Indigo",
      live: "Živě",
      stationLabel: "Stanice",
      tagline: "Vánoční hity nonstop. Šest koled v\u00a0šesti jazycích, pro všechny posluchače najednou.",
      now: "Právě hraje",
      next: "Potom",
      play: "Poslouchat",
      pause: "Pozastavit",
      volume: "Hlasitost",
      playlist: "Playlist",
      jingle: "Znělka Rádia Indigo",
      jingleMeta: "Za chvíli další koleda",
      about: "Všechny skladby jsou volná díla. Nehrají se z\u00a0nahrávek: noty přehrává přímo váš prohlížeč. " +
        "Kdo poslouchá ve stejnou chvíli, slyší totéž, jako u\u00a0opravdového rádia.",
      by: "Vysílá Indigo Studio",
      langs: "Jazyk stránky",
      noAudio: "Váš prohlížeč neumí přehrávat zvuk z\u00a0webové stránky. Zkuste prosím jiný prohlížeč.",
      playing: "Právě hraje: ",
      delaySummary: "Hraje rádio pozadu za ostatními zařízeními?",
      delayLabel: "Zpoždění reproduktoru",
      delayAuto: "zjištěno automaticky",
      delayManual: "nastaveno ručně",
      delayReset: "Automaticky",
      delayHelp: "Reproduktory přes AirPlay (HomePod, Apple TV) hrají zhruba o\u00a02\u00a0s později, přes Bluetooth " +
        "o\u00a0zlomek vteřiny. Nastavte zpoždění tak, aby rádio hrálo stejně jako na vašich ostatních zařízeních. " +
        "Volba se uloží v\u00a0tomto prohlížeči.",
    },
    en: {
      title: "Radio Indigo — Christmas hits, nonstop",
      name: "Radio Indigo",
      live: "Live",
      stationLabel: "Station",
      tagline: "Christmas hits, nonstop. Six carols in six languages, for every listener at once.",
      now: "Now playing",
      next: "Up next",
      play: "Listen",
      pause: "Pause",
      volume: "Volume",
      playlist: "Playlist",
      jingle: "Radio Indigo station ID",
      jingleMeta: "Another carol in a moment",
      about: "All songs are in the public domain. Nothing is streamed from recordings: your browser plays the notes itself. " +
        "Everyone listening at the same moment hears the same thing, just like real radio.",
      by: "Broadcast by Indigo Studio",
      langs: "Page language",
      noAudio: "Your browser cannot play sound from a web page. Please try a different browser.",
      playing: "Now playing: ",
      delaySummary: "Is the radio behind your other devices?",
      delayLabel: "Speaker delay",
      delayAuto: "detected automatically",
      delayManual: "set manually",
      delayReset: "Automatic",
      delayHelp: "AirPlay speakers (HomePod, Apple TV) play about 2 s late, Bluetooth a fraction of a second. " +
        "Set the delay so the radio plays in step with your other devices. The setting is saved in this browser.",
    },
    vi: {
      title: "Radio Indigo — nhạc Giáng sinh phát liên tục",
      name: "Radio Indigo",
      live: "Trực tiếp",
      stationLabel: "Kênh",
      tagline: "Nhạc Giáng sinh phát liên tục. Sáu bài thánh ca bằng sáu ngôn ngữ, cho tất cả thính giả cùng lúc.",
      now: "Đang phát",
      next: "Tiếp theo",
      play: "Nghe",
      pause: "Tạm dừng",
      volume: "Âm lượng",
      playlist: "Danh sách phát",
      jingle: "Nhạc hiệu Radio Indigo",
      jingleMeta: "Bài thánh ca tiếp theo sắp bắt đầu",
      about: "Tất cả các bài hát đều thuộc phạm vi công cộng. Không phát từ bản ghi âm: trình duyệt của Quý vị tự chơi từng nốt nhạc. " +
        "Mọi người nghe cùng lúc đều nghe cùng một nội dung, như radio thật.",
      by: "Phát sóng bởi Indigo Studio",
      langs: "Ngôn ngữ trang",
      noAudio: "Trình duyệt của Quý vị không phát được âm thanh từ trang web. Vui lòng thử trình duyệt khác.",
      playing: "Đang phát: ",
      delaySummary: "Radio phát chậm hơn các thiết bị khác của Quý vị?",
      delayLabel: "Độ trễ của loa",
      delayAuto: "tự động phát hiện",
      delayManual: "đặt thủ công",
      delayReset: "Tự động",
      delayHelp: "Loa AirPlay (HomePod, Apple TV) phát chậm khoảng 2 giây, loa Bluetooth chậm một phần giây. " +
        "Quý vị hãy chỉnh độ trễ để radio phát khớp với các thiết bị khác. Thiết lập được lưu trong trình duyệt này.",
    },
  };

  // jazyk: ?lang= (z visačky na webu) → dřívější volba → jazyk prohlížeče (cs/sk → čeština, vi, jinak angličtina)
  function pickLang() {
    var params = new URLSearchParams(location.search), q = params.get("lang");
    if (LANGS.indexOf(q) >= 0) {
      store("radio-lang", q);
      // z adresy jen ?lang=, ?okno=1 musí zůstat (obnovení malého okna)
      params.delete("lang");
      var rest = params.toString();
      history.replaceState(history.state, "", location.pathname + (rest ? "?" + rest : "") + location.hash);
      return q;
    }
    var saved = read("radio-lang");
    if (LANGS.indexOf(saved) >= 0) return saved;
    var list = navigator.languages || [navigator.language || ""];
    for (var i = 0; i < list.length; i++) {
      var l = String(list[i]).toLowerCase().split("-")[0];
      if (l === "cs" || l === "sk") return "cs";
      if (l === "vi") return "vi";
      if (l === "en") return "en";
    }
    return list.length && list[0] ? "en" : "cs";
  }
  function store(k, v) { try { localStorage.setItem(k, v); } catch (err) { /* soukromé okno: nevadí */ } }
  function read(k) { try { return localStorage.getItem(k); } catch (err) { return null; } }
  function forget(k) { try { localStorage.removeItem(k); } catch (err) { /* nevadí */ } }

  var lang = pickLang();
  // texty stanice (stanice.js, texts) mají přednost před obecnými
  var t = function (key) { return station.texts && station.texts[key] ? station.texts[key][lang] : T[lang][key]; };
  var localized = function (v) { return v && typeof v === "object" ? v[lang] : v; };

  // stanice: ?stanice= (visačka na vánoční větvi otevírá Vánoce) → dřívější volba → první (Vánoce)
  function findStation(id) {
    return R.STATIONS.filter(function (s) { return s.id === id; })[0];
  }
  (function pickStation() {
    var params = new URLSearchParams(location.search), q = findStation(params.get("stanice"));
    if (q) {
      // uložit a z adresy odebrat, aby obnovení stránky nepřebilo pozdější přepnutí
      store("radio-station", q.id);
      params.delete("stanice");
      var rest = params.toString();
      history.replaceState(history.state, "", location.pathname + (rest ? "?" + rest : "") + location.hash);
    }
    station = q || findStation(read("radio-station")) || R.STATIONS[0];
    PROGRAM = R.program(station);
  })();

  // ---- Noty a akordy ----
  var PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function midi(n) {
    var m = /^([A-G])([#b]?)(\d)$/.exec(n);
    return 12 * (+m[3] + 1) + PC[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
  }
  var hz = function (m) { return 440 * Math.pow(2, (m - 69) / 12); };

  // akord: hlasy v rozsahu G3–F#4, basa E2–D#3 a její kvinta
  // (nona = 2, v sevřené poloze zní jako sekunda; u nónových akordů se vynechá kvinta)
  var QUALITY = {
    "": [0, 4, 7], m: [0, 3, 7], "7": [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], dim: [0, 3, 6],
    sus2: [0, 2, 7], sus4: [0, 5, 7], add9: [0, 4, 7, 2], "6": [0, 4, 7, 9], m6: [0, 3, 7, 9],
    "9": [0, 4, 10, 2], m9: [0, 3, 10, 2], maj9: [0, 4, 11, 2],
  };
  var pitch = function (l, acc) { return (PC[l] + (acc === "#" ? 1 : acc === "b" ? 11 : 0)) % 12; };
  function chord(sym) {
    var m = /^([A-G])([#b]?)([^/]*)(?:\/([A-G])([#b]?))?$/.exec(sym);
    var root = pitch(m[1], m[2]), q = QUALITY[m[3]] || QUALITY[""];
    var tones = q.map(function (i) {
      return 55 + ((root + i - 7 + 24) % 12);
    }).sort(function (a, b) { return a - b; });
    // basa: základ akordu, nebo tón za lomítkem (C/E)
    var low = 40 + ((root - 4 + 12) % 12), bass = m[4] ? 40 + ((pitch(m[4], m[5]) - 4 + 12) % 12) : low;
    var third = q.indexOf(3) >= 0 ? 3 : q.indexOf(4) >= 0 ? 4 : q[1];
    return { tones: tones, bass: bass, low: low, third: low + third, fifth: bass + 7 > 51 ? bass - 5 : bass + 7 };
  }

  // doprovod podle stylu: add(doba, nástroj, MIDI, délka v dobách, síla), c = akord, b = první doba akordu
  var STYLES = {
    // pochod se saněmi: basa na 1 a 3, akordy na 2 a 4, rolničky po osminách, tichý buben
    march: function (add, c, b) {
      add(b, "bass", c.bass, 0.9, 0.9);
      add(b + 2, "bass", c.fifth, 0.9, 0.8);
      c.tones.forEach(function (m) {
        add(b + 1, "stab", m, 0.5, 0.55);
        add(b + 3, "stab", m, 0.5, 0.55);
      });
      add(b, "kick", 0, 1, 0.55);
      add(b + 2, "kick", 0, 1, 0.4);
      for (var e = 0; e < 8; e++) add(b + e / 2, "sleigh", 0, 0.5, e % 2 ? 0.3 : e % 4 === 2 ? 0.85 : 0.5);
    },
    // ukolébavka ve 3/4: basa, rozložený akord na harfu po osminách a tichý polštář smyčců
    waltz: function (add, c, b) {
      add(b, "bass", c.bass, 2.8, 0.45);
      [c.bass + 12, c.tones[0], c.tones[1], c.tones[2], c.tones[1], c.tones[0]].forEach(function (m, e) {
        add(b + e / 2, "harp", m, 1, e ? 0.3 : 0.4);
      });
      c.tones.forEach(function (m) { add(b, "pad", m, 3, 0.55); });
    },
    // chorál: varhany drží akord, pedál basu
    hymn: function (add, c, b, len) {
      c.tones.forEach(function (m) { add(b, "organ", m, len, 0.6); });
      add(b, "organ", c.bass, len, 0.5);
    },
    // pastorela: dudácká prodleva (song.drone) přes celý takt, tiché akordy a harfa na dobách
    pastorale: function (add, c, b, len, k, song) {
      if (k % 2 === 0) song.drone.split(" ").forEach(function (n) { add(b, "drone", midi(n), 4, 0.8); });
      c.tones.forEach(function (m) { add(b, "pad", m, len, 0.4); });
      add(b, "harp", c.bass + 12, 1, 0.35);
      add(b + 1, "harp", c.tones[1], 1, 0.25);
    },
    // poskakování: basa střídá základ a kvintu, akord a rolničky na druhou dobu
    bounce: function (add, c, b, len, k) {
      add(b, "bass", k % 2 ? c.fifth : c.bass, 0.9, 0.85);
      c.tones.forEach(function (m) { add(b + 1, "stab", m, 0.45, 0.5); });
      add(b + 1, "sleigh", 0, 0.5, 0.45);
    },
  };

  // skladba → události [čas v s od začátku skladby, nástroj, MIDI, délka v s, síla]
  function compile(song) {
    if (song.style === "pop") return compilePop(song);
    var spb = 60 / song.bpm, per = R.beats(song.melody), melody = R.notes(song.melody), ev = [], seed = 7, level = song.gain || 1;
    // lidský dotek: pár milisekund a pár procent síly sem tam (pevná řada, u všech posluchačů stejná)
    var rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    var add = function (beat, inst, m, len, v) {
      ev.push({ t: Math.max(0, beat * spb + (rnd() - 0.5) * 0.012), i: inst, m: m, d: len * spb, v: v * level * (0.93 + 0.14 * rnd()) });
    };
    // melodie s přízvukem: první doba taktu nejsilnější, doby silnější než mezi nimi
    var accent = function (b) { var p = b % song.meter; return p === 0 ? 1 : p % 1 === 0 ? 0.9 : 0.8; };
    var voice = function (list, base, inst, v) {
      var b = base;
      list.forEach(function (n) {
        if (n[0] !== "R") add(b, inst, midi(n[0]), n[1], v * accent(b - base));
        b += n[1];
      });
    };
    var chords = song.chords ? song.chords.trim().split(/\s+/) : [];
    for (var r = 0; r < song.repeats; r++) {
      var base = r * per;
      voice(melody, base, song.lead[r % song.lead.length], 1);
      (song.voices || []).forEach(function (v) { voice(R.notes(v.notes), base, v.inst, 0.75); });
      chords.forEach(function (sym, k) {
        if (sym !== "-") STYLES[song.style](add, chord(sym), base + k * song.chordBeats, song.chordBeats, k, song);
      });
    }
    return ev;
  }

  // pop: skladba po taktech, každý takt patří části (parts: intro, sloka, předrefrén, refrén, bridge,
  // outro) a ta určuje, které vrstvy hrají; bicí a doprovod jsou šestnáctinové vzorce pro jeden takt
  var LAYERS = {
    i: { comp: 1, arp: 1, hat: 1 },
    v: { drums: 1, bass: 1, comp: 1 },
    p: { drums: 1, kick: 0, bass: 1, comp: 1, arp: 1 },
    c: { drums: 1, bass: 1, comp: 1, arp: 1, pad: 1, double: 1, open: 1 },
    b: { comp: 1, pad: 1, bass: 0.6 },
    o: { comp: 1, arp: 1, hat: 1 },
  };
  var DRUMS = { kick: "kick808", snare: "snare", clap: "clap", hat: "hat", open: "open", shaker: "shaker", rim: "rim" };
  function drumOn(L, layer) {
    if (layer === "open") return !!L.open;
    if (layer === "kick" && L.kick === 0) return false;
    return !!(L.drums || (layer === "hat" && L.hat));
  }
  function compilePop(song) {
    var spb = 60 / song.bpm, ev = [], seed = 11, level = song.gain || 1, swing = song.swing || 0;
    var rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    // liché šestnáctiny o kus později (shuffle), drobné lidské odchylky v čase a síle
    var sw = function (beat) {
      var s = Math.round(beat * 4);
      return Math.abs(beat * 4 - s) < 1e-6 && s % 2 ? beat + swing * 0.25 : beat;
    };
    var add = function (beat, inst, m, len, v) {
      ev.push({ t: Math.max(0, sw(beat) * spb + (rnd() - 0.5) * 0.008), i: inst, m: m, d: len * spb, v: v * level * (0.94 + 0.12 * rnd()) });
    };
    var parts = song.parts.replace(/\s+/g, ""), bars = parts.length;
    var leadOf = function (p) { return typeof song.lead === "string" ? song.lead : song.lead[p]; };
    // melodie: nástroj podle části, kde nota začíná; v refrénu případně zdvojená o oktávu výš
    var b = 0;
    R.notes(song.melody).forEach(function (n) {
      var p = parts[Math.floor(b / 4)] || "c", pos = b % 4;
      if (n[0] !== "R") {
        var v = pos === 0 ? 1 : pos % 1 === 0 ? 0.92 : 0.85, m = midi(n[0]);
        add(b, leadOf(p), m, n[1], v);
        if (song.double && LAYERS[p].double) add(b, song.double, m + 12, n[1], 0.32 * v);
      }
      b += n[1];
    });
    // akordy po dobách („-" = předchozí akord trvá)
    var syms = song.chords.trim().split(/\s+/), at = [], cur = null;
    syms.forEach(function (sym, k) {
      var fresh = sym !== "-";
      if (fresh) cur = chord(sym);
      for (var i = 0; i < song.chordBeats; i++) at.push({ c: cur, fresh: fresh && i === 0 });
    });
    var chordAt = function (beat) { return (at[Math.floor(beat)] || at[at.length - 1]).c; };
    // délka tónu ve vzorci: krok + následující „-"
    var span = function (pat, s) { var n = 1; while (s + n < 16 && pat[s + n] === "-") n++; return n / 4; };
    var STEP = { 1: 0, 3: 1, 5: 2 };
    for (var k = 0; k < bars; k++) {
      var L = LAYERS[parts[k]] || LAYERS.c;
      for (var s = 0; s < 16; s++) {
        var beat = k * 4 + s / 4, c = chordAt(beat), ch;
        Object.keys(song.groove || {}).forEach(function (layer) {
          var x = (song.groove[layer] || "")[s];
          if ((x === "x" || x === "o") && drumOn(L, layer)) add(beat, DRUMS[layer], 0, 0.25, x === "x" ? 1 : 0.5);
        });
        if (L.bass && song.bass && "1358".indexOf(ch = song.bass.pattern[s]) >= 0) {
          var bm = ch === "1" ? c.bass : ch === "3" ? c.third : ch === "5" ? c.low + 7 : c.bass + 12;
          add(beat, song.bass.inst, bm, span(song.bass.pattern, s), 0.9 * L.bass);
        }
        if (L.comp && song.comp && ((ch = song.comp.pattern[s]) === "x" || ch === "o")) {
          var len = span(song.comp.pattern, s), cv = ch === "x" ? 0.8 : 0.5, strum = song.comp.inst === "guitar";
          // kytara: brnknutí po strunách, na dobu dolů, mezi dobami nahoru
          var order = strum && s % 4 ? c.tones.slice().reverse() : c.tones;
          if (strum) order = [c.low + 12].concat(order);
          order.forEach(function (m, j) { add(beat + (strum ? j * 0.025 : 0), song.comp.inst, m, len, cv); });
        }
        if (L.arp && song.arp && "1358".indexOf(ch = song.arp.pattern[s]) >= 0) {
          add(beat, song.arp.inst, (ch === "8" ? c.tones[0] + 12 : c.tones[STEP[ch]]) + 12, 0.4, 0.42);
        }
      }
      // táhlé smyčce v refrénu a bridgi: od každé změny akordu do další (nejdéle do konce taktu)
      if (L.pad && song.pad) {
        for (var d = 0; d < 4; d++) {
          var a = at[k * 4 + d];
          if (!a || !(a.fresh || d === 0)) continue;
          var e = d + 1;
          while (e < 4 && at[k * 4 + e] && !at[k * 4 + e].fresh) e++;
          a.c.tones.forEach(function (m) { add(k * 4 + d, "pad", m, e - d, 0.7); });
        }
      }
    }
    return ev;
  }

  // znělka popu: vzestupný syntezátor, úder bicích a akord
  function popJingle() {
    var ev = [];
    [60, 64, 67, 72, 76].forEach(function (m, k) { ev.push({ t: k * 0.1, i: "pluck", m: m, d: 0.3, v: 0.8 }); });
    [72, 76, 79].forEach(function (m) { ev.push({ t: 0.6, i: "synth", m: m, d: 1.4, v: 0.55 }); });
    [60, 64, 67].forEach(function (m) { ev.push({ t: 0.6, i: "pad", m: m, d: 2, v: 0.9 }); });
    ev.push({ t: 0.6, i: "kick808", m: 0, d: 0.3, v: 1 }, { t: 0.6, i: "clap", m: 0, d: 0.3, v: 0.8 });
    ev.push({ t: 0.6, i: "synthbass", m: 48, d: 1.6, v: 0.8 }, { t: 0.6, i: "bell", m: 84, d: 2, v: 0.6 });
    return ev;
  }

  // znělka: zatřesení rolničkami, vzestupné zvonky a akord
  function jingle() {
    if (station.id === "pop") return popJingle();
    var ev = [], i;
    for (i = 0; i < 10; i++) ev.push({ t: i * 0.07, i: "sleigh", m: 0, d: 0.1, v: 0.35 + 0.4 * (i % 2) });
    [72, 76, 79, 84, 88].forEach(function (m, k) { ev.push({ t: 0.2 + k * 0.13, i: "glock", m: m, d: 0.5, v: 0.8 }); });
    [72, 76, 79].forEach(function (m) { ev.push({ t: 0.95, i: "bell", m: m, d: 2, v: 0.55 }); });
    [60, 64, 67].forEach(function (m) { ev.push({ t: 0.95, i: "pad", m: m, d: 2.2, v: 0.8 }); });
    ev.push({ t: 0.95, i: "bass", m: 48, d: 2, v: 0.6 });
    return ev;
  }

  // celý program jako jedna seřazená řada událostí (čas v s od začátku programu)
  function schedule() {
    var all = [];
    PROGRAM.items.forEach(function (it) {
      (it.type === "song" ? compile(it.song) : jingle()).forEach(function (e) {
        e.t += it.start;
        all.push(e);
      });
    });
    return all.sort(function (a, b) { return a.t - b.t; });
  }

  // ---- Nástroje (Web Audio) ----
  var AC = window.AudioContext || window.webkitAudioContext;
  var ctx, chainIn, fader, master, analyser, noise, session, bus, events;

  function osc(type, f, t, end, dest, detune) {
    var o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = f;
    if (detune) o.detune.value = detune;
    o.connect(dest);
    o.start(t);
    o.stop(end);
    return o;
  }
  function gain(dest, value) {
    var g = ctx.createGain();
    g.gain.value = value === undefined ? 1 : value;
    g.connect(dest);
    return g;
  }
  function filter(type, f, dest, q) {
    var b = ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    if (q) b.Q.value = q;
    b.connect(dest);
    return b;
  }
  // stereo: -1 vlevo, 1 vpravo (bez StereoPanneru zůstane mono)
  function pan(dest, p) {
    if (!ctx.createStereoPanner) return dest;
    var n = ctx.createStereoPanner();
    n.pan.value = p;
    n.connect(dest);
    return n;
  }
  // obálka: náběh, pokles na úroveň držení, držení do konce noty, přirozené (exponenciální) doznění
  function envelope(g, t, end, peak, attack, hold, release) {
    var a = Math.min(t + attack, end), s = Math.min(a + 0.25, end);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, a);
    g.gain.linearRampToValueAtTime(peak * hold, s);
    g.gain.setValueAtTime(peak * hold, end);
    g.gain.exponentialRampToValueAtTime(0.0001, end + release);
  }

  // zvonkové nástroje = součet doznívajících sinusovek (poměr frekvence, síla, doznění v s)
  function partials(f, t, amp, list, dest) {
    var stretch = f < 262 ? 1.4 : 1;
    list.forEach(function (p) {
      if (f * p[0] > 15000) return;
      var g = gain(dest, 0), dec = p[2] * stretch;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(amp * p[1], t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
      osc("sine", f * p[0], t, t + dec + 0.05, g);
    });
  }

  // drnknutí: pila a trojúhelník přes zavírající se filtr (harfa, kytara, krátký akord)
  function pluck(f, t, amp, dest, len, bright) {
    var g = gain(dest, 0), lp = filter("lowpass", f, g, bright ? 2 : 0.7);
    lp.frequency.setValueAtTime(Math.min(9000, f * (bright ? 10 : 5)), t);
    lp.frequency.exponentialRampToValueAtTime(Math.max(180, f * 1.1), t + len * 0.6);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(amp, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    osc("sawtooth", f, t, t + len + 0.05, lp);
    osc("triangle", f, t, t + len + 0.05, gain(lp, 0.8));
  }

  // sólový nástroj s vibratem: žesťový (dvě rozladěné pily, filtr se otevře) nebo flétna (sinus)
  function lead(f, t, d, amp, dest, flute) {
    var end = t + Math.max(0.08, d * 0.92), release = flute ? 0.32 : 0.22, stop = end + release + 0.05;
    var g = gain(dest, 0), lp = filter("lowpass", f * 4, g, 0.8), depth = ctx.createGain();
    osc("sine", 5.2, t, stop, depth);
    depth.gain.setValueAtTime(0, t);
    depth.gain.linearRampToValueAtTime(flute ? 10 : 7, t + 0.6);
    var voices = flute ? [["sine", 0, 1], ["triangle", 1200, 0.1]] : [["sawtooth", -7, 0.5], ["sawtooth", 7, 0.5]];
    voices.forEach(function (v) { depth.connect(osc(v[0], f, t, stop, gain(lp, v[2]), v[1]).detune); });
    if (!flute) {
      lp.frequency.setValueAtTime(f * 1.5, t);
      lp.frequency.linearRampToValueAtTime(f * 6.5, t + 0.06);
      lp.frequency.linearRampToValueAtTime(f * 4, t + 0.4);
    } else {
      // dech: tichý šum kolem druhé harmonické, aby flétna nebyla čistá sinusovka
      var air = ctx.createBufferSource();
      air.buffer = noise;
      air.loop = true;
      air.connect(filter("bandpass", f * 2, gain(g, 0.16), 0.9));
      air.start(t, Math.random() * 0.5);
      air.stop(stop);
    }
    envelope(g, t, end, amp, flute ? 0.07 : 0.035, 0.8, release);
  }

  // úder šumu přes filtr (bicí): náběh, exponenciální doznění
  function noiseHit(t, amp, type, f, q, decay, dest, attack) {
    var s = ctx.createBufferSource(), g = gain(dest, 0);
    s.buffer = noise;
    s.connect(filter(type, f, g, q));
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(amp, t + (attack || 0.001));
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    s.start(t, Math.random() * 0.7);
    s.stop(t + decay + 0.02);
  }
  // doznívající obálka (piano, 808): náběh, pokles k úrovni sustain, po konci noty rychlé doznění
  function decay(g, t, end, peak, fall, rest, release) {
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.004);
    g.gain.setTargetAtTime(peak * rest, t + 0.004, fall);
    g.gain.setTargetAtTime(0, end, release);
  }

  var INST = {
    bell: function (f, t, d, v, dest) { partials(f, t, 0.3 * v, [[1, 1, 1.8], [2, 0.16, 0.6], [3, 0.05, 0.3], [6.27, 0.05, 0.12]], dest); },
    glock: function (f, t, d, v, dest) { partials(f, t, 0.2 * v, [[1, 1, 1.1], [2.76, 0.3, 0.35], [5.4, 0.12, 0.12], [8.93, 0.05, 0.06]], dest); },
    pluck: function (f, t, d, v, dest) { pluck(f, t, 0.16 * v, dest, f < 200 ? 1.6 : 1.2, true); },
    harp: function (f, t, d, v, dest) { pluck(f, t, 0.13 * v, dest, 1.6, false); },
    stab: function (f, t, d, v, dest) { pluck(f, t, 0.09 * v, dest, 0.3, true); },
    brass: function (f, t, d, v, dest) { lead(f, t, d, 0.14 * v, dest, false); },
    flute: function (f, t, d, v, dest) { lead(f, t, d, 0.2 * v, dest, true); },
    // smyčce: dvě rozladěné pily, každá na jednu stranu
    pad: function (f, t, d, v, dest) {
      var end = t + d, g = gain(dest, 0), lp = filter("lowpass", 1500, g, 0.5);
      osc("sawtooth", f, t, end + 1, pan(lp, -0.6), -8);
      osc("sawtooth", f, t, end + 1, pan(lp, 0.6), 8);
      envelope(g, t, end, 0.045 * v, 0.35, 1, 0.9);
    },
    // dudy: bzučivá pila a čtverec, noty se překrývají, takže prodleva zní bez přerušení
    drone: function (f, t, d, v, dest) {
      var end = t + d, g = gain(dest, 0), lp = filter("lowpass", 900, g, 1.5);
      osc("sawtooth", f, t, end + 0.5, pan(lp, -0.3), -4);
      osc("square", f, t, end + 0.5, gain(pan(lp, 0.3), 0.4), 4);
      envelope(g, t, end, 0.03 * v, 0.12, 1, 0.4);
    },
    organ: function (f, t, d, v, dest) {
      var end = t + d * 0.96, g = gain(dest, 0);
      [[1, 1, 0], [2, 0.5, -0.35], [3, 0.22, 0.35], [4, 0.18, 0]].forEach(function (p) {
        osc("sine", f * p[0], t, end + 0.4, gain(pan(g, p[2]), p[1]));
      });
      envelope(g, t, end, 0.09 * v, 0.025, 1, 0.3);
    },
    bass: function (f, t, d, v, dest) {
      var end = t + Math.max(0.1, d * 0.92), g = gain(dest, 0), lp = filter("lowpass", 700, g);
      osc("triangle", f, t, end + 0.3, lp);
      osc("sine", f, t, end + 0.3, lp);
      envelope(g, t, end, 0.32 * v, 0.008, 0.55, 0.25);
    },
    // rolničky: šum nad 6,5 kHz ve třech rychlých cinknutích
    sleigh: function (f, t, d, v, dest) {
      var s = ctx.createBufferSource(), g = gain(dest, 0), peak = filter("peaking", 9500, g, 2), a = 0.1 * v;
      peak.gain.value = 8;
      var hp = filter("highpass", 6500, peak);
      s.buffer = noise;
      s.connect(hp);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(a, t + 0.002);
      g.gain.exponentialRampToValueAtTime(a * 0.2, t + 0.016);
      g.gain.linearRampToValueAtTime(a * 0.8, t + 0.02);
      g.gain.exponentialRampToValueAtTime(a * 0.15, t + 0.034);
      g.gain.linearRampToValueAtTime(a * 0.6, t + 0.038);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      s.start(t, Math.random() * 0.7);
      s.stop(t + 0.25);
    },
    // ---- pop ----
    // syntezátor: dvě rozladěné pily do stran a čtverec o oktávu níž, filtr se při úderu otevře
    synth: function (f, t, d, v, dest) {
      var end = t + Math.max(0.08, d * 0.9), g = gain(dest, 0), lp = filter("lowpass", f * 3, g, 1.2);
      lp.frequency.setValueAtTime(f * 2, t);
      lp.frequency.linearRampToValueAtTime(Math.min(12000, f * 8), t + 0.02);
      lp.frequency.exponentialRampToValueAtTime(f * 3, t + 0.35);
      osc("sawtooth", f, t, end + 0.3, gain(pan(lp, -0.25), 0.5), -9);
      osc("sawtooth", f, t, end + 0.3, gain(pan(lp, 0.25), 0.5), 9);
      osc("square", f / 2, t, end + 0.3, gain(lp, 0.22));
      envelope(g, t, end, 0.22 * v, 0.008, 0.7, 0.18);
    },
    // „vokál“: pila přes tři formanty samohlásky á, s vibratem, které se rozjede až na delším tónu
    vox: function (f, t, d, v, dest) {
      var end = t + Math.max(0.1, d * 0.94), stop = end + 0.35, g = gain(dest, 0), src = ctx.createGain();
      [[730, 1.6, 5], [1090, 1, 7], [2440, 0.45, 9]].forEach(function (p) { src.connect(filter("bandpass", p[0], gain(g, p[1]), p[2])); });
      var depth = ctx.createGain();
      osc("sine", 5.4, t, stop, depth);
      depth.gain.setValueAtTime(0, t);
      depth.gain.linearRampToValueAtTime(0, t + 0.15);
      depth.gain.linearRampToValueAtTime(16, t + 0.6);
      var o = osc("sawtooth", f, t, stop, src);
      o.frequency.setValueAtTime(f * 0.985, t);
      o.frequency.exponentialRampToValueAtTime(f, t + 0.06);
      depth.connect(o.detune);
      depth.connect(osc("sine", f, t, stop, gain(g, 0.3)).detune);
      envelope(g, t, end, 0.125 * v, 0.03, 0.85, 0.18);
    },
    // pískání: čistý sinus s vibratem, tón se do noty mírně vytáhne zespodu
    whistle: function (f, t, d, v, dest) {
      var end = t + Math.max(0.08, d * 0.9), stop = end + 0.25, g = gain(dest, 0), depth = ctx.createGain();
      osc("sine", 6, t, stop, depth);
      depth.gain.setValueAtTime(0, t);
      depth.gain.linearRampToValueAtTime(20, t + 0.4);
      var o = osc("sine", f, t, stop, g);
      o.frequency.setValueAtTime(f * 0.95, t);
      o.frequency.exponentialRampToValueAtTime(f, t + 0.05);
      depth.connect(o.detune);
      noiseHit(t, 0.012 * v, "bandpass", f, 6, Math.max(0.1, d), g, 0.03);
      envelope(g, t, end, 0.13 * v, 0.025, 0.85, 0.1);
    },
    marimba: function (f, t, d, v, dest) { partials(f, t, 0.39 * v, [[1, 1, 0.6], [4, 0.2, 0.12], [9.9, 0.05, 0.03]], dest); },
    // elektrické piano (rhodes): FM, při úderu jasné, pak měkké
    epiano: function (f, t, d, v, dest) {
      var end = t + Math.max(0.15, d * 0.95), g = gain(dest, 0), mod = ctx.createGain();
      var car = osc("sine", f, t, end + 0.6, g);
      osc("sine", f, t, end + 0.6, mod);
      mod.connect(car.frequency);
      mod.gain.setValueAtTime(f * 1.4, t);
      mod.gain.exponentialRampToValueAtTime(f * 0.1, t + 0.7);
      partials(f, t, 0.025 * v, [[7, 1, 0.08]], dest);
      decay(g, t, end, 0.14 * v, 0.6, 0.35, 0.1);
    },
    // akustická kytara: brnknutí tlumenější než harfa
    guitar: function (f, t, d, v, dest) { pluck(f, t, 0.12 * v, dest, Math.min(1.4, d + 0.5), false); },
    // syntezátorová basa: pila a čtverec, filtr se po úderu zavře, sinus pro hloubku
    synthbass: function (f, t, d, v, dest) {
      var end = t + Math.max(0.08, d * 0.9), g = gain(dest, 0), lp = filter("lowpass", f * 6, g, 3);
      lp.frequency.setValueAtTime(f * 9, t);
      lp.frequency.exponentialRampToValueAtTime(f * 2.5, t + 0.2);
      osc("sawtooth", f, t, end + 0.2, gain(lp, 0.5));
      osc("square", f, t, end + 0.2, gain(lp, 0.3), 7);
      osc("sine", f, t, end + 0.2, gain(g, 0.6));
      envelope(g, t, end, 0.22 * v, 0.004, 0.75, 0.07);
    },
    // 808: sinus s úderem shora a dlouhým dozvukem, vyšší harmonická, aby byl slyšet i z malých reproduktorů
    sub: function (f, t, d, v, dest) {
      var end = t + Math.max(0.2, d * 0.95), g = gain(dest, 0), o = osc("sine", f, t, end + 0.4, g);
      o.frequency.setValueAtTime(f * 2, t);
      o.frequency.exponentialRampToValueAtTime(f, t + 0.04);
      osc("triangle", f * 2, t, end + 0.4, gain(g, 0.14));
      decay(g, t, end, 0.42 * v, 0.5, 0.55, 0.07);
    },
    // log drum (amapiano): dřevěný klouzavý tón, krátký a důrazný
    logdrum: function (f, t, d, v, dest) {
      var end = t + Math.max(0.12, Math.min(d, 0.7)), g = gain(dest, 0), lp = filter("lowpass", 1300, g, 2);
      var o = osc("sine", f * 2, t, end + 0.3, lp), q = osc("square", f * 2, t, end + 0.3, gain(lp, 0.18));
      [o, q].forEach(function (x) {
        x.frequency.setValueAtTime(f * 3, t);
        x.frequency.exponentialRampToValueAtTime(f * 2, t + 0.05);
      });
      osc("sine", f, t, end + 0.3, gain(g, 0.5));
      decay(g, t, end, 0.3 * v, 0.18, 0.3, 0.05);
    },
    kick808: function (f, t, d, v, dest) {
      var g = gain(dest, 0), o = osc("sine", 150, t, t + 0.4, g);
      o.frequency.exponentialRampToValueAtTime(48, t + 0.1);
      g.gain.setValueAtTime(0.45 * v, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      noiseHit(t, 0.05 * v, "lowpass", 3500, 0.7, 0.015, dest);
    },
    snare: function (f, t, d, v, dest) {
      noiseHit(t, 0.17 * v, "highpass", 1400, 0.7, 0.17, dest);
      var g = gain(dest, 0), o = osc("triangle", 200, t, t + 0.12, g);
      o.frequency.exponentialRampToValueAtTime(150, t + 0.08);
      g.gain.setValueAtTime(0.22 * v, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    },
    // tlesknutí: tři rychlé záblesky šumu a krátký dozvuk
    clap: function (f, t, d, v, dest) {
      var s = ctx.createBufferSource(), g = gain(dest, 0), a = 0.3 * v;
      s.buffer = noise;
      s.connect(filter("bandpass", 1150, g, 1.1));
      g.gain.setValueAtTime(0, t);
      for (var i = 0; i < 3; i++) {
        g.gain.setValueAtTime(a, t + i * 0.011);
        g.gain.exponentialRampToValueAtTime(a * 0.12, t + i * 0.011 + 0.009);
      }
      g.gain.setValueAtTime(a * 0.85, t + 0.033);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      s.start(t, Math.random() * 0.7);
      s.stop(t + 0.25);
    },
    hat: function (f, t, d, v, dest) { noiseHit(t, 0.07 * v, "highpass", 7500, 0.8, 0.045, dest); },
    open: function (f, t, d, v, dest) { noiseHit(t, 0.05 * v, "highpass", 7000, 0.8, 0.3, dest, 0.004); },
    shaker: function (f, t, d, v, dest) { noiseHit(t, 0.05 * v, "bandpass", 5500, 1.2, 0.07, dest, 0.012); },
    rim: function (f, t, d, v, dest) {
      var g = gain(dest, 0);
      osc("triangle", 480, t, t + 0.05, g);
      osc("sine", 1750, t, t + 0.05, gain(g, 0.5));
      g.gain.setValueAtTime(0.2 * v, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
    },
    kick: function (f, t, d, v, dest) {
      var g = gain(dest, 0), o = osc("sine", 130, t, t + 0.3, g);
      o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
      g.gain.setValueAtTime(0.45 * v, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    },
  };

  // kde kdo sedí (stereo): zvonky a rolničky vpravo, harfa a drnkání vlevo, sóla a basa uprostřed
  var PAN = {
    bell: 0.4, glock: 0.5, sleigh: 0.55, stab: 0.25, pluck: -0.3, harp: -0.5, brass: 0.1, flute: -0.1,
    guitar: -0.4, epiano: -0.2, marimba: 0.3, whistle: 0.1, hat: 0.3, open: 0.3, shaker: -0.4, rim: -0.25, clap: 0.08,
  };
  function buses(dest) {
    var out = {};
    Object.keys(PAN).forEach(function (k) { out[k] = pan(dest, PAN[k]); });
    return out;
  }

  function init(offline) {
    if (offline) ctx = offline;
    else try { ctx = new AC({ latencyHint: "playback" }); } catch (err) { ctx = new AC(); }
    // řetězec: vstup → (přímo + dozvuk) → korekce → jemná komprese → stmívač (pauza) → hlasitost
    //   → pojistka proti přebuzení → analyzátor → výstup
    analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    analyser.smoothingTimeConstant = 0.78;
    analyser.connect(ctx.destination);
    // pojistka: zasáhne jen špičky těsně pod nulou, jinak signál nechá být
    var limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -1.5;
    limit.knee.value = 0;
    limit.ratio.value = 20;
    limit.attack.value = 0.002;
    limit.release.value = 0.12;
    limit.connect(analyser);
    master = gain(limit, volumeGain());
    fader = gain(master, 0);
    // jemné „slepení“ celku: nízký poměr, měkké koleno a pomalý náběh, takže údery projdou
    var comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -24;
    comp.knee.value = 30;
    comp.ratio.value = 1.8;
    comp.attack.value = 0.03;
    comp.release.value = 0.4;
    comp.connect(gain(fader, 1.2));
    // korekce: trochu tepla dole a vzduchu nahoře
    var air = filter("highshelf", 6000, comp);
    air.gain.value = 3;
    var warm = filter("lowshelf", 160, air);
    warm.gain.value = 2;
    var hp = filter("highpass", 40, warm);
    chainIn = gain(hp, 0.82);
    // dozvuk sálu: šum s doznívajícím koncem, výšky odeznívají dřív než basy, každý kanál jinak
    var len = Math.floor(ctx.sampleRate * 2.8), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (var c = 0; c < 2; c++) {
      var d = ir.getChannelData(c), y = 0;
      for (var i = 0; i < len; i++) {
        var k = i / len;
        y += (1 - 0.85 * k) * ((Math.random() * 2 - 1) - y);
        d[i] = y * Math.pow(1 - k, 3);
      }
    }
    var verb = ctx.createConvolver();
    verb.buffer = ir;
    var pre = ctx.createDelay(0.1);
    pre.delayTime.value = 0.022;
    pre.connect(verb);
    verb.connect(filter("lowpass", 7000, gain(warm, 0.3)));
    hp.connect(pre);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    var n = noise.getChannelData(0);
    for (i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
    events = schedule();
  }

  // naladění: šum přes pásmovou propust a hvizd, které během vteřiny utichnou
  function tune(t) {
    var s = ctx.createBufferSource(), g = gain(master, 0), bp = filter("bandpass", 2500, g, 1.2);
    s.buffer = noise;
    s.loop = true;
    s.connect(bp);
    bp.frequency.exponentialRampToValueAtTime(900, t + 1.1);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.09, t + 0.05);
    g.gain.linearRampToValueAtTime(0.05, t + 0.6);
    g.gain.linearRampToValueAtTime(0, t + 1.3);
    s.start(t);
    s.stop(t + 1.4);
    var wg = gain(master, 0), w = osc("sine", 2600, t, t + 1, wg);
    w.frequency.exponentialRampToValueAtTime(600, t + 0.9);
    wg.gain.setValueAtTime(0, t);
    wg.gain.linearRampToValueAtTime(0.02, t + 0.1);
    wg.gain.linearRampToValueAtTime(0, t + 0.9);
  }

  // ---- Vysílání ----
  var playing = false, timer = 0, anchorCtx = 0, anchorPos = 0, idx = 0, lap = 0, synced = 0, settle = 4;
  var mod = function (a, b) { return ((a % b) + b) % b; };
  var livePos = function (s) { return mod(s - R.EPOCH, PROGRAM.length); };

  // čas podle serveru: hodiny zařízení se mohou o kus lišit, server je pro všechny stejný
  var skew = 0;
  function nowS() { return Date.now() / 1000 + skew; }
  // pár dotazů na /radio/cas, platí ten s nejkratší odezvou (polovina odezvy = cesta zpět)
  function syncClock() {
    var best = null, n = 0;
    (function ask() {
      var t0 = Date.now();
      fetch("/radio/cas", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) {
        var t1 = Date.now(), rtt = t1 - t0;
        if (typeof j.t === "number" && rtt < 1500 && (!best || rtt < best.rtt)) best = { rtt: rtt, skew: (j.t - (t0 + t1) / 2) / 1000 };
        if (++n < 4) return ask();
        if (best) skew = best.skew;
      }).catch(function () { /* bez spojení zůstanou hodiny zařízení */ });
    })();
  }

  // zpoždění mezi naplánováním a zvukem z reproduktoru: zjištěné prohlížečem (Safari zpoždění AirPlay
  // nehlásí), nebo ruční, které si posluchač nastaví (má přednost)
  var manual = parseFloat(read("radio-delay"));
  if (!(manual >= 0 && manual <= 3)) manual = null;
  function autoLatency() {
    if (!ctx) return 0;
    var l = (ctx.baseLatency || 0) + (ctx.outputLatency || 0);
    return l > 0 && l < 4 ? l : 0;
  }
  function latency() { return manual !== null ? manual : autoLatency(); }

  // pozice v programu, kterou je teď slyšet
  function position() { return livePos(nowS()); }

  // o kolik zvuk utekl živému vysílání (s); kladné = napřed
  function drift() {
    var d = anchorPos + ctx.currentTime - anchorCtx - livePos(nowS() + latency());
    return mod(d + PROGRAM.length / 2, PROGRAM.length) - PROGRAM.length / 2;
  }

  function firstAt(pos) {
    var lo = 0, hi = events.length;
    while (lo < hi) {
      var mid = (lo + hi) >> 1;
      if (events[mid].t < pos) lo = mid + 1;
      else hi = mid;
    }
    return lo % events.length;
  }

  // noty na nejbližší vteřinu dopředu (na pozadí na osm), přesné načasování obstará zvukové vlákno
  function tick() {
    var now = ctx.currentTime, horizon = now + (document.hidden ? 8 : 1);
    // zvuk se rozešel s vysíláním (uspaný telefon, přerušení, jiné hodiny, nově známé zpoždění): znovu naladit
    if (now - synced > settle && Math.abs(drift()) > 0.25) return resync();
    for (var n = 0; n < 5000; n++) {
      var e = events[idx], when = anchorCtx + lap * PROGRAM.length + e.t - anchorPos;
      if (when > horizon) break;
      if (when >= now - 0.03) INST[e.i](e.m ? hz(e.m) : 0, Math.max(when, now), e.d, e.v, bus[e.i] || session);
      if (++idx === events.length) {
        idx = 0;
        lap++;
      }
    }
  }

  function start() {
    if (!AC || playing) return;
    if (!ctx) init();
    // iPhone: hrát i s přepínačem tichého režimu (zvuk je to, oč si posluchač řekl)
    if (navigator.audioSession) try { navigator.audioSession.type = "playback"; } catch (err) { /* starší Safari */ }
    playing = true;
    var p = ctx.resume();
    if (p && p.catch) p.catch(function () {});
    var now = ctx.currentTime;
    // první kontrola už po vteřině: zpoždění výstupu (AirPlay ~2 s) prohlížeč zjistí až po rozběhnutí
    // zvuku a případný skok pak zakryje šum ladění
    begin(now, 1.2);
    fader.gain.cancelScheduledValues(now);
    fader.gain.setValueAtTime(0, now);
    fader.gain.linearRampToValueAtTime(0.15, now + 0.5);
    fader.gain.linearRampToValueAtTime(1, now + 1.6);
    tune(now);
    timer = setInterval(tick, 100);
    tick();
    render(true);
    syncClock();
    checkVersion();
  }

  // nová relace not od místa, kde vysílání právě je (s ohledem na zpoždění výstupu)
  function begin(now, wait) {
    session = gain(chainIn, 0);
    session.gain.setValueAtTime(0, now);
    session.gain.linearRampToValueAtTime(1, now + 0.12);
    bus = buses(session);
    synced = now;
    settle = wait;
    anchorCtx = now + 0.08;
    anchorPos = livePos(nowS() + 0.08 + latency());
    idx = firstAt(anchorPos);
    lap = idx === 0 && events[0].t < anchorPos ? 1 : 0;
  }

  // přeladění za chodu: rozehrané noty rychle ztlumit a navázat na živé vysílání
  function resync() {
    var now = ctx.currentTime, old = session;
    old.gain.cancelScheduledValues(now);
    old.gain.setValueAtTime(old.gain.value, now);
    old.gain.linearRampToValueAtTime(0, now + 0.12);
    setTimeout(function () { old.disconnect(); }, 300);
    begin(now, 4);
    tick();
  }

  // nová verze stanic (přibyla skladba): bez ní by tohle zařízení počítalo s jinou délkou programu
  var version = null;
  function checkVersion() {
    fetch("/radio/stanice.js", { cache: "no-cache" }).then(function (r) {
      var v = r.ok && r.headers.get("ETag");
      if (!v) return;
      if (version === null) version = v;
      else if (v !== version) reloadStations(v);
    }).catch(function () {});
  }
  function reloadStations(v) {
    var sc = document.createElement("script");
    sc.src = "/radio/stanice.js?v=" + encodeURIComponent(v);
    sc.onload = function () {
      if (!window.IndigoRadio || window.IndigoRadio === R) return;
      version = v;
      R = window.IndigoRadio;
      station = findStation(station.id) || R.STATIONS[0];
      PROGRAM = R.program(station);
      if (ctx) events = schedule();
      translate();
      if (playing) resync();
    };
    document.head.appendChild(sc);
  }

  function pause() {
    if (!playing) return;
    playing = false;
    clearInterval(timer);
    var now = ctx.currentTime, old = session;
    fader.gain.cancelScheduledValues(now);
    fader.gain.setValueAtTime(fader.gain.value, now);
    fader.gain.linearRampToValueAtTime(0, now + 0.35);
    setTimeout(function () {
      old.disconnect();
      if (!playing) ctx.suspend();
    }, 450);
    render(true);
  }

  // hlasitost: posuvník 0–100, ucho slyší zhruba kvadraticky
  var vol = document.getElementById("vol");
  var saved = parseInt(read("radio-volume"), 10);
  if (vol && saved >= 0 && saved <= 100) vol.value = saved;
  function volumeGain() { return vol ? Math.pow(vol.value / 100, 2) : 0.64; }

  // ---- Rozhraní ----
  var $ = function (id) { return document.getElementById(id); };
  var el = {
    play: $("play"), playLabel: $("play-label"), title: $("title"), sub: $("sub"), meta: $("meta"), line: $("line"),
    bar: $("bar"), time: $("time"), next: $("next"), needle: $("needle"), list: $("playlist"), viz: $("viz"),
    status: $("status"), station: $("station"), noAudio: $("noaudio"),
  };
  var clock = function (s) { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2); };

  function translate() {
    document.documentElement.lang = lang;
    document.title = t("title");
    [].forEach.call(document.querySelectorAll("[data-t]"), function (n) { n.textContent = t(n.getAttribute("data-t")); });
    [].forEach.call(document.querySelectorAll("[data-set-lang]"), function (b) {
      b.setAttribute("aria-pressed", String(b.getAttribute("data-set-lang") === lang));
    });
    var langs = document.querySelector(".langs");
    if (langs) langs.setAttribute("aria-label", t("langs"));
    var home = document.querySelector(".brand");
    if (home) home.href = "https://indigostudio.cz" + (lang === "cs" ? "/" : "/" + lang + "/");
    [].forEach.call(document.querySelectorAll(".home-link"), function (a) { a.href = home.href; });
    stations();
    dial();
    playlist();
    shown = null;
    render(true);
  }

  // „angličtina · James Lord Pierpont, 1857"
  function credit(song) {
    if (song.genre) return localized(song.genre) + " · " + localized(song.by) + (song.year ? ", " + song.year : "");
    return LANG_NAMES[song.lang][lang] + " · " + localized(song.by) + (song.year ? ", " + song.year : "");
  }

  function playlist() {
    if (!el.list) return;
    el.list.innerHTML = "";
    station.songs.forEach(function (song) {
      var li = document.createElement("li");
      li.setAttribute("data-song", song.id);
      li.innerHTML =
        '<span class="chip chip-' + song.lang + '" title="' + LANG_NAMES[song.lang][lang] + '">' + song.lang.toUpperCase() + "</span>" +
        '<span class="pl-name"><span class="pl-title" lang="' + song.lang + '"></span><span class="pl-meta"></span></span>' +
        '<span class="pl-eq" aria-hidden="true"><i></i><i></i><i></i></span>' +
        '<span class="pl-len">' + clock(R.length(song)) + "</span>";
      li.querySelector(".pl-title").textContent = song.title + (song.sub ? " (" + song.sub + ")" : "");
      li.querySelector(".pl-meta").textContent = credit(song);
      el.list.appendChild(li);
    });
  }

  var shown = null, lastNeedle = null;
  function render(force) {
    var air = R.onAir(station, R.EPOCH + position()), it = air.item, song = it.song;
    if (force || shown !== it) {
      shown = it;
      el.title.textContent = song ? song.title : t("jingle");
      el.title.lang = song ? song.lang : lang;
      el.sub.textContent = song && song.sub ? song.sub : "";
      el.sub.hidden = !(song && song.sub);
      el.meta.textContent = song ? credit(song) : t("jingleMeta");
      // první verš v uvozovkách podle jazyka stránky
      el.line.textContent = song ? (lang === "cs" ? "„" + song.line + "“" : "“" + song.line + "”") : "";
      el.line.lang = song ? song.lang : lang;
      el.line.hidden = !song;
      // další skladba (znělky se přeskakují)
      var i = PROGRAM.items.indexOf(it), next;
      do next = PROGRAM.items[(i = (i + 1) % PROGRAM.items.length)]; while (next.type !== "song");
      next = next.song;
      el.next.textContent = next.title + (next.sub ? " (" + next.sub + ")" : "");
      el.next.lang = next.lang;
      [].forEach.call(el.list ? el.list.children : [], function (li) {
        if (song && li.getAttribute("data-song") === song.id) li.setAttribute("aria-current", "true");
        else li.removeAttribute("aria-current");
      });
      // ručička na stupnici jazyků (při znělce zůstane, kde byla)
      if (song && (song.dial || song.lang) !== lastNeedle) needle(song.dial || song.lang);
      if (playing && el.status) el.status.textContent = t("playing") + el.title.textContent;
      mediaSession(song);
    }
    el.bar.style.transform = "scaleX(" + Math.min(1, air.offset / it.length).toFixed(4) + ")";
    el.time.textContent = clock(air.offset) + " / " + clock(it.length);
    if (force) {
      document.documentElement.classList.toggle("is-playing", playing);
      el.play.setAttribute("aria-pressed", String(playing));
      el.playLabel.textContent = playing ? t("pause") : t("play");
    }
  }

  // přepínač stanic: tlačítko pro každou stanici ze stanice.js
  function stations() {
    var box = document.getElementById("stations");
    if (!box) return;
    box.setAttribute("aria-label", T[lang].stationLabel);
    box.innerHTML = "";
    R.STATIONS.forEach(function (st) {
      var b = document.createElement("button");
      b.type = "button";
      b.textContent = localized(st.name);
      b.setAttribute("aria-pressed", String(st === station));
      b.addEventListener("click", function () { tuneTo(st); });
      box.appendChild(b);
    });
  }

  // stupnice podle stanice (jazyky koled, žánry popu)
  function dial() {
    var scale = document.querySelector(".dial-scale");
    if (!scale || scale.getAttribute("data-station") === station.id) return;
    scale.setAttribute("data-station", station.id);
    scale.innerHTML = "";
    station.dial.forEach(function (d) {
      var sp = document.createElement("span");
      sp.setAttribute("data-dial", d[0]);
      if (d[2]) sp.lang = d[2];
      sp.textContent = d[1];
      scale.appendChild(sp);
    });
    lastNeedle = null;
  }

  // přeladění na jinou stanici: šum ladění a hned živé vysílání té stanice
  function tuneTo(st) {
    if (st === station) return;
    station = st;
    store("radio-station", st.id);
    PROGRAM = R.program(station);
    if (ctx) events = schedule();
    translate();
    if (playing) {
      tune(ctx.currentTime);
      resync();
    }
  }

  function needle(code) {
    var label = document.querySelector('[data-dial="' + code + '"]');
    if (!label || !el.needle) return;
    lastNeedle = code;
    var box = label.parentNode.getBoundingClientRect(), r = label.getBoundingClientRect();
    if (!box.width) return;
    el.needle.style.left = ((r.left + r.width / 2 - box.left) / box.width * 100).toFixed(2) + "%";
    [].forEach.call(document.querySelectorAll("[data-dial]"), function (n) { n.classList.toggle("is-on", n === label); });
  }

  function mediaSession(song) {
    if (!("mediaSession" in navigator) || !window.MediaMetadata) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: song ? song.title : t("jingle"),
        artist: song ? localized(song.by) : t("name"),
        album: t("name") + " · " + localized(station.name),
        artwork: [{ src: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
      });
      navigator.mediaSession.playbackState = playing ? "playing" : "paused";
    } catch (err) { /* metadata nejsou povinná */ }
  }

  // ---- Vizualizace: sloupce spektra v mřížce reproduktoru ----
  var bins = null, bars = [], vizCtx = el.viz && el.viz.getContext ? el.viz.getContext("2d") : null;
  var still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  function draw(time) {
    if (!vizCtx) return;
    var c = el.viz, dpr = Math.min(2, window.devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight;
    if (!w || !h) return;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
    }
    var n = Math.max(12, Math.min(32, Math.floor(w / 14))), gap = 4 * dpr, bw = (c.width - gap * (n - 1)) / n;
    if (playing && analyser) {
      if (!bins) bins = new Uint8Array(analyser.frequencyBinCount);
      analyser.getByteFrequencyData(bins);
    }
    vizCtx.clearRect(0, 0, c.width, c.height);
    var grad = vizCtx.createLinearGradient(0, c.height, 0, 0);
    grad.addColorStop(0, "#ffb547");
    grad.addColorStop(0.55, "#ff5fa2");
    grad.addColorStop(1, "#b899ff");
    vizCtx.fillStyle = grad;
    for (var i = 0; i < n; i++) {
      var target = 0.04;
      if (playing && bins) {
        // logaritmická pásma 70 Hz – 9 kHz
        var nyq = ctx.sampleRate / 2, f0 = 70 * Math.pow(9000 / 70, i / n), f1 = 70 * Math.pow(9000 / 70, (i + 1) / n);
        var a = Math.floor(f0 / nyq * bins.length), b = Math.max(a + 1, Math.floor(f1 / nyq * bins.length)), sum = 0;
        for (var k = a; k < b; k++) sum += bins[k];
        target = Math.min(0.92, Math.pow(sum / (b - a) / 255, 2.2) * (0.75 + 0.9 * i / n));
      } else if (!still) {
        target = 0.05 + 0.03 * Math.sin(time / 600 + i * 0.7);
      }
      bars[i] = bars[i] === undefined ? target : bars[i] + (target - bars[i]) * (target > bars[i] ? 0.5 : 0.18);
      var bh = Math.max(3 * dpr, bars[i] * c.height);
      vizCtx.beginPath();
      if (vizCtx.roundRect) vizCtx.roundRect(i * (bw + gap), c.height - bh, bw, bh, Math.min(bw / 2, 4 * dpr));
      else vizCtx.rect(i * (bw + gap), c.height - bh, bw, bh);
      vizCtx.fill();
    }
  }

  // ---- Zpoždění reproduktoru (ruční posun pro AirPlay a Bluetooth) ----
  var delay = { range: $("delay-range"), value: $("delay-value"), mode: $("delay-mode"), reset: $("delay-reset") };
  var shownDelay = null, resyncTimer = 0;
  function secs(v) { var x = v.toFixed(2); return (lang === "en" ? x : x.replace(".", ",")) + "\u00a0s"; }
  function delayUI() {
    if (!delay.range) return;
    var v = Math.round(latency() * 20) / 20, key = v + "|" + (manual !== null) + "|" + lang;
    if (key === shownDelay) return;
    shownDelay = key;
    delay.range.value = v;
    delay.range.setAttribute("aria-valuetext", secs(v));
    delay.value.textContent = secs(v);
    delay.mode.textContent = t(manual !== null ? "delayManual" : "delayAuto");
    delay.reset.hidden = manual === null;
  }
  // změna za chodu: přeladit, až posluchač přestane posuvníkem hýbat
  function setDelay(v) {
    manual = v;
    if (v === null) forget("radio-delay");
    else store("radio-delay", v.toFixed(2));
    delayUI();
    clearTimeout(resyncTimer);
    if (playing) resyncTimer = setTimeout(function () { if (playing) resync(); }, 250);
  }
  if (delay.range) {
    delay.range.addEventListener("input", function () { setDelay(parseFloat(delay.range.value)); });
    delay.reset.addEventListener("click", function () { setDelay(null); });
  }

  function frame(time) {
    if (!document.hidden) {
      render(false);
      delayUI();
      draw(time);
    }
    requestAnimationFrame(frame);
  }

  // ---- Start ----
  translate();
  if (!AC) {
    el.play.disabled = true;
    el.noAudio.hidden = false;
  }
  el.play.addEventListener("click", function () {
    if (playing) pause();
    else start();
  });
  if (vol) {
    vol.addEventListener("input", function () {
      store("radio-volume", vol.value);
      if (master) master.gain.setTargetAtTime(volumeGain(), ctx.currentTime, 0.03);
    });
  }
  [].forEach.call(document.querySelectorAll("[data-set-lang]"), function (b) {
    b.addEventListener("click", function () {
      lang = b.getAttribute("data-set-lang");
      store("radio-lang", lang);
      translate();
    });
  });
  // visačka na webu studia přepíná stanici v už otevřeném malém okně (zpráva z okna, které ho otevřelo)
  window.addEventListener("message", function (e) {
    if (!/^https:\/\/(www\.)?indigostudio\.cz$|^http:\/\/localhost(:\d+)?$/.test(e.origin)) return;
    var st = e.data && e.data.radio === "station" && findStation(e.data.id);
    if (st) tuneTo(st);
  });
  // mezerník kdekoliv mimo ovládací prvky = play / pauza
  document.addEventListener("keydown", function (e) {
    if (e.key !== " " || e.target.closest("button, input, a, select, textarea")) return;
    e.preventDefault();
    el.play.click();
  });
  // návrat na kartu (časovače na pozadí běží pomaleji): probudit uspaný zvuk (telefon), hned doplánovat
  // a ověřit hodiny i verzi stanic
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) return;
    if (playing) {
      if (ctx.state !== "running") ctx.resume().catch(function () {});
      tick();
    }
    syncClock();
    checkVersion();
  });
  syncClock();
  checkVersion();
  setInterval(function () { syncClock(); checkVersion(); }, 5 * 60 * 1000);
  window.addEventListener("resize", function () { if (lastNeedle) needle(lastNeedle); });
  if ("mediaSession" in navigator) {
    try {
      navigator.mediaSession.setActionHandler("play", start);
      navigator.mediaSession.setActionHandler("pause", pause);
      navigator.mediaSession.setActionHandler("stop", pause);
    } catch (err) { /* starší prohlížeč */ }
  }
  requestAnimationFrame(frame);
})();
