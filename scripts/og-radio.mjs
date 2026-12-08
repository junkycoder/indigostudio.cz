// Share preview Rádia Indigo: public/radio/og.png (1200 × 630)
// Skříňka rádia s jantarovou stupnicí jazyků, název a podtitul. Kreslí se jako SVG a fotí headless Chromem
// (stejně jako scripts/og-vanoce.mjs). Spuštění: node scripts/og-radio.mjs
import { writeFileSync, unlinkSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { tmpdir } from "node:os";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CHROME = process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const FONT = "Helvetica, Arial, sans-serif";
const SERIF = "Georgia, 'Times New Roman', serif";

const LANGS = ["ENGLISH", "CYMRAEG", "LATINA", "DEUTSCH", "ČEŠTINA", "УКРАЇНСЬКА"];
const ON = 4; // ručička stojí na češtině
const labelX = (i) => 180 + i * 168;
const ticks = Array.from({ length: 49 }, (_, i) => {
  const x = 120 + i * 20, h = i % 4 === 0 ? 26 : 13;
  return `<rect x="${x}" y="${352 - h}" width="${i % 4 === 0 ? 3 : 2}" height="${h}" fill="rgba(70,30,0,${i % 4 === 0 ? 0.55 : 0.35})"/>`;
}).join("");
const labels = LANGS.map((l, i) =>
  `<text x="${labelX(i)}" y="300" text-anchor="middle" font-family="${FONT}" font-size="18" font-weight="800" letter-spacing="1.5" fill="${i === ON ? "#3a0d00" : "rgba(70,30,0,0.55)"}">${l}</text>`).join("");
const bars = [0.35, 0.6, 0.85, 0.7, 0.95, 0.8, 0.55, 0.75, 0.5, 0.65, 0.4, 0.5, 0.3, 0.38, 0.22, 0.28]
  .map((v, i) => `<rect x="${120 + i * 26}" y="${560 - v * 130}" width="18" height="${v * 130}" rx="5" fill="url(#bar)"/>`).join("");

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <!-- Generuje scripts/og-radio.mjs, ručně neupravovat. -->
  <defs>
    <radialGradient id="bg" cx="85%" cy="0%" r="90%"><stop offset="0" stop-color="#3a1580"/><stop offset="1" stop-color="#0f0a22"/></radialGradient>
    <linearGradient id="cab" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4a1fd1"/><stop offset="0.55" stop-color="#2a018a"/><stop offset="1" stop-color="#1a0059"/></linearGradient>
    <linearGradient id="dial" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe7a6"/><stop offset="0.7" stop-color="#ffc24d"/><stop offset="1" stop-color="#f0a92e"/></linearGradient>
    <linearGradient id="bar" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ffb547"/><stop offset="0.55" stop-color="#ff5fa2"/><stop offset="1" stop-color="#b899ff"/></linearGradient>
    <pattern id="holes" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="6" cy="6" r="2" fill="rgba(0,0,0,0.45)"/></pattern>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect x="60" y="40" width="1080" height="560" rx="44" fill="url(#cab)"/>
  <text x="110" y="150" font-family="${SERIF}" font-style="italic" font-weight="700" font-size="84" fill="#f3efff">Rádio Indigo</text>
  <rect x="866" y="96" width="160" height="56" rx="28" fill="rgba(0,0,0,0.28)"/>
  <circle cx="896" cy="124" r="11" fill="#ff3b5c"/>
  <text x="922" y="133" font-family="${FONT}" font-size="24" font-weight="800" letter-spacing="4" fill="#fff">ŽIVĚ</text>
  <rect x="100" y="250" width="1000" height="120" rx="20" fill="url(#dial)"/>
  ${labels}
  ${ticks}
  <rect x="${labelX(ON) - 2}" y="258" width="5" height="104" rx="2" fill="#ff3b5c"/>
  <rect x="100" y="400" width="440" height="170" rx="24" fill="#16063f"/>
  <rect x="100" y="400" width="440" height="170" rx="24" fill="url(#holes)"/>
  ${bars}
  <text x="590" y="450" font-family="${FONT}" font-size="22" font-weight="800" letter-spacing="4" fill="#ffc24d">VÁNOČNÍ HITY NONSTOP</text>
  <text x="590" y="500" font-family="${FONT}" font-size="34" font-weight="700" fill="#fff">Šest koled v&#160;šesti jazycích</text>
  <text x="590" y="552" font-family="${FONT}" font-size="28" font-weight="600" fill="rgba(255,255,255,0.75)">radio.indigostudio.cz</text>
</svg>
`;

const src = join(tmpdir(), "og-radio.svg");
writeFileSync(src, svg);
const png = join(ROOT, "public", "radio", "og.png");
execFileSync(CHROME, [
  "--headless", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1",
  "--window-size=1200,630", "--virtual-time-budget=2000", `--screenshot=${png}`, pathToFileURL(src).href,
], { stdio: "ignore" });
unlinkSync(src);
console.log("public/radio/og.png");
