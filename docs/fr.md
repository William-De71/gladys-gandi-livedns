# Gandi LiveDNS

## Présentation

Cette intégration fait de Gladys le **client de DNS dynamique** de vos domaines chez **Gandi**. Votre fournisseur d’accès peut changer à tout moment l’adresse publique de votre maison ; avec cette intégration, un nom de votre propre domaine (`maison.exemple.fr`) pointe toujours vers elle, pour joindre votre maison, un NAS ou un VPN par son nom. Gladys vérifie toutes les 5 minutes par défaut et n’écrit un enregistrement que s’il ne contient pas l’adresse publique.

Jusqu’à **dix noms** : noms complets, **racine** d’un domaine (`exemple.fr`) ou **joker** (`*.exemple.fr`), qui suivent l’adresse **IPv4** (enregistrement A), l’adresse **IPv6** (enregistrement AAAA) ou les deux. Chaque nom devient un appareil avec ses adresses, son état et le nombre de changements ; des scènes peuvent réagir quand l’adresse publique change ou qu’une mise à jour échoue, et un widget de tableau de bord montre tout d’un coup d’œil.

Elle utilise l’**API LiveDNS** officielle de Gandi avec un **jeton d’accès personnel**. À chaque vérification, elle lit l’enregistrement chez Gandi : un enregistrement absent est créé, un enregistrement modifié ailleurs est remis en place. C’est une intégration **cloud** : l’adresse publique est lue sur des services d’écho (ipify, icanhazip, ident.me), et les enregistrements sont lus et écrits sur `api.gandi.net`.

## Prérequis

- Gladys Assistant 5.3.0 ou plus récent.
- Un domaine chez Gandi qui utilise les serveurs de noms **LiveDNS** (le réglage par défaut chez Gandi : domaine → **Enregistrements DNS** affiche les enregistrements).
- Un **jeton d’accès personnel** (site Gandi → votre compte → **Options d’authentification** → **Jetons d’accès personnels** → **Créer un jeton**) : choisissez l’organisation du domaine, limitez-le au domaine et cochez la permission de **gérer la configuration technique des domaines**. Copiez le jeton : il n’est affiché qu’une fois. Les jetons expirent : notez la date de fin et renouvelez-le avant.
- Pour l’IPv6, une connexion IPv6 jusqu’au Docker de Gladys.

## Configuration

| Champ                           | À saisir                                                                                            |
| ------------------------------- | --------------------------------------------------------------------------------------------------- |
| Jeton d’accès personnel         | Le jeton créé sur le site Gandi.                                                                    |
| Noms                            | Séparés par des virgules, dix au plus : `maison.exemple.fr`, `exemple.fr` (racine), `*.exemple.fr`. |
| Enregistrements à mettre à jour | IPv4 (A, par défaut), IPv6 (AAAA), ou les deux.                                                     |
| TTL des enregistrements         | De 5 minutes (par défaut) à 3 heures : durée pendant laquelle les résolveurs gardent l’adresse.     |
| Vérification                    | Toutes les minutes, 5 minutes (par défaut), 15 ou 30 minutes.                                       |
| Langue des textes               | Noms des appareils, état et résumés des scènes. Automatique suit votre tableau de bord.             |

Appuyez sur **Tester la connexion** : chaque enregistrement est lu chez Gandi (et écrit s’il le faut), et la réponse indique, par enregistrement, « déjà 203.0.113.7 », la nouvelle adresse, ou l’erreur. **Diagnostic** écrit ce que sait l’intégration dans l’onglet Journaux, jeton masqué.

L’intégration gère seule les enregistrements de ces noms : leurs anciennes valeurs sont remplacées par la seule adresse publique. Ne listez pas un nom qui porte volontairement d’autres adresses (répartition de charge, serveur ailleurs).

## Utilisation

### Appareils

Dans **Découvrir**, créez un appareil par nom :

| Fonctionnalité                     | Contenu                                                                                |
| ---------------------------------- | -------------------------------------------------------------------------------------- |
| Adresse IPv4 (enregistrement A)    | L’adresse que contient l’enregistrement A chez Gandi.                                  |
| Adresse IPv6 (enregistrement AAAA) | La même pour l’IPv6, quand elle est suivie.                                            |
| État Gandi                         | « À jour », « En attente de la première vérification » ou la dernière erreur, en mots. |
| Changements d’adresse              | Le nombre de mises à jour écrites ; son historique montre quand elles ont eu lieu.     |

