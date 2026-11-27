// -----------------------------------------------------------------------------
// Texts of the integration, in English, French, German and Spanish (English
// fallback).
//
// The manifest carries its own labels; these are the texts the code writes at
// runtime: device and feature names, statuses, the widget, scene summaries,
// messages of the Configuration screen. Vocabulary of the Gladys interface
// (appareil / Gerät / dispositivo, scène / Szene / escena) and of Gandi
// (jeton d’accès personnel / persönliches Zugriffstoken / token de acceso
// personal, LiveDNS, zone).
// Statuses are widget values too: 40 characters at most.
// -----------------------------------------------------------------------------

const LANGUAGES = ['en', 'fr', 'de', 'es'];

const TEXTS = {
  // devices
  hostDeviceName: {
    en: '{hostname} (Gandi)',
    fr: '{hostname} (Gandi)',
    de: '{hostname} (Gandi)',
    es: '{hostname} (Gandi)',
  },
  featureIpv4: {
    en: 'IPv4 address (A record)',
    fr: 'Adresse IPv4 (enregistrement A)',
    de: 'IPv4-Adresse (A-Eintrag)',
    es: 'Dirección IPv4 (registro A)',
  },
  featureIpv6: {
    en: 'IPv6 address (AAAA record)',
    fr: 'Adresse IPv6 (enregistrement AAAA)',
    de: 'IPv6-Adresse (AAAA-Eintrag)',
    es: 'Dirección IPv6 (registro AAAA)',
  },
  featureStatus: {
    en: 'Gandi status',
    fr: 'État Gandi',
    de: 'Gandi-Status',
    es: 'Estado de Gandi',
  },
  featureChanges: {
    en: 'Address changes',
    fr: 'Changements d’adresse',
    de: 'Adressänderungen',
    es: 'Cambios de dirección',
  },

  // statuses of a record (widget values: 40 characters at most)
  status_ok: { en: 'Up to date', fr: 'À jour', de: 'Aktuell', es: 'Actualizado' },
  status_pending: {
    en: 'Waiting for the first check',
    fr: 'En attente de la première vérification',
    de: 'Wartet auf die erste Prüfung',
    es: 'Esperando la primera comprobación',
  },
  status_auth: {
    en: 'Token refused (expired?)',
    fr: 'Jeton refusé (expiré ?)',
    de: 'Token abgelehnt (abgelaufen?)',
    es: 'Token rechazado (¿caducado?)',
  },
  status_denied: {
    en: 'No right on this domain',
    fr: 'Aucun droit sur ce domaine',
    de: 'Keine Rechte für diese Domain',
    es: 'Sin permisos en este dominio',
  },
  status_nozone: {
    en: 'Domain not on Gandi LiveDNS',
    fr: 'Domaine absent de Gandi LiveDNS',
    de: 'Domain nicht bei Gandi LiveDNS',
    es: 'Dominio ausente de Gandi LiveDNS',
  },
  status_refused: {
    en: 'Change refused by Gandi',
    fr: 'Modification refusée par Gandi',
    de: 'Änderung von Gandi abgelehnt',
    es: 'Cambio rechazado por Gandi',
  },
  status_server: {
    en: 'Gandi error, retrying shortly',
    fr: 'Erreur Gandi, nouvel essai bientôt',
    de: 'Gandi-Fehler, bald neuer Versuch',
    es: 'Error de Gandi, reintento en breve',
  },
  status_network: {
    en: 'Gandi unreachable, retrying',
    fr: 'Gandi injoignable, nouvel essai',
    de: 'Gandi nicht erreichbar, neuer Versuch',
    es: 'Gandi inaccesible, reintentando',
  },
  status_no_ip: {
    en: 'Public address unknown',
    fr: 'Adresse publique inconnue',
    de: 'Öffentliche Adresse unbekannt',
    es: 'Dirección pública desconocida',
  },

  // short statuses of the widget rows (beside a long name: 16 characters at most)
  short_ok: { en: 'Up to date', fr: 'À jour', de: 'Aktuell', es: 'Al día' },
  short_pending: { en: 'Waiting', fr: 'En attente', de: 'Wartet', es: 'En espera' },
  short_auth: {
    en: 'Token refused',
    fr: 'Jeton refusé',
    de: 'Token abgelehnt',
    es: 'Token rechazado',
  },
  short_denied: { en: 'No right', fr: 'Sans droit', de: 'Keine Rechte', es: 'Sin permisos' },
  short_nozone: { en: 'No zone', fr: 'Sans zone', de: 'Keine Zone', es: 'Sin zona' },
  short_refused: { en: 'Refused', fr: 'Refusé', de: 'Abgelehnt', es: 'Rechazado' },
  short_server: { en: 'Gandi error', fr: 'Erreur Gandi', de: 'Gandi-Fehler', es: 'Error Gandi' },
  short_network: { en: 'Unreachable', fr: 'Injoignable', de: 'Unerreichbar', es: 'Inaccesible' },
  short_no_ip: { en: 'No address', fr: 'Sans adresse', de: 'Keine Adresse', es: 'Sin dirección' },

  // connection status
  statusNoHost: {
    en: 'Enter a Gandi personal access token and at least one name in the configuration.',
    fr: 'Saisissez un jeton d’accès personnel Gandi et au moins un nom dans la configuration.',
    de: 'Gib in der Konfiguration ein persönliches Gandi-Zugriffstoken und mindestens einen Namen ein.',
    es: 'Introduce un token de acceso personal de Gandi y al menos un nombre en la configuración.',
  },
  statusInvalid: {
    en: 'Not a DNS name: {names}.',
    fr: 'Pas un nom DNS : {names}.',
    de: 'Kein DNS-Name: {names}.',
    es: 'No es un nombre DNS: {names}.',
  },
  statusError: {
    en: '{hostname}: {error}.',
    fr: '{hostname} : {error}.',
    de: '{hostname}: {error}.',
    es: '{hostname}: {error}.',
  },
  statusStopped: {
    en: '{error}. Updates stopped until you change the settings or press "Test the connection".',
    fr: '{error}. Mises à jour arrêtées jusqu’à un changement de configuration ou « Tester la connexion ».',
    de: '{error}. Updates gestoppt, bis du die Konfiguration änderst oder „Verbindung testen“ drückst.',
    es: '{error}. Actualizaciones detenidas hasta que cambies la configuración o pulses «Probar la conexión».',
  },
  statusConnected: {
    en: '{count} name(s) up to date, public address {ip}, checked every {minutes} min.',
    fr: '{count} nom(s) à jour, adresse publique {ip}, vérifiée toutes les {minutes} min.',
    de: '{count} Name(n) aktuell, öffentliche Adresse {ip}, Prüfung alle {minutes} Min.',
    es: '{count} nombre(s) al día, dirección pública {ip}, comprobada cada {minutes} min.',
  },

  // widget
  widgetHeading: {
    en: 'Public address',
    fr: 'Adresse publique',
    de: 'Öffentliche Adresse',
    es: 'Dirección pública',
  },
  widgetNoHost: {
    en: 'No name yet: enter your Gandi token and names in the configuration of the integration.',
    fr: 'Aucun nom pour l’instant : saisissez votre jeton Gandi et vos noms dans la configuration de l’intégration.',
    de: 'Noch kein Name: Gib dein Gandi-Token und deine Namen in der Konfiguration der Integration ein.',
    es: 'Aún no hay ningún nombre: introduce tu token de Gandi y tus nombres en la configuración de la integración.',
  },
  rowPublicIpv4: {
    en: 'Public IPv4',
    fr: 'IPv4 publique',
    de: 'Öffentliche IPv4',
    es: 'IPv4 pública',
  },
  rowPublicIpv6: {
    en: 'Public IPv6',
    fr: 'IPv6 publique',
    de: 'Öffentliche IPv6',
    es: 'IPv6 pública',
  },
  valueUnknown: { en: 'unknown', fr: 'inconnue', de: 'unbekannt', es: 'desconocida' },
  buttonUpdate: {
    en: 'Update now',
    fr: 'Mettre à jour',
    de: 'Jetzt aktualisieren',
    es: 'Actualizar ahora',
  },
  checkedAt: {
    en: 'Checked at {time} · Gandi',
    fr: 'Vérifié à {time} · Gandi',
    de: 'Geprüft um {time} · Gandi',
    es: 'Comprobado a las {time} · Gandi',
  },
  notChecked: {
    en: 'Not checked yet · Gandi',
    fr: 'Pas encore vérifié · Gandi',
    de: 'Noch nicht geprüft · Gandi',
    es: 'Aún sin comprobar · Gandi',
  },
  toastChecked: {
    en: 'Gandi: {updated} updated, {unchanged} already right, {failed} failed.',
    fr: 'Gandi : {updated} mis à jour, {unchanged} déjà à jour, {failed} en échec.',
    de: 'Gandi: {updated} aktualisiert, {unchanged} schon aktuell, {failed} fehlgeschlagen.',
    es: 'Gandi: {updated} actualizados, {unchanged} ya al día, {failed} con error.',
  },

  // scene summaries and configuration actions
  resultLine: {
    en: '{record}: {state}',
    fr: '{record} : {state}',
    de: '{record}: {state}',
    es: '{record}: {state}',
  },
  lineUpdated: {
    en: 'updated to {ip}',
    fr: 'mis à jour vers {ip}',
    de: 'aktualisiert auf {ip}',
    es: 'actualizado a {ip}',
  },
  lineUnchanged: {
    en: 'already {ip}',
    fr: 'déjà {ip}',
    de: 'bereits {ip}',
    es: 'ya {ip}',
  },
  summaryCheck: {
    en: 'Gandi: {updated} updated, {unchanged} already right, {failed} failed.\n{lines}',
    fr: 'Gandi : {updated} mis à jour, {unchanged} déjà à jour, {failed} en échec.\n{lines}',
    de: 'Gandi: {updated} aktualisiert, {unchanged} schon aktuell, {failed} fehlgeschlagen.\n{lines}',
    es: 'Gandi: {updated} actualizados, {unchanged} ya al día, {failed} con error.\n{lines}',
  },
  summaryPublic: {
    en: 'Public address: IPv4 {ipv4}, IPv6 {ipv6}.',
    fr: 'Adresse publique : IPv4 {ipv4}, IPv6 {ipv6}.',
    de: 'Öffentliche Adresse: IPv4 {ipv4}, IPv6 {ipv6}.',
    es: 'Dirección pública: IPv4 {ipv4}, IPv6 {ipv6}.',
  },
  testOk: {
    en: 'Gandi accepted every name:\n{lines}',
    fr: 'Gandi a accepté chaque nom :\n{lines}',
    de: 'Gandi hat jeden Namen angenommen:\n{lines}',
    es: 'Gandi aceptó cada nombre:\n{lines}',
  },
  testFailed: {
    en: 'Some names failed:\n{lines}',
    fr: 'Certains noms ont échoué :\n{lines}',
    de: 'Einige Namen sind fehlgeschlagen:\n{lines}',
    es: 'Algunos nombres han fallado:\n{lines}',
  },
  testWait: {
    en: 'Gandi failed or limited the requests: next try in {minutes} min.\n{lines}',
    fr: 'Gandi a échoué ou limité les requêtes : prochain essai dans {minutes} min.\n{lines}',
    de: 'Gandi ist ausgefallen oder hat die Anfragen begrenzt: nächster Versuch in {minutes} Min.\n{lines}',
    es: 'Gandi falló o limitó las peticiones: próximo intento en {minutes} min.\n{lines}',
  },
  diagnosticDone: {
    en: 'Diagnostic written in the logs of the integration ({count} line(s) "Gandi LiveDNS diagnostic"), token hidden.',
    fr: 'Diagnostic écrit dans les journaux de l’intégration ({count} ligne(s) « Gandi LiveDNS diagnostic »), jeton masqué.',
    de: 'Diagnose in die Protokolle der Integration geschrieben ({count} Zeile(n) „Gandi LiveDNS diagnostic“), Token verborgen.',
    es: 'Diagnóstico escrito en los registros de la integración ({count} línea(s) «Gandi LiveDNS diagnostic»), token oculto.',
  },
};

