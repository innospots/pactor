/**
 * `expand-secondary` 二级浮层：只渲染当前模块的子菜单，不改变导航宽度，
 * 打开浮层不改变 active。`card` 变体用 Base UI Popover 锚定触发项（自动
 * 翻转 / 移位）；`full-height` 变体为贴导航条右侧的全高面板，带可见标题、
 * 关闭按钮与焦点循环。无子级时不渲染任何容器。
 */
import { useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';

import { cn } from '../../../lib/utils.js';
import { Popover, PopoverContent } from '../../popover.js';
import { NavigationTreeMenu } from '../menus/tree.js';
import { useNavigation } from '../provider.js';
import type { NavigationItem } from '../types.js';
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

  const overlaySize = config.interaction.overlay.size ?? size;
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
          aria-labelledby={titleId}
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
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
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
      <SecondaryBody item={item} />
    </div>,
    document.body,
  );
}

function SecondaryBody({
  item,
  display,
  direction,
}: {
  item: NavigationItem;
  display?: NavigationItem['display'];
  direction?: NavigationItem['direction'];
}) {
  return (
    <div
      data-slot="navigation-panel-body"
      className="min-h-0 flex-1 overflow-y-auto"
    >
      <NavigationTreeMenu
        items={item.children ?? []}
        depth={0}
        display={display}
        direction={direction}
      />
    </div>
  );
}
