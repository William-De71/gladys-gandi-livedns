// The whole integration against the fake Gladys of the SDK
// (`@gladysassistant/integration-sdk/testing`), which checks the discovered
// devices, the states and the scene events like the host API does, and a fake
// network (echo services and the LiveDNS API of Gandi).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';

import {
  createApp,
  ACTIONS,
  SCENE_ACTIONS,
  ZONES_TTL_MS,
  SERVER_RETRY_MS,
  RATE_RETRY_MS,
} from '../src/app.js';
import { USER_AGENT } from '../src/gandi-api.js';
import { TRIGGERS, OUTPUTS } from '../src/events.js';
import { WIDGETS, WIDGET_ACTIONS } from '../src/widgets.js';
import {
  fakeNet,
  storePath,
  silent,
  NOW,
  TZ,
  ZONE,
  HOSTNAME,
  TOKEN,
  IPV4,
  IPV4_NEW,
  IPV6,
  SERVICES,
} from './helpers/fixtures.js';

const CONFIG = { token: TOKEN, hostnames: HOSTNAME, language: 'fr' };
const PREFIX = 'ext:test-integration';
const HOST = `${PREFIX}:host:${HOSTNAME}`;
const NAS = 'nas.example.com';
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

/**
 * @description The integration, connected to a fake Gladys and a fake network.
 * @param {object} [options] - `{ config, path, net }`.
 * @returns {Promise<object>} `{ gladys, app, net, clock, path }`.
 */
async function startApp({ config = CONFIG, path = storePath(), net = fakeNet() } = {}) {
  const clock = { now: NOW };
  const gladys = createFakeGladys({ config });
  const app = createApp(gladys, {
    fetch: net,
    services: SERVICES,
    storePath: path,
    now: () => clock.now,
    timeZone: TZ,
    timers: false,
    logger: silent,
  });
  await gladys.connect();
  await app.whenReady();
  return { gladys, app, net, clock, path };
}

const createAll = async (gladys) => {
  for (const device of gladys.fake.discoveredDevices) {
    await gladys.fake.deviceCreated(device);
  }
};

/**
 * @description Run a scene action and return its outputs, throw on failure.
 * @param {object} gladys - The fake Gladys.
 * @param {string} key - The scene action.
 * @param {object} [fields] - Its fields.
 * @returns {Promise<object>} The outputs.
 */
async function runScene(gladys, key, fields = {}) {
  const ack = await gladys.fake.sceneAction(key, fields);
  if (!ack.success) {
    throw new Error(ack.error);
  }
  return ack.data.outputs;
}

const events = (gladys, key) => gladys.fake.sceneEvents.filter((event) => event.key === key);

/**
 * @description Move the clock on and run a check.
 * @param {object} context - `{ app, clock }`.
 * @param {number} ms - How long.
 * @param {object} [options] - The check options.
 * @returns {Promise<object>} The summary.
 */
async function later({ app, clock }, ms, options) {
  clock.now += ms;
  return app.check(options);
}

test('a missing record is created with the TTL, the token and the User-Agent', async () => {
  const { gladys, net } = await startApp();
  assert.deepEqual(
    net.calls.map(({ method, path }) => `${method} ${path}`),
    [
      'GET /domains?per_page=100&page=1',
      'GET /domains/example.com/records/home/A',
      'PUT /domains/example.com/records/home/A',
    ],
  );
  assert.deepEqual(net.of('PUT')[0].body, { rrset_values: [IPV4], rrset_ttl: 300 });
  assert.ok(net.calls.every((call) => call.token === TOKEN && call.agent === USER_AGENT));
  assert.deepEqual(net.held(ZONE, 'home/A'), [IPV4]);
  assert.deepEqual(net.echoes, ['https://api.ipify.org'], 'IPv6 is not read: not followed');
  assert.equal(gladys.fake.connectionStatus.connected, true);
  assert.match(
    gladys.fake.connectionStatus.message.fr,
    /1 nom\(s\) à jour, adresse publique 203\.0\.113\.7/,
  );
  const [updated] = events(gladys, TRIGGERS.RECORD_UPDATED);
  assert.deepEqual(updated.data, {
    host: HOST,
    hostname: HOSTNAME,
    family: 'ipv4',
    ip: IPV4,
    previous_ip: '',
  });
  assert.equal(events(gladys, TRIGGERS.PUBLIC_IP_CHANGED).length, 0, 'a baseline');
});

