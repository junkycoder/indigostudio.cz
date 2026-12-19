// Pomocník ve světě stránky. Odkaz typu „javascript:…“ (třeba „Odmítnout“ u Usercentrics)
// prohlížeč z izolovaného světa rozšíření nespustí, proto ho na žádost content.js
// klikne odsud. Nic jiného nedělá a nic nečte.
(() => {
  window.addEventListener(
    "jen-nezbytne:click",
    (e) => {
      const el = e.composedPath()[0];
      if (el instanceof HTMLAnchorElement && /^\s*javascript:/i.test(el.getAttribute("href") || "")) el.click();
    },
    true
  );
})();
