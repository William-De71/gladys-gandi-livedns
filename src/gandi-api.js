// -----------------------------------------------------------------------------
// The LiveDNS API of Gandi (https://api.gandi.net/docs/livedns/), with a
// personal access token (https://api.gandi.net/docs/authentication/):
//
//   Authorization: Bearer <token>
//   GET  /v5/livedns/domains                          the zones the token reaches
//        (`[{ fqdn }]`, paged: `page`, `per_page`)
//   GET  /v5/livedns/domains/{fqdn}/records/{name}/{type}
//        `{ rrset_name, rrset_type, rrset_ttl, rrset_values }`, 404 when the
//        record does not exist
//   PUT  /v5/livedns/domains/{fqdn}/records/{name}/{type}
//        `{ rrset_values, rrset_ttl }` replaces the record (creates it), 201
//
// The apex of a zone is the name `@`. TTL: 300 s to 30 days. 1 000 requests per
// minute per IP address (https://api.gandi.net/docs/reference/). Errors are
// JSON `{ object, cause, code, message }`.
//
// Checked on 2026-11-27: no token -> HTTP 401 "You must provide an access
// token or an API Key"; a wrong token -> HTTP 403 "Access was denied to this
// resource". A token without rights on one domain answers 403 too: the caller
// tells the two apart with `listZones` (see app.js).
//
// Error kinds (`kind`): `auth` (401/403), `notfound` (404), `refused` (another
// 4xx: Gandi refused the change, a CNAME on the name for example), `server`
// (5xx, 429), `network` (unreachable).
// -----------------------------------------------------------------------------

import { readFileSync } from 'node:fs';

const BASE_URL = 'https://api.gandi.net/v5/livedns';
const TIMEOUT_MS = 20000;
const PAGE_SIZE = 100;
// A token reaching more zones than this is not a home setup: stop paging.
const MAX_PAGES = 10;
const { version: VERSION } = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
);
const USER_AGENT = `gladys-gandi-livedns/${VERSION} (+https://github.com/William-De71/gladys-gandi-livedns)`;
// The DNS type of each address family.
const RECORD_TYPES = { ipv4: 'A', ipv6: 'AAAA' };

/**
 * @description An error with its kind.
 * @param {string} kind - The kind.
 * @param {string} message - The message (never the token).
 * @param {number} [status] - The HTTP status.
 * @returns {Error} The error.
 */
const failure = (kind, message, status) => Object.assign(new Error(message), { kind, status });

/**
 * @description The kind of an HTTP error status.
 * @param {number} status - The status.
 * @returns {string} The kind.
 */
function kindOf(status) {
  if (status === 401 || status === 403) {
    return 'auth';
  }
  if (status === 404) {
    return 'notfound';
  }
  if (status === 429 || status >= 500) {
    return 'server';
  }
  return 'refused';
}

/**
 * @description The message of a Gandi error body, short and without markup.
 * @param {string} body - The body.
 * @returns {string} The message, '' when the body has none.
 * @example
 * readMessage('{"code":403,"message":"Access was denied to this resource."}');
 * // -> 'Access was denied to this resource.'
 */
function readMessage(body) {
  let message;
  try {
    const value = JSON.parse(body);
    message = [value?.message, ...(Array.isArray(value?.errors) ? value.errors : [])]
      .map((item) => (typeof item === 'string' ? item : (item?.description ?? item?.message)))
      .filter((item) => typeof item === 'string' && item)
      .join(' ');
  } catch {
    message = /^\s*</.test(body ?? '') ? '' : String(body ?? '');
  }
  return message.replace(/\s+/g, ' ').trim().slice(0, 160);
}

/**
 * @description The relative name of a record in its zone.
 * @param {string} hostname - The full name ("home.example.com").
 * @param {string} zone - The zone ("example.com").
 * @returns {string} "home", or "@" for the apex.
 * @example
 * relativeName('example.com', 'example.com'); // -> '@'
 */
function relativeName(hostname, zone) {
  return hostname === zone ? '@' : hostname.slice(0, -(zone.length + 1));
}

/**
 * @description The zone of a name among the zones a token reaches: the
 * longest one the name ends with.
 * @param {string} hostname - The full name.
 * @param {string[]} zones - The zones.
 * @returns {string} The zone, '' for none.
 * @example
 * zoneOf('home.example.com', ['example.com', 'other.org']); // -> 'example.com'
 */
function zoneOf(hostname, zones) {
  return zones
    .filter((zone) => hostname === zone || hostname.endsWith(`.${zone}`))
    .reduce((best, zone) => (zone.length > best.length ? zone : best), '');
}

