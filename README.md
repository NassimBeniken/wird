# Wird

**Wird** (وِرْد, la portion du Coran qu'on s'engage à lire chaque jour) est une application web pour lire le Coran sur téléphone, un peu chaque jour.

- **Mushaf de Médine** page par page (604 pages, 15 lignes), avec la police officielle du Complexe du Roi Fahd. On tourne les pages de droite à gauche, comme dans un vrai mushaf.
- **Pages en texte** : les mêmes 604 pages, en français, phonétique et/ou arabe. Quand une page dépasse l'écran, un repère indique combien de versets restent plus bas, pour ne pas tourner la page trop tôt.
- **Mode lecture** verset par verset : arabe, **phonétique** et **français** (Hamidullah), à afficher ou masquer.
- **iPhone Duo** : déplié à l'horizontale, les commandes passent dans une bande verticale à droite, comme dans les apps faites pour le Duo (réglage « Commandes » : Auto, En bas, À droite).
- **Double page automatique** sur les grands écrans et les pliables ouverts (iPhone Duo, Galaxy Z Fold, Pixel Fold), avec une option « page et traduction ». Sur les pliables Android à moitié pliés (position table), le mushaf s'affiche en haut et la traduction en bas.
- **Objectifs** : finir le Coran en N jours, N pages par jour ou par semaine. Le plan du jour se recalcule seul.
- **Motivation sans gadget** : rosace des 30 juz qui se dore, série de jours (un jour manqué par semaine est pardonné), calendrier de lecture, verset du jour.
- **Hors ligne** : application installable (PWA), le Coran entier peut être téléchargé (environ 7 Mo).
- **Sans compte** : la progression reste sur l'appareil (export et import en JSON).

Une page compte comme lue quand on la tourne pour passer à la suivante (ou qu'on fait défiler jusqu'à la suivante en lecture continue), comme dans un livre. Sauter ailleurs, revenir en arrière ou feuilleter en vitesse ne compte pas (`usePageTurns` dans `src/lib/use-reading-tracker.ts`). Le wird du jour part de la prochaine page de la khatma, et « Reprendre » y ramène toujours.

## Lancer le projet

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # intégrité du texte, phonétique, objectifs et séries
npm run build
```

Node 20 ou plus récent. Les données du Coran sont déjà dans le dépôt (`public/data`, `src/data/meta.json`) : aucune clé d'API n'est nécessaire.

## Structure

```
scripts/build-data.mjs       régénère les données depuis l'API Quran.com (npm run data)
public/data/pages/N.json      une page du mushaf : lignes, mots, versets, traduction
public/fonts/                 police KFGQPC Hafs (non modifiée)
public/sw.js                  service worker (lecture hors ligne)
src/data/meta.json            sourates, juz, index verset → page, empreinte du texte
src/lib/quran.ts              accès aux données
src/lib/phonetic.ts           phonétique française calculée depuis le texte arabe
src/lib/progress.ts           séries, plan du jour, progression par juz
src/lib/store.ts              état local (localStorage)
src/lib/hooks.ts              pliables (Viewport Segments API) et double page
src/components/mushaf/        rendu d'une page et défilement des pages
src/components/reading/       mode lecture verset par verset
```

## L'adapter

- **Autre traduction** : changer `TR_FR` dans `scripts/build-data.mjs` (identifiants : `https://api.quran.com/api/v4/resources/translations`), puis `npm run data`.
- **Couleurs** : les trois thèmes (vélin, sépia, nuit) sont des variables CSS en haut de `src/app/globals.css`.
- **Phonétique** : les règles sont dans `src/lib/phonetic.ts`, avec des exemples attendus dans `src/lib/phonetic.test.ts`.
- **Pincement à deux doigts** (`src/lib/pinch.ts`) : il change la taille du texte, ou celle du mushaf ; agrandi, le mushaf quitte sa mise en page de 15 lignes et ses mots se recoupent comme du texte (CSS `[data-mushaf-flow]`).
- **Seuil de lecture, jours de grâce** : `src/lib/progress.ts`.

Le texte arabe ne doit jamais être modifié : `npm test` vérifie son empreinte SHA-256 et la présence des 6236 versets.

## Rappels quotidiens (facultatif)

L'app marche sans. Pour les activer sur ta copie, déployée sur Vercel (gratuit pour une centaine de téléphones) :

1. Clés de notification : `npx web-push generate-vapid-keys`, puis les variables `NEXT_PUBLIC_VAPID_PUBLIC_KEY` et `VAPID_PRIVATE_KEY`.
2. Une variable `CRON_SECRET` avec une longue valeur aléatoire.
3. Un stockage Vercel Blob **privé** relié au projet.

Chaque téléphone a son propre réveil (`src/workflows/daily-reminder.ts`, avec Vercel Workflow) : il dort jusqu'à l'heure choisie, envoie la notification, puis programme celui du lendemain. Une vérification par jour (`vercel.json`) relance les réveils perdus. Pour essayer les rappels en local, il faut Node 22.13 ou plus récent. Sur iPhone, les notifications n'arrivent que si l'app est ajoutée à l'écran d'accueil.

## À venir

- Khatma collective : chacun prend des juz et le groupe termine ensemble.

## Sources et licences

Le code est sous licence [MIT](LICENSE). Les données et la police ont leurs propres conditions, détaillées dans [NOTICE.md](NOTICE.md).