test('a record already right is read, never written; the zones are listed once', async () => {
  const net = fakeNet();
  net.zones[ZONE]['home/A'] = { values: [IPV4], ttl: 1800 };
  const context = await startApp({ net });
  assert.equal(net.of('PUT').length, 0);
  await later(context, 5 * MINUTE);
  assert.equal(net.of('PUT').length, 0);
  assert.equal(net.calls.filter((call) => call.path.startsWith('/domains?')).length, 1);
  assert.equal(net.of('GET').length, 3, 'one more reading of the record');
  await later(context, ZONES_TTL_MS);
  assert.equal(net.calls.filter((call) => call.path.startsWith('/domains?')).length, 2);
  assert.equal(events(context.gladys, TRIGGERS.RECORD_UPDATED).length, 0);
});

test('the apex, a wildcard and the longest zone', async () => {
  const net = fakeNet();
  net.zones['lab.example.com'] = {};
  const { app } = await startApp({
    net,
    config: { ...CONFIG, hostnames: `${ZONE}, *.${ZONE}, nas.lab.example.com` },
  });
  assert.deepEqual(
    net.of('PUT').map((call) => call.path),
    [
      '/domains/example.com/records/%40/A',
      '/domains/example.com/records/*/A',
      '/domains/lab.example.com/records/nas/A',
    ],
  );
  assert.deepEqual(net.held('lab.example.com', 'nas/A'), [IPV4]);
  assert.equal(app.store.record('nas.lab.example.com', 'ipv4').zone, 'lab.example.com');
});

test('a new public address: every record written, both events, nothing more', async () => {
  const context = await startApp({ config: { ...CONFIG, hostnames: `${HOSTNAME}, ${NAS}` } });
  const { gladys, net } = context;
  assert.equal(net.of('PUT').length, 2);
  await later(context, 5 * MINUTE);
  assert.equal(net.of('PUT').length, 2, 'nothing changed: nothing written');
  net.public.ipv4 = IPV4_NEW;
  const summary = await later(context, 5 * MINUTE);
  assert.equal(net.of('PUT').length, 4);
  assert.equal(summary.updated, 2);
  assert.deepEqual(net.held(ZONE, 'nas/A'), [IPV4_NEW]);
  const [change] = events(gladys, TRIGGERS.PUBLIC_IP_CHANGED);
  assert.deepEqual(change.data, { family: 'ipv4', previous_ip: IPV4, ip: IPV4_NEW });
  const updates = events(gladys, TRIGGERS.RECORD_UPDATED);
  assert.equal(updates.length, 4);
  assert.equal(updates[3].data.previous_ip, IPV4);
  assert.equal(context.app.store.record(HOSTNAME, 'ipv4').changes, 2);
});

test('a record changed elsewhere, or holding several values, is put back', async () => {
  const context = await startApp();
  const { net, gladys } = context;
  net.zones[ZONE]['home/A'] = { values: ['192.0.2.1', IPV4], ttl: 300 };
  const summary = await later(context, 5 * MINUTE);
  assert.equal(summary.updated, 1);
  assert.deepEqual(net.held(ZONE, 'home/A'), [IPV4]);
  const [, back] = events(gladys, TRIGGERS.RECORD_UPDATED);
  assert.equal(back.data.previous_ip, `192.0.2.1,${IPV4}`);
});

