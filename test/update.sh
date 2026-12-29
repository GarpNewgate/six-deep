#!/bin/bash
# The Android updater against a pretend repository, on desktop Java. Needs ANDROID_JAR like android/build.sh.
cd "$(dirname "$0")/.."; B=$(mktemp -d); javac -nowarn -encoding UTF-8 -cp "$ANDROID_JAR" -d $B android/src/com/sixdeep/game/MainActivity.java test/android/com/sixdeep/game/UpdateTest.java 2>&1 | grep -i "error" ; java -cp "$B:$ANDROID_JAR" com.sixdeep.game.UpdateTest 2>&1 | grep -v ^Picked; rm -rf $B
