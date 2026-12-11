/**
 * 导航组件资源模型与配置类型。
 *
 * 与既有 `Sidebar` 完全独立：本模块只描述《Navigation System Design V1.1》
 * 的导航资源（模块 / 分组 / 菜单项）与配置，不依赖路由库，也不依赖
 * runtime / i18n 包——文案由宿主经 `labels` 注入（DSL 层用 useI18n）。
 */

/** 尺寸档位：五级语义规格（xs–xl），宽度表对齐设计规范 §08 */
export type NavigationSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

/** 布局：Expanded 面板 or Rail 固定条 */
export type NavigationLayout = 'expanded' | 'rail';

/** 持久布局状态：展开 / 收起 / 隐藏（仅 Expanded 有意义） */
export type NavigationDisplayState = 'expanded' | 'collapsed' | 'hidden';

/** 浮层状态：关闭 / 一级浮层（expand-primary）/ 收起态完整导航 / 二级子菜单 */
export type NavigationOverlayState = 'closed' | 'primary' | 'navigation' | 'secondary';

/** 资源项类型：模块（可含子级）、分组（标题不可导航）、普通菜单项 */
export type NavigationItemType = 'module' | 'group' | 'item';

/** Expanded 菜单结构 */
export type NavigationStructure = 'tree' | 'accordion' | 'group';

/** 树形视觉风格 */
export type NavigationTreeStyle = 'line' | 'indent' | 'minimal' | 'nested';

/** 树形同层展开模式：多开 / 单兄弟 */
export type NavigationExpandMode = 'multiple' | 'single-sibling';

/** 手风琴展开模式：单开 / 多开 */
export type NavigationAccordionMode = 'single' | 'multiple';

/** 父节点点击行为：仅展开 / 跳转并展开 / 文字跳转箭头展开 */
export type NavigationParentAction = 'expand' | 'navigate' | 'split';

/** 展开指示图标形态 */
export type NavigationExpandIcon = 'chevron' | 'triangle' | 'plus-minus';

/** 展开指示位置：名称左侧 / 行尾右侧（split 模式的独立箭头不受此项影响） */
export type NavigationExpandIconSide = 'left' | 'right';

/** 初始展开策略 */
export type NavigationDefaultExpanded = 'none' | 'first-level' | 'active-path' | 'all';

/** 浮层触发方式 */
export type NavigationTrigger = 'click' | 'hover';

/** 浮层行为：整条展开 / 只展开当前项子菜单 */
export type NavigationHoverBehavior = 'expand-primary' | 'expand-secondary';

/** 收起态临时导航行为：不展开 / 仅一级 / 完整菜单 / 二级子菜单 */
export type NavigationCollapsedBehavior =
  | 'none'
  | 'expand-primary'
  | 'expand-navigation'
  | 'expand-secondary';

/** 收起态菜单范围：仅一级模块 / 全部根级项 */
export type NavigationMenuScope = 'module' | 'leaf';

/** 菜单密度：紧凑 / 标准 / 舒适 */
export type NavigationDensity = 'compact' | 'normal' | 'comfortable';

/** 图标展示范围：全部 / 仅父节点 / 仅一级 / 隐藏 */
export type NavigationIconScope = 'all' | 'parent' | 'root' | 'none';

/** 选中指示条位置 */
export type NavigationIndicatorSide = 'left' | 'right';

/** 手风琴展示样式 */
export type NavigationAccordionStyle = 'plain' | 'card' | 'divider';

/** 分组展示样式 */
export type NavigationGroupStyle = 'plain' | 'divider' | 'card' | 'hidden';

/** 二级浮层形态：浮动卡片 / 贴导航条的全高面板 */
export type SecondaryPanelVariant = 'card' | 'full-height';

/** Rail 容器变体：全高独立条 / 宿主内容区内固定 */
export type NavigationRailVariant = 'full-height' | 'dock';

/** 菜单项展示形态 */
export type NavigationItemDisplay = 'icon' | 'icon-label' | 'label';

