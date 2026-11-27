#!/usr/bin/env python3
"""
Generate the Open Graph / X card images for jonathanlaperle.com.

The cards are the site's visual identity at 1200x630: the dark ground
(#0c0f12), SF Mono for every word, one teal-green accent, hairline rules and a
block caret. No illustration, no gradient, no photography.

Usage:

    python3 scripts/og-cards.py --all          # default card + one per post
    python3 scripts/og-cards.py --slug foo --title "Some title"

--all reads src/content/posts/*.md, so a post dropped in by anyone gets a card
on the next run without this file changing. Output goes to public/og/<slug>.png
and the page metadata in src/layouts/Base.astro picks it up by filename; a post
with no card falls back to public/og/default.png.

Fonts are the macOS system faces the site itself asks for, so the card and the
page render in the same typeface.
"""

import argparse
import pathlib
import re
import sys

from PIL import Image, ImageDraw, ImageFont

W, H = 1200, 630
MARGIN = 80

BG = "#0c0f12"
TEXT = "#e3e7ea"
MUTED = "#8e99a3"
RULE = "#2d353d"
DIM = "#5c6771"
ACCENT = "#45d6a3"

MONO = "/System/Library/Fonts/SFNSMono.ttf"
SANS = "/System/Library/Fonts/SFNS.ttf"

ROOT = pathlib.Path(__file__).resolve().parent.parent
POSTS = ROOT / "src" / "content" / "posts"
OUT_DIR = ROOT / "public" / "og"


def mono(size: int, weight: str = "Regular") -> ImageFont.FreeTypeFont:
    font = ImageFont.truetype(MONO, size)
    font.set_variation_by_name(weight)
    return font


def sans(size: int, weight: str = "Regular") -> ImageFont.FreeTypeFont:
    font = ImageFont.truetype(SANS, size)
    try:
        font.set_variation_by_name(weight)
    except OSError:
        pass
    return font


def text_width(draw: ImageDraw.ImageDraw, s: str, font) -> int:
    return int(draw.textlength(s, font=font))


def wrap(draw: ImageDraw.ImageDraw, s: str, font, max_w: int) -> list[str]:
    lines, line = [], ""
    for word in s.split():
        probe = f"{line} {word}".strip()
        if text_width(draw, probe, font) <= max_w or not line:
            line = probe
        else:
            lines.append(line)
            line = word
    if line:
        lines.append(line)
    return lines


def tracked(draw, xy, s: str, font, fill: str, tracking: float) -> None:
    """Draw with letter-spacing, which PIL has no setting for."""
    x, y = xy
    for ch in s:
        draw.text((x, y), ch, font=font, fill=fill)
        x += draw.textlength(ch, font=font) + tracking


def card(title: str, label: str, subtitle: str | None, out: pathlib.Path) -> None:
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)
    inner = W - 2 * MARGIN

    # Header: domain on the left, section label on the right.
    d.text((MARGIN, 64), "jonathanlaperle.com", font=mono(26, "Medium"), fill=MUTED)
    label_font = mono(22, "Semibold")
    label_w = sum(d.textlength(c, font=label_font) + 3.5 for c in label) - 3.5
    tracked(d, (W - MARGIN - label_w, 67), label, label_font, ACCENT, 3.5)
    d.line([(MARGIN, 126), (W - MARGIN, 126)], fill=RULE, width=1)

    # Title: the largest size that fits four lines, then three, then two.
    for size, max_lines in ((66, 3), (58, 4), (50, 5), (42, 6)):
        font = mono(size, "Bold")
        lines = wrap(d, title, font, inner)
        if len(lines) <= max_lines:
            break
    leading = int(size * 1.26)
    y = 206

    sub_lines: list[str] = []
    if subtitle:
        sub_font = sans(30)
        sub_lines = wrap(d, subtitle, sub_font, inner)[:2]

    block = len(lines) * leading + (len(sub_lines) * 42 + 28 if sub_lines else 0)
    y = max(190, int((126 + 528) / 2 - block / 2))

    for i, line in enumerate(lines):
        d.text((MARGIN, y), line, font=font, fill=TEXT)
        if i == len(lines) - 1:
            # Block caret, drawn as a rectangle: more reliable than a glyph.
            cx = MARGIN + text_width(d, line, font) + int(size * 0.14)
            d.rectangle(
                [cx, y + int(size * 0.14), cx + int(size * 0.42), y + int(size * 1.02)],
                fill=ACCENT,
            )
        y += leading

    if sub_lines:
        y += 28
        for line in sub_lines:
            d.text((MARGIN, y), line, font=sans(30), fill=MUTED)
            y += 42

    # Footer.
    d.line([(MARGIN, 528), (W - MARGIN, 528)], fill=RULE, width=1)
    d.text((MARGIN, 552), "Jonathan Laperle", font=mono(26, "Medium"), fill=MUTED)
    tail = "no javascript · markdown source at /posts/<slug>.md"
    tail_font = mono(22)
    d.text(
        (W - MARGIN - text_width(d, tail, tail_font), 556),
        tail,
        font=tail_font,
        fill=DIM,
    )

    out.parent.mkdir(parents=True, exist_ok=True)
    img.save(out, "PNG", optimize=True)
    print(f"wrote {out.relative_to(ROOT)} ({out.stat().st_size} bytes)")


def frontmatter_title(path: pathlib.Path) -> str | None:
    text = path.read_text(encoding="utf-8")
    if not text.startswith("---"):
        return None
    end = text.find("\n---", 3)
    head = text[3 : end if end > 0 else len(text)]
    m = re.search(r'^title:\s*"?(.+?)"?\s*$', head, re.MULTILINE)
    return m.group(1) if m else None


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--all", action="store_true", help="default card plus one per post")
    ap.add_argument("--slug", help="output filename, without .png")
    ap.add_argument("--title")
    ap.add_argument("--subtitle")
    ap.add_argument("--label", default="POST")
    args = ap.parse_args()

    if args.all:
        card(
            "Jonathan Laperle",
            "SITE",
            "Systems engineer. Terminal tooling in Rust and Go, and messaging infrastructure.",
            OUT_DIR / "default.png",
        )
        for md in sorted(POSTS.glob("*.md")):
            title = frontmatter_title(md)
            if not title:
                print(f"skipped {md.name}: no title in frontmatter", file=sys.stderr)
                continue
            card(title, "POST", None, OUT_DIR / f"{md.stem}.png")
        return 0

    if not args.slug or not args.title:
        ap.error("--all, or both --slug and --title")
    card(args.title, args.label, args.subtitle, OUT_DIR / f"{args.slug}.png")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
