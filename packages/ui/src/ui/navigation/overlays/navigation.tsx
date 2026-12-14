/**
 * 收起态（`expand-navigation`）完整菜单浮层：临时恢复与展开态一致的菜单
 * 结构，覆盖在页面之上，不改变持久 displayState。点击（或 trigger='hover'
 * 时悬停）打开；面板有可见标题与关闭按钮，初始焦点进入面板且 Tab 不逃逸；
 * Esc / 外部点击 / 关闭按钮关闭并回归触发项；选择菜单项由 `closeOnSelect`
 * 决定是否关闭。
 */
import { useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';

import { cn } from '../../../lib/utils.js';
import { navigationAppearanceDataProps } from '../appearance.js';
import { NavigationAccordionMenu } from '../menus/accordion.js';
import { NavigationGroupMenu } from '../menus/group-menu.js';
import { NavigationTreeMenu } from '../menus/tree.js';
import { useNavigation } from '../provider.js';
import { NavigationPanelHeader } from './panel-header.js';
import {
  useDialogFocus,
  useNavigationRect,
  useOverlayDismiss,
} from './shared.js';

export interface NavigationNavigationOverlayProps {
  className?: string;
}

export function NavigationNavigationOverlay({
  className,
}: NavigationNavigationOverlayProps) {
  const { actions, config, domIdPrefix, items, labels, overlayState, size } =
    useNavigation();

  const active = overlayState === 'navigation';
  const rect = useNavigationRect(active);
  const panelRef = useRef<HTMLDivElement>(null);
  const ready = active && rect !== null;

  const close = useCallback(
    (restoreFocus: boolean) => {
      actions.closeOverlay({ restoreFocus });
    },
    [actions],
  );
  useOverlayDismiss(panelRef, active, close);
  useDialogFocus(panelRef, ready);

  if (!active || rect === null) {
    return null;
  }

  const panelId = `${domIdPrefix}-navigation-panel`;
  const titleId = `${panelId}-title`;
  const overlaySize = config.interaction.overlay.size ?? size;
  const structure =
    config.expanded.presentation.type === 'accordion' ? (
      <NavigationAccordionMenu items={items} />
    ) : config.expanded.presentation.type === 'group' ? (
      <NavigationGroupMenu items={items} />
    ) : (
      <NavigationTreeMenu items={items} />
    );

  return createPortal(
    <div
      ref={panelRef}
      id={panelId}
      tabIndex={-1}
      data-slot="navigation-panel"
      data-overlay="navigation"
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
      }}
      className={cn(
        'fixed z-[60] flex w-(--navigation-panel-width) flex-col overflow-hidden border border-s-0 border-(--navigation-panel-border) bg-(--navigation-panel-background) text-(--navigation-panel-foreground) shadow-lg outline-none',
        className,
      )}
    >
      <NavigationPanelHeader
        title={labels.label}
        titleId={titleId}
        closeLabel={labels.closeOverlay}
        onClose={() => close(true)}
      />
      <div className="min-h-0 flex-1 overflow-y-auto p-2">{structure}</div>
    </div>,
    document.body,
  );
}