/** icon-label 排列方向 */
export type NavigationItemDisplayDirection = 'horizontal' | 'vertical';

/**
 * 选中态视觉：柔和高亮 / 指示条 / 实色 / 描边 / 纯文字 / 胶囊。
 * `fill` 为 soft 的旧别名，保留兼容。
 */
export type NavigationActiveStyle =
  | 'soft'
  | 'indicator'
  | 'solid'
  | 'outline'
  | 'plain'
  | 'pill'
  | 'fill';

/** 折叠控制位置（external 由宿主在导航外渲染，组件不输出容器） */
export type NavigationCollapseControlPosition = 'header' | 'footer' | 'edge' | 'external';

/** 折叠目标态：收起为图标条 / 完全隐藏（hidden 需宿主提供恢复入口） */
export type NavigationCollapseTarget = 'collapsed' | 'hidden';

/** 菜单项 Tooltip 模式：auto 仅图标时显示；never 不显示（aria-label 保留） */
export type NavigationTooltipMode = 'auto' | 'never';

/** 二级浮层内的菜单结构 */
export type NavigationSecondaryPanelPresentation = 'list' | 'tree' | 'accordion' | 'group';

/** 容器背景：主题表面 / 柔和灰底 / 透明 / 品牌色 / 毛玻璃 */
export type NavigationBackground = 'surface' | 'subtle' | 'transparent' | 'brand' | 'glass';

/** 圆角档位（菜单项 / Dock 容器共用） */
export type NavigationRadius = 'none' | 'sm' | 'md' | 'lg' | 'xl' | 'full';

/** 阴影档位（Dock 容器） */
export type NavigationShadow = 'none' | 'sm' | 'md' | 'lg' | 'xl';

/** 固定功能动作类型（collapse 为内置折叠控制） */
export type NavigationActionType =
  | 'route'
  | 'menu'
  | 'profile'
  | 'action'
  | 'collapse'
  | 'divider';

/** 区域项展示形态：图标三态 + 个人信息三态 */
export type NavigationRegionItemDisplay =
  | 'icon'
  | 'icon-label'
  | 'label'
  | 'avatar'
  | 'name'
  | 'full';

/** 功能菜单弹出位置（side + 可选对齐） */
export type NavigationActionMenuPlacement =
  | 'top'
  | 'top-start'
  | 'top-end'
  | 'right'
  | 'right-start'
  | 'right-end'
  | 'bottom'
  | 'bottom-start'
  | 'bottom-end'
  | 'left'
  | 'left-start'
  | 'left-end';

/** 固定功能动作资源：定义展示形态与引用，不重复定义业务行为 */
export interface NavigationAction {
  /** 缺省推导：menuRef → menu；route → route；否则 action */
  type?: NavigationActionType;
  icon?: string;
  label?: string;
  /** i18n 文案键（DSL 层经 t(key) 解析） */
  labelKey?: string;
  route?: string;
  /** 引用 actionMenus 的菜单 id（点击打开独立浮层） */
  menuRef?: string;
  /** 业务动作标识，触发时经 onAction 回传宿主 */
  action?: string;
  disabled?: boolean;
}

/** 功能菜单项：路由 / 子菜单（menuRef）/ 业务动作（action） */
export interface NavigationActionMenuItem {
  id?: string;
  label?: string;
  labelKey?: string;
  description?: string;
  descriptionKey?: string;
  icon?: string;
  /** 快捷键提示文本（仅展示） */
  shortcut?: string;
  route?: string;
  /** 子菜单：点击后切换当前浮层内容（可返回） */
  menuRef?: string;
  action?: string;
  disabled?: boolean;
  /** 危险动作样式 */
  danger?: boolean;
  /** 触发前确认：true 使用默认文案，字符串为确认内容 */
  confirm?: boolean | string;
}

export interface NavigationActionMenuGroup {
  label?: string;
  labelKey?: string;
  items: NavigationActionMenuItem[];
}

