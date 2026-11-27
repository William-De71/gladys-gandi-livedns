# CLAUDE.md

Project rules for coding assistants (Claude Code reads this file) and for human
contributors.

## What this is

A Gladys Assistant **external integration** for Gandi LiveDNS (dynamic DNS):
a Node.js service (Node 22+, ESM, no build step) that runs in its own
sandboxed Docker container and talks to Gladys through
[`@gladysassistant/integration-sdk`](https://github.com/GladysAssistant/integration-sdk-js),
its only runtime dependency. It keeps up to ten names of domains served by
Gandi LiveDNS (full names, the apex, a wildcard) pointed at the public
address of the home through the LiveDNS API
(https://api.gandi.net/docs/livedns/), with a personal access token
(`Authorization: Bearer`): `GET /v5/livedns/domains` lists the zones,
`GET /v5/livedns/domains/{zone}/records/{name}/{A|AAAA}` reads a record (404
when missing, `@` for the apex), `PUT` on the same path with `rrset_values` and
`rrset_ttl` replaces or creates it (201). Checked on 2026-11-27: no token ->
401, a wrong token -> 403 `Access was denied to this resource.` 1 000 requests
a minute per IP address. The public address is read on echo services (ipify,
icanhazip, ident.me, an A-only and an AAAA-only name per family). Transport:
cloud only.

## Commands

```bash
npm install
npm test                                  # node --test, the built-in runner
node --test test/app.test.js              # one file
DEBUG=gladys-integration-sdk npm test     # with the SDK debug logs
npm run lint                              # ESLint
npm run format:check                      # Prettier, as the CI runs it
npm run format                            # Prettier, fix in place
npx github:GladysAssistant/integration-store . --skip-image-check   # store checks
scripts/build-cover.sh                    # cover.jpg from docs/assets/cover.svg
docs/illustrations/render.sh              # docs/assets/widgets.<lang>.png
node .github/scripts/release.mjs next     # the version the next release would get
```

## Architecture

```
index.js                SDK wiring only (new GladysIntegration + createApp)
src/app.js              every handler, registered before connect(); the timer, the check, the stops, the scene actions
src/gandi-api.js        the LiveDNS API: Bearer token, User-Agent, zones, get / put a record -> err.kind
src/public-ip.js        public address on echo services (fallbacks, private ranges refused)
src/device.js           one device per name and its states; record and host statuses
src/events.js           scene trigger keys and data, scene action outputs
src/widgets.js          the status dashboard widget
src/store.js            /data/gandi.json: `public`, `records`, `account`
src/config.js           configuration (token, hostnames, records, ttl, interval, language)
src/i18n.js             runtime texts, en / fr / de / es
gladys-assistant-integration.json   manifest
docs/{en,fr,de,es}.md   user documentation, re-hosted by the store
docs/illustrations/     generated widget images (render.sh, gen.mjs, render.js)
.github/scripts/release.mjs         version, changelog, bump (tested in test/)
```

## Rules

- **External ids are forever**, and so is every key users store: device and
  feature external ids (`host:<name>`, the full name in lowercase, never its
  place in the list), feature `category` / `type` / `unit` / `min` / `max` /
  `step`, the keys of `config_schema` and their option values, `actions`, the
  widget, scene triggers (fields, options, variables) and scene actions
  (fields, outputs), and the internal config key `last_language`.
  `test/structure.test.js` compares them to
  `test/fixtures/discovery.baseline.json`: never update the baseline to make a
  test pass without a documented migration.
- **Category / type pairs.** Addresses and status are `text` / `text`; the
  number of changes is `counter-sensor` / `integer`. An address Gandi does not
  hold is never published.
- **`should_poll` stays false**: the integration checks on its own timer
  (`interval`, 1 to 30 min, 5 by default).
- **Read before writing.** At each check every record is read at Gandi; it is
  written (`PUT`, which also creates it) only when it does not hold the public
  address alone. The integration owns these records: other values are
  replaced. The zones are listed once, again every hour (`ZONES_TTL_MS`), when
  a name has no zone yet (at most once a minute) or when a person asks; the
  zone of a name is the longest one it ends with.
- **Stops.** A refused token (`auth`) stops every request; a name refused
  (`denied`: 403 while the zone list still works, `nozone`: no zone of the
  token holds it or a PUT got 404, `refused`: another 4xx such as a CNAME on
  the name) stops that name (`FATAL_KINDS`), persisted in /data, until the
  settings change (`fingerprint` of `normalizeConfig`) or a person presses
  "Test the connection" / the widget button (`human`); a scene never lifts a
  stop. After an HTTP 5xx nothing for 5 min (`SERVER_RETRY_MS`), after a 429
  for 15 min (`RATE_RETRY_MS`), even for a person.
- **The token is a secret.** Never log it (the diagnostic shows its length),
  never put it in an error message, a URL, a widget or `/data`; the settings
  fingerprint derives from it and lives in memory only.
- **Events once.** `public` (in /data) keeps the last public address per
  family: the first reading is a baseline, a restart never fires the same
  change twice. `record_updated` fires when a record is written with a new
  address; `update_failed` fires on a transition to an error, not at every
  check. A scene action fires nothing (no loops) and leaves `public`
  untouched, so the next check still fires the change it saw.
- **The container rootfs is read-only.** Write only under `/data`.
- **Four languages.** Every user-facing text (manifest, runtime messages in
  `src/i18n.js`, `docs/*.md`, README) exists in English, French, German and
  Spanish. `test/i18n.test.js` checks it. Statuses are widget values: 40
  characters at most, the short ones 16.
- **Widget images.** After any change to the content of the widget, run
  `docs/illustrations/render.sh` again and look at the four PNG files. They
  use documentation addresses only (203.0.113.0/24, 2001:db8::/32).
- **Versions belong to the Release workflow**: never edit `version` in
  `package.json`, the lockfile or the manifest, nor the `docker_image` tag.
  The version stays below 1.0.0 until the maintainer runs the Release workflow
  with `release-as: 1.0.0`.
- **Changelog.** Never edit CHANGELOG.md by hand, it is generated at the
  release. Write the PR title as the line the user will read.
- **Commits and PR titles** follow Conventional Commits, in English: `feat` ->
  minor, `fix` / `perf` -> patch, `!` or `BREAKING CHANGE:` -> major (minor
  below 1.0.0); `docs`, `chore`, `ci`, `test`, `style`, `refactor`, `build`
  release nothing.
- **Manifest.** Texts are objects `{ "en", "fr", "de", "es" }`; the catalog
  `description` holds 10 to 100 characters per language; the file stays under
  100 KB. `gladys_version` is `>=5.3.0` (widgets, scene triggers, catalog
  `keywords`). Transport: `["cloud"]`. No permission. One secret
  (`token`), no `countries` (Gandi serves domains worldwide).
- **Forum drafts** (`.github/forum-*.md`) are never committed.
- **Style.** Prettier formats, ESLint catches mistakes. Comments explain why,
  in English. Tests never touch the network (`test/helpers/fixtures.js`: a
  fake network answering like the LiveDNS API and the echo services).
