# 律 ritsu

A Hugo theme for [浅縹れこーど](https://www.dephilia.moe): score × gallery × 和.

Every post is one bar of a score. Its note is pitched by the 律 that governs the month it was written in (月令: 黃鐘 = 11月), and its cover hangs beneath the bar like a mounted print. Portrait covers stand beside the title; galleries are justified rows with an in-page viewer.

## Features

- Home: posts on a staff, a rehearsal mark per year, final bar line on the last post
- Archives: years as marks, months named by the twelve 律
- Single: portrait covers sit beside the title (stacked on phones), landscape covers run full width; TOC when there are three or more headings
- `{{< gallery >}}` shortcode (綴, tsuzuri): justified rows from each photo's real ratio, click opens a same-page viewer (native `<dialog>`, arrows/swipe, thumbnails strip, double-tap zoom, info panel from EXIF, deep link `#g0-3`, back button closes). The cover leads the set, and gallery pages show no separate cover image. Params: `match` glob, `cover="false"` to leave the cover out
- Enter animation on home: staff → notes → portrait frames → 律 seal, once per session; tap or any key skips; off for reduced motion and no-JS
- Light and dark (晝/夜 toggle, follows system by default), all colours in OKLCH tokens
- Search over `index.json`, no external library
- Built against [Hallmark](https://github.com/nutlope/hallmark) design gates; the stamp is the first lines of `assets/css/stamp.css`

## Languages

UI strings live in `i18n/` (zh-tw, en, ja). Pages in a non-default language list their own translations plus untranslated posts from the default language, marked with its label. The header shows one round language chip (中 / EN / 日) next to the 晝/夜 toggle; it opens a small menu and works without JavaScript. Set `[languages.xx.params] short = "…"` to change a chip glyph.

## Install

```sh
git submodule add https://github.com/dephilia/hugo-theme-ritsu themes/ritsu
```

```toml
theme = ["ritsu"]
[params]
mainSections = ["posts"]
subtitle = "One line under the title"
since = 2019
linkTree = "https://example.com"
license = true
privacy = true
```

Front matter cover, same shape as PaperMod:

```yaml
cover:
  image: cover.jpg
  alt: describe the picture
```

## Display font

Headings use 源界明朝 (Genkai Mincho, SIL OFL 1.1, by flopdesign, derived from Source Han Serif), shipped as a subset in `static/fonts/ritsu-display.woff2`. Licence: `static/fonts/OFL-GenkaiMincho.txt`.

The subset holds only the characters of the site's titles. After adding a post whose title uses new characters, rebuild it from the site root:

```sh
themes/ritsu/tools/subset-display.sh /path/to/genkai-mincho.ttf
```

Needs `uv`. Characters outside the subset fall back to Noto Serif TC.

## Licence

MIT for the theme code. The font keeps its own OFL licence.