/** 固定功能菜单资源：内容、分组与分状态弹出位置 */
export interface NavigationActionMenu {
  /** 菜单头部标题 */
  title?: string;
  titleKey?: string;
  /** 浮层宽度（CSS 长度） */
  width?: string;
  /**
   * 分状态弹出位置；缺省按触发点所在区域推导（展开底部 top-start、
   * 收起 / 固定条 right-end、顶部 bottom-start）。
   */
  placement?: Partial<
    Record<'expanded' | 'collapsed' | 'rail', NavigationActionMenuPlacement>
  >;
  groups: NavigationActionMenuGroup[];
}

/** 个人信息（profile 动作的触发内容） */
export interface NavigationProfile {
  name?: string;
  /** 第二行信息（邮箱 / 角色等） */
  email?: string;
  /** 头像图片地址 */
  avatar?: string;
}

/**
 * 区域节点：动作引用（ref）/ 行列嵌套（layout）/ 分隔线（divider）。
 * 保留 ref：`brand`（Provider header 内容）、`content`（Provider footer 内容）、
 * `collapse`（内置折叠控制）。
 */
export type NavigationRegionNode =
  | { ref: string; display?: NavigationRegionItemDisplay; flex?: number }
  | { layout: 'row' | 'column'; items: NavigationRegionNode[] }
  | { divider: true };

/** 单个区域（Header / Footer）的分状态排列 */
export interface NavigationRegionConfig {
  /** 展开态排列（Rail / 收起态缺省回退到此列表） */
  expanded?: NavigationRegionNode[];
  /** 收起态与固定条排列 */
  collapsed?: NavigationRegionNode[];
}

/** 固定条/面板的菜单项展示设置 */
export interface NavigationItemAppearanceConfig {
  display: NavigationItemDisplay;
  direction: NavigationItemDisplayDirection;
}

/** Dock 悬浮容器几何与外观 */
export interface NavigationDockConfig {
  align: 'start' | 'center' | 'end';
  /** 距容器边缘的偏移，默认 12px */
  offset: number;
  /** 容器内边距，默认 8px */
  padding: number;
  /** 按钮间距，默认 6px */
  gap: number;
  /** 最大高度（CSS 长度），默认 90% */
  maxHeight: string;
  /** 容器圆角，默认 lg */
  radius: NavigationRadius;
  /** 容器阴影，默认 lg */
  shadow: NavigationShadow;
  /**
   * 是否预留常驻宽度参与布局（默认 true）；false 时完全悬浮，
   * 内容区铺满宿主宽度。
   */
  reserve: boolean;
}

/** 页面级二级导航配置（持久页面结构，跟随 activeModule，不随浮层高亮） */
export interface NavigationPageNavigationConfig {
  /** 位置：无 / 左侧侧栏 / 顶部横向 */
  position: 'none' | 'sidebar' | 'top';
  /** 侧栏菜单结构（top 位置忽略，固定横向列表 + 下拉） */
  presentation: NavigationSecondaryPanelPresentation;
  /** 侧栏宽度尺寸；缺省跟随 Provider size */
  size?: NavigationSize;
  /** 侧栏允许手动收起（收起为窄条，可恢复） */
  collapsible: boolean;
}

/** 移动端呈现方式 */
export type NavigationMobileMode = 'drawer' | 'inline';