test('a restart neither writes again nor fires the change again', async () => {
  const first = await startApp();
  first.net.public.ipv4 = IPV4_NEW;
  await later(first, 5 * MINUTE);
  const again = await startApp({ path: first.path, net: first.net });
  assert.equal(first.net.of('PUT').length, 2);
  assert.equal(events(again.gladys, TRIGGERS.PUBLIC_IP_CHANGED).length, 0);
  assert.equal(again.app.store.record(HOSTNAME, 'ipv4').changes, 2);
});

test('a refused token stops everything until the settings change, even after a restart', async () => {
  const net = fakeNet();
  const context = await startApp({ net, config: { ...CONFIG, token: 'wrong' } });
  const { gladys } = context;
  assert.equal(net.calls.length, 1, 'the list of zones only');
  const [failed] = events(gladys, TRIGGERS.UPDATE_FAILED);
  assert.equal(failed.data.error, 'auth');
  assert.match(failed.data.message, /HTTP 403: Access was denied/);
  assert.equal(gladys.fake.connectionStatus.connected, false);
  assert.match(gladys.fake.connectionStatus.message.en, /^Token refused \(expired\?\)\. Updates/);
  net.public.ipv4 = IPV4_NEW;
  await later(context, 24 * HOUR);
  assert.equal(net.calls.length, 1, 'never asked again unattended');
  assert.equal(events(gladys, TRIGGERS.UPDATE_FAILED).length, 1, 'once per error');
  await runScene(gladys, SCENE_ACTIONS.UPDATE_NOW);
  assert.equal(net.calls.length, 1, 'a scene does not lift the stop');
  const restarted = await startApp({
    path: context.path,
    net,
    config: { ...CONFIG, token: 'wrong' },
  });
  assert.equal(net.calls.length, 1, 'still stopped after a restart');
  await restarted.gladys.fake.configUpdated({ ...CONFIG, token: 'wrong', interval: '900' });
  assert.equal(net.calls.length, 1, 'the same token: still stopped');
  await restarted.gladys.fake.configUpdated({ ...CONFIG, token: 'x' });
  assert.equal(net.calls.length, 2, 'a new token: asked again');
  await restarted.gladys.fake.configUpdated(CONFIG);
  assert.equal(restarted.gladys.fake.connectionStatus.connected, true);
  assert.deepEqual(net.held(ZONE, 'home/A'), [IPV4_NEW]);
});

test('the test button lifts a stop', async () => {
  const net = fakeNet();
  net.tokens = {};
  const context = await startApp({ net });
  net.tokens = { [TOKEN]: '*' };
  const ack = await context.gladys.fake.action(ACTIONS.TEST_CONNECTION);
  assert.match(
    ack.data.message.en,
    /^Gandi accepted every name:\nhome\.example\.com \(A\): updated/,
  );
  assert.equal(context.gladys.fake.connectionStatus.connected, true);
});

test('a domain the token may not change stops alone; the other names go on', async () => {
  const net = fakeNet();
  net.zones['other.org'] = {};
  net.tokens = { [TOKEN]: [ZONE] };
  // The domain is in no list the token sees: no zone.
  const context = await startApp({
    net,
    config: { ...CONFIG, hostnames: `${HOSTNAME}, nas.other.org` },
  });
  const { app, gladys } = context;
  assert.equal(app.store.record('nas.other.org', 'ipv4').error, 'nozone');
  assert.equal(app.store.record(HOSTNAME, 'ipv4').ip, IPV4);
  assert.match(
    gladys.fake.connectionStatus.message.en,
    /^nas\.other\.org: Domain not on Gandi LiveDNS/,
  );
  const gets = net.of('GET').length;
  net.public.ipv4 = IPV4_NEW;
  await later(context, 5 * MINUTE);
  assert.equal(net.of('GET').length, gets + 1, 'the stopped name is left out');
});

