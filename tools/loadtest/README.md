# Load test (local emulators only)

Never point these at the live project: they would use up the schools' free daily reads and add pretend records.

Needs Java 21, firebase-tools, firebase (web SDK) and @firebase/rules-unit-testing. From this folder, with a
`firebase.json` whose emulators use ports 8180 (Firestore) and 9199 (Auth):

    firebase emulators:exec --only auth,firestore --project demo-load "./size1.sh 500"    # data per sign-in, one school of 500
    firebase emulators:exec --only auth,firestore --project demo-load "./rush.sh 500 1 60 A"  # everyone signs in within 60 s and hands in

`seed.mjs` builds pretend schools (about 25 students a class, 6 subjects, 2 pieces of work a week, hand-ins, a week of
attendance, timetable, news, messages). `sim.mjs` signs pretend people in with the real web SDK and opens the same
live queries as src/app.js for each role, then prints reads, kilobytes, time to load, hand-in time and errors.
The emulator is much slower than the real Firestore with large collections, so load times here are a worst case;
reads and kilobytes per sign-in are exact.
