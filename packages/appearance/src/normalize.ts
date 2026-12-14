import { isThemeName } from '@pactor-app/theme';
import type { NavigationConfig } from '@pactor-app/ui/ui';

import { DEFAULT_APPEARANCE, DEFAULT_APPEARANCE_SETTINGS } from './defaults.js';
import {
  COLOR_MODES,
  DENSITIES,
  FONT_FAMILY_IDS,
  FONT_SCALES,
  type AppearanceFontSettings,
  type AppearanceSection,
  type AppearanceSettings,
} from './schema.js';

const WARN_PREFIX = '[Appearance]';
const TOP_LEVEL_KEYS = ['schemaVersion', 'appearance', 'navigation', 'meta'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function pickEnum<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T,
  field: string,
  warnings: string[],
): T {
  if (typeof value === 'string' && (allowed as readonly string[]).includes(value)) {
    return value as T;
  }
  if (value !== undefined) {
    warnings.push(`${field} 非法（${String(value)}），回退 ${fallback}`);
  }
  return fallback;
}

export interface NormalizeAppearanceSettingsResult {
  value: AppearanceSettings;
  warnings: readonly string[];
}

/**
 * 归一化设置文档：非法枚举回退默认，未知顶层字段丢弃，
 * 所有告警合并为一次 console.warn（与 navigation/config.ts 同风格）。
 */
export function normalizeAppearanceSettings(
  input: unknown,
  options: { warn?: boolean } = {},
): NormalizeAppearanceSettingsResult {
  const warnings: string[] = [];

  let raw: Record<string, unknown> = {};
  if (isRecord(input)) {
    raw = input;
  } else if (input !== undefined && input !== null) {
    warnings.push('settings 不是对象，回退默认值');
  }

  for (const key of Object.keys(raw)) {
    if (!TOP_LEVEL_KEYS.includes(key)) warnings.push(`未知字段 ${key} 已忽略`);
  }

  if (raw.appearance !== undefined && !isRecord(raw.appearance)) {
    warnings.push('appearance 不是对象，回退默认值');
  }
  const appearanceRaw = isRecord(raw.appearance) ? raw.appearance : {};

  const fontRaw = isRecord(appearanceRaw.font) ? appearanceRaw.font : {};
  const family = pickEnum(
    fontRaw.family,
    FONT_FAMILY_IDS,
    DEFAULT_APPEARANCE.font.family,
    'appearance.font.family',
    warnings,
  );
  const customFamily =
    family === 'custom' && typeof fontRaw.customFamily === 'string'
      ? fontRaw.customFamily.trim() || undefined
      : undefined;
  const font: AppearanceFontSettings = {
    family,
    ...(customFamily ? { customFamily } : {}),
    scale: pickEnum(
      fontRaw.scale,
      FONT_SCALES,
      DEFAULT_APPEARANCE.font.scale,
      'appearance.font.scale',
      warnings,
    ),
  };

  let theme: AppearanceSection['theme'] = null;
  if (appearanceRaw.theme === null || appearanceRaw.theme === undefined) {
    theme = null;
  } else if (isThemeName(appearanceRaw.theme)) {
    theme = appearanceRaw.theme;
  } else {
    warnings.push(`appearance.theme 未知皮肤 ${String(appearanceRaw.theme)}，回退默认皮肤`);
  }

  const appearance: AppearanceSection = {
    colorMode: pickEnum(
      appearanceRaw.colorMode,
      COLOR_MODES,
      DEFAULT_APPEARANCE.colorMode,
      'appearance.colorMode',
      warnings,
    ),
    theme,
    density: pickEnum(
      appearanceRaw.density,
      DENSITIES,
      DEFAULT_APPEARANCE.density,
      'appearance.density',
      warnings,
    ),
    font,
  };

  if (raw.navigation !== undefined && !isRecord(raw.navigation)) {
    warnings.push('navigation 不是对象，回退空配置');
  }
  const navigation: NavigationConfig = isRecord(raw.navigation)
    ? (raw.navigation as NavigationConfig)
    : {};

  const metaRaw = isRecord(raw.meta) ? raw.meta : {};
  const presetId =
    typeof metaRaw.presetId === 'string' && metaRaw.presetId ? metaRaw.presetId : undefined;

  const value: AppearanceSettings = {
    schemaVersion: DEFAULT_APPEARANCE_SETTINGS.schemaVersion,
    appearance,
    navigation,
    ...(presetId ? { meta: { presetId } } : {}),
  };

  if (options.warn !== false && warnings.length > 0) {
    console.warn(`${WARN_PREFIX} ${warnings.join('；')}`);
  }

  return { value, warnings };
}
