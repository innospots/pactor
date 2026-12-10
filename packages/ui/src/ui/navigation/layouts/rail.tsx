/**
 * Rail 布局：只承载一级模块，子项交给浮层。
 *
 * - `full-height`：贴合宿主可用高度、右边框的常驻导航条；
 * - `dock`：高度自适应（最大 90%）、圆角卡片、在宿主内垂直居中。
 *
 * 宽度统一取尺寸令牌 `--navigation-rail-width-value`；Header/Footer 可选，
 * Body 独立滚动，超长时 Footer 仍可访问。
 */
import type { CSSProperties, ReactNode } from 'react';

import { cn } from '../../../lib/utils.js';
import { NavigationRailMenu } from '../menus/rail-menu.js';
import { useNavigation } from '../provider.js';
import { NavigationBody } from '../regions/body.js';
import { NavigationFooter } from '../regions/footer.js';
import { NavigationHeader } from '../regions/header.js';

export interface NavigationRailLayoutProps {
  /** Header 额外内容（品牌、Logo） */
  header?: ReactNode;
  /** Footer 额外内容（用户、设置） */
  footer?: ReactNode;
  /** 自定义 Body 内容；提供时优先于 Rail 菜单 */
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

export function NavigationRailLayout({
  header,
  footer,
  children,
  className,
  style,
}: NavigationRailLayoutProps) {
  const { config, items, labels, size } = useNavigation();
  const variant = config.rail.variant;
  const dock = config.rail.dock;

  const hasHeader = header !== undefined && header !== null;
  const hasFooter = footer !== undefined && footer !== null;

  const dockStyle =
    variant === 'dock'
      ? ({
          margin: dock.offset,
          maxHeight: `calc(${dock.maxHeight} - ${dock.offset * 2}px)`,
          alignSelf:
            dock.align === 'start'
              ? 'flex-start'
              : dock.align === 'end'
                ? 'flex-end'
                : 'center',
          '--navigation-padding-x': `${dock.padding}px`,
          '--navigation-rail-gap': `${dock.gap}px`,
        } as CSSProperties)
      : undefined;

  return (
    <nav
      data-slot="navigation"
      data-layout="rail"
      data-variant={variant}
      data-rail-display={config.rail.item.display}
      data-density={config.appearance.density}
      data-size={config.rail.size ?? size}
      // Rail 始终是图标条：UserMenu 的 sidebar 形态据此收成头像圆钮
      data-collapsible="icon"
      aria-label={labels.label}
      tabIndex={-1}
      className={cn(
        'group relative flex w-(--navigation-rail-width-value) shrink-0 flex-col overflow-hidden bg-(--navigation-background) text-(--navigation-foreground)',
        variant === 'full-height'
          ? 'h-full border-e border-(--navigation-border)'
          : 'rounded-xl border border-(--navigation-border) shadow-lg',
        className,
      )}
      style={{ ...dockStyle, ...style }}
    >
      {hasHeader ? (
        <NavigationHeader>{header}</NavigationHeader>
      ) : null}

      <NavigationBody className="py-2">
        {children ?? (
          <NavigationRailMenu
            items={items}
            display={config.rail.item.display}
            direction={config.rail.item.direction}
          />
        )}
      </NavigationBody>

      {hasFooter ? (
        <NavigationFooter>{footer}</NavigationFooter>
      ) : null}
    </nav>
  );
}
