/* Kniha návštěv jako chat: odeslání zprávy bez opuštění stránky a výběr emoji.
   Bez JS formulář funguje dál (POST /api/kniha → 303 zpět s ?kniha=, hlášku vloží Worker).
   Texty v jazyce stránky bere z data-* atributů formuláře, skript je pro všechny jazyky stejný.
   Připojit: <script src="/kniha.js" defer></script> */
(function () {
  var EMOJI = ["👋", "😊", "😄", "😂", "😉", "😍", "🥰", "🤔", "😎", "🙏", "👍", "👏", "🙌", "💜",
    "❤️", "🔥", "✨", "🎉", "🚀", "💡", "☕", "🍻", "🎄", "🎁", "❄️", "💻", "📱", "🤖"];

  var chat = document.querySelector(".chat");
  if (!chat) return;
  var form = chat.querySelector(".chat-form");
  var log = chat.querySelector(".chat-log");
  var msg = chat.querySelector(".gb-msg");
  var send = form.querySelector(".chat-send");
  var f = form.elements;

  function say(text, kind) {
    msg.textContent = text;
    msg.className = "gb-msg" + (kind ? " " + kind : "");
  }

  // hláška po odeslání bez JS zůstane, parametr z adresy ale uklidíme, ať se po obnovení neukazuje znovu
  if (/[?&]kniha=/.test(location.search)) {
    history.replaceState(null, "", location.pathname + location.hash);
  }

  form.addEventListener("submit", function (e) {
    if (!window.fetch || !window.JSON) return;
    e.preventDefault();
    var data = { lang: f.lang.value, from: f.from.value, name: f.name.value, message: f.message.value, company: f.company.value };
    send.disabled = true;
    say(form.dataset.sending, "");
    fetch(form.getAttribute("action"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    })
      .then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function (d) {
        if (d.ok) {
          say(d.message, "ok");
          showPending(data);
          f.message.value = "";
          f.message.focus();
        } else {
          say(d.error || form.dataset.offline, "err");
        }
      })
      .catch(function () { say(form.dataset.offline, "err"); })
      .then(function () { send.disabled = false; });
  });

  // stejný výpočet barvy přezdívky jako na serveru (src/kniha.js → hue)
  function hue(name) {
    var h = 0;
    for (var i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
    return h % 360;
  }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }

  // vlastní zpráva je hned vidět s poznámkou, že čeká na schválení (jen u autora, do obnovení stránky)
  function showPending(d) {
    if (!log || d.company) return;
    var name = d.name.trim().replace(/\s+/g, " ");
    var li = el("li", "line msg pending");
    var time = el("time", "time", new Date().toLocaleTimeString(document.documentElement.lang, { hour: "2-digit", minute: "2-digit", hour12: false }));
    var nick = el("span", "nick");
    nick.style.setProperty("--h", hue(name));
    nick.appendChild(el("span", "", name));
    var text = el("span", "text", d.message.trim());
    text.appendChild(el("span", "pending-tag", form.dataset.pending));
    li.appendChild(time);
    li.appendChild(nick);
    li.appendChild(text);
    var empty = log.querySelector(".line.empty");
    if (empty) empty.remove();
    // log je column-reverse: první v HTML = dole
    log.insertBefore(li, log.firstChild);
    log.scrollTop = 0;
  }

  // ---- „Celá historie" z úvodu: kniha v menším samostatném okně jako u starých webových chatů ----
  // Chrome a Edge: okno „obraz v obraze" (Document Picture-in-Picture) — bez adresního řádku, drží se
  // nad ostatními okny, uvnitř je stránka knihy v režimu okna (?okno=1) v rámu přes celé okno.
  // Ostatní prohlížeče: vyskakovací okno. Na telefonu, s modifikátorem (nová karta) nebo když se okno
  // otevřít nepodaří, se odkaz otevře normálně jako stránka.
  var popup = chat.querySelector(".chat-link[data-okno]");
  if (popup) {
    popup.addEventListener("click", function (e) {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (window.matchMedia("(max-width: 760px)").matches) return;
      var src = popup.dataset.okno;
      var w = Math.min(880, screen.availWidth);
      var h = Math.min(640, screen.availHeight);

      if ("documentPictureInPicture" in window) {
        e.preventDefault();
        var open = window.documentPictureInPicture.window;
        // stránka smí mít jen jedno takové okno: knihu ukázat, malé rádio z vánoční visačky nahradit
        if (open && open.document.documentElement.getAttribute("data-okno") === "kniha") { open.focus(); return; }
        window.documentPictureInPicture.requestWindow({ width: w, height: h })
          .then(function (pip) { fillPip(pip, src); })
          .catch(function () { openPopup(src, w, h) || (location.href = popup.href); });
        return;
      }
      if (openPopup(src, w, h)) e.preventDefault();
    });
  }

  function openPopup(src, w, h) {
    var left = Math.round((screen.availLeft || 0) + (screen.availWidth - w) / 2);
    var top = Math.round((screen.availTop || 0) + (screen.availHeight - h) / 3);
    var win = window.open(src, "indigo-kniha", "popup,width=" + w + ",height=" + h + ",left=" + left + ",top=" + top);
    if (win) win.focus();
    return !!win;
  }

  function fillPip(pip, src) {
    var doc = pip.document;
    doc.documentElement.setAttribute("data-okno", "kniha");
    doc.documentElement.lang = document.documentElement.lang;
    doc.title = chat.querySelector(".chat-room").textContent + " — Indigo Studio";
    var style = doc.createElement("style");
    // barva pozadí stránky, ať okno při načítání nebliká bíle
    style.textContent = "html, body { margin: 0; height: 100%; background: " + getComputedStyle(document.body).backgroundColor + "; }" +
      " iframe { display: block; width: 100%; height: 100%; border: 0; }";
    doc.head.appendChild(style);
    var frame = doc.createElement("iframe");
    frame.src = src;
    frame.title = doc.title;
    doc.body.appendChild(frame);
  }

  // ---- výběr emoji ----
  var toggle = form.querySelector(".chat-emoji-toggle");
  var panel = form.querySelector(".chat-emoji");
  if (!toggle || !panel) return;
  EMOJI.forEach(function (ch) {
    var b = el("button", "", ch);
    b.type = "button";
    b.setAttribute("aria-label", ch);
    // fokus zůstane v poli zprávy, ať jde psát dál
    b.addEventListener("mousedown", function (e) { e.preventDefault(); });
    b.addEventListener("click", function () {
      var input = f.message;
      var start = input.selectionStart == null ? input.value.length : input.selectionStart;
      var end = input.selectionEnd == null ? start : input.selectionEnd;
      if (input.value.length + ch.length <= input.maxLength) input.setRangeText(ch, start, end, "end");
      close();
      input.focus();
    });
    panel.appendChild(b);
  });
  toggle.hidden = false;

  function open() {
    panel.hidden = false;
    toggle.setAttribute("aria-expanded", "true");
  }
  function close() {
    panel.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
  }
  toggle.addEventListener("mousedown", function (e) { e.preventDefault(); });
  toggle.addEventListener("click", function () { panel.hidden ? open() : close(); });
  document.addEventListener("click", function (e) {
    if (!panel.hidden && !panel.contains(e.target) && e.target !== toggle) close();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !panel.hidden) { close(); f.message.focus(); }
  });
})();

