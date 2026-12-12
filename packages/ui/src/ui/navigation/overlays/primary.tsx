/**
 * `expand-primary` 一级自身展开浮层：在固定条右侧覆盖一级菜单，宽度取
 * `--navigation-panel-width`，不改变页面内容宽度，也不因打开浮层触发路由。
 * 顶部/底部固定区域不参与本浮层；点击一级项才进入模块入口。
 *
 * 注意：本面板只服务 Expanded 收起态（collapsed.behavior='expand-primary'）。
 * Rail 布局的 expand-primary 由导航条自身撑开实现（见 layouts/rail.tsx），
 * 不渲染本面板。
 */
import { createPortal } from 'react-dom';

import { cn } from '../../../lib/utils.js';
import { navigationAppearanceDataProps } from '../appearance.js';
import { NavigationMenuItem } from '../menus/menu-item.js';
import { useNavigation } from '../provider.js';
import { useNavigationRect } from './shared.js';

export interface NavigationPrimaryOverlayProps {
  className?: string;
}

export function NavigationPrimaryOverlay({
  className,
}: NavigationPrimaryOverlayProps) {
  const { actions, config, domIdPrefix, items, labels, overlayState, size } =
    useNavigation();
  const active = overlayState === 'primary';
  const rect = useNavigationRect(active);

  if (!active || rect === null || config.layout === 'rail') {
    return null;
  }

  const overlaySize =
    config.primaryPanel.size ?? config.interaction.overlay.size ?? size;

  return createPortal(
    <div
      id={`${domIdPrefix}-primary-panel`}
      data-slot="navigation-panel"
      data-overlay="primary"
      data-size={overlaySize}
      data-density={config.appearance.density}
      {...navigationAppearanceDataProps(config)}
      role="dialog"
      aria-label={labels.label}
      // 悬停触发：进入面板取消关闭，离开后按 closeDelay 关闭
      onPointerEnter={actions.cancelOverlayClose}
      onPointerLeave={actions.scheduleOverlayClose}
      style={{
        top: rect.top,
        height: rect.height,
        left: rect.right,
        width: config.primaryPanel.width,
      }}
      className={cn(
        'fixed z-40 flex w-(--navigation-panel-width) flex-col overflow-hidden border border-s-0 border-(--navigation-panel-border) bg-(--navigation-background) text-(--navigation-foreground) shadow-lg',
        className,
      )}
    >
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        <ul role="list" className="flex flex-col gap-0.5">
          {items
            .filter((item) => item.type !== 'group')
            .map((item) => (
              <li key={item.id}>
                <NavigationMenuItem
                  item={item}
                  display={config.primaryPanel.item.display}
                  direction={config.primaryPanel.item.direction}
                  variant="rail"
                  overlayOnActivate="secondary"
                  showExpandIndicator={false}
                />
              </li>
            ))}
        </ul>
      </div>
    </div>,
    document.body,
  );
}
