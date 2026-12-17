---
name: silksong-motion
description: 维护《空洞骑士：丝之歌》拉普兰德双皮肤模组。用于核验 Stitchwork 安装包、定位握剑换手和刀光偏移、空中抽动、失心蕾丝特殊动作、Spine 骨骼与遮挡问题，以及整理新版本的测试证据和发布说明。
---

# 丝之歌角色动作与换装

先读[项目复盘](references/experience.md)，核对实际版本、素材和测试范围。v0.5.11 仅收割者纹章经过人工实测，未发现问题。其他纹章尚待玩家确认。

## 玩家安装包

从技能目录运行下列命令。将安装 ZIP 和同一 Release 的 SHA256SUMS.txt 放在一起，使用 Python 3.9 以上版本，无需安装依赖。把示例路径替换为实际目录。

```powershell
python scripts/verify_release.py "下载目录/Silksong-Lappland-v0.5.11.zip"
python scripts/verify_release.py "下载目录/Silksong-Lappland-v0.5.11.zip" --game "游戏根目录"
```

工具只读检查哈希、ZIP 路径、文件完整性、双皮肤清单及三个插件。指定游戏目录后逐文件比对已安装副本。它不会识别多余的旧文件或证明游戏已经加载。另查旧图、Stitchwork 启用项和本次运行日志。

## 完整开发工程

仅在有原始素材、动画索引和版本输出的完整工程中使用以下命令。GitHub 源码快照与玩家安装包均不含这些本机输入。检查工具使用 Node.js 内置模块。

```powershell
node scripts/inspect.cjs --project "工程根目录" --game "游戏根目录" --version 0.5.11 --hash
node scripts/inspect.cjs --project "工程根目录" --library 收割者 --clip SlashAlt
node scripts/inspect.cjs --project "工程根目录" --library SpriteRenderer
```

- 收集动作前后顺序、服装、纹章、方向和场景。检查片段帧位、贴图地址、跨库共享和独立渲染层。详见[动作制作与排错](references/motion.md)，其中早期版本脚本仅供追溯。
- 按当前版本入口和导入关系定位实现。用前后帧复现后再改动，保留原输入、事件、碰撞与时序。对两套服装的左右朝向和空地状态做回归，同时检查共用地址涉及的其他纹章。
- 涉及部署时先确认任务授权和游戏退出状态，保留可回退备份。仅更新本模组目录，保留其他模组、配置和存档。发布前排除个人路径、原始素材、游戏文件、备份、密钥及日志。
- 回复时分别列明改动、实测范围、自动化验证和未覆盖项。在仓库首页、Release 和包内说明中保持相同的测试范围。