test('a record refused with 403 while the token works is "no right", not a refused token', async () => {
  const net = fakeNet();
  const list = net;
  // The token lists both zones but may only change one of them.
  const fetch = async (url, init) => {
    if (url.includes('/domains/other.org/records/')) {
      list.calls.push({ method: init.method ?? 'GET', path: url });
      return new Response(JSON.stringify({ code: 403, message: 'Access was denied' }), {
        status: 403,
      });
    }
    return net(url, init);
  };
  Object.assign(fetch, net);
  const context = await startApp({
    net: fetch,
    config: { ...CONFIG, hostnames: `nas.other.org, ${HOSTNAME}` },
  });
  assert.equal(context.app.store.record('nas.other.org', 'ipv4').error, 'denied');
  assert.equal(context.app.store.data.account.error, '');
  assert.deepEqual(net.held(ZONE, 'home/A'), [IPV4]);
});

test('a change Gandi refuses (a CNAME on the name) stops that record', async () => {
  const net = fakeNet();
  net.refuse = [`${ZONE}/home/A`];
  const context = await startApp({ net });
  assert.equal(context.app.store.record(HOSTNAME, 'ipv4').error, 'refused');
  const [failed] = events(context.gladys, TRIGGERS.UPDATE_FAILED);
  assert.deepEqual(
    { error: failed.data.error, message: failed.data.message },
    { error: 'refused', message: 'HTTP 409: A CNAME record exists with this name.' },
  );
  await later(context, 5 * MINUTE);
  assert.equal(net.of('PUT').length, 1, 'not written again');
});

test('an HTTP 5xx waits 5 minutes, a rate limit 15; unreachable is asked again next time', async () => {
  const net = fakeNet();
  net.gandi = 'error';
  const context = await startApp({ net });
  assert.equal(context.app.store.record(HOSTNAME, 'ipv4').error, 'server');
  net.gandi = null;
  context.clock.now += MINUTE;
  const ack = await context.gladys.fake.action(ACTIONS.TEST_CONNECTION);
  assert.equal(net.calls.length, 1, 'not even a person may ask within 5 minutes');
  assert.match(ack.data.message.en, /^Gandi failed or limited the requests: next try in 4 min/);
  await later(context, SERVER_RETRY_MS);
  assert.equal(context.app.store.record(HOSTNAME, 'ipv4').error, '');
  assert.deepEqual(net.held(ZONE, 'home/A'), [IPV4]);

  const limited = fakeNet();
  limited.gandi = 'limit';
  const other = await startApp({ net: limited });
  limited.gandi = null;
  await later(other, SERVER_RETRY_MS);
  assert.equal(limited.calls.length, 1);
  await later(other, RATE_RETRY_MS - SERVER_RETRY_MS);
  assert.equal(limited.of('PUT').length, 1);

  const down = fakeNet();
  down.gandi = 'down';
  const third = await startApp({ net: down });
  assert.equal(third.app.store.record(HOSTNAME, 'ipv4').error, 'network');
  down.gandi = null;
  await later(third, 5 * MINUTE);
  assert.equal(third.app.store.record(HOSTNAME, 'ipv4').error, '');
});

test('echo services: the next one when one fails, none means no update', async () => {
  const net = fakeNet();
  net.down = ['https://api.ipify.org'];
  const context = await startApp({ net });
  assert.deepEqual(net.echoes, ['https://api.ipify.org', 'https://ipv4.icanhazip.com']);
  assert.equal(net.of('PUT').length, 1);
  net.public.ipv4 = '';
  const calls = net.calls.length;
  await later(context, 5 * MINUTE);
  assert.equal(net.calls.length, calls, 'Gandi not asked without an address');
  assert.equal(context.app.store.record(HOSTNAME, 'ipv4').error, 'no_ip');
  const [failed] = events(context.gladys, TRIGGERS.UPDATE_FAILED);
  assert.equal(failed.data.error, 'no_ip');
});

