#!/usr/bin/env bash
# Packs dist/ into a signed app for Samsung TVs (Tizen 4 or later): tizen/out/CCCBib.wgt
#   tools/package-tizen.sh            pack and sign
#   tools/package-tizen.sh install    pack, sign and install on the TV
# TIZEN_PROFILE  name of your certificate profile in Tizen Studio (required)
# TIZEN_SDK      folder of Tizen Studio, default ~/tizen-studio
# TV_SDB_TARGET  address of the TV as host:port, needed to install
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

SDK="${TIZEN_SDK:-$HOME/tizen-studio}"
: "${TIZEN_PROFILE:?Set TIZEN_PROFILE to the name of your certificate profile}"
[ -f dist/index.html ] || { echo "Build the app first: yarn build" >&2; exit 1; }
export PATH="$SDK/tools/ide/bin:$SDK/tools:$PATH"

APP=tizen/out/app
rm -rf tizen/out
mkdir -p "$APP"
cp -R dist/. "$APP"
rm -f "$APP/appinfo.json" "$APP/icon80.png"
VERSION="$(node -p "require('./package.json').version")"
sed "s/VERSION/$VERSION/" tizen/config.xml > "$APP/config.xml"
# Samsung's own functions, here for the screen saver, come with the TV, which replaces $WEBAPIS
node - "$APP/index.html" <<'JS'
const fs = require('fs');
const file = process.argv[2];
const html = fs.readFileSync(file, 'utf8');
if (!html.includes('<head>')) throw new Error('index.html has no <head>');
fs.writeFileSync(file, html.replace('<head>', () => '<head><script src="$WEBAPIS/webapis/webapis.js"></script>'));
JS

tizen package -t wgt -s "$TIZEN_PROFILE" -o "$PWD/tizen/out" -- "$PWD/$APP" >/dev/null </dev/null
WGT=tizen/out/CCCBib.wgt
# Some versions of the command write to the folder of the SDK instead
[ -f "$WGT" ] || mv "$SDK/tools/ide/bin/out/CCCBib.wgt" "$WGT"
for file in config.xml index.html author-signature.xml signature1.xml; do
  unzip -l "$WGT" "$file" >/dev/null || { echo "$WGT lacks $file" >&2; exit 1; }
done
rm -rf "$APP"
echo "Packed $WGT, version $VERSION"

if [ "${1:-}" = install ]; then
  : "${TV_SDB_TARGET:?Set TV_SDB_TARGET to the address of the TV, such as 192.168.1.2:26101}"
  sdb connect "$TV_SDB_TARGET"
  tizen install -n "$PWD/$WGT" -s "$TV_SDB_TARGET"
fi
