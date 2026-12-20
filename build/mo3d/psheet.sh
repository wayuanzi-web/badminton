#!/bin/bash
# psheet.sh out.png id1 id2 ...  每個動作 4 格，最多 4 個並行
out=$1; shift; files=()
for a in "$@"; do node prev.cjs $a 4 /tmp/s_$a.png & files+=(/tmp/s_$a.png); while [ $(jobs -r | wc -l) -ge 4 ]; do sleep 0.3; done; done; wait
args=(); for f in "${files[@]}"; do args+=(-i $f); done
ffmpeg -y -loglevel error "${args[@]}" -filter_complex vstack=${#files[@]} $out
