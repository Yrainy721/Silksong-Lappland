"""Check Reaper tips against the local in-memory alpha mask. No game artwork is saved."""
import argparse
import json
import math
import runpy
from pathlib import Path

import UnityPy
from scan import ROOT, geometry, read_game

has_field = runpy.run_path(str(ROOT / "scripts/scan-extra.py"))["has_field"]
LIB = "Hornet CrestWeapon Scythe Anim"
# HeroController.Attack selects the slash object then flips altAttack.
# HeroAnimationController.UpdateAnimation reads the resulting flag.
ROUTES = {
    "SlashAlt": ("NormalSlashObject", "SlashEffect", "f"),
    "Slash": ("AlternateSlashObject", "SlashEffectAlt", "n"),
    "UpSlash": ("UpSlashObject", "UpSlashEffect", "f"),
}


def obj(origin, ref):
    assert ref["m_FileID"] == 0 and ref["m_PathID"]
    return origin.assets_file.objects[ref["m_PathID"]]


def registration(base):
    env = UnityPy.load(str(base / "heroloading_assets_all.bundle"))
    hero = next(o for o in env.objects if has_field(o, "RUN_SPEED") and has_field(o, "configs"))
    group = next(g for g in hero.read_typetree()["configs"]
                 if g["ActiveRoot"]["m_PathID"] and obj(hero, g["ActiveRoot"]).peek_name() == "Scythe")
    assert not group["AltUpSlashObject"]["m_PathID"]
    result = {}
    for name, (key, effect, _) in ROUTES.items():
        go = obj(hero, group[key])
        comps = [obj(go, c["component"]) for c in go.read_typetree()["m_Component"]]
        tr = next(o.read_typetree() for o in comps if o.type.name == "Transform")
        slash = next(o.read_typetree() for o in comps if has_field(o, "animName"))
        assert slash["animName"] == effect and slash["isAffectedByQuickening"]
        quat = tr["m_LocalRotation"]
        assert abs(quat["x"]) + abs(quat["y"]) < 1e-6
        angle = 2 * math.atan2(quat["z"], quat["w"])
        result[name] = (tr["m_LocalPosition"], slash["scale"], angle)
    return result


def animation(base):
    env = UnityPy.load(str(base / "herodynamic_assets_all.bundle"))
    lib = next(o for o in env.objects if has_field(o, "clips") and
               o.read_typetree()["m_GameObject"]["m_PathID"] and
               obj(o, o.read_typetree()["m_GameObject"]).peek_name() == LIB)
    return {c["name"]: c for c in lib.read_typetree()["clips"] if c["frames"]}


def samples(tex, slot, transform):
    # tk2d packs some rectangles transposed. Follow the UV basis for the
    # lower-left, lower-right and upper-left, including mirrored UV axes.
    left, bottom, right, top = geometry(slot)["box"]
    width, height = right-left, top-bottom
    if width == height == 1:
        return []
    w, h = tex.size
    data = tex.load()
    (u, v), (u1, v1), (u2, v2) = [(round(p["x"]*w), round(p["y"]*h)) for p in slot["uvs"][:3]]
    ux, vx = round((u1-u)/width), round((v1-v)/width)
    uy, vy = round((u2-u)/height), round((v2-v)/height)
    assert abs(ux*vy-uy*vx) == 1 and slot["texelSize"]["x"] == slot["texelSize"]["y"]
    origin, scale, angle = transform
    co, si = math.cos(angle), math.sin(angle)
    px = slot["texelSize"]["x"]
    pts = []
    for i in range(width):
        for j in range(height):
            tx = u + ux*i + uy*j + min(0, ux) + min(0, uy)
            ty = v + vx*i + vy*j + min(0, vx) + min(0, vy)
            if data[tx, h-1-ty][3] < 128:
                continue
            x = (left+i+.5)*scale["x"]
            y = (bottom+j+.5)*scale["y"]
            # Default facing is left. Work in rig space (+x right, +y down).
            pts.append((-origin["x"]/px - x*co + y*si, -origin["y"]/px - x*si - y*co))
    return pts


