// The pure parts: configuration, the LiveDNS client, echo services, the
// devices and the widget.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  validateWidgetContent,
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
} from '@gladysassistant/integration-sdk';

import {
  normalizeConfig,
  readName,
  readLanguage,
  DEFAULT_INTERVAL,
  DEFAULT_TTL,
  MAX_NAMES,
} from '../src/config.js';
import {
  createGandiClient,
  kindOf,
  readMessage,
  relativeName,
  zoneOf,
  recordPath,
  USER_AGENT,
} from '../src/gandi-api.js';
import { readAddress, isPrivateIPv4, createAddressReader } from '../src/public-ip.js';
import {
  buildHostDevice,
  buildHostStates,
  parseHostId,
  hostStatus,
  recordStatus,
  STATUSES,
} from '../src/device.js';
import { buildStatusWidget, recordLabel, WIDGET_ACTIONS } from '../src/widgets.js';
import { ERRORS } from '../src/events.js';
import { FATAL_KINDS } from '../src/app.js';
import { LANGUAGES, t } from '../src/i18n.js';
import {
  fakeGladys,
  fakeNet,
  HOSTNAME,
  ZONE,
  TOKEN,
  IPV4,
  IPV6,
  NOW,
  TZ,
  GANDI,
} from './helpers/fixtures.js';

test('config: one token, names cleaned, defaults', () => {
  assert.equal(readName(' https://Home.Example.com./path '), HOSTNAME);
  assert.equal(readName('*.Example.com'), '*.example.com');
  assert.equal(readName('_dmarc.example.com'), '_dmarc.example.com');
  for (const bad of ['a..b.com', '-x.example.com', 'a.*.example.com', 'bad name!', 'local', 42]) {
    assert.equal(readName(bad), '', String(bad));
  }
  const config = normalizeConfig({
    token: ` ${TOKEN} `,
    hostnames: `${HOSTNAME}, NAS.example.com;example.com  home.example.com, bad!`,
    records: 'both',
    ttl: '3600',
    interval: '60',
    language: 'de',
  });
  const both = ['ipv4', 'ipv6'];
  assert.equal(config.token, TOKEN);
  assert.deepEqual(config.hosts, [
    { hostname: HOSTNAME, families: both },
    { hostname: 'nas.example.com', families: both },
    { hostname: ZONE, families: both },
  ]);
  assert.deepEqual(config.invalid, ['bad!']);
  assert.equal(config.ttl, 3600);
  assert.equal(config.interval, 60);
  assert.equal(config.language, 'de');
  assert.match(config.fingerprint, /^[0-9a-f]{64}$/);
  const empty = normalizeConfig();
  assert.deepEqual(
    { hosts: empty.hosts, ttl: empty.ttl, interval: empty.interval, language: empty.language },
    { hosts: [], ttl: DEFAULT_TTL, interval: DEFAULT_INTERVAL, language: 'auto' },
  );
  assert.deepEqual(normalizeConfig({ hostnames: HOSTNAME }).hosts, [], 'no token');
  const many = Array.from({ length: 15 }, (_, index) => `h${index}.example.com`).join(',');
  assert.equal(normalizeConfig({ token: TOKEN, hostnames: many }).hosts.length, MAX_NAMES);
  const base = { token: TOKEN, hostnames: HOSTNAME };
  const print = (raw) => normalizeConfig(raw).fingerprint;
  assert.equal(print(base), print({ ...base, interval: '900', language: 'fr' }));
  assert.notEqual(print(base), print({ ...base, token: 'other' }));
  assert.notEqual(print(base), print({ ...base, records: 'both' }));
  assert.notEqual(print(base), print({ ...base, ttl: '600' }));
  assert.notEqual(print(base), print({ ...base, hostnames: `${HOSTNAME},${ZONE}` }));
  assert.equal(normalizeConfig({ interval: '7', ttl: '60' }).interval, DEFAULT_INTERVAL);
  assert.equal(normalizeConfig({ ttl: '60' }).ttl, DEFAULT_TTL, 'below the Gandi minimum');
  assert.equal(readLanguage({ last_language: 'es' }, 'en'), 'es');
  assert.equal(readLanguage({ last_language: 'xyz' }, 'en'), 'en');
});

