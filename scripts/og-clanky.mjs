// Share preview (OG 1200×630) pro články s vlastním obrázkem: og-<článek>(-en|-vi).png
//   prd = /prd: titulek vlevo, vpravo hromádka dlouhých stran a před ní jednostránkové zadání
// Celovektorové (logo = cesty ze scripts/og*.svg), renderuje sharp.
// Spuštění: node scripts/og-clanky.mjs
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

for (const lang of ["cs", "en", "vi"]) {
  const name = `og-prd${lang === "cs" ? "" : `-${lang}`}`;
  const svg = prdSvg(lang);
  writeFileSync(join(ROOT, "scripts", `${name}.svg`), svg);
  await sharp(Buffer.from(svg)).png().toFile(join(ROOT, "public", `${name}.png`));
  console.log(`public/${name}.png`);
}
