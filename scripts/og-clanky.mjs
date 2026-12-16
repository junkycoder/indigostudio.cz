// Share preview (OG 1200×630) pro články s vlastním obrázkem: og-<článek>(-en|-vi).png
//   prd = /prd: titulek vlevo, vpravo hromádka dlouhých stran a před ní jednostránkové zadání
//   vyber-ai = /vyber-ai: titulek vlevo, vpravo propustka pro AI na šňůrce (tři splněné podmínky)
//     a za ní zamítnutá propustka s razítkem „Zakázáno“
//   eshop = /eshop: titulek vlevo, vpravo okno prohlížeče s malým obchodem (markýza, hrnek, cena,
//     tlačítko do košíku, skladem a doručení do boxu) a za ním nákupní taška
//   navstevnost = /navstevnost: titulek vlevo, vpravo okno prohlížeče s přehledem návštěvnosti
//     (souhrnné číslo, sloupce za sedm dní, tři zásady měření) a za ním přeškrtnutá sušenka
//   starlink = /starlink: titulek vlevo, vpravo karta se skenovatelným QR kódem na doporučující odkaz
//     (indg.cz/starlink) a odměnou za doporučení, nad ní družice se signálem
//   fakturace = /fakturace: titulek vlevo, vpravo faktura (náležitosti, celková částka) s razítkem „Zaplaceno“
//     a za ní obálka s PDF
//   ai-orchestrator = /ai-orchestrator: titulek vlevo, vpravo jmenovka „pracovní role“ s názvem AI orchestrátor
//     a třemi činnostmi, kolem ní štítky s dalšími názvy téže práce (AI specialista, agent manager…)
// Celovektorové (logo = cesty ze scripts/og*.svg), renderuje sharp.
// Spuštění: node scripts/og-clanky.mjs [prd|vyber-ai|eshop|navstevnost|starlink|fakturace|ai-orchestrator] (bez argumentu všechny sady)
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const FONT = "Helvetica, Arial, sans-serif";
const INDIGO = "#2A018A", INK = "#0C0D16", MUTED = "#524F63";
const LILAC = "#EEE8FF", LILAC_LINE = "#C9B8FF", SUN = "#FFB020", PINK = "#FF4F9A";

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// název „Indigo Studio" (první dvě cesty z původního OG zdroje)
function brandName(lang) {
  const src = readFileSync(join(ROOT, "scripts", lang === "cs" ? "og.svg" : `og-${lang}.svg`), "utf8");
  const paths = [...src.matchAll(/<path fill="(#[0-9A-Fa-f]{6})" d="([^"]+)"\/>/g)];
  if (paths.length < 2) throw new Error(`logo v og ${lang} nenalezeno`);
  return paths.slice(0, 2).map((p) => `<path fill="${p[1]}" d="${p[2]}"/>`).join("");
}

const PRD = {
  cs: { eyebrow: "ČLÁNEK", title: "Co je to PRD?", sub: ["Proč dlouhé zadání ustoupilo", "jedné stránce, kterou čte i AI"],
        url: "indigostudio.cz/prd", items: ["Proč", "Pro koho", "Co má umět", "Co neřešíme", "Jak poznáme úspěch", "Omezení"] },
  en: { eyebrow: "ARTICLE", title: "What is a PRD?", sub: ["Why the long spec gave way", "to one page that AI reads too"],
        url: "indigostudio.cz/en/prd", items: ["Why", "For whom", "What it must do", "What we skip", "Success metric", "Constraints"] },
  vi: { eyebrow: "BÀI VIẾT", title: "PRD là gì?", sub: ["Vì sao tài liệu dài nhường chỗ", "cho một trang mà cả AI cũng đọc"],
        url: "indigostudio.cz/vi/prd", items: ["Vì sao", "Cho ai", "Cần làm được gì", "Không làm gì", "Đo thành công", "Giới hạn"] },
};

// stránka dlouhého dokumentu (v pozadí): šedé řádky textu
function longPage(x, y, rot) {
  const lines = Array.from({ length: 11 }, (_, i) =>
    `<rect x="${x + 28}" y="${y + 40 + i * 30}" width="${i % 4 === 3 ? 140 : 240}" height="8" rx="4" fill="${LILAC_LINE}"/>`).join("");
  return `<g transform="rotate(${rot} ${x + 150} ${y + 190})">
    <rect x="${x}" y="${y}" width="300" height="380" rx="14" fill="${LILAC}" stroke="${LILAC_LINE}" stroke-width="2"/>${lines}</g>`;
}

// jiskra (AI): čtyřcípá hvězda
const spark = (cx, cy, r, fill) =>
  `<path fill="${fill}" d="M${cx} ${cy - r}C${cx + r * 0.16} ${cy - r * 0.16} ${cx + r * 0.16} ${cy - r * 0.16} ${cx + r} ${cy}C${cx + r * 0.16} ${cy + r * 0.16} ${cx + r * 0.16} ${cy + r * 0.16} ${cx} ${cy + r}C${cx - r * 0.16} ${cy + r * 0.16} ${cx - r * 0.16} ${cy + r * 0.16} ${cx - r} ${cy}C${cx - r * 0.16} ${cy - r * 0.16} ${cx - r * 0.16} ${cy - r * 0.16} ${cx} ${cy - r}Z"/>`;

