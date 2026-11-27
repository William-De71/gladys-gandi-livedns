# Gladys Gandi LiveDNS

[English](README.md) · **Français** · [Deutsch](README.de.md) · [Español](README.es.md)

[![Licence : Apache-2.0](https://img.shields.io/badge/licence-Apache--2.0-blue.svg)](LICENSE)
[![Dernière version](https://img.shields.io/github/v/release/William-De71/gladys-gandi-livedns?sort=semver)](https://github.com/William-De71/gladys-gandi-livedns/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/William-De71/gladys-gandi-livedns/release.yml?branch=main&label=CI)](https://github.com/William-De71/gladys-gandi-livedns/actions/workflows/release.yml)
[![Gladys](https://img.shields.io/badge/Gladys-%E2%89%A5%205.3.0-2f6fb5)](https://gladysassistant.com)

![Gandi LiveDNS pour Gladys Assistant](cover.jpg)

Intégration externe de [Gladys Assistant](https://gladysassistant.com) pour le **DNS dynamique avec [Gandi LiveDNS](https://www.gandi.net)** : Gladys garde des noms de vos propres domaines (`maison.exemple.fr`) pointés vers l’adresse IPv4 / IPv6 publique de votre maison, par l’API LiveDNS officielle et un jeton d’accès personnel. Chaque nom devient un appareil, et des scènes peuvent réagir quand l’adresse publique change ou qu’une mise à jour échoue.

Documentation utilisateur : [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

> Intégration communautaire, sans lien avec Gandi ni approuvée par Gandi.

## Fonctionnalités

- **Jusqu’à dix noms** dans un seul champ : noms complets, racine d’un domaine (`exemple.fr`) ou joker (`*.exemple.fr`), dans tout domaine du jeton servi par LiveDNS ; IPv4 (A), IPv6 (AAAA) ou les deux ; un TTL de 5 minutes à 3 heures.
- **Un appareil par nom** : adresses IPv4 et IPv6 que contient Gandi, état en clair, nombre de changements d’adresse.
- **3 déclencheurs de scène** : adresse publique changée, enregistrement mis à jour, échec de mise à jour (une fois par erreur).
- **2 actions de scène** : mettre à jour (un nom ou tous), lire l’adresse publique.
- **1 widget de tableau de bord** : l’adresse publique et chaque nom avec son état, et un bouton **Mettre à jour**.
- **Boutons de configuration** : tester la connexion (chaque nom envoyé tout de suite), diagnostic.
- Chaque enregistrement est lu chez Gandi et n’est écrit que s’il ne contient pas l’adresse publique : un enregistrement absent est créé, un enregistrement modifié ailleurs est remis en place. Un jeton ou un nom refusé arrête les mises à jour jusqu’à un changement de configuration (même après un redémarrage) ; rien n’est envoyé pendant 5 minutes après une panne Gandi, 15 après une limitation. Quatre langues (anglais, français, allemand, espagnol).

![Le widget Gandi LiveDNS, chaque enregistrement à jour, puis un domaine que le jeton ne peut pas modifier (illustration générée, pas une capture d’écran)](docs/assets/widgets.fr.png)

## Fonctionnement

![Architecture (illustration)](docs/assets/architecture.svg)

```mermaid
flowchart LR
  G[Gladys Assistant] <-->|REST /api/integration/v1/* + WebSocket| I[conteneur gladys-gandi-livedns]
  I -->|HTTPS| E[Services d’écho<br/>ipify, icanhazip, ident.me]
  I -->|HTTPS, jeton Bearer| O[api.gandi.net<br/>/v5/livedns]
  I --- D[(/data<br/>enregistrements, arrêts)]
```

À chaque vérification (toutes les 5 minutes par défaut), l’intégration lit l’adresse publique sur des services d’écho (le suivant si l’un échoue). Elle liste les zones que le jeton atteint (`GET /v5/livedns/domains`, de nouveau toutes les heures ou quand un nom n’a pas encore de zone), prend pour chaque nom la plus longue zone par laquelle il se termine, et lit son enregistrement (`GET /v5/livedns/domains/{zone}/records/{nom}/{A|AAAA}`, `@` pour la racine). Seul un enregistrement qui ne contient pas l’adresse publique seule est écrit (`PUT` avec `rrset_values` et `rrset_ttl`), ce qui crée aussi un enregistrement absent. Cela fait au plus deux requêtes par nom et par famille, très loin des 1 000 par minute que permet Gandi. Gandi répond 403 aussi bien à un mauvais jeton qu’à un jeton sans droit sur un domaine : l’intégration relit la liste des zones pour les distinguer.

```mermaid
sequenceDiagram
  participant U as Utilisateur
  participant G as Gladys
  participant I as Intégration
  participant E as Service d’écho
  participant O as Gandi LiveDNS
  I->>G: appareils découverts (un par nom)
  U->>G: crée « maison.exemple.fr (Gandi) »
  G->>I: device-created
  loop toutes les 5 minutes (1 à 30 min)
    I->>E: adresse publique ?
    E-->>I: 198.51.100.23
    I->>O: GET records/maison/A (jeton Bearer)
    O-->>I: rrset_values
    alt pas l’adresse publique
      I->>O: PUT records/maison/A
      O-->>I: 201
      I->>G: états changés, événements de scène
    end
  end
  G->>I: widget-get / action de scène
  I-->>G: contenu / sorties
```

### Transport

Cloud uniquement (`"transports": ["cloud"]`) : le catalogue affiche le badge cloud, et il n’y a pas de bouton « préférer la connexion locale ». L’intégration contacte les services d’écho `api.ipify.org`, `ipv4.icanhazip.com`, `v4.ident.me` (et leurs jumeaux IPv6 quand l’IPv6 est suivie), qui ne voient que l’adresse de votre maison, et `api.gandi.net` avec votre jeton. Le jeton reste dans Gladys et dans le conteneur ; le bouton **Diagnostic** n’en montre que la longueur.

## Appareils et fonctionnalités

| Appareil        | Fonctionnalité                     | Catégorie / type           | Plage          |
| --------------- | ---------------------------------- | -------------------------- | -------------- |
| `<nom>` (Gandi) | Adresse IPv4 (enregistrement A)    | `text` / text              | —              |
| `<nom>` (Gandi) | Adresse IPv6 (enregistrement AAAA) | `text` / text              | —              |
| `<nom>` (Gandi) | État Gandi                         | `text` / text              | —              |
| `<nom>` (Gandi) | Changements d’adresse              | `counter-sensor` / integer | 0 – 10 000 000 |

Identifiant externe : `host:<nom>`, le nom complet en minuscules, quelle que soit sa place dans la liste. Les fonctionnalités IPv4 / IPv6 n’existent que si cette famille est suivie. `should_poll` vaut false : l’intégration vérifie avec son propre minuteur.

## Déclencheurs, actions de scène et widgets

| Type        | Clé                 | Usage                                                                                             |
| ----------- | ------------------- | ------------------------------------------------------------------------------------------------- |
| Déclencheur | `public_ip_changed` | L’adresse publique a changé ; filtre : IPv4 / IPv6.                                               |
| Déclencheur | `record_updated`    | Un enregistrement a été écrit avec une nouvelle adresse ; filtres : appareil du nom, IPv4 / IPv6. |
| Déclencheur | `update_failed`     | Un nom n’a pas pu être mis à jour, une fois par erreur ; filtres : appareil du nom, erreur.       |
| Action      | `update_now`        | Vérifier et mettre à jour ; un nom ou tous.                                                       |
| Action      | `get_public_ip`     | L’IPv4 et l’IPv6 publiques, et une phrase.                                                        |
| Widget      | `status`            | Adresse publique, chaque nom avec son état, **Mettre à jour**.                                    |

Les variables des déclencheurs donnent le nom, le type d’adresse, la nouvelle et l’ancienne adresse, et pour un échec le code et le message d’erreur. La première vérification sert de référence : l’adresse publique vue à l’installation ne déclenche rien, et un redémarrage ne déclenche jamais deux fois le même changement. Une action de scène ne lance jamais de déclencheur (pas de boucle) et ne lève jamais un arrêt ; un changement qu’elle a vu se déclenche à la vérification suivante.

Exemples :

- « Adresse publique changée » → envoyer « Nouvelle adresse : {{triggerEvent.data.ip}} » sur votre téléphone.
- « Échec de mise à jour », erreur « jeton refusé » → vous rappeler de renouveler le jeton.
- Chaque matin → « lire l’adresse publique » → l’écrire dans un message.

## Prérequis

- Gladys Assistant **5.3.0** ou plus récent (widgets, déclencheurs et actions de scène des intégrations externes, mots-clés du catalogue de Gladys 5.3). Les instances plus anciennes ne peuvent pas installer l’intégration.
- Un domaine chez Gandi qui utilise les serveurs de noms **LiveDNS**, et un **jeton d’accès personnel** limité à ce domaine avec la permission de gérer la configuration technique des domaines. Les jetons expirent : renouvelez-le avant sa date de fin.

## Installation

- **Depuis le store** de Gladys (Intégrations → Intégrations externes), en un clic, une fois indexée.
- **Depuis l’URL du dépôt** : `https://github.com/William-De71/gladys-gandi-livedns`.
- **Mode développeur** : construisez l’image localement (`docker build -t gladys-gandi-livedns .`) et installez-la depuis Gladys.

## Configuration

| Champ                           | Description                                                                                |
| ------------------------------- | ------------------------------------------------------------------------------------------ |
| Jeton d’accès personnel         | Le jeton Gandi (secret).                                                                   |
| Noms                            | Séparés par des virgules, dix au plus : `maison.exemple.fr`, `exemple.fr`, `*.exemple.fr`. |
| Enregistrements à mettre à jour | IPv4 (A, par défaut), IPv6 (AAAA), ou les deux.                                            |
| TTL des enregistrements         | 5 minutes (par défaut), 10 ou 30 minutes, 1 ou 3 heures.                                   |
| Vérification                    | Toutes les minutes, 5 minutes (par défaut), 15 ou 30 minutes.                              |
| Langue des textes               | Noms d’appareils, état et résumés de scène. Automatique suit le tableau de bord.           |

Boutons : **Tester la connexion** (lit tout de suite chaque enregistrement chez Gandi, écrit ceux qui doivent changer, lève un arrêt, et affiche le résultat par enregistrement) et **Diagnostic** (écrit la configuration, les adresses publiques, les zones, les enregistrements et les dernières erreurs dans l’onglet Journaux, jeton masqué).

L’intégration gère seule les enregistrements de ces noms : leurs anciennes valeurs sont remplacées par la seule adresse publique.

## Utilisation

1. Créez un jeton d’accès personnel sur le site Gandi, saisissez-le avec vos noms, enregistrez et appuyez sur **Tester la connexion**.
2. Dans l’onglet **Découverte**, créez l’appareil de chaque nom.
3. Ajoutez le widget **Gandi LiveDNS** à un tableau de bord, et construisez des scènes avec les déclencheurs et actions ci-dessus.

## Développement

```bash
npm install
npm test                       # node --test, ne touche jamais le réseau
npm run lint && npm run format:check
npx github:GladysAssistant/integration-store . --skip-image-check
scripts/build-cover.sh         # cover.jpg depuis docs/assets/cover.svg
docs/illustrations/render.sh   # docs/assets/widgets.<lang>.png
node .github/scripts/release.mjs next
```

En local, le SDK lit `GLADYS_HOST_API_URL`, `GLADYS_INTEGRATION_TOKEN` et `GLADYS_INTEGRATION_SELECTOR` ; `DEBUG=gladys-integration-sdk` affiche les journaux du SDK et vérifie chaque contenu de widget. Les tests utilisent un faux réseau qui répond comme l’API LiveDNS (401 sans jeton, 403 pour un mauvais jeton, 404 pour un enregistrement absent, 201 pour un PUT, 409, 429, 5xx). Les règles du projet sont dans [CLAUDE.md](CLAUDE.md).

## Processus de release

![Pipeline de release (illustration)](docs/assets/release-pipeline.svg)

Chaque fusion sur `main` lance la CI, puis calcule la version à partir des [Conventional Commits](https://www.conventionalcommits.org/) depuis le dernier tag : `feat` → mineure, `fix` / `perf` → correctif, `!` ou `BREAKING CHANGE` → majeure (une mineure sous 1.0.0) ; `docs`, `chore`, `ci`, `test`, `style`, `refactor`, `build` seuls ne publient rien. La section du changelog est générée, le tag poussé, l’image multi-architecture construite, puis `main` reçoit le commit de release, la GitHub Release est créée et un dernier job vérifie l’image publique, le validateur du store et le topic.

- Le titre de la pull request devient le commit squash, puis la ligne du changelog : écrivez-le en anglais, pour l’utilisateur (`pr-title.yml` le vérifie). Ne modifiez jamais `CHANGELOG.md` à la main.
- La 1.0.0 est une décision : Actions → Release → Run workflow avec `release-as: 1.0.0`. `dry-run` affiche la version et les notes sans rien publier.
- **Branche protégée** : des rulesets imposent une pull request sur `main` et verrouillent les tags `v*` ; seuls le mainteneur et les deploy keys passent. La release pousse avec la deploy key de l’environnement `release` (secret `RELEASE_DEPLOY_KEY`, `main` seulement) : un run lancé depuis une autre branche ne l’obtient jamais. `build.yml` et `github-release.yml` ne démarrent pas sur un tag : la release les appelle, ou lancez-les à la main (Actions → Run workflow, avec `version` pour l’image) pour terminer une release.
- Après la première release, rendez public le package `ghcr.io` (Package settings → Change visibility), sinon Gladys ne peut pas le télécharger.

## Dépannage

Voir [docs/fr.md](docs/fr.md#dépannage). Signalez un problème avec les versions de Gladys et de l’intégration, le nom et le type d’adresse concernés, et les lignes du bouton **Diagnostic**, jamais votre jeton.

## Contribuer

Issues et pull requests bienvenues. Lancez `npm run format:check && npm run lint && npm test` avant d’ouvrir une pull request, et gardez inchangés tous les identifiants externes et clés enregistrées (voir [CLAUDE.md](CLAUDE.md)).

## Sécurité

Voir [SECURITY.md](SECURITY.md) : signalez les vulnérabilités en privé. Le jeton est un champ `secret` : jamais écrit dans les journaux, jamais envoyé ailleurs qu’à `api.gandi.net`, jamais écrit dans `/data`. L’intégration tourne en lecture seule, avec un utilisateur non root, dans son conteneur.

## Captures à venir

Les images ci-dessus sont des illustrations, pas des captures d’écran. Les vraies captures iront dans `docs/assets/screenshots/` (PNG, 1280 × 800) : `configuration.png`, `discovery.png`, `device.png`, `scene.png`.

## Licence

[Licence Apache 2.0](LICENSE), voir aussi [NOTICE](NOTICE). Les enregistrements sont lus et écrits par l’[API LiveDNS de Gandi](https://api.gandi.net/docs/livedns/) ; l’adresse publique est lue sur [ipify](https://www.ipify.org), [icanhazip](https://icanhazip.com) et [ident.me](https://ident.me). Gandi est une marque de Gandi SAS. Merci à la documentation et au SDK de Gladys.
