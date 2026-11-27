// -----------------------------------------------------------------------------
// Configuration of the Gandi LiveDNS integration.
//
// Fields of the config_schema:
//   - `token`       a Gandi personal access token (secret) allowed to manage
//                   the technical configuration (DNS) of the domains;
//   - `hostnames`   the names to keep up to date, separated by commas: full
//                   names in a domain served by LiveDNS (home.example.com),
//                   the domain itself for its apex (example.com), or a
//                   wildcard (*.example.com);
//   - `records`     which addresses follow the public ones: `ipv4` (A),
//                   `ipv6` (AAAA) or `both`;
//   - `ttl`         the TTL written with an address, in seconds;
//   - `interval`    seconds between two checks;
//   - `language`    language of the device names, the status texts and the
//                   scene summaries: `auto` follows the last widget request.
//
// Internal key, outside the config_schema (stored by setConfig):
//   - `last_language`   language of the last widget request.
// -----------------------------------------------------------------------------

import { createHash } from 'node:crypto';
import { isLanguage } from './i18n.js';

// Two requests per name and family at each check, far below the 1 000 a
// minute of Gandi; ten names is more than a home needs.
const MAX_NAMES = 10;
const INTERVALS = [60, 300, 900, 1800];
const DEFAULT_INTERVAL = 300;
// Gandi accepts 300 s to 30 days; a dynamic address wants a short one.
const TTLS = [300, 600, 1800, 3600, 10800];
const DEFAULT_TTL = 300;
const FAMILIES = ['ipv4', 'ipv6'];
const RECORDS = { ipv4: ['ipv4'], ipv6: ['ipv6'], both: ['ipv4', 'ipv6'] };
const DEFAULT_RECORDS = 'ipv4';
const AUTO_LANGUAGE = 'auto';
const INTERNAL_KEYS = { language: 'last_language' };
// A DNS name of two labels at least, the first one may be a wildcard.
const HOSTNAME =
  /^(?=.{4,253}$)(?:\*\.)?(?:[a-z0-9_](?:[a-z0-9_-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

const readString = (raw) => (typeof raw === 'string' ? raw.trim() : '');

/**
 * @description Read a value among allowed numbers.
 * @param {unknown} raw - The raw value ("300", 300).
 * @param {number[]} allowed - The allowed values.
 * @param {number} fallback - The default.
 * @returns {number} The value.
 */
function readChoice(raw, allowed, fallback) {
  if (raw === undefined || raw === null || raw === '') {
    return fallback;
  }
  const value = Number(raw);
  return allowed.includes(value) ? value : fallback;
}

/**
 * @description A name as LiveDNS knows it, from what a user may paste.
 * @param {unknown} raw - The typed name.
 * @returns {string} The lowercase name, '' when it cannot be one.
 * @example
 * readName(' https://Home.Example.com./ '); // -> 'home.example.com'
 */
function readName(raw) {
  const value = readString(raw)
    .toLowerCase()
    .replace(/^[a-z]+:\/\//, '')
    .replace(/[/?#].*$/, '')
    .replace(/\.$/, '');
  return HOSTNAME.test(value) ? value : '';
}

/**
 * @description The names of the setting, in order, without doubles.
 * @param {unknown} raw - "home.example.com, nas.example.com".
 * @returns {{ names: string[], invalid: string[] }} The valid names
 * (MAX_NAMES at most) and the entries that are not names.
 */
function readNames(raw) {
  const names = [];
  const invalid = [];
  for (const entry of readString(raw)
    .split(/[,;\s]+/)
    .filter(Boolean)) {
    const name = readName(entry);
    if (!name) {
      invalid.push(entry.slice(0, 60));
    } else if (!names.includes(name) && names.length < MAX_NAMES) {
      names.push(name);
    }
  }
  return { names, invalid };
}

/**
 * @description Normalize the raw config object from the host API.
 * @param {object} [rawConfig] - The raw config values.
 * @returns {object} `{ token, hosts: [{ hostname, families }], invalid, ttl,
 * interval, language, fingerprint }`, no host without a token. `fingerprint`
 * changes whenever what is sent to Gandi changes (never stored: it derives
 * from the token).
 * @example
 * normalizeConfig({ token: 'x', hostnames: 'home.example.com' });
 */
function normalizeConfig(rawConfig = {}) {
  const config = rawConfig ?? {};
  const token = readString(config.token);
  const families = RECORDS[readString(config.records)] ?? RECORDS[DEFAULT_RECORDS];
  const { names, invalid } = readNames(config.hostnames);
  const hosts = token ? names.map((hostname) => ({ hostname, families })) : [];
  const ttl = readChoice(config.ttl, TTLS, DEFAULT_TTL);
  const fingerprint = createHash('sha256')
    .update(JSON.stringify([token, families, ttl, names]))
    .digest('hex');
  return {
    token,
    hosts,
    invalid,
    ttl,
    interval: readChoice(config.interval, INTERVALS, DEFAULT_INTERVAL),
    language: isLanguage(config.language) ? config.language : AUTO_LANGUAGE,
    fingerprint,
  };
}

/**
 * @description Read the stored language of the last request.
 * @param {object} [rawConfig] - The raw config values.
 * @param {string} fallback - The language to keep when nothing valid is stored.
 * @returns {string} The language.
 * @example
 * readLanguage({ last_language: 'fr' }, 'en'); // -> 'fr'
 */
function readLanguage(rawConfig, fallback) {
  const language = (rawConfig ?? {})[INTERNAL_KEYS.language];
  return typeof language === 'string' && /^[a-z]{2}$/.test(language) ? language : fallback;
}

export {
  MAX_NAMES,
  INTERVALS,
  DEFAULT_INTERVAL,
  TTLS,
  DEFAULT_TTL,
  FAMILIES,
  RECORDS,
  DEFAULT_RECORDS,
  AUTO_LANGUAGE,
  INTERNAL_KEYS,
  readName,
  readNames,
  normalizeConfig,
  readLanguage,
};
