import type {
  NavigationAction,
  NavigationConfig,
  NormalizedNavigationConfig,
  NavigationSize,
} from '@pactor-app/ui/ui';

import type { NavigationVisibility } from '../../visibility.js';

export type NavigationTab = 'layout' | 'style' | 'regions';

export interface NavigationDraftApi {
  config: NavigationConfig;
  resolved: NormalizedNavigationConfig;
  visibility: NavigationVisibility;
  update: (path: readonly (string | number)[], value: unknown) => void;
  availableActions?: Record<string, NavigationAction>;
  userMenu?: { enabled: boolean; onChange: (enabled: boolean) => void };
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** 不可变深写：返回新对象，未命中的中间层补空对象。 */
export function setIn(
  source: unknown,
  path: readonly (string | number)[],
  value: unknown,
): unknown {
  if (path.length === 0) return value;
  const [head, ...rest] = path;
  if (head === undefined) return source;

  if (typeof head === 'number') {
    const list = Array.isArray(source) ? [...source] : [];
    list[head] = setIn(list[head], rest, value);
    return list;
  }

  const record = isRecord(source) ? { ...source } : {};
  record[head] = setIn(record[head], rest, value);
  return record;
}

export const SIZE_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: 'xs', label: 'XS' },
  { value: 'sm', label: 'SM' },
  { value: 'md', label: 'MD' },
  { value: 'lg', label: 'LG' },
  { value: 'xl', label: 'XL' },
];

export const FOLLOW_SIZE_OPTIONS = [{ value: '', label: '跟随' }, ...SIZE_OPTIONS];

export function sizeValue(size: NavigationSize | undefined): string {
  return size ?? '';
}

export function parseSize(value: string): NavigationSize | undefined {
  return value ? (value as NavigationSize) : undefined;
}

/**
 * 三种顶层导航形态：展开式 / 轨式（全高）/ Dock（悬浮轨）。
 * 与配置的对应关系：expanded → layout=expanded；rail/dock → layout=rail
 * 且 rail.variant 分别为 full-height / dock。
 */
export type NavigationMode = 'expanded' | 'rail' | 'dock';

export function readNavigationMode(config: NavigationConfig): NavigationMode {
  if (config.layout === 'rail') {
    return config.rail?.variant === 'dock' ? 'dock' : 'rail';
  }
  return 'expanded';
}

/** 切换形态：写回 layout/variant，并补齐该形态的默认展示方式。 */
export function applyNavigationMode(
  config: NavigationConfig,
  mode: NavigationMode,
): NavigationConfig {
  if (mode === 'expanded') {
    return {
      ...config,
      layout: 'expanded',
      appearance: {
        display: 'icon-label',
        direction: 'horizontal',
        ...config.appearance,
      },
    };
  }

  return {
    ...config,
    layout: 'rail',
    rail: {
      ...config.rail,
      variant: mode === 'dock' ? 'dock' : 'full-height',
      item: {
        display: 'icon',
        direction: 'vertical',
        ...config.rail?.item,
      },
    },
  };
}

/**
 * 轨式 / Dock 的「结构」：一级浮层 / 卡片 / 全高面板。
 * 映射到 interaction.behavior + secondaryPanel.variant。
 */
export type RailStructure = 'primary' | 'card' | 'panel';

export function readRailStructure(config: NavigationConfig): RailStructure {
  if (config.interaction?.behavior !== 'expand-secondary') return 'primary';
  return config.secondaryPanel?.variant === 'full-height' ? 'panel' : 'card';
}

export function applyRailStructure(
  config: NavigationConfig,
  value: RailStructure,
): NavigationConfig {
  if (value === 'primary') {
    return {
      ...config,
      interaction: { ...config.interaction, behavior: 'expand-primary' },
    };
  }
  return {
    ...config,
    interaction: { ...config.interaction, behavior: 'expand-secondary' },
    secondaryPanel: {
      ...config.secondaryPanel,
      variant: value === 'panel' ? 'full-height' : 'card',
    },
  };
}

/**
 * 展开式结构切换：同时套用该结构的默认视觉，
 * 树形 → 连接线，手风琴 / 分组 → 分隔线。
 */
export function applyExpandedStructure(
  config: NavigationConfig,
  type: 'tree' | 'accordion' | 'group',
): NavigationConfig {
  const presentation = config.expanded?.presentation ?? {};
  const next = {
    ...config,
    expanded: {
      ...config.expanded,
      presentation: {
        ...presentation,
        type,
        tree: {
          style: 'line',
          indent: 16,
          expandMode: 'multiple',
          parentAction: 'expand',
          expandIcon: 'chevron',
          expandIconSide: 'right',
          ...presentation.tree,
          ...(type === 'tree' ? { style: 'line' as const } : {}),
        },
        accordion: {
          mode: 'multiple',
          style: 'divider',
          ...presentation.accordion,
          ...(type === 'accordion' ? { style: 'divider' as const } : {}),
        },
        group: {
          collapsible: false,
          style: 'divider',
          ...presentation.group,
          ...(type === 'group' ? { style: 'divider' as const } : {}),
        },
      },
    },
  } as NavigationConfig;
  return next;
}
