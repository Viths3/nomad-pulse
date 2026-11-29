import { createApp } from "./app.js";
import { cycle } from "./monitor.js";
import { db } from "./db.js";
import { intervalSeconds, dbConfigured } from "./config.js";
import { logFailure } from "./log.js";
const port = Number(process.env.PORT) || 8910;
const server = createApp().listen(port, "0.0.0.0", () =>
  console.log(`Nomad Pulse: http://localhost:${port}`),
);
const run = () => {
  if (dbConfigured())
    void cycle().catch(error => logFailure("monitor_cycle_failed", error));
};
run();
const timer = setInterval(run, intervalSeconds * 1000);
async function shutdown() {
  clearInterval(timer);
  server.close();
  await db.$disconnect();
}
process.once("SIGTERM", () => {
  void shutdown();
});
process.once("SIGINT", () => {
  void shutdown();
});
