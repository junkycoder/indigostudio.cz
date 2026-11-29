/* Kniha návštěv: odeslání zápisu bez opuštění stránky a počet znaků vzkazu.
   Bez JS formulář funguje dál (POST /api/kniha → 303 zpět s ?kniha=, hlášku vloží Worker).
   Texty v jazyce stránky bere z data-* atributů formuláře, skript je pro všechny jazyky stejný.
   Připojit: <script src="/kniha.js" defer></script> */
(function () {
  var form = document.querySelector(".gb-form");
  if (!form) return;
  var f = form.elements;
  var msg = form.querySelector(".gb-msg");
  var btn = form.querySelector('button[type="submit"]');
  var count = form.querySelector("[data-count]");

  function say(text, kind) {
    msg.textContent = text;
    msg.className = "gb-msg" + (kind ? " " + kind : "");
  }
  function left() {
    if (count) count.textContent = f.message.value.length + " / " + f.message.maxLength;
  }
  f.message.addEventListener("input", left);
  left();

  // hláška po odeslání bez JS zůstane, parametr z adresy ale uklidíme, ať se po obnovení neukazuje znovu
  if (/[?&]kniha=/.test(location.search)) {
    history.replaceState(null, "", location.pathname + "#zapsat");
  }

  form.addEventListener("submit", function (e) {
    if (!window.fetch || !window.JSON) return;
    e.preventDefault();
    var data = {
      lang: f.lang.value,
      name: f.name.value,
      place: f.place.value,
      message: f.message.value,
      company: f.company.value
    };
    btn.disabled = true;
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
          form.reset();
          left();
        } else {
          say(d.error || form.dataset.offline, "err");
        }
      })
      .catch(function () { say(form.dataset.offline, "err"); })
      .then(function () { btn.disabled = false; });
  });

  // vlastní zápis je hned vidět s poznámkou, že čeká na schválení (jen u autora, do obnovení stránky)
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    n.className = cls;
    if (text) n.textContent = text;
    return n;
  }
  function showPending(d) {
    var list = document.querySelector(".gb-list .entries");
    if (!list || d.company) return;
    var li = el("li", "entry is-pending");
    var head = el("p", "entry-head");
    head.appendChild(el("strong", "entry-name", d.name.trim()));
    if (d.place.trim()) head.appendChild(el("span", "entry-place", d.place.trim()));
    head.appendChild(el("span", "entry-badge", form.dataset.pending));
    li.appendChild(head);
    li.appendChild(el("p", "entry-text", d.message.trim()));
    var empty = list.querySelector(".entry-empty");
    if (empty) empty.remove();
    list.insertBefore(li, list.firstChild);
  }
})();
