#!/bin/bash
# Runs several headless match sets side by side. usage: test/many.sh "map mode n [a b]" ...
rm -f /tmp/many_*; i=0; for a in "$@"; do (timeout 110 node test/sim.mjs $a > /tmp/many_$i 2>&1) & i=$((i+1)); [ $((i % 4)) = 0 ] && wait; done; wait
for f in /tmp/many_*; do grep -E "round|wins|Error|error|^\{|cpu" $f | cut -c1-430; done
