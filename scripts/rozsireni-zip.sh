#!/bin/sh
# Zabalí rozšíření Jen nezbytné do ZIPu ke stažení na /jen-nezbytne.
# Soubory leží v kořeni archivu: rozbalením vznikne jedna složka s manifest.json,
# kterou si člověk vybere v „Načíst rozbalené“. README a zdrojová SVG ikon do ZIPu nepatří.
# Spouštět z kořene repa: sh scripts/rozsireni-zip.sh
set -eu
SRC="rozsireni/jen-nezbytne"
OUT="public/podklady/jen-nezbytne.zip"
rm -f "$OUT"
(cd "$SRC" && zip -X -r -q "../../$OUT" . -x "README.md" -x ".*" -x "*/.*" -x "icons/*.svg")
VERSION=$(sed -n 's/.*"version": *"\([^"]*\)".*/\1/p' "$SRC/manifest.json")
echo "$OUT: verze $VERSION, $(du -k "$OUT" | cut -f1) kB"
unzip -l "$OUT" | tail -n +4 | sed '$d' | sed '$d' | awk '{print "  " $4}'
