import { useEffect, useState } from "react";
import type { Snapshot, Service, Incident } from "./types";
import { createDemo, simulate } from "./demo";
import { getLocale, useLanguage } from "./locale";

const date = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat(getLocale(), {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(value))
    : "Sin comprobaciones";
const time = (value: string) =>
  new Intl.DateTimeFormat(getLocale(), {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(new Date(value));
const health = (value: string) =>
  value === "up"
    ? "Disponible"
    : value === "down"
      ? "Interrupción"
      : "Sin datos";
const percent = (value: number | null) =>
  value === null
    ? "—"
    : `${value.toLocaleString(getLocale(), { maximumFractionDigits: 2 })} %`;
function initial(key: string, fallback: string) {
  return new URLSearchParams(location.search).get(key) || fallback;
}
function updateUrl(values: Record<string, string>) {
  const url = new URL(location.href);
  Object.entries(values).forEach(([key, value]) =>
    url.searchParams.set(key, value),
  );
  history.replaceState(null, "", url);
}
function State({ value }: { value: string }) {
  return <span className={`state state-${value}`}>{health(value)}</span>;
}
function Latency({ service }: { service: Service }) {
  const samples = service.checks;
  if (!samples.length)
    return (
      <div className="chart-empty">
        <h3>El historial empieza con la primera comprobación.</h3>
        <p>Cada lectura aparecerá aquí con su tiempo de respuesta.</p>
      </div>
    );
  const max = Math.max(100, ...samples.map((s) => s.ms));
  const points = samples
    .map(
      (s, i) =>
        `${24 + (samples.length === 1 ? 0 : (i / (samples.length - 1)) * 900)},${170 - (s.ms / max) * 140}`,
    )
    .join(" ");
  return (
    <>
      <div
        className="chart"
        role="img"
        aria-label={`Tiempo de respuesta de ${service.name}: ${samples.length} muestras; última lectura ${samples.at(-1)!.ms} milisegundos.`}
      >
        <svg
          viewBox="0 0 960 210"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path className="chart-guide" d="M24 30H924M24 100H924M24 170H924" />
          <polyline className="chart-line" points={points} />
          {samples.length === 1 && (
            <circle
              className="chart-point"
              cx="24"
              cy={170 - (samples[0].ms / max) * 140}
              r="5"
            />
          )}
        </svg>
        <div className="chart-axis">
          <span>{time(samples[0].at)}</span>
          <span>Máximo {max.toLocaleString(getLocale())} ms</span>
          <span>{time(samples.at(-1)!.at)}</span>
        </div>
      </div>
      <div
        className="samples"
        aria-label="Resultado de las últimas comprobaciones"
      >
        {samples.map((s, i) => (
          <span
            key={`${s.at}-${i}`}
            className={`sample sample-${s.status}`}
            title={`${date(s.at)}: ${health(s.status)}, ${s.ms} ms${s.code ? `, HTTP ${s.code}` : ""}`}
          />
        ))}
      </div>
      <p className="caption">
        Últimas {samples.length} lecturas. Amarillo: respuesta HTTP correcta.
        Rojo: comprobación fallida.
      </p>
    </>
  );
}
function IncidentList({
  incidents,
  demo,
}: {
  incidents: Incident[];
  demo: boolean;
}) {
  return incidents.length ? (
    <ol className="incident-list">
      {incidents.map((i) => (
        <li key={i.id}>
          <div className="incident-symbol" aria-hidden="true">
            {i.resolvedAt ? "✓" : "!"}
          </div>
          <div>
            <h3>{i.title}</h3>
            <p>
              {i.serviceName}{" "}
              <span className="muted">
                {i.resolvedAt ? "Recuperado" : "Abierto"}
              </span>
            </p>
            <p className="caption">
              Inicio: {date(i.openedAt)}
              {i.resolvedAt && `; recuperación: ${date(i.resolvedAt)}`}
            </p>
            {!demo && (
              <p className="caption">
                {i.alerts.length
                  ? i.alerts
                      .map(
                        (a) =>
                          `${a.kind === "down" ? "Aviso de caída" : "Aviso de recuperación"}: ${a.state === "sent" ? "enviado" : a.attempts >= 5 ? "requiere revisión del correo" : "pendiente"}`,
                      )
                      .join("; ")
                  : "Sin avisos registrados"}
              </p>
            )}
          </div>
          <span className={`incident-status ${i.resolvedAt ? "" : "open"}`}>
            {i.resolvedAt ? "Resuelto" : "En curso"}
          </span>
        </li>
      ))}
    </ol>
  ) : (
    <div className="empty-state">
      <h3>
        {demo
          ? "Tu primer incidente empieza con una simulación."
          : "No hay incidentes registrados."}
      </h3>
      <p>
        {demo
          ? "Prueba una caída y después una recuperación. Verás el recorrido completo aquí."
          : "Los incidentes se abren después de dos comprobaciones fallidas consecutivas."}
      </p>
    </div>
  );
}
export function App() {
  useLanguage();
  const [mode, setMode] = useState(
    initial("mode", "live") === "demo" ? "demo" : "live",
  );
  const [tab, setTab] = useState(
    initial("tab", "monitor") === "incidents" ? "incidents" : "monitor",
  );
  const [window, setWindow] = useState(
    initial("window", "24h") === "7d" ? "7d" : "24h",
  );
  const [selected, setSelected] = useState(initial("site", "viths"));
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [demo, setDemo] = useState(createDemo);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [announcement, setAnnouncement] = useState("");
  useEffect(() => {
    updateUrl({ mode, tab, window, site: selected });
  }, [mode, tab, window, selected]);
  useEffect(() => {
    if (mode === "demo") {
      setLoading(false);
      setError("");
      return;
    }
    const controller = new AbortController();
    let active = true;
    const load = async () => {
      try {
        const response = await fetch(`/api/status?window=${window}`, {
          signal: controller.signal,
        });
        const data = await response.json();
        if (!response.ok)
          throw new Error(data.error || "No se pudo actualizar el monitor.");
        if (active) {
          setSnapshot(data);
          setError("");
        }
      } catch (e) {
        if (active && !controller.signal.aborted)
          setError(
            e instanceof Error ? e.message : "Sin conexión con el monitor.",
          );
      } finally {
        if (active) setLoading(false);
      }
    };
    setLoading(true);
    void load();
    const timer = globalThis.setInterval(() => {
      if (!document.hidden) void load();
    }, 30000);
    return () => {
      active = false;
      controller.abort();
      clearInterval(timer);
    };
  }, [mode, window, refresh]);
  const data = mode === "demo" ? demo : snapshot;
  const focused =
    data?.services.find((s) => s.id === selected) || data?.services[0];
  const stale = Boolean(
    mode === "live" &&
      data &&
      (!data.monitoringEnabled ||
        data.services.some(
          (s) =>
            s.checkedAt &&
            Date.now() - new Date(s.checkedAt).getTime() >
              data.intervalSeconds * 2500,
        )),
  );
  function run(scenario: "up" | "down" | "slow") {
    setDemo((previous) => simulate(previous, scenario));
    setAnnouncement(
      scenario === "down"
        ? "Caída simulada. Se abrió un incidente de ejemplo."
        : scenario === "slow"
          ? "Respuesta lenta simulada: 2400 milisegundos."
          : "Respuesta correcta simulada. Los incidentes abiertos quedan resueltos.",
    );
  }
  return (
    <>
      <a className="skip" href="#main">
        Saltar al monitor
      </a>
      <header className="topbar">
        <div className="container topbar-inner">
          <a className="brand" href="/?mode=live">
            <img src="/pulse.svg" width="36" height="36" alt="" />
            <span>
              Nomad <strong>Pulse</strong>
            </span>
          </a>
          <a
            className="portfolio-link"
            href="https://viths-nomad.up.railway.app/"
            target="_blank"
            rel="noopener noreferrer"
          >
            Viths Nomad
          </a>
        </div>
      </header>
      <main id="main" className="container">
        <div className="workspace-heading">
          <div>
            <h1>El pulso de tus proyectos.</h1>
            <p className="muted">
              Disponibilidad, respuesta e incidentes en un mismo lugar.
            </p>
          </div>
          <div className="mode-switch" aria-label="Origen de los datos">
            <button
              aria-pressed={mode === "live"}
              onClick={() => setMode("live")}
            >
              Monitor real
            </button>
            <button
              aria-pressed={mode === "demo"}
              onClick={() => setMode("demo")}
            >
              Simulación
            </button>
          </div>
        </div>
        {mode === "demo" && (
          <section className="demo-panel" aria-labelledby="demo-title">
            <div>
              <h2 id="demo-title">Tú controlas el siguiente evento.</h2>
              <p>Datos de ejemplo. No modifica webs reales ni envía correos.</p>
            </div>
            <div className="demo-actions">
              <button onClick={() => run("up")}>Simular recuperación</button>
              <button onClick={() => run("slow")}>Respuesta lenta</button>
              <button className="danger-action" onClick={() => run("down")}>
                Simular caída
              </button>
              <button
                className="text-action"
                onClick={() => {
                  setDemo(createDemo());
                  setAnnouncement("Simulación reiniciada.");
                }}
              >
                Reiniciar
              </button>
            </div>
          </section>
        )}
        <p className="sr-only" role="status">
          {announcement}
        </p>
        <div className="viewbar">
          <nav className="tabs" aria-label="Vistas del monitor">
            <button
              className={tab === "monitor" ? "active" : ""}
              aria-current={tab === "monitor" ? "page" : undefined}
              onClick={() => setTab("monitor")}
            >
              Monitoreo
            </button>
            <button
              className={tab === "incidents" ? "active" : ""}
              aria-current={tab === "incidents" ? "page" : undefined}
              onClick={() => setTab("incidents")}
            >
              Incidentes{data ? ` (${data.incidents.length})` : ""}
            </button>
          </nav>
          <div className="view-actions">
            {mode === "live" && (
              <>
                <label>
                  Periodo
                  <select
                    value={window}
                    onChange={(e) => setWindow(e.target.value)}
                  >
                    <option value="24h">Últimas 24 horas</option>
                    <option value="7d">Últimos 7 días</option>
                  </select>
                </label>
                <button
                  className="refresh"
                  disabled={loading}
                  onClick={() => setRefresh((n) => n + 1)}
                >
                  {loading ? "Consultando…" : "Actualizar"}
                </button>
              </>
            )}
          </div>
        </div>
        {error && (
          <div className="error-state" role="alert">
            <h2>No pudimos cargar el monitor.</h2>
            <p>{error}</p>
            {snapshot && (
              <p>
                Se conserva la última consulta: {date(snapshot.generatedAt)}.
              </p>
            )}
            <button onClick={() => setRefresh((n) => n + 1)}>Reintentar</button>
            <button className="text-action" onClick={() => setMode("demo")}>
              Explorar la simulación
            </button>
          </div>
        )}
        {stale && (
          <p className="notice" role="status">
            Las comprobaciones están pausadas o retrasadas. Revisa la hora de
            cada lectura; los estados podrían haber cambiado.
          </p>
        )}
        {loading && !data && !error && (
          <div className="loading-state" role="status">
            <h2>Consultando el historial…</h2>
            <p>Los datos aparecerán cuando PostgreSQL responda.</p>
            <div className="loading-row" />
            <div className="loading-row" />
            <div className="loading-row" />
          </div>
        )}
        {data && (
          <>
            <div className="data-context">
              <span>
                {mode === "demo"
                  ? "Simulación interactiva"
                  : `Comprobación HTTP cada ${Math.round(data.intervalSeconds / 60)} minutos`}
              </span>
              <span>
                {mode === "demo"
                  ? "Muestras generadas por tus acciones"
                  : `Última consulta: ${date(data.generatedAt)}`}
              </span>
            </div>
            {tab === "monitor" ? (
              <>
                <section aria-labelledby="services-title">
                  <div className="section-heading">
                    <h2 id="services-title">Servicios</h2>
                    <p className="muted">
                      {data.services.filter((s) => s.status === "up").length}{" "}
                      disponibles de {data.services.length}
                    </p>
                  </div>
                  <div
                    className="table-scroll"
                    role="region"
                    aria-label="Servicios y disponibilidad"
                    tabIndex={0}
                  >
                    <table>
                      <thead>
                        <tr>
                          <th scope="col">Proyecto</th>
                          <th scope="col">Estado</th>
                          <th scope="col">Disponibilidad</th>
                          <th scope="col">Respuesta media</th>
                          <th scope="col">Última lectura</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.services.map((s) => (
                          <tr
                            key={s.id}
                            className={
                              focused?.id === s.id ? "selected-row" : ""
                            }
                          >
                            <th scope="row">
                              <button
                                className="service-button"
                                aria-expanded={focused?.id === s.id}
                                onClick={() => setSelected(s.id)}
                              >
                                {s.name}
                                <small>
                                  {mode === "demo"
                                    ? "Servicio ficticio"
                                    : new URL(s.url).hostname}
                                </small>
                              </button>
                            </th>
                            <td data-label="Estado">
                              <State value={s.status} />
                            </td>
                            <td data-label="Disponibilidad" className="numeric">
                              {percent(s.uptime)}
                              <small>{s.samples} lecturas</small>
                            </td>
                            <td
                              data-label="Respuesta media"
                              className="numeric"
                            >
                              {s.averageMs === null
                                ? "—"
                                : `${s.averageMs.toLocaleString(getLocale())} ms`}
                            </td>
                            <td data-label="Última lectura">
                              {date(s.checkedAt)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
                {focused && (
                  <section
                    className="response-section"
                    aria-labelledby="response-title"
                  >
                    <div className="section-heading">
                      <div>
                        <h2 id="response-title">Respuesta de {focused.name}</h2>
                        <p className="muted">
                          {mode === "demo"
                            ? "Lecturas de ejemplo generadas en tu navegador."
                            : "Medida desde el servidor de Nomad Pulse."}
                        </p>
                      </div>
                      <State value={focused.status} />
                    </div>
                    <Latency service={focused} />
                    {focused.url && (
                      <a
                        href={focused.url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Abrir {focused.name}
                      </a>
                    )}
                  </section>
                )}
                <section
                  className="recent-incidents"
                  aria-labelledby="recent-title"
                >
                  <div className="section-heading">
                    <h2 id="recent-title">Últimos incidentes</h2>
                    <button
                      className="text-action"
                      onClick={() => setTab("incidents")}
                    >
                      Ver historial
                    </button>
                  </div>
                  <IncidentList
                    incidents={data.incidents.slice(0, 3)}
                    demo={mode === "demo"}
                  />
                </section>
              </>
            ) : (
              <section className="all-incidents">
                <div className="section-heading">
                  <h2>Historial de incidentes</h2>
                  <p className="muted">Hasta 100 incidentes recientes</p>
                </div>
                <IncidentList
                  incidents={data.incidents}
                  demo={mode === "demo"}
                />
              </section>
            )}
            <aside className="monitor-notes">
              <div>
                <h2>Qué estamos midiendo</h2>
                <p>
                  Respuesta HTTP de la página pública. No prueba pagos, reservas
                  ni acceso de usuarios. Los porcentajes usan las lecturas
                  disponibles del periodo, no tiempo de actividad continuo.
                </p>
              </div>
              <div>
                <h2>
                  {mode === "demo"
                    ? "Una prueba sin efectos externos"
                    : "Avisos por correo"}
                </h2>
                <p>
                  {mode === "demo"
                    ? "Una acción genera una muestra ficticia y actualiza el historial. Puedes reiniciar cuando quieras."
                    : data.mailConfigured
                      ? "Correo configurado. El historial muestra si cada aviso fue aceptado para envío o sigue pendiente."
                      : "Correo pendiente de configuración. Los incidentes se registran; todavía no se envían avisos."}
                </p>
              </div>
            </aside>
          </>
        )}
      </main>
      <footer className="container footer">
        <span>Nomad Pulse</span>
        <p>Diseñado y construido por Viths Nomad.</p>
        <a
          href="https://viths-nomad.up.railway.app/#contacto"
          target="_blank"
          rel="noopener noreferrer"
        >
          Hablemos de tu proyecto
        </a>
      </footer>
    </>
  );
}
