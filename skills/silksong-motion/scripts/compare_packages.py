"""Compare two Lappland player ZIPs by common scope. Python 3.9+, no extraction."""
import argparse
from pathlib import Path
import sys
import zipfile

BASE = "Packs/Lappland_Default/Stitchwork/"
OTHER = "Packs/Lappland_ElegantOmen/Stitchwork/"
PLUGINS = "BepInEx/plugins/"
TITLE = PLUGINS + "LapplandTitle/boc.png"
SHARED = {
    BASE + "pack.json",
    PLUGINS + "LapplandLace/LapplandLace.dll",
    PLUGINS + "LapplandTitle/LapplandTitle.dll",
}
LIVE = PLUGINS + "LapplandMotionLive/"
LIVE_FILES = {LIVE + n for n in ("LapplandMotionLive.dll", "LapplandDefault.lsr", "LapplandPages.lpa")}
LEGACY_FILES = {OTHER + "pack.json", TITLE, PLUGINS + "LapplandAir/LapplandAir.dll"}


def measure(path):
    """Count bytes from the central directory only. Integrity is verified separately."""
    seen, common, clips = set(), 0, 0
    with zipfile.ZipFile(path) as archive:
        for entry in archive.infolist():
            if entry.is_dir():
                continue
            name = entry.filename
            if name in seen:
                raise ValueError("Duplicate entry " + name)
            seen.add(name)
            if name == "README.md" or name == TITLE or name.startswith(OTHER):
                continue
            if not name.startswith((BASE, PLUGINS)):
                raise ValueError("Not a supported player archive, unexpected entry " + name)
            common += entry.file_size
            if name.startswith(BASE + "Sprites/") and "/Clips/" in name and name.endswith(".png"):
                clips += 1
    legacy = LEGACY_FILES <= seen and not LIVE_FILES.intersection(seen)
    live = LIVE_FILES <= seen and not LEGACY_FILES.intersection(seen)
    if not (live or legacy) or not SHARED <= seen or not clips:
        raise ValueError("Expected a complete default live or two-outfit release ZIP")
    return path.stat().st_size, common, clips


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("previous", type=Path)
    parser.add_argument("current", type=Path)
    args = parser.parse_args()
    before, after = measure(args.previous), measure(args.current)
    for name, old, new in zip(("ZIP", "Default + plugins", "Standalone clip PNGs"), before, after):
        def display(count):
            if name == "Standalone clip PNGs":
                return str(count)
            return f"{count} bytes ({count / (1024 ** 2):.1f} MiB)"
        print(f"{name}: {display(old)} -> {display(new)} ({(new/old-1)*100:+.1f}%)")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, zipfile.BadZipFile) as exc:
        sys.exit("Comparison failed: " + str(exc))
