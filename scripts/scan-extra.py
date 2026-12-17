"""Read player animation timing and registration from the local game, without textures."""
import argparse
import json
import re
from pathlib import Path

import UnityPy

from scan import ROOT, geometry, read_game


# Only the player's body gets new poses. The other clips on the same libraries
# animate effects, collectables or dummy objects, sometimes using shared frames.
CRESTS = {
    "Hornet CrestWeapon Shaman Anim": 11,
    "Hornet CrestWeapon Dagger Anim": 14,
    "Hornet CrestWeapon Drill Lance Anim": 17,
    "Hornet CrestWeapon Whip Anim": 15,
    "Hornet CrestWeapon Scythe Anim": 17,
    "Hornet CrestWeapon Warrior Anim": 29,
}
EFFECT = re.compile(r"Effect|Efct|^Bundle |PodDummy", re.IGNORECASE)


def has_field(obj, key):
    return obj.type.name == "MonoBehaviour" and any(
        field.m_Name == key for field in obj.serialized_type.node.m_Children
    )


def read_collections(base):
    # A clip can refer to several collections, including other crests.
    tables = {}
    for bundle in sorted(base.glob("herocollections*.bundle")) + sorted(base.glob("herostaticpatch*.bundle")):
        env = UnityPy.load(str(bundle))
        for obj in env.objects:
            if has_field(obj, "spriteDefinitions"):
                table = obj.read_typetree()
                key = (obj.assets_file.name.casefold(), obj.path_id)
                tables[key] = (table["spriteCollectionName"], table["spriteDefinitions"])
    return tables


def read_clip(library, clip, tables, cabs):
    frames = []
    sprites = {}
    for index, frame in enumerate(clip["frames"]):
        ref = frame["spriteCollection"]
        coll, definitions = tables[cabs[ref["m_FileID"]], ref["m_PathID"]]
        slot = definitions[frame["spriteId"]]
        sprite = slot["name"]
        if not sprite:
            # Whip's Revenge Slash has anonymous empty slots. Stitchwork cannot
            # address them by name. Leave their original timing/events intact.
            continue
        key = coll + "|" + sprite
        event = bool(frame["triggerEvent"])
        frames.append({
            "id": key, "coll": coll, "sprite": sprite, "event": event, "index": index,
            "step": event and frame["eventInfo"] == "Footstep",
        })
        box = geometry(slot)
        if sprites.setdefault(key, box) != box:
            raise ValueError(f"同名精灵的几何数据不一致 {library}/{clip['name']}/{key}")
    if not frames:
        raise ValueError(f"找不到可替换的帧 {library}/{clip['name']}")
    return {
        "library": library, "name": clip["name"], "frames": frames, "sprites": sprites,
        "totalFrames": len(clip["frames"]),
        "fps": clip["fps"], "wrap": clip["wrapMode"],
        "loop": clip["loopStart"] if clip["wrapMode"] == 1 else 0,
    }


def scan_extra(game):
    # Reuse the engine version detection and Knight validation in scan.py.
    version, _engine, knight, *_ = read_game(game)
    base = game / "Hollow Knight Silksong_Data/StreamingAssets/aa/StandaloneWindows64"
    tables = read_collections(base)
    env = UnityPy.load(str(base / "herodynamic_assets_all.bundle"))
    counts = {"Knight": len(knight), **CRESTS}
    libraries = {}
    for obj in env.objects:
        if not has_field(obj, "clips"):
            continue
        data = obj.read_typetree()
        go = data["m_GameObject"]["m_PathID"]
        if not go:
            continue
        owner = obj.assets_file
        library = owner.objects[go].peek_name()
        if library not in counts:
            continue
        cabs = [owner.name.casefold()] + [x.path.rsplit("/", 1)[-1].casefold() for x in owner.externals]
        clips = [
            read_clip(library, c, tables, cabs) for c in data["clips"]
            if c.get("name") and c.get("frames") and (library == "Knight" or not EFFECT.search(c["name"]))
        ]
        if library in libraries or len(clips) != len({c["name"] for c in clips}):
            raise ValueError(f"动画库或片段重名 {library}")
        libraries[library] = clips
    found = {name: len(cs) for name, cs in libraries.items()}
    if found != counts:
        raise ValueError(f"本机动画库数量与已审核版本不一致，请重新检查纹章动作 {found}")
    return {"gameVersion": version, "clips": [clip for name in counts for clip in libraries[name]]}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("game", type=Path, help="含游戏主程序的目录（只读）")
    result = scan_extra(parser.parse_args().game)
    out = ROOT / "data/Lappland/extra.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Silksong {result['gameVersion']} / {len(result['clips'])} clips, "
          f"{sum(len(c['frames']) for c in result['clips'])} named frames")
