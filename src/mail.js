/* E-mail pro tým (poptávka, kniha návštěv): primárně Resend (https://resend.com) na info@,
   nezávislé na MX. Když Resend selže (chybí klíč, doména v Resendu není ověřená, výpadek),
   jde zpráva přes Cloudflare send_email (binding SEB) na ověřenou adresu Email Routingu,
   ať se poptávka neztratí. Cizím adresám (potvrzení odběru) takhle psát nejde — send_email
   smí jen na ověřené destinace. */
import { EmailMessage } from "cloudflare:email";

const TEAM = "info@indigostudio.cz";
// musí sedět s destination_address bindingu SEB ve wrangler.toml
const FALLBACK = "hromada.dan@gmail.com";

// from = adresa v naší doméně (poptavka@, kniha@); tag = předpona do logu
export async function sendToTeam(env, { from, replyTo, subject, text, tag }) {
  if (env.RESEND_API_KEY) {
    try {
      await sendViaResend(env.RESEND_API_KEY, { from, replyTo, subject, text });
      return;
    } catch (err) {
      console.log(`${tag} resend error:`, err && err.message);
      if (!env.SEB) throw err;
    }
  }
  if (!env.SEB) throw new Error("no mail transport");
  await env.SEB.send(new EmailMessage(from, FALLBACK, buildRaw({ from, replyTo, subject, text })));
}

async function sendViaResend(apiKey, { from, replyTo, subject, text }) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: `Indigo Studio <${from}>`,
      to: [TEAM],
      ...(replyTo ? { reply_to: replyTo } : {}),
      subject,
      text,
    }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Resend ${res.status}: ${detail.slice(0, 300)}`);
  }
}

function buildRaw({ from, replyTo, subject, text }) {
  const headers = [
    `From: Indigo Studio <${from}>`,
    `To: ${FALLBACK}`,
    ...(replyTo ? [`Reply-To: ${replyTo}`] : []),
    `Subject: =?UTF-8?B?${b64Utf8(subject)}?=`,
    `Message-ID: <${crypto.randomUUID()}@indigostudio.cz>`,
    `Date: ${new Date().toUTCString()}`,
    `MIME-Version: 1.0`,
    `Content-Type: text/plain; charset=utf-8`,
    `Content-Transfer-Encoding: base64`,
  ];
  return headers.join("\r\n") + "\r\n\r\n" + wrap76(b64Utf8(text)) + "\r\n";
}

function b64Utf8(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function wrap76(s) {
  return s.replace(/.{1,76}/g, "$&\r\n").replace(/\r\n$/, "");
}
