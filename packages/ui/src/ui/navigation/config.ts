/**
 * 导航配置归一化：
 * - 所有字段补默认值（Expanded / tree / md / click / expand-secondary / card；
 *   openDelay 150ms / closeDelay 250ms 仅在 trigger='hover' 时生效）
 * - 忽略未知字段（只读取已知键）
 * - 非法枚举 / 非数值回退默认值，并合并为一次 console.warn
 * - `visible: false` 的项连同子孙过滤，`order` 稳定排序；可选权限过滤与
 *   循环引用截断见 `normalizeNavigationItems`
 */
import type {
  NavigationConfig,
  NavigationItem,
  NavigationItemType,
  NavigationRegionNode,
  NavigationSize,
  NormalizedNavigationConfig,
} from './types.js';

/** 归一化后的菜单项：默认字段全部落值，children 递归归一化 */
export interface NormalizedNavigationItem extends NavigationItem {
  type: NavigationItemType;
  order: number;
  children?: NormalizedNavigationItem[];
}

const LAYOUTS = ['expanded', 'rail'] as const;
const STRUCTURES = ['tree', 'accordion', 'group'] as const;
const TREE_STYLES = ['line', 'indent', 'minimal', 'nested'] as const;
const INDENTS = [12, 16, 20, 24] as const;
const EXPAND_MODES = ['multiple', 'single-sibling'] as const;
const ACCORDION_MODES = ['single', 'multiple'] as const;
const PARENT_ACTIONS = ['expand', 'navigate', 'split'] as const;
const EXPAND_ICONS = ['chevron', 'triangle', 'plus-minus'] as const;
const EXPAND_ICON_SIDES = ['left', 'right'] as const;
const COLLAPSE_TARGETS = ['collapsed', 'hidden'] as const;
const TOOLTIP_MODES = ['auto', 'never'] as const;
const SECONDARY_PRESENTATIONS = ['list', 'tree', 'accordion', 'group'] as const;
const LABEL_LINES = [1, 2] as const;
const DISPLAY_STATES = ['expanded', 'collapsed', 'hidden'] as const;
const DEFAULT_EXPANDED = ['none', 'first-level', 'active-path', 'all'] as const;
const TRIGGERS = ['click', 'hover'] as const;
const HOVER_BEHAVIORS = ['expand-primary', 'expand-secondary'] as const;
const COLLAPSED_BEHAVIORS = [
  'none',
  'expand-primary',
  'expand-navigation',
  'expand-secondary',
] as const;
const MENU_SCOPES = ['module', 'leaf'] as const;
const PANEL_VARIANTS = ['card', 'full-height'] as const;
const RAIL_VARIANTS = ['full-height', 'dock'] as const;
const DISPLAYS = ['icon', 'icon-label', 'label'] as const;
const DIRECTIONS = ['horizontal', 'vertical'] as const;
const ACTIVE_STYLES = [
  'soft',
  'indicator',
  'solid',
  'outline',
  'plain',
  'pill',
  'fill',
] as const;
const DENSITIES = ['compact', 'normal', 'comfortable'] as const;
const ICON_SCOPES = ['all', 'parent', 'root', 'none'] as const;
const INDICATOR_SIDES = ['left', 'right'] as const;
const ACCORDION_STYLES = ['plain', 'card', 'divider'] as const;
const GROUP_STYLES = ['plain', 'divider', 'card', 'hidden'] as const;
const CONTROL_POSITIONS = ['header', 'footer', 'edge', 'external'] as const;
const MOBILE_MODES = ['drawer', 'inline'] as const;
const SIZES = ['xs', 'sm', 'md', 'lg', 'xl'] as const;
const DOCK_ALIGNS = ['start', 'center', 'end'] as const;
const BACKGROUNDS = ['surface', 'subtle', 'transparent', 'brand', 'glass'] as const;
const RADII = ['none', 'sm', 'md', 'lg', 'xl', 'full'] as const;
const SHADOWS = ['none', 'sm', 'md', 'lg', 'xl'] as const;
const PAGE_NAV_POSITIONS = ['none', 'sidebar', 'top'] as const;
const REGION_DISPLAYS = ['icon', 'icon-label', 'label', 'avatar', 'name', 'full'] as const;

