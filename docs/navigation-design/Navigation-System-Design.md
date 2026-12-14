# Navigation System · 通用导航系统产品设计方案
**版本 V1.1 | 2026-12-09 | 产品与工程设计规范**
本文整合本轮导航设计的全部调整。图示为可编辑 SVG 原型，Word 使用同源高清 PNG。配置示例为建议 DSL，不代表已有运行时已经实现。
## 目录
- 01  产品定位与设计原则
- 02  展开式导航：树形结构
- 03  展开式导航：手风琴与分组
- 04  展开式导航：展开、收起与隐藏
- 05  固定导航条：全高与悬浮 Dock
- 06  浮层机制一：一级导航自身展开
- 07  浮层机制二：独立二级导航
- 08  菜单项展示与尺寸规格
- 09  导航固定区域与展开收起控制
- 10  个人信息与独立功能菜单
- 11  页面级二级导航
- 12  视觉体系与设计 Token
- 13  导航配置中心与预设
- 14  资源模型、路由与权限
- 15  DSL：展开式与固定条配置
- 16  DSL：固定区域与独立功能资源
- 17  交互状态、组件与工程实现
- 18  配置校验、响应式与验收

## 01  产品定位与设计原则
本方案面向企业 SaaS、Console、Portal、Agent 工作台与构建平台。将历次讨论统一为一套可配置导航体系：两种基础布局（Expanded / Rail）、两种固定条容器（Full-height / Dock）、三种菜单结构，以及可独立配置的交互、区域、尺寸与样式。

![图 01  九种标准导航预设（展开式三种 + 固定条六种）](assets/01-presets.svg)
*图 01  九种标准导航预设（展开式三种 + 固定条六种）*


| 预设 | 核心用途 |
| --- | --- |
| N01 树形 / N02 手风琴 / N03 分组 | 资源管理 / 模块化后台 / 轻量工作台 |
| N04 全高一级 / N05 全高 Card / N06 全高面板 | 一级入口或快速访问当前模块子菜单 |
| N07 Dock 一级 / N08 Dock Card / N09 Dock 面板 | 沉浸式工作台、构建画布、复杂模块 |

设计原则：菜单资源与布局解耦；容器与菜单结构解耦；持久布局状态与临时浮层状态解耦；全局导航、页面导航和固定功能菜单分离。九种预设是配置组合，不是九套组件。

范围说明：原型为静态视觉及交互状态示意，不是运行中的应用。尺寸、动效与默认参数为建议值，工程接入后可通过设计 Token 调整。

## 02  展开式导航：树形结构
展开式 Sidebar 长期显示完整菜单，宽度参与页面布局计算；支持树形、手风琴、分组三种结构，以及独立的展开/收起状态。

![图 02  四种树形风格（连接线、缩进、极简、层级背景）](assets/02-tree.svg)
*图 02  四种树形风格（连接线、缩进、极简、层级背景）*


| 配置项 | 可选值 / 行为 |
| --- | --- |
| 树形风格 | line / indent / minimal / nested |
| 节点图标 | 全部、仅父节点、仅一级、隐藏 |
| 展开指示 | chevron / triangle / plus-minus；左侧或右侧 |
| 缩进 | 12 / 16 / 20 / 24px；深层级避免挤压 |
| 展开模式 | multiple / single-sibling；默认当前路径展开 |
| 父节点行为 | expand / navigate / split（名称跳转、箭头展开） |
| 默认展开 | none / first-level / active-path / all |
| 状态记忆 | 保留节点 ID；切换菜单后恢复有效路径 |

菜单资源可递归嵌套；常规业务导航建议不超过三级。更深的目录优先采用页面内资源树。没有可访问子节点的分组自动隐藏。

## 03  展开式导航：手风琴与分组
手风琴强调业务模块的展开与收起；分组强调分类组织和常用入口直达。两者复用统一的 MenuItem，不另建资源模型。

![图 03  手风琴与分组布局对比](assets/03-accordion-group.svg)
*图 03  手风琴与分组布局对比*


