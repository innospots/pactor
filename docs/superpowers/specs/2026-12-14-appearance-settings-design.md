# 外观与导航设置（Appearance Settings）设计

日期：2026-12-14
状态：待评审（需求方已确认包结构、存储形态、字体语义、示例位置，预览内建）

## 背景与问题

当前可配置能力分散在三处，且没有统一的设置界面：

| 能力 | 现状 | 位置 |
| --- | --- | --- |
| 颜色模式 / 主题 | `SkinSwitcher` + localStorage（`pactor.mode` / `pactor.theme`） | `packages/shell/src/client/skin.ts` |
| 布局密度 | `applyGlobalSize` + localStorage（`pactor.size`） | `packages/ui/src/lib/global-size.ts` |
| 导航配置 | `NavigationConfig` 类型完整，但没有可视化配置入口 | `packages/ui/src/ui/navigation/types.ts` |

设计文档 `docs/navigation-design/Navigation-System-Design.md §13` 已规定「配置中心 + 九种预设 + 表单联动」，但工程侧一直缺失。同时，消费方不一定使用 `@pactor-app/shell`，设置能力不能只存在于 shell。

## 目标

1. 新增独立包 `@pactor-app/appearance`（React，不依赖 shell），同时提供：
   - 统一的设置 JSON 结构（schemaVersion 1）；
   - 默认值 + 可被宿主 props 覆盖；
   - 外观设置面板（颜色模式 / 主题 / 布局密度 / 字体 / 字号）；
   - 导航设置面板（布局 / 样式 / 区域，内建实时预览）；
   - 把配置应用到页面的能力（DOM 副作用）；
   - 服务端契约与可选参考实现（Web 标准 handler，可自由替换存储）。
2. 不同状态只暴露**真正可用**的设置项（依赖矩阵），并提供常用固定预设 + 自定义。
3. 在 `starters/apps-shell-starter/pactor-apps/general-app` 增加「外观设置」页面做演示与验收。

## 非目标

- 不实现多层覆盖优先级（系统 / 应用 / 工作空间 / 个人）。配置以单份完整文档保存，分层留作后续扩展字段。
- 不接管 shell 的 localStorage 偏好键，不修改 `SkinSwitcher` / `UserMenu` 现有行为。
- 不做权限模型：服务端 handler 由宿主自行套鉴权。
- 不新增字号以外的排版能力（字重、字距、行高不在本版范围）。

## 决策记录

| 议题 | 决定 |
| --- | --- |
| 落地包 | 新建 `packages/appearance`，theme 保持框架无关 |
| 配置粒度 | 单文档 + schemaVersion，`presetId` 仅作展示线索 |
| 服务端 | 契约 + 参考实现，放在新包的 `./server` 入口，不依赖 shell |
| 归属/作用域 | 不传 settingsId，不内建用户/租户概念 |
| 读取方式 | 组件不发 GET；初值由宿主经 props 注入，保存走 POST 或 `onSave` |
| 字体两项 | 字体族 + 字号档位（不动字重、不动间距） |
| 预览 | 内建在包内；starter 只做演示 |
| 示例位置 | general-app 新增「外观设置」页 |

## 包结构

```
packages/appearance/
├── package.json            name: @pactor-app/appearance, version 0.1.0
├── tsup.config.ts
├── src/
│   ├── schema.ts           类型 + normalizeAppearanceSettings（手写校验，非法值回退默认 + 单次 console.warn）
│   ├── defaults.ts         DEFAULT_SETTINGS、默认值表
│   ├── presets.ts          APPEARANCE_PRESETS、NAVIGATION_PRESETS、applyPreset
│   ├── visibility.ts       resolveNavigationVisibility(config) → 每项的 enabled/hidden + 原因
│   ├── apply.ts            applyAppearanceSettings / resetAppearanceSettings / appearanceBootstrapScript
│   ├── react/
│   │   ├── context.tsx     AppearanceProvider（应用副作用 + context）
│   │   ├── AppearanceSettings.tsx
│   │   ├── NavigationSettings.tsx
│   │   ├── AppearanceStudio.tsx   外观 + 导航 tab + 预览 + 保存
│   │   ├── preview.tsx    Navigation 实时预览（复用 @pactor-app/ui）
│   │   └── controls.tsx   分段按钮组 / 滑块 / 下拉等设置项控件
│   ├── server/
│   │   ├── handler.ts     createAppearanceSettingsHandler({ store })
│   │   └── stores.ts      memorySettingsStore / fileSettingsStore
│   └── styles.css
└── tests/
```

