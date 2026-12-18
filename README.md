<div align="center">

# 丝之歌 × 拉普兰德

**[下载 v0.6.8 · 原皮实时骨骼版 · 156 MiB](https://github.com/Yrainy721/Silksong-Lappland/releases/download/v0.6.8/Silksong-Lappland-v0.6.8-Default.zip)**

[典雅厄兆与原皮双皮肤版 · v0.5.11](https://github.com/Yrainy721/Silksong-Lappland/releases/tag/v0.5.11)　·　[更新记录](docs/changelog.md)　·　[反馈问题](https://github.com/Yrainy721/Silksong-Lappland/issues/new)

</div>

拉普兰德带着双剑进入纺织者的世界。实时骨骼驱动跑跳与八个纹章的攻击，搭配角色血量头像、挥剑特效和标题画面。保留游戏原有的操作、攻击判定、语音与过场动画。

**按 F8 切换动作增强**，右上角会显示当前状态。试试收割者蓄力后的环斩，或漫游者快速连刺时的两次发力。

## 安装

测试环境为 Windows 版《空洞骑士：丝之歌》1.1.33404、BepInEx 5.4.23.4 和 Stitchwork 0.9.2。请先装好两个前置，确认能打开 Stitchwork 皮肤列表。

1. 退出游戏，在 Steam 里选择「管理 → 浏览本地文件」。**从旧版升级时，请先按下方说明移出旧文件。**
2. 解压 `Silksong-Lappland-v0.6.8-Default.zip`，将 `Packs` 和 `BepInEx` 合并到游戏主程序所在目录。
3. 启动游戏，在 Stitchwork 中启用「拉普兰德 · 默认」。v0.6.8 仅含原皮，请勿与双皮肤版混装。

<details>
<summary><strong>升级、回退与卸载</strong></summary>

退出游戏，将以下已存在的同名目录移到游戏目录外备份。直接覆盖会留下旧贴图或插件。

| 位置 | 移出的子目录 |
| --- | --- |
| `Packs` | `Lappland_Default`、`Lappland_ElegantOmen` |
| `BepInEx/plugins` | `LapplandMotionLive`、`LapplandAir`、`LapplandLace`、`LapplandTitle` |

卸载到此完成。升级时接着执行安装第 2 步，回退时放回旧版备份。保留其他模组、配置与存档。

</details>

## 纹章适配情况

八个纹章均已通过 v0.6.8 的隔离回放。下表列出适配重点，**本版实战表现仍待玩家确认**。

| 纹章 | 适配重点 |
| --- | --- |
| **收割者** | 两段普攻、后上方挥剑、冲刺上挑、蓄力环斩 |
| **漫游者** | 快速连刺、交替下劈、反冲刺击、两段蓄力 |
| 猎人 | 两段普攻、墙上攻击、冲刺攻击和斜向下刺 |
| 野兽 | 双剑旋转、弹起、研磨和狂怒 |
| 萨满 | 飞刃、持续施法和落地衔接 |
| 建筑师 | 刺击、蓄力冲刺、下钻和研磨 |
| 女巫 | 横扫、追击、反击和缚丝 |
| Seafarer（DLC） | 刺击、钩住、扯回、取消和空地缚丝 |

[完整动作与测试范围](experiments/spine-runtime/README.md) · [旧版双皮肤实测记录](https://github.com/Yrainy721/Silksong-Lappland/blob/b54267ffed979bb4e36475a2797f6ccffd90cd0d/README.md)

<details>
<summary>常见问题</summary>

- **没有找到皮肤**　从 Release 下载文件名带 `Default` 的安装包，检查是否多套了一层 `Packs/Packs`。
- **想用原版标题**　退出游戏后单独移出 `BepInEx/plugins/LapplandTitle`。
- **在特殊场景变回大黄蜂**　潜钟等场景仍可能露出原角色。[旧版场景清单](docs/known-issues.md)可供排查。反馈时请附版本、纹章、F8 状态和触发步骤。

</details>

---

[开发与校验](DEVELOPMENT.md) · [动作制作复盘](skills/silksong-motion/references/experience.md) · [Codex 技能](skills/silksong-motion/SKILL.md)

非官方同人模组。角色与原作相关权利归各自权利人所有。
