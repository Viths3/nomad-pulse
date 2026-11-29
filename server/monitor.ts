import { db } from "./db.js";
import { sites, monitoringEnabled } from "./config.js";
import { transition, type Health } from "./policy.js";
import { deliverAlerts } from "./mail.js";
export async function probe(url: string) {
  if (!sites.some((site) => site.url === url))
    throw new Error("Sitio no permitido");
  const started = performance.now();
  try {
    // Never follow an externally controlled redirect to another host or private network.
    const response = await fetch(url, {
      method: "GET",
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
      headers: {
        "User-Agent": "NomadPulse/1.0 (+https://viths-nomad.up.railway.app)",
      },
    });
    await response.body?.cancel();
    const ok = response.status >= 200 && response.status < 300;
    return {
      status: ok ? "up" : "down",
      statusCode: response.status,
      latencyMs: Math.round(performance.now() - started),
      error: ok ? null : `Respuesta HTTP ${response.status}`,
    };
  } catch {
    return {
      status: "down",
      statusCode: null,
      latencyMs: Math.round(performance.now() - started),
      error: "Sin respuesta antes del límite de 8 segundos o fallo de conexión",
    };
  }
}
let busy = false;
export async function cycle() {
  if (busy || !monitoringEnabled) return;
  busy = true;
  try {
    await db.$transaction(
      async (tx) => {
        const lock = await tx.$queryRaw<
          { acquired: boolean }[]
        >`SELECT pg_try_advisory_xact_lock(9072911) AS acquired`;
        if (!lock[0]?.acquired) return;
        for (const site of sites) {
          const service = await tx.service.upsert({
            where: { id: site.id },
            update: { name: site.name, url: site.url },
            create: site,
          });
          const result = await probe(site.url);
          const next = transition(
            service.lastStatus as Health,
            result.status === "up",
            service.failureStreak,
            service.successStreak,
          );
          const now = new Date();
          await tx.check.create({
            data: { ...result, serviceId: site.id, createdAt: now },
          });
          await tx.service.update({
            where: { id: site.id },
            data: {
              lastStatus: next.status,
              failureStreak: next.failureStreak,
              successStreak: next.successStreak,
              checkedAt: now,
            },
          });
          if (next.opened)
            await tx.incident.create({
              data: {
                serviceId: site.id,
                title: `${site.name} no responde correctamente`,
                openedAt: now,
                alerts: { create: { kind: "down" } },
              },
            });
          if (next.resolved) {
            const incident = await tx.incident.findFirst({
              where: { serviceId: site.id, resolvedAt: null },
              orderBy: { openedAt: "desc" },
            });
            if (incident)
              await tx.incident.update({
                where: { id: incident.id },
                data: {
                  resolvedAt: now,
                  alerts: { create: { kind: "recovered" } },
                },
              });
          }
        }
        await tx.check.deleteMany({
          where: { createdAt: { lt: new Date(Date.now() - 30 * 86400000) } },
        });
      },
      { timeout: 45000, maxWait: 1000 },
    );
    // Serialize deliveries across replicas and scheduled cycles.
    await db.$transaction(
      async (tx) => {
        const lock = await tx.$queryRaw<
          { acquired: boolean }[]
        >`SELECT pg_try_advisory_xact_lock(9072912) AS acquired`;
        if (lock[0]?.acquired) await deliverAlerts();
      },
      { timeout: 120000 },
    );
  } finally {
    busy = false;
  }
}
