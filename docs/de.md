# Gandi LiveDNS

## Überblick

Diese Integration macht Gladys zum **DynDNS-Client** deiner Domains bei **Gandi**. Dein Internetanbieter kann die öffentliche Adresse deines Zuhauses jederzeit ändern; mit dieser Integration zeigt ein Name deiner eigenen Domain (`zuhause.beispiel.de`) immer darauf, damit du dein Zuhause, ein NAS oder ein VPN per Name erreichst. Gladys prüft standardmäßig alle 5 Minuten und schreibt einen Eintrag nur, wenn er die öffentliche Adresse nicht enthält.

Bis zu **zehn Namen**: vollständige Namen, der **Stamm** einer Domain (`beispiel.de`) oder ein **Platzhalter** (`*.beispiel.de`), die der **IPv4**-Adresse (A-Eintrag), der **IPv6**-Adresse (AAAA-Eintrag) oder beiden folgen. Jeder Name wird ein Gerät mit seinen Adressen, seinem Status und der Zahl der Änderungen; Szenen können reagieren, wenn sich die öffentliche Adresse ändert oder eine Aktualisierung fehlschlägt, und ein Dashboard-Widget zeigt alles auf einen Blick.

Sie nutzt die offizielle **LiveDNS-API** von Gandi mit einem **persönlichen Zugriffstoken**. Bei jeder Prüfung liest sie den Eintrag bei Gandi: Ein fehlender Eintrag wird angelegt, ein anderswo geänderter Eintrag wird zurückgesetzt. Es ist eine **Cloud**-Integration: Die öffentliche Adresse wird bei Echo-Diensten gelesen (ipify, icanhazip, ident.me), und die Einträge werden auf `api.gandi.net` gelesen und geschrieben.

## Voraussetzungen

- Gladys Assistant 5.3.0 oder neuer.
- Eine Domain bei Gandi, die die **LiveDNS**-Nameserver nutzt (Standard bei Gandi: Domain → **DNS-Einträge** zeigt die Einträge).
- Ein **persönliches Zugriffstoken** (Gandi-Website → dein Konto → **Authentifizierungsoptionen** → **Persönliche Zugriffstoken** → **Token erstellen**): Wähle die Organisation der Domain, beschränke es auf die Domain und aktiviere das Recht, die **technische Konfiguration von Domains zu verwalten**. Kopiere das Token: Es wird nur einmal angezeigt. Tokens laufen ab: Notiere das Ablaufdatum und erneuere es vorher.
- Für IPv6 eine IPv6-Verbindung bis zum Docker von Gladys.

## Konfiguration

| Feld                        | Eingabe                                                                                               |
| --------------------------- | ----------------------------------------------------------------------------------------------------- |
| Persönliches Zugriffstoken  | Das auf der Gandi-Website erstellte Token.                                                            |
| Namen                       | Durch Kommas getrennt, höchstens zehn: `zuhause.beispiel.de`, `beispiel.de` (Stamm), `*.beispiel.de`. |
| Zu aktualisierende Einträge | IPv4 (A, Standard), IPv6 (AAAA) oder beide.                                                           |
| TTL der Einträge            | 5 Minuten (Standard) bis 3 Stunden: wie lange Resolver die Adresse behalten.                          |
| Prüfung                     | Jede Minute, alle 5 Minuten (Standard), 15 oder 30 Minuten.                                           |
| Sprache der Texte           | Gerätenamen, Status und Szenen-Zusammenfassungen. Automatisch folgt deinem Dashboard.                 |

Drücke **Verbindung testen**: Jeder Eintrag wird bei Gandi gelesen (und bei Bedarf geschrieben), und die Antwort zeigt je Eintrag „bereits 203.0.113.7“, die neue Adresse oder den Fehler. **Diagnose** schreibt, was die Integration weiß, in den Tab Protokolle, Token verborgen.

Die Integration verwaltet die Einträge dieser Namen allein: Ihre bisherigen Werte werden durch die öffentliche Adresse allein ersetzt. Trage keinen Namen ein, der absichtlich andere Adressen trägt (Lastverteilung, Server anderswo).

## Verwendung

### Geräte

Lege unter **Entdecken** ein Gerät pro Name an:

| Funktion                    | Inhalt                                                                          |
| --------------------------- | ------------------------------------------------------------------------------- |
| IPv4-Adresse (A-Eintrag)    | Die Adresse, die der A-Eintrag bei Gandi enthält.                               |
| IPv6-Adresse (AAAA-Eintrag) | Dasselbe für IPv6, wenn es verfolgt wird.                                       |
| Gandi-Status                | „Aktuell“, „Wartet auf die erste Prüfung“ oder der letzte Fehler, in Worten.    |
| Adressänderungen            | Die Zahl der geschriebenen Aktualisierungen; ihr Verlauf zeigt, wann sie waren. |

