# 维护与构建

[特殊场景排查](docs/known-issues.md) · [动作入口](scripts/README.md) · [插件分工](runtime/README.md) · [回归测试](tests/README.md)

[新旧工作流对比](docs/workflow.md)解释动作怎样衔接、资源占用怎样统计。[双皮肤制作复盘](skills/silksong-motion/references/experience.md)保留了老版握点、图层与刀光排查记录。玩家请直接使用 [Release 安装包](https://github.com/Yrainy721/Silksong-Lappland/releases/tag/v0.6.11)。

## v0.6.11 正式版 · 原皮实时骨骼

运行插件、骨架导出、纹章适配和隔离回放见 [实时骨骼开发说明](experiments/spine-runtime/README.md)。目录中包含源码和测试工具。原始角色素材、游戏文件和本机回放数据未随仓库分发。

## 可独立运行的检查

使用 Python 3.9 或更新版本。将 Release 中的安装包和 SHA256SUMS.txt 放在同一目录，在仓库根目录执行。

```powershell
python skills/silksong-motion/scripts/verify_release.py "下载目录/Silksong-Lappland-v0.6.11-Default.zip"
```

追加 `--game "游戏根目录"` 可比对已安装的每个预期文件。该工具不执行游戏代码。额外残留文件、启用状态和实战表现需另外检查。

## v0.5.11 双皮肤版运行时插件

在 Windows 上准备游戏 1.1.33404、BepInEx 5.4.23.4 和 .NET Framework 4.x 编译器。把下方游戏路径改为本机目录，在仓库根目录运行。脚本读取本机程序集，输出到仓库的 `output` 下，不会安装到游戏。脚本名中的版本号来自插件上次更新，v0.5.11 沿用了这三份源码。

```powershell
$game = "游戏主程序所在目录"
& .\deploy\build-air502.ps1 -GameRoot $game
& .\deploy\build-lace507.ps1 -GameRoot $game
& .\deploy\build-title055.ps1 -GameRoot $game
```

## v0.5.11 动作生成源码

这是供阅读和二次开发的增量构建源码。仓库未附带游戏文件、动画元数据、原始 Spine 素材、历史构建和隔离场景读回数据。仅克隆仓库无法从零导出皮肤或复现完整工程的 80 项测试。

| 文件 | 用途 |
| --- | --- |
| `scripts/rig.cjs`、`render.cjs`、`lappland.cjs` | 骨骼采样、三角网格绘制和素材读取 |
| `scripts/lap-v508-grip.cjs`、`lap-v509-grip.cjs` | 双皮肤的握点、手套和护手 |
| `scripts/lap-v510-motion.cjs`、`lap-v510-layers.cjs` | 双臂姿势和绘制层级 |
| `scripts/lap-v511.cjs`、`lap-v511-build.cjs` | 收割者出招与增量构建入口 |
| `scripts/scan-reaper511.py`、`check-reaper511.py` | 原版刀光与剑尖的时空对齐，依赖 UnityPy 和 Pillow |
| `tests/lap-v511.test.cjs` | 该版本专项回归用例，依赖完整构建结果 |

完整开发工程用 Node.js 和 npm 锁定依赖。运行 `npm ci` 只安装依赖。动作入口还会访问 `inputs/Lappland` 下两套授权素材、`data/Lappland` 下的本地索引，以及 `output/Lappland-0.5.10` 下的前版独立包和版本清单。专项测试还需 v0.5.11 生成结果。改动前确认输入版本与清单一致，避免用其他游戏版本的帧号替换。

## Codex 技能

下载 [silksong-motion.zip](https://github.com/Yrainy721/Silksong-Lappland/releases/download/v0.6.11/silksong-motion.zip)，将其中的 `silksong-motion` 放到 Codex 的技能目录，默认位置为 `~/.codex/skills/`。已经有同名技能时，先把本地定制内容备份到技能目录外。游戏玩家只需下载文件名含 `Default` 的安装包。

在新会话中可以这样使用。

> 用 $silksong-motion 检查这份 ZIP 和已安装文件。游戏目录是……请只读核对。

> 用 $silksong-motion 分析野兽连续跳上劈的衔接，分清哪一帧在换握，保留下一击的刀光轨迹。

- [实时骨骼与回归测试](skills/silksong-motion/references/runtime.md)记录本版工作流和排错顺序。
- [移植新角色](skills/silksong-motion/references/porting.md)区分可以复用的游戏时序和需要重新标定的骨架、武器、遮挡及接触点。
- [旧版技能存档](https://github.com/Yrainy721/Silksong-Lappland/releases/download/v0.5.11/silksong-motion.zip)保留双皮肤工作流，当前技能也可校验旧包。
