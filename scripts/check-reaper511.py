"""Match the in-memory stock effect bands to the Unity readbacks for both facings."""
import argparse
import hashlib
import io
import json
import math
import runpy
import struct
from pathlib import Path

from PIL import Image

from scan import ROOT, read_game

scan = runpy.run_path(str(ROOT / "scripts/scan-reaper511.py"))
folder = ROOT / "output/Lappland-0.5.11"
combat = folder / "Combat"


def load_frames(style, pack):
    payload = (combat / (style+"-AttackReadback.bin")).read_bytes()
    checks = json.loads((combat / (style+"-attacks.json")).read_text(encoding="utf8"))
    assert checks["sha256"] == pack
    assert hashlib.sha256(payload).hexdigest().upper() == checks["samples"]
    table = (combat / (style+"-FrameReadback.tsv")).read_text(encoding="utf-8-sig").splitlines()
    offset, frames = 0, {}
    while offset < len(payload):
        cell, size = struct.unpack_from("<II", payload, offset)
        offset += 8
        lib, name, i, _, face = table[cell].split("\t")[:5]
        assert size and offset+size <= len(payload)
        if lib == scan["LIB"] and name in scan["ROUTES"]:
            key = name, int(i), int(face)
            assert key not in frames
            with Image.open(io.BytesIO(payload[offset:offset+size])) as image:
                assert image.size == (320, 320)
                frames[key] = image.getchannel("A").tobytes()
        offset += size
    assert len(frames) == (8+7+7)*4
    return frames, checks["samples"]


def run(game):
    version, *_ = read_game(game)
    manifest = json.loads((folder / "版本比对.json").read_text(encoding="utf8"))
    assert version == manifest["game"]
    effects = list(scan["bands"](game / "Hollow Knight Silksong_Data/StreamingAssets/aa/StandaloneWindows64"))
    for style in ("base", "boc"):
        sha, poses = scan["read_checks"](folder, style)
        assert sha == next(p["sha256"] for p in manifest["packs"] if p["id"] == style)
        frames, samples = load_frames(style, sha)
        report = []
        for name, side, i, fi, start, end, points in effects:
            # The original effect is independent from the mod. Use only the
            # pixels near the measured tip. Ignore hair, fingers and body.
            for face in range(4):
                q = "main" if face < 2 else "air"
                x, y = poses[name, i, q][side]["tip"]
                sign = 1 if face % 2 else -1
                alpha = frames[name, i, face]
                # Project the local effect pixels into the half-scale QA camera.
                common = []
                for u, v in points:
                    d = math.hypot(u-x, v-y)
                    if d > 5:
                        continue
                    col, row = math.floor(160 + sign*u/2), math.floor(160 + v/2)
                    if alpha[320*row+col] >= 96:
                        common.append(d)
                assert common, (style, name, i, fi, face)
                report.append(dict(body=name, i=i, fx=fi, q=q, facing=sign,
                                   begin=round(start, 3), end=round(end, 3),
                                   distancePx=round(min(common), 3)))
        peak = max(r["distancePx"] for r in report)
        assert len(report) == 60 and peak < 4
        result = dict(sha256=sha, samples=samples, game=version, count=len(report), worstPx=peak,
                      scope="Unity sprite readbacks with registered offline effect masks, standard reach, synchronized starts",
                      samplesByInterval=report)
        (combat / (style+"-reaper-overlay.json")).write_text(json.dumps(result, indent=2), encoding="utf8")
        print(style, len(report), "overlapping intervals, worst tip-to-overlap distance", peak, "native px")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("game", type=Path)
    run(parser.parse_args().game)
