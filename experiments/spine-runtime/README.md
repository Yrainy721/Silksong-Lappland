# Spine Runtime 实验 · v0.6.3 原皮建筑师、女巫与 Seafarer

`LapplandMotionLive.dll` 是适配现有 Stitchwork 贴图包的 BepInEx 实验插件。启用拉普兰德默认服装后，游戏内按 **F8** 在实时骨架和已安装的贴图之间切换。开关仅对本次运行有效。只启用典雅厄兆、同时启用两套服装或未启用拉普兰德时，插件不接管显示。

## 这版可以测试什么

- 待机、走跑、转身、疾跑、冲刺、刹停和落地。
- 跳跃、二段跳、空中疾跑、滑翔、蹬墙、攀爬、翻越和滑坡。
- 上升气流、超级跳跃和钩爪。钩爪有 7 个额外空中姿势，空中疾跑衔接有 15 个额外姿势。

移动覆盖 Knight 库的 140 个片段和 821 个基础帧位，完整名单见 [export.cjs](export.cjs)。猎人、漫游者另有 20 个攻击相关片段，共 120 个基础帧位和 56 个空中变体。v0.6.2 新增 51 条动作轨道，共 322 个基础帧位、73 个空中变体和 9 个持续施法落地变体。v0.6.3 新增 72 条轨道，共 369 个基础帧位和 129 个空中变体。七个纹章现已接入实时攻击层。收割者仍沿用已有的攻击贴图，剧情、受击和无法识别的片段也交回原有渲染。保留 LapplandAir、LapplandLace、LapplandTitle 和 Stitchwork。停用时退出游戏并将单独的 LapplandMotionLive 文件夹移出 BepInEx/plugins。

## 运行方式

构建时，开发工程由 Pixi Spine 读取原皮 3.5.51 数据，求出已有动作的骨骼姿势、附件、变形和蒙皮权重。导出文件包含 72 根角色骨骼、场景原点、图集和分段参数。Unity 使用项目自己的轻量播放器 [SkeletonBank.cs](SkeletonBank.cs)。它沿层级计算骨骼变换，按最短角插值，执行加权蒙皮并更新动态网格。DLL 内嵌导出数据，无需安装 spine-unity，也无法直接加载任意 .skel 文件。

[LapplandMotionLive.cs](LapplandMotionLive.cs) 跟随游戏当前片段、帧号和帧内位置，不独立计时。镜像换向不经过零缩放。只在能正确绘制时临时隐藏原渲染器，保留角色现有材质、闪白和排序。不会改变输入逻辑、动画事件、碰撞、伤害或存档。

## 攻击距离和动作范围

[measure.py](measure.py) 在本地读取游戏 1.1.33404 的攻击物体、伤害多边形、局部变换和刀光时间，保存数值。构建时由 [reach.cjs](reach.cjs) 按出招顺序匹配判定物体和角色片段，分别解算手臂、手腕和剑尖。手掌、剑柄和护手不参与延长。近战时主剑在攻击有效阶段提示主要方向的范围，飞刃则以出手位置为准。一把剑无法同时表示多边形的所有边界。

| 纹章 | 独立适配的动作 |
| --- | --- |
| 猎人 | 两段普攻、上劈、墙上攻击、冲刺攻击及回收、斜向下刺及回收、蓄力 |
| 漫游者 | 两段普攻、上刺、交替下劈、墙上攻击、两种冲刺攻击、反冲刺击、两种蓄力片段 |
| 野兽 | 31 条轨道，含两段普攻、上劈、墙上攻击、冲刺剑技、蓄力、空中旋转、研磨、弹起、嘲讽和狂怒施放。另有 5 条狂怒攻击覆盖 |
| 萨满 | 15 条轨道，含普攻、上劈、下劈与回收、墙上攻击、冲刺、蓄力、空中和地面施法、落地及治疗释放 |
| 建筑师 | 20 条轨道，含两段刺击及旧版变体、墙上攻击、上劈、冲刺与蓄力冲刺、下钻、研磨、收招和蓄力突刺 |
| 女巫 | 21 条轨道，含两段横扫、上劈、墙上攻击、两段冲刺、下击与追击、蓄力循环、反击和三种缚丝起手 |
| Seafarer（DLC） | 31 条轨道，含平刺、上刺、下刺、墙上攻击、冲刺跃击、钩住、扯回与取消、针技、空地缚丝和旋身释放 |

[AttackSelector.cs](AttackSelector.cs) 按当前攻击组 Default、Wanderer、Warrior、Shaman、Toolmaster、Witch 或 Seafarer 选择轨道。游戏先选择攻击物体，再翻转 altAttack，因此 SlashAlt 对应 NormalSlashObject，Slash 对应 AlternateSlashObject，漫游者两次下劈也要按此顺序处理。优先跟随活动攻击物体的实际缩放。判定未启用时沿用相应长针倍率，上攻交换两个局部轴。猎人的两段蓄力分别读取活动子碰撞体，保留原生刀光、事件和伤害。

### v0.6.3 的攻击切换

[weapons.cjs](weapons.cjs) 和 [weapon-spec.cjs](weapon-spec.cjs) 为三个纹章生成 68 条按纹章区分的动作轨道。另有 4 条轨道与主动作共用时钟，在同一帧内根据启用中的攻击判定切换。前 211 条轨道沿用 v0.6.2 的骨骼和网格数据。