| 配置维度 | 手风琴 Accordion | 分组 Group |
| --- | --- | --- |
| 展示样式 | 普通列表、卡片式、分隔线式 | 文字标题、隐藏标题、独立背景 |
| 展开逻辑 | 单模块 / 多模块；当前模块自动展开 | 默认平铺；可选分组折叠 |
| 模块标题 | 图文、文字；可配置箭头 | 分类标题默认不跳转 |
| 子菜单 | 列表、树形、分组 | 列表或嵌套分组 |
| 间距 | 紧凑、标准、舒适 | 留白、分隔线、组间距 |
| 适用场景 | Console、综合业务系统 | Portal、轻量工作台 |

示例：风险管理包含模型诊断、策略管理和风险监控；在手风琴中点击模块标题展开，在分组模式下这些功能直接显示。路由可访问性不依赖某个分组是否展开。

## 04  展开式导航：展开、收起与隐藏
展开/收起是持久布局状态，不改变 layout=expanded。完整状态显示原菜单结构；收起状态默认保留一级模块，完全隐藏作为可选扩展。

![图 04  持久布局状态与内容宽度变化](assets/04-collapse.svg)
*图 04  持久布局状态与内容宽度变化*


![图 05  收起后的临时导航（Overlay，不挤压页面）](assets/15-collapsed-overlays.svg)
*图 05  收起后的临时导航（Overlay，不挤压页面）*


| 状态 | 默认尺寸 | 交互规则 |
| --- | --- | --- |
| expanded | 240px（MD 面板） | 原树形 / 手风琴 / 分组结构；点击控制收起 |
| collapsed | 64px（MD 图标条） | 支持图标、图文、文字；菜单范围 module / leaf |
| hidden | 0px | 必须提供应用 Header 或外部恢复入口 |

### 收起后的临时导航

可配置 none、expand-primary（仅一级）、expand-navigation（恢复原完整菜单）、expand-secondary（Card / 全高二级浮层）。临时展开采用 Overlay，不改变内容宽度；点击固定展开则改变持久布局。

收起时保留原节点展开、滚动位置与当前路由；恢复展开时复原有效状态。选择菜单后仅关闭临时浮层，不强制改变持久布局。控制按钮可置顶、置底、边缘或外部，并可按状态独立排列。

## 05  固定导航条：全高与悬浮 Dock
Rail 长期承载一级业务导航。全高容器高度为应用可用区域 100%；Dock 在左侧垂直居中，宽度固定、高度随按钮数量变化，独立背景、圆角和阴影。

![图 06  全高导航条与不同菜单数量的 Dock](assets/05-rail-dock.svg)
*图 06  全高导航条与不同菜单数量的 Dock*


| 属性 | 全高 Full-height | 悬浮 Dock |
| --- | --- | --- |
| 位置 | 贴合左侧；顶部/底部固定 | 左侧居中；默认偏移 12px |
| 高度 | 应用可用区域 100% | 内容自适应；默认最大 90% |
| 滚动 | 仅 Body 滚动 | 容器限高后 Body 滚动 |
| 外观 | 平直、可选边框 | 卡片、胶囊、深色、玻璃、无边界、品牌 |
| 空间 | 常驻宽度参与布局 | 可预留基础宽度或完全悬浮 |

Dock 默认内边距 8px、间距 6px；高度 H = 2P + Σ按钮高度 + (n−1)G + 分隔区域高度。实际图文按钮高度参与计算；达到最大高度后滚动，Header/Footer 仍可访问。

容器默认居中，可扩展顶/底对齐；支持 8/12/16/24px 边距、4/6/8/12px 间距、五级圆角与阴影。默认不使用大幅图标放大效果。

## 06  浮层机制一：一级导航自身展开
行为 expand-primary：悬停（`interaction.trigger: hover`）或点击固定条的一级模块（无独立路由或未配置默认路由）时，导航条自身向右扩展，只展示一级菜单。不得混入二级菜单或完整树形；撑开是悬浮覆盖，页面内容矩形不变。trigger: click（默认）时悬停只显示 tooltip 与高亮。

![图 07  全高与 Dock 的一级自身展开；页面内容位置固定](assets/06-primary-hover.svg)
*图 07  全高与 Dock 的一级自身展开；页面内容位置固定*


