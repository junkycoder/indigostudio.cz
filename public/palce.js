// Palce nahoru/dolů pod články. V HTML stačí prázdný prvek
//   <div class="palce no-print" data-palce="prd"></div>
// (hodnota = česká adresa článku bez lomítka, stejná ve všech jazycích) a <script src="/palce.js" defer>.
// Výsledek drží Worker (src/palce.js, začíná na 42). Čtenář = náhodný klíč v localStorage, žádná cookie.
// Klíč i hlas se uloží až prvním kliknutím na palec, samotné čtení článku do zařízení nic neukládá.
(() => {
  const box = document.querySelector("[data-palce]");
  if (!box) return;
  const article = box.dataset.palce;
  const lang = (document.documentElement.lang || "cs").slice(0, 2);
  const T = {
    cs: { q: "Pomohl vám tento článek?", up: "Palec nahoru", down: "Palec dolů", n: "Výsledek" },
    en: { q: "Was this article helpful?", up: "Thumbs up", down: "Thumbs down", n: "Score" },
    vi: { q: "Bài viết này có hữu ích với Quý khách không?", up: "Thích", down: "Không thích", n: "Điểm" },
  };
  const t = T[lang] || T.cs;

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch {} },
  };
  let id = store.get("palce-id");
  // klíč čtenáře vznikne až s prvním hlasem
  const ensureId = () => {
    if (!/^[a-f0-9]{32}$/.test(id || "")) {
      id = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
      store.set("palce-id", id);
    }
    return id;
  };
  const key = `palce:${article}`;
  let mine = Number(store.get(key)) || 0;
  let count = null;

  const thumb =
    '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M7 10v12"/><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"/></svg>';

  const style = document.createElement("style");
  style.textContent = `
    .palce { display: flex; flex-direction: column; align-items: center; gap: 0.9rem; margin: clamp(2rem, 5vh, 3rem) auto 0; padding-block: clamp(1.6rem, 4vh, 2.4rem); border-top: 1px solid var(--border); text-align: center; }
    .palce-q { margin: 0; font-size: 1.05rem; font-weight: 600; color: var(--fg); }
    .palce-row { display: flex; align-items: center; gap: clamp(1rem, 4vw, 1.6rem); }
    .palce-btn { display: grid; place-items: center; width: 4.25rem; height: 4.25rem; padding: 0; border-radius: 50%; border: 2px solid var(--accent); background: var(--accent-soft); color: var(--accent); cursor: pointer; transition: transform .15s ease, background .15s ease, color .15s ease; -webkit-tap-highlight-color: transparent; touch-action: manipulation; }
    .palce-btn:hover { transform: translateY(-2px); }
    .palce-btn:active { transform: scale(.94); }
    .palce-btn[aria-pressed="true"] { background: var(--accent); color: var(--bg); }
    .palce-btn.down svg { transform: rotate(180deg); }
    .palce-n { min-width: 3.2ch; font-size: clamp(2.2rem, 7vw, 2.8rem); font-weight: 700; line-height: 1; color: var(--accent); font-variant-numeric: tabular-nums; }
    @media (prefers-reduced-motion: reduce) { .palce-btn { transition: none; } .palce-btn:hover, .palce-btn:active { transform: none; } }
    @media print { .palce { display: none !important; } }
  `;
  document.head.appendChild(style);

  box.setAttribute("role", "group");
  box.setAttribute("aria-labelledby", "palce-q");
  box.innerHTML =
    `<p class="palce-q" id="palce-q">${t.q}</p>` +
    `<div class="palce-row">` +
    `<button type="button" class="palce-btn up" aria-label="${t.up}" aria-pressed="false">${thumb}</button>` +
    `<output class="palce-n" aria-live="polite" aria-label="${t.n}">42</output>` +
    `<button type="button" class="palce-btn down" aria-label="${t.down}" aria-pressed="false">${thumb}</button>` +
    `</div>`;
  const up = box.querySelector(".up");
  const down = box.querySelector(".down");
  const num = box.querySelector(".palce-n");

  const render = () => {
    up.setAttribute("aria-pressed", String(mine === 1));
    down.setAttribute("aria-pressed", String(mine === -1));
    num.textContent = count === null ? "…" : String(count);
  };
  render();

  fetch(`/api/palce?a=${encodeURIComponent(article)}`)
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => { if (d && typeof d.count === "number") { count = d.count; render(); } })
    .catch(() => {});

  let pending = null;
  const vote = (dir) => {
    const before = mine;
    const next = mine === dir ? 0 : dir;
    if (count !== null) count += next - before;
    mine = next;
    store.set(key, String(mine));
    render();
    const body = JSON.stringify({ a: article, id: ensureId(), v: next });
    const req = (pending || Promise.resolve()).then(() =>
      fetch("/api/palce", { method: "POST", headers: { "Content-Type": "application/json" }, body })
        .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
        .then(({ ok, d }) => {
          if (req !== pending) return; // mezitím přišel další klik, platí jeho výsledek
          if (!ok) { mine = before; store.set(key, String(mine)); }
          if (d && typeof d.count === "number") count = d.count;
          else if (!ok && count !== null) count -= next - before;
          render();
        })
        .catch(() => {})
    );
    pending = req;
  };
  up.addEventListener("click", () => vote(1));
  down.addEventListener("click", () => vote(-1));
})();