function prdSvg(lang) {
  const t = PRD[lang];
  const cx = 800, cy = 118; // levý horní roh karty se zadáním
  const rows = t.items.map((it, i) => {
    const y = cy + 104 + i * 50;
    return `<circle cx="${cx + 40}" cy="${y}" r="14" fill="${INDIGO}"/>
    <path d="M${cx + 33} ${y}l5 5 9-10" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
    <text x="${cx + 66}" y="${y + 8}" font-family="${FONT}" font-size="23" font-weight="500" fill="${INK}">${esc(it)}</text>`;
  }).join("\n    ");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <!-- Share preview článku Co je to PRD? (${lang}). Generuje scripts/og-clanky.mjs, ručně neupravovat. -->
  <defs><filter id="sh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="14" stdDeviation="16" flood-color="${INDIGO}" flood-opacity="0.18"/></filter></defs>
  <rect width="1200" height="630" fill="#ffffff"/>
  <rect y="618" width="1200" height="12" fill="${INDIGO}"/>

  <g transform="translate(66 -168) scale(0.27)">${brandName(lang)}</g>
  <text x="96" y="214" font-family="${FONT}" font-size="24" font-weight="700" letter-spacing="3" fill="${INDIGO}">${esc(t.eyebrow)}</text>
  <text x="92" y="306" font-family="${FONT}" font-size="${t.title.length > 12 ? 76 : 84}" font-weight="700" letter-spacing="-2.5" fill="${INK}">${esc(t.title)}</text>
  <text x="96" y="376" font-family="${FONT}" font-size="34" font-weight="400" fill="${MUTED}">${esc(t.sub[0])}</text>
  <text x="96" y="422" font-family="${FONT}" font-size="34" font-weight="400" fill="${MUTED}">${esc(t.sub[1])}</text>
  <text x="96" y="550" font-family="${FONT}" font-size="28" font-weight="600" fill="${INDIGO}">${esc(t.url)}</text>

  ${longPage(720, 96, -11)}
  ${longPage(742, 104, -5)}
  <g transform="rotate(3 ${cx + 175} ${cy + 210})" filter="url(#sh)">
    <rect x="${cx}" y="${cy}" width="350" height="420" rx="16" fill="#ffffff" stroke="${INDIGO}" stroke-width="3"/>
    <path d="M${cx + 16} ${cy}h318a16 16 0 0 1 16 16v44h-350v-44a16 16 0 0 1 16-16z" fill="${INDIGO}"/>
    <text x="${cx + 26}" y="${cy + 43}" font-family="${FONT}" font-size="30" font-weight="700" letter-spacing="1" fill="#ffffff">PRD</text>
    <rect x="${cx + 260}" y="${cy + 18}" width="68" height="24" rx="12" fill="#ffffff" fill-opacity="0.18"/>
    <text x="${cx + 294}" y="${cy + 35}" text-anchor="middle" font-family="${FONT}" font-size="15" font-weight="700" fill="#ffffff">1/1</text>
    ${rows}
  </g>
  ${spark(1150, 66, 30, SUN)}
  ${spark(1094, 36, 14, PINK)}
  ${spark(706, 552, 13, INDIGO)}
</svg>
`;
}


const VYBER_AI = {
  cs: { eyebrow: "ČLÁNEK", title: ["Kterou AI pustit", "do firmy"], size: 72, sub: ["Proč se některá AI zakazuje", "a co si zkontrolovat u té vaší"],
        url: "indigostudio.cz/vyber-ai", pass: "PROPUSTKA", who: "AI asistent", role: "Návštěva",
        items: ["Firemní účet", "Smlouva o datech", "Trénink vypnutý"], banned: "ZAKÁZÁNO" },
  en: { eyebrow: "ARTICLE", title: ["Which AI to let", "into your business"], size: 58, sub: ["Why some AI gets banned", "and what to check in yours"],
        url: "indigostudio.cz/en/choosing-ai", pass: "ACCESS PASS", who: "AI assistant", role: "Visitor",
        items: ["Business account", "Data agreement", "Training off"], banned: "BANNED" },
  vi: { eyebrow: "BÀI VIẾT", title: ["Nên cho AI nào", "vào doanh nghiệp"], size: 62, sub: ["Vì sao một số AI bị cấm", "và cần kiểm tra gì ở AI đang dùng"],
        url: "indigostudio.cz/vi/choosing-ai", pass: "THẺ RA VÀO", who: "Trợ lý AI", role: "Khách",
        items: ["Tài khoản doanh nghiệp", "Hợp đồng dữ liệu", "Tắt huấn luyện"], banned: "BỊ CẤM" },
};

// zatržítko v kolečku (splněná podmínka)
const check = (x, y, fill) => `<circle cx="${x}" cy="${y}" r="14" fill="${fill}"/>
    <path d="M${x - 7} ${y}l5 5 9-10" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>`;

function vyberAiSvg(lang) {
  const t = VYBER_AI[lang];
  const px = 812, py = 150, pw = 340, ph = 410; // propustka vpředu
  const bx = 636, by = 178;                     // zamítnutá propustka vzadu
  const sw = t.banned.length * 18 + 36; // šířka razítka
  const titleSize = t.size; // titulek musí skončit před zamítnutou propustkou (x ≈ 590)
  const rows = t.items.map((it, i) => {
    const y = py + 254 + i * 50;
    return `${check(px + 40, y, INDIGO)}
    <text x="${px + 66}" y="${y + 8}" font-family="${FONT}" font-size="${it.length > 18 ? 20 : 23}" font-weight="500" fill="${INK}">${esc(it)}</text>`;
  }).join("\n    ");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <!-- Share preview článku Kterou AI pustit do firmy (${lang}). Generuje scripts/og-clanky.mjs, ručně neupravovat. -->
  <defs><filter id="sh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="14" stdDeviation="16" flood-color="${INDIGO}" flood-opacity="0.18"/></filter></defs>
  <rect width="1200" height="630" fill="#ffffff"/>
  <rect y="618" width="1200" height="12" fill="${INDIGO}"/>

  <g transform="translate(66 -168) scale(0.27)">${brandName(lang)}</g>
  <text x="96" y="214" font-family="${FONT}" font-size="24" font-weight="700" letter-spacing="3" fill="${INDIGO}">${esc(t.eyebrow)}</text>
  <text x="92" y="290" font-family="${FONT}" font-size="${titleSize}" font-weight="700" letter-spacing="-2.2" fill="${INK}">${esc(t.title[0])}</text>
  <text x="92" y="${290 + titleSize + 4}" font-family="${FONT}" font-size="${titleSize}" font-weight="700" letter-spacing="-2.2" fill="${INK}">${esc(t.title[1])}</text>
  <text x="96" y="${290 + titleSize * 2 + 52}" font-family="${FONT}" font-size="30" font-weight="400" fill="${MUTED}">${esc(t.sub[0])}</text>
  <text x="96" y="${290 + titleSize * 2 + 94}" font-family="${FONT}" font-size="30" font-weight="400" fill="${MUTED}">${esc(t.sub[1])}</text>
  <text x="96" y="572" font-family="${FONT}" font-size="28" font-weight="600" fill="${INDIGO}">${esc(t.url)}</text>

  <!-- zamítnutá propustka -->
  <g transform="rotate(-12 ${bx + 150} ${by + 190})">
    <rect x="${bx}" y="${by}" width="300" height="370" rx="16" fill="${LILAC}" stroke="${LILAC_LINE}" stroke-width="2"/>
    <path d="M${bx + 16} ${by}h268a16 16 0 0 1 16 16v38h-300v-38a16 16 0 0 1 16-16z" fill="${LILAC_LINE}"/>
    <rect x="${bx + 26}" y="${by + 80}" width="80" height="80" rx="12" fill="#ffffff" stroke="${LILAC_LINE}" stroke-width="2"/>
    ${[0, 1, 2].map((i) => `<rect x="${bx + 26}" y="${by + 196 + i * 40}" width="${i === 1 ? 150 : 220}" height="10" rx="5" fill="${LILAC_LINE}"/>`).join("")}
    <g transform="rotate(-16 ${bx + 90} ${by + 150})">
      <rect x="${bx + 8}" y="${by + 122}" width="${sw}" height="54" rx="10" fill="#ffffff" fill-opacity="0.9" stroke="${PINK}" stroke-width="5"/>
      <text x="${bx + 8 + sw / 2}" y="${by + 159}" text-anchor="middle" font-family="${FONT}" font-size="25" font-weight="800" letter-spacing="1.5" fill="${PINK}">${esc(t.banned)}</text>
    </g>
  </g>

  <!-- šňůrka a klip -->
  <path d="M${px + pw / 2 - 64} -10L${px + pw / 2 - 12} ${py - 26}M${px + pw / 2 + 64} -10L${px + pw / 2 + 12} ${py - 26}" stroke="${INDIGO}" stroke-width="16" stroke-linecap="round" transform="rotate(4 ${px + pw / 2} ${py + ph / 2})"/>
  <g transform="rotate(4 ${px + pw / 2} ${py + ph / 2})" filter="url(#sh)">
    <rect x="${px + pw / 2 - 26}" y="${py - 34}" width="52" height="44" rx="10" fill="${SUN}"/>
    <rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="18" fill="#ffffff" stroke="${INDIGO}" stroke-width="3"/>
    <path d="M${px + 18} ${py}h${pw - 36}a18 18 0 0 1 18 18v52h-${pw}v-52a18 18 0 0 1 18-18z" fill="${INDIGO}"/>
    <rect x="${px + pw / 2 - 30}" y="${py + 14}" width="60" height="10" rx="5" fill="#ffffff" fill-opacity="0.35"/>
    <text x="${px + 26}" y="${py + 56}" font-family="${FONT}" font-size="22" font-weight="700" letter-spacing="2" fill="#ffffff">${esc(t.pass)}</text>
    <rect x="${px + 26}" y="${py + 96}" width="96" height="96" rx="14" fill="${LILAC}"/>
    ${spark(px + 74, py + 144, 32, INDIGO)}
    ${spark(px + 104, py + 114, 11, PINK)}
    <text x="${px + 142}" y="${py + 134}" font-family="${FONT}" font-size="26" font-weight="700" fill="${INK}">${esc(t.who)}</text>
    <rect x="${px + 142}" y="${py + 152}" width="${t.role.length * 12 + 28}" height="30" rx="15" fill="${SUN}"/>
    <text x="${px + 156}" y="${py + 173}" font-family="${FONT}" font-size="17" font-weight="700" fill="${INK}">${esc(t.role)}</text>
    <rect x="${px + 26}" y="${py + 214}" width="${pw - 52}" height="2" fill="${LILAC_LINE}"/>
    ${rows}
  </g>
  ${spark(1150, 70, 28, SUN)}
  ${spark(1098, 40, 13, PINK)}
  ${spark(676, 548, 13, INDIGO)}
</svg>
`;
}