- 建筑师的普通和蓄力冲刺共用 `Dash Attack`。下钻与研磨分别兼容新旧判定。蓄力突刺只取前端伤害区，排除前方阻挡检测。
- 女巫的两段冲刺分别读取子物体和父级变换，长针按该攻击的专属倍率处理。反击 `Revenge Slash` 有 7 个帧位，其中 5 个没有贴图名。只在纹章、片段、图集、帧位和实际编号都匹配时补绘这 5 帧，反击特效仍由游戏绘制。
- Seafarer 的钩刺按出手方向衔接牵拉和收招。钩住后的特效与判定可以继续移动，剑尖只提示起始攻击范围。地面和空中缚丝使用同一副战斗骨架。

### v0.6.2 的衔接

- [crests.cjs](crests.cjs) 支持纹章沿用的 Knight 动作。野兽根据 `WarriorState.IsInRageMode` 切换两段普攻、上劈、墙上攻击和冲刺斩。换状态时重新读取对应判定，独立命名的旋转、狂怒待机、普通、快速与长时间施放沿用自己的时钟。
- [SpinCore.cs](SpinCore.cs) 把转心固定在躯干和腿部轮廓中央。旋转时双剑各自与伤害轮廓求交，跟随旋转专用的长针倍率。狂怒反弹的前两帧复用了同一张图，骨架在原有时间内连续转过这段角度。
- 萨满的飞刃会继续向外移动。主剑在释放时指向起始判定的边缘，保留游戏原有飞刃和伤害距离。持续空中施法转落地时，根据上一段的手势选择三个过渡姿势，保留光环。被打断、换装或关闭实时层后清空过渡状态。
- `DashStabEffect` 和 `DownSlashEffect` 属于特效子物体。实时层只跟随玩家本体，不接管独立特效。

## 本地构建

需要可信的完整 SilksongMotion 开发工程及依赖（含 UnityPy，可用 -Python 指定解释器）、本地游戏、BepInEx 和 Windows .NET Framework 编译器。公开源码不含游戏、角色素材和开发工程的完整输入。构建脚本只生成文件，不执行安装。

```powershell
$env:SILKSONG_MOTION_ROOT = '完整开发工程的 SilksongMotion 目录'
$game = '本机 Hollow Knight Silksong 游戏目录'
$lab = '.\experiments\spine-runtime'
node --test "$lab\sample.test.cjs"
& "$lab\build-live.ps1" -GameRoot $game -DevelopmentRoot $env:SILKSONG_MOTION_ROOT -WithProbe
```

默认产物位于完整工程的 `tmp/spine603/payload`。测试安装时只复制 `LapplandMotionLive.dll` 到游戏的 `BepInEx/plugins/LapplandMotionLive/`。请勿复制 checks、独立的 .lsr 或测试插件。已有的 [sample.cjs](sample.cjs) 继续作为七个空中片段的离线参考，覆盖两套皮肤的角度、握点、循环和重复帧。

## 验证边界

[LiveProbe.cs](LiveProbe.cs) 仅供隔离的 QA-Lappland-* 副本使用，需要 batchmode、LapplandQA.enabled 标记、Live600.txt 和可写的截图目录。测试在标题场景的独立对象上播放实际 tk2d 片段，逐帧渲染左右朝向并读取画面。使用 `node check-live.cjs <export.json 路径> <base-Live600.tsv 路径>` 核对缺失帧、轮廓、颜色与边界。

[AttackProbe.cs](AttackProbe.cs) 使用真实 tk2d 动作库、隔离的纹章配置和模拟攻击物体。长针倍率从本地游戏读取。双向渲染包括普通距离、装备长针和中间姿势。测试还检查收割者同名片段的回退、持剑手遮挡和两段蓄力的独立缩放。把 base-LapplandQA.log 和 checks/attack-pixels.tsv 保留在输出目录，运行 `node check-reach.cjs <输出目录> --table` 复核。

[CrestProbe.cs](CrestProbe.cs) 覆盖新轨道的双向渲染、狂怒开关、旋转中心、长针、飞刃独立移动和施法中断。使用 `node check-crests.cjs <输出目录> --table` 比较 808 组画面、550 个双向剑尖样本和 380 次旋转采样。探针测量的是独立测试对象上的几何与显示，没有模拟敌人或伤害。

[WeaponProbe.cs](WeaponProbe.cs) 和 [check-weapons.cjs](check-weapons.cjs) 复核新增的 498 个姿势。使用 `node check-weapons.cjs <输出目录> --table` 比较 996 组双向画面和其中 606 个剑尖样本，检查 28 组同帧判定切换、松开后复位、女巫无名帧与收割者回退。蓄力攻击在测试对象上额外模拟 1.07 倍伸展，用于确认读取活动子物体的逻辑。这个数字不代表游戏内的长针倍率。

验证环境为游戏 1.1.33404、Stitchwork 0.9.2。隔离测试不会进入存档。需要玩家实战确认长针切换、移动中断攻击、连击命中时刻、转向及收招观感。收割者有旧贴图版人工实战记录。猎人和漫游者在 v0.6.1 获得玩家初测反馈，未发现明显距离问题。野兽、萨满和本版新增三个纹章的实战效果仍待玩家确认。