| 事件 | 响应 |
| --- | --- |
| 悬停 / 键盘焦点 | trigger: click（默认）仅显示 tooltip 与高亮；trigger: hover 时按 openDelay 展开浮层，离开后按 closeDelay 关闭 |
| 点击一级菜单 | 有路由则进入模块入口；无路由时展开一级浮层，再次点击关闭 |
| 成功跳转 | 自动收起；页面可按模块配置展示二级导航 |
| 点击外部 / Esc | 关闭浮层并回归触发项焦点，保留原业务状态 |
| Dock 展开 | 高度、垂直位置和圆角保持稳定；仅扩展宽度 |

实现：浮层默认由点击展开；`interaction.trigger: hover` 切换为悬停展开（打开延迟 openDelay 默认 150ms，浮层间切换取 min(openDelay, 50)；指针离开导航与浮层面板后按 closeDelay 默认 250ms 关闭）。保留基础宽度占位，导航条视觉容器（surface）在独立 Overlay 层中向右撑开。图文方向变化时保持原按钮高度和位置，避免鼠标目标跳动。顶部、底部区域可配置 primaryExpanded 展示，但点击功能项不应触发浮层。

示例：全高 64px 图标条悬浮扩展至 240px 图文一级列表，点击风险管理进入 /risk/overview，浮层收起；页面自身可保留风险管理侧栏。

## 07  浮层机制二：独立二级导航
行为 expand-secondary：一级导航区域的宽度、位置、图标/文字显示均不改变。点击某个一级菜单项，只展示该模块子菜单；默认悬停只显示 tooltip，`interaction.trigger: hover` 时悬停按 openDelay 打开、切换模块取 min(openDelay, 50) 短延迟。

![图 08  全高与 Dock 分别组合 Card 和 100% 全高二级浮层](assets/07-secondary-hover.svg)
*图 08  全高与 Dock 分别组合 Card 和 100% 全高二级浮层*


| 对比 | Card | Full-height |
| --- | --- | --- |
| 高度 | 随内容变化，限高后滚动 | 应用可用区域 100% |
| 锚点 | 当前一级菜单项；自动翻转/移位 | 应用顶部；导航条右侧 |
| 容器 | 独立卡片、圆角、阴影、默认 8px 间距 | 侧边面板，默认小圆角、全高条零间距 |
| 结构 | 列表 / 树形 / 手风琴 / 分组 | 列表 / 树形 / 手风琴 / 分组 |
| 布局影响 | 无；覆盖页面 | 无；覆盖页面 |

点击另一个一级项时更新浮层内容，不改变当前路由或页面导航；无子菜单时不打开空面板。点击一级可直接进入模块入口，点击子菜单进入对应页面。默认无全屏遮罩，点击外部、Esc、选择成功或再次点击触发项后关闭。

Card 指一个模块的完整二级菜单容器，并非每个子菜单都使用一张卡片。全高面板不遮挡全局 Header（除非应用显式指定覆盖范围）。

## 08  菜单项展示与尺寸规格
固定条、展开式收起态、一级展开态、二级浮层、页面导航均可独立配置 MenuItem；图标、图文、纯文字三种模式，不绑定布局。

![图 09  图标、图文上下、仅文字、图文左右四种排列示例](assets/08-item-display.svg)
*图 09  图标、图文上下、仅文字、图文左右四种排列示例*


| 规格 | 图标 | 图文上下 | 纯文字 | 图文左右 | 面板 |
| --- | --- | --- | --- | --- | --- |
| XS | 48 | 64 | 64 | 112 | 192 |
| SM | 56 | 72 | 72 | 128 | 216 |
| MD | 64 | 80 | 80 | 144 | 240 |
| LG | 72 | 88 | 88 | 160 | 272 |
| XL | 80 | 96 | 96 | 176 | 304 |

单位：px；五个语义规格独立控制收起宽度和展开宽度。仅文字不保留图标占位；图文上下居中、左右排列默认起始对齐。支持单行截断、双行、Tooltip、简短名称和辅助状态（数量、状态点、快捷键）。

角标（badge）位置随排列变化：图文左右排列时数字角标内联在行尾；图文上下排列（收起 / 固定条竖排）时数字角标吸附在菜单项右上角；仅图标时退化为右上角状态点，数量语义保留在可访问名称中。竖排名称不做溢出截断：按菜单项可用宽度对文字 transform: scale 等比缩放，长文案在窄轨道下保持完整可见（横排仍单行截断 / 双行折行）。

