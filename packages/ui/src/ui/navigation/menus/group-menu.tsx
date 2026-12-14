'use client';

/**
 * Group 结构：一级项作为分组标题，组内菜单平铺展示。
 *
 * 与手风琴的区别是不折叠（除非 `group.collapsible`），强调分类 + 直达；
 * 资源里的 `group` 项直接复用；`module` 项在这里也按分组处理，
 * 这样只有模块资源的站点也能得到「分组」结构。
 */
import { cn } from '../../../lib/utils.js';
import { useNavigation } from '../provider.js';
import type {
  NavigationItem,
  NavigationItemDisplay,
  NavigationItemDisplayDirection,
} from '../types.js';
import { NavigationGroup } from './group.js';
import { NavigationMenuItem } from './menu-item.js';

export interface NavigationGroupMenuProps {
  items: NavigationItem[];
  display?: NavigationItemDisplay;
  direction?: NavigationItemDisplayDirection;
  className?: string;
}

export function NavigationGroupMenu({
  items,
  display,
  direction,
  className,
}: NavigationGroupMenuProps) {
  const { config } = useNavigation();
  const group = config.expanded.presentation.group;

  return (
    <ul
      data-slot="navigation-group-menu"
      data-group-style={group.style}
      data-collapsible={group.collapsible ? '' : undefined}
      role="list"
      className={cn('flex flex-col gap-(--navigation-group-gap)', className)}
    >
      {items.map((item) =>
        item.children && item.children.length > 0 ? (
          <li key={item.id} data-slot="navigation-group-section">
            <NavigationGroup item={{ ...item, type: 'group' }}>
              {item.children.map((child) => (
                <NavigationMenuItem
                  key={child.id}
                  item={child}
                  depth={1}
                  display={display}
                  direction={direction}
                />
              ))}
            </NavigationGroup>
          </li>
        ) : (
          <li key={item.id} data-slot="navigation-group-section">
            <NavigationMenuItem item={item} display={display} direction={direction} />
          </li>
        ),
      )}
    </ul>
  );
}