test('IPv4 and IPv6: an A and an AAAA record, IPv6 alone too', async () => {
  const { net, gladys } = await startApp({ config: { ...CONFIG, records: 'both', ttl: '3600' } });
  assert.deepEqual(net.held(ZONE, 'home/A'), [IPV4]);
  assert.deepEqual(net.zones[ZONE]['home/AAAA'], { values: [IPV6], ttl: 3600 });
  await createAll(gladys);
  assert.equal(gladys.fake.lastState(`${HOST}:ipv6`), IPV6);
  const only = await startApp({ config: { ...CONFIG, records: 'ipv6' } });
  assert.deepEqual(
    only.net.of('PUT').map((call) => call.path),
    ['/domains/example.com/records/home/AAAA'],
  );
});

test('scene action "update now": outputs, one name, never an event', async () => {
  const context = await startApp({ config: { ...CONFIG, hostnames: `${HOSTNAME}, ${NAS}` } });
  const { gladys, net } = context;
  const before = gladys.fake.sceneEvents.length;
  net.public.ipv4 = IPV4_NEW;
  const outputs = await runScene(gladys, SCENE_ACTIONS.UPDATE_NOW, { host: HOST });
  assert.deepEqual(Object.keys(outputs), OUTPUTS.update_now);
  assert.equal(outputs.updated, 1);
  assert.deepEqual(net.held(ZONE, 'nas/A'), [IPV4], 'only the name asked');
  assert.match(outputs.summary, /^Gandi : 1 mis à jour, 0 déjà à jour, 0 en échec\./);
  assert.equal(gladys.fake.sceneEvents.length, before);
  await assert.rejects(
    runScene(gladys, SCENE_ACTIONS.UPDATE_NOW, { host: `${PREFIX}:host:other.example.com` }),
    /Not a name of the configuration/,
  );
});

test('a public change seen by a scene action still fires at the next check', async () => {
  const context = await startApp();
  context.net.public.ipv4 = IPV4_NEW;
  await runScene(context.gladys, SCENE_ACTIONS.UPDATE_NOW);
  assert.equal(events(context.gladys, TRIGGERS.PUBLIC_IP_CHANGED).length, 0);
  await later(context, 5 * MINUTE);
  assert.equal(events(context.gladys, TRIGGERS.PUBLIC_IP_CHANGED).length, 1);
});

test('scene action "read the public address"', async () => {
  const { gladys, net } = await startApp();
  const outputs = await runScene(gladys, SCENE_ACTIONS.GET_PUBLIC_IP);
  assert.deepEqual(outputs, {
    ipv4: IPV4,
    ipv6: IPV6,
    summary: `Adresse publique : IPv4 ${IPV4}, IPv6 ${IPV6}.`,
  });
  net.public.ipv6 = '';
  const without = await runScene(gladys, SCENE_ACTIONS.GET_PUBLIC_IP);
  assert.equal(without.ipv6, '');
  assert.match(without.summary, /IPv6 inconnue/);
});

test('widget: public address, records, button checking every name', async () => {
  const { gladys, net } = await startApp({ config: { ...CONFIG, records: 'both' } });
  for (const language of ['en', 'fr', 'de', 'es']) {
    const { data } = await gladys.fake.widgetGet(WIDGETS.STATUS, { language });
    assert.deepEqual(validateWidgetContent(data.content), [], language);
  }
  const { data } = await gladys.fake.widgetGet(WIDGETS.STATUS, { language: 'en' });
  const status = data.content.components.find((c) => c.type === 'status');
  assert.deepEqual(
    status.items.map((item) => [item.label, item.value, item.color]),
    [
      ['Public IPv4', IPV4, 'primary'],
      ['Public IPv6', IPV6, 'primary'],
      [`${HOSTNAME} (A)`, 'Up to date', 'success'],
      [`${HOSTNAME} (AAAA)`, 'Up to date', 'success'],
    ],
  );
  const puts = net.of('PUT').length;
  const ack = await gladys.fake.widgetAction(WIDGETS.STATUS, WIDGET_ACTIONS.UPDATE);
  assert.equal(ack.success, true);
  assert.equal(ack.data.message.en, 'Gandi: 0 updated, 2 already right, 0 failed.');
  assert.equal(net.of('PUT').length, puts);
});

