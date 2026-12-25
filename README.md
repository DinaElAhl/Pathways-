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

## Review build (Dec 2026, branch `lms/review-build`)

Arabic for men and women (each person chooses), accessibility (keyboard, screen readers, focus, contrast), Google and
Microsoft sign-in (off until switched on), quiz types (true/false, short answer with other accepted answers, matching,
ordering), explanations, own order per student, tries, time limits, a question bank and a question report, parent
consent, deleting a person's data, closing a school, an activity log, a Help page, course copy, release dates,
"opens after", certificates, a follow-up list, translate links, recorded recitation with word-by-word marking, class
questions and discussion, a weekly email, due-work alerts in linked calendars, and room for big schools.

Publish (Cloud Shell): same as above with `-b lms/review-build`, `--only hosting,firestore:rules,firestore:indexes`.

### Sign in with Google or Microsoft
1. Firebase console → Authentication → Sign-in method → add **Google** (free). Then set `sso.google: true` in `public/config.js`.
2. For **Microsoft**: register an app in Microsoft Entra (free) with the redirect URL Firebase shows, add the
   **Microsoft** provider with its ID and secret, then set `sso.microsoft: true`.

### Room for many schools on the free plan
Each large school can have its own free Firebase project: see `tools/deploy-school-project.sh`, then add the
project's web config to `schools` in `public/config.js`. Members open `app.pathwayslearn.com/?s=KEY` once.

### Weekly email (free)
`tools/digest/` is a Google Apps Script for the owner's Google account: paste `Code.gs` and `appsscript.json`
into a new project at script.google.com and run `setup()`. It emails, every Sunday, only the people who switched on
"Send me the weekly email" in My account (about 90 a week on a free Gmail account).

## Staff hours and pay (Dec 2026, branch `lms/staff-hours`)

School admins open **Staff hours** → **Work types and pay** and set the school's own types of work (classes, meetings,
training, anything else), each paid per hour, half hour, 15 minutes, a set number of minutes or per session, with a
rounding rule and a school rate. One type can count timetable classes by themselves: a class counts once it ends,
for the substitute covering that day if there is one. Staff add other hours (date, start, length, time zone, note),
which wait for approval. Admins can give a person their own rates, mark a class as not held, export a CSV, and choose
HR people (teachers who see and approve everyone's hours) and HR email addresses. Only admins, HR and each staff member
see that person's hours and pay; the app only counts and makes no payments.

The weekly hours email is part of `tools/digest/` (`Hours.gs` is made from `src/hours.js` by `node tools/digest/build-hours.mjs`):
paste `Code.gs`, `Hours.gs` and `appsscript.json` and run `setup()` again. On the morning each school's week starts, each
staff member gets their own last week and HR get everyone's, with a CSV. A free Gmail account sends about 100 emails a day.

Publish (Cloud Shell): `git clone --depth 1 -b lms/staff-hours https://github.com/DinaElAhl/Pathways- rl && cd rl && firebase deploy --only hosting,firestore:rules --project roots-parent-voice` (no new indexes).

## Live class participation (Dec 2026, branch `lms/participation`)

After a live class (Timetable › 🙋 Participation, or from its recording), the teacher sees each student with a suggested
score out of 10 from joining on time (the app records the first tap on Join), camera, taking part, class rules and focus,
which the teacher ticks. The teacher changes any score; students and parents see only the final score. Each quarter's
average becomes one "Live class participation" mark (category participation, out of 100). Students, parents, teachers
and report cards show attendance and participation by week, quarter, mid-term and final; the school sets its quarters in
School settings. No video, face or attention analysis. New collections `participation` (staff only) and `partScores`;
new indexes, so deploy with `firestore:indexes` too.
