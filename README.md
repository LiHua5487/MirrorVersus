# MirrorVersus

《边狱巴士（Limbus Company）》罪人敌对与自由斗蛐蛐模组。直接将原生 `BattleUnitModel_Player` 实例化到敌方阵营（集中遭遇战），通过动态 IL2CPP 虚表补丁规避 ICF 共享 thunk 陷阱，告别 `ShadowAbnormality_Jealousy` 异想体套壳与逐人格特判。

![Web配置器-VS对阵](vs.png)

## 安装

（基于 Lethe / BepInEx IL2CPP 与 .NET 6 构建，当前版本 `v1.0.0`）

1. 从本仓库的 [Releases](https://github.com/LiHua5487/MirrorVersus/releases) 下载压缩包
2. 将其中的 `MirrorVersus` 文件夹放到 `./LetheLauncher-Distribution-7/BepInEx/plugins/Lethe/mods/`

安装后目录结构应为：

```text
./LetheLauncher-Distribution-7/BepInEx/plugins/Lethe/mods/
└── MirrorVersus/
    ├── MirrorVersus.dll
    ├── custom_encounters/
    │   └── MIRROR_VERSUS/
    ├── custom_limbus_data/
    │   └── team-position/
    │       └── MirrorVersus.json
    ├── presets/
    └── web/
```

## 使用说明

- 启动游戏后，按 `F9` 打开 Lethe 菜单，可点击打开本地 **Web 配置器**（也可直接在浏览器访问控制台提示的本地地址）
- 在 Web 配置器中编辑红蓝双侧编队、战斗规则、场景与 BGM 后，大厅就绪状态下可点击 **「一键开战」** 直接进入战斗
- 也可以在 Lethe 自定义关卡中选择 **「遭遇战·镜像演练场」（关卡 ID `8809901`）** 进入战斗
- 在集中遭遇战指令阶段，直接点击任意敌方罪人头顶的行动槽，可弹出原生敌方改招器；设置敌方「劣势守备」AI 后，我方按 `P` 键（胜率 / 伤害）会自动刷新敌方守备判定
- 首次启动会自动在模组目录下生成 `sandbox_config.json`、`battle_rules.json` 以及立绘缓存目录 `cache/`

## 功能说明

### 编队、预设与站位

![Web配置器-编队与属性](roster.png)

- 支持红蓝双侧各 1~12 人编队，兼容原版与自制人格
- 单单位可独立配置等级、同步阶段、初始理智、起始/最大行动槽、血量倍率、E.G.O 装备与敌方 AI 模式（原版 / 仅守备 / 劣势守备 / 仅 S1 劣势守备）
- 6 人及以下支持「定制站位」拖拽换位（只改变物理站位，不改变出战编号 `#1~#N`）；7 人及以上自动切换为紧凑 12 人常规镜像阵位
- 支持编队预设存取、排序、一键镜像与红蓝换边

### 战斗规则

- **硬币正面概率上限**：在不限制理智数值（MP）的前提下，单独对称限制硬币正面概率（设上限 `P%` 即限制在 `(100 - P)% ~ P%`，默认 `5% ~ 95%`），顶部拼点横幅与仪表盘胜率指示器同步生效，保留脚本强制 `0% / 100%` 特殊硬币
- **人数与后备**：双方最大在场人数（`0` 为全部上场，超出按编号进入后备自动替补）
- **行动槽与理智**：我方/敌方总行动槽上限、槽位转移机制（减员且无后备时由队友继承）、回合自动加槽、双方理智上限、队友阵亡降理智开关
- **资源与强度**：统一初始 E.G.O 资源、被动无视资源开关、敌方手动改招免资源耗、双方血量倍率、双方拼点威力增减、敌方等级覆盖、敌方混乱条移除数量

### 双方索敌优化

面向斗蛐蛐场景的公平性与拼点观赏性优化（可在规则页随时关闭恢复原版）：

- **保护原版特殊机制**：敌我双侧均原样保留二元性（`IsSupportSkill` 友方支援）、撤退指令、随机目标、优先索敌、手动守备、E.G.O、侵蚀以及不可转火 / 无视速度转火规则
- **敌方牌靶联合重构**：严格遵守原版 6 牌袋真实消耗，联合评估上下两排普通攻击牌与目标的真实物理/罪孽抗性、剩余血量预算、速度带对齐与适度坦克仇恨，强牌优先压制主力、弱牌收尾残血防鞭尸
- **我方 P 键校准**：胜率 P 采用自然对位正面硬刚优先 + MRV 速度解死锁补漏 + 高勇气拼点 + 真实抗性防鞭尸；伤害 P 保留原版高伤选牌并按真实抗性自动分流鞭尸槽位

### 场景与 BGM

- 支持输入任意原版关卡编号（如 `9-50`、`7-36-8`、`11031`、`11036`、`11041` 等）独立指定背景场景与战斗 BGM，并支持网页端实时预览

### 局内原生敌方改招器

- 集中遭遇战指令阶段点击敌方罪人头顶行动槽，弹出由游戏原生 `NewOperationSinActionSlot` + `NewOperationPortraitSlot` 克隆驱动的技能选择列
- 上下两行基础攻击技能原生驱动卡面特效（指令标记、守备高亮、楔子双子连携标记等，零逐人格特判）
- 敌方头顶行动槽实时显示普通共鸣（`×N`）与完全共鸣（`完×N`）光框提示
- 短按头像切换守备技能；长按头像或点「选择 E.G.O」唤起原生 `EGOSelectUIController` 释放觉醒/侵蚀 E.G.O
- 支持切换敌方攻击目标与「免资源耗开 E.G.O」测试开关

## 版本记录

### v1.0.0

- 首个正式版本发布：原生 `BattleUnitModel_Player` 敌对引擎、Web 可视化配置器、自定义站位、战斗规则、斗蛐蛐对称索敌优化与局内原生敌方改招器
- 新增敌方头顶行动槽罪孽共鸣 / 完全共鸣视觉提示
- 敌方「劣势守备」AI 策略改为我方按 `P` 键后自动刷新
- 修复仅含英文/跨语言词条的 Mod 人格名称显示 `Unknown` 的问题
- 修复楔子事务所双子在改招展开 UI 中的连携标记显示问题

## 其他模组接入

### 方式 A：C# 接口注册（推荐）

1. 在 `.csproj` 中引用 `MirrorVersus.dll`（`<Private>false</Private>`）
2. 在插件类上声明硬依赖：
   ```csharp
   [BepInDependency(SinnerEnemyAPI.PluginGuid, BepInDependency.DependencyFlags.HardDependency)]
   ```
3. 在 `Load()` 中调用 `SinnerEnemyAPI.RegisterStage(...)`：
   ```csharp
   SinnerEnemyAPI.RegisterStage(8809911, new SinnerStageConfig
   {
       StageId = 8809911,
       DisplayName = "蜘蛛巢父辈",
       InitialSinStockPerAttribute = 6,
       Scene = new SinnerStageSceneConfig
       {
           MapStageLabel = "9-50",
           BgmStageLabel = "9-49"
       },
       Enemies = new List<SinnerEnemyUnitConfig>
       {
           new SinnerEnemyUnitConfig { PersonalityId = 10916, Level = 60, SyncLevel = 4 },
           new SinnerEnemyUnitConfig { PersonalityId = 10115, Level = 60, SyncLevel = 4 },
           new SinnerEnemyUnitConfig { PersonalityId = 11115, Level = 60, SyncLevel = 4 },
           new SinnerEnemyUnitConfig { PersonalityId = 10614, Level = 60, SyncLevel = 4 },
           new SinnerEnemyUnitConfig { PersonalityId = 10415, Level = 60, SyncLevel = 4 }
       }
   });
   ```
4. 配套的 `custom_encounters/<NAME>/encounter.json` 中 `waveList[0].unitList` 留空 `[]` 即可，无需编写 `abnormality-unit` / `abnormality-part` 文件

### 方式 B：纯 JSON 声明式自动注册

在任意 Lethe 模组目录下放置 `sinner_enemies/<任意名称>.json`，字段与 `sandbox_config.json` 一致并写明 `StageId`，启动时会自动发现并在每次进关时热重载。
