/**
 * Rail 一级菜单：只渲染一级模块（图标 + Tooltip），子级交给浮层。
 * 浮层默认点击展开（再次点击同一模块关闭）；
 * `interaction.trigger='hover'` 时悬停按 openDelay/closeDelay 延迟开合。
 */
import { cn } from '../../../lib/utils.js';
import { useNavigation } from '../provider.js';
import type {
  NavigationItem,
  NavigationItemDisplay,
  NavigationItemDisplayDirection,
  NavigationMenuScope,
  NavigationOverlayState,
  NavigationTooltipMode,
} from '../types.js';
import { NavigationMenuItem } from './menu-item.js';

export interface NavigationRailMenuProps {
  items: NavigationItem[];
  className?: string;
  /** 父节点点击打开的浮层（缺省按 interaction.behavior） */
  overlayOnActivate?: Exclude<NavigationOverlayState, 'closed'> | null;
  /** 展示形态（缺省取 rail.item.display） */
  display?: NavigationItemDisplay;
  /** 排列方向（缺省取 rail.item.direction） */
  direction?: NavigationItemDisplayDirection;
  /** Tooltip 模式（缺省 auto：仅图标时显示） */
  tooltip?: NavigationTooltipMode;
  /** 菜单范围：仅模块 / 全部根级项（缺省取 collapsed.menuScope） */
  menuScope?: NavigationMenuScope;
  /** 项对齐：center 固定条居中（默认）；start 一级撑开态按设计规范起始对齐 */
  itemAlign?: 'center' | 'start';
}

export function NavigationRailMenu({
  items,
  className,
  overlayOnActivate,
  display,
  direction,
  tooltip,
  menuScope,
  itemAlign = 'center',
}: NavigationRailMenuProps) {
  const { actions, config, highlightedModuleId } = useNavigation();
  const resolvedDisplay = display ?? config.rail.item.display;
  const resolvedDirection = direction ?? config.rail.item.direction;
  const scope = menuScope ?? config.expanded.collapsed.menuScope;
  // 一级自身展开 / 完整导航浮层：悬停菜单区任意位置即打开（与原型一致）；
  // 二级浮层按一级项逐个调度（menu-item 的 pointerenter）
  const resolvedOverlay =
    overlayOnActivate === undefined
      ? config.interaction.behavior === 'expand-primary'
        ? 'primary'
        : 'secondary'
      : overlayOnActivate;
  const handleBodyPointerEnter =
    resolvedOverlay === 'primary' || resolvedOverlay === 'navigation'
      ? () => actions.scheduleOverlayOpen(resolvedOverlay, null)
      : undefined;
  const visibleItems = items.filter((item) => {
    if (item.type === 'group') {
      return false;
    }
    if (scope === 'module') {
      return item.type === 'module' || (item.children?.length ?? 0) > 0;
    }
    return true;
  });

  return (
    <ul
      data-slot="navigation-rail-menu"
      data-menu-scope={scope}
      data-display={resolvedDisplay}
      data-direction={resolvedDirection}
      role="list"
      onPointerEnter={handleBodyPointerEnter}
      className={cn(
        'flex w-full flex-col items-stretch gap-(--navigation-rail-gap)',
        className,
      )}
    >
      {visibleItems.map((item) => {
        return (
          <li key={item.id} data-slot="navigation-rail-item" className="w-full">
            <NavigationMenuItem
              item={item}
              display={resolvedDisplay}
              direction={resolvedDirection}
              compactLabel={resolvedDisplay === 'icon'}
              tooltipMode={tooltip}
              variant="rail"
              overlayOnActivate={overlayOnActivate}
              showExpandIndicator={false}
              className={cn(
                resolvedDisplay === 'icon' || itemAlign === 'center'
                  ? 'justify-center text-center'
                  : null,
                resolvedDisplay === 'icon' ? 'px-0' : null,
                highlightedModuleId === item.id &&
                  'bg-(--navigation-item-hover-background) text-(--navigation-item-hover-foreground)',
              )}
            />
          </li>
        );
      })}
    </ul>
  );
}