仅图标必须提供可访问名称与焦点提示。展开时可独立设置 icon / icon-label / label；二级浮层不改变一级展示。

## 09  导航固定区域与展开收起控制
导航统一划分 Header、Body、Footer。Header/Footer 可独立启用、组合，业务菜单滚动不影响固定区域。Dock 的固定是相对 Dock 容器。

![图 10  展开顶部控制、展开底部控制、收起底部控制](assets/09-regions.svg)
*图 10  展开顶部控制、展开底部控制、收起底部控制*


![图 11  Footer 纵向、横向和混合组合](assets/16-footer-layouts.svg)
*图 11  Footer 纵向、横向和混合组合*


| 区域 | 功能与规则 |
| --- | --- |
| Header | Logo、应用名、空间切换、控制按钮；可隐藏 |
| Body | 业务菜单；flex:1；min-height:0；独立滚动 |
| Footer | 用户、设置、帮助、通知、外观、快捷操作；固定可见 |
| CollapseControl | header / footer / edge / external；图标或图文；状态独立排列 |

底部支持纵向 Stack、横向 Toolbar、Profile、Profile + Actions 以及 Mixed。通过 Row / Column / Divider 嵌套组成区域。展开态可以显示完整用户信息并将设置图标放在其右侧；收起态图标纵向排列、头像置底。

同一功能资源 ID 在不同状态下可改变位置、顺序和展示方式，不重复注册动作。完全隐藏时外部恢复入口必须存在。极小视口应优先压缩非必要区域，确保关键控制仍可访问。

## 10  个人信息与独立功能菜单
ProfileTrigger 独立于业务菜单。支持仅头像、头像+用户名、双行完整信息以及个人信息+并列工具按钮，展开和收起共用菜单资源。

![图 12  参考用户截图重绘的个人中心与系统设置独立浮层（使用通用示例身份）](assets/10-action-popovers.svg)
*图 12  参考用户截图重绘的个人中心与系统设置独立浮层（使用通用示例身份）*


| 触发点 | 默认弹出位置 |
| --- | --- |
| 展开态底部个人信息 | top-start；可独立配置宽度 |
| 收起态头像 / 全高条 | right-end；与头像底部对齐 |
| Dock | right，优先当前按钮对齐 |
| 顶部功能 | bottom-start；不足则自动调整 |

每个固定功能项可配置独立 menuRef：个人中心、系统设置、帮助、外观等分别拥有菜单内容与样式。点击触发默认 Popover/Dropdown，支持菜单头部、分组、分隔线、子菜单、图标、描述、快捷键、禁用、加载及危险动作确认。

功能菜单打开时关闭业务浮层；切换独立菜单自动关闭之前菜单；Esc 优先关闭最上层。执行动作不改变业务路由选中状态，退出登录等需交由应用动作处理。

## 11  页面级二级导航
页面二级导航由目标模块布局决定，属于持久页面结构；Hover 二级面板属于临时全局浮层。两者可同时存在并共享菜单资源。

![图 13  无二级导航、左侧二级导航、顶部 Tabs](assets/11-page-navigation.svg)
*图 13  无二级导航、左侧二级导航、顶部 Tabs*


| 位置 | 适用与配置 |
| --- | --- |
| none | Agent、画布、报表等宽内容页面 |
| sidebar | 树形、手风琴、分组、列表；五级宽度；允许收起 |
| top | 横向菜单 / 路由 Tabs；深层菜单可用下拉 |

页面配置允许按模块覆盖应用默认值，例如风险管理使用左侧树形、客户经营使用顶部 Tabs、Agent Builder 不展示二级。页面侧栏默认跟随 activeModule，而非临时高亮的 highlightedModule。

示例：用户在模型诊断页面，点击客户经营展开其子菜单浮层，当前风险管理侧栏和图表位置不变；实际选择客户分群且路由成功后，才更新页面导航。

页面级导航的手动收起可以改变业务布局；临时浮层不得改变已确定的布局。

