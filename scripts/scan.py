"""Read only the animation timing and sprite registration metadata. Never export textures."""
import argparse
import csv
import json
import re
import warnings
from pathlib import Path
import UnityPy

ROOT = Path(__file__).resolve().parents[1]
CLIPS = {
    "Idle": "待机", "Turn": "转身", "Walk": "步行", "Idle To Run": "起步",
    "Run": "奔跑", "Run To Idle": "收步", "Sprint": "疾跑", "Sprint To Run": "减速",
    "Dash": "地面冲刺", "Dash To Idle": "冲刺急停", "Air Dash": "空中冲刺",
    "Airborne": "起跳与滞空", "Fall": "下落", "Land": "落地", "HardLand": "重落地",
    "Hop": "小跳", "Double Jump": "二段跳", "Wall Slide": "滑墙", "Walljump": "蹬墙跳",
    "Slash": "平击一", "SlashAlt": "平击二", "UpSlash": "上劈",
    "Dash Attack Antic": "冲刺攻击准备", "Dash Attack": "冲刺攻击", "Dash Attack Recover": "冲刺攻击收势",
    "DownSpike Antic": "斜下劈准备", "DownSpike": "斜下劈", "Downspike Recovery": "空中收势",
    "Downspike Recovery Land": "下劈落地", "Recoil": "受击",
}
MORE = {
    "TurnToIdle":"转身站稳", "Run Q":"快速奔跑", "Run To Idle C":"奔跑急停",
    "Sprint Turn":"疾跑转身", "Sprint Skid To Run":"滑步接跑", "Sprint Bonk":"疾跑碰壁",
    "Sprint Backflip":"翻身", "Sprint Air":"疾跑跃起", "Sprint Air Short":"疾跑小跳",
    "Sprint Air Loop":"疾跑滞空", "Land to Sprint":"落地疾跑", "HardLand Quick":"快速落地",
    "Wallrun":"沿墙跑", "Wallrun Antic":"沿墙起步", "Wall Cling":"贴墙",
    "Walljump Antic":"蹬墙准备", "Wall Scramble":"攀墙", "Wall Slash":"墙上攻击",
    "Dash Down":"向下冲刺", "Dash Down End":"俯冲结束", "Dash Down Land":"俯冲落地",
    "DownSpikeBounce 1":"反弹翻转", "DownSpikeBounce 2":"反弹回正",
    "Slash Land Run":"平击接跑一", "Slash Land Run Alt":"平击接跑二", "Slash_Charged":"蓄力攻击",
    "Dash Attack Antic Long":"冲刺攻击长准备", "Dash Attack Antic Short":"冲刺攻击短准备",
    "BindCharge Ground":"地面缚丝准备", "BindCharge Air":"空中缚丝准备",
    "BindBurst Ground":"地面缚丝释放", "BindBurst Air":"空中缚丝释放",
    "BindCancel Ground":"地面缚丝取消", "BindCancel Air":"空中缚丝取消", "Bind Silk":"缚丝",
    "Recoil Twirl":"受击翻转", "Idle Hurt":"受伤待机", "Hurt To Idle":"恢复站立",
    "LookDown":"低头", "LookDownEnd":"抬头回正", "LookUp":"抬头", "LookUpEnd":"目视前方",
    "Death":"倒下", "Sit":"坐下", "Sit Idle":"坐姿休息", "Sit Fall Asleep":"坐姿小憩",
    "Get Off":"起身", "Sitting Asleep":"睡着", "TurnToBG":"转向背面", "TurnFromBG":"转回正面",
}
def read_library(file):
    env = UnityPy.load(str(file))
    for obj in env.objects:
        if obj.type.name != "MonoBehaviour":
            continue
        fields = [field.m_Name for field in obj.serialized_type.node.m_Children]
        if "clips" not in fields or "m_GameObject" not in fields:
            continue
        tree = obj.read_typetree()
        ref = tree["m_GameObject"]["m_PathID"]
        if not ref or obj.assets_file.objects[ref].peek_name() != "Knight":
            continue
        clips = [c for c in tree["clips"] if c.get("name") and c.get("frames")]
        if not all(any(c["name"] == n for c in clips) for n in ("Idle", "Run", "Dash")):
            continue
        return clips, [e.path.split("/")[-1] for e in obj.assets_file.externals]
    raise ValueError("找不到主角动画库，请检查游戏版本和安装状态。")

def read_collection(file, cab, path_id):
    env = UnityPy.load(str(file))
    for obj in env.objects:
        if obj.path_id == path_id and obj.assets_file.name.casefold() == cab.casefold():
            return obj.read_typetree()
    raise ValueError("当前动画库与精灵集合版本不匹配。")

