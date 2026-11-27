# Gladys Gandi LiveDNS

[English](README.md) · [Français](README.fr.md) · **Deutsch** · [Español](README.es.md)

[![Lizenz: Apache-2.0](https://img.shields.io/badge/Lizenz-Apache--2.0-blue.svg)](LICENSE)
[![Neueste Version](https://img.shields.io/github/v/release/William-De71/gladys-gandi-livedns?sort=semver)](https://github.com/William-De71/gladys-gandi-livedns/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/William-De71/gladys-gandi-livedns/release.yml?branch=main&label=CI)](https://github.com/William-De71/gladys-gandi-livedns/actions/workflows/release.yml)
[![Gladys](https://img.shields.io/badge/Gladys-%E2%89%A5%205.3.0-2f6fb5)](https://gladysassistant.com)

![Gandi LiveDNS für Gladys Assistant](cover.jpg)

Externe Integration für [Gladys Assistant](https://gladysassistant.com): **dynamisches DNS mit [Gandi LiveDNS](https://www.gandi.net)**. Gladys hält Namen deiner eigenen Domains (`zuhause.beispiel.de`) über die offizielle LiveDNS-API und ein persönliches Zugriffstoken auf die öffentliche IPv4- / IPv6-Adresse deines Zuhauses gerichtet. Jeder Name wird ein Gerät, und Szenen können reagieren, wenn sich die öffentliche Adresse ändert oder eine Aktualisierung fehlschlägt.

Benutzerdokumentation: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

> Community-Integration, nicht mit Gandi verbunden und nicht von Gandi unterstützt.

## Funktionen

- **Bis zu zehn Namen** in einem Feld: vollständige Namen, der Stamm einer Domain (`beispiel.de`) oder ein Platzhalter (`*.beispiel.de`), in jeder Domain des Tokens, die LiveDNS nutzt; IPv4 (A), IPv6 (AAAA) oder beide; eine TTL von 5 Minuten bis 3 Stunden.
- **Ein Gerät pro Name**: IPv4- und IPv6-Adressen, die Gandi enthält, Status in Worten, Zahl der Adressänderungen.
- **3 Szenen-Auslöser**: öffentliche Adresse geändert, Eintrag aktualisiert, Aktualisierung fehlgeschlagen (einmal pro Fehler).
- **2 Szenen-Aktionen**: jetzt aktualisieren (ein Name oder alle), öffentliche Adresse lesen.
- **1 Dashboard-Widget**: die öffentliche Adresse und jeder Name mit seinem Status, und ein Knopf **Jetzt aktualisieren**.
- **Konfigurationsknöpfe**: Verbindung testen (jeder Name sofort gesendet), Diagnose.
- Jeder Eintrag wird bei Gandi gelesen und nur geschrieben, wenn er die öffentliche Adresse nicht enthält: Ein fehlender Eintrag wird angelegt, ein anderswo geänderter Eintrag zurückgesetzt. Ein abgelehntes Token oder ein abgelehnter Name stoppt die Updates bis zu einer Konfigurationsänderung (auch über einen Neustart hinweg); 5 Minuten nach einer Gandi-Störung wird nichts gesendet, 15 nach einer Begrenzung. Vier Sprachen (Englisch, Französisch, Deutsch, Spanisch).

![Das Gandi-LiveDNS-Widget, jeder Eintrag aktuell, dann eine Domain, die das Token nicht ändern darf (generierte Illustration, kein Screenshot)](docs/assets/widgets.de.png)

## Funktionsweise

![Architektur (Illustration)](docs/assets/architecture.svg)

```mermaid
flowchart LR
  G[Gladys Assistant] <-->|REST /api/integration/v1/* + WebSocket| I[Container gladys-gandi-livedns]
  I -->|HTTPS| E[Echo-Dienste<br/>ipify, icanhazip, ident.me]
  I -->|HTTPS, Bearer-Token| O[api.gandi.net<br/>/v5/livedns]
  I --- D[(/data<br/>Einträge, Stopps)]
```

Bei jeder Prüfung (standardmäßig alle 5 Minuten) liest die Integration die öffentliche Adresse bei Echo-Diensten (der nächste, wenn einer ausfällt). Sie listet die Zonen, die das Token erreicht (`GET /v5/livedns/domains`, erneut jede Stunde oder wenn ein Name noch keine Zone hat), nimmt für jeden Namen die längste Zone, auf die er endet, und liest seinen Eintrag (`GET /v5/livedns/domains/{Zone}/records/{Name}/{A|AAAA}`, `@` für den Stamm). Nur ein Eintrag, der nicht allein die öffentliche Adresse enthält, wird geschrieben (`PUT` mit `rrset_values` und `rrset_ttl`), was auch einen fehlenden Eintrag anlegt. Das sind höchstens zwei Anfragen pro Name und Familie, weit unter den 1 000 pro Minute, die Gandi erlaubt. Gandi antwortet 403 sowohl auf ein falsches Token als auch auf ein Token ohne Rechte für eine Domain: Die Integration liest die Zonenliste erneut, um beides zu unterscheiden.

```mermaid
sequenceDiagram
  participant U as Benutzer
  participant G as Gladys
  participant I as Integration
  participant E as Echo-Dienst
  participant O as Gandi LiveDNS
  I->>G: gefundene Geräte (eines pro Name)
  U->>G: erstellt „zuhause.beispiel.de (Gandi)“
  G->>I: device-created
  loop alle 5 Minuten (1 bis 30 Min.)
    I->>E: öffentliche Adresse?
    E-->>I: 198.51.100.23
    I->>O: GET records/zuhause/A (Bearer-Token)
    O-->>I: rrset_values
    alt nicht die öffentliche Adresse
      I->>O: PUT records/zuhause/A
      O-->>I: 201
      I->>G: geänderte Zustände, Szenen-Ereignisse
    end
  end
  G->>I: widget-get / Szenen-Aktion
  I-->>G: Inhalt / Ausgaben
```

### Transport

Nur Cloud (`"transports": ["cloud"]`): Der Katalog zeigt das Cloud-Abzeichen, und es gibt keinen Knopf „lokale Verbindung bevorzugen“. Die Integration kontaktiert die Echo-Dienste `api.ipify.org`, `ipv4.icanhazip.com`, `v4.ident.me` (und ihre IPv6-Zwillinge, wenn IPv6 gefolgt wird), die nur die Adresse deines Zuhauses sehen, und `api.gandi.net` mit deinem Token. Das Token bleibt in Gladys und im Container; der Knopf **Diagnose** zeigt nur seine Länge.

## Geräte und Funktionen

| Gerät            | Funktion                    | Kategorie / Typ            | Bereich        |
| ---------------- | --------------------------- | -------------------------- | -------------- |
| `<Name>` (Gandi) | IPv4-Adresse (A-Eintrag)    | `text` / text              | —              |
| `<Name>` (Gandi) | IPv6-Adresse (AAAA-Eintrag) | `text` / text              | —              |
| `<Name>` (Gandi) | Gandi-Status                | `text` / text              | —              |
| `<Name>` (Gandi) | Adressänderungen            | `counter-sensor` / integer | 0 – 10 000 000 |

Externe ID: `host:<Name>`, der vollständige Name in Kleinbuchstaben, egal an welcher Stelle der Liste. Die IPv4- / IPv6-Funktionen gibt es nur, wenn dieser Familie gefolgt wird. `should_poll` ist false: Die Integration prüft mit ihrem eigenen Timer.

## Szenen-Auslöser, Aktionen und Widgets

| Art      | Schlüssel           | Verwendung                                                                                      |
| -------- | ------------------- | ----------------------------------------------------------------------------------------------- |
| Auslöser | `public_ip_changed` | Die öffentliche Adresse hat sich geändert; Filter: IPv4 / IPv6.                                 |
| Auslöser | `record_updated`    | Ein Eintrag wurde mit einer neuen Adresse geschrieben; Filter: Gerät des Namens, IPv4 / IPv6.   |
| Auslöser | `update_failed`     | Ein Name konnte nicht aktualisiert werden, einmal pro Fehler; Filter: Gerät des Namens, Fehler. |
| Aktion   | `update_now`        | Jetzt prüfen und aktualisieren; ein Name oder alle.                                             |
| Aktion   | `get_public_ip`     | Die öffentliche IPv4 und IPv6 und ein Satz.                                                     |
| Widget   | `status`            | Öffentliche Adresse, jeder Name mit seinem Status, **Jetzt aktualisieren**.                     |

Die Variablen der Auslöser liefern den Namen, den Adresstyp, die neue und die vorherige Adresse und bei einem Fehler den Fehlercode und die Meldung. Die erste Prüfung ist eine Referenz: Die bei der Installation gesehene öffentliche Adresse löst nichts aus, und ein Neustart löst nie dieselbe Änderung zweimal aus. Eine Szenen-Aktion löst nie einen Auslöser aus (keine Schleifen) und hebt nie einen Stopp auf; eine von ihr gesehene Änderung löst bei der nächsten Prüfung aus.

Beispiele:

- „Öffentliche Adresse geändert“ → „Neue Adresse: {{triggerEvent.data.ip}}“ an dein Handy senden.
- „Aktualisierung fehlgeschlagen“, Fehler „Token abgelehnt“ → dich daran erinnern, das Token zu erneuern.
- Jeden Morgen → „öffentliche Adresse lesen“ → in eine Nachricht schreiben.

## Voraussetzungen

- Gladys Assistant **5.3.0** oder neuer (Widgets, Szenen-Auslöser und -Aktionen externer Integrationen, Katalog-Stichwörter von Gladys 5.3). Ältere Instanzen können die Integration nicht installieren.
- Eine Domain bei Gandi, die die **LiveDNS**-Nameserver nutzt, und ein **persönliches Zugriffstoken**, auf diese Domain beschränkt, mit dem Recht, die technische Konfiguration von Domains zu verwalten. Tokens laufen ab: Erneuere es vor seinem Ablaufdatum.

## Installation

- **Aus dem Store** von Gladys (Integrationen → Externe Integrationen), mit einem Klick, sobald indexiert.
- **Über die URL des Repositorys**: `https://github.com/William-De71/gladys-gandi-livedns`.
- **Entwicklermodus**: Baue das Image lokal (`docker build -t gladys-gandi-livedns .`) und installiere es aus Gladys.

## Konfiguration

| Feld                        | Beschreibung                                                                                  |
| --------------------------- | --------------------------------------------------------------------------------------------- |
| Persönliches Zugriffstoken  | Das Gandi-Token (geheim).                                                                     |
| Namen                       | Durch Kommas getrennt, höchstens zehn: `zuhause.beispiel.de`, `beispiel.de`, `*.beispiel.de`. |
| Zu aktualisierende Einträge | IPv4 (A, Standard), IPv6 (AAAA) oder beide.                                                   |
| TTL der Einträge            | 5 Minuten (Standard), 10 oder 30 Minuten, 1 oder 3 Stunden.                                   |
| Prüfung                     | Jede Minute, alle 5 Minuten (Standard), 15 oder 30 Minuten.                                   |
| Sprache der Texte           | Gerätenamen, Status und Szenen-Zusammenfassungen. Automatisch folgt dem Dashboard.            |

Knöpfe: **Verbindung testen** (liest sofort jeden Eintrag bei Gandi, schreibt die, die sich ändern müssen, hebt einen Stopp auf und zeigt das Ergebnis pro Eintrag) und **Diagnose** (schreibt die Konfiguration, die öffentlichen Adressen, die Zonen, die Einträge und die letzten Fehler in den Tab Protokolle, Token verborgen).

Die Integration verwaltet die Einträge dieser Namen allein: Ihre bisherigen Werte werden durch die öffentliche Adresse allein ersetzt.

## Verwendung

1. Erstelle ein persönliches Zugriffstoken auf der Gandi-Website, gib es mit deinen Namen ein, speichere und drücke **Verbindung testen**.
2. Erstelle im Tab **Entdecken** das Gerät jedes Namens.
3. Füge das Widget **Gandi LiveDNS** einem Dashboard hinzu und baue Szenen mit den obigen Auslösern und Aktionen.

## Entwicklung

```bash
npm install
npm test                       # node --test, berührt nie das Netzwerk
npm run lint && npm run format:check
npx github:GladysAssistant/integration-store . --skip-image-check
scripts/build-cover.sh         # cover.jpg aus docs/assets/cover.svg
docs/illustrations/render.sh   # docs/assets/widgets.<lang>.png
node .github/scripts/release.mjs next
```

Lokal liest das SDK `GLADYS_HOST_API_URL`, `GLADYS_INTEGRATION_TOKEN` und `GLADYS_INTEGRATION_SELECTOR`; `DEBUG=gladys-integration-sdk` zeigt die SDK-Protokolle und prüft jeden Widget-Inhalt. Die Tests nutzen ein falsches Netzwerk, das wie die LiveDNS-API antwortet (401 ohne Token, 403 für ein falsches Token, 404 für einen fehlenden Eintrag, 201 für ein PUT, 409, 429, 5xx). Die Regeln des Projekts stehen in [CLAUDE.md](CLAUDE.md).

## Release-Prozess

![Release-Pipeline (Illustration)](docs/assets/release-pipeline.svg)

Jeder Merge auf `main` startet die CI und berechnet dann die Version aus den [Conventional Commits](https://www.conventionalcommits.org/) seit dem letzten Tag: `feat` → Minor, `fix` / `perf` → Patch, `!` oder `BREAKING CHANGE` → Major (ein Minor unter 1.0.0); `docs`, `chore`, `ci`, `test`, `style`, `refactor`, `build` allein veröffentlichen nichts. Der Changelog-Abschnitt wird erzeugt, der Tag gepusht, das Multi-Architektur-Image gebaut, dann erhält `main` den Release-Commit, das GitHub Release wird erstellt, und ein letzter Job prüft das öffentliche Image, den Store-Validator und das Topic.

- Der Titel des Pull Requests wird zum Squash-Commit und dann zur Changelog-Zeile: Schreibe ihn auf Englisch, für den Benutzer (`pr-title.yml` prüft ihn). Bearbeite `CHANGELOG.md` nie von Hand.
- 1.0.0 ist eine Entscheidung: Actions → Release → Run workflow mit `release-as: 1.0.0`. `dry-run` zeigt Version und Notizen, ohne zu veröffentlichen.
- **Geschützter Branch**: Rulesets verlangen einen Pull Request auf `main` und sperren die `v*`-Tags; nur der Maintainer und Deploy Keys kommen durch. Das Release pusht mit dem Deploy Key der Umgebung `release` (Secret `RELEASE_DEPLOY_KEY`, nur `main`): Ein Lauf von einem anderen Branch erhält ihn nie. `build.yml` und `github-release.yml` starten nicht bei einem Tag: Das Release ruft sie auf, oder starten Sie sie von Hand (Actions → Run workflow, mit `version` für das Image), um ein Release abzuschließen.
- Mache nach dem ersten Release das `ghcr.io`-Paket öffentlich (Package settings → Change visibility), sonst kann Gladys es nicht laden.

## Fehlerbehebung

Siehe [docs/de.md](docs/de.md#fehlerbehebung). Melde Probleme mit den Versionen von Gladys und der Integration, dem betroffenen Namen und Adresstyp und den Zeilen des Knopfs **Diagnose**, nie mit deinem Token.

## Mitwirken

Issues und Pull Requests sind willkommen. Führe `npm run format:check && npm run lint && npm test` aus, bevor du einen Pull Request öffnest, und lass alle externen IDs und gespeicherten Schlüssel unverändert (siehe [CLAUDE.md](CLAUDE.md)).

## Sicherheit

Siehe [SECURITY.md](SECURITY.md): Melde Schwachstellen vertraulich. Das Token ist ein `secret`-Feld: nie protokolliert, nirgendwohin gesendet außer an `api.gandi.net`, nie in `/data` geschrieben. Die Integration läuft schreibgeschützt, als Nicht-Root-Benutzer, in ihrem Container.

## Kommende Screenshots

Die Bilder oben sind Illustrationen, keine Screenshots. Echte Screenshots kommen nach `docs/assets/screenshots/` (PNG, 1280 × 800): `configuration.png`, `discovery.png`, `device.png`, `scene.png`.

## Lizenz

[Apache License 2.0](LICENSE), siehe auch [NOTICE](NOTICE). Die Einträge werden über die [LiveDNS-API von Gandi](https://api.gandi.net/docs/livedns/) gelesen und geschrieben; die öffentliche Adresse wird bei [ipify](https://www.ipify.org), [icanhazip](https://icanhazip.com) und [ident.me](https://ident.me) gelesen. Gandi ist eine Marke von Gandi SAS. Danke an die Dokumentation und das SDK von Gladys.