test('LiveDNS helpers: relative names, zones, paths, error kinds and messages', () => {
  assert.equal(relativeName(HOSTNAME, ZONE), 'home');
  assert.equal(relativeName(ZONE, ZONE), '@');
  assert.equal(relativeName('a.b.example.com', ZONE), 'a.b');
  assert.equal(zoneOf(HOSTNAME, [ZONE, 'other.org']), ZONE);
  assert.equal(zoneOf('nas.lab.example.com', [ZONE, 'lab.example.com']), 'lab.example.com');
  assert.equal(zoneOf('home.notexample.com', [ZONE]), '', 'a suffix is not a zone');
  assert.equal(zoneOf(ZONE, [ZONE]), ZONE);
  assert.equal(recordPath(ZONE, ZONE, 'ipv6'), '/domains/example.com/records/%40/AAAA');
  assert.equal(recordPath(ZONE, `*.${ZONE}`, 'ipv4'), '/domains/example.com/records/*/A');
  assert.deepEqual([401, 403, 404, 400, 409, 422, 429, 500, 503].map(kindOf), [
    'auth',
    'auth',
    'notfound',
    'refused',
    'refused',
    'refused',
    'server',
    'server',
    'server',
  ]);
  assert.equal(
    readMessage(
      '{"object":"HTTPForbidden","code":403,"message":"Access was denied to this resource."}',
    ),
    'Access was denied to this resource.',
  );
  assert.equal(
    readMessage('{"message":"Invalid","errors":[{"description":"rrset_ttl: too small"}]}'),
    'Invalid rrset_ttl: too small',
  );
  assert.equal(readMessage('<html>Bad gateway</html>'), '');
  assert.equal(readMessage('x'.repeat(400)).length, 160);
  assert.deepEqual(FATAL_KINDS, ['auth', 'denied', 'nozone', 'refused']);
});