`exports`：`.`（schema / 归一化 / 预设 / 可见性 / apply，无 React）、`./react`（组件）、`./server`（服务端）、`./styles.css`。根入口保持框架无关，服务端或脚本引用不会带上 React。
依赖：`@pactor-app/theme`（应用皮肤）、`@pactor-app/ui`（预览与表单控件，运行时）、`react` 作为 peer。导航类型从 ui 以 `import type` 引入。

## 统一 JSON 结构

```ts
export interface AppearanceSettings {
  schemaVersion: 1;
  appearance: {
    colorMode: 'light' | 'dark' | 'system';
    /** null = 宿主基础皮肤（不注入任何皮肤样式） */
    theme: ThemeName | null;
    density: 'compact' | 'default' | 'comfortable';
    font: {
      family: FontFamilyId;      // system | pingfang | source-han | misans | custom
      customFamily?: string;     // family='custom' 时生效
      scale: 'compact' | 'default' | 'comfortable';
    };
  };
  navigation: NavigationConfig;  // 原样复用 ui 的类型，不新增字段
  meta?: { presetId?: string };
}
```

`normalizeAppearanceSettings(input)` 规则：

- 顶层缺失 / 非对象 → 返回全默认；
- 枚举非法 → 回退默认并记录一条告警（整次归一化只 warn 一次，列出所有字段）；
- `navigation` 直接交给 ui 的归一化逻辑（`NavigationConfig` 缺省字段由组件侧补）；
- 不接受未知顶层键（丢弃并告警）。

## 应用方式

`applyAppearanceSettings(settings)`：

| 配置 | DOM 副作用 |
| --- | --- |
| `colorMode` | `light` 移除 `data-pactor-theme`；`dark` 写 `data-pactor-theme="dark"`；`system` 按 `matchMedia('(prefers-color-scheme: dark)')` 监听并跟随，监听器单例复用 |
| `theme` | `applyTheme(theme)`（懒加载 CSS）；`null` → 移除注入的皮肤 `<style>` 与 `data-pactor-skin*` 属性 |
| `density` | `data-pactor-size="compact|comfortable"`；`default` 移除属性 |
| `font.family` | 根节点内联 `--font-sans`（`--font-mono` 只在 custom 且显式给出时覆盖） |
| `font.scale` | 注入 `<style data-pactor-appearance-text>`：乘 0.9375 / 1 / 1.0625 覆盖 `--text-xs … --text-4xl` |

字号只作用于文本标尺（正文与标题）。控件文本 `--pactor-control-text-*` 继续跟随布局密度，避免内联变量覆盖 `[data-pactor-size]` 档位导致密度失效。

`appearanceBootstrapScript(settings)` 产出可内联到 `<head>` 的字符串，供宿主在首屏写入 `data-pactor-theme` / `data-pactor-size` / 字体变量，避免闪烁。

SSR 安全：所有 apply 函数在 `typeof document === 'undefined'` 时直接返回。

## 组件 API

