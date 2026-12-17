# Spine Runtime 实验 · 原皮移动和空中动作

`LapplandMotionLive.dll` 是适配现有 Stitchwork 贴图包的 BepInEx 实验插件。启用拉普兰德默认服装后，游戏内按 **F8** 在实时骨架和已安装的贴图之间切换。开关仅对本次运行有效。只启用典雅厄兆、同时启用两套服装或未启用拉普兰德时，插件不接管显示。

## 这版可以测试什么

- 待机、走跑、转身、疾跑、冲刺、刹停和落地。
- 跳跃、二段跳、空中疾跑、滑翔、蹬墙、攀爬、翻越和滑坡。
- 上升气流、超级跳跃和钩爪。钩爪有 7 个额外空中姿势，空中疾跑衔接有 15 个额外姿势。

范围为 Knight 库的 140 个片段、821 个基础帧位，完整名单见 [export.cjs](export.cjs)。攻击、受击、剧情、其他库、未知帧和切换场景时沿用已有显示。保留 LapplandAir、LapplandLace、LapplandTitle 和 Stitchwork。停用时退出游戏并将单独的 LapplandMotionLive 文件夹移出 BepInEx/plugins。

## 运行方式

构建时，开发工程由 Pixi Spine 读取原皮 3.5.51 数据，求出已有动作的骨骼姿势、附件、变形和蒙皮权重。导出文件包含 72 根角色骨骼、场景原点、图集和分段参数。Unity 使用项目自己的轻量播放器 [SkeletonBank.cs](SkeletonBank.cs)。它沿层级计算骨骼变换，按最短角插值，执行加权蒙皮并更新动态网格。DLL 内嵌导出数据，无需安装 spine-unity，也无法直接加载任意 .skel 文件。

[LapplandMotionLive.cs](LapplandMotionLive.cs) 跟随游戏当前片段、帧号和帧内位置，不独立计时。镜像换向不经过零缩放。只在能正确绘制时临时隐藏原渲染器，保留角色现有材质、闪白和排序。不会改变输入逻辑、动画事件、碰撞、伤害或存档。

## 本地构建

需要可信的完整 SilksongMotion 开发工程及依赖、本地游戏、BepInEx 和 Windows .NET Framework 编译器。公开源码不含游戏、角色素材和开发工程的完整输入。构建脚本只生成文件，不执行安装。

```powershell
$env:SILKSONG_MOTION_ROOT = '完整开发工程的 SilksongMotion 目录'
$game = '本机 Hollow Knight Silksong 游戏目录'
$lab = '.\experiments\spine-runtime'
node --test "$lab\sample.test.cjs"
& "$lab\build-live.ps1" -GameRoot $game -DevelopmentRoot $env:SILKSONG_MOTION_ROOT -WithProbe
```

默认产物位于完整工程的 `tmp/spine600/payload`。测试安装时只复制 `LapplandMotionLive.dll` 到游戏的 `BepInEx/plugins/LapplandMotionLive/`。请勿复制 checks、独立的 .lsr 或测试插件。已有的 [sample.cjs](sample.cjs) 继续作为七个空中片段的离线参考，覆盖两套皮肤的角度、握点、循环和重复帧。

## 验证边界

[LiveProbe.cs](LiveProbe.cs) 仅供隔离的 QA-Lappland-* 副本使用，需要 batchmode、LapplandQA.enabled 标记、Live600.txt 和可写的截图目录。测试在标题场景的独立对象上播放实际 tk2d 片段，逐帧渲染左右朝向并读取画面。使用 `node check-live.cjs <export.json 路径> <base-Live600.tsv 路径>` 核对缺失帧、轮廓、颜色与边界。

本次使用游戏 1.1.33404、Stitchwork 0.9.2。隔离安装与 v0.5.11 正式安装的 2,706 个 Knight 文件、两个动作数据文件及空中和蕾丝插件逐一相同。1,686 组双向对照和 4,872 次播放器更新通过。典雅厄兆单独启用时实验层保持关闭。尚未进存档人工验证关卡转场、实战手感及物理键盘切换。仅收割者纹章有此前的人工实战确认，本次未改攻击距离。