/** 导航资源项：一级模块与任意层级子项共用同一结构 */
export interface NavigationItem {
  /** 同层唯一 id（必填） */
  id: string;
  /** 项类型，默认 `item` */
  type?: NavigationItemType;
  /** 显示文案（labelKey 缺省 / 解析失败时回退） */
  label?: string;
  /** i18n 文案键（DSL 层经 t(key) 解析） */
  labelKey?: string;
  /** 收起态 / Rail 下的紧凑文案 */
  shortLabel?: string;
  /** 紧凑文案的 i18n 键 */
  shortLabelKey?: string;
  /** 图标名（Icon 白名单，kebab/Pascal 均可） */
  icon?: string;
  /** 项右侧角标 */
  badge?: string | number;
  /** 角标语义文案（如「3 条待处理」）；数字角标缺省用 labels.badgeCount 生成 */
  badgeLabel?: string;
  /** 角标语义文案的 i18n 键（DSL 层经 t(key) 解析） */
  badgeLabelKey?: string;
  /** 叶子项导航路由 */
  route?: string;
  /** 父节点点击目标（不参与 active 推导） */
  defaultRoute?: string;
  /** 是否可见（false 时连同子孙一起过滤），默认 true */
  visible?: boolean;
  /**
   * 访问所需权限标识（数组为任一满足）。仅在 Provider 传入 permissions 时
   * 参与前端过滤；菜单隐藏不能替代接口鉴权，后端仍需自行过滤。
   */
  permission?: string | string[];
  /** 禁用：不触发导航 / 展开 */
  disabled?: boolean;
  /** 同层排序，值小在前；相同值保持声明顺序 */
  order?: number;
  /** 单项展示覆盖 */
  display?: NavigationItemDisplay;
  /** 单项方向覆盖 */
  direction?: NavigationItemDisplayDirection;
  children?: NavigationItem[];
}

/** 树形结构配置 */
export interface NavigationTreeConfig {
  style: NavigationTreeStyle;
  indent: 12 | 16 | 20 | 24;
  expandMode: NavigationExpandMode;
  parentAction: NavigationParentAction;
  expandIcon: NavigationExpandIcon;
  expandIconSide: NavigationExpandIconSide;
}

/** 菜单结构配置（归一化后的完整形态） */
export interface NavigationPresentationConfig {
  type: NavigationStructure;
  tree: NavigationTreeConfig;
  accordion: { mode: NavigationAccordionMode; style: NavigationAccordionStyle };
  group: { collapsible: boolean; style: NavigationGroupStyle };
}

/** 折叠控制两态独立配置 */
export interface NavigationCollapseControlConfig {
  position: NavigationCollapseControlPosition;
  expanded: { icon?: string; label?: string };
  collapsed: { icon?: string; label?: string };
}

/** 折叠状态与持久化配置 */
export interface NavigationCollapseConfig {
  /** 是否允许收起（false 时不渲染控制，宿主仍可通过 actions 切换） */
  enabled: boolean;
  /** 初始布局状态；Provider 的 defaultState prop 优先于此配置 */
  defaultState?: NavigationDisplayState;
  /** 收起目标态（hidden 时宿主必须提供恢复入口，见 hidden.restoreControl） */
  target: NavigationCollapseTarget;
  remember: boolean;
  persistKey?: string;
  control: NavigationCollapseControlConfig;
}

/** 收起态图标条的菜单项展示；缺省字段跟随 rail.item */
export interface NavigationCollapsedItemConfig {
  display?: NavigationItemDisplay;
  direction?: NavigationItemDisplayDirection;
  /** Tooltip 模式，默认 auto（仅图标时显示） */
  tooltip?: NavigationTooltipMode;
}

/** 隐藏态配置：隐藏后组件不渲染任何容器，恢复入口必须由宿主提供 */
export interface NavigationHiddenConfig {
  /** 目前仅支持 external：宿主在导航外（如应用 Header）渲染恢复入口 */
  restoreControl?: 'external';
}

/** 浮层尺寸统一覆盖；primaryPanel / secondaryPanel 的 size 优先级更高 */
export interface NavigationOverlayConfig {
  size?: NavigationSize;
}