/** 默认配置（归一化基准；与设计文档默认一致） */
export const defaultNavigationConfig: NormalizedNavigationConfig = {
  layout: 'expanded',
  expanded: {
    presentation: {
      type: 'tree',
      tree: {
        style: 'indent',
        indent: 16,
        expandMode: 'multiple',
        parentAction: 'expand',
        expandIcon: 'chevron',
        expandIconSide: 'right',
      },
      accordion: { mode: 'multiple', style: 'plain' },
      group: { collapsible: false, style: 'plain' },
    },
    defaultExpanded: 'active-path',
    collapse: {
      enabled: true,
      target: 'collapsed',
      remember: false,
      control: {
        position: 'header',
        expanded: {},
        collapsed: {},
      },
    },
    collapsed: {
      behavior: 'expand-navigation',
      menuScope: 'leaf',
      item: {},
    },
    hidden: {},
  },
  rail: {
    variant: 'full-height',
    item: { display: 'icon', direction: 'vertical' },
    dock: {
      align: 'center',
      offset: 12,
      padding: 8,
      gap: 6,
      maxHeight: '90%',
      radius: 'lg',
      shadow: 'lg',
      reserve: true,
    },
  },
  interaction: {
    trigger: 'click',
    behavior: 'expand-secondary',
    openDelay: 150,
    closeDelay: 250,
    closeOnSelect: true,
    overlay: {},
  },
  primaryPanel: {
    item: { display: 'icon-label', direction: 'horizontal' },
  },
  secondaryPanel: {
    variant: 'card',
    presentation: 'tree',
    item: { display: 'icon-label', direction: 'horizontal' },
  },
  appearance: {
    display: 'icon-label',
    direction: 'horizontal',
    activeStyle: 'soft',
    density: 'normal',
    iconScope: 'all',
    indicatorSide: 'left',
    labelLines: 1,
    background: 'surface',
    itemRadius: 'md',
  },
  regions: {},
  pageNavigation: {
    position: 'none',
    presentation: 'tree',
    collapsible: false,
  },
  responsive: { mobile: 'drawer', tablet: false },
};

function pickEnum<T extends string | number>(
  value: unknown,
  allowed: readonly T[],
  fallback: T,
  path: string,
  issues: string[],
): T {
  if (value === undefined) {
    return fallback;
  }
  if (
    (typeof value === 'string' || typeof value === 'number') &&
    (allowed as readonly (string | number)[]).includes(value)
  ) {
    return value as T;
  }
  issues.push(`${path}=${JSON.stringify(value)}`);
  return fallback;
}

function pickNumber(
  value: unknown,
  fallback: number,
  path: string,
  issues: string[],
): number {
  if (value === undefined) {
    return fallback;
  }
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
    return value;
  }
  issues.push(`${path}=${JSON.stringify(value)}`);
  return fallback;
}

/** 可选枚举：未设置时保留 undefined（跟随上层默认值），非法值回退并告警 */
function pickOptionalEnum<T extends string | number>(
  value: unknown,
  allowed: readonly T[],
  fallback: T,
  path: string,
  issues: string[],
): T | undefined {
  if (value === undefined) {
    return undefined;
  }
  return pickEnum(value, allowed, fallback, path, issues);
}

/** 尺寸档位：未设置时保留 undefined（跟随 Provider size），非法值回退 md 并告警 */
function pickSize(
  value: unknown,
  path: string,
  issues: string[],
): NavigationSize | undefined {
  return pickOptionalEnum(value, SIZES, 'md', path, issues);
}

