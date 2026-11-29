# Nomad Pulse

Operational application in the Viths Nomad family. Inherit the portfolio's charcoal/yellow identity, restrained for a working tool. Outfit regular/bold is self-hosted with its SIL OFL licence. No characters, stock images, marketing hero, fabricated metrics or simulated real uptime.

Signature: measured response history and an explicitly isolated incident simulator. A top bar, two view tabs and a service table keep navigation familiar. State belongs in query parameters. Loading, empty, error, stale and full states are implemented. Native keyboard controls and reduced motion are required.

Colour and typography use root tokens. Yellow marks selection, measured successful samples and primary action. Failures use both text and red; never colour alone. Data uses tabular numerals. At mobile widths the table scrolls inside its labelled region, not the document.

Real data always comes from PostgreSQL. Demo data is generated only when a visitor chooses a scenario, stays in browser memory and never posts to the server. No external email is sent until the owner configures SMTP. A public HTTP response is not a full application health check.

## Primera versión verificada

- Build TypeScript/Vite, pruebas de política y API, integración PostgreSQL y SMTP local: correctos.
- Docker: migración y proceso ejecutados como usuario sin privilegios; `/health` y `/api/status` responden.
- Navegador: selección de servicios, periodo, simulación de caída/recuperación, prevención de duplicados, reinicio y estado en URL; cero errores JavaScript y cero escrituras API desde la demo.
- Responsive comprobado a 320, 375, 768 y 1440 px.
- Hallmark app scope: 0 FAIL, 0 REFLEX. Las advertencias estáticas restantes corresponden a reglas anteriores anuladas por las correcciones de contraste y numerales.
- Revisión visual independiente: 2 hallazgos, 2 resueltos (escala en milisegundos visible en móvil y origen ficticio de muestras indicado en simulación).
- No se han configurado destinatarios ni contraseñas SMTP de producción.