const ESHOP = {
  cs: { title: ["Jak na e-shop"], size: 80, sub: ["Založit e-shop je levné,", "drahé je přivést zákazníky"], url: "indigostudio.cz/eshop",
        product: ["Ručně dělaný", "hrnek"], price: "390 Kč", cart: "Do košíku", items: ["Skladem", "Do boxu zítra"] },
  en: { title: ["Starting an", "online store"], size: 70, sub: ["Opening a store is cheap,", "bringing in customers is not"], url: "indigostudio.cz/en/ecommerce",
        product: ["Handmade", "mug"], price: "CZK 390", cart: "Add to cart", items: ["In stock", "To a locker tomorrow"] },
  vi: { title: ["Mở cửa hàng", "trực tuyến"], size: 70, sub: ["Mở cửa hàng trực tuyến thì rẻ,", "đưa khách hàng đến mới tốn kém"], url: "indigostudio.cz/vi/ecommerce",
        product: ["Cốc gốm", "thủ công"], price: "390 Kč", cart: "Thêm vào giỏ", items: ["Còn hàng", "Giao vào tủ ngày mai"] },
};

// pěticípá hvězda (hodnocení)
function star(cx, cy, r, fill) {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r;
    return `${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`;
  }).join(" ");
  return `<polygon points="${pts}" fill="${fill}"/>`;
}

// srdce (jako ve značce), střed nahoře v (x, y), šířka 2·s
const heart = (x, y, s, fill) =>
  `<path fill="${fill}" d="M${x} ${y + s * 0.35}C${x - s * 0.15} ${y - s * 0.25} ${x - s} ${y - s * 0.2} ${x - s} ${y + s * 0.4}C${x - s} ${y + s * 0.9} ${x - s * 0.3} ${y + s * 1.2} ${x} ${y + s * 1.5}C${x + s * 0.3} ${y + s * 1.2} ${x + s} ${y + s * 0.9} ${x + s} ${y + s * 0.4}C${x + s} ${y - s * 0.2} ${x + s * 0.15} ${y - s * 0.25} ${x} ${y + s * 0.35}Z"/>`;

