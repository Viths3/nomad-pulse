import "dotenv/config";
export const sites = [
  {
    id: "viths",
    name: "Viths Nomad",
    url: "https://viths-nomad.up.railway.app/",
  },
  {
    id: "nexo",
    name: "Nexo Tecnology",
    url: "https://nexotecnology.up.railway.app/",
  },
  { id: "bookly", name: "BooklyPro", url: "https://booklypro.up.railway.app/" },
] as const;
export const intervalSeconds = Math.max(
  60,
  Number(process.env.CHECK_INTERVAL_SECONDS) || 300,
);
export const monitoringEnabled = process.env.MONITOR_ENABLED !== "false";
export const mailConfigured = () =>
  ["SMTP_HOST", "SMTP_FROM", "ALERT_TO"].every((key) =>
    Boolean(process.env[key]),
  );
export const dbConfigured = () => Boolean(process.env.DATABASE_URL);
