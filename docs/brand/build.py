"""Rebuild every ClaimSmart brand SVG from one geometry definition.

Usage (from the repository root):
    python3 -m pip install fonttools
    python3 docs/brand/build.py

Outputs land in docs/brand/, public/, and src/app/icon.svg.
All marks are single filled paths (no masks, no live text, no effects).
"""

from __future__ import annotations

import math
from pathlib import Path

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parents[2]
BRAND = ROOT / "docs" / "brand"
PUBLIC = ROOT / "public"
APP = ROOT / "src" / "app"
FONT = BRAND / "fonts" / "PlusJakartaSans[wght].ttf"

TEAL = "#0B5D5B"
TEAL_ON_DARK = "#3CC2BE"
INK = "#15191C"
INK_ON_DARK = "#EDF1F5"
BLACK = "#000000"
WHITE = "#FFFFFF"

GRID = 256
CENTER = 128
WORDMARK = "ClaimSmart"
WORDMARK_WEIGHT = 700
TRACKING_EM = -0.02


def fmt(value: float) -> str:
    text = f"{value:.2f}".rstrip("0").rstrip(".")
    return "0" if text == "-0" else text


def cross_outline(arm_half: float, reach: float) -> str:
    """Plus with fully rounded terminals, drawn clockwise as one outline."""
    c = CENTER
    a = arm_half
    near = c - reach + a
    far = c + reach - a
    lo, hi = c - a, c + a
    r = fmt(a)
    return (
        f"M{fmt(lo)} {fmt(near)}A{r} {r} 0 0 1 {fmt(hi)} {fmt(near)}"
        f"V{fmt(lo)}H{fmt(far)}A{r} {r} 0 0 1 {fmt(far)} {fmt(hi)}"
        f"H{fmt(hi)}V{fmt(far)}A{r} {r} 0 0 1 {fmt(lo)} {fmt(far)}"
        f"V{fmt(hi)}H{fmt(near)}A{r} {r} 0 0 1 {fmt(near)} {fmt(lo)}"
        f"H{fmt(lo)}Z"
    )


def check_outline(
    p0: tuple[float, float],
    p1: tuple[float, float],
    p2: tuple[float, float],
    half: float,
) -> str:
    """Outline of a two-segment stroke with round caps and a round outer join.

    Drawn counter-clockwise so it punches a hole in the clockwise cross under
    the default nonzero fill rule.
    """

    def unit(ax: float, ay: float, bx: float, by: float) -> tuple[float, float]:
        length = math.hypot(bx - ax, by - ay)
        return (bx - ax) / length, (by - ay) / length

    d1 = unit(*p0, *p1)
    d2 = unit(*p1, *p2)
    n1 = (d1[1], -d1[0])
    n2 = (d2[1], -d2[0])

    def off(p: tuple[float, float], n: tuple[float, float], s: float) -> tuple[float, float]:
        return p[0] + n[0] * half * s, p[1] + n[1] * half * s

    def intersect(
        a0: tuple[float, float], da: tuple[float, float],
        b0: tuple[float, float], db: tuple[float, float],
    ) -> tuple[float, float]:
        det = da[0] * db[1] - da[1] * db[0]
        t = ((b0[0] - a0[0]) * db[1] - (b0[1] - a0[1]) * db[0]) / det
        return a0[0] + da[0] * t, a0[1] + da[1] * t

    # n1 points to the inner side of the turn when the next segment leans toward it.
    inner = 1.0 if (n1[0] * d2[0] + n1[1] * d2[1]) > 0 else -1.0
    outer = -inner
    elbow = intersect(off(p0, n1, inner), d1, off(p2, n2, inner), d2)
    # Vertices in drawing order; "arc" marks a round cap or join into that vertex.
    ring: list[tuple[tuple[float, float], bool]] = [
        (off(p0, n1, inner), True),
        (elbow, False),
        (off(p2, n2, inner), False),
        (off(p2, n2, outer), True),
        (off(p1, n2, outer), False),
        (off(p1, n1, outer), True),
        (off(p0, n1, outer), False),
    ]
    area = sum(
        a[0] * b[1] - b[0] * a[1]
        for (a, _), (b, _) in zip(ring, ring[1:] + ring[:1])
    )
    if area > 0:
        # Positive shoelace area is clockwise on a y-down canvas; flip it so the
        # tick punches a hole in the clockwise cross under nonzero fill.
        points = [p for p, _ in ring]
        arcs = [a for _, a in ring]
        points.reverse()
        arcs = arcs[1:] + arcs[:1]
        arcs.reverse()
        ring = list(zip(points, arcs))
    r = fmt(half)

    def pt(p: tuple[float, float]) -> str:
        return f"{fmt(p[0])} {fmt(p[1])}"

    path = [f"M{pt(ring[0][0])}"]
    for point, arc in ring[1:] + ring[:1]:
        path.append(f"A{r} {r} 0 0 0 {pt(point)}" if arc else f"L{pt(point)}")
    return "".join(path) + "Z"


