#!/usr/bin/env python3
"""Writes game/assets/svg/atlas/story/book.svg: the book on story page 20,
drawn as the published cover of The Equation for Hope (charcoal, white title,
teal HOPE, coral subtitle, and the small coral hen by the author's name). The
build's resvg has no text or image support, so every letter is a stroked path."""
import pathlib

BG, TEAL, CORAL, WHITE, RULE = "#333333", "#00c8ca", "#e8776a", "#ffffff", "#e0decf"

def f(v):
    return ("%.2f" % v).rstrip("0").rstrip(".")

# Letter skeletons in a unit box (x right, y down). Each is (width, [strokes]);
# a stroke is a list of commands: ("M"|"L", x, y) or ("A", rx, ry, sweep, x, y).
def L(*pts):
    return [("M",) + pts[0]] + [("L",) + p for p in pts[1:]]

def oval(w):
    return [("M", w / 2, 0), ("A", w / 2, 0.5, 1, w / 2, 1), ("A", w / 2, 0.5, 1, w / 2, 0), ("Z",)]

GLYPHS = {
    "T": (0.80, [L((0, 0), (0.80, 0)), L((0.40, 0), (0.40, 1))]),
    "H": (0.84, [L((0, 0), (0, 1)), L((0.84, 0), (0.84, 1)), L((0, 0.5), (0.84, 0.5))]),
    "E": (0.70, [L((0.70, 0), (0, 0), (0, 1), (0.70, 1)), L((0, 0.5), (0.60, 0.5))]),
    "F": (0.68, [L((0.68, 0), (0, 0), (0, 1)), L((0, 0.5), (0.56, 0.5))]),
    "I": (0.0, [L((0, 0), (0, 1))]),
    "N": (0.86, [L((0, 1), (0, 0), (0.86, 1), (0.86, 0))]),
    "A": (0.92, [L((0, 1), (0.46, 0), (0.92, 1)), L((0.17, 0.64), (0.75, 0.64))]),
    "O": (0.96, [oval(0.96)]),
    "Q": (0.96, [oval(0.96), L((0.58, 0.66), (0.98, 1.03))]),
    "U": (0.84, [[("M", 0, 0), ("L", 0, 0.60), ("A", 0.42, 0.40, 0, 0.84, 0.60), ("L", 0.84, 0)]]),
    "R": (0.78, [[("M", 0, 1), ("L", 0, 0), ("L", 0.50, 0), ("A", 0.28, 0.27, 1, 0.50, 0.54), ("L", 0, 0.54)],
                 L((0.46, 0.54), (0.80, 1))]),
    "P": (0.76, [[("M", 0, 1), ("L", 0, 0), ("L", 0.46, 0), ("A", 0.30, 0.29, 1, 0.46, 0.58), ("L", 0, 0.58)]]),
}

# pairs whose shapes leave a hole between them at the plain spacing
KERN = {"UA": -0.10, "AT": -0.26, "QU": -0.04}

def word(text, x, y, width, h, sw, colour, gap=0.24, join="miter", cap="butt"):
    """Letters fitted into the box x..x+width, y..y+h; the stroke's outer
    edge lands on the box, so the skeleton is drawn half a stroke in."""
    kerns = [KERN.get(a + b, 0.0) for a, b in zip(text, text[1:])] + [0.0]
    natural = sum(GLYPHS[c][0] for c in text) + gap * (len(text) - 1) + sum(kerns)
    ih = h - sw                       # skeleton height
    # letter boxes share what is left once every letter has had its stroke
    k = (width - sw * len(text)) / (natural * 1.0)
    out, cx = [], x
    for c, kern in zip(text, kerns):
        w, strokes = GLYPHS[c]
        px = lambda u: cx + sw / 2 + u * k
        py = lambda v: y + sw / 2 + v * ih
        d = []
        for s in strokes:
            for cmd in s:
                if cmd[0] in "ML":
                    d.append("%s%s %s" % (cmd[0], f(px(cmd[1])), f(py(cmd[2]))))
                elif cmd[0] == "A":
                    d.append("A%s %s 0 0 %d %s %s" % (f(cmd[1] * k), f(cmd[2] * ih), cmd[3], f(px(cmd[4])), f(py(cmd[5]))))
                else:
                    d.append("Z")
        out.append(" ".join(d))
        cx += w * k + sw + (gap + kern) * k
    return '<path d="%s" fill="none" stroke="%s" stroke-width="%s" stroke-linejoin="%s" stroke-miterlimit="2" stroke-linecap="%s"/>' % (
        " ".join(out), colour, f(sw), join, cap)

def greeking(words, x, y, width, h, colour, opacity=1.0):
    """Lines too small to letter: one rounded bar per word, sized by its length."""
    letters = sum(len(w) for w in words) + 0.8 * (len(words) - 1)
    unit = width / letters
    d, cx = [], x
    for w in words:
        d.append("M%s %s h%s" % (f(cx + h / 2), f(y + h / 2), f(max(len(w) * unit - h, 0.01))))
        cx += (len(w) + 0.8) * unit
    op = "" if opacity >= 1 else ' opacity="%s"' % f(opacity)
    return '<path d="%s" fill="none" stroke="%s" stroke-width="%s" stroke-linecap="round"%s/>' % (" ".join(d), colour, f(h), op)

