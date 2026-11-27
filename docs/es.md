# Gandi LiveDNS

## Presentación

Esta integración convierte Gladys en el **cliente de DNS dinámico** de tus dominios en **Gandi**. Tu proveedor de internet puede cambiar en cualquier momento la dirección pública de tu casa; con esta integración, un nombre de tu propio dominio (`casa.ejemplo.es`) siempre apunta a ella, para llegar a tu casa, a un NAS o a una VPN por su nombre. Gladys comprueba cada 5 minutos por defecto y solo escribe un registro cuando no contiene la dirección pública.

Hasta **diez nombres**: nombres completos, la **raíz** de un dominio (`ejemplo.es`) o un **comodín** (`*.ejemplo.es`), que siguen la dirección **IPv4** (registro A), la dirección **IPv6** (registro AAAA) o ambas. Cada nombre se convierte en un dispositivo con sus direcciones, su estado y el número de cambios; las escenas pueden reaccionar cuando cambia la dirección pública o falla una actualización, y un widget del panel lo muestra todo de un vistazo.

Usa la **API LiveDNS** oficial de Gandi con un **token de acceso personal**. En cada comprobación lee el registro en Gandi: un registro ausente se crea, un registro cambiado en otro sitio se restablece. Es una integración **en la nube**: la dirección pública se lee en servicios de eco (ipify, icanhazip, ident.me), y los registros se leen y escriben en `api.gandi.net`.

## Requisitos previos

- Gladys Assistant 5.3.0 o posterior.
- Un dominio en Gandi que use los servidores de nombres **LiveDNS** (el ajuste por defecto en Gandi: dominio → **Registros DNS** muestra los registros).
- Un **token de acceso personal** (web de Gandi → tu cuenta → **Opciones de autenticación** → **Tokens de acceso personal** → **Crear un token**): elige la organización del dominio, limítalo al dominio y marca el permiso de **gestionar la configuración técnica de los dominios**. Copia el token: solo se muestra una vez. Los tokens caducan: anota la fecha de fin y renuévalo antes.
- Para IPv6, una conexión IPv6 hasta el Docker de Gladys.

## Configuración

| Campo                    | Qué introducir                                                                                 |
| ------------------------ | ---------------------------------------------------------------------------------------------- |
| Token de acceso personal | El token creado en la web de Gandi.                                                            |
| Nombres                  | Separados por comas, diez como máximo: `casa.ejemplo.es`, `ejemplo.es` (raíz), `*.ejemplo.es`. |
| Registros que actualizar | IPv4 (A, por defecto), IPv6 (AAAA), o ambos.                                                   |
| TTL de los registros     | De 5 minutos (por defecto) a 3 horas: tiempo que los resolvedores guardan la dirección.        |
| Comprobación             | Cada minuto, 5 minutos (por defecto), 15 o 30 minutos.                                         |
| Idioma de los textos     | Nombres de los dispositivos, estado y resúmenes de escenas. Automático sigue tu panel.         |

Pulsa **Probar la conexión**: cada registro se lee en Gandi (y se escribe si hace falta), y la respuesta indica, por registro, «ya 203.0.113.7», la dirección nueva o el error. **Diagnóstico** escribe lo que sabe la integración en la pestaña Registros, con el token oculto.

La integración gestiona sola los registros de estos nombres: sus valores anteriores se sustituyen por la dirección pública sola. No pongas un nombre que lleve otras direcciones a propósito (reparto de carga, servidor en otro sitio).

## Uso

### Dispositivos

En **Descubrir**, crea un dispositivo por nombre:

| Funcionalidad                  | Contenido                                                                          |
| ------------------------------ | ---------------------------------------------------------------------------------- |
| Dirección IPv4 (registro A)    | La dirección que contiene el registro A en Gandi.                                  |
| Dirección IPv6 (registro AAAA) | Lo mismo para IPv6, cuando se sigue.                                               |
| Estado de Gandi                | «Actualizado», «Esperando la primera comprobación» o el último error, en palabras. |
| Cambios de dirección           | El número de actualizaciones escritas; su historial muestra cuándo ocurrieron.     |

