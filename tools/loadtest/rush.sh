#!/bin/bash
# rush.sh <studentsPerSchool> <schools> <spreadS>: everyone signs in within the spread, students hand in
N=$1; NS=${2:-1}; SP=${3:-60}; W=4; TAG=$4
cd /home/user/work/load
node seed.mjs $NS $N > seed-rush$TAG.log 2>&1 || exit 1
rm -f rush$TAG-*.json
for s in $(seq 0 $((NS-1))); do
 per=$(( (N + W - 1) / W ))
 for w in $(seq 0 $((W-1))); do node sim.mjs sch$s $N student $((w*per)) $(((w+1)*per)) $SP handin > rush$TAG-$s-s$w.json 2>/dev/null & done
 nt=$(node -e "import('./common.mjs').then(m=>console.log(m.plan('x',$N).teach.length))")
 node sim.mjs sch$s $N teacher 0 $nt $SP > rush$TAG-$s-t.json 2>/dev/null &
 node sim.mjs sch$s $N admin 0 1 $SP > rush$TAG-$s-a.json 2>/dev/null &
 np=$(( N*8/10 )); hp=$(( (np+1)/2 ))
 node sim.mjs sch$s $N parent 0 $hp $((SP*2)) > rush$TAG-$s-p0.json 2>/dev/null & node sim.mjs sch$s $N parent $hp $np $((SP*2)) > rush$TAG-$s-p1.json 2>/dev/null &
done
wait
cat rush$TAG-*.json | node agg.mjs > rush$TAG.json
sleep 60; node countsubs.mjs > count$TAG.json 2>&1
