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
import { navigationAppearanceDataProps } from '../appearance.js';
import { NavigationRailMenu } from '../menus/rail-menu.js';
import { useNavigation } from '../provider.js';
import { NavigationBody } from '../regions/body.js';
import { NavigationFooter } from '../regions/footer.js';
import { NavigationHeader } from '../regions/header.js';
import { NavigationRegion } from '../regions/region-renderer.js';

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
  const { actions, config, items, labels, size } = useNavigation();
  const variant = config.rail.variant;
  const dock = config.rail.dock;

  // regions 配置存在时由区域渲染器接管排列（Rail 使用 collapsed 列表）
  const headerRegion = config.regions.header;
  const footerRegion = config.regions.footer;
  const hasHeader =
    headerRegion !== undefined || (header !== undefined && header !== null);
  const hasFooter =
    footerRegion !== undefined || (footer !== undefined && footer !== null);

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

  const nav = (
    <nav
      data-slot="navigation"
      data-layout="rail"
      data-variant={variant}
      data-dock-radius={variant === 'dock' ? dock.radius : undefined}
      data-dock-shadow={variant === 'dock' ? dock.shadow : undefined}
      data-rail-display={config.rail.item.display}
      data-rail-direction={config.rail.item.direction}
      data-density={config.appearance.density}
      data-size={config.rail.size ?? size}
      {...navigationAppearanceDataProps(config)}
      // Rail 始终是图标条：UserMenu 的 sidebar 形态据此收成头像圆钮
      data-collapsible="icon"
      aria-label={labels.label}
      tabIndex={-1}
      // 悬停触发：离开导航调度浮层关闭；重新进入取消关闭
      onPointerEnter={actions.cancelOverlayClose}
      onPointerLeave={actions.scheduleOverlayClose}
      className={cn(
        'group relative flex w-(--navigation-rail-width-value) shrink-0 flex-col overflow-hidden bg-(--navigation-background) text-(--navigation-foreground)',
        variant === 'full-height'
          ? 'h-full border-e border-(--navigation-border)'
          : 'border border-(--navigation-border)',
        className,
      )}
      style={{ ...dockStyle, ...style }}
    >
      {hasHeader ? (
        <NavigationHeader>
          {headerRegion !== undefined ? (
            <NavigationRegion area="header" reserved={{ brand: header }} />
          ) : (
            header
          )}
        </NavigationHeader>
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
        <NavigationFooter>
          {footerRegion !== undefined ? (
            <NavigationRegion area="footer" reserved={{ content: footer }} />
          ) : (
            footer
          )}
        </NavigationFooter>
      ) : null}
    </nav>
  );

  // reserve: false → 完全悬浮：占位零宽度，内容区铺满宿主宽度
  if (variant === 'dock' && !dock.reserve) {
    return (
      <div
        data-slot="navigation-dock-float"
        className="relative z-10 w-0 shrink-0 self-stretch overflow-visible"
      >
        <div className="absolute inset-y-0 start-0 flex items-center">{nav}</div>
      </div>
    );
  }

  return nav;
}
