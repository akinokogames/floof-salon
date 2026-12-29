#!/bin/sh
# Builds the Android app (Windows, Git Bash).
#   sh tools/build-android.sh                 test APK
#   sh tools/build-android.sh bundleRelease   signed file for Google Play
# The project is mirrored to a short path first: Android's tools fail on Windows paths over 260 characters.
cd "$(dirname "$0")/.." || exit 1
[ $# -gt 0 ] || set -- assembleDebug
export JAVA_HOME="${JAVA_HOME:-$(ls -d "/c/Program Files/Microsoft/"jdk-21* | tail -1)}"
export ANDROID_HOME="${ANDROID_HOME:-$(cygpath -w "$LOCALAPPDATA/Android/Sdk")}"
OUT="${FLOOF_BUILD:-$USERPROFILE/Android/build/floof}"
[ "$1" = --version ] || npm run build:android || exit 1
mkdir -p "$(cygpath "$OUT")"
for d in android node_modules/@capacitor; do
  MSYS_NO_PATHCONV=1 robocopy "$(cygpath -w "$PWD/$d")" "$(cygpath -w "$OUT/$d")" /MIR /XD build .gradle /NFL /NDL /NJH /NJS /NP >/dev/null
  [ $? -lt 8 ] || { echo "copy failed"; exit 1; }
done
cd "$(cygpath "$OUT")/android" && ./gradlew --console=plain "$@"
