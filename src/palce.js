// Palce nahoru/dolů pod články. Výsledek začíná na 42 (přání zadavatele).
// GET  /api/palce?a=prd            → { count }
// POST /api/palce { a, id, v }     → { count }   v = 1 | -1 | 0 (zpět)
// id = náhodný klíč čtenáře z localStorage (public/palce.js); ukládá se jen jeho otisk.

import { today, visitorHash } from "./kniha.js";

const START = 42;
// články, pod kterými palce jsou (česká adresa bez lomítka, platí pro všechny jazyky)
export const ARTICLES = new Set(["pruvodce", "mrtvy-internet", "platby", "prd", "doprava", "vyber-ai", "eshop", "navstevnost", "starlink", "mcp-server", "fakturace", "ai-orchestrator", "qr-kody"]);
// kolik nových čtenářů jednoho článku smí za den přijít z jednoho připojení
const NEW_PER_IP = 8;

export async function handlePalce(request, env, url) {
  const db = env.KNIHA;
  if (request.method === "GET") {
    const article = url.searchParams.get("a") || "";
    if (!ARTICLES.has(article)) return json({ error: "unknown" }, 404);
    return json({ count: await total(db, article) }, 200, "public, max-age=10");
  }
  if (request.method !== "POST") return json({ error: "Method Not Allowed" }, 405);

  let body;
  try { body = await request.json(); } catch { return json({ error: "bad" }, 400); }
  const article = String(body?.a || "");
  const id = String(body?.id || "");
  const value = Number(body?.v);
  if (!ARTICLES.has(article) || !/^[a-f0-9]{32}$/.test(id) || ![1, -1, 0].includes(value)) {
    return json({ error: "bad" }, 400);
  }

  const voter = await sha256(`palce|${id}`);
  const existing = await db.prepare(`SELECT 1 FROM votes WHERE article = ?1 AND voter = ?2`).bind(article, voter).first();
  if (existing) {
    await db.prepare(`UPDATE votes SET value = ?3 WHERE article = ?1 AND voter = ?2`).bind(article, voter, value).run();
  } else {
    const day = today();
    const ip = await visitorHash(db, day, request, false);
    const recent = await db
      .prepare(`SELECT COUNT(*) AS n FROM votes WHERE article = ?1 AND day = ?2 AND ip = ?3`)
      .bind(article, day, ip)
      .first();
    if ((recent?.n || 0) >= NEW_PER_IP) return json({ error: "limit", count: await total(db, article) }, 429);
    await db
      .prepare(`INSERT INTO votes (article, voter, value, day, ip) VALUES (?1, ?2, ?3, ?4, ?5)`)
      .bind(article, voter, value, day, ip)
      .run();
  }
  return json({ count: await total(db, article) });
}

async function total(db, article) {
  const row = await db.prepare(`SELECT COALESCE(SUM(value), 0) AS s FROM votes WHERE article = ?1`).bind(article).first();
  return START + (row?.s || 0);
}

function json(data, status = 200, cache = "no-store") {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": cache },
  });
}

async function sha256(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
}
