// Pozadí rozšíření: fajfka na ikoně, stav pro okénko a počítadlo odmítnutých lišt.
// Všechno zůstává v prohlížeči (chrome.storage), nic se nikam neposílá.
const ext = globalThis.browser ?? globalThis.chrome;

// Zápisy do úložiště za sebou, aby se zprávy z více rámů nepřepisovaly.
let queue = Promise.resolve();
const serial = (fn) => (queue = queue.then(fn, fn));

const key = (tabId) => "tab" + tabId;

async function getTab(tabId) {
  const k = key(tabId);
  return (await ext.storage.session.get(k))[k] || { host: "", paused: false, done: [], note: null };
}

function badge(tabId, text) {
  ext.action.setBadgeText({ tabId, text }).catch(() => {});
  if (!text) return;
  ext.action.setBadgeBackgroundColor({ tabId, color: "#2A018A" }).catch(() => {});
  ext.action.setBadgeTextColor?.({ tabId, color: "#FFFFFF" })?.catch?.(() => {});
}

ext.runtime.onMessage.addListener((msg, sender) => {
  const tabId = sender.tab?.id;
  if (tabId == null || tabId < 0 || !msg || typeof msg.t !== "string") return;

  serial(async () => {
    const cmp = msg.cmp ? String(msg.cmp).slice(0, 60) : null;
    const how = msg.how === "settings" ? "settings" : "reject";

    if (msg.t === "hello") {
      // Nová stránka v kartě: začínáme znovu. Výjimka: web se hned po našem kliknutí
      // sám obnovil (tak ukládá volbu třeba CookieYes), pak kliknutí platí.
      const host = String(msg.host || "");
      const prev = await getTab(tabId);
      const fresh = (t) => t && Date.now() - t < 20000;
      let state = { host, paused: !!msg.paused, done: [], note: null };
      if (prev.host === host && fresh(prev.pending?.at)) {
        state = { ...state, done: [...prev.done, { cmp: prev.pending.cmp, how: prev.pending.how }], doneAt: Date.now() };
        await bump();
      } else if (prev.host === host && fresh(prev.doneAt)) {
        state = { ...state, done: prev.done, doneAt: prev.doneAt };
      }
      await ext.storage.session.set({ [key(tabId)]: state });
      badge(tabId, state.done.length && !msg.paused ? "✓" : "");
      return;
    }

    const state = await getTab(tabId);
    if (msg.t === "clicked") {
      // Kliknuli jsme na odmítnutí nebo uložení, čekáme, jestli lišta zmizí.
      state.pending = { cmp, how, at: Date.now() };
    } else if (msg.t === "done") {
      state.done.push({ cmp, how });
      state.doneAt = Date.now();
      state.pending = null;
      await bump();
      badge(tabId, "✓");
    } else if (msg.t === "note" && !state.done.length) {
      state.note = { kind: msg.note === "paywall" ? "paywall" : "noreject", cmp };
    } else return;
    await ext.storage.session.set({ [key(tabId)]: state });
  });
});

async function bump() {
  const { count = 0 } = await ext.storage.local.get("count");
  await ext.storage.local.set({ count: count + 1 });
}

ext.tabs.onRemoved.addListener((tabId) => {
  serial(() => ext.storage.session.remove(key(tabId)));
});
