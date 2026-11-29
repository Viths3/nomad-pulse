import { createHmac } from "node:crypto";

export type RelayMessage = { id: string; subject: string; text: string };
export function relayUrl(value = process.env.MAIL_RELAY_URL || "") {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "script.google.com" &&
      /^\/macros\/s\/[\w-]+\/exec$/.test(url.pathname) && !url.search &&
      !url.username && !url.password ? url.href : null;
  } catch { return null; }
}
export function relayConfigured() {
  return Boolean(relayUrl() && (process.env.MAIL_RELAY_SECRET?.length || 0) >= 32);
}
export function signMessage(message: RelayMessage, secret: string, timestamp = Date.now()) {
  const content = `${timestamp}\n${message.id}\n${message.subject}\n${message.text}`;
  return { ...message, timestamp, signature: createHmac("sha256", secret).update(content).digest("hex") };
}
export async function sendRelay(message: RelayMessage, request: typeof fetch = fetch) {
  const url = relayUrl();
  if (!url || !relayConfigured()) throw new Error("Mail relay is not configured");
  const response = await request(url, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(signMessage(message, process.env.MAIL_RELAY_SECRET!)),
    signal: AbortSignal.timeout(15000), redirect: "follow",
  });
  if (!response.ok) throw new Error("Mail relay rejected the request");
  const result = await response.json() as { ok?: boolean };
  if (result.ok !== true) throw new Error("Mail relay did not accept the message");
}
