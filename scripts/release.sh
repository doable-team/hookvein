#!/bin/sh
# Builds this system's downloads into dist/. Run it once on Linux and once on a Mac, put the files
# together, add LICENSE, THIRD-PARTY-NOTICES.md and FONT-LICENSE.txt (the plain binaries carry no
# licence texts), then write SHA256SUMS over every file. After a Blood upgrade, update the notices.
# Linux: plain binaries and .deb packages. x64 needs musl-dev; ARM64 needs gcc-aarch64-linux-gnu
# and libc6-dev-arm64-cross.
# macOS: one binary for Apple Silicon and Intel, plain and in a .dmg. Needs Xcode's command line tools.
# File names carry no version: the website links to releases/latest/download/<name>. Publish as a full
# release, not a pre-release, or those links keep pointing to the one before.
set -eu
cd "$(dirname "$0")/.."
version=$(sed -n 's/.*version: "\(.*\)".*/\1/p' client/package.blood | head -1)
rm -rf dist && mkdir -p dist
dist=$PWD/dist
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

build() { (cd client && blood build hookvein.main --target "$1" -o "$2"); }

docs() { # folder
  cp LICENSE README.md PRIVACY.md THIRD-PARTY-NOTICES.md "$1/"
  cp assets/fonts/OFL.txt "$1/FONT-LICENSE.txt"
}

deb() { # binary, Debian architecture, Depends line or nothing
  root=$work/deb-$2
  mkdir -p "$root/DEBIAN" "$root/usr/bin" "$root/usr/share/doc/hookvein"
  install -m 755 "$1" "$root/usr/bin/hookvein"
  docs "$root/usr/share/doc/hookvein"
  mv "$root/usr/share/doc/hookvein/LICENSE" "$root/usr/share/doc/hookvein/copyright"
  chmod -R u=rwX,go=rX "$root"
  {
    echo "Package: hookvein"
    echo "Version: $version"
    echo "Architecture: $2"
    echo "Maintainer: mrbeandev <34623886+mrbeandev@users.noreply.github.com>"
    echo "Section: devel"
    echo "Priority: optional"
    echo "Installed-Size: $(du -sk "$root/usr" | cut -f1)"
    if [ -n "$3" ]; then echo "Depends: $3"; fi
    echo "Homepage: https://github.com/doable-team/hookvein"
    echo "Description: receive webhooks on localhost and replay them"
    echo " Gives a public URL, forwards webhooks to a local app and keeps every request"
    echo " on this machine. In development: for development and testing only."
  } > "$root/DEBIAN/control"
  dpkg-deb --root-owner-group --build "$root" "$dist/hookvein_$2.deb"
}

if [ "$(uname -s)" = Darwin ]; then
  build macos-arm64 "$work/arm64"
  # Blood 0.0.28's default Intel Mac build fails TLS under Rosetta (BadRecordMac); generic works.
  export BLOOD_CPU=generic
  build macos-x64 "$work/x64"
  mkdir "$work/dmg"
  lipo -create "$work/arm64" "$work/x64" -output "$work/dmg/hookvein"
  chmod 755 "$work/dmg/hookvein"
  docs "$work/dmg"
  cp "$work/dmg/hookvein" "$dist/hookvein-macos"
  hdiutil create -quiet -volname "hookvein $version" -srcfolder "$work/dmg" -fs HFS+ -format UDZO "$dist/hookvein-macos.dmg"
else
  build x86_64-linux-musl "$dist/hookvein-linux-x64"
  build aarch64-linux-gnu "$dist/hookvein-linux-arm64"
  deb "$dist/hookvein-linux-x64" amd64 ""
  deb "$dist/hookvein-linux-arm64" arm64 "libc6 (>= 2.34)"
fi
cp LICENSE THIRD-PARTY-NOTICES.md "$dist/"
cp assets/fonts/OFL.txt "$dist/FONT-LICENSE.txt"
ls -l "$dist"
