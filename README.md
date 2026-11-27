# Gladys Gandi LiveDNS

**English** · [Français](README.fr.md) · [Deutsch](README.de.md) · [Español](README.es.md)

[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![Latest release](https://img.shields.io/github/v/release/William-De71/gladys-gandi-livedns?sort=semver)](https://github.com/William-De71/gladys-gandi-livedns/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/William-De71/gladys-gandi-livedns/release.yml?branch=main&label=CI)](https://github.com/William-De71/gladys-gandi-livedns/actions/workflows/release.yml)
[![Gladys](https://img.shields.io/badge/Gladys-%E2%89%A5%205.3.0-2f6fb5)](https://gladysassistant.com)

![Gandi LiveDNS for Gladys Assistant](cover.jpg)

[Gladys Assistant](https://gladysassistant.com) external integration for **dynamic DNS with [Gandi LiveDNS](https://www.gandi.net)**: Gladys keeps names of your own domains (`home.example.com`) pointed at the public IPv4 / IPv6 address of your home, through the official LiveDNS API and a personal access token. Each name becomes a device, and scenes can react when the public address changes or an update fails.

User documentation: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

> Community integration, not affiliated with nor endorsed by Gandi.

## Features

- **Up to ten names** in one setting: full names, the apex of a domain (`example.com`) or a wildcard (`*.example.com`), in any domain of the token served by LiveDNS; IPv4 (A), IPv6 (AAAA) or both; a TTL of 5 minutes to 3 hours.
- **One device per name**: IPv4 and IPv6 addresses held by Gandi, status in words, number of address changes.
- **3 scene triggers**: public address changed, record updated, update failed (once per error).
- **2 scene actions**: update now (one name or all), read the public address.
- **1 dashboard widget**: the public address and every name with its status, and an **Update now** button.
- **Configuration buttons**: test the connection (every record read, written if needed), diagnostic.
- Each record is read at Gandi and only written when it does not hold the public address: a missing record is created, a record changed elsewhere is put back. A refused token or name stops the updates until the settings change (even across a restart); nothing is sent for 5 minutes after a Gandi failure, 15 after a rate limit. Four languages (English, French, German, Spanish).

![The Gandi LiveDNS widget, every record up to date, then a domain the token cannot change (generated illustration, not a screenshot)](docs/assets/widgets.en.png)

## How it works

![Architecture (illustration)](docs/assets/architecture.svg)

```mermaid
flowchart LR
  G[Gladys Assistant] <-->|REST /api/integration/v1/* + WebSocket| I[gladys-gandi-livedns container]
  I -->|HTTPS| E[Echo services<br/>ipify, icanhazip, ident.me]
  I -->|HTTPS, Bearer token| O[api.gandi.net<br/>/v5/livedns]
  I --- D[(/data<br/>records, stops)]
```

At each check (every 5 minutes by default), the integration reads the public address on echo services (the next one when one fails). It lists the zones the token reaches (`GET /v5/livedns/domains`, again every hour or when a name has no zone yet), takes for each name the longest zone it ends with, and reads its record (`GET /v5/livedns/domains/{zone}/records/{name}/{A|AAAA}`, `@` for the apex). Only a record that does not hold the public address alone is written (`PUT` with `rrset_values` and `rrset_ttl`), which also creates a missing record. That is two requests per name and family at most, far below the 1 000 a minute Gandi allows. Gandi answers 403 both to a wrong token and to a token without rights on one domain: the integration lists the zones again to tell them apart.

```mermaid
sequenceDiagram
  participant U as User
  participant G as Gladys
  participant I as Integration
  participant E as Echo service
  participant O as Gandi LiveDNS
  I->>G: discovered devices (one per name)
  U->>G: creates "home.example.com (Gandi)"
  G->>I: device-created
  loop every 5 minutes (1 to 30 min)
    I->>E: public address?
    E-->>I: 198.51.100.23
    I->>O: GET records/home/A (Bearer token)
    O-->>I: rrset_values
    alt not the public address
      I->>O: PUT records/home/A
      O-->>I: 201
      I->>G: changed states, scene events
    end
  end
  G->>I: widget-get / scene action
  I-->>G: content / outputs
```

### Transport

Cloud only (`"transports": ["cloud"]`): the catalog shows the cloud badge, and there is no "prefer the local connection" button. The integration contacts the echo services `api.ipify.org`, `ipv4.icanhazip.com`, `v4.ident.me` (and their IPv6 twins when IPv6 is followed), which only see the address of your home, and `api.gandi.net` with your token. The token stays in Gladys and in the container; the **Diagnostic** button only shows its length.

## Devices and features

| Device           | Feature                    | Category / type            | Range          |
| ---------------- | -------------------------- | -------------------------- | -------------- |
| `<name>` (Gandi) | IPv4 address (A record)    | `text` / text              | —              |
| `<name>` (Gandi) | IPv6 address (AAAA record) | `text` / text              | —              |
| `<name>` (Gandi) | Gandi status               | `text` / text              | —              |
| `<name>` (Gandi) | Address changes            | `counter-sensor` / integer | 0 – 10 000 000 |

External id: `host:<name>` — the full name in lowercase, whatever its place in the list. The IPv4 / IPv6 features only exist when that family is followed. `should_poll` is false: the integration checks on its own timer.

## Scene triggers, actions and widgets

| Kind    | Key                 | Use                                                                         |
| ------- | ------------------- | --------------------------------------------------------------------------- |
| Trigger | `public_ip_changed` | The public address changed; filter: IPv4 / IPv6.                            |
| Trigger | `record_updated`    | A record was written with a new address; filters: name device, IPv4 / IPv6. |
| Trigger | `update_failed`     | A name could not be updated, once per error; filters: name device, error.   |
| Action  | `update_now`        | Check and update now; one name or all.                                      |
| Action  | `get_public_ip`     | The public IPv4 and IPv6, and a sentence.                                   |
| Widget  | `status`            | Public address, every name with its status, **Update now**.                 |

The trigger variables give the name, the address type, the new and former addresses, and for a failure the error code and message. The first check is a baseline: the public address seen at install fires nothing, and a restart never fires the same change twice. A scene action never fires a trigger (no loops) and never lifts a stop; a change it saw still fires at the next check.

Examples:

- "Public address changed" → send "New address: {{triggerEvent.data.ip}}" to your phone.
- "Update failed", error "token refused" → remind yourself to renew the token.
- Every morning → "read the public address" → write it in a message.

## Requirements

- Gladys Assistant **5.3.0** or later (widgets, scene triggers and actions of external integrations, catalog keywords of Gladys 5.3). Older instances cannot install the integration.
- A domain at Gandi using the **LiveDNS** name servers, and a **personal access token** limited to it with the permission to manage the technical configuration of domains. Tokens expire: renew it before its end date.

## Installation

- **From the store** of Gladys (Integrations → External integrations), in one click, once indexed.
- **From the repository URL**: `https://github.com/William-De71/gladys-gandi-livedns`.
- **Developer mode**: build the image locally (`docker build -t gladys-gandi-livedns .`) and install it from Gladys.

## Configuration

| Field                 | Description                                                                       |
| --------------------- | --------------------------------------------------------------------------------- |
| Personal access token | The Gandi token (secret).                                                         |
| Names                 | Comma-separated, ten at most: `home.example.com`, `example.com`, `*.example.com`. |
| Records to update     | IPv4 (A, default), IPv6 (AAAA), or both.                                          |
| TTL of the records    | 5 minutes (default), 10 or 30 minutes, 1 or 3 hours.                              |
| Check                 | Every minute, 5 minutes (default), 15 or 30 minutes.                              |
| Language of the texts | Device names, status and scene summaries. Automatic follows the dashboard.        |

Buttons: **Test the connection** (reads every record at Gandi now, writes those that must change, lifts a stop, and shows the result per record) and **Diagnostic** (writes the settings, the public addresses, the zones, the records and the last errors to the Logs tab, token hidden).

The integration owns the records of these names: their former values are replaced by the public address alone.

## Usage

1. Create a personal access token on the Gandi website, enter it with your names, save and press **Test the connection**.
2. In the **Discover** tab, create the device of each name.
3. Add the **Gandi LiveDNS** widget to a dashboard, and build scenes with the triggers and actions above.

## Development

```bash
npm install
npm test                       # node --test, never touches the network
npm run lint && npm run format:check
npx github:GladysAssistant/integration-store . --skip-image-check
scripts/build-cover.sh         # cover.jpg from docs/assets/cover.svg
docs/illustrations/render.sh   # docs/assets/widgets.<lang>.png
node .github/scripts/release.mjs next
```

Locally, the SDK reads `GLADYS_HOST_API_URL`, `GLADYS_INTEGRATION_TOKEN` and `GLADYS_INTEGRATION_SELECTOR`; `DEBUG=gladys-integration-sdk` shows the SDK logs and checks every widget content. The tests use a fake network that answers like the LiveDNS API (401 without a token, 403 for a wrong one, 404 for a missing record, 201 for a PUT, 409, 429, 5xx). The rules of the project are in [CLAUDE.md](CLAUDE.md).

## Release process

![Release pipeline (illustration)](docs/assets/release-pipeline.svg)

Every merge on `main` runs the CI, then computes the version from the [Conventional Commits](https://www.conventionalcommits.org/) since the last tag: `feat` → minor, `fix` / `perf` → patch, `!` or `BREAKING CHANGE` → major (a minor below 1.0.0); `docs`, `chore`, `ci`, `test`, `style`, `refactor`, `build` alone publish nothing. The changelog section is generated, the tag pushed, the multi-architecture image built, then `main` receives the release commit, the GitHub Release is created and a last job checks the public image, the store validator and the topic.

- The pull request title becomes the squash commit, then the changelog line: write it in English, for the user (`pr-title.yml` checks it). Never edit `CHANGELOG.md` by hand.
- 1.0.0 is a decision: Actions → Release → Run workflow with `release-as: 1.0.0`. `dry-run` shows the version and the notes without publishing.
- **Protected branch**: rulesets require a pull request on `main` and lock the `v*` tags; only the maintainer and deploy keys get through. The release pushes with the deploy key of the `release` environment (secret `RELEASE_DEPLOY_KEY`, `main` only): a run from another branch never gets it. `build.yml` and `github-release.yml` do not start on a tag: the release calls them, or run them by hand (Actions → Run workflow, with `version` for the image) to finish a release.
- After the first release, make the `ghcr.io` package public (Package settings → Change visibility), or Gladys cannot pull it.

## Troubleshooting

See [docs/en.md](docs/en.md#troubleshooting). Report issues with the versions of Gladys and of the integration, the name and the address type concerned, and the lines of the **Diagnostic** button — never your token.

## Contributing

Issues and pull requests are welcome. Run `npm run format:check && npm run lint && npm test` before opening a pull request, and keep every external id and stored key unchanged (see [CLAUDE.md](CLAUDE.md)).

## Security

See [SECURITY.md](SECURITY.md): report vulnerabilities privately. The token is a `secret` field: never logged, never sent anywhere but to `api.gandi.net`, never written to `/data`. The integration runs read-only, as a non-root user, in its container.

## Screenshots to come

The images above are illustrations, not screenshots. Real screenshots will go in `docs/assets/screenshots/` (PNG, 1280 × 800): `configuration.png`, `discovery.png`, `device.png`, `scene.png`.

## License

[Apache License 2.0](LICENSE) — see also [NOTICE](NOTICE). The records are read and written through the [LiveDNS API of Gandi](https://api.gandi.net/docs/livedns/); the public address is read on [ipify](https://www.ipify.org), [icanhazip](https://icanhazip.com) and [ident.me](https://ident.me). Gandi is a trademark of Gandi SAS. Thanks to the Gladys documentation and SDK.
