/**
 * appearance 配置到 DOM 的映射：容器背景 / 菜单项圆角 / 显式图标与文字
 * 尺寸档位统一走 data 属性（样式见 styles.css），优先级：
 * 显式配置 > 密度默认 > 组件默认。
 */
import type { NormalizedNavigationConfig } from './types.js';

/** data 属性：容器背景 + 菜单项圆角 + 显式图标 / 文字尺寸档位 */
export function navigationAppearanceDataProps(
  config: NormalizedNavigationConfig,
): Record<string, string | undefined> {
  return {
    'data-background': config.appearance.background,
    'data-item-radius': config.appearance.itemRadius,
    'data-icon-size': config.appearance.iconSize,
    'data-font-size': config.appearance.fontSize,
  };
}