```tsx
// 应用层（挂载即应用；props 覆盖默认值）
<AppearanceProvider
  settings?: AppearanceSettings            // 受控
  defaultSettings?: Partial<AppearanceSettings>
  onSettingsChange?: (next) => void
/>

// 外观面板（只产出 appearance 段；整份文档的保存由 AppearanceStudio / 宿主负责）
<AppearanceSettings
  value?: AppearanceSettings['appearance']
  defaultValue?: Partial<AppearanceSettings['appearance']>
  onChange?: (next) => void
  themes?: ThemeName[]         // 限定可选皮肤
/>

// 导航面板（内建预览）
<NavigationSettings
  value={nav}
  defaultValue={nav}
  onChange={(next) => void}
  preview                       // 内建预览，默认 true
  previewItems?                 // 预览菜单资源，缺省内置示例树
  previewSize?: 'sm' | 'md' | 'lg'
  availableActions?: Record<string, NavigationAction>   // 区域 tab 可引用
  userMenu?: { enabled: boolean; onChange: (v: boolean) => void }
/>

// 组合（演示与二次封装用；保存按钮在这一层）
<AppearanceStudio
  defaultValue?: Partial<AppearanceSettings>
  saveEndpoint?: string                     // POST 整份 JSON
  onSave?: (settings: AppearanceSettings) => Promise<void>  // 优先于 saveEndpoint
/>
```

行为约定：

- 整份文档的保存只发生在 `AppearanceStudio`（或宿主自己的按钮）上：`saveEndpoint` 存在时 POST `JSON.stringify(settings)`，`Content-Type: application/json`；2xx 显示成功，非 2xx 显示错误且**不清空**用户改动。
- 组件不发 GET；`defaultValue` 是唯一初值来源，服务端 handler 的 `GET` 仅供宿主 SSR 读取后注入。
- 不写 localStorage，不用 shell 的偏好键。
- 面板内切换预设只改配置，不自动保存。

## 依赖矩阵

`resolveNavigationVisibility(config)` 返回逐项状态，面板据此渲染 `hidden`（不出现）或 `disabled`（出现但灰显，符合截图里的灰态）。

| 条件 | 可设置 | 隐藏 / 灰显 |
| --- | --- | --- |
| `layout=expanded` | `expanded.size`、`expanded.presentation.*`、`defaultExpanded`、`collapse.*`、`collapsed.*` | `rail.variant`、`rail.size`、`rail.item.*`、`dock.*` |
| `layout=rail` | `rail.variant`、`rail.size`、`rail.item.*`、`interaction.*` | `expanded.*`、`collapse.*`、`collapsed.*` |
| `rail.variant=dock` | `dock.align/offset/padding/gap/maxHeight/radius/shadow/reserve` | — |
| `rail.variant=full-height` | — | `dock.*` |
| `collapse.enabled=false` | — | `collapse.target`、`collapse.control.position`、`collapsed.*` |
| `collapse.target=hidden` | — | `collapsed.size/behavior/menuScope/item.*` |
| `collapsed.behavior=none` | — | `collapsed.menuScope`、浮层展示项 |
| `interaction.trigger=click` | — | `openDelay`、`closeDelay`（标注「仅悬停」） |
| `interaction.behavior=expand-primary` | `primaryPanel.*` | `secondaryPanel.*` |
| `interaction.behavior=expand-secondary` | `secondaryPanel.*` | `primaryPanel.*` |
| `secondaryPanel.variant=full-height` | — | `secondaryPanel.width`（宽度跟随导航条） |
| `appearance.activeStyle=indicator` | `indicatorSide` | — |
| `appearance.activeStyle≠indicator` | — | `indicatorSide` |
| `appearance.direction=vertical` | — | `labelLines` |
| `appearance.iconScope=none` | — | `iconSize` |
| `presentation.type=tree` | `tree.*` | `accordion.*`、`group.*` |
| `presentation.type=accordion` | `accordion.*` | `tree.*`、`group.*` |
| `presentation.type=group` | `group.*` | `tree.*`、`accordion.*` |
| `userMenu` 未传入 | — | 区域 tab 的账户菜单项 |

状态切换时的取值策略：切换 `layout` / `rail.variant` / `interaction.behavior` / `presentation.type` 时，写入目标状态的合理默认值（例如转 rail 时 `rail.item.display='icon'`、`direction='vertical'`；转 expanded 恢复 `appearance.display='icon-label'`、`direction='horizontal'`），不适用字段**保留不清零**，切回可恢复。

## 预设

外观预设（`APPEARANCE_PRESETS`）：

