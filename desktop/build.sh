#!/bin/bash
# desktop/build.sh <electron win32-x64 zip> <work dir>: makes dist/SixDeep-Setup.exe. Needs makensis, unzip, python3 with Pillow, and npm's resedit in the work dir. Runs on Linux.
set -e; ZIP=$(realpath "$1"); W=$(realpath "$2"); cd "$(dirname "$0")/.."; R=$PWD; V=$(node -p "JSON.parse(require('fs').readFileSync('game/version.json')).version"); D=$W/win; rm -rf "$D"; mkdir -p "$D" dist
unzip -q "$ZIP" -d "$D"; mv "$D/electron.exe" "$D/Six Deep.exe"; rm -f "$D/resources/default_app.asar"; find "$D/locales" -name '*.pak' ! -name 'en-US.pak' -delete
A=$D/resources/app; mkdir -p "$A"; cp desktop/{main.js,preload.js,package.json,source.json} "$A/"; cp android/res/mipmap-xxxhdpi/icon.png "$A/icon.png"
node -e "const fs=require('fs'),p=require('path'),v=JSON.parse(fs.readFileSync('game/version.json'));for(const f of [...Object.keys(v.files),'version.json']){const t=p.join('$A/www',f);fs.mkdirSync(p.dirname(t),{recursive:true});fs.copyFileSync('game/'+f,t)}"
python3 -c "from PIL import Image; Image.open('android/res/mipmap-xxxhdpi/icon.png').convert('RGBA').save('$W/icon.ico', sizes=[(s,s) for s in (16,24,32,48,64,128,256)])"
node desktop/stamp.cjs "$D/Six Deep.exe" "$W/icon.ico" "$V" "$W/node_modules"
makensis -V2 -DVER="$V" -DDIR="$D" -DICON="$W/icon.ico" -DOUT="$R/dist/SixDeep-Setup.exe" desktop/installer.nsi; ls -la dist/SixDeep-Setup.exe