/** 归一化区域节点：非法节点丢弃并告警；layout 递归，ref/display/flex 校验 */
function normalizeRegionNodes(
  nodes: unknown,
  path: string,
  issues: string[],
): NavigationRegionNode[] | undefined {
  if (nodes === undefined) {
    return undefined;
  }
  if (!Array.isArray(nodes)) {
    issues.push(`${path}=${JSON.stringify(nodes)}`);
    return undefined;
  }
  const out: NavigationRegionNode[] = [];
  nodes.forEach((node, index) => {
    const nodePath = `${path}[${index}]`;
    if (node === null || typeof node !== 'object') {
      issues.push(`${nodePath}=${JSON.stringify(node)}`);
      return;
    }
    if ('divider' in node && (node as { divider: unknown }).divider === true) {
      out.push({ divider: true });
      return;
    }
    if ('layout' in node) {
      const layout = (node as { layout: unknown }).layout;
      if (layout !== 'row' && layout !== 'column') {
        issues.push(`${nodePath}.layout=${JSON.stringify(layout)}`);
        return;
      }
      const items = normalizeRegionNodes(
        (node as { items?: unknown }).items,
        `${nodePath}.items`,
        issues,
      );
      if (items === undefined || items.length === 0) {
        return;
      }
      out.push({ layout, items });
      return;
    }
    if ('ref' in node && typeof (node as { ref: unknown }).ref === 'string') {
      const ref = (node as { ref: string }).ref;
      const display = pickOptionalEnum(
        (node as { display?: unknown }).display,
        REGION_DISPLAYS,
        'icon',
        `${nodePath}.display`,
        issues,
      );
      const rawFlex = (node as { flex?: unknown }).flex;
      const flex =
        typeof rawFlex === 'number' && Number.isFinite(rawFlex) && rawFlex > 0
          ? rawFlex
          : undefined;
      if (rawFlex !== undefined && flex === undefined) {
        issues.push(`${nodePath}.flex=${JSON.stringify(rawFlex)}`);
      }
      out.push(display === undefined && flex === undefined ? { ref } : { ref, display, flex });
      return;
    }
    issues.push(`${nodePath}=${JSON.stringify(node)}`);
  });
  return out;
}

/** 归一化单个区域配置：整体非法时丢弃并告警 */
function normalizeRegionConfig(
  region: unknown,
  path: string,
  issues: string[],
): { expanded?: NavigationRegionNode[]; collapsed?: NavigationRegionNode[] } | undefined {
  if (region === undefined) {
    return undefined;
  }
  if (region === null || typeof region !== 'object') {
    issues.push(`${path}=${JSON.stringify(region)}`);
    return undefined;
  }
  const value = region as { expanded?: unknown; collapsed?: unknown };
  const expanded = normalizeRegionNodes(value.expanded, `${path}.expanded`, issues);
  const collapsed = normalizeRegionNodes(value.collapsed, `${path}.collapsed`, issues);
  if (expanded === undefined && collapsed === undefined) {
    return undefined;
  }
  return { expanded, collapsed };
}

function pickBoolean(
  value: unknown,
  fallback: boolean,
  path: string,
  issues: string[],
): boolean {
  if (value === undefined) {
    return fallback;
  }
  if (typeof value === 'boolean') {
    return value;
  }
  issues.push(`${path}=${JSON.stringify(value)}`);
  return fallback;
}

function pickString(
  value: unknown,
  fallback: string | undefined,
  path: string,
  issues: string[],
): string | undefined {
  if (value === undefined) {
    return fallback;
  }
  if (typeof value === 'string' && value !== '') {
    return value;
  }
  issues.push(`${path}=${JSON.stringify(value)}`);
  return fallback;
}

