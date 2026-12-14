/**
 * Navigation 组件层出口（子路径 `@pactor-app/ui/ui`）。
 *
 * 原生兼容 Pactor 体系：
 * - size：`NavigationSize` + `[data-size]` 映射密度令牌；
 * - 皮肤：`--navigation-*` 语义/组件令牌，随主题与暗色模式切换；
 * - 国际化：`NavigationLabels` 由上层（DSL useI18n）注入。
 *
 * 命名避开 DSL 类型 `Navigation`：根容器为 `NavigationRoot`，
 * 含主内容区为 `NavigationShell`。
 */
export {
  defaultNavigationConfig,
  normalizeNavigation,
  normalizeNavigationConfig,
  normalizeNavigationItems,
} from './config.js';
export type { NormalizedNavigationItem } from './config.js';
export {
  defaultNavigationLabels,
  mergeNavigationLabels,
} from './labels.js';
export {
  NavigationProvider,
  useNavigation,
} from './provider.js';
export type {
  NavigationActionPayload,
  NavigationActions,
  NavigationContextValue,
  NavigationProviderProps,
} from './provider.js';
export { NavigationGroupMenu } from './menus/group-menu.js';
export type { NavigationGroupMenuProps } from './menus/group-menu.js';
export { NavigationRoot } from './root.js';
export type { NavigationRootProps } from './root.js';
export { NavigationShell } from './shell.js';
export type { NavigationShellProps } from './shell.js';
export { NavigationRegion } from './regions/region-renderer.js';
export type { NavigationRegionProps } from './regions/region-renderer.js';
export { NavigationActionItem } from './actions/action-item.js';
export type { NavigationActionItemProps } from './actions/action-item.js';
export { NavigationPageNavigation } from './secondary/page-navigation.js';
export type { NavigationPageNavigationProps } from './secondary/page-navigation.js';
export type {
  NavigationAccordionMode,
  NavigationAction,
  NavigationActionMenu,
  NavigationActionMenuGroup,
  NavigationActionMenuItem,
  NavigationActionMenuPlacement,
  NavigationActionType,
  NavigationActiveStyle,
  NavigationBackground,
  NavigationCollapseConfig,
  NavigationCollapseControlConfig,
  NavigationCollapseControlPosition,
  NavigationCollapseTarget,
  NavigationCollapsedBehavior,
  NavigationCollapsedItemConfig,
  NavigationConfig,
  NavigationDefaultExpanded,
  NavigationDisplayState,
  NavigationExpandIcon,
  NavigationExpandIconSide,
  NavigationExpandMode,
  NavigationHiddenConfig,
  NavigationHoverBehavior,
  NavigationItem,
  NavigationItemDisplay,
  NavigationItemDisplayDirection,
  NavigationItemType,
  NavigationLabels,
  NavigationLayout,
  NavigationMobileMode,
  NavigationOverlayConfig,
  NavigationOverlayState,
  NavigationPageNavigationConfig,
  NavigationParentAction,
  NavigationPresentationConfig,
  NavigationProfile,
  NavigationRadius,
  NavigationRailVariant,
  NavigationRegionConfig,
  NavigationRegionItemDisplay,
  NavigationRegionNode,
  NavigationSecondaryPanelPresentation,
  NavigationShadow,
  NavigationSize,
  NavigationStructure,
  NavigationTooltipMode,
  NavigationTreeConfig,
  NavigationTreeStyle,
  NavigationTrigger,
  NormalizedNavigationConfig,
  ResolvedNavigationActive,
  SecondaryPanelVariant,
} from './types.js';