| id | 名称 | colorMode | theme | density | font.family | font.scale |
| --- | --- | --- | --- | --- | --- | --- |
| `a1-host` | 跟随宿主 | system | null | default | system | default |
| `a2-office` | 办公浅色 | light | qing-hui | default | system | default |
| `a3-focus` | 深色专注 | dark | ning-ye | compact | pingfang | compact |
| `a4-reading` | 宽松阅读 | light | qing-ming | comfortable | source-han | comfortable |
| `custom` | 自定义 | — | — | — | — | —（不回写任何字段） |

导航预设（`NAVIGATION_PRESETS`，命名与设计文档 §01 一致）：

| id | 名称 | 关键字段 |
| --- | --- | --- |
| `n01-tree` | 树形 | `layout=expanded`、`presentation.type=tree`（style line / indent 16） |
| `n02-accordion` | 手风琴 | `layout=expanded`、`type=accordion`（multiple / plain） |
| `n03-group` | 分组 | `layout=expanded`、`type=group`（collapsible / divider） |
| `n04-rail-primary` | 全高一级 | `layout=rail`、`variant=full-height`、`behavior=expand-primary` |
| `n05-rail-card` | 全高 Card | 同上 + `behavior=expand-secondary`、`secondaryPanel.variant=card` |
| `n06-rail-panel` | 全高面板 | 同上 + `secondaryPanel.variant=full-height` |
| `n07-dock-primary` | Dock 一级 | `layout=rail`、`variant=dock`、`behavior=expand-primary` |
| `n08-dock-card` | Dock Card | 同上 + `behavior=expand-secondary`、`card` |
| `n09-dock-panel` | Dock 面板 | 同上 + `full-height` |
| `custom` | 自定义 | 不回写任何字段，保留当前导航配置 |

所有预设都不锁死尺寸：`size` 相关字段留空表示「跟随宿主」，只有用户在面板里显式选择才写入。

手动修改任意字段后 `meta.presetId='custom'`，预设卡片取消高亮；再次点预设整体覆盖（覆盖前给出「将重置当前调整」提示）。

### 自定义（默认形态，不是预设的例外）

预设只是"一次批量填入"，不是模式开关，也不会锁住任何字段：

- 外观面板与导航面板各有「自定义」入口：
  - 外观：`colorMode`、`theme`、`density`、`font.family`、`font.customFamily`、`font.scale` 六项都能单独改；
  - 导航：`NavigationConfig` 中所有可见字段都能单独改（按依赖矩阵显示/灰显）。
- 选「自定义」**不回写任何字段**，只把 `meta.presetId` 置为 `custom`，保留当前值继续编辑。
- 任意单项修改自动进入 `custom`，预设卡片取消高亮；不回退、不合并、不重置其它字段。
- 从预设切到自定义、或修改预设带出的单项，只影响被改的那一项，其它字段保持预设值。
- `presetId` 仅是展示线索：生效的永远是当前显式字段，因此回传后端的 JSON 在 `custom` 状态下也完整可读。
- 「重置」按范围区分：单项重置回默认值；面板重置回该面板的默认值（不回退到上次预设）。

字体族映射：

| id | 字体栈 |
| --- | --- |
| system | `ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif` |
| pingfang | `'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', system-ui, sans-serif` |
| source-han | `'Noto Sans SC', 'Source Han Sans SC', 'PingFang SC', system-ui, sans-serif` |
| misans | `'MiSans', 'PingFang SC', system-ui, sans-serif` |
| custom | `font.customFamily`（为空时回退 system） |

预置字体栈只声明"用哪一族"，不做字体文件加载；宿主需自行 `@font-face` / `next/font` 提供（与 `docs/theme-and-style.md §6.1` 一致）。

## 服务端契约

请求：

```
POST <saveEndpoint>
Content-Type: application/json
{ "schemaVersion": 1, "appearance": {…}, "navigation": {…}, "meta": {…} }
```

响应：2xx 视为成功，其余视为失败。服务端只需要"整份文档存取"，不参与合并与默认值计算。

