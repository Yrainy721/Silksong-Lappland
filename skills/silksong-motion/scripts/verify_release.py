"""Read-only verification for Lappland live and dual-skin distribution ZIPs. Python 3.9+."""
import argparse
import hashlib
from pathlib import Path
import re
import sys
import zipfile


def digest(stream):
    h = hashlib.sha256()
    for block in iter(lambda: stream.read(1024 * 1024), b""):
        h.update(block)
    return h.hexdigest()


def check(archive, manifest, game):
    sums = [line.split(maxsplit=1) for line in manifest.read_text("utf-8-sig").splitlines()]
    hashes = [row[0].lower() for row in sums if len(row) == 2 and row[1].lstrip("*") == archive.name]
    if len(hashes) != 1 or not re.fullmatch("[0-9a-f]{64}", hashes[0]):
        raise ValueError("Expected a single SHA-256 entry for " + archive.name)
    with archive.open("rb") as fp:
        if digest(fp) != hashes[0]:
            raise ValueError("SHA-256 mismatch")
    live = archive.name in {
        "Silksong-Lappland-v0.6.8-Default.zip",
        "Silksong-Lappland-v0.6.9-Default.zip",
        "Silksong-Lappland-v0.6.10-Default.zip",
        "Silksong-Lappland-v0.6.11-Default.zip",
    }
    roots = ["Packs/Lappland_Default/"]
    plugins = ["LapplandTitle", "LapplandLace"]
    required = {"Packs/Lappland_Default/Stitchwork/pack.json"}
    if live:
        plugins.append("LapplandMotionLive")
        required.update({"BepInEx/plugins/LapplandMotionLive/LapplandDefault.lsr",
                         "BepInEx/plugins/LapplandMotionLive/LapplandPages.lpa"})
    else:
        roots.append("Packs/Lappland_ElegantOmen/")
        plugins.append("LapplandAir")
        required.update({"README.md", "Packs/Lappland_ElegantOmen/Stitchwork/pack.json"})
    for name in plugins:
        prefix = "BepInEx/plugins/" + name + "/"
        roots.append(prefix)
        required.add(prefix + name + ".dll")
    seen = set()
    checked = 0
    with zipfile.ZipFile(archive) as z:
        for item in z.infolist():
            key = item.filename
            parts = key.rstrip("/").split("/")
            if (any(part in ("", ".", "..") or part.endswith((" ", ".")) for part in parts)
                    or "\\" in key or ":" in key or key.casefold() in seen
                    or (item.external_attr >> 16) & 0o170000 == 0o120000):
                raise ValueError("Unexpected or duplicate path " + key)
            seen.add(key.casefold())
            if item.is_dir():
                continue
            if key != "README.md" and not key.startswith(tuple(roots)):
                raise ValueError("Unexpected file " + key)
            required.discard(key)
            with z.open(item) as source:
                expected = digest(source)  # Read through EOF, checking the ZIP CRC.
            if key == "README.md":
                continue
            if game:
                local = game.joinpath(*parts).resolve()
                if game not in local.parents:
                    raise ValueError("Installed path outside game directory " + key)
                with local.open("rb") as installed:
                    if digest(installed) != expected:
                        raise ValueError("Installed file mismatch " + key)
            checked += 1
    if live and checked != 666:
        raise ValueError("Expected 666 mod files in " + archive.name)
    if required:
        raise ValueError("Missing " + ", ".join(sorted(required)))
    print("SHA-256 OK", hashes[0])
    print(checked, "mod files verified", "(including installed copies)" if game else "(archive only)")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("zip", type=Path)
    parser.add_argument("--sums", type=Path, help="Default: SHA256SUMS.txt next to ZIP")
    parser.add_argument("--game", type=Path, help="Also compare each expected installed file")
    args = parser.parse_args()
    try:
        check(args.zip, args.sums or args.zip.with_name("SHA256SUMS.txt"),
              args.game.resolve() if args.game else None)
    except (ValueError, OSError, zipfile.BadZipFile, RuntimeError) as exc:
        sys.exit("Verification failed: " + str(exc))
