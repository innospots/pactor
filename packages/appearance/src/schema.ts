import type { ThemeName } from '@pactor-app/theme';
import type { NavigationConfig } from '@pactor-app/ui/ui';

export type ColorMode = 'light' | 'dark' | 'system';
export type Density = 'compact' | 'default' | 'comfortable';
export type FontFamilyId = 'system' | 'pingfang' | 'source-han' | 'misans' | 'custom';
export type FontScale = 'compact' | 'default' | 'comfortable';

export interface AppearanceFontSettings {
  family: FontFamilyId;
  /** family='custom' 时生效 */
  customFamily?: string;
  scale: FontScale;
}

export interface AppearanceSection {
  colorMode: ColorMode;
  /** null = 宿主基础皮肤 */
  theme: ThemeName | null;
  density: Density;
  font: AppearanceFontSettings;
}

export interface AppearanceSettings {
  schemaVersion: 1;
  appearance: AppearanceSection;
  /** 直接复用 ui 的导航配置模型 */
  navigation: NavigationConfig;
  /** presetId 仅作展示线索，不参与生效计算 */
  meta?: { presetId?: string };
}

export const SETTINGS_SCHEMA_VERSION = 1 as const;

export const COLOR_MODES: readonly ColorMode[] = ['light', 'dark', 'system'];
export const DENSITIES: readonly Density[] = ['compact', 'default', 'comfortable'];
export const FONT_FAMILY_IDS: readonly FontFamilyId[] = [
  'system',
  'pingfang',
  'source-han',
  'misans',
  'custom',
];
export const FONT_SCALES: readonly FontScale[] = ['compact', 'default', 'comfortable'];
