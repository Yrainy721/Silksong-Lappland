# Spine Runtime 实验 · 空中动作采样

这个原型用现有的 Pixi Spine 运行时重新计算两套服装的骨骼姿势，验证帧间采样能否保留原来的动作。它在 Node.js 中运行，没有接入 Unity、替换 BepInEx 插件或改动存档。

## 运行

从实验分支根目录执行。没有完整工程时仅运行角度与循环测试。

```powershell
node --test experiments/spine-runtime/sample.test.cjs
```

要核对真实骨架，请将环境变量设为**可信的完整开发工程**根目录，里面要有 scripts、data、inputs 和已安装的 Node 依赖。采样器会直接加载该目录中的模块。仅有发布包无法运行骨架测试。

```powershell
$env:SILKSONG_MOTION_ROOT = '完整开发工程的 SilksongMotion 目录'
node --test experiments/spine-runtime/sample.test.cjs
```

完整测试应显示四项通过、零项跳过。样本只在内存中计算。测试不会生成贴图或复制角色素材。

## 当前能复用什么

| 已有入口 | 复用方式 |
| --- | --- |
| `scripts/lappland.cjs`、`lap-motion.cjs` | 读入默认和典雅厄兆的骨架。源数据为 3.5.51，现有工具转换 JSON 后交给 Pixi Spine 3.8。Unity 端仍需验证数据兼容性。 |
| `scripts/lap-v511.cjs` | 从 `variants(...).normal.hands` 读取当前姿势参数。保留真实帧位、循环起点和重复帧，按原时序切换二段跳前后特效。 |
| `scripts/lap-v5-flight.cjs`、`lap-v509-grip.cjs` | 插值手臂和腿部目标，再求解骨架和握柄。两套服装分别使用自己的手部附件。 |
| `runtime/LapplandAir502.cs` | 下一步借用空地状态判断、LateUpdate 和恢复逻辑。仍需取得原生动画在帧内的进度，静态贴图名不足以驱动平滑播放。 |

## 验证范围

只处理 Knight 库的 Double Jump、Airborne、Fall、Shuttlecock、Sprint Air、Sprint Air Short 和 Sprint Air Loop。每套 58 个帧位，按 0、25%、50%、75%、100% 采样。对照每个原帧的图层顺序、网格顶点和二段跳特效像素。测试也检查双手握点修正次数、重复帧、再次采样同一时刻以及进入两条下落路径时的关键部位位移。

- 二段跳的零基第 8 → 9 帧从 332° 转到 −8°。沿短弧转 20°，中点为 342°。翻身时的躯干居中约束也要逐渐解除。
- 主游戏提供片段、帧号和进度。采样器没有独立时钟。遇到攻击、落地、无披风或未知片段会返回 `null`，未来的 Unity 调用方应立即恢复原贴图。
- 采样器保留了独立特效层，调用方应只读使用返回的渲染数据。实际渲染性能、停顿、镜像、切换服装和中断仍要在游戏里验证。

## 下一步

先在隔离环境并排比较原贴图和实时骨架。只在有可用骨架且控制器时序已确认时接管空中显示，保留原版输入、判定、碰撞与事件。潜钟等场景替身仍走独立贴图路径。引入或分发官方 Spine Runtime 前核对适用的版本和许可。