参考实现（`@pactor-app/appearance/server`）：

```ts
export interface AppearanceSettingsStore {
  read(): Promise<unknown | null>;
  write(value: unknown): Promise<void>;
}
export function createAppearanceSettingsHandler(options: {
  store: AppearanceSettingsStore;
  authorize?: (req: Request) => boolean | Promise<boolean>;
}): (req: Request) => Promise<Response>;

export function memorySettingsStore(initial?: unknown): AppearanceSettingsStore;
export function fileSettingsStore(path: string): AppearanceSettingsStore;
```

- 只实现 `GET`（返回当前文档，供宿主 SSR 时读取）与 `POST`（整份覆盖），`PUT` 等同 POST，其它方法 405。
- 不内建 settingsId / 用户模型；需要区分用户时由宿主在 `authorize` 里判定并给不同的 `store` 实例。
- `fileSettingsStore` 写临时文件再 rename，避免半截 JSON。

## 演示（general-app）

1. `src/backend/pages/yaml/general-app/appearance.yaml`：`PageHeader` + 自定义组件 `AppearanceStudio`（`saveEndpoint="/api/general-app/appearance"`），初值经 `dataSources` 注入。
2. `sitemap.yaml`：新增 `appearance` 页面与「系统管理」分组下的菜单项，`pageId` 显式声明。
3. `src/app/api/general-app/appearance/route.ts`：`GET` / `POST`，用 `memorySettingsStore`（进程内）+ `createAppearanceSettingsHandler`。
4. `src/frontend/components/index.ts`：注册 `AppearanceStudio`（薄封装，把组件与模块主题样式接起来）。
5. i18n：`public/i18n/{zh-CN,en-US}/app.yaml` 增加页面标题与说明。

演示页左侧是设置面板，右侧是内建预览；保存后立即应用并保持。

## 测试

| 覆盖 | 做法 |
| --- | --- |
| 归一化 | 非法枚举 / 缺字段 / 未知键 / 嵌套 navigation 非法值，断言回退与单次 warn |
| 依赖矩阵 | 表驱动，逐行断言 `resolveNavigationVisibility` 的 enabled / hidden |
| 预设 | 每个预设 normalize 后字段符合上表；`presetId` 与字段一致 |
| apply | jsdom：断言属性、字体变量、字号样式块写入与 `reset` 清理；`system` 模式监听切换 |
| 保存 | mock fetch：断言 body 为完整 JSON、2xx/非 2xx 的 UI 状态、失败不清空改动 |
| 预览 | 渲染 `NavigationSettings preview`，断言 `Navigation` 收到归一化后的配置 |

## 风险与后续

- **ui 运行时依赖**：预览内建后 `@pactor-app/appearance` 必须依赖 ui，包体比纯契约大。可接受，因为导航设置离开 ui 渲染没有意义。
- **字号档位**只动 `--text-*`：控件文本仍随密度变化，面板里会明确标注，避免用户以为"字号档位"能改按钮文字。
- **皮肤切换闪烁**：依赖宿主使用 `appearanceBootstrapScript`；不接入时首屏可能闪一次默认皮肤。
- 后续可扩展：多层覆盖（系统/应用/工作空间/个人）、字重档位、`navigation.regions` 可视化拖拽编辑、配置版本回滚。

---

## 实现后调整（2026-12-14，按评审）

1. **取消内建预览**：`NavigationPreview` / `NavigationAppFrame` 删除。导航设置不做单独预览，配置直接作用于页面上的真实导航。
2. **作用目标是 Shell 导航**：`packages/shell` 新增 `ShellNavigation`（Pactor `Navigation` + 会话菜单映射）与 `ShellAppearanceProvider`（拉取 `/api/settings/appearance`、应用外观、广播刷新）；默认 `admin` 布局由 `NavigationShell` 换成 `ShellNavigation`。保存后导航布局 / 密度 / 选中样式即时更新。
3. **设置项收敛**：面板只暴露 14 个高频项，其余保留在 JSON：
   - 布局：布局形式、宽度、Dock 对齐（仅 Dock）、允许收起、收起行为（展开式）
   - 交互：触发方式、浮层行为、浮层形态（仅轨式）
   - 样式：菜单展示、图文排列、选中样式、容器背景
   - 区域：折叠控制位置、账户菜单显隐
   移除的细分项：分区尺寸、缩进/树形风格/展开图标/指示位置、手风琴与分组细分、打开关闭延迟、二级浮层结构、图标范围/图标大小/文字大小/圆角、区域条目编排、页面级导航、响应式、状态记忆、菜单范围。