## 12  视觉体系与设计 Token
所有导航区域继承应用主题。视觉属性与布局、密度独立，支持浅色、深色、品牌主题以及 CSS 语义变量。

![图 14  六种菜单选中样式](assets/12-visual-styles.svg)
*图 14  六种菜单选中样式*


![图 15  Dock 容器风格与菜单密度](assets/17-theme-density.svg)
*图 15  Dock 容器风格与菜单密度*


| 密度 | Compact | Normal | Comfortable |
| --- | --- | --- | --- |
| 普通菜单行高 | 32px | 40px | 48px |
| 图文上下最小行高 | 48px | 56px | 64px |
| 文字 / 默认图标 | 13 / 16px | 14 / 18px | 15 / 20px |
| 间距 / 水平内边距 | 2 / 8px | 4 / 12px | 6 / 16px |
| 分组间距 | 12px | 16px | 24px |

五级独立图标尺寸 12/16/20/24/28px；文字 11/12/14/15/16px。显式配置 > 密度默认 > 组件默认；实际控件应保证触控可用性与文字不裁切。

### 导航容器背景

容器背景是独立的视觉配置项（DSL `navigation.appearance.background`），与主题、密度、选中样式正交；展开式、收起态、固定条（全高 / Dock）与浮层面板统一生效。

| 取值 | 效果 | 适用场景 |
| --- | --- | --- |
| `surface`（默认） | 应用表面色（`--sidebar` 系令牌） | 常规后台、Console |
| `subtle` | 弱强调灰底（`--muted`），与页面内容区形成层级 | 内容区为白底的轻量工作台 |
| `transparent` | 背景与边框完全透明 | 悬浮 Dock 叠加在画布 / 沉浸式页面上 |
| `brand` | 品牌主色底（`--primary`）+ 主色前景，悬停 / 选中自动派生 | 品牌门户、运营平台 |
| `glass` | 半透明底 + 背景模糊（backdrop-filter） | 悬浮 Dock、沉浸式工作台 |

圆角 none/sm/md/lg/xl/full；阴影 none/sm/md/lg/xl；边框、线性/填充/双色图标（以实际图标库为准），选中 soft/indicator/solid/outline/plain/pill；动效 none/fade/slide。容器背景之外的自定义色值可通过覆盖 `--navigation-background` / `--navigation-panel-background` 等 `--navigation-*` 语义令牌实现。

## 13  导航配置中心与预设
Navigation Studio 面向应用管理员和允许调整偏好的用户。分类表单 + 实时预览，预设可一键切换，不必手动组合所有配置。

![图 16  配置中心页面原型：左侧分类、中间配置、右侧预览](assets/13-config-studio.svg)
*图 16  配置中心页面原型：左侧分类、中间配置、右侧预览*


| 配置分类 | 主要设置 |
| --- | --- |
| 基础布局 | Expanded / Rail；Full-height / Dock；预设 |
| 展示与交互 | 菜单结构、ItemDisplay、密度、浮层展开模式 |
| 区域 | Header / Footer 排列、动作注册、菜单引用、控制位置 |
| 页面导航 | 位置、结构、尺寸、模块覆盖 |
| 视觉与高级 | 导航容器背景（surface/subtle/transparent/brand/glass）、主题 Token、状态记忆、响应式、权限允许范围 |

表单联动：仅树形显示树形细项；仅 expand-secondary 显示二级浮层类型；仅 Dock 显示间距/圆角等；收起态配置仅在 collapse.enabled 时生效。支持重置默认、预览、保存、校验、取消。

配置优先级：系统默认 < 应用预设及覆盖 < 工作空间 < 允许的个人偏好。显式字段覆盖，数组按整体替换，禁止用户覆盖权限及路由。版本化保存并支持回滚。

## 14  资源模型、路由与权限
统一 Menu Resources 描述业务菜单；Action Resources 描述固定功能行为；Navigation Config 描述布局交互；Region Config 描述固定区域组合。

![图 17  配置解析、状态与渲染的关系](assets/14-architecture.svg)
*图 17  配置解析、状态与渲染的关系*


