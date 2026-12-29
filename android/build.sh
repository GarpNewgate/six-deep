#!/bin/bash
# Builds and signs SixDeep.apk. Needs: aapt, zipalign, apksigner, dalvik-exchange (Ubuntu packages), a JDK, and android.jar (ANDROID_JAR).
# The signing key is not in the repository. Set KEYSTORE and KEYPASS; an app signed with another key cannot install over the original.
set -e; cd "$(dirname "$0")/.."; : "${ANDROID_JAR:?}" "${KEYSTORE:?}" "${KEYPASS:?}"; node tools/pack.mjs; B=$(mktemp -d); mkdir -p $B/c $B/a/www dist
V=$(sed -n "s/.*VERSION = '\([^']*\)'.*/\1/p" game/js/news.js); IFS=. read -r x y z <<< "$V"; CODE=$((x * 10000 + y * 100 + z))
node -e "const v=require('./game/version.json'),fs=require('fs'),p=require('path');for(const f of [...Object.keys(v.files),'version.json']){const t=p.join('$B/a/www',f);fs.mkdirSync(p.dirname(t),{recursive:true});fs.copyFileSync('game/'+f,t)}"; cp android/source.json $B/a/
javac -nowarn --release 8 -encoding UTF-8 -cp "$ANDROID_JAR" -d $B/c $(find android/src -name '*.java') 2>&1 | grep -v "^Picked\|warning" || true
dalvik-exchange --dex --min-sdk-version=26 --output=$B/classes.dex $B/c 2>&1 | grep -v "^Picked" || true
aapt package -f -M android/AndroidManifest.xml -S android/res -A $B/a -I "$ANDROID_JAR" --min-sdk-version 26 --target-sdk-version 34 --version-code $CODE --version-name $V -F $B/u.apk
(cd $B && aapt add u.apk classes.dex > /dev/null); zipalign -f -p 4 $B/u.apk $B/z.apk; apksigner sign --ks "$KEYSTORE" --ks-pass env:KEYPASS --out dist/SixDeep.apk $B/z.apk; apksigner verify --print-certs dist/SixDeep.apk | head -2; ls -la dist/SixDeep.apk; rm -rf $B