4. **密度联动**：全局布局密度（`appearance.density`）经 `withNavigationDensity` 写入导航密度，导航面板不再重复暴露密度设置；`布局密度` 现在同时改变控件高度与导航行距。
5. **主题选择**：外观面板改为色卡网格（`THEMES[].color` 圆点 + 名称），可直接看出配色。
6. **界面布局**：设置页改为「页头 + 分段 tab + 卡片面板 + 底部保存状态」，不再使用嵌套预览框。

## 二次调整：导航形态是顶层分组

导航设置改为「形态优先」的三段式：

| 形态 | 配置映射 | 专属设置 |
| --- | --- | --- |
| 展开式 | `layout=expanded` | 宽度（expanded.size）、允许收起、收起行为 |
| 轨式 | `layout=rail` + `rail.variant=full-height` | 宽度（rail.size）、浮层行为、浮层形态、触发方式 |
| Dock | `layout=rail` + `rail.variant=dock` | 宽度、Dock 对齐、浮层行为、浮层形态、触发方式 |

- 形态用三张带示意图的卡片切换；预设行按形态过滤（展开式只出树形/手风琴/分组，轨式出全高三种，Dock 出 Dock 三种）。
- 「样式」tab（菜单展示、图文排列、选中样式、容器背景）三种形态共用；「区域」tab 在展开式下才有折叠控制位置。
- 默认主题（`theme: null`）表示**不使用任何皮肤**：首屏 `SkinHeadScript` 接收服务端保存的设置，`skin=null` 时不再读取 localStorage 的旧皮肤；运行时也会清掉旧的 `pactor.theme`。

## 三次调整：未保存也实时生效

- 设置页把草稿通过 `publishAppearancePreview` 写入窗口级预览（`pactor:appearance-preview-change`）；
  `ShellAppearanceProvider` 优先使用预览，导航布局 / 密度 / 选中样式随编辑实时变化，不需要先保存。
- 离开设置页或卸载时发布 `null`，外壳回落到已保存配置，未保存的改动自然丢弃。
- 保存仍然写整份 JSON，并额外广播 `pactor:appearance-settings-change` 让外壳拉取已落库版本。

## 四次调整：居中与「自定义」补齐

- 设置页容器改为居中（`max-width: 980px; margin: 0 auto`），不再贴着内容区左侧。
- 形态下方新增「样式」分组标题，预设条改为自适应宽度并留出上下间距。
- 补齐自定义入口：展开式在「布局」里可直接选结构（树形 / 手风琴 / 分组）；轨式与 Dock 在二级浮层下可选浮层结构（列表 / 树形 / 手风琴 / 分组）。手动改任一项后预设高亮转为「自定义」。

## 五次调整：预设命名与「自定义」移除

- 形态下的预设分组标题从「样式」改为「预设 · 该形态下的快捷配置」，避免与下方「样式」tab 重名。
- 预设行只保留真实预设（展开式：树形 / 手风琴 / 分组；轨式：全高三档；Dock：Dock 三档），移除「自定义」卡片。
- 结构（展开式）与浮层结构（轨式 / Dock）是独立设置项，手动修改时预设高亮自然消失，不需要「自定义」占位。

## 六次调整：取消导航预设，改为结构

