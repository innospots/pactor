/**
 * 导航组件资源模型与配置类型。
 *
 * 与既有 `Sidebar` 完全独立：本模块只描述《Navigation System Design V1.1》
 * 的导航资源（模块 / 分组 / 菜单项）与配置，不依赖路由库，也不依赖
 * runtime / i18n 包——文案由宿主经 `labels` 注入（DSL 层用 useI18n）。
 */

/** 尺寸档位：与 `@pactor-app/ui` 的 ControlSize 结构一致（small | middle | large） */
export type NavigationSize = 'small' | 'middle' | 'large';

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
export type NavigationCollapseControlPosition = 'header' | 'footer' | 'edge';

/** 固定条/面板的菜单项展示设置 */
export interface NavigationItemAppearanceConfig {
  display: NavigationItemDisplay;
  direction: NavigationItemDisplayDirection;
}

/** Dock 悬浮容器几何 */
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
  remember: boolean;
  persistKey?: string;
  control: NavigationCollapseControlConfig;
}

/** 浮层尺寸覆盖 */
export interface NavigationOverlayConfig {
  size?: NavigationSize;
}

/** 归一化后的完整导航配置 */
export interface NormalizedNavigationConfig {
  layout: NavigationLayout;
  expanded: {
    presentation: NavigationPresentationConfig;
    defaultExpanded: NavigationDefaultExpanded;
    collapse: NavigationCollapseConfig;
    collapsed: {
      behavior: NavigationCollapsedBehavior;
      menuScope: NavigationMenuScope;
    };
  };
  rail: {
    variant: NavigationRailVariant;
    item: NavigationItemAppearanceConfig;
    dock: NavigationDockConfig;
  };
  interaction: {
    /**
     * @deprecated 浮层已统一为点击展开，仅 tooltip 响应悬停；保留字段用于
     * 兼容既有配置，不再影响交互。
     */
    trigger: NavigationTrigger;
    behavior: NavigationHoverBehavior;
    /** @deprecated 点击展开无延迟；保留字段用于兼容既有配置。 */
    openDelay: number;
    /** @deprecated 点击展开无延迟；保留字段用于兼容既有配置。 */
    closeDelay: number;
    closeOnSelect: boolean;
    overlay: NavigationOverlayConfig;
  };
  primaryPanel: { width?: string; item: NavigationItemAppearanceConfig };
  secondaryPanel: {
    variant: SecondaryPanelVariant;
    width?: string;
    item: NavigationItemAppearanceConfig;
  };
  appearance: {
    display: NavigationItemDisplay;
    direction: NavigationItemDisplayDirection;
    activeStyle: NavigationActiveStyle;
    density: NavigationDensity;
    iconScope: NavigationIconScope;
    indicatorSide: NavigationIndicatorSide;
  };
  responsive: { mobile: NavigationMobileMode; tablet: boolean };
}

/** 导航配置（全部字段可选，归一化时补默认值） */
export interface NavigationConfig {
  layout?: NavigationLayout;
  expanded?: {
    presentation?: {
      type?: NavigationStructure;
      tree?: Partial<NavigationTreeConfig>;
      accordion?: Partial<NavigationPresentationConfig['accordion']>;
      group?: Partial<NavigationPresentationConfig['group']>;
    };
    defaultExpanded?: NavigationDefaultExpanded;
    collapse?: {
      remember?: boolean;
      persistKey?: string;
      control?: {
        position?: NavigationCollapseControlPosition;
        expanded?: { icon?: string; label?: string };
        collapsed?: { icon?: string; label?: string };
      };
    };
    collapsed?: {
      behavior?: NavigationCollapsedBehavior;
      menuScope?: NavigationMenuScope;
    };
  };
  rail?: {
    variant?: NavigationRailVariant;
    item?: Partial<NavigationItemAppearanceConfig>;
    dock?: Partial<NavigationDockConfig>;
  };
  interaction?: {
    /** @deprecated 浮层统一点击展开，此字段不再生效（保留兼容）。 */
    trigger?: NavigationTrigger;
    behavior?: NavigationHoverBehavior;
    /** @deprecated 点击展开无延迟，此字段不再生效（保留兼容）。 */
    openDelay?: number;
    /** @deprecated 点击展开无延迟，此字段不再生效（保留兼容）。 */
    closeDelay?: number;
    closeOnSelect?: boolean;
    overlay?: { size?: NavigationSize };
  };
  primaryPanel?: {
    width?: string;
    item?: Partial<NavigationItemAppearanceConfig>;
  };
  secondaryPanel?: {
    variant?: SecondaryPanelVariant;
    width?: string;
    item?: Partial<NavigationItemAppearanceConfig>;
  };
  appearance?: {
    display?: NavigationItemDisplay;
    direction?: NavigationItemDisplayDirection;
    activeStyle?: NavigationActiveStyle;
    density?: NavigationDensity;
    iconScope?: NavigationIconScope;
    indicatorSide?: NavigationIndicatorSide;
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
}

/** active 推导结果 */
export interface ResolvedNavigationActive {
  activeModuleId: string | null;
  activeMenuId: string | null;
}
