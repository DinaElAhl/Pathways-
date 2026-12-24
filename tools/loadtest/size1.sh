#!/bin/bash
N=$1; cd /home/user/work/load
node seed.mjs 1 $N > seed-$N.log 2>&1 || { echo seedfail; exit 1; }
node sim.mjs sch0 $N student 0 10 2 > r-$N-s.json 2>r-$N.err
node sim.mjs sch0 $N teacher 0 3 1 > r-$N-t.json 2>>r-$N.err
node sim.mjs sch0 $N admin 0 1 0 > r-$N-a.json 2>>r-$N.err
node sim.mjs sch0 $N parent 0 10 2 > r-$N-p.json 2>>r-$N.err
cat r-$N-?.json | node agg.mjs > sizes-$N.json