- 导航面板完全去掉预设行（含「预设」分组与所有预设卡片），顶部只保留「导航形态」三张卡片。
- 展开式：结构 = 树形 / 手风琴 / 分组。
- 轨式 / Dock：结构 = 一级浮层 / 列表 / 树形 / 手风琴 / 分组（映射 `interaction.behavior` 与 `secondaryPanel.presentation`），替代原先的「浮层行为 + 浮层结构」两组。
- 外观预设（跟随宿主 / 办公浅色 / 深色专注 / 宽松阅读）保持不变，它属于外观而不是导航结构。

## 七次调整：轨式 / Dock 的结构枚举

- 轨式结构 = 全高一级 / 全高卡片 / 全高面板；Dock 结构 = Dock 一级 / Dock 卡片 / Dock 面板。
- 映射：一级 → `interaction.behavior=expand-primary`；卡片 → `expand-secondary` + `secondaryPanel.variant=card`；面板 → `expand-secondary` + `variant=full-height`。
- 「浮层形态」独立项取消，由结构承载。

## 八次调整：结构真正生效（分组类型）

- 运行时下发的菜单是 `{ key, label, icon, children }` 形状（`type` 缺失），ShellNavigation 原先只按 `type==='group'` 判断，分组被当成普通模块，导致「分组」结构与「树形」无差别。
- 现在同时按「有子级且没有路径」推断 group，分组资源回到 `type: 'group'`；树形 / 手风琴 / 分组三种结构分别渲染 `navigation-tree` / `navigation-accordion` / `navigation-group`。

## 九次调整：轨式 / Dock 的分组要能打开浮层

- 轨式 / Dock 下把分组按 module 处理（`flattenGroups`），点击或悬停才能打开「全高卡片 / 全高面板」浮层；
- 展开式仍保留 group，用于渲染「分组」结构；
- 实测：全高卡片 → 浮动卡片面板；全高面板 → 贴边全高面板；点击与悬停（trigger=hover）均可用。

## 十次调整：展开式「分组」结构补实现

- 文档写的是三种结构，但 ui 的 expanded 布局只区分了 tree / accordion，`group` 落回 tree，看起来和树形完全一样。
- 新增 `NavigationGroupMenu`（`navigation-group-menu`）：一级项作为分组标题、组内平铺；module 资源也按分组处理。
- `expanded` 布局与展开式完整导航浮层都接入 group 分支；树形（缩进 + 展开）与分组（标题 + 平铺）现在视觉可区分。

## 十一次调整：三种结构的默认视觉

- 展开式切换结构时套用对应默认样式：树形 → `tree.style=line`（连接线）、手风琴 → `accordion.style=divider`、分组 → `group.style=divider`。
- ui 样式补上树形分组子级容器（`navigation-group-content`）的层级线；`pactor-app/styles.css` 聚合产物同步重建。
- 实测：树形子级出现 1px 竖线；手风琴有分隔线；分组为分组标题 + 平铺项。

## 十二次调整：默认无基础皮肤

- starter 之前把「晨雾奶芙」暖色皮肤当作基础基底：`web-shell/src/modules/styles/theme.css` 与 `general-app/src/app/theme.css` 都 import 了它，所以 `theme: null` 也是橘黄色。
- 现在两处 import 与皮肤文件都移除，默认走 Pactor 中性基座（`--background: oklch(1 0 0)`、`--primary` 近黑）。
- 需要品牌底色时，在 `(workspace)/layout.tsx` 重新 import 一份自定义 `theme.css`，或在「外观设置」里选预置皮肤。

## 十三次调整：树形 / 手风琴的一级项与二级同字号

- 菜单资源里的分组（如「系统管理」）在展开式 tree / accordion 下按 module 处理：一级项渲染为普通菜单项（14px，与二级一致），不再套小号分组标题样式。
- 只有「分组」结构保留 `navigation-group-title`（12px、弱化色）。
- 实现：`ShellNavigation` 的 `flattenGroups` 条件扩展为「非展开式 或 结构 !== group」。

## 十四次调整：外观预设样式与新增三套

