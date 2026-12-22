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

## Roots LMS update (Dec 2026, branch `lms/bayaan-trial-ready`)

Adds a Home page, course Stream / Classwork (by unit) / People / Grades, the E² lesson flow with success criteria,
differentiation and engagement levers, rubrics, skills tracking, a who-needs-support list, printable progress reports,
roster import, approve-all, class join links, messages, a calendar, E² Planner import and a privacy page.

Free-plan mode: everyone loads work due in the last 30 days (whole year on request), staff load submissions per open
course, and a daily-use counter pauses announcements and Parent Voice near the free limit. A May-scale load test
(`tools/loadtest-free.mjs`) puts about 100 students, 10 teachers and 20 parents at roughly 41,000 of the 50,000 free reads a day.

Publish on the free plan from Cloud Shell (homework files go in as Drive links):

    git clone --depth 1 -b lms/bayaan-trial-ready https://github.com/DinaElAhl/Pathways- rl && cd rl && python3 tools/build_intl_schools.py && firebase deploy --only hosting,firestore:rules,firestore:indexes --project roots-parent-voice

On the pay-as-you-go plan, set `files: true` in `public/config.js`, press Get started under Storage, and add `,storage` to the `--only` list.
