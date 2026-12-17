# 动作制作与排错

路径均相对 `SilksongMotion`。以下脚本名对应 0.4.3。后续版本先沿最新的入口和导入关系找到实际生效的实现。

## 先认清三种编号

1. **游戏帧位**由 `library + clip.name + (f.index ?? i)` 确定。`index` 从零开始。缺省库为 `Knight`。不要把数组下标代替稀疏帧位。`wrap === 1` 时，首次完整播放，后续从 `loop` 开始。
2. **Stitchwork 贴图地址**是 `[f.coll || data.collection, c.name, f.sprite || f.id].map(safeName).join('/').toLowerCase()`。它没有动画库名。`scripts/lap-v4.cjs` 定义 `spriteKey`，`lap-v403.cjs` 的 `first` 决定首次归属。多个帧和不同纹章有时共用同一图。工具返回的 `assets` 可追到该地址的两套文件。
3. **绘制关键帧**按唯一贴图编排。`lap-v403-motion.cjs` 的 `slots(c,i)` 把播放位置映射到 `Object.keys(c.sprites)`，`row(...keys)` 的项数等于唯一图数。重复使用一张图时，保持原来的播放顺序和停留时间。需要两个不同姿势却共用同一地址时，找兼容姿势或其他已存在的独立图层，说明资源包能力的边界。

`update(set,c,i)` 只返回本版接管的姿势。`poseFor(set,clip,index)` 经 `first` 回溯到前一版，得到最终姿势。检查共用动作时对比两者。搜索某个库名没有结果时，继续查原始 JSON，检查是否为纯特效、另一个场景库、无名帧或 T2D。

## 从反馈查到实现

| 现象 | 入口和应检查的约束 |
| --- | --- |
| 跑步踩空、脚滑 | `scripts/lap-run.cjs` 以 Footstep 事件校准接触相位，另一条腿错开半周期。区分单脚支撑、蹬离与腾空。检查不同速度和接跑，别把每一帧都钉在地面。 |
| 疾跑停下又抽动 | `lap-v403-stop.cjs` 和 `tests/lap-v403-stop.test.cjs`。拼接 `Sprint → Skid End 1 → Skid End 2 → Dash To Idle → Idle`，另测 `Sprint Skid To Run`、`Run To Idle C`、单按 L、无披风。旧版滑步已回到待机，共用收尾又屈膝。以头部中心的 Y 序列检查制动后连续回正。 |
| 演奏穿手或没握住 | `lap-v4-music.cjs` 处理绘制次序，`lap-v401-grip.cjs` 的 `railPoint` 取琴框同一条贝塞尔曲线，`grasp` 约束肩、肘、腕和琴的位置。手掌后层 → 琴框 → 指尖前层，拨弦手、前臂和袖口保持在前。核对实际像素和指间距离。见 `tests/lap-v401.test.cjs`。 |
| 长椅悬空 | `lap-v402-seat.cjs` 以默认 `F_Hip`、典雅 `F_Coat_g` 为坐面参照。原项目局部 Y 值为长椅 72、酒馆 67、书桌 62。看落座、睡醒、地图、演奏和起身。摆动的脚不能充当坐面。 |
| 挥动后道具突然绕到背后 | `lap-v402-return.cjs`、`lap-v403-shared.cjs` 和对应纹章脚本。先定位当前实际归属，沿这次挥动的方向回收，检查反手、上挑、下劈、落地、接跑及镜像。 |
| 只有几帧变回大黄蜂 | 先看同名片段的场景库和额外渲染器。`lap-v402-cross.cjs` 的十字绣由 SpriteRenderer 切入，使用 `Sprites/T2D/Hornet_parry_stab_cross_slash0000.png` 与 `0006.png` 两张居中 1637×319 的原尺寸画布，64 PPU，镜像方向不同。普通和带电版都要核对。 |
| 出现第二个人影 | `scan-crest-guards.py`、`crest-guards.json` 与 `lap-v403-flourish.cjs` 的 `echo`。0.4.3 只接管 3 个特效地址、12 个帧位中的人物引用。保留相邻丝线、斩光和空帧。女巫 `Revenge Slash` 的有效帧位为 4、6，特效子层只处理帧位 4。 |
| 滑翔与特殊演出 | `lap-v402-wings.cjs` 用衣摆与银线组成双尾翼，分别对齐展开、转身、上升气流和收拢。`lap-v403-shrine.cjs` 负责纹章获得和醒来，`lap-v3.cjs`、`lap-acting.cjs` 负责其他场景。 |