test('LiveDNS client: Bearer token, pages of zones, records, errors without the token', async () => {
  const net = fakeNet();
  const client = createGandiClient({ fetch: net });
  assert.deepEqual(await client.listZones(TOKEN), [ZONE, 'other.org']);
  assert.equal(await client.getRecord(TOKEN, ZONE, HOSTNAME, 'ipv4'), null);
  await client.putRecord(TOKEN, ZONE, HOSTNAME, 'ipv4', IPV4, 300);
  assert.deepEqual(await client.getRecord(TOKEN, ZONE, HOSTNAME, 'ipv4'), {
    values: [IPV4],
    ttl: 300,
  });
  assert.equal(net.calls[0].agent, USER_AGENT);
  assert.match(USER_AGENT, /^gladys-gandi-livedns\/\d+\.\d+\.\d+ \(\+https:\/\/github\.com\//);
  assert.equal(client.requests, 4);
  await assert.rejects(
    client.listZones('wrong'),
    (err) => err.kind === 'auth' && err.status === 403,
  );
  await assert.rejects(client.listZones(''), (err) => err.kind === 'auth' && err.status === 401);
  await assert.rejects(
    createGandiClient({
      fetch: async () => {
        throw new TypeError('fetch failed', { cause: { code: 'ECONNRESET' } });
      },
    }).getRecord(TOKEN, ZONE, HOSTNAME, 'ipv4'),
    (err) =>
      err.kind === 'network' && /ECONNRESET/.test(err.message) && !err.message.includes(TOKEN),
  );
  // 250 zones: three pages.
  const urls = [];
  const zones = Array.from({ length: 250 }, (_, index) => ({ fqdn: `d${index}.example` }));
  const paged = createGandiClient({
    fetch: async (url) => {
      urls.push(url);
      const page = Number(new URL(url).searchParams.get('page'));
      return new Response(JSON.stringify(zones.slice((page - 1) * 100, page * 100)), {
        headers: { 'total-count': '250' },
      });
    },
  });
  assert.equal((await paged.listZones(TOKEN)).length, 250);
  assert.deepEqual(
    urls,
    [1, 2, 3].map((page) => `${GANDI}/domains?per_page=100&page=${page}`),
  );
});

test('echo services: only a public address of the asked family is kept', async () => {
  assert.equal(readAddress('ipv4', ` ${IPV4}\n`), IPV4);
  assert.equal(readAddress('ipv4', IPV6), '');
  assert.equal(readAddress('ipv6', IPV4), '');
  assert.equal(readAddress('ipv6', '2001:DB8::1'), '2001:db8::1');
  assert.equal(readAddress('ipv4', '<html>blocked</html>'), '');
  for (const ip of ['10.0.0.1', '192.168.1.10', '172.20.0.2', '100.64.1.1', '127.0.0.1']) {
    assert.ok(isPrivateIPv4(ip), ip);
    assert.equal(readAddress('ipv4', ip), '', ip);
  }
  assert.equal(isPrivateIPv4('172.32.0.1'), false);
  for (const ip of ['::1', 'fe80::1', 'fd00::1', '::ffff:1.2.3.4']) {
    assert.equal(readAddress('ipv6', ip), '', ip);
  }
  const reader = createAddressReader({
    fetch: async () => new Response('nope', { status: 500 }),
    services: { ipv4: ['https://a.example', 'https://b.example'], ipv6: [] },
  });
  await assert.rejects(
    reader.publicAddress('ipv4'),
    (err) => err.kind === 'no_ip' && /a\.example: 500, b\.example: 500/.test(err.message),
  );
  await assert.rejects(reader.publicAddress('ipv6'), (err) => err.kind === 'no_ip');
});

test('devices: valid features, the right category / type pairs, in every language', () => {
  for (const language of LANGUAGES) {
    for (const families of [['ipv4'], ['ipv6'], ['ipv4', 'ipv6']]) {
      const device = buildHostDevice(fakeGladys, { hostname: HOSTNAME, families }, language);
      assert.equal(device.should_poll, false);
      assert.equal(device.poll_frequency, undefined);
      assert.equal(device.features.length, families.length + 2);
      for (const feature of device.features) {
        for (const key of ['min', 'max', 'read_only', 'has_feedback']) {
          assert.notEqual(feature[key], undefined, `${feature.external_id}.${key}`);
        }
        assert.ok(feature.name.length > 0 && feature.name.length <= 50);
        assert.equal(feature.read_only, true);
      }
      const pairs = device.features.map((feature) => [feature.category, feature.type]);
      assert.deepEqual(pairs.at(-1), [
        DEVICE_FEATURE_CATEGORIES.COUNTER_SENSOR,
        DEVICE_FEATURE_TYPES.SENSOR.INTEGER,
      ]);
      for (const pair of pairs.slice(0, -1)) {
        assert.deepEqual(pair, [DEVICE_FEATURE_CATEGORIES.TEXT, DEVICE_FEATURE_TYPES.TEXT.TEXT]);
      }
    }
  }
  assert.equal(parseHostId(`ext:x:host:${HOSTNAME}`), HOSTNAME);
  assert.equal(parseHostId(`ext:x:host:${HOSTNAME}:status`), HOSTNAME);
  assert.equal(parseHostId('ext:x:other:1'), '');
});

test('device states: confirmed addresses only, the worst status, the sum of changes', () => {
  const records = {
    [`${HOSTNAME}|ipv4`]: { ip: IPV4, changes: 2, error: '' },
    [`${HOSTNAME}|ipv6`]: { ip: '', changes: 0, error: 'nozone' },
  };
  const states = buildHostStates(
    fakeGladys,
    { hostname: HOSTNAME, families: ['ipv4', 'ipv6'] },
    (hostname, family) => records[`${hostname}|${family}`],
    'en',
  );
  assert.deepEqual(
    states.map((state) => [
      state.device_feature_external_id.split(':').pop(),
      state.text ?? state.state,
    ]),
    [
      ['ipv4', IPV4],
      ['status', 'Domain not on Gandi LiveDNS'],
      ['changes', 2],
    ],
  );
  assert.equal(hostStatus([{ ip: IPV4 }, { ip: '' }]), 'pending');
  assert.equal(hostStatus([{ ip: IPV4 }]), 'ok');
  assert.equal(recordStatus({ ip: IPV4, error: 'weird' }), 'ok');
  assert.deepEqual(ERRORS, STATUSES.slice(2));
});

test('statuses fit a widget value (40 characters) in every language', () => {
  for (const language of LANGUAGES) {
    for (const status of STATUSES) {
      const text = t(`status_${status}`, language);
      assert.ok(text.length <= 40, `status_${status}.${language}: ${text.length}`);
    }
    for (const status of STATUSES) {
      const text = t(`short_${status}`, language);
      assert.ok(text.length <= 16, `short_${status}.${language}: ${text.length}`);
    }
    for (const key of ['buttonUpdate', 'rowPublicIpv4', 'rowPublicIpv6']) {
      assert.ok(t(key, language).length <= 24, `${key}.${language}`);
    }
    assert.ok(t('widgetHeading', language).length <= 40);
    assert.ok(t('checkedAt', language, { time: '23:59' }).length <= 80);
  }
});

test('widget: valid in every language, long names cut before the record type', () => {
  const hosts = [
    { hostname: HOSTNAME, families: ['ipv4', 'ipv6'] },
    { hostname: 'a-very-long-sub-domain-name.of-a-domain.example.com', families: ['ipv4'] },
    { hostname: 'nas.example.com', families: ['ipv4'] },
  ];
  const records = {
    [`${HOSTNAME}|ipv4`]: { ip: IPV4 },
    [`${HOSTNAME}|ipv6`]: { ip: '', error: 'auth' },
    'nas.example.com|ipv4': { ip: '' },
  };
  for (const language of LANGUAGES) {
    const content = buildStatusWidget({
      hosts,
      publicIps: { ipv4: { ip: IPV4 }, ipv6: { error: 'no_ip' } },
      recordOf: (hostname, family) => records[`${hostname}|${family}`] ?? { ip: IPV4 },
      checkedAt: NOW,
      language,
      timeZone: TZ,
    });
    assert.deepEqual(validateWidgetContent(content), [], language);
    const status = content.components.find((c) => c.type === 'status');
    assert.equal(status.items.length, 6);
    assert.deepEqual(
      status.items.map((item) => item.color),
      ['primary', 'danger', 'success', 'danger', 'success', 'warning'],
    );
    assert.equal(content.components.at(-1).text, t('checkedAt', language, { time: '11:00' }));
    assert.equal(content.components[2].action.key, WIDGET_ACTIONS.UPDATE);
  }
  const label = recordLabel('a-very-long-sub-domain-name.of-a-domain.example.com', 'ipv6');
  assert.equal(label.length, 40);
  assert.match(label, /… \(AAAA\)$/);
  const empty = buildStatusWidget({
    hosts: [],
    publicIps: {},
    recordOf: () => ({}),
    checkedAt: 0,
    language: 'en',
  });
  assert.deepEqual(validateWidgetContent(empty), []);
  const unchecked = buildStatusWidget({
    hosts: [hosts[2]],
    publicIps: {},
    recordOf: () => ({ ip: '' }),
    checkedAt: 0,
    language: 'fr',
  });
  assert.equal(unchecked.components.at(-1).text, 'Pas encore vérifié · Gandi');
});
