/**
 * 固定 Footer 区域：用户、设置、帮助等。`flex-shrink: 0`，始终可见。
 */
import type { ReactNode } from 'react';

import { cn } from '../../../lib/utils.js';

export interface NavigationFooterProps {
  children?: ReactNode;
  className?: string;
}

export function NavigationFooter({
  children,
  className,
}: NavigationFooterProps) {
  return (
    <div
      data-slot="navigation-footer"
      className={cn(
        'flex shrink-0 flex-col gap-2 px-(--navigation-padding-x) pt-1 pb-3 text-(--navigation-foreground)',
        className,
      )}
    >
      {children}
    </div>
  );
}