def read_game(root):
    data = root / "Hollow Knight Silksong_Data"
    versions = re.findall(rb"\b\d+\.\d+\.\d+(?:[afbp]\d+)?\b", (data / "globalgamemanagers").read_bytes())
    engine = next(v.decode() for v in versions if re.search(rb"[afbp]", v))
    version = next(v.decode() for v in versions if re.fullmatch(rb"\d+\.\d+\.\d+", v))
    UnityPy.config.FALLBACK_UNITY_VERSION = engine
    warnings.filterwarnings("ignore", message="No valid Unity version found.*")
    base = data / "StreamingAssets/aa/StandaloneWindows64"
    clips, cabs = read_library(base / "herodynamic_assets_all.bundle")
    lookup = {c["name"]: c for c in clips}
    if len(lookup) != len(clips):
        raise ValueError("动画库中有重名片段，需确认后再处理。")
    src = lookup["Idle"]["frames"][0]["spriteCollection"]
    cab = cabs[src["m_FileID"] - 1]
    col = read_collection(base / "herocollections_assets_shared.bundle", cab, src["m_PathID"])
    return version, engine, clips, lookup, src, col

def clip_rows(clips):
    for c in clips:
        data = c["frames"]
        keys = [(f["spriteCollection"]["m_FileID"], f["spriteCollection"]["m_PathID"], f["spriteId"]) for f in data]
        yield (c["name"], CLIPS.get(c["name"], ""), round(c["fps"], 5), len(keys), len(set(keys)),
               c["wrapMode"], c["loopStart"] + 1 if c["wrapMode"] == 1 else "",
               " ".join(str(i+1) for i, f in enumerate(data) if f["triggerEvent"]))

def geometry(slot):
    """Native bounds relative to the player pivot, in game pixels, y positive upwards."""
    points = slot["positions"]
    coords = [[round(p[a] / slot["texelSize"][a]) for p in points] for a in ("x", "y")]
    x, y = coords
    if len(x) != 4 or max(x) <= min(x) or max(y) <= min(y):
        raise ValueError("无法按矩形映射 " + slot["name"])
    return {"box": [min(x), min(y), max(x), max(y)], "packed": slot["flipped"]}

def scan(root, output):
    version, engine, clips, lookup, src, col = read_game(root)
    output.mkdir(parents=True, exist_ok=True)
    with (output / "动画索引.csv").open("w", newline="", encoding="utf-8-sig") as fp:
        rows = csv.writer(fp)
        rows.writerow(["片段", "本次校准项目", "原始帧率", "播放帧数", "不同精灵数", "循环类型编号", "局部循环起点（从 1 起）", "含事件的帧（从 1 起）"])
        rows.writerows(clip_rows(clips))
    meta = {"gameVersion": version, "engine": engine, "library": "Knight",
            "totalClips": len(clips), "totalFrames": sum(len(c["frames"]) for c in clips),
            "collection": col.get("spriteCollectionName"), "clips": []}
    for key, zh in CLIPS.items():
        c = lookup[key]
        if not all(f["spriteCollection"] == src for f in c["frames"]):
            raise ValueError(f"{key} 包含其它精灵集合，需单独适配。")
        record = {"name": key, "label": zh, "fps": c["fps"], "wrap": c["wrapMode"],
                  "loop": c["loopStart"] if c["wrapMode"] == 1 else 0, "frames": [], "sprites": {}}
        for frame in c["frames"]:
            slot = col["spriteDefinitions"][frame["spriteId"]]
            name = slot["name"]
            record["frames"].append({"id": name, "event": bool(frame["triggerEvent"]),
                                     "step": frame["eventInfo"] == "Footstep" and bool(frame["triggerEvent"])})
            record["sprites"][name] = geometry(slot)
        meta["clips"].append(record)
    (output / "motion.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Silksong {version} / {engine} / {meta['totalClips']} clips, {meta['totalFrames']} frames")
    print(f"Selected {len(meta['clips'])} clips, {sum(len(c['sprites']) for c in meta['clips'])} sprites")

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("game", type=Path, help="含游戏主程序的目录（只读）")
    parser.add_argument("--lappland",action="store_true")
    args = parser.parse_args()
    # Keep the initial 30-clip matching test independent of the expanded profile.
    if args.lappland:
        CLIPS.update(MORE)
    scan(args.game, ROOT / "data" / "Lappland" if args.lappland else ROOT / "data")