### Widget del panel

**Gandi LiveDNS** muestra la IPv4 pública (y la IPv6), luego cada registro con su estado, la hora de la última comprobación y un botón **Actualizar ahora**.

![El widget Gandi LiveDNS, cada registro al día, luego un dominio que el token no puede cambiar (ilustración generada, no una captura de pantalla)](https://raw.githubusercontent.com/William-De71/gladys-gandi-livedns/main/docs/assets/widgets.es.png)

### Escenas

Disparadores:

- **Dirección pública cambiada**: con la dirección anterior y la nueva; filtro: IPv4 o IPv6.
- **Registro actualizado**: se escribió un registro con una dirección nueva (también cuando se había cambiado en otro sitio); filtros: nombre, IPv4 o IPv6.
- **Actualización fallida**: una vez por error, no en cada comprobación; filtros: nombre, error (token rechazado, sin permisos en el dominio, dominio ausente de LiveDNS, cambio rechazado, Gandi inaccesible, dirección pública desconocida…).

Acciones:

- **Actualizar ahora**: un nombre o todos, sin esperar a la próxima comprobación. Devuelve los contadores y un resumen. Nunca lanza un disparador.
- **Leer la dirección pública**: la IPv4 y la IPv6 públicas, para ponerlas en un mensaje.

Ejemplos:

- «Dirección pública cambiada» → enviar «Nueva dirección: {{triggerEvent.data.ip}}» a tu teléfono.
- «Actualización fallida», error «token rechazado» → avisarte para renovar el token.
- Cada mañana → «leer la dirección pública» → escribirla en un registro o un mensaje.

### Transporte

Solo en la nube: la dirección pública se lee en `api.ipify.org`, `ipv4.icanhazip.com` y `v4.ident.me` (el siguiente cuando uno falla; sus gemelos IPv6 para IPv6), y los registros se leen y escriben en `api.gandi.net` por HTTPS con tu token. Esos servicios solo ven la dirección de tu casa. Nada más sale de tu red.

## Solución de problemas

- **La integración se detuvo tras un error**: un token rechazado, un dominio sin permisos, un dominio ausente de LiveDNS o un cambio rechazado detiene las actualizaciones (de todo, o de ese nombre) en lugar de preguntar a Gandi una y otra vez. Corrige la configuración, o pulsa **Probar la conexión** una vez resuelto el problema en Gandi: vuelve a intentarlo enseguida. Un reinicio no levanta la parada.
- **Token rechazado (¿caducado?)**: el token es incorrecto, ha caducado o se ha borrado. Crea uno nuevo y pégalo.
- **Sin permisos en este dominio**: el token funciona pero no puede cambiar este dominio: edita el token en la web de Gandi (dominios y permiso de gestionar la configuración técnica).
- **Dominio ausente de Gandi LiveDNS**: el token no ve ninguna zona que contenga este nombre. Comprueba la ortografía, que el dominio esté en la organización del token y que use los servidores de nombres LiveDNS.
- **Cambio rechazado por Gandi**: Gandi se negó a escribir el registro, a menudo porque el nombre ya tiene un registro CNAME. Borra el CNAME o elige otro nombre.
- **Error de Gandi, reintento en breve**: Gandi falló (HTTP 5xx: nada durante 5 minutos) o limitó las peticiones (HTTP 429: más de 1 000 por minuto desde tu dirección, otros programas incluidos; nada durante 15 minutos).
- **IPv6 pública desconocida**: el Docker de Gladys no tiene acceso IPv6 a internet. Quédate solo con IPv4.
- Para informar de un problema, indica las versiones de Gladys y de la integración y las líneas del botón **Diagnóstico**.
