<div align="center">

# 丝之歌 × 拉普兰德

**默认服装　·　典雅厄兆**

双剑动作、挥剑特效、血量头像与标题画面随服装切换。保留原版操作、攻击判定、语音与 CG。

**[下载双皮肤模组 · v0.5.11 · 458 MiB](https://github.com/Yrainy721/Silksong-Lappland/releases/download/v0.5.11/Silksong-Lappland-v0.5.11.zip)**

[更新记录](docs/changelog.md)　·　[已知问题](docs/known-issues.md)　·　[反馈问题](https://github.com/Yrainy721/Silksong-Lappland/issues/new)

</div>

## 纹章适配情况

v0.5.11 的默认服装与典雅厄兆均已适配以下 8 个纹章。目前仅**收割者**经过人工实战测试，未发现问题。

| 纹章 | 动作适配 | 人工实测 |
| --- | :---: | :---: |
| 猎人 | ✅ | 待确认 |
| **收割者** | ✅ | ✅ 通过 |
| 漫游者 | ✅ | 待确认 |
| 野兽 | ✅ | 待确认 |
| 女巫 | ✅ | 待确认 |
| 建筑师 | ✅ | 待确认 |
| 萨满 | ✅ | 待确认 |
| Seafarer（DLC） | ✅ | 待确认 |

> [!NOTE]
> 乘坐潜钟时可能短暂变回大黄蜂。详见[特殊场景清单](docs/known-issues.md)。

## 安装

测试环境为 Windows 版《空洞骑士：丝之歌》1.1.33404、BepInEx 5.4.23.4 和 Stitchwork 0.9.2。请先装好两个前置，确认能打开 Stitchwork 皮肤列表。

1. 退出游戏，在 Steam 里选择「管理 → 浏览本地文件」。**升级旧版时先按下方说明移出旧文件。**
2. 解压下载的模组，将 `Packs` 和 `BepInEx` 合并到游戏主程序所在目录。
3. 启动游戏，在 Stitchwork 中只启用一套拉普兰德皮肤。切换后若未刷新，重启游戏。

<details>
<summary><strong>升级、回退与卸载</strong></summary>

退出游戏，将以下目录移到游戏目录外备份。直接覆盖可能留下旧贴图。

| 位置 | 移出的子目录 |
| --- | --- |
| `Packs` | `Lappland_Default`、`Lappland_ElegantOmen` |
| `BepInEx/plugins` | `LapplandAir`、`LapplandLace`、`LapplandTitle` |

卸载到此完成。升级时接着执行安装第 2 步，回退时放回旧版备份。保留其他模组、配置与存档。

</details>

<details>
<summary>常见问题</summary>

- **没有找到皮肤**　确认下载的是 `Silksong-Lappland-v0.5.11.zip`，检查是否多套了一层 `Packs/Packs`。
- **想用原版标题**　退出游戏后单独移出 `BepInEx/plugins/LapplandTitle`。
- **只在个别场景变回大黄蜂**　先对照[已知问题](docs/known-issues.md)。反馈新场景时请附上皮肤、纹章与触发步骤。

</details>

---

[开发与校验](DEVELOPMENT.md) · [动作制作复盘](skills/silksong-motion/references/experience.md) · [Codex 技能](skills/silksong-motion/SKILL.md)

非官方同人模组。角色与原作相关权利归各自权利人所有。
