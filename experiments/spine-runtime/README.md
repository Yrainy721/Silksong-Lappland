# Spine Runtime 实验 · v0.6.1 原皮移动与挥剑

`LapplandMotionLive.dll` 是适配现有 Stitchwork 贴图包的 BepInEx 实验插件。启用拉普兰德默认服装后，游戏内按 **F8** 在实时骨架和已安装的贴图之间切换。开关仅对本次运行有效。只启用典雅厄兆、同时启用两套服装或未启用拉普兰德时，插件不接管显示。

## 这版可以测试什么

- 待机、走跑、转身、疾跑、冲刺、刹停和落地。
- 跳跃、二段跳、空中疾跑、滑翔、蹬墙、攀爬、翻越和滑坡。
- 上升气流、超级跳跃和钩爪。钩爪有 7 个额外空中姿势，空中疾跑衔接有 15 个额外姿势。

移动覆盖 Knight 库的 140 个片段和 821 个基础帧位，完整名单见 [export.cjs](export.cjs)。猎人、漫游者另有 20 个攻击相关片段，共 120 个基础帧位和 56 个空中变体。收割者和其他纹章的攻击、剧情、受击及未知片段仍走原贴图。保留 LapplandAir、LapplandLace、LapplandTitle 和 Stitchwork。停用时退出游戏并将单独的 LapplandMotionLive 文件夹移出 BepInEx/plugins。

## 运行方式

构建时，开发工程由 Pixi Spine 读取原皮 3.5.51 数据，求出已有动作的骨骼姿势、附件、变形和蒙皮权重。导出文件包含 72 根角色骨骼、场景原点、图集和分段参数。Unity 使用项目自己的轻量播放器 [SkeletonBank.cs](SkeletonBank.cs)。它沿层级计算骨骼变换，按最短角插值，执行加权蒙皮并更新动态网格。DLL 内嵌导出数据，无需安装 spine-unity，也无法直接加载任意 .skel 文件。

[LapplandMotionLive.cs](LapplandMotionLive.cs) 跟随游戏当前片段、帧号和帧内位置，不独立计时。镜像换向不经过零缩放。只在能正确绘制时临时隐藏原渲染器，保留角色现有材质、闪白和排序。不会改变输入逻辑、动画事件、碰撞、伤害或存档。

## 猎人和漫游者

[measure.py](measure.py) 在本地读取游戏 1.1.33404 的攻击物体、伤害多边形、局部变换和刀光时间，保存数值。构建时由 [reach.cjs](reach.cjs) 按出招顺序匹配判定物体和角色片段，分别解算手臂、手腕和剑尖。手掌、剑柄和护手不参与延长。目标是让主剑在攻击有效阶段提示主要方向上的最远范围。一把剑无法同时表示多边形的所有边界。

| 纹章 | 独立适配的动作 |
| --- | --- |
| 猎人 | 两段普攻、上劈、墙上攻击、冲刺攻击及回收、斜向下刺及回收、蓄力 |
| 漫游者 | 两段普攻、上刺、交替下劈、墙上攻击、两种冲刺攻击、反冲刺击、两种蓄力片段 |

[AttackSelector.cs](AttackSelector.cs) 只在当前攻击组为 Default 或 Wanderer 时接管对应攻击。游戏先选择攻击物体，再翻转 altAttack，因此 SlashAlt 对应 NormalSlashObject，Slash 对应 AlternateSlashObject，漫游者两次下劈也要按此顺序处理。优先跟随活动攻击物体的实际缩放。判定未启用时沿用相应长针倍率，上攻交换两个局部轴。猎人的两段蓄力分别读取活动子碰撞体，保留原生刀光、事件和伤害。

## 本地构建

需要可信的完整 SilksongMotion 开发工程及依赖（含 UnityPy，可用 -Python 指定解释器）、本地游戏、BepInEx 和 Windows .NET Framework 编译器。公开源码不含游戏、角色素材和开发工程的完整输入。构建脚本只生成文件，不执行安装。

```powershell
$env:SILKSONG_MOTION_ROOT = '完整开发工程的 SilksongMotion 目录'
$game = '本机 Hollow Knight Silksong 游戏目录'
$lab = '.\experiments\spine-runtime'
node --test "$lab\sample.test.cjs"
& "$lab\build-live.ps1" -GameRoot $game -DevelopmentRoot $env:SILKSONG_MOTION_ROOT -WithProbe
```

默认产物位于完整工程的 `tmp/spine601/payload`。测试安装时只复制 `LapplandMotionLive.dll` 到游戏的 `BepInEx/plugins/LapplandMotionLive/`。请勿复制 checks、独立的 .lsr 或测试插件。已有的 [sample.cjs](sample.cjs) 继续作为七个空中片段的离线参考，覆盖两套皮肤的角度、握点、循环和重复帧。

## 验证边界

[LiveProbe.cs](LiveProbe.cs) 仅供隔离的 QA-Lappland-* 副本使用，需要 batchmode、LapplandQA.enabled 标记、Live600.txt 和可写的截图目录。测试在标题场景的独立对象上播放实际 tk2d 片段，逐帧渲染左右朝向并读取画面。使用 `node check-live.cjs <export.json 路径> <base-Live600.tsv 路径>` 核对缺失帧、轮廓、颜色与边界。

[AttackProbe.cs](AttackProbe.cs) 使用真实 tk2d 动作库、隔离的纹章配置和模拟攻击物体。长针倍率从本地游戏读取。双向渲染包括普通距离、装备长针和中间姿势。测试还检查收割者同名片段的回退、持剑手遮挡和两段蓄力的独立缩放。把 base-LapplandQA.log 和 checks/attack-pixels.tsv 保留在输出目录，运行 `node check-reach.cjs <输出目录> --table` 复核。

验证环境为游戏 1.1.33404、Stitchwork 0.9.2。隔离测试不会进入存档。需要玩家实战确认长针切换、移动中断攻击、连击命中时刻、转向及收招观感。仅收割者有旧版的人工实战记录。
