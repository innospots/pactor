/**
 * Group 结构：分组标题不可导航、默认平铺、可选折叠。
 * 空分组已由 `normalizeNavigationItems` 过滤；此处再做防御性检查。
 */
import type { ReactNode } from 'react';

import { cn } from '../../../lib/utils.js';
import { useNavigation } from '../provider.js';
import type { NavigationItem } from '../types.js';
import { NavigationExpandIndicator } from './menu-item.js';

export interface NavigationGroupProps {
  item: NavigationItem;
  children: ReactNode;
  className?: string;
}

export function NavigationGroup({
  item,
  children,
  className,
}: NavigationGroupProps) {
  const { actions, config, isExpanded } = useNavigation();
  const groupConfig = config.expanded.presentation.group;
  const collapsible = groupConfig.collapsible;
  const style = groupConfig.style;
  const expanded = isExpanded(item.id);
  const label = item.label ?? item.shortLabel ?? item.id;

  if ((item.children?.length ?? 0) === 0) {
    return null;
  }

  const titleClass =
    'flex h-8 items-center gap-2 text-[length:var(--pactor-control-text-sm)] font-medium text-(--navigation-group-title)';
  const titleNode =
    style === 'hidden' ? null : collapsible ? (
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => actions.toggleNode(item.id)}
        className={cn(
          titleClass,
          'w-full rounded-md px-(--navigation-item-padding-x) text-start outline-none transition-colors hover:bg-(--navigation-item-hover-background) focus-visible:ring-[3px] focus-visible:ring-ring/50',
        )}
      >
        <span data-slot="navigation-group-title" className="min-w-0 flex-1 truncate">
          {label}
        </span>
        <NavigationExpandIndicator
          icon="chevron"
          expanded={expanded}
          className="size-3.5"
        />
      </button>
    ) : (
      <div
        data-slot="navigation-group-title"
        className={cn(
          titleClass,
          'px-(--navigation-item-padding-x)',
          style === 'divider' && 'border-b border-(--navigation-border) pb-1',
        )}
      >
        {label}
      </div>
    );

  return (
    <div
      data-slot="navigation-group"
      data-collapsible={collapsible ? '' : undefined}
      data-style={style}
      data-expanded={collapsible ? String(expanded) : undefined}
      className={cn(
        'flex flex-col gap-(--navigation-item-gap)',
        style === 'card' &&
          'rounded-lg border border-(--navigation-border) bg-(--navigation-panel-background) p-1',
        className,
      )}
    >
      {titleNode}
      {style === 'hidden' || !collapsible || expanded ? (
        <div
          data-slot="navigation-group-content"
          className="flex flex-col gap-(--navigation-item-gap)"
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}