/**
 * @description The client of the LiveDNS API.
 * @param {object} [options] - `{ fetch, baseUrl }` (the tests set them).
 * @returns {object} `{ listZones, getRecord, putRecord, requests }`.
 */
function createGandiClient({ fetch: fetchFn = globalThis.fetch, baseUrl = BASE_URL } = {}) {
  /**
   * @description One request.
   * @param {string} token - The personal access token.
   * @param {string} path - The path under the base URL.
   * @param {object} [options] - `{ method, body }`.
   * @returns {Promise<{ status: number, data: unknown, headers: Headers }>}
   * The answer of a 2xx.
   * @throws {Error} With a `kind` and the `status` otherwise.
   */
  async function request(token, path, { method = 'GET', body } = {}) {
    client.requests += 1;
    let response;
    try {
      response = await fetchFn(`${baseUrl}${path}`, {
        method,
        headers: {
          authorization: `Bearer ${token}`,
          accept: 'application/json',
          'user-agent': USER_AGENT,
          ...(body ? { 'content-type': 'application/json' } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (err) {
      throw failure('network', `Gandi unreachable: ${err.cause?.code ?? err.message}`);
    }
    const text = await response.text().catch(() => '');
    if (!response.ok) {
      const message = readMessage(text);
      throw failure(
        kindOf(response.status),
        `HTTP ${response.status}${message ? `: ${message}` : ''}`,
        response.status,
      );
    }
    let data;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }
    return { status: response.status, data, headers: response.headers };
  }

  const client = {
    // Requests sent since the start, for the diagnostic.
    requests: 0,
    /**
     * @description The zones the token reaches (LiveDNS domains).
     * @param {string} token - The personal access token.
     * @returns {Promise<string[]>} The zone names, lowercase.
     * @throws {Error} With a `kind`.
     */
    async listZones(token) {
      const zones = [];
      for (let page = 1; page <= MAX_PAGES; page += 1) {
        const { data, headers } = await request(
          token,
          `/domains?per_page=${PAGE_SIZE}&page=${page}`,
        );
        const items = Array.isArray(data) ? data : [];
        for (const item of items) {
          if (typeof item?.fqdn === 'string' && item.fqdn) {
            zones.push(item.fqdn.toLowerCase().replace(/\.$/, ''));
          }
        }
        const total = Number(headers.get('total-count'));
        if (items.length < PAGE_SIZE || (Number.isFinite(total) && zones.length >= total)) {
          break;
        }
      }
      return zones;
    },
    /**
     * @description The addresses of a record.
     * @param {string} token - The personal access token.
     * @param {string} zone - The zone.
     * @param {string} hostname - The full name.
     * @param {string} family - `ipv4` or `ipv6`.
     * @returns {Promise<{ values: string[], ttl: number }|null>} The values
     * (lowercase), null when the record does not exist.
     * @throws {Error} With a `kind`.
     */
    async getRecord(token, zone, hostname, family) {
      try {
        const { data } = await request(token, recordPath(zone, hostname, family));
        const values = Array.isArray(data?.rrset_values) ? data.rrset_values : [];
        return {
          values: values.map((value) => String(value).toLowerCase()),
          ttl: Number(data?.rrset_ttl) || 0,
        };
      } catch (err) {
        if (err.kind === 'notfound') {
          return null;
        }
        throw err;
      }
    },
    /**
     * @description Point a record at one address (it is created when missing,
     * every other value it held is replaced).
     * @param {string} token - The personal access token.
     * @param {string} zone - The zone.
     * @param {string} hostname - The full name.
     * @param {string} family - `ipv4` or `ipv6`.
     * @param {string} ip - The address.
     * @param {number} ttl - The TTL in seconds (300 at least).
     * @returns {Promise<void>}
     * @throws {Error} With a `kind`.
     */
    async putRecord(token, zone, hostname, family, ip, ttl) {
      await request(token, recordPath(zone, hostname, family), {
        method: 'PUT',
        body: { rrset_values: [ip], rrset_ttl: ttl },
      });
    },
  };
  return client;
}

/**
 * @description The path of a record.
 * @param {string} zone - The zone.
 * @param {string} hostname - The full name.
 * @param {string} family - `ipv4` or `ipv6`.
 * @returns {string} "/domains/example.com/records/home/A".
 */
function recordPath(zone, hostname, family) {
  return `/domains/${encodeURIComponent(zone)}/records/${encodeURIComponent(
    relativeName(hostname, zone),
  )}/${RECORD_TYPES[family]}`;
}

export {
  BASE_URL,
  USER_AGENT,
  RECORD_TYPES,
  kindOf,
  readMessage,
  relativeName,
  zoneOf,
  recordPath,
  createGandiClient,
};