function eshopSvg(lang) {
  const t = ESHOP[lang];
  const px = 800, py = 112, pw = 350, ph = 430; // okno s obchodem vpředu
  const bx = 640, by = 250;                     // nákupní taška vzadu
  const ts = t.size, two = t.title.length > 1;
  const subY = 290 + (two ? ts + 4 : 0) + 64;
  // markýza: pruhy a pod nimi obloučky
  const n = 8, sw = pw / n, ay = py + 50; // mezi lištou prohlížeče a markýzou bílá mezera
  const awning = Array.from({ length: n }, (_, i) => {
    const c = i % 2 ? PINK : INDIGO, x = px + i * sw;
    return `<rect x="${x}" y="${ay}" width="${sw}" height="30" fill="${c}"/>
    <path d="M${x} ${ay + 30}a${sw / 2} ${sw / 2} 0 0 0 ${sw} 0z" fill="${c}"/>`;
  }).join("\n    ");
  const tx = px + 26, ty = py + 116;  // dlaždice s fotkou výrobku
  const mx = tx + 60, my = ty + 64;   // střed hrnku
  const rows = t.items.map((it, i) => {
    const y = py + 348 + i * 46;
    return `${check(px + 40, y, INDIGO)}
    <text x="${px + 66}" y="${y + 8}" font-family="${FONT}" font-size="${it.length > 16 ? 20 : 23}" font-weight="500" fill="${INK}">${esc(it)}</text>`;
  }).join("\n    ");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <!-- Share preview článku Jak na e-shop (${lang}). Generuje scripts/og-clanky.mjs, ručně neupravovat. -->
  <defs>
    <filter id="sh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="14" stdDeviation="16" flood-color="${INDIGO}" flood-opacity="0.18"/></filter>
    <clipPath id="win"><rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="18"/></clipPath>
  </defs>
  <rect width="1200" height="630" fill="#ffffff"/>
  <rect y="618" width="1200" height="12" fill="${INDIGO}"/>

  <g transform="translate(66 -168) scale(0.27)">${brandName(lang)}</g>
  <text x="96" y="214" font-family="${FONT}" font-size="24" font-weight="700" letter-spacing="3" fill="${INDIGO}">${esc(lang === "cs" ? "ČLÁNEK" : lang === "en" ? "ARTICLE" : "BÀI VIẾT")}</text>
  ${t.title.map((line, i) => `<text x="92" y="${290 + i * (ts + 4)}" font-family="${FONT}" font-size="${ts}" font-weight="700" letter-spacing="-2.2" fill="${INK}">${esc(line)}</text>`).join("\n  ")}
  <text x="96" y="${subY}" font-family="${FONT}" font-size="30" font-weight="400" fill="${MUTED}">${esc(t.sub[0])}</text>
  <text x="96" y="${subY + 42}" font-family="${FONT}" font-size="30" font-weight="400" fill="${MUTED}">${esc(t.sub[1])}</text>
  <text x="96" y="572" font-family="${FONT}" font-size="28" font-weight="600" fill="${INDIGO}">${esc(t.url)}</text>

  <!-- nákupní taška -->
  <g transform="rotate(-12 ${bx + 115} ${by + 130})">
    <path d="M${bx + 66} ${by + 8}v-34a49 49 0 0 1 98 0v34" fill="none" stroke="${LILAC_LINE}" stroke-width="12" stroke-linecap="round"/>
    <rect x="${bx}" y="${by}" width="230" height="270" rx="18" fill="${LILAC}" stroke="${LILAC_LINE}" stroke-width="2"/>
    ${heart(bx + 115, by + 92, 46, LILAC_LINE)}
  </g>

  <!-- okno prohlížeče s obchodem -->
  <g transform="rotate(3 ${px + pw / 2} ${py + ph / 2})" filter="url(#sh)">
    <rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="18" fill="#ffffff"/>
    <g clip-path="url(#win)">
    <rect x="${px}" y="${py}" width="${pw}" height="44" fill="${INDIGO}"/>
    ${[0, 1, 2].map((i) => `<circle cx="${px + 24 + i * 18}" cy="${py + 22}" r="5" fill="#ffffff" fill-opacity="0.45"/>`).join("")}
    <rect x="${px + 92}" y="${py + 12}" width="${pw - 170}" height="20" rx="10" fill="#ffffff" fill-opacity="0.18"/>
    ${awning}
    </g>
    <rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="18" fill="none" stroke="${INDIGO}" stroke-width="3"/>
    <!-- košík v liště -->
    <path d="M${px + pw - 58} ${py + 13}h5l4 14h13l3-10h-17" fill="none" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="${px + pw - 46}" cy="${py + 32}" r="2.2" fill="#ffffff"/><circle cx="${px + pw - 37}" cy="${py + 32}" r="2.2" fill="#ffffff"/>
    <circle cx="${px + pw - 26}" cy="${py + 13}" r="10" fill="${PINK}"/>
    <text x="${px + pw - 26}" y="${py + 18}" text-anchor="middle" font-family="${FONT}" font-size="14" font-weight="800" fill="#ffffff">1</text>

    <!-- výrobek -->
    <rect x="${tx}" y="${ty}" width="120" height="120" rx="14" fill="${LILAC}"/>
    <path d="M${mx + 22} ${my - 10}h8a14 14 0 0 1 0 28h-8" fill="none" stroke="${INDIGO}" stroke-width="8"/>
    <rect x="${mx - 32}" y="${my - 24}" width="56" height="60" rx="10" fill="${INDIGO}"/>
    ${heart(mx - 4, my - 6, 11, "#ffffff")}
    <path d="M${mx - 14} ${my - 34}c-6-7 6-12 0-20M${mx + 4} ${my - 34}c-6-7 6-12 0-20" fill="none" stroke="${PINK}" stroke-width="3.5" stroke-linecap="round"/>
    <text x="${tx + 142}" y="${ty + 30}" font-family="${FONT}" font-size="22" font-weight="700" fill="${INK}">${esc(t.product[0])}</text>
    <text x="${tx + 142}" y="${ty + 58}" font-family="${FONT}" font-size="22" font-weight="700" fill="${INK}">${esc(t.product[1])}</text>
    ${[0, 1, 2, 3, 4].map((i) => star(tx + 152 + i * 22, ty + 80, 9, SUN)).join("")}
    <text x="${tx + 142}" y="${ty + 118}" font-family="${FONT}" font-size="30" font-weight="800" fill="${INDIGO}">${esc(t.price)}</text>

    <rect x="${px + 26}" y="${py + 256}" width="${pw - 52}" height="54" rx="12" fill="${SUN}"/>
    <text x="${px + pw / 2}" y="${py + 291}" text-anchor="middle" font-family="${FONT}" font-size="23" font-weight="800" fill="${INK}">${esc(t.cart)}</text>
    <rect x="${px + 26}" y="${py + 322}" width="${pw - 52}" height="2" fill="${LILAC_LINE}"/>
    ${rows}
  </g>
  ${spark(1160, 74, 28, SUN)}
  ${spark(1108, 42, 13, PINK)}
  ${spark(690, 560, 13, INDIGO)}
</svg>
`;
}

const NAVSTEVNOST = {
  cs: { title: ["Návštěvnost", "bez cookies"], size: 76, sub: ["Co změříte bez lišty", "a co smíte bez souhlasu"], url: "indigostudio.cz/navstevnost",
        head: "Zobrazení stránek", period: "7 dní", total: "1 284", items: ["Bez cookies", "Jen souhrnné počty", "Data v EU"] },
  en: { title: ["Analytics", "without cookies"], size: 64, sub: ["What you can measure", "and what needs consent"], url: "indigostudio.cz/en/analytics",
        head: "Page views", period: "7 days", total: "1,284", items: ["No cookies", "Totals only", "Data stays in the EU"] },
  vi: { title: ["Đo lượng truy cập", "không cần cookie"], size: 58, sub: ["Đo được gì không cần cookie", "và điều gì cần sự đồng ý"], url: "indigostudio.cz/vi/analytics",
        head: "Lượt xem trang", period: "7 ngày", total: "1.284", items: ["Không dùng cookie", "Chỉ số liệu tổng", "Dữ liệu ở EU"] },
};

// sloupec grafu se zaoblenými horními rohy, stojí na základně
const bar = (x, base, w, h, r, fill) =>
  `<path fill="${fill}" d="M${x} ${base}v-${h - r}a${r} ${r} 0 0 1 ${r}-${r}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - r}z"/>`;

function navstevnostSvg(lang) {
  const t = NAVSTEVNOST[lang];
  const px = 800, py = 112, pw = 350, ph = 430; // okno s přehledem vpředu
  const kx = 712, ky = 420, kr = 92;             // přeškrtnutá sušenka vzadu
  const ts = t.size;
  const subY = 290 + ts + 4 + 64;
  const base = py + 252, bw = 30, gap = (pw - 52 - 7 * bw) / 6;
  const bars = [0.42, 0.6, 0.5, 0.74, 0.63, 0.86, 1].map((f, i) =>
    bar(px + 26 + i * (bw + gap), base, bw, Math.round(f * 90), 6, i === 6 ? SUN : INDIGO)).join("");
  const rows = t.items.map((it, i) => {
    const y = py + 296 + i * 46;
    return `${check(px + 40, y, INDIGO)}
    <text x="${px + 66}" y="${y + 8}" font-family="${FONT}" font-size="${it.length > 18 ? 21 : 23}" font-weight="500" fill="${INK}">${esc(it)}</text>`;
  }).join("\n    ");
  // čokoládové kousky sušenky (relativně ke středu)
  const chips = [[-40, -38, 13], [18, -50, 10], [42, 4, 14], [-14, 6, 11], [-50, 30, 10], [8, 50, 13]]
    .map(([dx, dy, r]) => `<circle cx="${kx + dx}" cy="${ky + dy}" r="${r}" fill="${LILAC_LINE}"/>`).join("");
  const d = (kr + 12) * Math.SQRT1_2; // konce přeškrtnutí na vnitřní hraně kruhu
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <!-- Share preview článku Návštěvnost webu bez cookies (${lang}). Generuje scripts/og-clanky.mjs, ručně neupravovat. -->
  <defs>
    <filter id="sh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="14" stdDeviation="16" flood-color="${INDIGO}" flood-opacity="0.18"/></filter>
    <clipPath id="win"><rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="18"/></clipPath>
  </defs>
  <rect width="1200" height="630" fill="#ffffff"/>
  <rect y="618" width="1200" height="12" fill="${INDIGO}"/>

  <g transform="translate(66 -168) scale(0.27)">${brandName(lang)}</g>
  <text x="96" y="214" font-family="${FONT}" font-size="24" font-weight="700" letter-spacing="3" fill="${INDIGO}">${esc(lang === "cs" ? "ČLÁNEK" : lang === "en" ? "ARTICLE" : "BÀI VIẾT")}</text>
  ${t.title.map((line, i) => `<text x="92" y="${290 + i * (ts + 4)}" font-family="${FONT}" font-size="${ts}" font-weight="700" letter-spacing="-2.2" fill="${INK}">${esc(line)}</text>`).join("\n  ")}
  <text x="96" y="${subY}" font-family="${FONT}" font-size="30" font-weight="400" fill="${MUTED}">${esc(t.sub[0])}</text>
  <text x="96" y="${subY + 42}" font-family="${FONT}" font-size="30" font-weight="400" fill="${MUTED}">${esc(t.sub[1])}</text>
  <text x="96" y="572" font-family="${FONT}" font-size="28" font-weight="600" fill="${INDIGO}">${esc(t.url)}</text>

  <!-- přeškrtnutá sušenka (cookie) -->
  <g transform="rotate(-12 ${kx} ${ky})">
    <circle cx="${kx}" cy="${ky}" r="${kr}" fill="${LILAC}" stroke="${LILAC_LINE}" stroke-width="2"/>
    <circle cx="${kx - kr * 0.74}" cy="${ky + kr * 0.6}" r="30" fill="#ffffff"/>
    ${chips}
    <circle cx="${kx}" cy="${ky}" r="${kr + 12}" fill="none" stroke="${PINK}" stroke-width="13"/>
    <path d="M${(kx - d).toFixed(1)} ${(ky - d).toFixed(1)}L${(kx + d).toFixed(1)} ${(ky + d).toFixed(1)}" stroke="${PINK}" stroke-width="13" stroke-linecap="round"/>
  </g>

  <!-- okno prohlížeče s přehledem návštěvnosti -->
  <g transform="rotate(3 ${px + pw / 2} ${py + ph / 2})" filter="url(#sh)">
    <rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="18" fill="#ffffff"/>
    <g clip-path="url(#win)">
    <rect x="${px}" y="${py}" width="${pw}" height="44" fill="${INDIGO}"/>
    ${[0, 1, 2].map((i) => `<circle cx="${px + 24 + i * 18}" cy="${py + 22}" r="5" fill="#ffffff" fill-opacity="0.45"/>`).join("")}
    <rect x="${px + 92}" y="${py + 12}" width="${pw - 120}" height="20" rx="10" fill="#ffffff" fill-opacity="0.18"/>
    </g>
    <rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="18" fill="none" stroke="${INDIGO}" stroke-width="3"/>

    <text x="${px + 26}" y="${py + 84}" font-family="${FONT}" font-size="19" font-weight="700" fill="${MUTED}">${esc(t.head)}</text>
    <rect x="${px + pw - 26 - (t.period.length * 10 + 26)}" y="${py + 64}" width="${t.period.length * 10 + 26}" height="28" rx="14" fill="${LILAC}"/>
    <text x="${px + pw - 26 - (t.period.length * 10 + 26) / 2}" y="${py + 84}" text-anchor="middle" font-family="${FONT}" font-size="16" font-weight="700" fill="${INDIGO}">${esc(t.period)}</text>
    <text x="${px + 24}" y="${py + 138}" font-family="${FONT}" font-size="46" font-weight="800" letter-spacing="-1" fill="${INDIGO}">${esc(t.total)}</text>
    ${bars}
    <rect x="${px + 26}" y="${base}" width="${pw - 52}" height="2" fill="${LILAC_LINE}"/>
    ${rows}
  </g>
  ${spark(1160, 74, 28, SUN)}
  ${spark(1108, 42, 13, PINK)}
  ${spark(690, 580, 13, INDIGO)}
</svg>
`;
}

