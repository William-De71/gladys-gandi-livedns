# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions
follow [Semantic Versioning](https://semver.org/). This file is generated at
each release from the Conventional Commits: do not edit it by hand.

## [0.1.0] - 2026-11-27

### Added

- Dynamic DNS with Gandi LiveDNS: up to ten names of domains served by LiveDNS (full names, the apex of a domain or a wildcard) kept pointed at the public address of the home through the LiveDNS API, with a personal access token; IPv4, IPv6 or both, and a TTL of 5 minutes to 3 hours.
- The public address read on echo services (ipify, icanhazip, ident.me, the next one when one fails) every 1 to 30 minutes, 5 by default; each record is read at Gandi and only written when it does not hold the public address, so a record changed elsewhere is put back, and a missing record is created.
- The zone of each name found among the domains the token reaches; a refused token, a domain without rights, a domain not on LiveDNS or a refused change stops the updates until the settings change or a person tests the connection (kept across restarts); nothing is sent for 5 minutes after a Gandi failure, 15 after a rate limit.
- One device per name: IPv4 and IPv6 addresses held by Gandi, status in words and the number of address changes.
- Scene triggers: public address changed, record updated, update failed (once per error, filtered by name, address type and error).
- Scene actions: update now (one name or all), and read the public address to send it in a message.
- Dashboard widget: the public IPv4 / IPv6 and every name with its status, and a button to update now.
- Configuration actions: test the connection (every record read and written if needed, a stop lifted), and a diagnostic written to the Logs tab (token hidden).
- English, French, German and Spanish everywhere: settings, devices, widgets, scenes and documentation.

[0.1.0]: https://github.com/William-De71/gladys-gandi-livedns/releases/tag/v0.1.0