### Dashboard-Widget

**Gandi LiveDNS** zeigt die öffentliche IPv4 (und IPv6), dann jeden Eintrag mit seinem Status, die Uhrzeit der letzten Prüfung und eine Schaltfläche **Jetzt aktualisieren**.

![Das Gandi-LiveDNS-Widget, jeder Eintrag aktuell, dann eine Domain, die das Token nicht ändern darf (generierte Illustration, kein Screenshot)](https://raw.githubusercontent.com/William-De71/gladys-gandi-livedns/main/docs/assets/widgets.de.png)

### Szenen

Auslöser:

- **Öffentliche Adresse geändert**: mit der alten und der neuen Adresse; Filter: IPv4 oder IPv6.
- **Eintrag aktualisiert**: Ein Eintrag wurde mit einer neuen Adresse geschrieben (auch wenn er anderswo geändert worden war); Filter: Name, IPv4 oder IPv6.
- **Aktualisierung fehlgeschlagen**: einmal pro Fehler, nicht bei jeder Prüfung; Filter: Name, Fehler (Token abgelehnt, keine Rechte für die Domain, Domain nicht bei LiveDNS, Änderung abgelehnt, Gandi nicht erreichbar, öffentliche Adresse unbekannt…).

Aktionen:

- **Jetzt aktualisieren**: ein Name oder alle, ohne auf die nächste Prüfung zu warten. Gibt die Zähler und eine Zusammenfassung aus. Sie löst nie einen Auslöser aus.
- **Öffentliche Adresse lesen**: die öffentliche IPv4 und IPv6, um sie in eine Nachricht zu setzen.

Beispiele:

- „Öffentliche Adresse geändert“ → „Neue Adresse: {{triggerEvent.data.ip}}“ an dein Handy senden.
- „Aktualisierung fehlgeschlagen“, Fehler „Token abgelehnt“ → dich benachrichtigen, das Token zu erneuern.
- Jeden Morgen → „öffentliche Adresse lesen“ → in ein Protokoll oder eine Nachricht schreiben.

### Transport

Nur Cloud: Die öffentliche Adresse wird bei `api.ipify.org`, `ipv4.icanhazip.com` und `v4.ident.me` gelesen (der nächste, wenn einer ausfällt; ihre IPv6-Zwillinge für IPv6), und die Einträge werden auf `api.gandi.net` über HTTPS mit deinem Token gelesen und geschrieben. Diese Dienste sehen nur die Adresse deines Zuhauses. Nichts anderes verlässt dein Netzwerk.

## Fehlerbehebung

- **Die Integration hat nach einem Fehler angehalten**: Ein abgelehntes Token, eine Domain ohne Rechte, eine Domain nicht bei LiveDNS oder eine abgelehnte Änderung stoppt die Aktualisierungen (von allem oder von diesem Namen), statt Gandi immer wieder zu fragen. Korrigiere die Konfiguration oder drücke **Verbindung testen**, sobald das Problem bei Gandi behoben ist: Sie versucht es sofort erneut. Ein Neustart hebt den Stopp nicht auf.
- **Token abgelehnt (abgelaufen?)**: Das Token ist falsch, abgelaufen oder gelöscht. Erstelle ein neues und füge es ein.
- **Keine Rechte für diese Domain**: Das Token funktioniert, darf diese Domain aber nicht ändern: Bearbeite das Token auf der Gandi-Website (Domains und Recht, die technische Konfiguration zu verwalten).
- **Domain nicht bei Gandi LiveDNS**: Das Token sieht keine Zone, die diesen Namen enthält. Prüfe die Schreibweise, ob die Domain in der Organisation des Tokens ist und ob sie die LiveDNS-Nameserver nutzt.
- **Änderung von Gandi abgelehnt**: Gandi hat das Schreiben des Eintrags abgelehnt, oft weil der Name schon einen CNAME-Eintrag hat. Entferne den CNAME oder wähle einen anderen Namen.
- **Gandi-Fehler, bald neuer Versuch**: Gandi ist ausgefallen (HTTP 5xx: 5 Minuten nichts) oder hat die Anfragen begrenzt (HTTP 429: mehr als 1 000 pro Minute von deiner Adresse, andere Programme eingeschlossen; 15 Minuten nichts).
- **Öffentliche IPv6 unbekannt**: Der Docker von Gladys hat keinen IPv6-Zugang zum Internet. Bleib bei IPv4.
- Um ein Problem zu melden, gib die Versionen von Gladys und der Integration sowie die Zeilen der Schaltfläche **Diagnose** an.
