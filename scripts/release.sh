#!/usr/bin/env bash
# Build, pack, and (with --publish) release trackr, then bump the Homebrew
# formula in the alroniks/homebrew-apps tap.
#
# Usage:
#   scripts/release.sh <version>            # build + test + npm pack (no publish)
#   scripts/release.sh <version> --publish  # also: git tag, gh release, formula bump/push
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$PWD"
TAP_REPO="alroniks/homebrew-apps"

VERSION="${1:-}"
PUBLISH=0
[ "${2:-}" = "--publish" ] && PUBLISH=1

if ! [[ "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  echo "usage: scripts/release.sh <x.y.z> [--publish]" >&2
  exit 1
fi

PKG_VERSION="$(node -p "require('./package.json').version")"
if [ "$PKG_VERSION" != "$VERSION" ]; then
  echo "package.json version ($PKG_VERSION) does not match requested $VERSION" >&2
  exit 1
fi

TAG="v$VERSION"
TARBALL="trackr-$VERSION.tgz"

echo "==> installing deps + building"
npm ci
npm run build
npm test

echo "==> packing"
rm -f trackr-*.tgz
npm pack >/dev/null
[ -f "$TARBALL" ] || { echo "expected $TARBALL not found" >&2; exit 1; }
echo "==> built: $TARBALL"

if [ "$PUBLISH" != "1" ]; then
  echo "==> dry run complete (pass --publish to tag + upload + bump the formula)"
  exit 0
fi

echo "==> publishing $TAG"
if ! git rev-parse "$TAG" >/dev/null 2>&1; then
  git tag -a "$TAG" -m "Version $VERSION"
  git push origin "$TAG"
fi

# pull the matching CHANGELOG.md section (## [x.y.z] ...) for the release notes
NOTES_FILE="$(mktemp)"
awk -v ver="## [$VERSION]" '
  index($0, ver) == 1 {grab=1; next}
  grab && /^## / {exit}
  grab {body[++n]=$0}
  END {
    s=1; while (s<=n && body[s] ~ /^[[:space:]]*$/) s++
    while (n>=s && body[n] ~ /^[[:space:]]*$/) n--
    for (i=s; i<=n; i++) print body[i]
  }
' "$ROOT/CHANGELOG.md" >"$NOTES_FILE"
[ -s "$NOTES_FILE" ] || echo "WARNING: no CHANGELOG.md section for $VERSION — release body will be empty" >&2

if gh release view "$TAG" >/dev/null 2>&1; then
  gh release edit "$TAG" --title "Version $VERSION" --notes-file "$NOTES_FILE"
else
  gh release create "$TAG" --title "Version $VERSION" --notes-file "$NOTES_FILE"
fi
rm -f "$NOTES_FILE"
gh release upload "$TAG" "$TARBALL" --clobber

SHA="$(shasum -a 256 "$TARBALL" | awk '{print $1}')"
TAP_DIR="$(mktemp -d)"
gh repo clone "$TAP_REPO" "$TAP_DIR" -- --depth=1 >/dev/null
FORMULA="$TAP_DIR/Formula/trackr.rb"
if [ ! -f "$FORMULA" ]; then
  mkdir -p "$TAP_DIR/Formula"
  cp "$ROOT/packaging/trackr.rb" "$FORMULA" # first publish: seed from the in-repo source of truth
fi
sed -i '' -E "s#^( *url \")[^\"]+(\")#\1https://github.com/alroniks/trackr/releases/download/$TAG/$TARBALL\2#" "$FORMULA"
sed -i '' -E "s/^( *sha256 )\".*\"/\1\"$SHA\"/" "$FORMULA"
git -C "$TAP_DIR" add Formula/trackr.rb
if git -C "$TAP_DIR" diff --cached --quiet; then
  echo "==> formula already at $VERSION, nothing to push"
else
  git -C "$TAP_DIR" commit -m "trackr $VERSION"
  git -C "$TAP_DIR" push
  echo "==> formula bumped to $VERSION"
fi
rm -rf "$TAP_DIR"
echo "==> done"