/** 归一化配置：非法值回退默认并输出一次告警（不抛错） */
export function normalizeNavigationConfig(
  config: NavigationConfig | undefined,
): NormalizedNavigationConfig {
  const issues: string[] = [];
  const c = config ?? {};
  const expanded = c.expanded ?? {};
  const presentation = expanded.presentation ?? {};
  const tree = presentation.tree ?? {};
  const accordion = presentation.accordion ?? {};
  const group = presentation.group ?? {};
  const collapse = expanded.collapse ?? {};
  const control = collapse.control ?? {};
  const collapsed = expanded.collapsed ?? {};
  const interaction = c.interaction ?? {};
  const appearance = c.appearance ?? {};
  const responsive = c.responsive ?? {};

  const normalized: NormalizedNavigationConfig = {
    layout: pickEnum(c.layout, LAYOUTS, defaultNavigationConfig.layout, 'layout', issues),
    expanded: {
      size: pickSize(expanded.size, 'expanded.size', issues),
      presentation: {
        type: pickEnum(
          presentation.type,
          STRUCTURES,
          defaultNavigationConfig.expanded.presentation.type,
          'expanded.presentation.type',
          issues,
        ),
        tree: {
          style: pickEnum(
            tree.style,
            TREE_STYLES,
            defaultNavigationConfig.expanded.presentation.tree.style,
            'expanded.presentation.tree.style',
            issues,
          ),
          indent: pickEnum(
            tree.indent,
            INDENTS,
            defaultNavigationConfig.expanded.presentation.tree.indent,
            'expanded.presentation.tree.indent',
            issues,
          ),
          expandMode: pickEnum(
            tree.expandMode,
            EXPAND_MODES,
            defaultNavigationConfig.expanded.presentation.tree.expandMode,
            'expanded.presentation.tree.expandMode',
            issues,
          ),
          parentAction: pickEnum(
            tree.parentAction,
            PARENT_ACTIONS,
            defaultNavigationConfig.expanded.presentation.tree.parentAction,
            'expanded.presentation.tree.parentAction',
            issues,
          ),
          expandIcon: pickEnum(
            tree.expandIcon,
            EXPAND_ICONS,
            defaultNavigationConfig.expanded.presentation.tree.expandIcon,
            'expanded.presentation.tree.expandIcon',
            issues,
          ),
          expandIconSide: pickEnum(
            tree.expandIconSide,
            EXPAND_ICON_SIDES,
            defaultNavigationConfig.expanded.presentation.tree.expandIconSide,
            'expanded.presentation.tree.expandIconSide',
            issues,
          ),
        },
        accordion: {
          mode: pickEnum(
            accordion.mode,
            ACCORDION_MODES,
            defaultNavigationConfig.expanded.presentation.accordion.mode,
            'expanded.presentation.accordion.mode',
            issues,
          ),
          style: pickEnum(
            accordion.style,
            ACCORDION_STYLES,
            defaultNavigationConfig.expanded.presentation.accordion.style,
            'expanded.presentation.accordion.style',
            issues,
          ),
        },
        group: {
          collapsible: pickBoolean(
            group.collapsible,
            defaultNavigationConfig.expanded.presentation.group.collapsible,
            'expanded.presentation.group.collapsible',
            issues,
          ),
          style: pickEnum(
            group.style,
            GROUP_STYLES,
            defaultNavigationConfig.expanded.presentation.group.style,
            'expanded.presentation.group.style',
            issues,
          ),
        },
      },
      defaultExpanded: pickEnum(
        expanded.defaultExpanded,
        DEFAULT_EXPANDED,
        defaultNavigationConfig.expanded.defaultExpanded,
        'expanded.defaultExpanded',
        issues,
      ),
      collapse: {
        enabled: pickBoolean(
          collapse.enabled,
          defaultNavigationConfig.expanded.collapse.enabled,
          'expanded.collapse.enabled',
          issues,
        ),
        defaultState: pickOptionalEnum(
          collapse.defaultState,
          DISPLAY_STATES,
          'expanded',
          'expanded.collapse.defaultState',
          issues,
        ),
        target: pickEnum(
          collapse.target,
          COLLAPSE_TARGETS,
          defaultNavigationConfig.expanded.collapse.target,
          'expanded.collapse.target',
          issues,
        ),
        remember: pickBoolean(
          collapse.remember,
          defaultNavigationConfig.expanded.collapse.remember,
          'expanded.collapse.remember',
          issues,
        ),
        persistKey: pickString(collapse.persistKey, undefined, 'expanded.collapse.persistKey', issues),
        control: {
          position: pickEnum(
            control.position,
            CONTROL_POSITIONS,
            defaultNavigationConfig.expanded.collapse.control.position,
            'expanded.collapse.control.position',
            issues,
          ),
          expanded: { ...defaultNavigationConfig.expanded.collapse.control.expanded, ...control.expanded },
          collapsed: { ...defaultNavigationConfig.expanded.collapse.control.collapsed, ...control.collapsed },
        },
      },
      collapsed: {
        size: pickSize(collapsed.size, 'expanded.collapsed.size', issues),
        behavior: pickEnum(
          collapsed.behavior,
          COLLAPSED_BEHAVIORS,
          defaultNavigationConfig.expanded.collapsed.behavior,
          'expanded.collapsed.behavior',
          issues,
        ),
        menuScope: pickEnum(
          collapsed.menuScope,
          MENU_SCOPES,
          defaultNavigationConfig.expanded.collapsed.menuScope,
          'expanded.collapsed.menuScope',
          issues,
        ),
        item: {
          display: pickOptionalEnum(
            collapsed.item?.display,
            DISPLAYS,
            'icon',
            'expanded.collapsed.item.display',
            issues,
          ),
          direction: pickOptionalEnum(
            collapsed.item?.direction,
            DIRECTIONS,
            'vertical',
            'expanded.collapsed.item.direction',
            issues,
          ),
          tooltip: pickOptionalEnum(
            collapsed.item?.tooltip,
            TOOLTIP_MODES,
            'auto',
            'expanded.collapsed.item.tooltip',
            issues,
          ),
        },
      },
      hidden: {
        restoreControl: pickOptionalEnum(
          expanded.hidden?.restoreControl,
          ['external'] as const,
          'external',
          'expanded.hidden.restoreControl',
          issues,
        ),
      },
    },
    rail: {
      variant: pickEnum(
        c.rail?.variant,
        RAIL_VARIANTS,
        defaultNavigationConfig.rail.variant,
        'rail.variant',
        issues,
      ),
      size: pickSize(c.rail?.size, 'rail.size', issues),
      item: {
        display: pickEnum(
          c.rail?.item?.display,
          DISPLAYS,
          defaultNavigationConfig.rail.item.display,
          'rail.item.display',
          issues,
        ),
        direction: pickEnum(
          c.rail?.item?.direction,
          DIRECTIONS,
          defaultNavigationConfig.rail.item.direction,
          'rail.item.direction',
          issues,
        ),
      },
      dock: {
        align: pickEnum(
          c.rail?.dock?.align,
          DOCK_ALIGNS,
          defaultNavigationConfig.rail.dock.align,
          'rail.dock.align',
          issues,
        ),
        offset: pickNumber(
          c.rail?.dock?.offset,
          defaultNavigationConfig.rail.dock.offset,
          'rail.dock.offset',
          issues,
        ),
        padding: pickNumber(
          c.rail?.dock?.padding,
          defaultNavigationConfig.rail.dock.padding,
          'rail.dock.padding',
          issues,
        ),
        gap: pickNumber(
          c.rail?.dock?.gap,
          defaultNavigationConfig.rail.dock.gap,
          'rail.dock.gap',
          issues,
        ),
        maxHeight: pickString(
          c.rail?.dock?.maxHeight,
          defaultNavigationConfig.rail.dock.maxHeight,
          'rail.dock.maxHeight',
          issues,
        ) as string,
        radius: pickEnum(
          c.rail?.dock?.radius,
          RADII,
          defaultNavigationConfig.rail.dock.radius,
          'rail.dock.radius',
          issues,
        ),
        shadow: pickEnum(
          c.rail?.dock?.shadow,
          SHADOWS,
          defaultNavigationConfig.rail.dock.shadow,
          'rail.dock.shadow',
          issues,
        ),
        reserve: pickBoolean(
          c.rail?.dock?.reserve,
          defaultNavigationConfig.rail.dock.reserve,
          'rail.dock.reserve',
          issues,
        ),
      },
    },
    interaction: {
      trigger: pickEnum(
        interaction.trigger,
        TRIGGERS,
        defaultNavigationConfig.interaction.trigger,
        'interaction.trigger',
        issues,
      ),
      behavior: pickEnum(
        interaction.behavior,
        HOVER_BEHAVIORS,
        defaultNavigationConfig.interaction.behavior,
        'interaction.behavior',
        issues,
      ),
      openDelay: pickNumber(
        interaction.openDelay,
        defaultNavigationConfig.interaction.openDelay,
        'interaction.openDelay',
        issues,
      ),
      closeDelay: pickNumber(
        interaction.closeDelay,
        defaultNavigationConfig.interaction.closeDelay,
        'interaction.closeDelay',
        issues,
      ),
      closeOnSelect: pickBoolean(
        interaction.closeOnSelect,
        defaultNavigationConfig.interaction.closeOnSelect,
        'interaction.closeOnSelect',
        issues,
      ),
      overlay: {
        size: pickSize(interaction.overlay?.size, 'interaction.overlay.size', issues),
      },
    },
    primaryPanel: {
      size: pickSize(c.primaryPanel?.size, 'primaryPanel.size', issues),
      width: pickString(c.primaryPanel?.width, undefined, 'primaryPanel.width', issues),
      item: {
        display: pickEnum(
          c.primaryPanel?.item?.display,
          DISPLAYS,
          defaultNavigationConfig.primaryPanel.item.display,
          'primaryPanel.item.display',
          issues,
        ),
        direction: pickEnum(
          c.primaryPanel?.item?.direction,
          DIRECTIONS,
          defaultNavigationConfig.primaryPanel.item.direction,
          'primaryPanel.item.direction',
          issues,
        ),
      },
    },
    secondaryPanel: {
      variant: pickEnum(
        c.secondaryPanel?.variant,
        PANEL_VARIANTS,
        defaultNavigationConfig.secondaryPanel.variant,
        'secondaryPanel.variant',
        issues,
      ),
      presentation: pickEnum(
        c.secondaryPanel?.presentation,
        SECONDARY_PRESENTATIONS,
        defaultNavigationConfig.secondaryPanel.presentation,
        'secondaryPanel.presentation',
        issues,
      ),
      size: pickSize(c.secondaryPanel?.size, 'secondaryPanel.size', issues),
      width: pickString(c.secondaryPanel?.width, undefined, 'secondaryPanel.width', issues),
      item: {
        display: pickEnum(
          c.secondaryPanel?.item?.display,
          DISPLAYS,
          defaultNavigationConfig.secondaryPanel.item.display,
          'secondaryPanel.item.display',
          issues,
        ),
        direction: pickEnum(
          c.secondaryPanel?.item?.direction,
          DIRECTIONS,
          defaultNavigationConfig.secondaryPanel.item.direction,
          'secondaryPanel.item.direction',
          issues,
        ),
      },
    },
    appearance: {
      display: pickEnum(
        appearance.display,
        DISPLAYS,
        defaultNavigationConfig.appearance.display,
        'appearance.display',
        issues,
      ),
      direction: pickEnum(
        appearance.direction,
        DIRECTIONS,
        defaultNavigationConfig.appearance.direction,
        'appearance.direction',
        issues,
      ),
      activeStyle: pickEnum(
        appearance.activeStyle,
        ACTIVE_STYLES,
        defaultNavigationConfig.appearance.activeStyle,
        'appearance.activeStyle',
        issues,
      ),
      density: pickEnum(
        appearance.density,
        DENSITIES,
        defaultNavigationConfig.appearance.density,
        'appearance.density',
        issues,
      ),
      iconScope: pickEnum(
        appearance.iconScope,
        ICON_SCOPES,
        defaultNavigationConfig.appearance.iconScope,
        'appearance.iconScope',
        issues,
      ),
      indicatorSide: pickEnum(
        appearance.indicatorSide,
        INDICATOR_SIDES,
        defaultNavigationConfig.appearance.indicatorSide,
        'appearance.indicatorSide',
        issues,
      ),
      labelLines: pickEnum(
        appearance.labelLines,
        LABEL_LINES,
        defaultNavigationConfig.appearance.labelLines,
        'appearance.labelLines',
        issues,
      ),
      background: pickEnum(
        appearance.background,
        BACKGROUNDS,
        defaultNavigationConfig.appearance.background,
        'appearance.background',
        issues,
      ),
      itemRadius: pickEnum(
        appearance.itemRadius,
        RADII,
        defaultNavigationConfig.appearance.itemRadius,
        'appearance.itemRadius',
        issues,
      ),
      iconSize: pickOptionalEnum(
        appearance.iconSize,
        SIZES,
        'md',
        'appearance.iconSize',
        issues,
      ),
      fontSize: pickOptionalEnum(
        appearance.fontSize,
        SIZES,
        'md',
        'appearance.fontSize',
        issues,
      ),
    },
    regions: {
      header: normalizeRegionConfig(c.regions?.header, 'regions.header', issues),
      footer: normalizeRegionConfig(c.regions?.footer, 'regions.footer', issues),
    },
    pageNavigation: {
      position: pickEnum(
        c.pageNavigation?.position,
        PAGE_NAV_POSITIONS,
        defaultNavigationConfig.pageNavigation.position,
        'pageNavigation.position',
        issues,
      ),
      presentation: pickEnum(
        c.pageNavigation?.presentation,
        SECONDARY_PRESENTATIONS,
        defaultNavigationConfig.pageNavigation.presentation,
        'pageNavigation.presentation',
        issues,
      ),
      size: pickSize(c.pageNavigation?.size, 'pageNavigation.size', issues),
      collapsible: pickBoolean(
        c.pageNavigation?.collapsible,
        defaultNavigationConfig.pageNavigation.collapsible,
        'pageNavigation.collapsible',
        issues,
      ),
    },
    responsive: {
      mobile: pickEnum(
        responsive.mobile,
        MOBILE_MODES,
        defaultNavigationConfig.responsive.mobile,
        'responsive.mobile',
        issues,
      ),
      tablet: pickBoolean(
        responsive.tablet,
        defaultNavigationConfig.responsive.tablet,
        'responsive.tablet',
        issues,
      ),
    },
  };

  if (issues.length > 0) {
    console.warn(
      `[Navigation] 配置包含非法值，已回退默认：${issues.join(', ')}`,
    );
  }

  return normalized;
}

