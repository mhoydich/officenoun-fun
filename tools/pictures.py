#!/usr/bin/env python3
"""Makes the pictures in art/files out of the coins' own ones.

    python3 tools/pictures.py some/folder

The folder holds the originals, each named after its coin, like REPLYALL.png. Coins that aren't in it
are left alone. Every picture is kept whole. Flat pixel drawings are saved exactly, at their own size,
because they come out at about a kilobyte that way. The others are made 640 pixels across. Only the
picture goes in the file: no dates, no places, no names of programs or people.
Needs Pillow.
"""
import json
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
STAFF = json.loads((ROOT / "data/staff.json").read_text("utf-8"))["staff"]


def flat(image):
    """A drawing in a handful of solid colours, with nothing soft in it."""
    return image.convert("RGB").getcolors(64) is not None


def save(original, path):
    image = Image.open(original)
    image = image.convert("RGBA" if image.mode in ("RGBA", "LA") or "transparency" in image.info else "RGB")
    assert image.width == image.height, f"{original} isn't square"
    how = {"lossless": True, "quality": 60, "method": 4}
    if not flat(image):
        # Print with a paper grain can lose a little more than clean edges can.
        grainy = len(image.convert("RGB").getcolors(1 << 24)) > 10000
        image, how = image.resize((640, 640), Image.LANCZOS), {"quality": 82 if grainy else 88, "method": 6}
    # A new picture made from nothing but the pixels, so nothing else can come along.
    Image.frombytes(image.mode, image.size, image.tobytes()).save(path, "WEBP", **how)
    return image.size


def main():
    folder = Path(sys.argv[1])
    originals = {p.stem: p for p in folder.iterdir() if p.suffix.lower() in (".png", ".jpg", ".jpeg", ".webp")}
    total = 0
    for person in STAFF:
        original = originals.get(person["id"])
        if not original or not person["picture"]:
            continue
        path = ROOT / person["picture"]
        size = save(original, path)
        total += path.stat().st_size
        print(path.relative_to(ROOT), size[0], "by", size[1], path.stat().st_size, "bytes")
    print(total, "bytes altogether")


if __name__ == "__main__":
    main()