# Master construction on a 256 grid: arms 80 wide, reach 112 from centre,
# check stroke 24 wide. See GUIDELINES.md section 2.
MASTER = cross_outline(arm_half=40, reach=112) + check_outline(
    (62, 120), (114, 166), (192, 110), half=12
)
# Small cut for 16 to 31 px: heavier arms, heavier and simpler tick.
SMALL = cross_outline(arm_half=46, reach=116) + check_outline(
    (64, 124), (112, 168), (188, 110), half=16
)


def svg(width: float, height: float, body: str, label: str) -> str:
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {fmt(width)} {fmt(height)}" '
        f'role="img" aria-label="{label}"><title>{label}</title>{body}</svg>\n'
    )


def wordmark_path(size: float, origin_x: float, baseline: float) -> tuple[str, float, float]:
    font = TTFont(FONT)
    instantiateVariableFont(font, {"wght": WORDMARK_WEIGHT}, inplace=True)
    glyph_set = font.getGlyphSet()
    cmap = font.getBestCmap()
    hmtx = font["hmtx"]
    upem = font["head"].unitsPerEm
    scale = size / upem
    tracking = TRACKING_EM * upem
    pen = SVGPathPen(glyph_set, fmt)
    cursor = 0.0
    names = [cmap[ord(ch)] for ch in WORDMARK]
    for index, name in enumerate(names):
        transform = (scale, 0, 0, -scale, origin_x + cursor * scale, baseline)
        glyph_set[name].draw(TransformPen(pen, transform))
        cursor += hmtx[name][0]
        if index < len(names) - 1:
            cursor += tracking
    cap_height = font["OS/2"].sCapHeight * scale
    return pen.getCommands(), cursor * scale, cap_height


def write(path: Path, content: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content, encoding="utf-8")
    print(f"wrote {path.relative_to(ROOT)}")


def favicon_svg() -> str:
    # Swaps to the on-dark teal when the browser chrome is dark.
    style = (
        "<style>path{fill:" + TEAL + "}"
        "@media (prefers-color-scheme:dark){path{fill:" + TEAL_ON_DARK + "}}</style>"
    )
    return svg(GRID, GRID, style + f'<path d="{SMALL}"/>', "ClaimSmart")


def main() -> None:
    symbols = {
        "color": TEAL,
        "on-dark": TEAL_ON_DARK,
        "black": BLACK,
        "white": WHITE,
    }
    for name, fill in symbols.items():
        suffix = "" if name == "color" else f"-{name}"
        write(
            BRAND / f"claimsmart-symbol{suffix}.svg",
            svg(GRID, GRID, f'<path fill="{fill}" d="{MASTER}"/>', "ClaimSmart"),
        )
    write(
        BRAND / "claimsmart-symbol-small.svg",
        svg(GRID, GRID, f'<path fill="{TEAL}" d="{SMALL}"/>', "ClaimSmart"),
    )

    # App tile: white mark on a teal squircle, 20 percent safe padding.
    tile = (
        f'<rect width="{GRID}" height="{GRID}" rx="56" fill="{TEAL}"/>'
        f'<path fill="{WHITE}" transform="translate(38.4 38.4) scale(0.7)" d="{SMALL}"/>'
    )
    write(BRAND / "claimsmart-app-tile.svg", svg(GRID, GRID, tile, "ClaimSmart"))

    # Horizontal lockup: symbol 256, gap 56 (0.7 x arm width), cap height 112.
    font_size = 112 / 0.745
    gap = 56
    text_x = GRID + gap
    baseline = CENTER + 56
    text_path, text_width, _ = wordmark_path(font_size, text_x, baseline)
    width = math.ceil(text_x + text_width + 4)
    lockups = {
        "color": (TEAL, INK),
        "on-dark": (TEAL_ON_DARK, INK_ON_DARK),
        "black": (BLACK, BLACK),
        "white": (WHITE, WHITE),
    }
    for name, (mark, ink) in lockups.items():
        suffix = "" if name == "color" else f"-{name}"
        body = f'<path fill="{mark}" d="{MASTER}"/><path fill="{ink}" d="{text_path}"/>'
        write(BRAND / f"claimsmart-horizontal{suffix}.svg", svg(width, GRID, body, "ClaimSmart"))

    word_path, word_width, _ = wordmark_path(font_size, 0, 112 + 8)
    write(
        BRAND / "claimsmart-wordmark.svg",
        svg(math.ceil(word_width + 4), 160, f'<path fill="{INK}" d="{word_path}"/>', "ClaimSmart"),
    )

    write(BRAND / "favicon.svg", favicon_svg())
    write(PUBLIC / "favicon.svg", favicon_svg())
    write(APP / "icon.svg", favicon_svg())
    write(
        PUBLIC / "claimsmart-symbol.svg",
        svg(GRID, GRID, f'<path fill="{TEAL}" d="{MASTER}"/>', "ClaimSmart"),
    )
    write(
        PUBLIC / "claimsmart-horizontal.svg",
        svg(
            width,
            GRID,
            f'<path fill="{TEAL}" d="{MASTER}"/><path fill="{INK}" d="{text_path}"/>',
            "ClaimSmart",
        ),
    )


if __name__ == "__main__":
    main()
