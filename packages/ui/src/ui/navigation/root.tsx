/**
 * NavigationRoot：布局分派 + 浮层宿主。需位于 `NavigationProvider` 内。
 *
 * - `layout: 'expanded'`（默认）→ Expanded 表面（Header / Body / Footer）；
 * - `layout: 'rail'` → Rail 固定条（full-height / dock）；
 * - 三个浮层统一在此挂载，供 Rail、收起态与二级菜单共享。
 *
 * 移动端抽屉由 `NavigationShell` 直接渲染 Expanded 表面并覆盖状态，
 * 本组件可通过 `displayStateOverride` 支持该场景。
 */
import type { CSSProperties, ReactNode } from 'react';

import { NavigationExpandedLayout } from './layouts/expanded.js';
import { NavigationRailLayout } from './layouts/rail.js';
import { NavigationNavigationOverlay } from './overlays/navigation.js';
import { NavigationPrimaryOverlay } from './overlays/primary.js';
import { NavigationSecondaryOverlay } from './overlays/secondary.js';
import { useNavigation } from './provider.js';
import type {
  NavigationDisplayState,
  NavigationLayout,
} from './types.js';

export interface NavigationRootProps {
  /** Header 内容（品牌、空间切换） */
  header?: ReactNode;
  /** Footer 内容（用户、设置） */
  footer?: ReactNode;
  /** 自定义 Body 内容；缺省渲染 items 菜单 */
  children?: ReactNode;
  /** 覆盖配置 layout（移动端抽屉等） */
  layout?: NavigationLayout;
  /** 覆盖 Expanded displayState（移动端强制展开） */
  displayStateOverride?: NavigationDisplayState;
  /** 是否渲染折叠控制 */
  showCollapseControl?: boolean;
  className?: string;
  style?: CSSProperties;
}

export function NavigationRoot({
  header,
  footer,
  children,
  layout: layoutOverride,
  displayStateOverride,
  showCollapseControl = true,
  className,
  style,
}: NavigationRootProps) {
  const { config } = useNavigation();
  const layout = layoutOverride ?? config.layout;

  return (
    <>
      {layout === 'rail' ? (
        <NavigationRailLayout
          header={header}
          footer={footer}
          className={className}
          style={style}
        >
          {children}
        </NavigationRailLayout>
      ) : (
        <NavigationExpandedLayout
          header={header}
          footer={footer}
          stateOverride={displayStateOverride}
          showCollapseControl={showCollapseControl}
          className={className}
          style={style}
        >
          {children}
        </NavigationExpandedLayout>
      )}
      <NavigationPrimaryOverlay />
      <NavigationSecondaryOverlay />
      <NavigationNavigationOverlay />
    </>
  );
}
