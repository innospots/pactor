import type { FontFamilyId, FontScale } from './schema.js';

export interface FontFamilyDefinition {
  id: FontFamilyId;
  label: string;
  labelEn: string;
  stack: string;
}

export const FONT_FAMILIES: readonly FontFamilyDefinition[] = [
  {
    id: 'system',
    label: '系统默认',
    labelEn: 'System',
    stack:
      "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
  },
  {
    id: 'pingfang',
    label: '苹方 / 黑体',
    labelEn: 'PingFang',
    stack: "'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', system-ui, sans-serif",
  },
  {
    id: 'source-han',
    label: '思源黑体',
    labelEn: 'Source Han',
    stack: "'Noto Sans SC', 'Source Han Sans SC', 'PingFang SC', system-ui, sans-serif",
  },
  {
    id: 'misans',
    label: 'MiSans',
    labelEn: 'MiSans',
    stack: "'MiSans', 'PingFang SC', system-ui, sans-serif",
  },
  { id: 'custom', label: '自定义', labelEn: 'Custom', stack: '' },
];

const SYSTEM_FAMILY = FONT_FAMILIES[0]!;

/** 取字体栈；custom 但未填时回退系统栈。 */
export function resolveFontStack(family: string, customFamily?: string): string {
  const definition = FONT_FAMILIES.find((item) => item.id === family) ?? SYSTEM_FAMILY;
  if (definition.id === 'custom') {
    return customFamily?.trim() || SYSTEM_FAMILY.stack;
  }
  return definition.stack;
}

export const FONT_SCALE_FACTORS: Record<FontScale, number> = {
  compact: 0.9375,
  default: 1,
  comfortable: 1.0625,
};

/** 文本标尺基准（rem），apply 时乘以倍率写回同名变量。 */
export const TEXT_SCALE_TOKENS: ReadonlyArray<{ token: string; rem: number }> = [
  { token: '--text-xs', rem: 0.75 },
  { token: '--text-sm', rem: 0.875 },
  { token: '--text-base', rem: 1 },
  { token: '--text-lg', rem: 1.125 },
  { token: '--text-xl', rem: 1.25 },
  { token: '--text-2xl', rem: 1.5 },
  { token: '--text-3xl', rem: 1.875 },
  { token: '--text-4xl', rem: 2.25 },
];