// QR kód na doporučující odkaz Starlinku přes naši zkratku https://indg.cz/starlink (SHORT_LINKS v src/worker.js):
// krátká adresa = verze 2 (25×25 modulů, oprava chyb M), čte se i z malého náhledu. Matici dal CoreImage
// (CIQRCodeGenerator) a ověřilo ji dekódování; při změně cíle stačí změnit zkratku, obrázek zůstává.
const QR_STARLINK = [
  "1111111001110010101111111",
  "1000001001111011101000001",
  "1011101010011000001011101",
  "1011101010101111101011101",
  "1011101011101000101011101",
  "1000001011001001101000001",
  "1111111010101010101111111",
  "0000000011001010100000000",
  "1011111001000110001111100",
  "1011000001000010000100010",
  "0010111110001101010101011",
  "0000100010101000000010001",
  "0010101000010110111010111",
  "1100100010101100100101010",
  "1001011100100011111111011",
  "1001110101001000001110001",
  "1010101011001111111110100",
  "0000000010100101100011000",
  "1111111000111000101010111",
  "1000001010110010100011001",
  "1011101011011111111110100",
  "1011101010001101111011111",
  "1011101011100110100001101",
  "1000001000111001111111001",
  "1111111010111111010111111"
];
// tmavé moduly jako jedna cesta (po řádcích spojené úseky)
function qrPath(rows, x0, y0, m) {
  let d = "";
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] !== "1") continue;
      let w = 1;
      while (row[x + w] === "1") w++;
      d += `M${x0 + x * m} ${y0 + y * m}h${w * m}v${m}h-${w * m}z`;
      x += w - 1;
    }
  });
  return d;
}

