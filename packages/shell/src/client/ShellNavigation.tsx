'use client';

import { Icon } from '@pactor-app/ui';
import {
  NavigationProvider,
  NavigationRoot,
  type NavigationItem,
  type NavigationSize,
} from '@pactor-app/ui/ui';
import { usePathname } from 'next/navigation';
import { useMemo } from 'react';

import { useShellAppearance } from './appearance-settings.js';
import type { NavigationMenuItem } from './NavigationShell.js';
import { ShellUserMenu } from './ShellUserMenu.js';

export interface ShellNavigationUser {
  name?: string;
  username?: string;
  email?: string;
  avatar?: string;
}

export interface ShellNavigationProps {
  /** 服务端裁剪过的会话菜单（sitemap 菜单树） */
  menus?: NavigationMenuItem[];
  /** 账户菜单使用的用户信息 */
  user?: ShellNavigationUser;
  /** 品牌区；缺省取站点标题 */
  brand?: { title: string; logo?: string };
  /** 尺寸档位，缺省 md */
  size?: NavigationSize;
}

function menuRoute(item: NavigationMenuItem): string | undefined {
  if (item.path) return item.path;
  if (item.key?.startsWith('/')) return item.key;
  return undefined;
}

/**
 * 把 sitemap 菜单树映射为 Navigation 的 items 资源模型。
 *
 * `flattenGroups`：轨式 / Dock 下分组本身要能点开浮层，分组按模块处理；
 * 展开式保留 group，才能渲染「分组」结构。
 */
function toNavigationItems(
  menus: NavigationMenuItem[] | undefined,
  flattenGroups = false,
): NavigationItem[] {
  if (!menus) return [];
  return menus.flatMap((menu) => {
    const route = menuRoute(menu);
    const children = menu.children?.length
      ? toNavigationItems(menu.children.filter((child) => !child.hidden), flattenGroups)
      : undefined;
    const id = menu.id ?? menu.key ?? route ?? menu.title;
    if (!id) return [];
    if (menu.hidden && !children) return [];

    // 分组（type=group / 只有 key 没有路径但有子级）要保留为 group：
    // 展开式的「分组」结构靠它渲染。运行时下发的菜单是 { key, label, children } 形状。
    const hasChildren = (children?.length ?? 0) > 0;
    const isGroup =
      !flattenGroups && (menu.type === 'group' || (hasChildren && route === undefined));
    const type: NavigationItem['type'] = isGroup
      ? 'group'
      : hasChildren
        ? 'module'
        : 'item';
    const item: NavigationItem = {
      id,
      type,
      label: menu.title ?? menu.label,
      icon: menu.icon,
      ...(children && children.length > 0
        ? { children, defaultRoute: route }
        : route
          ? { route }
          : {}),
    };
    return [item];
  });
}

/**
 * 外壳导航：用 Pactor 的 `Navigation` 渲染会话菜单，配置来自保存的外观设置。
 * 与设置页共享同一份 JSON——保存后导航布局、密度、选中样式即时更新。
 */
export function ShellNavigation({ menus, user, brand, size = 'md' }: ShellNavigationProps) {
  const pathname = usePathname();
  const { navigation } = useShellAppearance();
  // 展开式只有「分组」结构需要保留 group（组标题是独立样式）；
  // 树形 / 手风琴把分组按模块处理，一级项与二级项字号、字重一致。
  const presentation = navigation.expanded?.presentation?.type ?? 'tree';
  const flattenGroups =
    (navigation.layout ?? 'expanded') !== 'expanded' || presentation !== 'group';
  const items = useMemo(
    () => toNavigationItems(menus, flattenGroups),
    [menus, flattenGroups],
  );
  const header = useMemo(
    () =>
      brand ? (
        <div className="shell-nav-brand" style={{ padding: '4px 8px', fontWeight: 600 }}>
          {brand.logo ? <img src={brand.logo} alt="" style={{ height: 24 }} /> : null}
          <span>{brand.title}</span>
        </div>
      ) : undefined,
    [brand],
  );

  const rail = (navigation.layout ?? 'expanded') === 'rail';

  // 账户菜单按形态适配：展开式整行（头像 + 姓名 + 箭头），面板向上展开；
  // 轨式保持紧凑头像，一级撑开时 sidebar 形态自动回到整行。
  const footer = useMemo(
    () => (
      <ShellUserMenu
        variant="sidebar"
        user={{
          name: user?.name ?? '访客',
          email: user?.email ?? user?.username ?? '',
        }}
        items={[{ label: '个人中心', value: '/profile', icon: 'user-round' }]}
        showName
        side={rail ? 'right' : 'top'}
        align={rail ? 'end' : 'start'}
        onSelect={(value: string) => {
          window.location.assign(value);
        }}
        onSignOut={async () => {
          await fetch('/api/auth/logout', { method: 'POST' });
          window.location.assign('/login');
        }}
      />
    ),
    [user, rail],
  );

  return (
    <NavigationProvider
      items={items}
      navigation={navigation}
      size={size}
      activePath={pathname}
      renderIcon={(name) => <Icon name={name} />}
    >
      <NavigationRoot header={header} footer={footer} />
    </NavigationProvider>
  );
}