test('without a token or a name, or with names that are none: a message', async () => {
  const { gladys, net } = await startApp({ config: { hostnames: HOSTNAME } });
  const { data } = await gladys.fake.widgetGet(WIDGETS.STATUS, { language: 'fr' });
  assert.match(data.content.components[0].text, /Aucun nom pour l’instant/);
  const ack = await gladys.fake.action(ACTIONS.TEST_CONNECTION);
  assert.match(ack.data.message.en, /Enter a Gandi personal access token/);
  assert.equal(gladys.fake.connectionStatus.connected, false);
  assert.equal(net.echoes.length, 0);
  const invalid = await startApp({ config: { ...CONFIG, hostnames: 'bad!name' } });
  assert.equal(invalid.gladys.fake.connectionStatus.connected, false);
  assert.match(invalid.gladys.fake.connectionStatus.message.en, /Not a DNS name: bad!name/);
});

test('test the connection: one line per record', async () => {
  const net = fakeNet();
  net.zones[ZONE]['home/A'] = { values: [IPV4], ttl: 300 };
  const { gladys } = await startApp({ net });
  const ack = await gladys.fake.action(ACTIONS.TEST_CONNECTION);
  assert.equal(ack.data.message.fr, `Gandi a accepté chaque nom :\n${HOSTNAME} (A) : déjà ${IPV4}`);
  await gladys.fake.configUpdated({ ...CONFIG, token: 'wrong' });
  const failed = await gladys.fake.action(ACTIONS.TEST_CONNECTION);
  assert.match(
    failed.data.message.en,
    /Some names failed:\nhome\.example\.com \(A\): Token refused/,
  );
});

test('diagnostic: in the logs, token hidden', async () => {
  const lines = [];
  const gladys = createFakeGladys({ config: CONFIG });
  createApp(gladys, {
    fetch: fakeNet(),
    services: SERVICES,
    storePath: storePath(),
    now: () => NOW,
    timers: false,
    logger: { ...silent, info: (line) => lines.push(line) },
  });
  await gladys.connect();
  const ack = await gladys.fake.action(ACTIONS.DIAGNOSTIC);
  assert.equal(ack.success, true);
  const diagnostic = lines.filter((line) => line.startsWith('Gandi LiveDNS diagnostic')).join('');
  assert.match(diagnostic, new RegExp(`"token":"${TOKEN.length} characters"`));
  assert.doesNotMatch(diagnostic, new RegExp(TOKEN));
  assert.doesNotMatch(diagnostic, /fingerprint/);
});

test('devices: one per name, states republished when created', async () => {
  const { gladys } = await startApp({ config: { ...CONFIG, hostnames: `${HOSTNAME},${NAS}` } });
  const names = gladys.fake.discoveredDevices.map((device) => device.name);
  assert.deepEqual(names, [`${HOSTNAME} (Gandi)`, `${NAS} (Gandi)`]);
  assert.equal(gladys.fake.discoveredDevices[0].should_poll, false);
  assert.equal(gladys.fake.states.length, 0, 'nothing before the device exists');
  await createAll(gladys);
  assert.equal(gladys.fake.lastState(`${HOST}:ipv4`), IPV4);
  assert.equal(gladys.fake.lastState(`${HOST}:status`), 'À jour');
  assert.equal(gladys.fake.lastState(`${HOST}:changes`), 1);
  assert.ok(gladys.fake.widgetRefreshes.includes(WIDGETS.STATUS));
});

test('the store survives a broken file', async () => {
  const path = storePath();
  writeFileSync(path, '{broken');
  const { net, path: kept } = await startApp({ path });
  assert.equal(net.of('PUT').length, 1);
  assert.equal(JSON.parse(readFileSync(kept, 'utf8')).records[`${HOSTNAME}|ipv4`].ip, IPV4);
});
