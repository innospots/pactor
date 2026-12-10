/**
 * Tree 结构：递归渲染，缩进与展开状态与 Provider 共享。
 * `data-tree-style` / `data-indent` 供皮肤与测试使用；视觉样式见
 * `styles.css` 的 line / nested 规则。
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

export interface NavigationTreeMenuProps {
  items: NavigationItem[];
  depth?: number;
  /** 覆盖菜单项展示形态（浮层面板用） */
  display?: NavigationItemDisplay;
  /** 覆盖菜单项排列方向 */
  direction?: NavigationItemDisplayDirection;
  className?: string;
}

export function NavigationTreeMenu({
  items,
  depth = 0,
  display,
  direction,
  className,
}: NavigationTreeMenuProps) {
  const { config } = useNavigation();
  const tree = config.expanded.presentation.tree;

  return (
    <ul
      data-slot="navigation-tree"
      data-tree-style={tree.style}
      data-indent={tree.indent}
      data-depth={depth}
      role="list"
      className={cn('flex flex-col gap-(--navigation-item-gap)', className)}
    >
      {items.map((item) => (
        <NavigationTreeBranch
          key={item.id}
          item={item}
          depth={depth}
          indent={tree.indent}
          display={display}
          direction={direction}
        />
      ))}
    </ul>
  );
}

function NavigationTreeBranch({
  item,
  depth,
  indent,
  display,
  direction,
}: {
  item: NavigationItem;
  depth: number;
  indent: number;
  display?: NavigationItemDisplay;
  direction?: NavigationItemDisplayDirection;
}) {
  const { isExpanded } = useNavigation();

  if (item.type === 'group') {
    return (
      <li data-slot="navigation-tree-item" data-type="group">
        <NavigationGroup item={item}>
          <NavigationTreeMenu
            items={item.children ?? []}
            depth={depth + 1}
            display={display}
            direction={direction}
          />
        </NavigationGroup>
      </li>
    );
  }

  const children = item.children ?? [];
  const expanded = children.length > 0 && isExpanded(item.id);

  return (
    <li
      data-slot="navigation-tree-item"
      data-expanded={children.length > 0 ? String(expanded) : undefined}
      className="flex flex-col gap-(--navigation-item-gap)"
    >
      <NavigationMenuItem
        item={item}
        depth={depth}
        indent={indent}
        display={display}
        direction={direction}
      />
      {children.length > 0 && expanded ? (
        <ul
          data-slot="navigation-group-list"
          role="list"
          className="flex flex-col gap-(--navigation-item-gap)"
        >
          {children.map((child) => (
            <NavigationTreeBranch
              key={child.id}
              item={child}
              depth={depth + 1}
              indent={indent}
              display={display}
              direction={direction}
            />
          ))}
        </ul>
      ) : null}
    </li>
  );
}
