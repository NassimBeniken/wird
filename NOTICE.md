# Sources et licences

La licence MIT du dépôt couvre le code. Les contenus ci-dessous gardent leurs propres conditions.

## Texte arabe et mise en page

- Texte « KFGQPC Hafs » et mise en page du mushaf de Médine (604 pages, 15 lignes), récupérés via l'API de [Quran Foundation](https://quran.foundation) (Quran.com) par `scripts/build-data.mjs`.
- Le texte est reproduit tel quel, sans aucune modification. Son empreinte SHA-256 est enregistrée dans `src/data/meta.json` et vérifiée par `npm test`.

## Police coranique

- `public/fonts/UthmanicHafs1Ver18.ttf` : KFGQPC HAFS Uthmanic Script, © 2010 Complexe du Roi Fahd pour l'impression du Noble Coran ([fonts.qurancomplex.gov.sa](https://fonts.qurancomplex.gov.sa)).
- Sa licence (incluse dans le fichier de police) permet gratuitement de l'utiliser, la copier et la distribuer. Elle interdit de la vendre ou de la modifier : elle est redistribuée sans modification.

## Traduction française

- Muhammad Hamidullah, via l'API Quran.com (traduction n° 31). Les notes de bas de page de l'édition ne sont pas reprises.

## Phonétique

- Calculée dans l'application à partir du texte arabe (`src/lib/phonetic.ts`, licence MIT). C'est une aide à la lecture, pas un substitut à l'apprentissage du tajwid.
