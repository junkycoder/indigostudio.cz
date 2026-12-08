// Share preview (OG 1200×630) pro články s vlastním obrázkem: og-<článek>(-en|-vi).png
//   prd = /prd: titulek vlevo, vpravo hromádka dlouhých stran a před ní jednostránkové zadání
//   vyber-ai = /vyber-ai: titulek vlevo, vpravo propustka pro AI na šňůrce (tři splněné podmínky)
//     a za ní zamítnutá propustka s razítkem „Zakázáno“
// Celovektorové (logo = cesty ze scripts/og*.svg), renderuje sharp.
// Spuštění: node scripts/og-clanky.mjs [prd|vyber-ai] (bez argumentu všechny sady)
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

const SETS = { prd: prdSvg, "vyber-ai": vyberAiSvg };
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