/**
 * 归一化菜单项：过滤隐藏项（含子孙）、补默认 type/order、同层稳定排序。
 * 传入 `permissions` 时按 `item.permission` 再做一次前端过滤（数组为任一满足）；
 * 祖先链上 id 重复视为循环引用，截断该分支并告警（防止无限递归）。
 */
export function normalizeNavigationItems(
  items: readonly NavigationItem[] = [],
  permissions?: ReadonlySet<string>,
): NormalizedNavigationItem[] {
  const permitted = (item: NavigationItem): boolean => {
    if (item.permission === undefined || permissions === undefined) {
      return true;
    }
    const required = Array.isArray(item.permission)
      ? item.permission
      : [item.permission];
    return required.some((id) => permissions.has(id));
  };
  const normalizeLevel = (
    list: readonly NavigationItem[],
    prefix: string,
    ancestors: ReadonlySet<string>,
  ): NormalizedNavigationItem[] => {
    const seen = new Set<string>();
    const out: NormalizedNavigationItem[] = [];
    list.forEach((item, index) => {
      if (item === null || typeof item !== 'object' || item.visible === false) {
        return;
      }
      if (!permitted(item)) {
        return;
      }
      let id = typeof item.id === 'string' && item.id !== '' ? item.id : `${prefix}${index + 1}`;
      if (seen.has(id)) {
        const unique = `${id}~${index + 1}`;
        console.warn(`[Navigation] 同层菜单 id 重复（${id}），已重命名为 ${unique}`);
        id = unique;
      }
      seen.add(id);
      if (ancestors.has(id)) {
        console.warn(`[Navigation] 菜单存在循环引用（${[...ancestors, id].join(' → ')}），已截断该分支`);
        return;
      }
      const type: NavigationItemType =
        item.type === 'module' || item.type === 'group' ? item.type : 'item';
      const children =
        item.children !== undefined && item.children.length > 0
          ? normalizeLevel(item.children, `${id}/`, new Set([...ancestors, id]))
          : undefined;
      if (type === 'group' && (children === undefined || children.length === 0)) {
        return;
      }
      out.push({
        ...item,
        id,
        type,
        order:
          typeof item.order === 'number' && Number.isFinite(item.order)
            ? item.order
            : 0,
        children,
      });
    });
    return out.sort((a, b) => a.order - b.order);
  };
  return normalizeLevel(items, 'nav-', new Set());
}

/** 配置 + 资源一次性归一化（Provider 入口） */
export function normalizeNavigation(
  config: NavigationConfig | undefined,
  items: readonly NavigationItem[] = [],
  permissions?: ReadonlySet<string>,
): { config: NormalizedNavigationConfig; items: NormalizedNavigationItem[] } {
  return {
    config: normalizeNavigationConfig(config),
    items: normalizeNavigationItems(items, permissions),
  };
}
