#!/usr/bin/env bash
# Cut a VORIX version tag to trigger the GitHub release workflow.
# Usage: ./scripts/cut-release.sh 0.1.0
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
mkdir -p /tmp/empty-git-hooks

if [[ $# -ne 1 ]]; then
  echo "Usage: $0 <version>   e.g. $0 0.1.0" >&2
  exit 1
fi

VERSION="$1"
TAG="v${VERSION}"

if [[ ! "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+([.-].*)?$ ]]; then
  echo "Invalid version: $VERSION" >&2
  exit 1
fi

if [[ -n "$(git status --porcelain)" ]]; then
  echo "Working tree is dirty. Commit or stash first." >&2
  exit 1
fi

if git rev-parse "$TAG" >/dev/null 2>&1; then
  echo "Tag $TAG already exists." >&2
  exit 1
fi

python3 - <<PY
from pathlib import Path
import json, re

version = "${VERSION}"
root = Path("${ROOT}")

for rel in ["package.json", "apps/desktop/package.json"]:
    path = root / rel
    data = json.loads(path.read_text())
    data["version"] = version
    path.write_text(json.dumps(data, indent=2) + "\n")
    print(f"updated {rel}")

tauri = root / "apps/desktop/src-tauri/tauri.conf.json"
cfg = json.loads(tauri.read_text())
cfg["version"] = version
tauri.write_text(json.dumps(cfg, indent=2) + "\n")
print("updated apps/desktop/src-tauri/tauri.conf.json")

cargo = root / "apps/desktop/src-tauri/Cargo.toml"
text = cargo.read_text()
text2, n = re.subn(r'(?m)^version = "[^"]+"', f'version = "{version}"', text, count=1)
if n != 1:
    raise SystemExit("failed to update Cargo.toml version")
cargo.write_text(text2)
print("updated apps/desktop/src-tauri/Cargo.toml")
PY

git add package.json apps/desktop/package.json \
  apps/desktop/src-tauri/tauri.conf.json \
  apps/desktop/src-tauri/Cargo.toml

if ! git diff --cached --quiet; then
  git -c core.hooksPath=/tmp/empty-git-hooks commit -m "$(cat <<EOF
chore: release ${TAG}

Bump app version and prepare GitHub Release assets.
EOF
)"
fi

git tag -a "$TAG" -m "VORIX ${TAG}"
echo
echo "Created tag ${TAG}."
echo "Publish with:"
echo "  git push origin HEAD && git push origin ${TAG}"
echo
echo "Then open: https://github.com/atfmahdavian/VORIX/releases"
