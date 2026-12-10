/**
 * 固定 Header 区域：Logo、应用名、空间切换等。`flex-shrink: 0`，
 * 不参与 Body 滚动。
 */
import type { ReactNode } from 'react';

import { cn } from '../../../lib/utils.js';

export interface NavigationHeaderProps {
  children?: ReactNode;
  className?: string;
}

export function NavigationHeader({
  children,
  className,
}: NavigationHeaderProps) {
  return (
    <div
      data-slot="navigation-header"
      className={cn(
        'flex shrink-0 flex-row items-center gap-2 px-(--navigation-padding-x) pt-3 pb-2 text-(--navigation-foreground)',
        className,
      )}
    >
      {children}
    </div>
  );
}