### Widget de tableau de bord

**Gandi LiveDNS** affiche l’IPv4 publique (et l’IPv6), puis chaque enregistrement avec son état, l’heure de la dernière vérification et un bouton **Mettre à jour**.

![Le widget Gandi LiveDNS, chaque enregistrement à jour, puis un domaine que le jeton ne peut pas modifier (illustration générée, pas une capture d’écran)](https://raw.githubusercontent.com/William-De71/gladys-gandi-livedns/main/docs/assets/widgets.fr.png)

### Scènes

Déclencheurs :

- **Adresse publique changée** : avec l’ancienne et la nouvelle adresse ; filtre : IPv4 ou IPv6.
- **Enregistrement mis à jour** : un enregistrement a été écrit avec une nouvelle adresse (aussi quand il avait été modifié ailleurs) ; filtres : nom, IPv4 ou IPv6.
- **Mise à jour en échec** : une fois par erreur, pas à chaque vérification ; filtres : nom, erreur (jeton refusé, aucun droit sur le domaine, domaine absent de LiveDNS, modification refusée, Gandi injoignable, adresse publique inconnue…).

Actions :

- **Mettre à jour maintenant** : un nom ou tous, sans attendre la prochaine vérification. Renvoie les compteurs et un résumé. Elle ne déclenche jamais de déclencheur.
- **Lire l’adresse publique** : l’IPv4 et l’IPv6 publiques, à mettre dans un message.

Exemples :

- « Adresse publique changée » → envoyer « Nouvelle adresse : {{triggerEvent.data.ip}} » sur votre téléphone.
- « Mise à jour en échec », erreur « jeton refusé » → vous prévenir de renouveler le jeton.
- Chaque matin → « lire l’adresse publique » → l’écrire dans un journal ou un message.

### Transport

Cloud uniquement : l’adresse publique est lue sur `api.ipify.org`, `ipv4.icanhazip.com` et `v4.ident.me` (le suivant quand l’un échoue ; leurs jumeaux IPv6 pour l’IPv6), et les enregistrements sont lus et écrits sur `api.gandi.net` en HTTPS avec votre jeton. Ces services ne voient que l’adresse de votre maison. Rien d’autre ne quitte votre réseau.

## Dépannage

- **L’intégration s’est arrêtée après une erreur** : un jeton refusé, un domaine sans droit, un domaine absent de LiveDNS ou une modification refusée arrête les mises à jour (de tout, ou de ce nom) au lieu de redemander sans cesse à Gandi. Corrigez la configuration, ou appuyez sur **Tester la connexion** une fois le problème réglé chez Gandi : elle réessaie aussitôt. Un redémarrage ne lève pas l’arrêt.
- **Jeton refusé (expiré ?)** : le jeton est faux, expiré ou supprimé. Créez-en un nouveau et collez-le.
- **Aucun droit sur ce domaine** : le jeton fonctionne mais n’a pas le droit de modifier ce domaine : modifiez le jeton sur le site Gandi (domaines et permission de gérer la configuration technique).
- **Domaine absent de Gandi LiveDNS** : le jeton ne voit aucune zone qui contient ce nom. Vérifiez l’orthographe, que le domaine est dans l’organisation du jeton et qu’il utilise les serveurs de noms LiveDNS.
- **Modification refusée par Gandi** : Gandi a refusé d’écrire l’enregistrement, souvent parce que le nom a déjà un enregistrement CNAME. Supprimez le CNAME ou choisissez un autre nom.
- **Erreur Gandi, nouvel essai bientôt** : Gandi a échoué (HTTP 5xx : rien pendant 5 minutes) ou limité les requêtes (HTTP 429 : plus de 1 000 par minute depuis votre adresse, autres programmes compris ; rien pendant 15 minutes).
- **IPv6 publique inconnue** : le Docker de Gladys n’a pas d’accès IPv6 à Internet. Gardez l’IPv4 seule.
- Pour signaler un problème, donnez les versions de Gladys et de l’intégration et les lignes du bouton **Diagnostic**.
