#!/usr/bin/env bash
set -eu
mkdir -p release
export CGO_ENABLED=0
export GOARCH=amd64
GOOS=linux go build -buildvcs=false -trimpath -ldflags='-s -w' -o release/FabScript-Linux-x64 .
GOOS=windows go build -buildvcs=false -trimpath -ldflags='-s -w -H=windowsgui' -o release/FabScript.exe .
for arch in arm64 amd64; do
  bundle="release/mac-${arch}/FabScript.app/Contents"
  mkdir -p "$bundle/MacOS"
  GOOS=darwin GOARCH="$arch" go build -buildvcs=false -trimpath -ldflags='-s -w' -o "$bundle/MacOS/FabScript" .
  cat > "$bundle/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "https://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleName</key><string>FabScript</string>
<key>CFBundleDisplayName</key><string>FabScript</string>
<key>CFBundleExecutable</key><string>FabScript</string>
<key>CFBundleIdentifier</key><string>local.fabscript.editor</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleVersion</key><string>5</string>
<key>CFBundleShortVersionString</key><string>2.1.2</string>
<key>LSUIElement</key><true/>
</dict></plist>
PLIST
done
cp dist/index.html release/FabScript.html