## 定位纹章

普通纹章库名形如 `Hornet CrestWeapon Dagger Anim`。在 `scripts/lap-v403.cjs` 查看 `groupOf` 的分发顺序。以 `scripts/lap-v403-` 为前缀的分支如下。

| 游戏库 | 纹章 | 脚本后缀和关键衔接 |
| --- | --- | --- |
| Scythe | 收割者 | `reaper.cjs`，冲刺上挑与弧形下劈 |
| Dagger | 漫游者 | `wanderer.cjs`，后撤接回刺、快斩交替 |
| Drill Lance | 建筑师 | `architect.cjs`，蓄力、下钻、接触循环与回收 |
| Whip | 女巫 | `witch.cjs`，双段追击和三种缚丝。`BindCharge Witch` 系列在 `Knight` 库 |
| Shaman | 萨满 | `shaman.cjs`，空中缚丝接地面时保持手势和光环相位 |
| Warrior | 野兽 | `beast.cjs`，旋转轴取躯干和腿部中心，检查反弹与狂怒 |
| Knight | 猎人和共用动作 | `shared.cjs` 与上一版动作。漫游者和女巫共 7 个帧位复用猎人收势 |
| Seafarer | Seafarer | 主体在 `scripts/lap-v402-seafarer.cjs`，`UpSlash` 与 `Wall Slash` 还受共用地址影响 |

## 骨骼与导出

- `scripts/lap-motion.cjs` 的 `outfit('base')` 或 `outfit('boc')` 加载 `front`、`home` 和 `back`。`lappland.cjs` 对这套 3.5.51 JSON 的旧 skins、曲线做内存转换后交由 3.8 读取器。原始文件保留。
- `lap-v4-pose.cjs` 的 `frame(near,far,lean,dip,shift,spread,look,wind,extras)` 用两组三元角度控制近远侧的上臂、前臂及手持道具朝向，屏幕 Y 向下。先解髋和腿的 IK，再解手臂，更新世界变换后对齐道具。注意两套服装的腿部目标父级不同。头发、尾巴和袖口可延迟少量跟随。
- `lap-v402-build.cjs` 的 `draw` 和 `render.cjs` 的 `geometry` 为普通片段计算镜像和留白。画布原点 `(px,py)` 写成 `@p{px}_{h-py}.png`。贴图路径用 `Packs/<slug>/Stitchwork/Sprites/<collection>/Clips/<clip>/<sprite>@pX_Y.png`。换姿势后同时核对文件名与 PNG。
- 在本工程坐标中，站立地面姿势的脚底基准为 Y=99，贴墙时身体右界为 X=30。空中、坐姿、特效和 T2D 分开处理。检查裁边、透明度、遮挡、道具是否穿地。用姿势顶点和实际渲染像素交叉验证。
- `lap-v403-sequences.cjs` 的 `expand` 按帧率和循环起点拼接。预览固定原点，关键时刻可叠参考线。同时看实速和慢放，真实场景位移仍以游戏为准。

## 迁移到用户提供的新角色

先读骨骼版本和 atlas 的全部页名，核对对应图片、尺寸、网格、蒙版、动画与正反面。`.skel` 或 `.json`、`.atlas` 和实际贴图各承担不同内容，索引缺图时只做可验证的动作结构分析。不要假定其他角色骨骼名、约束或皮肤层次与拉普兰德相同。

另建角色输入、加载器、骨骼映射、输出名和包标识。沿用本机游戏时序索引，先用待机、走跑、起跳落地、一个攻击收尾和镜像校准足底、重心、手部及比例。再按用户范围扩展场景和纹章。只处理用户提供或有权使用的角色素材，保留独立包边界。