- 预设条去掉灰色底框（`background: transparent`，无边距内衬），预设按钮改为透明底 + 描边，选中仍用主色描边/浅色填充，与下方选项组保持一致的视觉。
- 新增三套外观预设：暖橙通勤（jin-yun / 舒适 / 苹方）、冷灰效率（qing-hui / 紧凑 / 系统字体 + 紧凑字号）、玄墨夜间（jin-yu / 深色 / 标准）。

## 十五次调整：底部账户菜单按形态适配

- 展开式：账户菜单用 `variant="sidebar"`、整行展示（头像 + 姓名 + 箭头），面板向上（side=top / align=start）。
- 轨式：保持紧凑头像；一级菜单撑开（`data-primary-expanded`）时 sidebar 形态自动回到整行。
- 收起为图标条时由 `group-data-[collapsible=icon]` 自动收起。

## 十六次调整：按 DSL 数据源规范接入

对标 `DictionaryEditor` 的既有约定，组件改为受控 + 数据源驱动：

| 能力 | 组件 API | DSL 写法 |
| --- | --- | --- |
| 读取 | `value`（`${data.appearance}`）+ `initialValue` 兜底 | `dataSources.appearance: { type: http, autoLoad: true, request: { GET ... } }` |
| 编辑 | `onChange(draft)` | 可选 `setState` |
| 保存 | `endpoint`（POST 整份 JSON）或 `onSave` 覆盖 | `props.endpoint` |
| 成功 | `onSaved(settings)` | `events.onSaved` → `reload dataSource` + `message` |
| 失败 | `onError(error)` | `events.onError` → `message` |

- 组件内部不再保留 `settings/defaultValue/saveEndpoint` 这套私有命名，也不发 GET；
- 数据源刷新后若用户没有未保存改动，组件自动采用新值；
- 保存成功仍广播 `pactor:appearance-settings-change`，供 Shell 导航/外观重新拉取。
- general-app 的 `appearance.yaml` 已改为上述数据源 + 事件接线，模块版本升到 0.1.2。

## 十七次调整：对齐 Form 组件的读写模型

复核 `Form` 组件（`packages/ui/.../Form`）与 `system-settings` 页的写法后确认统一逻辑：

| 环节 | Form 的既有做法 | AppearanceStudio 现在 |
| --- | --- | --- |
| 读取 | `dataSources` → `initialValues: ${data.settings.x}` | `initialValues: ${data.appearance}`（数据源刷新且无未保存改动时自动采用） |
| 编辑 | `onValuesChange` | `onValuesChange(draft)` |
| 保存 | `onSubmit(values)` → `request` 动作（`body: ${event}`） | `onSubmit(settings)` → `request` POST 整份 JSON |
| 结果处理 | `if` 判断 `actions.<id>` → `reload dataSource` / `message` | 同左（示例页已按此接线） |

- 移除了组件内的 `endpoint` / `onSave` / `onSaved` / `onError` 与自带 fetch，组件不再持有网络逻辑。
- Shell 外壳在设置页预览结束（离开页面）时重新拉取已保存配置，保证提交后导航状态与服务端一致。
- general-app 模块升到 0.1.3。

## 代码清理（2026-12-15）

- 删除导航预设实现：`NAVIGATION_PRESETS` / `NavigationPreset` / `applyNavigationPreset` / `CUSTOM_PRESET` / `NavigationMode`（导航改为形态 + 结构，预设只保留外观 7 套）。
- 删除已被形态优先布局取代的依赖矩阵：`src/visibility.ts` 与 `resolveNavigationVisibility`，面板不再计算/灰显未使用字段。
- 删除无人使用的控件 `NumberField` / `SelectField` 及对应样式 `.pactor-appearance-range`。
- 删除 `SETTINGS_SCHEMA_VERSION`（未被引用）、`availableActions` 透传（区域编辑器移除后无人消费）。
- 移除历史 `app-frame` 遗留样式（`.pactor-appearance-frame*`）、无用的 `:disabled` 与 `data-state` 样式。
- 公开子面板 `LayoutSection` / `StyleSection` / `ModeCards` / `setIn` 不再从 `./react` 导出（内部实现）。
