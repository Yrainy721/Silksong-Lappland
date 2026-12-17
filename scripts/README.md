# 动作生成入口

从 [lap-v511-build.cjs](lap-v511-build.cjs) 追踪本版构建。前版文件仍作为依赖使用。

| 排查目标 | 先读 |
| --- | --- |
| 上劈和两段普攻 | [关键姿势](lap-v511.cjs) |
| 手握不到剑柄、手套重叠 | [握点](lap-v508-grip.cjs) · [手背](lap-v509-grip.cjs) · [图层](lap-v510-layers.cjs) |
| 剑尖与刀光错开 | [时间区间](scan-reaper511.py) · [读回比对](check-reaper511.py) |
| 角色突然切回原版 | [独立场景清单](../docs/known-issues.md) |

构建依赖本地素材、游戏索引和前版输出。详见[输入要求](../DEVELOPMENT.md#动作生成源码)。
