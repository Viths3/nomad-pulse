# Gmail por HTTPS

Este relay usa MailApp desde la cuenta propietaria de la implementación. Solo envía a `vithsnomad@gmail.com`; no lee el buzón. No autorizar una cuenta distinta.

1. Crear un proyecto privado en Apps Script con `Code.gs` y el manifiesto `appsscript.json` de esta carpeta.
2. En propiedades de la secuencia de comandos, guardar `PULSE_TO=vithsnomad@gmail.com` y `PULSE_SECRET` con 64 caracteres hexadecimales aleatorios. No incorporar la clave al código ni al repositorio.
3. Implementar una aplicación web que se ejecute como el propietario. El propietario debe autorizar el permiso de envío `script.send_mail`. Para solicitudes del servidor se necesita acceso HTTPS sin sesión de Google; cada mensaje exige firma HMAC válida y no puede elegir destinatario.
4. Guardar la URL `/macros/s/.../exec` en `MAIL_RELAY_URL` y la misma clave en `MAIL_RELAY_SECRET`, exclusivamente como variables privadas de Railway. Reiniciar/desplegar.
5. Enviar una prueba identificada como prueba y comprobar recepción antes de dar por configurada la entrega. No generar incidentes ficticios en producción.

Las solicitudes caducan a los cinco minutos; las aceptadas se deduplican siete días. El envío y el registro de aceptación no son una transacción con Gmail: una interrupción justo después del envío puede provocar un reintento duplicado. La aceptación no acredita lectura. La cuota depende de Google y puede cambiar; el relay rechaza si no queda cuota y Pulse conserva el aviso pendiente hasta cinco intentos.

El código público es una plantilla: no contiene URL de implementación, clave ni credenciales de Google. La implementación no está activa hasta completar autorización, propiedades y prueba real. Las pruebas locales usan únicamente un transporte simulado y una copia aislada del script.
