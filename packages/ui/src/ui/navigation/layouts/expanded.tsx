/**
 * Expanded 布局：完整菜单（tree / accordion / group）与折叠、隐藏三态。
 *
 * - `expanded`：Header + Body（菜单结构）+ Footer；
 * - `collapsed`：收窄为图标条，只保留一级模块与折叠控制；Footer 自定义内容
 *   保留但以紧凑（仅图标、截断）方式渲染；`expand-navigation` 点击模块打开
 *   完整菜单浮层，`expand-primary` / `expand-secondary` 打开对应浮层；
 * - `hidden`：整个容器不渲染（由应用 Header 或外部入口恢复）。
 *
 * 折叠控制按配置放在 Header / Footer / Edge；Header/Footer 可选，Body 是
 * 唯一滚动区域。过渡时长与 reduced-motion 见 `styles.css`。
 */
import type { CSSProperties, ReactNode } from 'react';

import { cn } from '../../../lib/utils.js';
import { navigationAppearanceDataProps } from '../appearance.js';
import { NavigationAccordionMenu } from '../menus/accordion.js';
import { NavigationGroupMenu } from '../menus/group-menu.js';
import { NavigationRailMenu } from '../menus/rail-menu.js';
import { NavigationTreeMenu } from '../menus/tree.js';
import { useNavigation } from '../provider.js';
import { NavigationBody } from '../regions/body.js';
import { NavigationCollapseControl } from '../regions/collapse-control.js';
import { NavigationFooter } from '../regions/footer.js';
import { NavigationHeader } from '../regions/header.js';
import { NavigationRegion } from '../regions/region-renderer.js';

export interface NavigationExpandedLayoutProps {
  /** Header 额外内容（品牌、空间切换等） */
  header?: ReactNode;
  /** Footer 额外内容（用户、设置等） */
  footer?: ReactNode;
  /** 自定义 Body 内容；提供时优先于 items 菜单结构 */
  children?: ReactNode;
  /** 覆盖 displayState（移动端抽屉强制展开） */
  stateOverride?: 'expanded' | 'collapsed' | 'hidden';
  /** 是否渲染折叠控制（抽屉内默认关闭） */
  showCollapseControl?: boolean;
  /** 宽度模式：面板令牌 / 铺满容器（移动端抽屉） */
  widthMode?: 'panel' | 'full';
  className?: string;
  style?: CSSProperties;
}

export function NavigationExpandedLayout({
  header,
  footer,
  children,
  stateOverride,
  showCollapseControl = true,
  widthMode = 'panel',
  className,
  style,
}: NavigationExpandedLayoutProps) {
  const {
    actions,
    config,
    displayState: contextDisplayState,
    items,
    labels,
    size,
  } = useNavigation();

  const displayState = stateOverride ?? contextDisplayState;

  if (displayState === 'hidden') {
    return null;
  }

  const collapsed = displayState === 'collapsed';
  const controlPosition = config.expanded.collapse.control.position;
  const behavior = config.expanded.collapsed.behavior;
  // 展开 / 收起可独立配置尺寸；未配置时跟随 Provider size
  const effectiveSize = collapsed
    ? (config.expanded.collapsed.size ?? size)
    : (config.expanded.size ?? size);

  const hasHeader = header !== undefined && header !== null;
  const hasFooter = footer !== undefined && footer !== null;
  // regions 配置存在时由区域渲染器接管 Header / Footer 的排列
  const headerRegion = config.regions.header;
  const footerRegion = config.regions.footer;
  // external：折叠控制完全由宿主在导航外渲染
  const showControl =
    showCollapseControl &&
    config.expanded.collapse.enabled &&
    controlPosition !== 'external';
  const showHeader =
    headerRegion !== undefined ||
    hasHeader ||
    (showControl && controlPosition === 'header');
  const showFooter =
    footerRegion !== undefined ||
    hasFooter ||
    (showControl && controlPosition === 'footer');

  const collapsedOverlay =
    behavior === 'none'
      ? null
      : behavior === 'expand-primary'
        ? 'primary'
        : behavior === 'expand-navigation'
          ? 'navigation'
          : 'secondary';

  const collapsedItem = config.expanded.collapsed.item;
  // 收起态的展示 / 方向独立配置，决定图标条宽度档位（图标 / 图文上下 / 图文左右）
  const railDisplay = collapsed
    ? (collapsedItem.display ?? config.rail.item.display)
    : config.rail.item.display;
  const railDirection = collapsed
    ? (collapsedItem.direction ?? config.rail.item.direction)
    : config.rail.item.direction;
  const bodyContent =
    children !== undefined ? (
      children
    ) : collapsed ? (
      <NavigationRailMenu
        items={items}
        display={collapsedItem.display ?? config.rail.item.display}
        direction={collapsedItem.direction ?? config.rail.item.direction}
        tooltip={collapsedItem.tooltip}
        overlayOnActivate={collapsedOverlay}
      />
    ) : config.expanded.presentation.type === 'accordion' ? (
      <NavigationAccordionMenu items={items} />
    ) : config.expanded.presentation.type === 'group' ? (
      <NavigationGroupMenu items={items} />
    ) : (
      <NavigationTreeMenu items={items} />
    );

  return (
    <nav
      data-slot="navigation"
      data-layout="expanded"
      data-size={effectiveSize}
      data-density={config.appearance.density}
      data-rail-display={railDisplay}
      data-rail-direction={railDirection}
      data-state={displayState}
      {...navigationAppearanceDataProps(config)}
      // 与 Sidebar 同款的折叠契约：UserMenu 的 sidebar 形态据此在收起态
      // 自动收成头像圆钮（group-data-[collapsible=icon]）
      data-collapsible={collapsed ? 'icon' : undefined}
      aria-label={labels.label}
      tabIndex={-1}
      // 悬停触发（收起态）：离开导航调度浮层关闭；重新进入取消关闭
      onPointerEnter={actions.cancelOverlayClose}
      onPointerLeave={actions.scheduleOverlayClose}
      className={cn(
        'group relative flex h-full shrink-0 flex-col overflow-hidden border-e border-(--navigation-border) bg-(--navigation-background) text-(--navigation-foreground)',
        widthMode === 'full'
          ? 'w-full'
          : collapsed
            ? 'w-(--navigation-rail-width-value)'
            : 'w-(--navigation-panel-width)',
        className,
      )}
      style={style}
    >
      {showHeader ? (
        <NavigationHeader>
          {headerRegion !== undefined ? (
            <NavigationRegion
              area="header"
              reserved={{ brand: header }}
              className="w-full"
            />
          ) : (
            <>
              <div
                data-slot="navigation-header-content"
                className="flex min-w-0 flex-1 items-center"
              >
                {header}
              </div>
              {showControl && controlPosition === 'header' ? (
                <NavigationCollapseControl compact />
              ) : null}
            </>
          )}
        </NavigationHeader>
      ) : null}

      <NavigationBody>{bodyContent}</NavigationBody>

      {showFooter ? (
        <NavigationFooter>
          {footerRegion !== undefined ? (
            <NavigationRegion area="footer" reserved={{ content: footer }} />
          ) : (
            <>
              {showControl && controlPosition === 'footer' ? (
                <NavigationCollapseControl compact={collapsed} />
              ) : null}
              {hasFooter ? footer : null}
            </>
          )}
        </NavigationFooter>
      ) : null}

      {showControl && controlPosition === 'edge' ? (
        <NavigationCollapseControl />
      ) : null}
    </nav>
  );
}