OX, OY = 11, 8          # the cover's corner inside the sprite; the cover is 100 x 150
def X(v): return OX + v
def Y(v): return OY + v

parts = []
# what shows of the pages, down the fore edge and along the foot
parts.append('<rect x="%s" y="%s" width="100" height="150" rx="2.4" fill="#efe6cf" stroke="#3b3a52" stroke-width="2.2"/>' % (f(X(4.2)), f(Y(3.4))))
parts.append('<path d="M%s %s v141 M%s %s h-91" fill="none" stroke="#cdbf9c" stroke-width="0.9"/>' % (f(X(102.4)), f(Y(7)), f(X(97)), f(Y(151.6))))
# the cover
parts.append('<rect x="%s" y="%s" width="100" height="150" rx="2.4" fill="%s" stroke="#1b1b22" stroke-width="2.4"/>' % (f(X(0)), f(Y(0)), BG))
parts.append('<path d="M%s %s v147.6" stroke="#262626" stroke-width="1"/>' % (f(X(3.6)), f(Y(1.2))))
# the title, as it is set on the cover
parts.append(word("THE", X(9.2), Y(17.8), 16.4, 5.6, 1.25, WHITE))
parts.append(word("EQUATION", X(9.2), Y(27), 74.5, 9.5, 2.0, WHITE))
parts.append(word("FOR", X(9.2), Y(41), 17.6, 5.6, 1.25, WHITE))
parts.append(word("HOPE", X(9.2), Y(51.4), 82, 32.6, 6.6, TEAL, gap=0.19))
# the subtitle, the equation between its two rules, and the author's name
parts.append(greeking(["A", "BIBLICAL", "GUIDE"], X(9.2), Y(90.4), 52, 3.3, CORAL))
parts.append(greeking(["FOR", "FINDING", "HOPE"], X(9.2), Y(96.4), 55.5, 3.3, CORAL))
parts.append(greeking(["IN", "EVERY", "SITUATION"], X(9.2), Y(102.4), 59.5, 3.3, CORAL))
parts.append('<path d="M%s %s h82 M%s %s h82" stroke="%s" stroke-width="0.6"/>' % (f(X(9.2)), f(Y(114.2)), f(X(9.2)), f(Y(123.4)), RULE))
parts.append(greeking(["TRUST", "+", "JOY", "+", "PEACE", "="], X(9.2), Y(117.5), 66, 2.4, WHITE, 0.92))
parts.append(greeking(["HOPE"], X(77.6), Y(117.2), 13.6, 3.0, WHITE))
parts.append(greeking(["MEGAN", "HEIKKILA"], X(9.2), Y(138.6), 43, 2.6, WHITE))
# the hen on the cover: small, coral, beside the name
hx, hy, hs = X(54.4), Y(132.4), 1.0
parts.append(
    '<g transform="translate(%s %s) scale(%s)" fill="%s" stroke="%s" stroke-linecap="round" stroke-linejoin="round">'
    '<path d="M1.3 4.1 L3.7 2.9 L5.6 5 L3.1 6.9 Z" stroke-width="0.5"/>'
    '<circle cx="2.5" cy="3.3" r="1.55" stroke="none"/>'
    '<path d="M1.2 2.9 L-0.1 3.5 L1.2 4 Z" stroke-width="0.3"/>'
    '<path d="M1.6 1.9 q0.3 -1 1 -0.3 q0.5 -0.9 1.1 0.1 q0.6 -0.4 0.5 0.6" stroke-width="0.7" fill="none"/>'
    '<ellipse cx="5.7" cy="6.8" rx="3.7" ry="3" stroke="none"/>'
    '<path d="M7.4 5.2 L10.2 1.9 L9.9 7.4 Z" stroke-width="0.6"/>'
    '<path d="M4.9 9.4 L4.7 11.7 M4.7 11.7 l-1.1 0.2 M6.5 9.5 L6.6 11.7 M6.6 11.7 l-1.1 0.2" fill="none" stroke-width="0.7"/>'
    '</g>' % (f(hx), f(hy), f(hs), CORAL, CORAL))

W, H = 124, 176
svg = """<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 %d %d">
  <!-- the book she is in, drawn as its published cover (made by tools/book_svg.py: the
       build's resvg has no text support, so the lettering is stroked paths) -->
  <ellipse cx="64" cy="169" rx="48" ry="5.4" fill="#000" opacity="0.16"/>
  <g transform="rotate(-4 62 86)">
    %s
  </g>
</svg>
""" % (round(W * 2.6), round(H * 2.6), W, H, "\n    ".join(parts))
OUT = pathlib.Path(__file__).resolve().parent.parent / "game/assets/svg/atlas/story/book.svg"
OUT.write_text(svg)
print("wrote", OUT, len(svg), "bytes")
