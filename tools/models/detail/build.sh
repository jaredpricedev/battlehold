#!/bin/sh
# ./build.sh all            everything: men.json (+bows) and men_extra.json, copied to ../out
# ./build.sh man1:4,6 w_sword   only those meshes (others kept from men.json and cache/), copied to ../out
# ./build.sh extra [names]  men_extra.json (all, or only the names)
set -e
cd "$(dirname "$0")"
if [ "$1" = all ]; then python3 mkmesh.py && python3 mkbows.py && python3 mkextra.py
elif [ "$1" = extra ]; then shift; python3 mkextra.py "$@"
else python3 mkmesh.py "$@"; cp men.json out/men.json; fi
cp out/men.json ../out/men.json; cp out/men_extra.json ../out/men_extra.json
