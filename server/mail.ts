import nodemailer from "nodemailer";
import { db } from "./db.js";
import { mailConfigured } from "./config.js";
import { relayConfigured, sendRelay } from "./mail-relay.js";
export async function deliverAlerts() {
  if (!mailConfigured()) return;
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_PORT === "465",
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
      : undefined,
    connectionTimeout: 8000,
    socketTimeout: 10000,
  });
  const alerts = await db.alert.findMany({
    where: { state: "pending", attempts: { lt: 5 } },
    include: { incident: { include: { service: true } } },
    take: 10,
    orderBy: { createdAt: "asc" },
  });
  for (const alert of alerts) {
    try {
      const recovery = alert.kind === "recovered";
      const message = {
        from: process.env.SMTP_FROM,
        to: process.env.ALERT_TO,
        messageId: `<${alert.id}@nomad-pulse.local>`,
        subject: `Nomad Pulse: ${alert.incident.service.name} ${recovery ? "recuperado" : "no disponible"}`,
        text: `${alert.incident.service.name}\n${alert.incident.service.url}\n${recovery ? "Dos comprobaciones satisfactorias confirman la recuperación." : "Dos comprobaciones fallidas confirman el incidente."}\nInicio: ${alert.incident.openedAt.toISOString()}\n${alert.incident.resolvedAt ? `Recuperación: ${alert.incident.resolvedAt.toISOString()}` : ""}\nUna comprobación HTTP no verifica todas las funciones de la aplicación.`,
      };
      if (relayConfigured()) await sendRelay({id: alert.id, subject: message.subject, text: message.text});
      else await transport.sendMail(message);
      await db.alert.update({
        where: { id: alert.id },
        data: {
          state: "sent",
          sentAt: new Date(),
          attempts: { increment: 1 },
          lastError: null,
        },
      });
    } catch {
      await db.alert.update({
        where: { id: alert.id },
        data: {
          attempts: { increment: 1 },
          lastError:
            "No se pudo entregar el correo. Revisa la conexión de correo.",
        },
      });
    }
  }
}