| 菜单字段 | 语义 |
| --- | --- |
| id / type | 唯一 ID；module、group、item |
| label / labelKey / shortLabel | 名称、国际化、紧凑名称 |
| icon / badge | 图标资源、数量或状态 |
| route / defaultRoute | 入口路由、模块默认页面 |
| permission / visible / disabled | 权限、展示与可操作性 |
| order / children | 同级排序、递归菜单资源 |

Module 可路由且有子菜单；Group 默认无路由，仅组织内容；Item 可为业务入口。固定条使用根级可访问模块和直达菜单。后端按权限过滤，前端再次保证空分组隐藏；菜单隐藏并不能替代接口鉴权。

深链接、刷新和浏览器前进后退均由路由推导 activeMenu/activeModule；默认入口不可访问时选择首个可访问子路由，否则隐藏无入口模块或显示无权限页。

## 15  DSL：展开式与固定条配置
采用 YAML 声明，以下是统一后的关键配置字段；完整可解析示例位于 examples 目录。旧版字段如 layout.type、rail.itemDisplay 统一收敛为 navigation.layout 与 rail.item.display。

### 示例 A：展开式树形 + 紧凑收起

```yaml
navigation:
  layout: expanded
  expanded:
    size: lg
    presentation: {type: tree, tree: {style: line, indent: 16}}
    item: {display: icon-label, direction: horizontal}
    collapse:
      enabled: true
      defaultState: expanded
      target: collapsed
      remember: true
      collapsed:
        size: xs
        menuScope: module
        item: {display: icon, tooltip: auto}
        interaction: {behavior: expand-navigation}  # 浮层点击展开
        overlay: {size: lg}
      hidden: {restoreControl: external}
```

### 示例 B：Dock + 二级 Card 浮层

```yaml
navigation:
  layout: rail
  rail:
    variant: dock
    size: md
    item: {display: icon-label, direction: vertical}
    dock: {align: center, offset: 12, padding: 8, gap: 6, maxHeight: 90%}
  interaction: {behavior: expand-secondary}  # 浮层点击展开
  secondaryPanel: {variant: card, size: md, presentation: group}
  appearance: {background: glass}       # 导航容器背景：surface/subtle/transparent/brand/glass
  pageNavigation: {position: none}
```

全高一级展开示例：rail.variant=full-height；interaction.behavior=expand-primary；primaryPanel={size: md, item:{display: icon-label, direction: horizontal}}；去除不生效的 secondaryPanel。

## 16  DSL：固定区域与独立功能资源
固定区域引用已注册动作，定义展示形态而不重复定义业务行为。下面示例中同一个 collapse 在展开态位于顶部、收起态位于底部。

```yaml
regions:
  header:
    expanded:
      - layout: row
        items: [{ref: brand, flex: 1}, {ref: collapse, display: icon}]
    collapsed: [{ref: brand, display: icon}]
  body: {overflow: auto}
  footer:
    expanded:
      - layout: row
        items: [{ref: profile, display: full, flex: 1}, {ref: settings}]
    collapsed:
      - {ref: settings, display: icon}
      - {ref: collapse, display: icon}
      - {ref: profile, display: avatar}
actions:
  collapse: {type: collapse, icon: panel-left-close}
  settings: {type: menu, icon: settings, menuRef: settings-menu}
  profile: {type: profile, menuRef: profile-menu}
actionMenus:
  profile-menu:
    trigger: click
    container: popover
    placement: {expanded: top-start, collapsed: right-end}
    groups:
      - items:
          - {label: 个人资料, route: /profile}
          - {label: 设置, menuRef: settings-menu}
          - {label: 退出登录, action: auth.logout, confirm: true}
```

完整示例补充了 brand、settings-menu、help-menu、通知抽屉和用户信息字段定义。固定条使用 default / primaryExpanded 区域配置，临时一级展开时才应用 primaryExpanded；二级浮层不会改变区域配置。

注册动作支持 route、menu、profile、action、dialog、drawer、toggle、collapse、component、divider。路由、组件和动作引用必须通过允许列表解析，禁止从 YAML 执行任意脚本。

## 17  交互状态、组件与工程实现
推荐以 NavigationProvider、NavigationShell、RegionRenderer、菜单渲染器和浮层渲染器组成组件系统。Expanded 收起态复用 RailMenu，而不改变基础布局语义。

