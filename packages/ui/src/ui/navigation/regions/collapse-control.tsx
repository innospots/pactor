/**
 * 折叠控制：header / footer / edge 三种位置。展开态默认显示「收起导航」
 * 文案（edge 浮标与收起态只留图标），让控件不依赖图标猜测；可访问名称
 * 优先取对应状态的 `label`，否则回退 `labels` 中的本地化展开/收起文案。
 * `displayState: 'hidden'` 时不渲染。
 */
import { ChevronsLeftIcon, ChevronsRightIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import { cn } from '../../../lib/utils.js';
import { useNavigation } from '../provider.js';
import type { NavigationCollapseControlPosition } from '../types.js';

export interface NavigationCollapseControlProps {
  /** 覆盖配置中的位置（默认取 `expanded.collapse.control.position`） */
  position?: NavigationCollapseControlPosition;
  /** 图标按钮形态（Header / 收起态使用，避免文字挤压） */
  compact?: boolean;
  className?: string;
}

export function NavigationCollapseControl({
  position,
  compact = false,
  className,
}: NavigationCollapseControlProps) {
  const { actions, config, displayState, labels, renderIcon } = useNavigation();

  if (displayState === 'hidden') {
    return null;
  }

  const collapsed = displayState === 'collapsed';
  const control = config.expanded.collapse.control;
  const resolvedPosition = position ?? control.position;

  // external：控制完全由宿主在导航外渲染（经 actions.toggleDisplayState 驱动）
  if (resolvedPosition === 'external' || !config.expanded.collapse.enabled) {
    return null;
  }
  const state = collapsed ? control.collapsed : control.expanded;

  const accessibleLabel =
    state.label ?? (collapsed ? labels.expand : labels.collapse);
  const showText =
    !compact && !collapsed && resolvedPosition !== 'edge';
  const visibleText = showText
    ? (state.label?.trim() || labels.collapse)
    : undefined;

  const fallbackIcon: ReactNode = collapsed ? (
    <ChevronsRightIcon aria-hidden className="size-4" />
  ) : (
    <ChevronsLeftIcon aria-hidden className="size-4" />
  );

  const iconNode: ReactNode =
    state.icon !== undefined
      ? (renderIcon?.(state.icon) ?? fallbackIcon)
      : fallbackIcon;

  return (
    <button
      type="button"
      data-slot="navigation-collapse-control"
      data-position={resolvedPosition}
      data-state={collapsed ? 'collapsed' : 'expanded'}
      aria-label={accessibleLabel}
      aria-expanded={!collapsed}
      title={visibleText === undefined ? accessibleLabel : undefined}
      onClick={() => actions.toggleDisplayState()}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md text-[length:var(--navigation-font-size)] text-(--navigation-foreground) outline-none transition-colors hover:bg-(--navigation-item-hover-background) hover:text-(--navigation-item-hover-foreground) focus-visible:ring-[3px] focus-visible:ring-ring',
        resolvedPosition === 'edge'
          ? 'absolute top-1/2 -end-3 z-10 size-6 -translate-y-1/2 justify-center rounded-full border border-(--navigation-border) bg-(--navigation-background) shadow-sm'
          : compact || collapsed
            ? 'size-8 shrink-0 justify-center px-0'
            : 'h-(--navigation-row-height) w-full justify-start px-(--navigation-item-padding-x)',
        className,
      )}
    >
      <span className="flex shrink-0 items-center justify-center [&_svg]:size-4">
        {iconNode}
      </span>
      {visibleText === undefined ? null : (
        <span data-slot="navigation-collapse-control-label" className="truncate">
          {visibleText}
        </span>
      )}
    </button>
  );
}
