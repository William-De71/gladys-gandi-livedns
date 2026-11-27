# Gladys Gandi LiveDNS

[English](README.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · **Español**

[![Licencia: Apache-2.0](https://img.shields.io/badge/licencia-Apache--2.0-blue.svg)](LICENSE)
[![Última versión](https://img.shields.io/github/v/release/William-De71/gladys-gandi-livedns?sort=semver)](https://github.com/William-De71/gladys-gandi-livedns/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/William-De71/gladys-gandi-livedns/release.yml?branch=main&label=CI)](https://github.com/William-De71/gladys-gandi-livedns/actions/workflows/release.yml)
[![Gladys](https://img.shields.io/badge/Gladys-%E2%89%A5%205.3.0-2f6fb5)](https://gladysassistant.com)

![Gandi LiveDNS para Gladys Assistant](cover.jpg)

Integración externa de [Gladys Assistant](https://gladysassistant.com) de **DNS dinámico con [Gandi LiveDNS](https://www.gandi.net)**: Gladys mantiene nombres de tus propios dominios (`casa.ejemplo.es`) apuntando a la dirección pública IPv4 / IPv6 de tu casa, mediante la API LiveDNS oficial y un token de acceso personal. Cada nombre se convierte en un dispositivo, y las escenas pueden reaccionar cuando cambia la dirección pública o falla una actualización.

Documentación de usuario: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

> Integración comunitaria, sin relación con Gandi ni respaldada por Gandi.

## Funciones

- **Hasta diez nombres** en un solo campo: nombres completos, la raíz de un dominio (`ejemplo.es`) o un comodín (`*.ejemplo.es`), en cualquier dominio del token servido por LiveDNS; IPv4 (A), IPv6 (AAAA) o ambas; un TTL de 5 minutos a 3 horas.
- **Un dispositivo por nombre**: direcciones IPv4 e IPv6 que contiene Gandi, estado en palabras, número de cambios de dirección.
- **3 disparadores de escena**: dirección pública cambiada, registro actualizado, fallo de actualización (una vez por error).
- **2 acciones de escena**: actualizar ahora (un nombre o todos), leer la dirección pública.
- **1 widget del panel**: la dirección pública y cada nombre con su estado, y un botón **Actualizar ahora**.
- **Botones de configuración**: probar la conexión (cada nombre enviado al momento), diagnóstico.
- Cada registro se lee en Gandi y solo se escribe si no contiene la dirección pública: un registro ausente se crea, un registro cambiado en otro sitio se restablece. Un token o un nombre rechazado detiene las actualizaciones hasta un cambio de configuración (incluso tras un reinicio); no se envía nada durante 5 minutos tras una avería de Gandi, 15 tras una limitación. Cuatro idiomas (inglés, francés, alemán, español).

![El widget Gandi LiveDNS, cada registro al día, luego un dominio que el token no puede cambiar (ilustración generada, no una captura de pantalla)](docs/assets/widgets.es.png)

## Funcionamiento

![Arquitectura (ilustración)](docs/assets/architecture.svg)

```mermaid
flowchart LR
  G[Gladys Assistant] <-->|REST /api/integration/v1/* + WebSocket| I[contenedor gladys-gandi-livedns]
  I -->|HTTPS| E[Servicios de eco<br/>ipify, icanhazip, ident.me]
  I -->|HTTPS, token Bearer| O[api.gandi.net<br/>/v5/livedns]
  I --- D[(/data<br/>registros, paradas)]
```

En cada comprobación (cada 5 minutos por defecto), la integración lee la dirección pública en servicios de eco (el siguiente si uno falla). Lista las zonas que alcanza el token (`GET /v5/livedns/domains`, de nuevo cada hora o cuando un nombre aún no tiene zona), toma para cada nombre la zona más larga en la que termina, y lee su registro (`GET /v5/livedns/domains/{zona}/records/{nombre}/{A|AAAA}`, `@` para la raíz). Solo se escribe un registro que no contiene únicamente la dirección pública (`PUT` con `rrset_values` y `rrset_ttl`), lo que también crea un registro ausente. Son como máximo dos peticiones por nombre y familia, muy por debajo de las 1 000 por minuto que permite Gandi. Gandi responde 403 tanto a un token incorrecto como a un token sin permisos en un dominio: la integración vuelve a leer la lista de zonas para distinguirlos.

```mermaid
sequenceDiagram
  participant U as Usuario
  participant G as Gladys
  participant I as Integración
  participant E as Servicio de eco
  participant O as Gandi LiveDNS
  I->>G: dispositivos descubiertos (uno por nombre)
  U->>G: crea «casa.ejemplo.es (Gandi)»
  G->>I: device-created
  loop cada 5 minutos (1 a 30 min)
    I->>E: ¿dirección pública?
    E-->>I: 198.51.100.23
    I->>O: GET records/casa/A (token Bearer)
    O-->>I: rrset_values
    alt no es la dirección pública
      I->>O: PUT records/casa/A
      O-->>I: 201
      I->>G: estados cambiados, eventos de escena
    end
  end
  G->>I: widget-get / acción de escena
  I-->>G: contenido / salidas
```

### Transporte

Solo cloud (`"transports": ["cloud"]`): el catálogo muestra el distintivo cloud, y no hay botón «preferir la conexión local». La integración contacta con los servicios de eco `api.ipify.org`, `ipv4.icanhazip.com`, `v4.ident.me` (y sus gemelos IPv6 cuando se sigue el IPv6), que solo ven la dirección de tu casa, y con `api.gandi.net` con tu token. El token se queda en Gladys y en el contenedor; el botón **Diagnóstico** solo muestra su longitud.

## Dispositivos y funciones

| Dispositivo        | Función                        | Categoría / tipo           | Rango          |
| ------------------ | ------------------------------ | -------------------------- | -------------- |
| `<nombre>` (Gandi) | Dirección IPv4 (registro A)    | `text` / text              | —              |
| `<nombre>` (Gandi) | Dirección IPv6 (registro AAAA) | `text` / text              | —              |
| `<nombre>` (Gandi) | Estado de Gandi                | `text` / text              | —              |
| `<nombre>` (Gandi) | Cambios de dirección           | `counter-sensor` / integer | 0 – 10 000 000 |

Id externo: `host:<nombre>`, el nombre completo en minúsculas, sea cual sea su lugar en la lista. Las funciones IPv4 / IPv6 solo existen si se sigue esa familia. `should_poll` es false: la integración comprueba con su propio temporizador.

## Disparadores, acciones de escena y widgets

| Tipo       | Clave               | Uso                                                                                            |
| ---------- | ------------------- | ---------------------------------------------------------------------------------------------- |
| Disparador | `public_ip_changed` | La dirección pública cambió; filtro: IPv4 / IPv6.                                              |
| Disparador | `record_updated`    | Se escribió un registro con una dirección nueva; filtros: dispositivo del nombre, IPv4 / IPv6. |
| Disparador | `update_failed`     | Un nombre no se pudo actualizar, una vez por error; filtros: dispositivo del nombre, error.    |
| Acción     | `update_now`        | Comprobar y actualizar ahora; un nombre o todos.                                               |
| Acción     | `get_public_ip`     | La IPv4 y la IPv6 públicas, y una frase.                                                       |
| Widget     | `status`            | Dirección pública, cada nombre con su estado, **Actualizar ahora**.                            |

Las variables de los disparadores dan el nombre, el tipo de dirección, la dirección nueva y la anterior, y para un fallo el código y el mensaje de error. La primera comprobación es una referencia: la dirección pública vista al instalar no dispara nada, y un reinicio nunca dispara dos veces el mismo cambio. Una acción de escena nunca lanza un disparador (sin bucles) ni levanta una parada; un cambio que vio se dispara en la siguiente comprobación.

Ejemplos:

- «Dirección pública cambiada» → enviar «Nueva dirección: {{triggerEvent.data.ip}}» a tu teléfono.
- «Fallo de actualización», error «token rechazado» → recordarte renovar el token.
- Cada mañana → «leer la dirección pública» → escribirla en un mensaje.

## Requisitos

- Gladys Assistant **5.3.0** o posterior (widgets, disparadores y acciones de escena de las integraciones externas, palabras clave del catálogo de Gladys 5.3). Las instancias más antiguas no pueden instalar la integración.
- Un dominio en Gandi que use los servidores de nombres **LiveDNS**, y un **token de acceso personal** limitado a ese dominio con el permiso de gestionar la configuración técnica de los dominios. Los tokens caducan: renuévalo antes de su fecha de fin.

## Instalación

- **Desde la tienda** de Gladys (Integraciones → Integraciones externas), en un clic, una vez indexada.
- **Desde la URL del repositorio**: `https://github.com/William-De71/gladys-gandi-livedns`.
- **Modo desarrollador**: construye la imagen en local (`docker build -t gladys-gandi-livedns .`) e instálala desde Gladys.

## Configuración

| Campo                    | Descripción                                                                             |
| ------------------------ | --------------------------------------------------------------------------------------- |
| Token de acceso personal | El token de Gandi (secreto).                                                            |
| Nombres                  | Separados por comas, diez como máximo: `casa.ejemplo.es`, `ejemplo.es`, `*.ejemplo.es`. |
| Registros que actualizar | IPv4 (A, por defecto), IPv6 (AAAA), o ambos.                                            |
| TTL de los registros     | 5 minutos (por defecto), 10 o 30 minutos, 1 o 3 horas.                                  |
| Comprobación             | Cada minuto, 5 minutos (por defecto), 15 o 30 minutos.                                  |
| Idioma de los textos     | Nombres de dispositivos, estado y resúmenes de escena. Automático sigue el panel.       |

Botones: **Probar la conexión** (lee al momento cada registro en Gandi, escribe los que deben cambiar, levanta una parada y muestra el resultado por registro) y **Diagnóstico** (escribe la configuración, las direcciones públicas, las zonas, los registros y los últimos errores en la pestaña Registros, token oculto).

La integración gestiona sola los registros de estos nombres: sus valores anteriores se sustituyen por la dirección pública sola.

## Uso

1. Crea un token de acceso personal en la web de Gandi, introdúcelo con tus nombres, guarda y pulsa **Probar la conexión**.
2. En la pestaña **Descubrir**, crea el dispositivo de cada nombre.
3. Añade el widget **Gandi LiveDNS** a un panel, y crea escenas con los disparadores y acciones de arriba.

## Desarrollo

```bash
npm install
npm test                       # node --test, nunca toca la red
npm run lint && npm run format:check
npx github:GladysAssistant/integration-store . --skip-image-check
scripts/build-cover.sh         # cover.jpg desde docs/assets/cover.svg
docs/illustrations/render.sh   # docs/assets/widgets.<lang>.png
node .github/scripts/release.mjs next
```

En local, el SDK lee `GLADYS_HOST_API_URL`, `GLADYS_INTEGRATION_TOKEN` y `GLADYS_INTEGRATION_SELECTOR`; `DEBUG=gladys-integration-sdk` muestra los registros del SDK y comprueba cada contenido de widget. Las pruebas usan una red falsa que responde como la API LiveDNS (401 sin token, 403 para un token incorrecto, 404 para un registro ausente, 201 para un PUT, 409, 429, 5xx). Las reglas del proyecto están en [CLAUDE.md](CLAUDE.md).

## Proceso de publicación

![Pipeline de publicación (ilustración)](docs/assets/release-pipeline.svg)

Cada fusión en `main` lanza la CI y luego calcula la versión a partir de los [Conventional Commits](https://www.conventionalcommits.org/) desde la última etiqueta: `feat` → menor, `fix` / `perf` → parche, `!` o `BREAKING CHANGE` → mayor (una menor por debajo de 1.0.0); `docs`, `chore`, `ci`, `test`, `style`, `refactor`, `build` solos no publican nada. Se genera la sección del changelog, se sube la etiqueta, se construye la imagen multiarquitectura, luego `main` recibe el commit de publicación, se crea la GitHub Release y un último job comprueba la imagen pública, el validador de la tienda y el topic.

- El título de la pull request se convierte en el commit squash y luego en la línea del changelog: escríbelo en inglés, para el usuario (`pr-title.yml` lo comprueba). No edites nunca `CHANGELOG.md` a mano.
- La 1.0.0 es una decisión: Actions → Release → Run workflow con `release-as: 1.0.0`. `dry-run` muestra la versión y las notas sin publicar.
- **Rama protegida**: unos rulesets exigen una pull request en `main` y bloquean las etiquetas `v*`; solo pasan el mantenedor y las deploy keys. La publicación hace push con la deploy key del entorno `release` (secreto `RELEASE_DEPLOY_KEY`, solo `main`): una ejecución lanzada desde otra rama nunca la obtiene. `build.yml` y `github-release.yml` no arrancan con una etiqueta: la publicación los llama, o lánzelos a mano (Actions → Run workflow, con `version` para la imagen) para terminar una publicación.
- Tras la primera publicación, haz público el paquete `ghcr.io` (Package settings → Change visibility); si no, Gladys no puede descargarlo.

## Solución de problemas

Consulta [docs/es.md](docs/es.md#solución-de-problemas). Informa de los problemas con las versiones de Gladys y de la integración, el nombre y el tipo de dirección afectados, y las líneas del botón **Diagnóstico**, nunca tu token.

## Contribuir

Las issues y pull requests son bienvenidas. Ejecuta `npm run format:check && npm run lint && npm test` antes de abrir una pull request, y mantén sin cambios todos los ids externos y claves guardadas (ver [CLAUDE.md](CLAUDE.md)).

## Seguridad

Consulta [SECURITY.md](SECURITY.md): informa de las vulnerabilidades en privado. El token es un campo `secret`: nunca se registra, nunca se envía a otro sitio que `api.gandi.net`, nunca se escribe en `/data`. La integración se ejecuta en solo lectura, como usuario no root, en su contenedor.

## Capturas por venir

Las imágenes de arriba son ilustraciones, no capturas de pantalla. Las capturas reales irán en `docs/assets/screenshots/` (PNG, 1280 × 800): `configuration.png`, `discovery.png`, `device.png`, `scene.png`.

## Licencia

[Licencia Apache 2.0](LICENSE), ver también [NOTICE](NOTICE). Los registros se leen y escriben mediante la [API LiveDNS de Gandi](https://api.gandi.net/docs/livedns/); la dirección pública se lee en [ipify](https://www.ipify.org), [icanhazip](https://icanhazip.com) y [ident.me](https://ident.me). Gandi es una marca de Gandi SAS. Gracias a la documentación y al SDK de Gladys.
