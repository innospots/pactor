/**
 * Rail 布局：只承载一级模块，子项交给浮层。
 *
 * - `full-height`：贴合宿主可用高度、右边框的常驻导航条；
 * - `dock`：高度自适应（最大 90%）、圆角卡片、在宿主内垂直居中。
 *
 * 结构分两层：外层 `<nav>` 是恒宽的布局槽（宽度取
 * `--navigation-rail-width-value`，参与页面布局），内层 surface 是视觉容器。
 * `expand-primary` 打开时 surface 向右撑开至 `--navigation-panel-width`
 * （档位由 primaryPanel.size 驱动），悬浮覆盖内容——布局槽宽度不变，
 * 页面矩形保持不动（设计规范 §06 一级导航自身展开）；Hover 与 Click 触发
 * 同此行为。Esc / 外部点击 / 再次点击触发项关闭并回归触发焦点。
 *
 * Header/Footer 可选，Body 独立滚动，超长时 Footer 仍可访问。
 */
import { useCallback, useRef, type CSSProperties, type ReactNode } from 'react';

import { cn } from '../../../lib/utils.js';
import { navigationAppearanceDataProps } from '../appearance.js';
import { NavigationRailMenu } from '../menus/rail-menu.js';
import { useOverlayDismiss } from '../overlays/shared.js';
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
  const {
    actions,
    config,
    domIdPrefix,
    items,
    labels,
    overlayState,
    size,
  } = useNavigation();
  const variant = config.rail.variant;
  const dock = config.rail.dock;

  // 一级自身展开（expand-primary）：surface 在独立层向右撑开，只展示一级菜单
  const primaryExpanded = overlayState === 'primary';
  const expandedSize =
    config.primaryPanel.size ?? config.interaction.overlay.size ?? size;

  // Esc / 外部点击关闭撑开态并回归触发项（surface 是 nav 的后代，
  // 指针事件与外部点击判定均按 DOM 树计算，不受视觉撑开影响）
  const navRef = useRef<HTMLElement | null>(null);
  const closePrimary = useCallback(
    (restoreFocus: boolean) => actions.closeOverlay({ restoreFocus }),
    [actions],
  );
  useOverlayDismiss(navRef, primaryExpanded, closePrimary);

  // regions 配置存在时由区域渲染器接管排列（Rail 使用 collapsed 列表）
  const headerRegion = config.regions.header;
  const footerRegion = config.regions.footer;
  const hasHeader =
    headerRegion !== undefined || (header !== undefined && header !== null);
  const hasFooter =
    footerRegion !== undefined || (footer !== undefined && footer !== null);

  // 布局槽几何：dock 的边距与垂直对齐作用在外层槽上，保持常驻占位稳定
  const slotStyle =
    variant === 'dock'
      ? ({
          margin: dock.offset,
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
  const surfaceStyle = {
    ...(variant === 'dock'
      ? { maxHeight: `calc(${dock.maxHeight} - ${dock.offset * 2}px)` }
      : undefined),
    ...(primaryExpanded && config.primaryPanel.width !== undefined
      ? { width: config.primaryPanel.width }
      : undefined),
  } satisfies CSSProperties;
  // 撑开动画期间内容容器直接按目标宽度排版（surface 仅做宽度裁剪），
  // 避免菜单项宽度逐帧跟随动画 → 文字截断 / 行尾角标重排造成的抖动
  const innerStyle =
    primaryExpanded && config.primaryPanel.width !== undefined
      ? ({ width: config.primaryPanel.width } satisfies CSSProperties)
      : undefined;

  const nav = (
    <nav
      ref={navRef}
      data-slot="navigation"
      data-layout="rail"
      data-variant={variant}
      data-primary-expanded={primaryExpanded ? '' : undefined}
      data-rail-display={config.rail.item.display}
      data-rail-direction={config.rail.item.direction}
      data-density={config.appearance.density}
      data-size={config.rail.size ?? size}
      {...navigationAppearanceDataProps(config)}
      // Rail 常态是图标条：UserMenu 的 sidebar 形态据此收成头像圆钮；
      // 一级撑开时放开为完整账户行
      data-collapsible={primaryExpanded ? undefined : 'icon'}
      aria-label={labels.label}
      tabIndex={-1}
      // 悬停触发：离开导航调度浮层关闭；重新进入取消关闭
      onPointerEnter={actions.cancelOverlayClose}
      onPointerLeave={actions.scheduleOverlayClose}
      className={cn(
        'group relative flex w-(--navigation-rail-width-value) shrink-0 flex-col overflow-visible',
        variant === 'full-height' && 'h-full',
        className,
      )}
      style={{ ...slotStyle, ...style }}
    >
      <div
        id={`${domIdPrefix}-rail-surface`}
        data-slot="navigation-surface"
        data-variant={variant}
        data-dock-radius={variant === 'dock' ? dock.radius : undefined}
        data-dock-shadow={variant === 'dock' ? dock.shadow : undefined}
        data-size={primaryExpanded ? expandedSize : undefined}
        className={cn(
          'flex h-full min-h-0 flex-col overflow-hidden bg-(--navigation-background) text-(--navigation-foreground)',
          variant === 'full-height'
            ? 'border-e border-(--navigation-border)'
            : 'border border-(--navigation-border)',
          primaryExpanded
            ? cn(
                'relative z-40 w-(--navigation-panel-width)',
                variant === 'full-height' && 'shadow-lg',
              )
            : 'w-full',
        )}
        style={surfaceStyle}
      >
        <div
          data-slot="navigation-rail-inner"
          className={cn(
            'flex h-full min-h-0 w-full flex-col',
            primaryExpanded && 'w-(--navigation-panel-width)',
          )}
          style={innerStyle}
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
                display={
                  primaryExpanded
                    ? config.primaryPanel.item.display
                    : config.rail.item.display
                }
                direction={
                  primaryExpanded
                    ? config.primaryPanel.item.direction
                    : config.rail.item.direction
                }
                itemAlign={primaryExpanded ? 'start' : undefined}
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
        </div>
      </div>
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
