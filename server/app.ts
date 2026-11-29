import express from "express";
import { logFailure } from "./log.js";
import { resolve } from "node:path";
import { db } from "./db.js";
import {
  sites,
  intervalSeconds,
  monitoringEnabled,
  dbConfigured,
  mailConfigured,
} from "./config.js";
import { safeWindow, uptime } from "./policy.js";
export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use((req, res, next) => {
    res.set({
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "X-Frame-Options": "DENY",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
      "Content-Security-Policy":
        "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; form-action 'self'; base-uri 'self'",
    });
    if (process.env.NODE_ENV === "production")
      res.set(
        "Strict-Transport-Security",
        "max-age=31536000; includeSubDomains",
      );
    if (!["GET", "HEAD"].includes(req.method)) {
      res.status(405).json({ error: "Método no permitido" });
      return;
    }
    next();
  });
  app.get("/health", (_req, res) =>
    res.json({ app: "Nomad Pulse", status: "ok" }),
  );
  app.get("/api/status", async (req, res) => {
    res.set("Cache-Control", "no-store");
    if (!dbConfigured()) {
      res
        .status(503)
        .json({
          error:
            "El monitor real necesita PostgreSQL. Puedes explorar la simulación mientras se configura.",
        });
      return;
    }
    try {
      const days = safeWindow(req.query.window);
      const since = new Date(Date.now() - days * 86400000);
      const services = await db.service.findMany({
        where: { id: { in: sites.map((site) => site.id) } },
        include: {
          checks: {
            where: { createdAt: { gte: since } },
            orderBy: { createdAt: "asc" },
          },
        },
      });
      const incidents = await db.incident.findMany({
        where: { serviceId: { in: sites.map((site) => site.id) } },
        orderBy: { openedAt: "desc" },
        take: 100,
        include: {
          service: { select: { name: true } },
          alerts: {
            select: { kind: true, state: true, attempts: true, sentAt: true },
          },
        },
      });
      res.json({
        mode: "live",
        generatedAt: new Date().toISOString(),
        intervalSeconds,
        monitoringEnabled,
        mailConfigured: mailConfigured(),
        window: days === 7 ? "7d" : "24h",
        services: sites.map((site) => {
          const service = services.find((s) => s.id === site.id);
          const checks = service?.checks ?? [];
          return {
            ...site,
            status: service?.lastStatus ?? "unknown",
            checkedAt: service?.checkedAt ?? null,
            uptime: uptime(checks),
            averageMs: checks.length
              ? Math.round(
                  checks.reduce((sum, c) => sum + c.latencyMs, 0) /
                    checks.length,
                )
              : null,
            samples: checks.length,
            checks: checks
              .slice(-120)
              .map((c) => ({
                at: c.createdAt,
                status: c.status,
                ms: c.latencyMs,
                code: c.statusCode,
                error: c.error,
              })),
          };
        }),
        incidents: incidents.map((i) => ({
          id: i.id,
          serviceId: i.serviceId,
          serviceName: i.service.name,
          title: i.title,
          openedAt: i.openedAt,
          resolvedAt: i.resolvedAt,
          alerts: i.alerts,
        })),
      });
    } catch (error) {
      logFailure("snapshot_failed", error);
      res
        .status(503)
        .json({
          error:
            "No se pudo consultar el historial. Reintenta en unos momentos.",
        });
    }
  });
  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "Ruta no encontrada" });
  });
  const root = resolve("dist/client");
  app.use(express.static(root, { dotfiles: "deny", index: false }));
  app.get("/", (_req, res) => {
    res.set("Cache-Control", "no-cache");
    res.sendFile(resolve(root, "index.html"));
  });
  app.use((_req, res) => {
    res.status(404).send("No encontrado");
  });
  return app;
}