const STARLINK = {
  cs: { title: ["Používáme", "Starlink"], size: 84, sub: ["Kdy se satelitní internet", "vyplatí malé firmě"], url: "indigostudio.cz/starlink",
        amount: "1 000 Kč", forWhom: "pro vás i pro nás", scan: "Naskenujte telefonem" },
  en: { title: ["We use", "Starlink"], size: 84, sub: ["When satellite internet", "makes sense for a small business"], url: "indigostudio.cz/en/starlink",
        amount: "CZK 1,000", forWhom: "for you and for us", scan: "Scan with your phone" },
  vi: { title: ["Chúng tôi dùng", "Starlink"], size: 72, sub: ["Khi nào internet vệ tinh", "phù hợp với doanh nghiệp nhỏ"], url: "indigostudio.cz/vi/starlink",
        amount: "1.000 Kč", forWhom: "cho Quý khách và chúng tôi", scan: "Quét bằng điện thoại" },
};

function starlinkSvg(lang) {
  const t = STARLINK[lang];
  const cx = 790, cy = 58, cw = 344, ch = 516; // karta s QR kódem (rovně, ať se dobře čte)
  const m = 11, qs = QR_STARLINK.length * m;  // modul 11 px, kód 275 px
  const qx = cx + (cw - qs) / 2, qy = cy + 150;
  const ts = t.size;
  const subY = 290 + ts + 4 + 64;
  // družice vlevo nad kartou: tělo, dva panely, signál ke kartě
  const sx = 690, sy = 118;
  const panel = (x) => `<rect x="${x}" y="${sy - 15}" width="46" height="30" rx="4" fill="${LILAC}" stroke="${INDIGO}" stroke-width="3"/>
      <path d="M${x + 15.3} ${sy - 15}v30M${x + 30.6} ${sy - 15}v30M${x} ${sy}h46" stroke="${INDIGO}" stroke-width="2"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <!-- Share preview článku Používáme Starlink (${lang}). Generuje scripts/og-clanky.mjs, ručně neupravovat. -->
  <defs>
    <filter id="sh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="14" stdDeviation="16" flood-color="${INDIGO}" flood-opacity="0.18"/></filter>
  </defs>
  <rect width="1200" height="630" fill="#ffffff"/>
  <rect y="618" width="1200" height="12" fill="${INDIGO}"/>

  <g transform="translate(66 -168) scale(0.27)">${brandName(lang)}</g>
  <text x="96" y="214" font-family="${FONT}" font-size="24" font-weight="700" letter-spacing="3" fill="${INDIGO}">${esc(lang === "cs" ? "ČLÁNEK" : lang === "en" ? "ARTICLE" : "BÀI VIẾT")}</text>
  ${t.title.map((line, i) => `<text x="92" y="${290 + i * (ts + 4)}" font-family="${FONT}" font-size="${ts}" font-weight="700" letter-spacing="-2.2" fill="${INK}">${esc(line)}</text>`).join("\n  ")}
  <text x="96" y="${subY}" font-family="${FONT}" font-size="30" font-weight="400" fill="${MUTED}">${esc(t.sub[0])}</text>
  <text x="96" y="${subY + 42}" font-family="${FONT}" font-size="30" font-weight="400" fill="${MUTED}">${esc(t.sub[1])}</text>
  <text x="96" y="572" font-family="${FONT}" font-size="28" font-weight="600" fill="${INDIGO}">${esc(t.url)}</text>

  <!-- družice a signál -->
  <g transform="rotate(-24 ${sx} ${sy})">
    ${panel(sx - 74)}
    ${panel(sx + 28)}
    <path d="M${sx - 28} ${sy}h10M${sx + 18} ${sy}h10" stroke="${INDIGO}" stroke-width="4"/>
    <rect x="${sx - 18}" y="${sy - 20}" width="36" height="40" rx="7" fill="${INDIGO}"/>
    <circle cx="${sx}" cy="${sy + 30}" r="6" fill="${SUN}"/>
  </g>
  ${[0, 1, 2].map((i) => `<path d="M${sx + 30 + i * 16} ${sy + 66 + i * 14}a${40 + i * 22} ${40 + i * 22} 0 0 0 ${-34 - i * 18} ${18 + i * 10}" fill="none" stroke="${PINK}" stroke-width="5" stroke-linecap="round" stroke-opacity="${1 - i * 0.25}" transform="rotate(-60 ${sx} ${sy})"/>`).join("\n  ")}

  <!-- karta s QR kódem na doporučující odkaz -->
  <g filter="url(#sh)">
    <rect x="${cx}" y="${cy}" width="${cw}" height="${ch}" rx="22" fill="#ffffff"/>
  </g>
  <rect x="${cx}" y="${cy}" width="${cw}" height="${ch}" rx="22" fill="none" stroke="${INDIGO}" stroke-width="3"/>
  <text x="${cx + cw / 2}" y="${cy + 74}" text-anchor="middle" font-family="${FONT}" font-size="50" font-weight="800" letter-spacing="-1.2" fill="${INDIGO}">${esc(t.amount)}</text>
  <text x="${cx + cw / 2}" y="${cy + 112}" text-anchor="middle" font-family="${FONT}" font-size="${t.forWhom.length > 20 ? 21 : 25}" font-weight="600" fill="${INK}">${esc(t.forWhom)}</text>
  <path fill="${INK}" shape-rendering="crispEdges" d="${qrPath(QR_STARLINK, qx, qy, m)}"/>
  <rect x="${cx + 24}" y="${qy + qs + 22}" width="${cw - 48}" height="52" rx="26" fill="${SUN}"/>
  <text x="${cx + cw / 2}" y="${qy + qs + 56}" text-anchor="middle" font-family="${FONT}" font-size="23" font-weight="700" fill="${INK}">${esc(t.scan)}</text>
  ${spark(1166, 600 - 560, 22, SUN)}
  ${spark(740, 560, 15, PINK)}
  ${spark(700, 330, 11, INDIGO)}
</svg>
`;
}

const FAKTURACE = {
  cs: { title: ["Jak fakturovat", "v roce 2027"], size: 72, sub: ["Náležitosti, programy, EET 2.0", "a jak dostat zaplaceno"], url: "indigostudio.cz/fakturace",
        doc: "FAKTURA", no: "2027-0001", items: ["DIČ a DUZP", "QR platba", "Export ISDOC"], totalLabel: "Celkem k úhradě", total: "12 100 Kč", stamp: "ZAPLACENO" },
  en: { title: ["How to invoice", "in 2027"], size: 72, sub: ["Requirements, software, EET 2.0", "and how to get paid"], url: "indigostudio.cz/en/invoicing",
        doc: "INVOICE", no: "2027-0001", items: ["VAT ID and tax point", "QR payment", "ISDOC export"], totalLabel: "Total due", total: "CZK 12,100", stamp: "PAID" },
  vi: { title: ["Lập hóa đơn", "trong năm 2027"], size: 64, sub: ["Nội dung bắt buộc, phần mềm, EET 2.0", "và làm sao để được thanh toán"], url: "indigostudio.cz/vi/invoicing",
        doc: "HÓA ĐƠN", no: "2027-0001", items: ["DIČ và DUZP", "Thanh toán QR", "Xuất ISDOC"], totalLabel: "Tổng cộng", total: "12.100 Kč", stamp: "ĐÃ THANH TOÁN" },
};

