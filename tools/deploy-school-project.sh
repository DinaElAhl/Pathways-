#!/bin/bash
# Give a large school its own free Firebase project (its own 50,000 reads a day).
# Run in Cloud Shell from this folder, after creating the project in the Firebase console (free plan),
# switching on Email/Password sign-in, adding app.pathwayslearn.com under Authentication > Settings > Authorised domains,
# and creating the Pathways owner account in that project.
#   usage: tools/deploy-school-project.sh PROJECT_ID OWNER_UID
# Then add the project's web config to `schools` in public/config.js under a short key and deploy hosting as usual.
# The school opens app.pathwayslearn.com/?s=KEY once; its join links carry the key.
set -e
P="$1"; OWNER="$2"
if [ -z "$P" ] || [ -z "$OWNER" ]; then echo "usage: $0 PROJECT_ID OWNER_UID"; exit 1; fi
cp firestore.rules /tmp/rules.backup
sed -i "s/VpkEMcuBcAMyOexNGE8plcFJDkm2/$OWNER/" firestore.rules
firebase deploy --only firestore:rules,firestore:indexes --project "$P" || { cp /tmp/rules.backup firestore.rules; exit 1; }
cp /tmp/rules.backup firestore.rules
echo "Rules and indexes are on $P. Next: add its config to public/config.js under schools."