/** 归一化后的完整导航配置 */
export interface NormalizedNavigationConfig {
  layout: NavigationLayout;
  expanded: {
    /** 展开面板尺寸；缺省跟随 Provider size */
    size?: NavigationSize;
    presentation: NavigationPresentationConfig;
    defaultExpanded: NavigationDefaultExpanded;
    collapse: NavigationCollapseConfig;
    collapsed: {
      /** 收起图标条尺寸；缺省跟随 Provider size */
      size?: NavigationSize;
      behavior: NavigationCollapsedBehavior;
      menuScope: NavigationMenuScope;
      item: NavigationCollapsedItemConfig;
    };
    hidden: NavigationHiddenConfig;
  };
  rail: {
    variant: NavigationRailVariant;
    /** 固定条尺寸；缺省跟随 Provider size */
    size?: NavigationSize;
    item: NavigationItemAppearanceConfig;
    dock: NavigationDockConfig;
  };
  interaction: {
    /** 浮层触发方式，默认 click；hover 时悬停一级项按 openDelay 打开浮层 */
    trigger: NavigationTrigger;
    behavior: NavigationHoverBehavior;
    /** 悬停打开延迟 ms（默认 150；仅 trigger='hover' 生效；浮层已打开时切换模块取 min(openDelay, 50)） */
    openDelay: number;
    /** 悬停关闭延迟 ms（默认 250；仅 trigger='hover' 生效，供指针从导航移入浮层面板） */
    closeDelay: number;
    closeOnSelect: boolean;
    overlay: NavigationOverlayConfig;
  };
  primaryPanel: {
    /** 一级浮层尺寸；缺省取 interaction.overlay.size，再缺省跟随 Provider size */
    size?: NavigationSize;
    width?: string;
    item: NavigationItemAppearanceConfig;
  };
  secondaryPanel: {
    variant: SecondaryPanelVariant;
    /** 二级浮层尺寸；缺省取 interaction.overlay.size，再缺省跟随 Provider size */
    size?: NavigationSize;
    width?: string;
    /** 浮层内菜单结构（group 依赖菜单资源中的 group 项） */
    presentation: NavigationSecondaryPanelPresentation;
    item: NavigationItemAppearanceConfig;
  };
  appearance: {
    display: NavigationItemDisplay;
    direction: NavigationItemDisplayDirection;
    activeStyle: NavigationActiveStyle;
    density: NavigationDensity;
    iconScope: NavigationIconScope;
    indicatorSide: NavigationIndicatorSide;
    /** 名称行数：1 单行截断；2 双行截断 */
    labelLines: 1 | 2;
    /** 容器背景，默认 surface */
    background: NavigationBackground;
    /** 菜单项圆角，默认 md */
    itemRadius: NavigationRadius;
    /** 显式图标尺寸档位（xs 12 / sm 16 / md 20 / lg 24 / xl 28px，优先于密度默认） */
    iconSize?: NavigationSize;
    /** 显式文字尺寸档位（xs 11 / sm 12 / md 14 / lg 15 / xl 16px，优先于密度默认） */
    fontSize?: NavigationSize;
  };
  /** 固定区域排列（Header / Footer）；未配置时渲染 Provider 传入的内容 */
  regions: {
    header?: NavigationRegionConfig;
    footer?: NavigationRegionConfig;
  };
  /** 页面级二级导航 */
  pageNavigation: NavigationPageNavigationConfig;
  responsive: { mobile: NavigationMobileMode; tablet: boolean };
}

