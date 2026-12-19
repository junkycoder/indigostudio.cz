// Okénko rozšíření: stav na aktuální stránce, vypnutí pro web, počítadlo.
const ext = globalThis.browser ?? globalThis.chrome;
const t = (id, subs) => ext.i18n.getMessage(id, subs) || id;

for (const el of document.querySelectorAll("[data-i18n]")) el.textContent = t(el.dataset.i18n);
document.documentElement.lang = t("langCode");

const $ = (id) => document.getElementById(id);

function setStatus(text, kind) {
  $("status").textContent = text;
  $("status").className = "status " + (kind || "");
}

async function main() {
  const [tab] = await ext.tabs.query({ active: true, currentWindow: true });
  const k = "tab" + tab?.id;
  const state = tab ? (await ext.storage.session.get(k))[k] : null;
  const { count = 0, paused = {} } = await ext.storage.local.get(["count", "paused"]);

  $("count").textContent = t("popupCount", [String(count)]);
  $("about").href = t("siteUrl");

  const host = state?.host || "";
  const report = new URL("mailto:info@indigostudio.cz");
  report.searchParams.set("subject", t("reportSubject") + (host ? " – " + host : ""));
  $("report").href = report.href.replace(/\+/g, "%20");

  if (!state || !host) {
    setStatus(t("popupUnsupported"), "off");
    return;
  }

  $("host").textContent = host;
  $("site").hidden = false;
  $("enabled").checked = !paused[host];

  if (paused[host]) setStatus(t("popupPaused"), "off");
  else if (state.done.length) {
    const last = state.done[state.done.length - 1];
    if (last.cmp) setStatus(t(last.how === "settings" ? "popupDoneSettingsNamed" : "popupDoneNamed", [last.cmp]), "ok");
    else setStatus(t(last.how === "settings" ? "popupDoneSettings" : "popupDone"), "ok");
  } else if (state.note?.kind === "paywall") setStatus(t("popupPaywall"), "warn");
  else if (state.note?.kind === "noreject") setStatus(t("popupNoReject"), "warn");
  else setStatus(t("popupNothing"));

  $("enabled").addEventListener("change", async (e) => {
    const { paused = {} } = await ext.storage.local.get("paused");
    if (e.target.checked) delete paused[host];
    else paused[host] = true;
    await ext.storage.local.set({ paused });
    setStatus(t(e.target.checked ? "popupResumed" : "popupPaused"), e.target.checked ? "" : "off");
    $("reload").hidden = false;
  });

  $("reload").addEventListener("click", () => {
    ext.tabs.reload(tab.id);
    window.close();
  });
}

main();
