# Roots | جذور — Learning & Parent Voice (app release branch)

This branch holds the Roots LMS web app served at https://app.pathwayslearn.com
(Firebase Hosting, project `roots-parent-voice`). It is separate from the
website on `main` and is never deployed by Vercel.

- `public/` — the built app that Firebase Hosting serves
- `src/` — app source (`app.js` is bundled to `public/app.js` with esbuild)

Publish from Google Cloud Shell (builds the international school list from Wikidata, then deploys the app and its security rules):

    git clone --depth 1 -b roots-lms-app https://github.com/DinaElAhl/Pathways- rl && cd rl && python3 tools/build_intl_schools.py && firebase deploy --only hosting,firestore:rules,firestore:indexes --project roots-parent-voice

- `firestore.rules` — database security rules (the Roots owner is identified by account ID)
- `tools/build_intl_schools.py` — writes `public/schools/<ISO>.json` from Wikidata (CC0)

## Bayaan trial update (Dec 2026, branch `lms/bayaan-trial-ready`)

New: roster import (approved automatically on sign-up), approve-all, class join links, file uploads on homework,
messages, a calendar with phone-calendar export, E² Planner import (`#e2=` link from pathwayslearn.com/e2-mini),
and a privacy page draft (`public/privacy.html`, needs the contact email and date filled in).

Reads were reduced for large schools: teachers load only their own courses' work and students in grades they teach;
news shows the newest 20; students and parents see 60 days of attendance.

File uploads need Cloud Storage, which needs the Blaze (pay-as-you-go) plan. Publish everything with:

    firebase deploy --only hosting,firestore:rules,firestore:indexes --project roots-parent-voice` (free plan; homework files go in as Drive links).
On the pay-as-you-go plan, set `files: true` in public/config.js and add `,storage` to the --only list: `firebase deploy --only hosting,firestore:rules,firestore:indexes,storage --project roots-parent-voice

Load test (local emulators only, never the live project): `firebase emulators:start --only auth,firestore,storage --project demo-roots`,
then `N=500 NP=100 A=10 node tools/loadtest.mjs` with the `firebase` npm package installed.