| 状态 | 职责 |
| --- | --- |
| layout / displayState | expanded \| rail；expanded / collapsed / hidden（仅 Expanded） |
| activeModuleId / activeMenuId | 由当前路由推导，选择成功后更新 |
| highlightedModuleId | 点击打开浮层时高亮触发项，绝不更新路由 |
| overlayState | closed / primary / navigation / secondary |
| expandedNodeIds / secondaryCollapsed | 节点展开与页面侧栏状态 |
| openActionMenuId | 固定功能菜单及子菜单栈；与业务浮层互斥 |

### 实现组件划分

```text
navigation/
  core/        types, schema, provider, resolver, state
  layouts/     shell, expanded, rail, dock
  regions/     header, body, footer, region-renderer
  menus/       tree, accordion, group, rail-menu, menu-item
  overlays/    primary（仅 Expanded 收起态）, navigation, secondary-card, secondary-panel
  actions/     action-item, toolbar, menu, dispatcher, profile, collapse
  secondary/   page-sidebar, horizontal-menu
  presets/     nine presets + tokens/
```

事件时序：点击一级项 → 打开浮层并高亮触发项 → 进入浮层保持 → 切换一级项更新内容 → 选择并校验路由 → 成功后关闭及更新；trigger: click（默认）时悬停 / 键盘焦点只显示 tooltip 与高亮，trigger: hover 时悬停按 openDelay（默认 150ms，浮层间切换 50ms）打开、指针离开导航与浮层后按 closeDelay（默认 250ms）关闭；点击外部 / Esc / 再次点击触发项关闭。浮层动效建议 160–200ms；处理重复点击、快速切换及导航失败。

实现建议：Pactor DSL 注册导航布局组件；shadcn/ui 负责基础控件与可访问交互；路由、权限、i18n、动作注册通过应用适配器接入，不在组件内硬编码业务。

## 18  配置校验、响应式与验收
以下验收项作为研发、产品、测试共同基准。各默认尺寸与时间参数为本方案建议，需要在真实应用中验证。

| 验收范围 | 验收条件 |
| --- | --- |
| 九种预设 | 三种展开式、全高/Dock 各三种浮层组合均可渲染 |
| 展开收起 | 手动切换调整页面宽度；保存状态；恢复原树节点；隐藏有恢复入口 |
| 一级展开 | 仅一级菜单；宽度增大时页面矩形不变；Dock 高度和位置稳定 |
| 二级浮层 | 一级宽度与展示不变；Card 自适应、全高为应用 100%；无空浮层 |
| 菜单展示 | 三种展示模式、图文两种排列、五级尺寸、三密度均可用 |
| 固定区域 | 顶部/底部控制；用户信息与图标独立；Body 滚动不移动 Footer |
| 独立菜单 | 按动作独立内容；位置自适应；互斥；Esc 和焦点恢复 |
| 页面级导航 | 随 activeModule 更新，不随 highlightedModule（浮层高亮）更新 |
| 权限与路由 | 无权限项隐藏；深链接/刷新/前进后退选中正确 |
| 响应式与键盘 | 触控 Click；移动 Drawer；Tab、方向键、Enter、Esc；减弱动效 |

配置校验：引用 ID 唯一且存在、菜单无循环、路由合法、展开宽度大于基础宽度、隐藏有恢复入口、动作菜单引用无循环、面板宽度与内容区域可用空间适配、只读取当前布局生效的字段。

验收方法：对每个组合执行截图回归与键盘/触控测试；记录点击展开前后内容容器 bounding box，确认浮层宽高及坐标不变。路由跳转失败时保留原 active 状态并提示。

### 推荐实施顺序

阶段一：资源、路由、Token、三个展开结构与收起；阶段二：全高与 Dock、两个浮层机制；阶段三：固定区域、独立菜单、页面导航；阶段四：配置中心、预设、响应式与验收。

## 附录：配置示例文件
- [统一菜单资源](examples/menus.yaml)
- [展开式导航完整配置](examples/expanded.yaml)
- [Dock 二级卡片配置](examples/dock-card.yaml)
- [全高一级展开配置](examples/rail-primary.yaml)

所有原型同时提供 SVG 源文件与 PNG 预览；Markdown 请与 assets、examples 目录一同使用。
