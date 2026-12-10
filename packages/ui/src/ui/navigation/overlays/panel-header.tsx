/**
 * 全高浮层面板头：可见标题 + 关闭按钮。标题同时作为 `aria-labelledby`
 * 目标，关闭按钮是面板内的首个焦点目标。
 */
import { XIcon } from 'lucide-react';

import { cn } from '../../../lib/utils.js';

export interface NavigationPanelHeaderProps {
  title: string;
  titleId: string;
  closeLabel: string;
  onClose: () => void;
  className?: string;
}

export function NavigationPanelHeader({
  title,
  titleId,
  closeLabel,
  onClose,
  className,
}: NavigationPanelHeaderProps) {
  return (
    <div
      data-slot="navigation-panel-header"
      className={cn(
        'flex shrink-0 items-center gap-2 border-b border-(--navigation-panel-border) py-1 ps-3 pe-1',
        className,
      )}
    >
      <span
        id={titleId}
        data-slot="navigation-panel-title"
        className="min-w-0 flex-1 truncate text-xs font-medium text-(--navigation-group-title)"
      >
        {title}
      </span>
      <button
        type="button"
        data-slot="navigation-panel-close"
        aria-label={closeLabel}
        onClick={onClose}
        className="inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-md text-(--navigation-panel-foreground) outline-none transition-colors hover:bg-(--navigation-item-hover-background) hover:text-(--navigation-item-hover-foreground) focus-visible:ring-[3px] focus-visible:ring-ring"
      >
        <XIcon aria-hidden className="size-4" />
      </button>
    </div>
  );
}
