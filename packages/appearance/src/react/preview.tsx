'use client';

import { Icon } from '@pactor-app/ui';
import {
  NavigationProvider,
  NavigationRoot,
  type NavigationConfig,
  type NavigationItem,
  type NavigationSize,
} from '@pactor-app/ui/ui';
import type { CSSProperties } from 'react';

export const PREVIEW_ITEMS: readonly NavigationItem[] = [
  { id: 'dashboard', label: '工作台', icon: 'workspace', route: '/dashboard' },
  {
    id: 'analytics',
    type: 'module',
    label: '数据分析',
    icon: 'chart',
    defaultRoute: '/analytics/overview',
    children: [
      { id: 'analytics-overview', label: '数据概览', route: '/analytics/overview' },
      { id: 'analytics-report', label: '报表中心', route: '/analytics/report' },
    ],
  },
  {
    id: 'system',
    type: 'module',
    label: '系统管理',
    icon: 'settings',
    defaultRoute: '/system/settings',
    children: [
      { id: 'system-settings', label: '系统设置', route: '/system/settings' },
      { id: 'system-users', label: '用户管理', route: '/system/users', badge: 3 },
    ],
  },
  { id: 'docs', label: '文档', icon: 'book', route: '/docs' },
];

export interface NavigationPreviewProps {
  navigation: NavigationConfig;
  items?: readonly NavigationItem[];
  size?: NavigationSize;
  activePath?: string;
  className?: string;
  style?: CSSProperties;
}

/** 内建预览：直接渲染 ui 的导航表面（不含主内容区）。 */
export function NavigationPreview({
  navigation,
  items = PREVIEW_ITEMS,
  size = 'md',
  activePath = '/analytics/overview',
  className,
  style,
}: NavigationPreviewProps) {
  return (
    <div className={`pactor-appearance-preview-stage ${className ?? ''}`.trim()} style={style}>
      <NavigationProvider
        items={[...items]}
        navigation={navigation}
        size={size}
        activePath={activePath}
        renderIcon={(name) => <Icon name={name} />}
      >
        <NavigationRoot />
      </NavigationProvider>
    </div>
  );
}
