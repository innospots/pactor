import type { AppearanceSettings, Density } from './schema.js';

/** 事件名：设置保存成功后广播，宿主据此重新读取配置（导航 / 外观即时刷新）。 */
export const APPEARANCE_SETTINGS_EVENT = 'pactor:appearance-settings-change';

export type NavigationDensity = 'compact' | 'normal' | 'comfortable';

/** 全局布局密度 → 导航密度（导航不重复暴露一份密度设置）。 */
export const NAVIGATION_DENSITY: Record<Density, NavigationDensity> = {
  compact: 'compact',
  default: 'normal',
  comfortable: 'comfortable',
};

export function resolveNavigationDensity(density: Density): NavigationDensity {
  return NAVIGATION_DENSITY[density];
}

/**
 * 把外观密度写进导航配置，返回新的设置文档。
 * 导航组件（含 Shell 导航）只读 `appearance.density`，避免两处值打架。
 */
export function withNavigationDensity(settings: AppearanceSettings): AppearanceSettings {
  const density = resolveNavigationDensity(settings.appearance.density);
  if (settings.navigation.appearance?.density === density) return settings;
  return {
    ...settings,
    navigation: {
      ...settings.navigation,
      appearance: { ...settings.navigation.appearance, density },
    },
  };
}
