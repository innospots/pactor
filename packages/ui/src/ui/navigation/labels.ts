/**
 * 导航 UI 层文案缺省值。
 *
 * `src/ui/navigation/` 保持对 runtime / i18n 零依赖；DSL 组合层
 * （`components/components/Navigation/index.tsx`）必须注入 useI18n 解析后的
 * 本地化 labels。这里的英文字面量只作为独立复用 UI 模块时的兜底。
 */
import type { NavigationLabels } from './types.js';

export const defaultNavigationLabels: NavigationLabels = {
  label: 'Main navigation',
  expand: 'Expand navigation',
  collapse: 'Collapse navigation',
  openMenu: 'Open menu',
  closeMenu: 'Close menu',
  closeOverlay: 'Close navigation overlay',
  toggle: 'Toggle navigation display',
  badgeCount: '{{count}} pending',
  back: 'Back',
  confirmAction: 'Are you sure you want to continue?',
};

/** 合并宿主注入的文案（未提供字段回退英文缺省） */
export function mergeNavigationLabels(
  labels?: Partial<NavigationLabels>,
): NavigationLabels {
  return { ...defaultNavigationLabels, ...labels };
}
