#!/bin/sh
# Builds this system's download archives into dist/. Run it once on Linux and once on a Mac, put
# the archives together, then write SHA256SUMS: shasum -a 256 *.tar.gz > SHA256SUMS
# Linux x64 needs musl-dev; ARM64 needs gcc-aarch64-linux-gnu and libc6-dev-arm64-cross.
# macOS needs Xcode's command line tools.
set -eu
cd "$(dirname "$0")/.."
version=$(sed -n 's/.*version: "\(.*\)".*/\1/p' client/package.blood | head -1)
case $(uname -s) in
  Darwin) pairs="macos-arm64:macos-arm64 macos-x64:macos-x64" ;;
  *) pairs="x86_64-linux-musl:linux-x64 aarch64-linux-gnu:linux-arm64" ;;
esac
export COPYFILE_DISABLE=1 # no ._ files in archives made on a Mac
rm -rf dist && mkdir -p dist
for pair in $pairs; do
  target=${pair%:*} name=${pair#*:}
  work=$(mktemp -d)
  # Blood 0.0.28's default Intel Mac build fails TLS under Rosetta (BadRecordMac); generic works.
  if [ "$name" = macos-x64 ]; then export BLOOD_CPU=generic; else unset BLOOD_CPU; fi
  (cd client && blood build hookvein.main --target "$target" -o "$work/hookvein")
  cp LICENSE README.md PRIVACY.md "$work/"
  cp assets/fonts/OFL.txt "$work/FONT-LICENSE.txt"
  tar czf "dist/hookvein-$version-$name.tar.gz" -C "$work" hookvein LICENSE README.md PRIVACY.md FONT-LICENSE.txt
  rm -rf "$work"
done
ls -l dist
