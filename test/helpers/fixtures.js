// A fake network for the tests, served through the `fetch` option of the
// integration: the echo services answer the public address of the home in
// plain text, and the LiveDNS API answers like the real one (Bearer token; no
// token -> 401, a wrong token -> 403 "Access was denied to this resource.",
// both observed on 2026-11-27; GET of a missing record -> 404; PUT replaces
// the record and answers 201). Tests never touch the network.

import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const NOW = Date.parse('2026-11-27T10:00:00Z');
const TZ = 'Europe/Paris';
const ZONE = 'example.com';
const HOSTNAME = 'home.example.com';
const TOKEN = 'pat-0123456789abcdef0123456789abcdef';
const IPV4 = '203.0.113.7';
const IPV4_NEW = '198.51.100.23';
const IPV6 = '2001:db8:85a3::8a2e:370:7334';
const GANDI = 'https://api.gandi.net/v5/livedns';
const SERVICES = {
  ipv4: ['https://api.ipify.org', 'https://ipv4.icanhazip.com'],
  ipv6: ['https://api6.ipify.org', 'https://ipv6.icanhazip.com'],
};

const silent = { info() {}, warn() {}, error() {}, debug() {} };

/**
 * @description A temporary path for the file kept in /data.
 * @returns {string} The path (its directory exists, the file does not).
 */
const storePath = () => join(mkdtempSync(join(tmpdir(), 'gandi-')), 'gandi.json');

/**
 * @description A Gladys client enough for building devices.
 */
const fakeGladys = {
  externalIds(type, key) {
    const device = `ext:gandi-livedns:${type}:${key}`;
    return { device, feature: (feature) => `${device}:${feature}` };
  },
};

/**
 * @description A JSON answer.
 * @param {number} status - The HTTP status.
 * @param {unknown} body - The body.
 * @param {object} [headers] - More headers.
 * @returns {Response} The answer.
 */
const json = (status, body, headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  });

const denied = () =>
  json(403, {
    object: 'HTTPForbidden',
    cause: 'Forbidden',
    code: 403,
    message: 'Access was denied to this resource.',
  });

/**
 * @description The fake network.
 * @returns {Function} A `fetch`, with `calls` (the Gandi calls: `{ method,
 * path, token, body, agent }`), `echoes` (the echo services asked), `public`
 * (the address per family the echo services answer, '' for none), `zones`
 * (zone -> `{ '<name>/<type>': { values, ttl } }`, names relative, `@` the
 * apex), `tokens` (token -> the zones it may change, `'*'` for all), `down`
 * (echo services that fail), `gandi` (null, `'down'`, `'error'`, `'limit'`)
 * and `refuse` (`'<zone>/<name>/<type>'` keys a PUT is refused on, with 409).
 */
function fakeNet() {
  const net = async (url, init = {}) => {
    const { origin } = new URL(url);
    if (url.startsWith(GANDI)) {
      if (net.gandi === 'down') {
        throw new TypeError('fetch failed', { cause: { code: 'ENOTFOUND' } });
      }
      const path = url.slice(GANDI.length);
      const method = init.method ?? 'GET';
      const auth = String(init.headers?.authorization ?? '');
      const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
      net.calls.push({
        method,
        path,
        token,
        body: init.body ? JSON.parse(init.body) : undefined,
        agent: init.headers?.['user-agent'],
      });
      if (!token) {
        return json(401, {
          message:
            'You must provide an access token or an API Key. See https://api.gandi.net/docs/authentication/',
        });
      }
      const allowed = net.tokens[token];
      if (!allowed) {
        return denied();
      }
      if (net.gandi === 'error') {
        return new Response('<html>Bad gateway</html>', { status: 502 });
      }
      if (net.gandi === 'limit') {
        return json(429, { code: 429, message: 'Too many requests' });
      }
      const may = (zone) => allowed === '*' || allowed.includes(zone);
      const list = /^\/domains\?per_page=(\d+)&page=(\d+)$/.exec(path);
      if (list && method === 'GET') {
        const [perPage, page] = [Number(list[1]), Number(list[2])];
        const zones = Object.keys(net.zones).filter(may);
        const items = zones.slice((page - 1) * perPage, page * perPage).map((fqdn) => ({
          fqdn,
          domain_href: `${GANDI}/domains/${fqdn}`,
          domain_records_href: `${GANDI}/domains/${fqdn}/records`,
        }));
        return json(200, items, { 'total-count': String(zones.length) });
      }
      const record = /^\/domains\/([^/]+)\/records\/([^/]+)\/(A|AAAA)$/.exec(path);
      if (record) {
        const [zone, name, type] = record.slice(1).map(decodeURIComponent);
        if (!net.zones[zone]) {
          return json(404, { code: 404, message: 'The resource could not be found.' });
        }
        if (!may(zone)) {
          return denied();
        }
        const key = `${name}/${type}`;
        if (method === 'GET') {
          const held = net.zones[zone][key];
          return held
            ? json(200, {
                rrset_name: name,
                rrset_type: type,
                rrset_ttl: held.ttl,
                rrset_values: held.values,
              })
            : json(404, { code: 404, message: 'The resource could not be found.' });
        }
        if (method === 'PUT') {
          if (net.refuse.includes(`${zone}/${key}`)) {
            return json(409, { code: 409, message: 'A CNAME record exists with this name.' });
          }
          const body = JSON.parse(init.body);
          net.zones[zone][key] = { values: body.rrset_values, ttl: body.rrset_ttl };
          return json(201, { message: 'DNS Record Created' });
        }
      }
      throw new Error(`Unexpected Gandi request: ${method} ${path}`);
    }
    const family = Object.keys(SERVICES).find((name) => SERVICES[name].includes(origin));
    if (family) {
      net.echoes.push(origin);
      if (net.down.includes(origin)) {
        throw new TypeError('fetch failed', { cause: { code: 'ETIMEDOUT' } });
      }
      return net.public[family]
        ? new Response(`${net.public[family]}\n`, { status: 200 })
        : new Response('Service Unavailable', { status: 503 });
    }
    throw new Error(`Unexpected request: ${url}`);
  };
  net.calls = [];
  net.echoes = [];
  net.public = { ipv4: IPV4, ipv6: IPV6 };
  net.zones = { [ZONE]: {}, 'other.org': {} };
  net.tokens = { [TOKEN]: '*' };
  net.down = [];
  net.gandi = null;
  net.refuse = [];
  /**
   * @description The values a record holds now.
   * @param {string} zone - The zone.
   * @param {string} key - "home/A".
   * @returns {string[]|undefined} The values.
   */
  net.held = (zone, key) => net.zones[zone]?.[key]?.values;
  /**
   * @description The Gandi calls of a method.
   * @param {string} method - GET or PUT.
   * @returns {object[]} The calls.
   */
  net.of = (method) => net.calls.filter((call) => call.method === method);
  return net;
}

export {
  NOW,
  TZ,
  ZONE,
  HOSTNAME,
  TOKEN,
  IPV4,
  IPV4_NEW,
  IPV6,
  GANDI,
  SERVICES,
  silent,
  storePath,
  fakeGladys,
  fakeNet,
};
