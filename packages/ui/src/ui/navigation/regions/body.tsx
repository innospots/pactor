/**
 * 可滚动 Body 区域：占据剩余高度（`flex: 1; min-height: 0; overflow: auto`），
 * Header / Footer 固定，菜单超长时仅此处滚动。
 */
import type { ReactNode } from 'react';

import { cn } from '../../../lib/utils.js';

export interface NavigationBodyProps {
  children?: ReactNode;
  className?: string;
}

export function NavigationBody({ children, className }: NavigationBodyProps) {
  return (
    <div
      data-slot="navigation-body"
      className={cn(
        'min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-(--navigation-padding-x) py-1',
        className,
      )}
    >
      {children}
    </div>
  );
}
