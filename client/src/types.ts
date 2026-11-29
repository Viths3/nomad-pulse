export type Sample = {
  at: string;
  status: string;
  ms: number;
  code: number | null;
  error: string | null;
};
export type Service = {
  id: string;
  name: string;
  url: string;
  status: string;
  checkedAt: string | null;
  uptime: number | null;
  averageMs: number | null;
  samples: number;
  checks: Sample[];
};
export type Incident = {
  id: string;
  serviceId: string;
  serviceName: string;
  title: string;
  openedAt: string;
  resolvedAt: string | null;
  alerts: {
    kind: string;
    state: string;
    attempts: number;
    sentAt: string | null;
  }[];
};
export type Snapshot = {
  mode: string;
  generatedAt: string;
  intervalSeconds: number;
  monitoringEnabled: boolean;
  mailConfigured: boolean;
  window: string;
  services: Service[];
  incidents: Incident[];
};
