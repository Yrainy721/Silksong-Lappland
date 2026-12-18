---
name: silksong-motion
description: 维护《空洞骑士：丝之歌》拉普兰德实时骨骼版和旧双皮肤版模组，或用用户提供的 Spine 素材适配新角色。用于查换手、刀光偏移、空中反握、反跑抽动、场景穿帮，核对 Stitchwork 安装包、测试证据与 GitHub 发布内容。
---

# 丝之歌角色动作与换装

先确定要处理的是玩家安装包、完整开发工程还是公开源码。保持原游戏的时钟、输入、事件、循环、伤害与碰撞。根据当前任务的授权分别处理修改、部署和公开发布。

## 选择入口

- **原皮实时版**。有 `LapplandMotionLive.dll`、`LapplandDefault.lsr` 和 `LapplandPages.lpa`。读[实时动作复盘](references/runtime.md)，从实际片段、帧内进度、姿势修正和最终渲染结果排查。v0.6.11 中两档 F8 都保留空中与飞针正握。
- **新角色或新骨架**。读[移植清单](references/porting.md)。先验证素材版本和附件归属，再做一个能从起步、腾空、出招接回移动的闭环。不要直接套用拉普兰德的骨号和双剑逻辑。
- **双皮肤版与特殊场景**。v0.5.11 及更早版本以离线出图为主。读[双皮肤项目复盘](references/experience.md)定位握点、图层、刀光和场景对象。需要历史生成脚本或贴图寻址方法时再读[动作制作与排错](references/motion.md)。

## 只读核验

以下命令在本技能目录运行。玩家 ZIP 与同版 `SHA256SUMS.txt` 放在一起，使用 Python 3.9+。去掉 `--game` 可单独验包。比较占用时使用两份游戏 ZIP，不要传入技能 ZIP。

```powershell
python scripts/verify_release.py "下载目录/Silksong-Lappland-v0.6.11-Default.zip" --game "游戏根目录"
python scripts/compare_packages.py "下载目录/Silksong-Lappland-v0.5.11.zip" "下载目录/Silksong-Lappland-v0.6.11-Default.zip"
```

核验覆盖预期文件和校验和。旧文件残留、启用状态与本次实际加载需要另外检查。比较脚本只统计 ZIP 目录中的文件逻辑长度，分开报告整包下载量、原皮加插件和独立动作图数。

## 查完整开发工程

用 Node.js 读取本地输出。公开源码和玩家包缺少完整工程索引。无版本参数时按数字选择最高的已识别清单，核对输出版本、启用项和插件后再定位。动作查询需要对应的构建数据，实时版可用 `--runtime` 指定含 `export.json` 与 `single.json` 的目录。

```powershell
node scripts/inspect.cjs --project "完整工程" --game "游戏根目录" --hash
node scripts/inspect.cjs --project "完整工程" --version 0.6.11 --library 野兽 --clip UpSlash
node scripts/inspect.cjs --project "完整工程" --version 0.5.11 --library 收割者 --clip SlashAlt
```

## 判断修复是否成立

还原「前一动作 → 中断时刻 → 后一动作」，标出纹章、朝向、空地、披风、装备和 F8。先用旧插件复现，再用相同输入对照。检查另一朝向、同帧保持、提前或延后一帧中断，以及改变前置姿势后重播。攻击期间核验握点、鞋底与剑尖，收招关注切换处最大跳变，特殊场景检查独立渲染层。

交付时把离线检查、Unity 隔离回放、安装文件一致性、实际启动和玩家实战分开写。**此前只有收割者经过人工实测。** v0.6.11 的飞针数据来自隔离回放。后续版本按新增证据更新结论。发布技能时只打包公开技能目录，排除本机路径、原始素材、凭据、日志、备份和存档。
