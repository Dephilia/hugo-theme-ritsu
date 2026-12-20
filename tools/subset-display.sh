#!/bin/bash
# Rebuild the Genkai Mincho display subset from every title in content/ plus the theme's fixed strings.
# Run after adding a post whose title uses new characters: themes/ritsu/tools/subset-display.sh [path/to/genkai-mincho.ttf]
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
site="$(cd "$here/../../.." && pwd)"
src="${1:-${GENKAI_TTF:-/Volumes/home/Creator/Design/Fonts/Genkai-Mincho-font/genkai-mincho.ttf}}"
chars="$(mktemp)"
{
  grep -rh --include='*.md' -E '^title:' "$site/content" | sed -E 's/^title:[[:space:]]*//; s/^["'\'']//; s/["'\'']$//'
  grep -rh -E '^title[[:space:]]*=' "$site/hugo.toml" | sed -E 's/^title[[:space:]]*=[[:space:]]*"(.*)"/\1/'
  cat "$here/display-chars.txt"
} > "$chars"
uvx --from 'fonttools[woff]' pyftsubset "$src" --text-file="$chars" --flavor=woff2 \
  --layout-features='vert,vrt2,palt,vpal,kern' --no-hinting \
  --output-file="$here/../static/fonts/ritsu-display.woff2"
rm -f "$chars"
ls -l "$here/../static/fonts/ritsu-display.woff2"
