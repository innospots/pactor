/**
 * `expand-secondary` 二级浮层：只渲染当前模块的子菜单，不改变导航宽度，
 * 打开浮层不改变 active。`card` 变体用 Base UI Popover 锚定触发项（自动
 * 翻转 / 移位）；`full-height` 变体为贴导航条右侧的全高面板，带可见标题、
 * 关闭按钮与焦点循环。无子级时不渲染任何容器。
 * 浮层内菜单结构由 `secondaryPanel.presentation` 决定：list 平铺（分组拆平、
 * 父节点点击直接跳转）/ tree / accordion / group（依赖资源中的 group 项）。
 */
import { useCallback, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { cn } from '../../../lib/utils.js';
import { Popover, PopoverContent } from '../../popover.js';
import { navigationAppearanceDataProps } from '../appearance.js';
import { NavigationAccordionMenu } from '../menus/accordion.js';
import { NavigationMenuItem } from '../menus/menu-item.js';
import { NavigationTreeMenu } from '../menus/tree.js';
import { useNavigation } from '../provider.js';
import type {
  NavigationItem,
  NavigationSecondaryPanelPresentation,
} from '../types.js';
import { NavigationPanelHeader } from './panel-header.js';
import {
  useDialogFocus,
  useNavigationRect,
  useNavigationTrigger,
  useOverlayDismiss,
} from './shared.js';

export interface NavigationSecondaryOverlayProps {
  className?: string;
}

export function NavigationSecondaryOverlay({
  className,
}: NavigationSecondaryOverlayProps) {
  const {
    actions,
    config,
    domIdPrefix,
    index,
    labels,
    overlayModuleId,
    overlayState,
    size,
  } = useNavigation();

  const active = overlayState === 'secondary';
  const item =
    active && overlayModuleId !== null
      ? index.get(overlayModuleId)?.item
      : undefined;
  const variant = config.secondaryPanel.variant;

  const trigger = useNavigationTrigger(
    active && variant === 'card' ? overlayModuleId : null,
  );
  const rect = useNavigationRect(active && variant === 'full-height');
  const panelRef = useRef<HTMLDivElement>(null);

  const close = useCallback(
    (restoreFocus: boolean) => {
      actions.closeOverlay({ restoreFocus });
    },
    [actions],
  );
  useOverlayDismiss(panelRef, active && variant === 'full-height', close);
  useDialogFocus(panelRef, active && variant === 'full-height' && rect !== null);

  if (
    !active ||
    item === undefined ||
    (item.children?.length ?? 0) === 0
  ) {
    return null;
  }

  const overlaySize =
    config.secondaryPanel.size ?? config.interaction.overlay.size ?? size;
  const title = item.label ?? item.id;
  const panelId = `${domIdPrefix}-secondary-panel`;
  const titleId = `${panelId}-title`;

  if (variant === 'card') {
    if (trigger === null) {
      return null;
    }
    return (
      <Popover
        open
        onOpenChange={(open, details) => {
          if (!open) {
            close(details.reason === 'escape-key');
          }
        }}
      >
        <PopoverContent
          id={panelId}
          anchor={trigger}
          side="right"
          align="start"
          sideOffset={8}
          data-slot="navigation-panel"
          data-overlay="secondary"
          data-variant="card"
          data-size={overlaySize}
          data-density={config.appearance.density}
          {...navigationAppearanceDataProps(config)}
          aria-labelledby={titleId}
          // 悬停触发：进入面板取消关闭，离开后按 closeDelay 关闭
          onPointerEnter={actions.cancelOverlayClose}
          onPointerLeave={actions.scheduleOverlayClose}
          style={{
            width: config.secondaryPanel.width ?? 'var(--navigation-panel-width)',
          }}
          className={cn(
            'flex max-h-[70vh] flex-col overflow-hidden p-2',
            className,
          )}
        >
          <div
            id={titleId}
            data-slot="navigation-panel-title"
            className="flex h-(--navigation-row-height) shrink-0 items-center px-(--navigation-item-padding-x) text-xs font-medium text-(--navigation-group-title)"
          >
            {title}
          </div>
          <SecondaryBody
            item={item}
            display={config.secondaryPanel.item.display}
            direction={config.secondaryPanel.item.direction}
            presentation={config.secondaryPanel.presentation}
          />
        </PopoverContent>
      </Popover>
    );
  }

  if (rect === null) {
    return null;
  }

  return createPortal(
    <div
      ref={panelRef}
      id={panelId}
      tabIndex={-1}
      data-slot="navigation-panel"
      data-overlay="secondary"
      data-variant="full-height"
      data-size={overlaySize}
      data-density={config.appearance.density}
      {...navigationAppearanceDataProps(config)}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      // 悬停触发：进入面板取消关闭，离开后按 closeDelay 关闭
      onPointerEnter={actions.cancelOverlayClose}
      onPointerLeave={actions.scheduleOverlayClose}
      style={{
        top: rect.top,
        height: rect.height,
        left: rect.right,
        width: config.secondaryPanel.width,
      }}
      className={cn(
        'fixed z-[60] flex w-(--navigation-panel-width) flex-col overflow-hidden border border-s-0 border-(--navigation-panel-border) bg-(--navigation-panel-background) text-(--navigation-panel-foreground) shadow-lg outline-none',
        className,
      )}
    >
      <NavigationPanelHeader
        title={title}
        titleId={titleId}
        closeLabel={labels.closeOverlay}
        onClose={() => close(true)}
      />
      <SecondaryBody
        item={item}
        display={config.secondaryPanel.item.display}
        direction={config.secondaryPanel.item.direction}
        presentation={config.secondaryPanel.presentation}
      />
    </div>,
    document.body,
  );
}

function SecondaryBody({
  item,
  display,
  direction,
  presentation,
}: {
  item: NavigationItem;
  display?: NavigationItem['display'];
  direction?: NavigationItem['direction'];
  presentation: NavigationSecondaryPanelPresentation;
}) {
  const children = item.children ?? [];
  let content: ReactNode;
  if (presentation === 'accordion') {
    content = (
      <NavigationAccordionMenu
        items={children}
        display={display}
        direction={direction}
      />
    );
  } else if (presentation === 'list') {
    // 平铺列表：分组拆平、父节点点击直接跳转（defaultRoute / 首个叶子路由）
    const flat = children.flatMap((child) =>
      child.type === 'group' ? (child.children ?? []) : [child],
    );
    content = (
      <ul role="list" className="flex flex-col gap-(--navigation-item-gap)">
        {flat.map((child) => (
          <li key={child.id}>
            <NavigationMenuItem
              item={child}
              display={display}
              direction={direction}
              parentAction="navigate"
              showExpandIndicator={false}
            />
          </li>
        ))}
      </ul>
    );
  } else {
    // tree / group：分组由资源中的 group 项驱动，统一走 Tree 渲染
    content = (
      <NavigationTreeMenu
        items={children}
        depth={0}
        display={display}
        direction={direction}
      />
    );
  }
  return (
    <div
      data-slot="navigation-panel-body"
      data-presentation={presentation}
      className="min-h-0 flex-1 overflow-y-auto"
    >
      {content}
    </div>
  );
}
