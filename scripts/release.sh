#!/bin/sh
# Builds the download archives into dist/. Linux x64 (static) and ARM64 (needs
# gcc-aarch64-linux-gnu and libc6-dev-arm64-cross; musl-dev for x64).
set -eu
cd "$(dirname "$0")/.."
version=$(sed -n 's/.*version: "\(.*\)".*/\1/p' client/package.blood | head -1)
rm -rf dist && mkdir -p dist
for pair in x86_64-linux-musl:linux-x64 aarch64-linux-gnu:linux-arm64; do
  target=${pair%:*} name=${pair#*:}
  work=$(mktemp -d)
  (cd client && blood build hookvein.main --target "$target" -o "$work/hookvein")
  cp LICENSE README.md PRIVACY.md "$work/"
  cp assets/fonts/OFL.txt "$work/FONT-LICENSE.txt"
  tar czf "dist/hookvein-$version-$name.tar.gz" -C "$work" hookvein LICENSE README.md PRIVACY.md FONT-LICENSE.txt
  rm -rf "$work"
done
(cd dist && sha256sum ./*.tar.gz > SHA256SUMS)
ls -l dist
