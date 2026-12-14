import type { NavigationConfig } from '@pactor-app/ui/ui';

export type NavigationField =
  | 'expanded.size'
  | 'expanded.presentation.type'
  | 'expanded.presentation.tree'
  | 'expanded.presentation.accordion'
  | 'expanded.presentation.group'
  | 'expanded.defaultExpanded'
  | 'expanded.collapse.enabled'
  | 'expanded.collapse.target'
  | 'expanded.collapse.remember'
  | 'expanded.collapse.control'
  | 'expanded.collapsed.size'
  | 'expanded.collapsed.behavior'
  | 'expanded.collapsed.menuScope'
  | 'expanded.collapsed.item'
  | 'rail.variant'
  | 'rail.size'
  | 'rail.item'
  | 'rail.dock'
  | 'interaction.trigger'
  | 'interaction.behavior'
  | 'interaction.openDelay'
  | 'interaction.closeDelay'
  | 'interaction.closeOnSelect'
  | 'interaction.overlay.size'
  | 'primaryPanel'
  | 'secondaryPanel'
  | 'secondaryPanel.width'
  | 'appearance.display'
  | 'appearance.direction'
  | 'appearance.labelLines'
  | 'appearance.activeStyle'
  | 'appearance.indicatorSide'
  | 'appearance.density'
  | 'appearance.iconScope'
  | 'appearance.iconSize'
  | 'appearance.fontSize'
  | 'appearance.background'
  | 'appearance.itemRadius'
  | 'regions.header'
  | 'regions.footer'
  | 'pageNavigation'
  | 'responsive';

export interface FieldVisibility {
  enabled: boolean;
  hidden: boolean;
  reason?: string;
}

export type NavigationVisibility = Record<NavigationField, FieldVisibility>;

interface StateOptions {
  hidden?: boolean;
  reason?: string;
}

function state(enabled: boolean, options: StateOptions = {}): FieldVisibility {
  return {
    enabled,
    hidden: enabled ? false : options.hidden === true,
    ...(enabled || !options.reason ? {} : { reason: options.reason }),
  };
}


/**
 * 只读取可见性判断需要的字段，并按 ui 的默认值补齐。
 *
 * 刻意不调用 `@pactor-app/ui/ui` 的 `normalizeNavigationConfig`：根入口要保持
 * 框架无关，ui 的导航模块图会带上 React，服务端（如 Next Route Handler 的
 * RSC 边界）引用本文件时会报 "importing a module that depends on createContext"。
 */
interface NavigationStateView {
  layout: 'expanded' | 'rail';
  rail: { variant: 'full-height' | 'dock' };
  expanded: {
    presentation: { type: 'tree' | 'accordion' | 'group' };
    collapse: { enabled: boolean; target: 'collapsed' | 'hidden' };
    collapsed: {
      behavior: 'none' | 'expand-primary' | 'expand-navigation' | 'expand-secondary';
    };
  };
  interaction: {
    trigger: 'click' | 'hover';
    behavior: 'expand-primary' | 'expand-secondary';
  };
  secondaryPanel: { variant: 'card' | 'full-height' };
  appearance: {
    activeStyle: string;
    direction: 'horizontal' | 'vertical';
    iconScope: string;
  };
}

function resolveNavigationState(config: NavigationConfig): NavigationStateView {
  return {
    layout: config.layout ?? 'expanded',
    rail: { variant: config.rail?.variant ?? 'full-height' },
    expanded: {
      presentation: { type: config.expanded?.presentation?.type ?? 'tree' },
      collapse: {
        enabled: config.expanded?.collapse?.enabled ?? true,
        target: config.expanded?.collapse?.target ?? 'collapsed',
      },
      collapsed: {
        behavior: config.expanded?.collapsed?.behavior ?? 'expand-navigation',
      },
    },
    interaction: {
      trigger: config.interaction?.trigger ?? 'click',
      behavior: config.interaction?.behavior ?? 'expand-secondary',
    },
    secondaryPanel: { variant: config.secondaryPanel?.variant ?? 'card' },
    appearance: {
      activeStyle: config.appearance?.activeStyle ?? 'soft',
      direction: config.appearance?.direction ?? 'horizontal',
      iconScope: config.appearance?.iconScope ?? 'all',
    },
  };
}