/** 导航配置（全部字段可选，归一化时补默认值） */
export interface NavigationConfig {
  layout?: NavigationLayout;
  expanded?: {
    /** 展开面板尺寸；缺省跟随 Provider size */
    size?: NavigationSize;
    presentation?: {
      type?: NavigationStructure;
      tree?: Partial<NavigationTreeConfig>;
      accordion?: Partial<NavigationPresentationConfig['accordion']>;
      group?: Partial<NavigationPresentationConfig['group']>;
    };
    defaultExpanded?: NavigationDefaultExpanded;
    collapse?: {
      enabled?: boolean;
      defaultState?: NavigationDisplayState;
      target?: NavigationCollapseTarget;
      remember?: boolean;
      persistKey?: string;
      control?: {
        position?: NavigationCollapseControlPosition;
        expanded?: { icon?: string; label?: string };
        collapsed?: { icon?: string; label?: string };
      };
    };
    collapsed?: {
      /** 收起图标条尺寸；缺省跟随 Provider size */
      size?: NavigationSize;
      behavior?: NavigationCollapsedBehavior;
      menuScope?: NavigationMenuScope;
      item?: NavigationCollapsedItemConfig;
    };
    hidden?: NavigationHiddenConfig;
  };
  rail?: {
    variant?: NavigationRailVariant;
    /** 固定条尺寸；缺省跟随 Provider size */
    size?: NavigationSize;
    item?: Partial<NavigationItemAppearanceConfig>;
    dock?: Partial<NavigationDockConfig>;
  };
  interaction?: {
    /** 浮层触发方式，默认 click；hover 时悬停一级项按 openDelay 打开浮层 */
    trigger?: NavigationTrigger;
    behavior?: NavigationHoverBehavior;
    /** 悬停打开延迟 ms（默认 150；仅 trigger='hover' 生效） */
    openDelay?: number;
    /** 悬停关闭延迟 ms（默认 250；仅 trigger='hover' 生效） */
    closeDelay?: number;
    closeOnSelect?: boolean;
    overlay?: { size?: NavigationSize };
  };
  primaryPanel?: {
    /** 一级浮层尺寸；缺省取 interaction.overlay.size，再缺省跟随 Provider size */
    size?: NavigationSize;
    width?: string;
    item?: Partial<NavigationItemAppearanceConfig>;
  };
  secondaryPanel?: {
    variant?: SecondaryPanelVariant;
    /** 二级浮层尺寸；缺省取 interaction.overlay.size，再缺省跟随 Provider size */
    size?: NavigationSize;
    width?: string;
    /** 浮层内菜单结构，默认 tree */
    presentation?: NavigationSecondaryPanelPresentation;
    item?: Partial<NavigationItemAppearanceConfig>;
  };
  appearance?: {
    display?: NavigationItemDisplay;
    direction?: NavigationItemDisplayDirection;
    activeStyle?: NavigationActiveStyle;
    density?: NavigationDensity;
    iconScope?: NavigationIconScope;
    indicatorSide?: NavigationIndicatorSide;
    /** 名称行数：1 单行截断；2 双行截断，默认 1 */
    labelLines?: 1 | 2;
    /** 容器背景，默认 surface */
    background?: NavigationBackground;
    /** 菜单项圆角，默认 md */
    itemRadius?: NavigationRadius;
    /** 显式图标尺寸档位（xs 12 / sm 16 / md 20 / lg 24 / xl 28px，优先于密度默认） */
    iconSize?: NavigationSize;
    /** 显式文字尺寸档位（xs 11 / sm 12 / md 14 / lg 15 / xl 16px，优先于密度默认） */
    fontSize?: NavigationSize;
  };
  /** 固定区域排列（Header / Footer），引用 Provider 注册的 actions */
  regions?: {
    header?: NavigationRegionConfig;
    footer?: NavigationRegionConfig;
  };
  /** 页面级二级导航 */
  pageNavigation?: {
    position?: 'none' | 'sidebar' | 'top';
    presentation?: NavigationSecondaryPanelPresentation;
    size?: NavigationSize;
    collapsible?: boolean;
  };
  responsive?: { mobile?: NavigationMobileMode; tablet?: boolean };
}

/** 导航 UI 层内置文案（DSL 层用 useI18n 注入本地化版本） */
export interface NavigationLabels {
  /** 导航地标名（aria-label） */
  label: string;
  expand: string;
  collapse: string;
  openMenu: string;
  /** 抽屉已打开时的触发按钮文案 */
  closeMenu: string;
  closeOverlay: string;
  toggle: string;
  /** 数字角标的语义模板，必须包含 `{{count}}` */
  badgeCount: string;
  /** 功能菜单子菜单返回 */
  back: string;
  /** 危险动作默认确认文案 */
  confirmAction: string;
}

/** active 推导结果 */
export interface ResolvedNavigationActive {
  activeModuleId: string | null;
  activeMenuId: string | null;
}