def bands(base):
    transforms = registration(base)
    clips = animation(base)
    env = UnityPy.load(str(base / "herocollections_assets_crestreaper.bundle"))
    col = next(o for o in env.objects if has_field(o, "spriteDefinitions"))
    sprites = col.read_typetree()["spriteDefinitions"]
    texture = next(o for o in env.objects if o.type.name == "Texture2D").read().image
    for name, (_, effect, side) in ROUTES.items():
        motion, flash = clips[name], clips[effect]
        fps, rate = motion["fps"], flash["fps"]
        assert rate == 24 and fps == (24 if name == "UpSlash" else 20)
        for fi, frame in enumerate(flash["frames"]):
            assert col.path_id == frame["spriteCollection"]["m_PathID"]
            slot = sprites[frame["spriteId"]]
            pts = samples(texture, slot, transforms[name])
            if not pts:
                continue
            for i, body in enumerate(motion["frames"]):
                start = max(i/fps, fi/rate)
                end = min((i+1)/fps, (fi+1)/rate)
                if end-start <= 1e-6:
                    continue
                # Repeated body cells resolve to the first matching address.
                index = next(j for j, cell in enumerate(motion["frames"])
                             if cell["spriteId"] == body["spriteId"] and cell["spriteCollection"] == body["spriteCollection"])
                yield name, side, index, fi, 1000*start, 1000*end, pts


def read_checks(folder, style):
    study = json.loads((folder / (style+"-attacks.json")).read_text(encoding="utf8"))
    return study["sha256"], {(r["name"], r["i"], r["q"]): r["after"] for r in study["checks"]
                            if r["library"] == LIB and r["name"] in ROUTES}


def scan(game):
    version, *_ = read_game(game)
    folder = ROOT / "output/Lappland-0.5.11"
    baseline = ROOT / "output/Lappland-0.5.10"
    report = json.loads((folder / "版本比对.json").read_text(encoding="utf8"))
    assert version == report["game"]
    masks = list(bands(game / "Hollow Knight Silksong_Data/StreamingAssets/aa/StandaloneWindows64"))
    for style in ("base", "boc"):
        sha, measured = read_checks(folder, style)
        before, previous = read_checks(baseline, style)
        pack = next(s for s in report["packs"] if s["id"] == style)
        assert sha == pack["sha256"] and before == pack["oldSHA256"]
        rows = []
        for name, side, i, fi, start, end, points in masks:
            for q in ("main", "air"):
                def distance(group, hand):
                    x, y = group[name, i, q][hand]["tip"]
                    return round(min(math.hypot(u-x, v-y) for u, v in points), 3)
                rows.append(dict(name=name, q=q, body=i, fx=fi, startMs=round(start, 4),
                                 endMs=round(end, 4), gap=distance(measured, side),
                                 previousGap=distance(previous, side),
                                 previousClosest=min(distance(previous, "f"), distance(previous, "n"))))
        assert len(rows) == 30
        summary = {}
        for name in ROUTES:
            scene = [v for v in rows if v["name"] == name]
            def mean(k):
                return round(sum(v[k]*(v["endMs"]-v["startMs"]) for v in scene) /
                             sum(v["endMs"]-v["startMs"] for v in scene), 3)
            peak = max(v["gap"] for v in scene)
            summary[name] = dict(meanPx=mean("gap"), maxPx=peak, previousMeanPx=mean("previousGap"),
                                 previousBestHandMeanPx=mean("previousClosest"))
            print(style, name, summary[name])
        record = dict(sha256=sha, before=before, game=version, alpha=128, units="native px",
                      scope="standard reach, synchronized clip clocks, offline", summary=summary, measurements=rows)
        (folder / (style+"-reaper.json")).write_text(json.dumps(record, indent=2), encoding="utf8")
        for name, item in summary.items():
            assert item["meanPx"] < item["previousBestHandMeanPx"] and item["maxPx"] < 1.0, name


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("game", type=Path)
    scan(parser.parse_args().game)
