# MirrorVersus (`v1.6.1`)

支持自定义的罪人斗蛐蛐控制台 mod ，摆脱嫉妒大罪的石山代码，直接将原生 `BattleUnitModel_Player` 实例化到敌方阵营（集中遭遇战），通过动态 IL2CPP 虚表补丁规避 ICF 共享 thunk 陷阱，告别 `ShadowAbnormality_Jealousy` 异想体套壳与逐人格特判

包含了独立的敌方手操 mod `EnemyManualControl.dll`，全遭遇战通用，支持敌方罪人、异想体等单位

![Web配置器-VS对阵](vs.png)

## 安装

1. 从本仓库的 [Releases](https://github.com/LiHua5487/MirrorVersus/releases) 下载压缩包
2. 将其中的 `MirrorVersus` 文件夹放到 `./LetheLauncher-Distribution-7/BepInEx/plugins/Lethe/mods/`
3. 将敌方手操 mod `EnemyManualControl.dll` 放到 `./LetheLauncher-Distribution-7/BepInEx/plugins/`

安装后目录结构应为

```text
./LetheLauncher-Distribution-7/BepInEx/plugins/Lethe/mods/
└── MirrorVersus/
    ├── MirrorVersus.dll
    ├── custom_encounters/
    │   └── MIRROR_VERSUS/
    ├── custom_limbus_data/
    │   └── team-position/
    │       └── MirrorVersus.json
    └── web/
```

> 首次启动会自动在模组目录下生成 `sandbox_config.json`、`battle_rules.json`、预设目录 `presets/` 以及立绘缓存目录 `cache/`

## 使用说明

- 进入游戏主大厅后，点击屏幕左上角 Lethe 模组菜单中的 **「打开镜世界配置台」** 按钮打开本地 **Web 配置器**，也可直接在浏览器访问 `http://127.0.0.1:18809/`
- 在 Web 配置器中编辑红蓝双侧编队、战斗规则、场景与 BGM 后，大厅就绪状态下可点击 **「一键开战」** 直接进入游戏内战斗
- 也可以在 Lethe 自定义关卡中选择 **「遭遇战·镜像演练场」（关卡 ID `8809901`）** 进入战斗
- 在集中遭遇战指令阶段，**短按** 任意敌方罪人头顶行动槽可弹出原生敌方改招器
- 安装敌方手操 mod 后，**按住拖拽** 任意敌方头顶行动槽（含异想体部位与敌方罪人）可直接改目标至我方头顶槽或底部仪表盘列

## 功能说明

### 编队、预设与站位

![Web配置器-编队与属性](roster.png)

- 支持红蓝双侧各 1~12 人编队，兼容原版与 mod 人格；选人抽屉支持「全部 / 原版 / MOD」筛选、MOD 角标区分及按上线时间（最新 / 最早）排序
- 每个单位可独立配置等级、同步阶段、初始理智、起始/最大行动槽、血量倍率、最终血量修正（`+/-` 固定值）、E.G.O 装备（支持选择突破阶数）与敌方 AI 模式（原版 / 仅守备 / 劣势守备 / 仅 S1 劣势守备），选择后两者时，按下 P 键会自动根据胜率切换技能
- **单项一键应用全队（`⇉` 按钮）**：点击人格卡片打开右侧属性面板后，等级、同步阶数、行动槽、初始理智、血量修改、AI 策略与开关项右上角均配有 **`⇉`** 按钮，可一键将该项数值同步应用到当前阵营全队
- 6 人及以下支持「定制站位」，可拖拽换位（只改变物理站位，不改变出战编号 `#1~#N`）；7 人及以上自动切换为紧凑 12 人常规镜像阵位
- 支持编队预设存取（自动附带该方 E.G.O 饰品与完整站位配置）、排序、一键镜像与红蓝换边
- 随机抽取：在 `VS 对阵` 中央可直接点击「随机抽取」生成红蓝双方阵容；在顶栏「抽取设置」页可选择 `全罪人` 散件或 `预设池`、切换 `战力匹配 / 完全随机`、调整人数范围、战力差上限与双方战力范围，并按需勾选参与抽取的预设/单个人格及自定义战力值（默认按星级与赛季自动换算）

### 战斗规则

![Web配置器-战斗规则](rules.png)

- **红蓝分开独立设置**：每张规则卡片右上角均配有 **红蓝拆分/合并按钮**（未拆分时为单色同步图标，点击后变为蓝红双格图标并展开「我方 / 敌方」独立控件），支持对人数、行动槽、理智上下限、初始资源、被动消耗、免耗 E.G.O、血量倍率、拼点威力、抗性系数、移除混乱条、槽位转移、回合加槽与阵亡降理智按蓝/红双方分别调节；在 VS 页点击「红蓝互换」时，已拆分的非对称规则也会一并互换
- **作用域控制**：规则页总开关左侧提供 **「全关卡生效」** 开关（默认关闭，仅对斗蛐蛐关卡「镜像演练场」生效；开启后应用于游戏内所有关卡）
- **硬币正面概率上限**：在不限制理智数值的前提下，单独对称限制硬币正面概率（比如理智上限设为 `20` ，等效为硬币概率限制在 `30%~70%` ），不会影响到强制正反面的硬币
- **人数与后备**：双方最大在场人数（`0` 为全部上场，超出按编号进入后备自动替补）
- **行动槽与理智**：我方/敌方总行动槽上限、槽位转移机制（减员且无后备时由队友继承）、回合自动加槽、双方理智上限与下限、队友阵亡降理智开关
- **资源与强度**：双方初始 E.G.O 资源、持有型/共鸣型被动所需资源双模式调节（增减 / 固定）、双方使用 E.G.O 不消耗资源开关、双方自定义抗性系数（耐性 / 一般 / 脆弱）、双方血量倍率、双方拼点威力增减（`-99 ~ +99`）、我方和敌方可分别设置移除混乱条的数量或选择全部移除

### 双方索敌优化

面向斗蛐蛐场景的公平性与拼点观赏性优化（可在规则页随时关闭恢复原版）：

- **保护原版特殊机制**：敌我双侧均原样保留二元性、撤退指令、随机目标、优先索敌、手动守备、E.G.O、侵蚀以及不可转火 / 无视速度转火规则
- **敌方索敌优化**：与我方仪表盘对称，遵循原版 6 技能牌库真实消耗，且不再像原版一样固定使用下排技能，而是上下两排都会考虑
- **我方 P 键优化**：胜率 P 优先考虑拼点覆盖率，减少单方面避战的情况，低速槽优先正面硬刚指向自身的高速敌方；伤害 P 会按预估伤害自动分流，防止伤害溢出

### E.G.O 饰品

![Web配置器-EGO饰品](egogift.png)

- 支持为蓝方（我方）与红方（敌方）独立配置镜牢 E.G.O 饰品及强化等级（`0 / + / ++`），并提供单方「应用饰品」开关、一键清空与红蓝互换，支持按关键词、阶级（`Ⅰ~Ⅳ / EX`）、名称检索及按上线时间（最新 / 最早）或阶位排序
- 保存/载入预设及预设池随机抽取时自动附带对应饰品；编队存在饰品且启用时，VS 对阵页同步展示饰品图标条并支持点击预览效果
- 局内对双方在场及候补替补单位自动生效，自动隔离双侧饰品及人格共享静态状态，并对红方全局与写死阵营的单位级饰品自动进行阵营翻转隔离，完整保留全局饰品的局内特效与演出；进入战斗后支持点击原生镜牢饰品图标按钮打开蓝/红双页签饰品详情弹窗

### 场景与 BGM

- 支持输入任意原版关卡编号（如 `9-50`、`7-36-8`、`11031`、`11036`、`11041` 等）独立指定背景场景与战斗 BGM，并支持网页端实时预览；第三方模组自带的非 Addressables 自定义静态场景也可通过公开 API 注册实景预览（见下文「其他模组接入」）

### 局内敌方改招、手操拖拽、共鸣提示

- **短按改招**：集中遭遇战指令阶段短按敌方罪人头顶行动槽，在槽位旁展开技能列表（上排 / 下排 / 守备），并还原了指令标记、高亮、楔子连携等卡面特效；点击底部「E.G.O >」展开侧边面板，资源不足时对应的 EGO 将变为灰色
- **敌方手操mod**：全集中遭遇战通用，按住任意敌方头顶行动槽即可拖向我方头顶槽，并自动吸附；二元性技能可以往敌我两侧拖拽
- **共鸣提示**：敌方头顶行动槽复用原版嫉妒大罪原生共鸣渲染样式，并额外显示共鸣数量

## 其他模组接入

### 方式 A：C# 接口注册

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

### 自定义静态场景地图预览（非 Addressables AssetBundle）

如果第三方遭遇战模组使用了自带的静态 AssetBundle 战斗场景（未纳入原版 Addressables 目录），可在插件加载时调用 `SinnerEnemyAPI.RegisterCustomMapPreviewProvider` 注册预览提供器，使玩家在 Web 配置台输入该自定义关卡编号时也能直接渲染 21:9 实景缩略图：

```csharp
// 在插件 Load() 中注册（mapName 需与关卡配置中的 battleMapInfo.mapName 一致，忽略大小写）
SinnerEnemyAPI.RegisterCustomMapPreviewProvider(
    mapName: "MyCustomArenaMap",
    prefabProvider: () => MyBundleLoader.LoadMapPrefab(),
    onPreviewInstantiated: previewRoot =>
    {
        // 可选：在离屏拍照前对临时实例做材质/光照/子节点显隐调整
    }
);

// 如需卸载/移除注册
SinnerEnemyAPI.UnregisterCustomMapPreviewProvider("MyCustomArenaMap");
```

- **解析优先级**：Web 配置台生成地图预览时会优先查询已注册的自定义提供器，未命中再回退到原版 Addressables 查找
- **生命周期与线程**：`prefabProvider` 与 `onPreviewInstantiated` 均在 Unity 主线程调用；MirrorVersus 会基于返回的 Prefab 实例化一份临时预览对象，接入统一的 21:9 离屏 3D 渲染管线（自动屏蔽深度三明治辅助遮罩网格），截完 PNG 后自动销毁临时实例，不会修改原 Prefab