/**
 * @description Whether a value is a supported language.
 * @param {unknown} value - The value.
 * @returns {boolean} True for en, fr, de, es.
 */
function isLanguage(value) {
  return LANGUAGES.includes(value);
}

/**
 * @description A text in a language, its placeholders filled.
 * @param {string} key - A TEXTS key.
 * @param {string} language - The language (English when unknown).
 * @param {object} [values] - The placeholder values.
 * @returns {string} The text.
 * @example
 * t('status_ok', 'fr'); // -> 'À jour'
 */
function t(key, language, values = {}) {
  const entry = TEXTS[key];
  if (!entry) {
    return key;
  }
  const template = entry[isLanguage(language) ? language : 'en'] ?? entry.en;
  return template.replace(/\{(\w+)\}/g, (whole, name) =>
    values[name] === undefined || values[name] === null ? '' : String(values[name]),
  );
}

/**
 * @description A text in the four languages.
 * @param {string} key - A TEXTS key.
 * @param {object|Function} [values] - The values, or `(language) => values`.
 * @returns {object} `{ en, fr, de, es }`.
 */
function all(key, values = {}) {
  return Object.fromEntries(
    LANGUAGES.map((language) => [
      language,
      t(key, language, typeof values === 'function' ? values(language) : values),
    ]),
  );
}

export { LANGUAGES, TEXTS, isLanguage, t, all };