/* „Neměřit mě": tlačítko v sekci Jak měříme návštěvnost (#jak-pocitame). Uloží cookie mereni=ne,
   podle které server ani skript /mereni.js tento prohlížeč neměří a počítadlo ho nezapočte.
   Cookie vznikne jen na žádost návštěvníka. Texty v jazyce stránky jsou v data-* atributech. */
(function () {
  var box = document.querySelector("[data-mereni-volba]");
  if (!box) return;
  var btn = box.querySelector(".mereni-btn");
  var stav = box.querySelector(".mereni-stav");
  var d = box.dataset;
  var nav = navigator;
  if (nav.globalPrivacyControl || nav.doNotTrack === "1" || window.doNotTrack === "1") {
    stav.textContent = d.signal;
    return;
  }
  function off() { return /(?:^|;\s*)mereni=ne(?:;|$)/.test(document.cookie); }
  function render(done) {
    btn.textContent = off() ? d.on : d.off;
    stav.textContent = done ? (off() ? d.doneOff : d.doneOn) : (off() ? d.stateOff : "");
  }
  btn.addEventListener("click", function () {
    var domain = /(^|\.)indigostudio\.cz$/.test(location.hostname) ? "; Domain=indigostudio.cz" : "";
    var secure = location.protocol === "https:" ? "; Secure" : "";
    document.cookie = off()
      ? "mereni=; Max-Age=0; Path=/" + domain + secure + "; SameSite=Lax"
      : "mereni=ne; Max-Age=34560000; Path=/" + domain + secure + "; SameSite=Lax";
    render(true);
  });
  btn.hidden = false;
  render(false);
})();
