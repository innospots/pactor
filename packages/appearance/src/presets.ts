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

/** 应用外观预设：整体覆盖 appearance 段，只记 presetId。 */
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
