#!/usr/bin/env python3
"""Draws art/staff.png and art/glasses.png.

    python3 tools/draw.py            draws both sheets
    python3 tools/draw.py --check    draws them in memory and says whether the files match

Everybody is put together from four parts (body, accessory, head, glasses), listed in tools/nouns.json.
Their places in the sheets come from "sprite" in data/staff.json. The owl comes last, in three frames.
Needs Pillow and numpy.
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
NOUNS = json.loads((ROOT / "tools/nouns.json").read_text("utf-8"))
STAFF = json.loads((ROOT / "data/staff.json").read_text("utf-8"))
SIZE, ACROSS = 32, 12


def colour(code):
    return tuple(int(code[i:i + 2], 16) for i in (0, 2, 4)) + (255,)


def blank():
    return np.zeros((SIZE, SIZE, 4), np.uint8)


def part(kind, name):
    """One official drawing: a byte for the palette, four for its box, then runs of (how many, which colour)."""
    if kind == "heads" and name == "our-drum":
        return drum()
    data = bytes.fromhex(NOUNS[kind][name])
    top, right, _, left = data[1:5]
    grid, x, y = blank(), left, top
    for count, index in zip(data[5::2], data[6::2]):
        for _ in range(count):
            if index:
                grid[y, x] = colour(NOUNS["palette"][index])
            x += 1
            if x == right:
                x, y = left, y + 1
    return grid


def drum():
    """There's no drum among the official heads, so this one is ours."""
    grid, d = blank(), NOUNS["drum"]
    for y, row in enumerate(d["rows"], d["top"]):
        for x, letter in enumerate(row):
            if letter != ".":
                grid[y, x] = colour(d["colours"][letter])
    return grid


def over(*layers):
    grid = blank()
    for layer in layers:
        seen = layer[..., 3] > 0
        grid[seen] = layer[seen]
    return grid


def noun(parts):
    """Returns the whole person, and the glasses alone."""
    head, glasses, body, accessory = parts
    worn = part("glasses", glasses)
    return over(part("bodies", body), part("accessories", accessory), part("heads", head), worn), worn


def moved(grid, dx, dy, rows):
    out = blank()
    for y in range(*rows):
        for x in range(SIZE):
            if grid[y, x, 3] and 0 <= y + dy < SIZE and 0 <= x + dx < SIZE:
                out[y + dy, x + dx] = grid[y, x]
    return out


def owl_step(side):
    """One step. side is -1 when his weight is on the foot at the left of the picture, 1 when it's on the right.
    He comes up a pixel, leans over the foot he's standing on, and lifts the other one."""
    head, glasses, body, accessory = NOUNS["owl"]
    foot = part("heads", head)[2, 12]
    coat, worn = over(part("bodies", body), part("accessories", accessory)), part("glasses", glasses)
    lifted = slice(16, 32) if side < 0 else slice(0, 16)
    coat[30:, lifted] = 0
    stand, lift = (slice(12, 16), slice(18, 22))[::-side]
    feet = blank()
    feet[31, stand] = foot
    feet[29, lift] = foot
    top = over(part("heads", head), worn)
    whole = over(moved(coat, 0, -1, (25, 32)), moved(coat, side, -1, (21, 25)), moved(top, side, -1, (0, 21)), feet)
    return whole, moved(worn, side, -1, (0, 32))


def sheets():
    # A few people share a drawing, so there are fewer places than people.
    people = [None] * (max(STAFF["owl"]) + 1)
    for person in STAFF["staff"]:
        people[person["sprite"]] = noun(NOUNS["people"][person["id"]])
    for place, frame in zip(STAFF["owl"], (noun(NOUNS["owl"]), owl_step(-1), owl_step(1))):
        people[place] = frame
    down = -(-len(people) // ACROSS)
    out = [np.zeros((down * SIZE, ACROSS * SIZE, 4), np.uint8) for _ in range(2)]
    for i, pair in enumerate(people):
        y, x = i // ACROSS * SIZE, i % ACROSS * SIZE
        for sheet, grid in zip(out, pair):
            sheet[y:y + SIZE, x:x + SIZE] = grid
    return out


def save(grid, path):
    """A small PNG with its own list of colours, colour 0 being clear. Nothing else goes in the file."""
    flat = grid.reshape(-1, 4)
    colours, index = np.unique(flat, axis=0, return_inverse=True)
    assert len(colours) <= 256 and not colours[0].any(), "too many colours, or no clear one"
    image = Image.frombytes("P", grid.shape[1::-1], index.astype(np.uint8).tobytes())
    image.putpalette(colours[:, :3].astype(np.uint8).tobytes())
    image.save(path, optimize=True, transparency=0)


def look(person):
    """The colours the page needs: the rims, and each lens where it isn't plain white and black."""
    _, worn = noun(NOUNS["people"][person["id"]])
    code = lambda y, x: "#%02x%02x%02x" % tuple(worn[y, x, :3])
    rims = [code(11, 12), code(11, 19)]
    lens = [[code(y, x) for x in range(c, c + 4)] for c in (11, 18) for y in range(12, 16)]
    plain = all(row == lens[0] for row in lens) and lens[0][0] == lens[0][1] and lens[0][2] == lens[0][3]
    return rims, [lens[0][0], lens[0][2]] if plain else None


def main():
    check = "--check" in sys.argv
    wrong = []
    for name, grid in zip(("staff", "glasses"), sheets()):
        path = ROOT / f"art/{name}.png"
        if not check:
            save(grid, path)
        if not path.exists() or not np.array_equal(np.asarray(Image.open(path).convert("RGBA")) * (grid[..., 3:] > 0), grid):
            wrong.append(str(path))
        print(path.relative_to(ROOT), grid.shape[1], "by", grid.shape[0], path.stat().st_size if path.exists() else 0, "bytes")
    for person in STAFF["staff"]:
        rims, eyes = look(person)
        want = {"rim": rims[0]}
        if rims[0] != rims[1]:
            want["rims"] = rims
        if eyes != ["#ffffff", "#000000"]:
            want["eyes"] = eyes
        have = {k: person[k] for k in ("rim", "rims", "eyes") if k in person}
        if have != want:
            wrong.append(f'{person["id"]}: data/staff.json says {have}, the drawing says {want}')
    print("\n".join(wrong) or "everything matches")
    return 1 if wrong else 0


if __name__ == "__main__":
    sys.exit(main())