function fakturaceSvg(lang) {
  const t = FAKTURACE[lang];
  const px = 800, py = 112, pw = 350, ph = 430; // faktura vpředu
  const ex = 654, ey = 360, ew = 236, eh = 150;  // obálka s PDF vzadu
  const ts = t.size;
  const subY = 290 + ts + 4 + 64;
  // řádky s adresou dodavatele a odběratele (jen čárky)
  const party = (x, ws) => ws.map((w, i) =>
    `<rect x="${x}" y="${py + 88 + i * 20}" width="${w}" height="8" rx="4" fill="${i ? LILAC_LINE : INDIGO}" fill-opacity="${i ? 1 : 0.55}"/>`).join("");
  const rows = t.items.map((it, i) => {
    const y = py + 190 + i * 44;
    return `${check(px + 40, y, INDIGO)}
    <text x="${px + 66}" y="${y + 8}" font-family="${FONT}" font-size="${it.length > 16 ? 21 : 23}" font-weight="500" fill="${INK}">${esc(it)}</text>`;
  }).join("\n    ");
  // razítko: šířka podle délky textu
  const sfs = t.stamp.length > 9 ? 19 : 26, sw = Math.round(t.stamp.length * sfs * 0.72 + 44), sh = 54;
  const scx = px + pw - 92, scy = py + ph - 4;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <!-- Share preview článku Jak fakturovat v roce 2027 (${lang}). Generuje scripts/og-clanky.mjs, ručně neupravovat. -->
  <defs>
    <filter id="sh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="14" stdDeviation="16" flood-color="${INDIGO}" flood-opacity="0.18"/></filter>
    <clipPath id="win"><rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="18"/></clipPath>
  </defs>
  <rect width="1200" height="630" fill="#ffffff"/>
  <rect y="618" width="1200" height="12" fill="${INDIGO}"/>

  <g transform="translate(66 -168) scale(0.27)">${brandName(lang)}</g>
  <text x="96" y="214" font-family="${FONT}" font-size="24" font-weight="700" letter-spacing="3" fill="${INDIGO}">${esc(lang === "cs" ? "ČLÁNEK" : lang === "en" ? "ARTICLE" : "BÀI VIẾT")}</text>
  ${t.title.map((line, i) => `<text x="92" y="${290 + i * (ts + 4)}" font-family="${FONT}" font-size="${ts}" font-weight="700" letter-spacing="-2.2" fill="${INK}">${esc(line)}</text>`).join("\n  ")}
  <text x="96" y="${subY}" font-family="${FONT}" font-size="30" font-weight="400" fill="${MUTED}">${esc(t.sub[0])}</text>
  <text x="96" y="${subY + 42}" font-family="${FONT}" font-size="30" font-weight="400" fill="${MUTED}">${esc(t.sub[1])}</text>
  <text x="96" y="572" font-family="${FONT}" font-size="28" font-weight="600" fill="${INDIGO}">${esc(t.url)}</text>

  <!-- obálka (faktura v PDF e-mailem) -->
  <g transform="rotate(-12 ${ex + ew / 2} ${ey + eh / 2})">
    <rect x="${ex}" y="${ey}" width="${ew}" height="${eh}" rx="14" fill="${LILAC}" stroke="${LILAC_LINE}" stroke-width="2"/>
    <path d="M${ex + 8} ${ey + 10}L${ex + ew / 2} ${ey + 86}L${ex + ew - 8} ${ey + 10}" fill="none" stroke="${LILAC_LINE}" stroke-width="4" stroke-linejoin="round"/>
    <rect x="${ex + 22}" y="${ey + eh - 50}" width="62" height="32" rx="8" fill="${INDIGO}"/>
    <text x="${ex + 53}" y="${ey + eh - 27}" text-anchor="middle" font-family="${FONT}" font-size="18" font-weight="800" fill="#ffffff">PDF</text>
  </g>

  <!-- faktura -->
  <g transform="rotate(3 ${px + pw / 2} ${py + ph / 2})" filter="url(#sh)">
    <rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="18" fill="#ffffff"/>
    <g clip-path="url(#win)"><rect x="${px}" y="${py}" width="${pw}" height="62" fill="${INDIGO}"/></g>
    <rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="18" fill="none" stroke="${INDIGO}" stroke-width="3"/>
    <text x="${px + 26}" y="${py + 41}" font-family="${FONT}" font-size="25" font-weight="800" letter-spacing="2" fill="#ffffff">${esc(t.doc)}</text>
    <text x="${px + pw - 26}" y="${py + 40}" text-anchor="end" font-family="${FONT}" font-size="18" font-weight="600" fill="#ffffff" fill-opacity="0.75">${esc(t.no)}</text>
    ${party(px + 26, [110, 130, 92])}
    ${party(px + 190, [96, 120, 108])}
    <rect x="${px + 26}" y="${py + 152}" width="${pw - 52}" height="2" fill="${LILAC_LINE}"/>
    ${rows}
    <rect x="${px + 26}" y="${py + 302}" width="${pw - 52}" height="2" fill="${LILAC_LINE}"/>
    <text x="${px + 26}" y="${py + 338}" font-family="${FONT}" font-size="19" font-weight="500" fill="${MUTED}">${esc(t.totalLabel)}</text>
    <text x="${px + 26}" y="${py + 380}" font-family="${FONT}" font-size="34" font-weight="800" fill="${INDIGO}">${esc(t.total)}</text>
  </g>

  <!-- razítko zaplaceno -->
  <g transform="rotate(-14 ${scx} ${scy})">
    <rect x="${scx - sw / 2}" y="${scy - sh / 2}" width="${sw}" height="${sh}" rx="10" fill="#ffffff" fill-opacity="0.9" stroke="${PINK}" stroke-width="5"/>
    <rect x="${scx - sw / 2 + 7}" y="${scy - sh / 2 + 7}" width="${sw - 14}" height="${sh - 14}" rx="6" fill="none" stroke="${PINK}" stroke-width="2"/>
    <text x="${scx}" y="${scy + sfs * 0.36}" text-anchor="middle" font-family="${FONT}" font-size="${sfs}" font-weight="800" letter-spacing="2" fill="${PINK}">${esc(t.stamp)}</text>
  </g>
  ${spark(1160, 74, 28, SUN)}
  ${spark(1108, 42, 13, PINK)}
  ${spark(690, 560, 13, INDIGO)}
</svg>
`;
}

const ORCHESTRATOR = {
  cs: { title: ["AI orchestrátor"], size: 66, sub: ["Jak se bude říkat nové", "pracovní roli s AI?"], url: "indigostudio.cz/ai-orchestrator",
        tag: "PRACOVNÍ ROLE", name: "AI orchestrátor", items: ["Rozdělí práci", "Zkontroluje výsledek", "Ručí za něj"],
        chips: ["AI specialista", "agent manager", "AI ambasador", "agent boss"] },
  en: { title: ["AI orchestrator"], size: 66, sub: ["What will we call the", "new job of running AI?"], url: "indigostudio.cz/en/ai-orchestrator",
        tag: "JOB TITLE", name: "AI orchestrator", items: ["Splits the work", "Checks the result", "Answers for it"],
        chips: ["AI specialist", "agent manager", "AI ambassador", "agent boss"] },
  vi: { title: ["Người điều phối AI"], size: 58, sub: ["Công việc mới với AI", "sẽ được gọi là gì?"], url: "indigostudio.cz/vi/ai-orchestrator",
        tag: "VAI TRÒ", name: "AI orchestrator", items: ["Chia việc", "Kiểm tra kết quả", "Chịu trách nhiệm"],
        chips: ["chuyên viên AI", "agent manager", "đại sứ AI", "agent boss"] },
};

// štítek s jiným názvem role (pilulka), střed v (x, y)
function chip(text, x, y, rot, fill, stroke, color) {
  const w = Math.round(text.length * 12.2 + 40);
  return `<g transform="rotate(${rot} ${x} ${y})">
    <rect x="${x - w / 2}" y="${y - 23}" width="${w}" height="46" rx="23" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
    <text x="${x}" y="${y + 8}" text-anchor="middle" font-family="${FONT}" font-size="22" font-weight="600" fill="${color}">${esc(text)}</text>
  </g>`;
}

function orchestratorSvg(lang) {
  const t = ORCHESTRATOR[lang];
  const px = 806, py = 140, pw = 340, ph = 372; // jmenovka vpředu
  const ts = t.size;
  const subY = 290 + 64;
  const rows = t.items.map((it, i) => {
    const y = py + 228 + i * 46;
    return `${check(px + 40, y, INDIGO)}
    <text x="${px + 66}" y="${y + 8}" font-family="${FONT}" font-size="${it.length > 18 ? 21 : 23}" font-weight="500" fill="${INK}">${esc(it)}</text>`;
  }).join("\n    ");
  const [c1, c2, c3, c4] = t.chips;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <!-- Share preview článku AI orchestrátor, nebo jak se bude říkat nové pracovní roli? (${lang}). Generuje scripts/og-clanky.mjs, ručně neupravovat. -->
  <defs>
    <filter id="sh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="14" stdDeviation="16" flood-color="${INDIGO}" flood-opacity="0.18"/></filter>
    <clipPath id="win"><rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="18"/></clipPath>
  </defs>
  <rect width="1200" height="630" fill="#ffffff"/>
  <rect y="618" width="1200" height="12" fill="${INDIGO}"/>

  <g transform="translate(66 -168) scale(0.27)">${brandName(lang)}</g>
  <text x="96" y="214" font-family="${FONT}" font-size="24" font-weight="700" letter-spacing="3" fill="${INDIGO}">${esc(lang === "cs" ? "ČLÁNEK" : lang === "en" ? "ARTICLE" : "BÀI VIẾT")}</text>
  ${t.title.map((line, i) => `<text x="92" y="${290 + i * (ts + 4)}" font-family="${FONT}" font-size="${ts}" font-weight="700" letter-spacing="-2.2" fill="${INK}">${esc(line)}</text>`).join("\n  ")}
  <text x="96" y="${subY}" font-family="${FONT}" font-size="30" font-weight="400" fill="${MUTED}">${esc(t.sub[0])}</text>
  <text x="96" y="${subY + 42}" font-family="${FONT}" font-size="30" font-weight="400" fill="${MUTED}">${esc(t.sub[1])}</text>
  <text x="96" y="572" font-family="${FONT}" font-size="28" font-weight="600" fill="${INDIGO}">${esc(t.url)}</text>

  <!-- jiné názvy téže práce -->
  ${chip(c1, 930, 84, -5, LILAC, LILAC_LINE, INDIGO)}
  ${chip(c2, 694, 458, -10, LILAC, LILAC_LINE, INDIGO)}
  ${chip(c3, 1010, 562, 4, "#ffffff", SUN, INK)}
  ${chip(c4, 700, 206, 8, LILAC, LILAC_LINE, MUTED)}

  <!-- jmenovka s rolí -->
  <g transform="rotate(3 ${px + pw / 2} ${py + ph / 2})" filter="url(#sh)">
    <rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="18" fill="#ffffff"/>
    <g clip-path="url(#win)"><rect x="${px}" y="${py}" width="${pw}" height="62" fill="${INDIGO}"/></g>
    <rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="18" fill="none" stroke="${INDIGO}" stroke-width="3"/>
    <rect x="${px + pw / 2 - 30}" y="${py + 12}" width="60" height="10" rx="5" fill="#ffffff" fill-opacity="0.35"/>
    <text x="${px + 26}" y="${py + 48}" font-family="${FONT}" font-size="21" font-weight="800" letter-spacing="2" fill="#ffffff">${esc(t.tag)}</text>
    <rect x="${px + 26}" y="${py + 84}" width="${pw - 52}" height="86" rx="14" fill="${LILAC}"/>
    ${spark(px + 62, py + 127, 20, INDIGO)}
    <text x="${px + 94}" y="${py + 138}" font-family="${FONT}" font-size="${t.name.length > 15 ? 27 : 29}" font-weight="800" letter-spacing="-0.6" fill="${INDIGO}">${esc(t.name)}</text>
    <rect x="${px + 26}" y="${py + 192}" width="${pw - 52}" height="2" fill="${LILAC_LINE}"/>
    ${rows}
  </g>
  ${spark(1160, 196, 24, SUN)}
  ${spark(1128, 160, 11, PINK)}
  ${spark(640, 560, 13, INDIGO)}
</svg>
`;
}

const SETS = { prd: prdSvg, "vyber-ai": vyberAiSvg, eshop: eshopSvg, navstevnost: navstevnostSvg, starlink: starlinkSvg, fakturace: fakturaceSvg, "ai-orchestrator": orchestratorSvg };
const only = process.argv[2];
if (only && !SETS[only]) throw new Error(`neznámá sada ${only}, povolené: ${Object.keys(SETS).join(", ")}`);
for (const [set, render] of Object.entries(SETS)) {
  if (only && set !== only) continue;
  for (const lang of ["cs", "en", "vi"]) {
  const name = `og-${set}${lang === "cs" ? "" : `-${lang}`}`;
  const svg = render(lang);
  writeFileSync(join(ROOT, "scripts", `${name}.svg`), svg);
  await sharp(Buffer.from(svg)).png().toFile(join(ROOT, "public", `${name}.png`));
  console.log(`public/${name}.png`);
  }
}
