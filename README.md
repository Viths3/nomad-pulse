# Nomad Pulse

Monitor HTTP de los proyectos de Viths Nomad, con PostgreSQL, incidentes persistentes, avisos SMTP y una simulación pública aislada.

## Qué hace

- Comprueba las páginas públicas de Viths Nomad, Nexo Tecnology y BooklyPro cada cinco minutos.
- Conserva 30 días de muestras; calcula disponibilidad por número de lecturas y respuesta media del periodo seleccionado.
- Abre un incidente después de dos fallos consecutivos y lo resuelve después de dos respuestas correctas.
- Registra avisos de caída/recuperación y reintenta su entrega por SMTP hasta cinco veces.
- La demo empieza sin historial y genera escenarios solo al pulsar sus controles. No escribe en PostgreSQL ni envía correos.

Una respuesta HTTP 2xx no verifica pagos, reservas ni todos los servicios internos. La supervisión comienza cuando se inicia el proceso; no hay historial inventado. Las respuestas 3xx se consideran fallidas para evitar seguir redirecciones fuera de la lista fija de sitios permitidos.

## Docker

```powershell
docker compose up -d --build
```

Abrir http://localhost:8910. El monitor empieza al iniciar el contenedor. `docker compose down` detiene la app sin borrar el volumen. No usar `down -v` si se desea conservar los datos.

La aplicación y la base de datos se publican solamente en la interfaz local de la PC. Las credenciales de desarrollo incluidas en Compose no deben usarse al exponer PostgreSQL en una red pública.

## Desarrollo

Node 22 y Docker son necesarios.

```powershell
npm ci
Copy-Item .env.example .env
docker compose up -d db
npm run db:deploy
npm run build
npm run dev
```

Para editar el frontend con recarga automática, ejecutar también `npm run dev:client` y abrir http://localhost:8911.

## Correo

En Railway Free/Trial/Hobby, SMTP está bloqueado: usar el [relay de Google por HTTPS](integrations/google-apps-script/README.md), con `MAIL_RELAY_URL` y `MAIL_RELAY_SECRET` como variables privadas. Requiere autorización del propietario y una prueba de recepción. El relay tiene prioridad cuando su configuración es válida.

Para Docker local o un alojamiento que permita SMTP: configurar `SMTP_HOST`, `SMTP_PORT`, `SMTP_FROM`, `ALERT_TO` y, si requiere autenticación, `SMTP_USER` y `SMTP_PASSWORD`. No se solicitan ni almacenan claves en el formulario público. Reiniciar la app después de cambiar variables.

Sin SMTP los incidentes funcionan y los avisos permanecen pendientes. Al configurarlo, los avisos pendientes pueden entregarse. El panel distingue configuración de correo y entrega registrada; el estado `sent` significa aceptado por el servidor SMTP, no confirmación de lectura. Una interrupción entre la aceptación SMTP y la confirmación en base de datos puede provocar un reintento; el Message-ID se conserva.

## Arquitectura

React y TypeScript en el navegador; Express y TypeScript en el servidor; Prisma con PostgreSQL. El navegador solo accede a una API pública de lectura. El comprobador usa una lista fija de tres destinos HTTPS y no acepta URLs del visitante. Los ciclos se serializan con un bloqueo asesor transaccional de PostgreSQL, evitando comprobaciones concurrentes entre réplicas.

```mermaid
flowchart LR
  Browser[React: monitor y simulación] -->|Solo lectura| API[Express API]
  API --> DB[(PostgreSQL)]
  Worker[Comprobador programado] -->|HTTPS permitido| Sites[Nexo / BooklyPro / Viths]
  Worker --> DB
  DB --> Outbox[Avisos pendientes]
  Outbox --> SMTP[SMTP configurado por el propietario]
```

Los tiempos se miden desde el servidor que ejecuta Pulse. El frontend consulta cada 30 segundos mientras la pestaña está visible. Los estados atrasados muestran una advertencia. Las gráficas muestran hasta 120 muestras recientes; el porcentaje usa todas las muestras del periodo seleccionado.

## Verificación

```powershell
npm run check
npm test
npm run build
```

CI realiza build y pruebas en GitHub. Se cubren las transiciones de incidentes, el cálculo con historial vacío, la simulación aislada y la API pública de lectura/archivos privados. Las pruebas de integración usan una base PostgreSQL separada y un transporte SMTP local de prueba; nunca datos ni destinatarios reales.

## Railway

Conectar el repositorio, crear PostgreSQL y definir `DATABASE_URL` como referencia al servicio de base de datos. `railway.json` ejecuta las migraciones antes del despliegue y utiliza `/health` para comprobar el proceso. La aplicación debe mantenerse ejecutándose para realizar las comprobaciones; no activar suspensión por inactividad en el monitor. El consumo depende de la aplicación y PostgreSQL; no es un servicio gratuito garantizado.

## Respaldo local de datos

Crear un volcado con `pg_dump` desde el contenedor de PostgreSQL, guardarlo en una ubicación de respaldo y verificar su restauración. Los repositorios no contienen los datos. No copiar directamente la carpeta interna del volumen con PostgreSQL en ejecución.

## Próximas fases

Usuarios, permisos, auditoría de configuración y monitores administrables requieren una interfaz privada. Esta versión publica únicamente estado HTTP, muestras e incidentes de las tres webs autorizadas. No ofrece edición ni autenticación ficticia.
