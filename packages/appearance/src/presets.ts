import type { NavigationConfig } from '@pactor-app/ui/ui';

import { DEFAULT_APPEARANCE_SETTINGS } from './defaults.js';
import type { AppearanceSection, AppearanceSettings } from './schema.js';

export interface AppearancePreset {
  id: string;
  label: string;
  labelEn: string;
  appearance: AppearanceSection;
}

export const APPEARANCE_PRESETS: readonly AppearancePreset[] = [
  {
    id: 'a1-host',
    label: '跟随宿主',
    labelEn: 'Follow host',
    appearance: { ...DEFAULT_APPEARANCE_SETTINGS.appearance },
  },
  {
    id: 'a2-office',
    label: '办公浅色',
    labelEn: 'Office light',
    appearance: {
      colorMode: 'light',
      theme: 'qing-hui',
      density: 'default',
      font: { family: 'system', scale: 'default' },
    },
  },
  {
    id: 'a3-focus',
    label: '深色专注',
    labelEn: 'Dark focus',
    appearance: {
      colorMode: 'dark',
      theme: 'ning-ye',
      density: 'compact',
      font: { family: 'pingfang', scale: 'compact' },
    },
  },
  {
    id: 'a4-reading',
    label: '宽松阅读',
    labelEn: 'Comfort reading',
    appearance: {
      colorMode: 'light',
      theme: 'qing-ming',
      density: 'comfortable',
      font: { family: 'source-han', scale: 'comfortable' },
    },
  },
  {
    id: 'a5-warm',
    label: '暖橙通勤',
    labelEn: 'Warm commute',
    appearance: {
      colorMode: 'light',
      theme: 'jin-yun',
      density: 'comfortable',
      font: { family: 'pingfang', scale: 'default' },
    },
  },
  {
    id: 'a6-cool',
    label: '冷灰效率',
    labelEn: 'Cool efficiency',
    appearance: {
      colorMode: 'light',
      theme: 'qing-hui',
      density: 'compact',
      font: { family: 'system', scale: 'compact' },
    },
  },
  {
    id: 'a7-ink',
    label: '玄墨夜间',
    labelEn: 'Ink night',
    appearance: {
      colorMode: 'dark',
      theme: 'jin-yu',
      density: 'default',
      font: { family: 'system', scale: 'default' },
    },
  },
];

export type NavigationMode = 'expanded' | 'rail' | 'dock';

export interface NavigationPreset {
  id: string;
  label: string;
  labelEn: string;
  /** 所属导航形态：预设只在该形态下出现 */
  mode: NavigationMode;
  navigation: NavigationConfig;
}

const EXPANDED_RAIL_ITEM = { display: 'icon', direction: 'vertical' } as const;

export const NAVIGATION_PRESETS: readonly NavigationPreset[] = [
  {
    id: 'n01-tree',
    mode: 'expanded',
    label: '树形',
    labelEn: 'Tree',
    navigation: {
      layout: 'expanded',
      expanded: {
        presentation: {
          type: 'tree',
          tree: {
            style: 'line',
            indent: 16,
            expandMode: 'multiple',
            parentAction: 'expand',
            expandIcon: 'chevron',
            expandIconSide: 'right',
          },
        },
        defaultExpanded: 'active-path',
      },
      interaction: { behavior: 'expand-secondary' },
    },
  },
  {
    id: 'n02-accordion',
    mode: 'expanded',
    label: '手风琴',
    labelEn: 'Accordion',
    navigation: {
      layout: 'expanded',
      expanded: {
        presentation: {
          type: 'accordion',
          accordion: { mode: 'multiple', style: 'plain' },
        },
        defaultExpanded: 'active-path',
      },
      interaction: { behavior: 'expand-secondary' },
    },
  },
  {
    id: 'n03-group',
    mode: 'expanded',
    label: '分组',
    labelEn: 'Group',
    navigation: {
      layout: 'expanded',
      expanded: {
        presentation: {
          type: 'group',
          group: { collapsible: true, style: 'divider' },
        },
        defaultExpanded: 'active-path',
      },
      interaction: { behavior: 'expand-secondary' },
    },
  },
  {
    id: 'n04-rail-primary',
    mode: 'rail',
    label: '全高一级',
    labelEn: 'Full-height primary',
    navigation: {
      layout: 'rail',
      rail: { variant: 'full-height', item: { ...EXPANDED_RAIL_ITEM } },
      interaction: { behavior: 'expand-primary' },
      expanded: { collapsed: { behavior: 'expand-primary' } },
    },
  },
  {
    id: 'n05-rail-card',
    mode: 'rail',
    label: '全高 Card',
    labelEn: 'Full-height card',
    navigation: {
      layout: 'rail',
      rail: { variant: 'full-height', item: { ...EXPANDED_RAIL_ITEM } },
      interaction: { behavior: 'expand-secondary' },
      secondaryPanel: { variant: 'card' },
    },
  },
  {
    id: 'n06-rail-panel',
    mode: 'rail',
    label: '全高面板',
    labelEn: 'Full-height panel',
    navigation: {
      layout: 'rail',
      rail: { variant: 'full-height', item: { ...EXPANDED_RAIL_ITEM } },
      interaction: { behavior: 'expand-secondary' },
      secondaryPanel: { variant: 'full-height' },
    },
  },
  {
    id: 'n07-dock-primary',
    mode: 'dock',
    label: 'Dock 一级',
    labelEn: 'Dock primary',
    navigation: {
      layout: 'rail',
      rail: { variant: 'dock', item: { ...EXPANDED_RAIL_ITEM } },
      interaction: { behavior: 'expand-primary' },
      expanded: { collapsed: { behavior: 'expand-primary' } },
    },
  },
  {
    id: 'n08-dock-card',
    mode: 'dock',
    label: 'Dock Card',
    labelEn: 'Dock card',
    navigation: {
      layout: 'rail',
      rail: { variant: 'dock', item: { ...EXPANDED_RAIL_ITEM } },
      interaction: { behavior: 'expand-secondary' },
      secondaryPanel: { variant: 'card' },
    },
  },
  {
    id: 'n09-dock-panel',
    mode: 'dock',
    label: 'Dock 面板',
    labelEn: 'Dock panel',
    navigation: {
      layout: 'rail',
      rail: { variant: 'dock', item: { ...EXPANDED_RAIL_ITEM } },
      interaction: { behavior: 'expand-secondary' },
      secondaryPanel: { variant: 'full-height' },
    },
  },
];

export const CUSTOM_PRESET = { id: 'custom', label: '自定义', labelEn: 'Custom' } as const;

/** 外观预设：整体覆盖 appearance 段，只记 presetId。 */
export function applyAppearancePreset(
  current: AppearanceSettings,
  presetId: string,
): AppearanceSettings {
  const preset = APPEARANCE_PRESETS.find((item) => item.id === presetId);
  if (!preset) {
    return { ...current, meta: { ...current.meta, presetId: 'custom' } };
  }
  return {
    ...current,
    appearance: { ...preset.appearance, font: { ...preset.appearance.font } },
    meta: { ...current.meta, presetId: preset.id },
  };
}

/** 导航预设：整体覆盖 navigation 段（未声明字段回落到 ui 默认）。 */
export function applyNavigationPreset(
  current: AppearanceSettings,
  presetId: string,
): AppearanceSettings {
  const preset = NAVIGATION_PRESETS.find((item) => item.id === presetId);
  if (!preset) {
    return { ...current, meta: { ...current.meta, presetId: 'custom' } };
  }
  return {
    ...current,
    navigation: structuredClone(preset.navigation),
    meta: { ...current.meta, presetId: preset.id },
  };
}