/** 给定导航配置，返回每项设置在该状态下的可用性。 */
export function resolveNavigationVisibility(
  config: NavigationConfig = {},
): NavigationVisibility {
  const c = resolveNavigationState(config);

  const expanded = c.layout === 'expanded';
  const rail = c.layout === 'rail';
  const dock = rail && c.rail.variant === 'dock';
  const structure = c.expanded.presentation.type;

  const collapseOn = expanded && c.expanded.collapse.enabled;
  const collapsedList = collapseOn && c.expanded.collapse.target === 'collapsed';
  const primary = c.interaction.behavior === 'expand-primary';
  const secondary = c.interaction.behavior === 'expand-secondary';
  const hover = c.interaction.trigger === 'hover';

  return {
    'expanded.size': state(expanded, { hidden: rail, reason: '展开式布局才生效' }),
    'expanded.presentation.type': state(expanded, { hidden: rail }),
    'expanded.presentation.tree': state(expanded && structure === 'tree', {
      hidden: rail,
      reason: '结构为树形时生效',
    }),
    'expanded.presentation.accordion': state(expanded && structure === 'accordion', {
      hidden: rail,
      reason: '结构为手风琴时生效',
    }),
    'expanded.presentation.group': state(expanded && structure === 'group', {
      hidden: rail,
      reason: '结构为分组时生效',
    }),
    'expanded.defaultExpanded': state(expanded, { hidden: rail }),
    'expanded.collapse.enabled': state(expanded, { hidden: rail }),
    'expanded.collapse.target': state(collapseOn, { hidden: rail, reason: '先开启允许收起' }),
    'expanded.collapse.remember': state(expanded, { hidden: rail }),
    'expanded.collapse.control': state(collapseOn, { hidden: rail, reason: '先开启允许收起' }),
    'expanded.collapsed.size': state(collapsedList, {
      hidden: rail,
      reason: '收起目标为紧凑收起时生效',
    }),
    'expanded.collapsed.behavior': state(collapsedList, {
      hidden: rail,
      reason: '收起目标为紧凑收起时生效',
    }),
    'expanded.collapsed.menuScope': state(
      collapsedList && c.expanded.collapsed.behavior !== 'none',
      { hidden: rail, reason: '收起行为为无展开时不生效' },
    ),
    'expanded.collapsed.item': state(collapsedList, {
      hidden: rail,
      reason: '收起目标为紧凑收起时生效',
    }),
    'rail.variant': state(rail, { hidden: expanded }),
    'rail.size': state(rail, { hidden: expanded }),
    'rail.item': state(rail, { hidden: expanded }),
    'rail.dock': state(dock, { hidden: expanded, reason: '仅 Dock 容器生效' }),
    'interaction.trigger': state(true),
    'interaction.behavior': state(true),
    'interaction.openDelay': state(hover, { reason: '仅悬停触发生效' }),
    'interaction.closeDelay': state(hover, { reason: '仅悬停触发生效' }),
    'interaction.closeOnSelect': state(secondary, { reason: '仅二级浮层生效' }),
    'interaction.overlay.size': state(true),
    primaryPanel: state(primary, { reason: '行为为一级浮层时生效' }),
    secondaryPanel: state(secondary, { reason: '行为为二级浮层时生效' }),
    'secondaryPanel.width': state(secondary && c.secondaryPanel.variant === 'card', {
      reason: '全高面板跟随导航条宽度',
    }),
    'appearance.display': state(expanded, { hidden: rail }),
    'appearance.direction': state(true),
    'appearance.labelLines': state(c.appearance.direction === 'horizontal', {
      reason: '竖排名称按宽度缩放',
    }),
    'appearance.activeStyle': state(true),
    'appearance.indicatorSide': state(c.appearance.activeStyle === 'indicator', {
      reason: '仅指示条样式生效',
    }),
    'appearance.density': state(true),
    'appearance.iconScope': state(true),
    'appearance.iconSize': state(c.appearance.iconScope !== 'none', {
      reason: '图标范围设为隐藏时不生效',
    }),
    'appearance.fontSize': state(true),
    'appearance.background': state(true),
    'appearance.itemRadius': state(true),
    'regions.header': state(expanded, { hidden: rail }),
    'regions.footer': state(expanded, { hidden: rail }),
    pageNavigation: state(true),
    responsive: state(true),
  };
}
