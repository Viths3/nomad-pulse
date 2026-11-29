import type { Snapshot } from "./types";
export function createDemo(): Snapshot {
  const now = new Date().toISOString();
  return {
    mode: "demo",
    generatedAt: now,
    intervalSeconds: 300,
    monitoringEnabled: false,
    mailConfigured: false,
    window: "24h",
    services: [
      {
        id: "demo",
        name: "Aplicación de ejemplo",
        url: "",
        status: "unknown",
        checkedAt: null,
        uptime: null,
        averageMs: null,
        samples: 0,
        checks: [],
      },
    ],
    incidents: [],
  };
}
export function simulate(
  snapshot: Snapshot,
  scenario: "up" | "down" | "slow",
): Snapshot {
  const now = new Date().toISOString();
  const service = snapshot.services[0];
  const status = scenario === "down" ? "down" : "up";
  const ms = scenario === "slow" ? 2400 : scenario === "down" ? 8000 : 180;
  const checks = [
    ...service.checks,
    {
      at: now,
      status,
      ms,
      code: status === "up" ? 200 : null,
      error: status === "down" ? "Fallo simulado" : null,
    },
  ].slice(-120);
  let incidents = [...snapshot.incidents];
  if (status === "down" && !incidents.some((i) => !i.resolvedAt))
    incidents.unshift({
      id: `simulation-${Date.now()}`,
      serviceId: service.id,
      serviceName: service.name,
      title: "Interrupción simulada",
      openedAt: now,
      resolvedAt: null,
      alerts: [],
    });
  if (status === "up")
    incidents = incidents.map((i) =>
      i.resolvedAt ? i : { ...i, resolvedAt: now },
    );
  return {
    ...snapshot,
    generatedAt: now,
    services: [
      {
        ...service,
        status,
        checkedAt: now,
        checks,
        samples: checks.length,
        uptime:
          (checks.filter((c) => c.status === "up").length / checks.length) *
          100,
        averageMs: Math.round(
          checks.reduce((sum, c) => sum + c.ms, 0) / checks.length,
        ),
      },
    ],
    incidents,
  };
}
