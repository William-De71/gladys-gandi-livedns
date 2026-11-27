# Gandi LiveDNS

## Overview

This integration turns Gladys into the **dynamic DNS client** of your domains at **Gandi**. Your internet provider may change the public address of your home at any time; with this integration, a name of your own domain (`home.example.com`) always points at it, so you can reach your home, a NAS or a VPN by name. Gladys checks every 5 minutes by default and only writes a record when it does not hold the public address.

Up to **ten names**: full names, the **apex** of a domain (`example.com`) or a **wildcard** (`*.example.com`), following the **IPv4** address (A record), the **IPv6** address (AAAA record) or both. Each name becomes a device with its addresses, its status and the number of changes; scenes can react when the public address changes or an update fails, and a dashboard widget shows everything at a glance.

It uses the official **LiveDNS API** of Gandi with a **personal access token**. At each check it reads the record at Gandi: a missing record is created, a record changed elsewhere is put back. It is a **cloud** integration: the public address is read on echo services (ipify, icanhazip, ident.me), and the records are read and written at `api.gandi.net`.

## Prerequisites

- Gladys Assistant 5.3.0 or later.
- A domain at Gandi that uses the **LiveDNS** name servers (the default at Gandi: domain → **DNS records** shows the records).
- A **personal access token** (Gandi website → your account → **Authentication options** → **Personal Access Tokens** → **Create a token**): choose the organization of the domain, restrict it to the domain, and tick the permission to **manage the technical configuration of domains**. Copy the token: it is shown only once. Tokens expire: note the end date and renew it before.
- For IPv6, an IPv6 connection reaching the Docker of Gladys.

## Configuration

| Field                 | What to enter                                                                                |
| --------------------- | -------------------------------------------------------------------------------------------- |
| Personal access token | The token created on the Gandi website.                                                      |
| Names                 | Separated by commas, ten at most: `home.example.com`, `example.com` (apex), `*.example.com`. |
| Records to update     | IPv4 (A, default), IPv6 (AAAA), or both.                                                     |
| TTL of the records    | 5 minutes (default) to 3 hours: how long resolvers keep the address.                         |
| Check                 | Every minute, 5 minutes (default), 15 or 30 minutes.                                         |
| Language of the texts | Device names, status and scene summaries. Automatic follows your dashboard.                  |

Press **Test the connection**: every record is read at Gandi (and written if needed), and the answer shows, per record, "already 203.0.113.7", the new address, or the error. **Diagnostic** writes what the integration knows to the Logs tab, token hidden.

The integration owns the records of these names: their former values are replaced by the public address alone. Do not list a name that holds other addresses on purpose (a round robin, a server elsewhere).

## Usage

### Devices

In **Discover**, create one device per name:

| Feature                    | Content                                                                  |
| -------------------------- | ------------------------------------------------------------------------ |
| IPv4 address (A record)    | The address the A record holds at Gandi.                                 |
| IPv6 address (AAAA record) | The same for IPv6, when it is followed.                                  |
| Gandi status               | "Up to date", "Waiting for the first check" or the last error, in words. |
| Address changes            | The number of updates written; its history shows when they were.         |

### Dashboard widget

**Gandi LiveDNS** shows the public IPv4 (and IPv6), then each record with its status, the time of the last check and an **Update now** button.

![The Gandi LiveDNS widget, every record up to date, then a domain the token cannot change (generated illustration, not a screenshot)](https://raw.githubusercontent.com/William-De71/gladys-gandi-livedns/main/docs/assets/widgets.en.png)

### Scenes

Triggers:

- **Public address changed**: with the former and the new address; filter: IPv4 or IPv6.
- **Record updated**: a record was written with a new address (also when it had been changed elsewhere); filters: name, IPv4 or IPv6.
- **Update failed**: once per error, not at every check; filters: name, error (token refused, no right on the domain, domain not on LiveDNS, change refused, Gandi unreachable, public address unknown…).

Actions:

- **Update now**: one name or all, without waiting for the next check. Outputs the counts and a summary. It never fires a trigger.
- **Read the public address**: the public IPv4 and IPv6, to put in a message.

Examples:

- "Public address changed" → send "New address: {{triggerEvent.data.ip}}" to your phone.
- "Update failed", error "token refused" → notify yourself to renew the token.
- Every morning → "read the public address" → write it to a log or a message.

### Transport

Cloud only: the public address is read on `api.ipify.org`, `ipv4.icanhazip.com` and `v4.ident.me` (the next one when one fails; their IPv6 twins for IPv6), and the records are read and written at `api.gandi.net` over HTTPS with your token. Those services only see the address of your home. Nothing else leaves your network.

## Troubleshooting

- **The integration stopped after an error**: a refused token, a domain without rights, a domain not on LiveDNS or a refused change stops the updates (of everything, or of that name) instead of asking Gandi again and again. Fix the settings, or press **Test the connection** once the problem is fixed at Gandi: it tries again at once. A restart does not lift the stop.
- **Token refused (expired?)**: the token is wrong, expired or deleted. Create a new one and paste it.
- **No right on this domain**: the token works but is not allowed to change this domain: edit the token on the Gandi website (domains and the permission to manage the technical configuration).
- **Domain not on Gandi LiveDNS**: the token does not see a zone that holds this name. Check the spelling, that the domain is in the organization of the token, and that it uses the LiveDNS name servers.
- **Change refused by Gandi**: Gandi refused to write the record, often because the name already has a CNAME record. Remove the CNAME, or choose another name.
- **Gandi error, retrying shortly**: Gandi failed (HTTP 5xx: nothing for 5 minutes) or limited the requests (HTTP 429: more than 1 000 a minute from your address, other programs included; nothing for 15 minutes).
- **Public IPv6 unknown**: the Docker of Gladys has no IPv6 access to the internet. Keep IPv4 only.
- To report a problem, give the versions of Gladys and of the integration and the lines of the **Diagnostic** button.
