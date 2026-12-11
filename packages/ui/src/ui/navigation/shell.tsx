/**
 * NavigationShell：导航 + 可选主内容区，需位于 `NavigationProvider` 内。
 *
 * 响应式：
 * - `<768px` 且 `responsive.mobile: 'drawer'`：导航不占内容宽度，由固定
 *   抽屉按钮打开完整导航（Sheet）；选中菜单项（`navigationVersion` 自增）
 *   或 activePath 变化时自动关闭抽屉；
 * - `responsive.tablet: true` 且 768–1024px：强制收起，离开后恢复进入前
 *   的状态；
 * - 浮层统一由点击展开，悬停只显示图标 tooltip，触屏无需单独降级；
 * - 动画由 `styles.css` 的 `prefers-reduced-motion` 规则统一禁用。
 */
import { MenuIcon } from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';

import { useIsMobile } from '../../hooks/use-mobile.js';
import { cn } from '../../lib/utils.js';
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '../sheet.js';
import { NavigationExpandedLayout } from './layouts/expanded.js';
import { useNavigation } from './provider.js';
import { NavigationRoot } from './root.js';
import { NavigationPageNavigation } from './secondary/page-navigation.js';
import type { NavigationDisplayState } from './types.js';

const TABLET_QUERY = '(min-width: 768px) and (max-width: 1024px)';

function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState<boolean>(
    () =>
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia(query).matches,
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const media = window.matchMedia(query);
    const onChange = (event: MediaQueryListEvent) => setMatches(event.matches);
    setMatches(media.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [query]);

  return matches;
}

export interface NavigationShellProps {
  /** 主内容区（导航旁 / 下方） */
  children?: ReactNode;
  /** 导航 Header 内容（品牌） */
  header?: ReactNode;
  /** 导航 Footer 内容 */
  footer?: ReactNode;
  /** 自定义导航 Body 内容（优先于 items） */
  navigationContent?: ReactNode;
  /** 移动端是否渲染抽屉触发按钮（默认 true） */
  mobileTrigger?: boolean;
  className?: string;
  contentClassName?: string;
  style?: CSSProperties;
}

export function NavigationShell({
  children,
  header,
  footer,
  navigationContent,
  mobileTrigger = true,
  className,
  contentClassName,
  style,
}: NavigationShellProps) {
  const {
    actions,
    activePath,
    config,
    displayState,
    labels,
    navigationVersion,
  } = useNavigation();
  const isMobile = useIsMobile();
  const isTablet = useMediaQuery(TABLET_QUERY);
  const [drawerOpen, setDrawerOpen] = useState(false);

  // 抽屉内选中任意菜单项后关闭（不依赖宿主的 closeOnSelect 配置）
  useEffect(() => {
    if (navigationVersion > 0) {
      setDrawerOpen(false);
    }
  }, [navigationVersion]);

  // 宿主从外部更新 activePath（浏览器前进 / 后退）时同样收起抽屉
  const previousActivePath = useRef(activePath);
  useEffect(() => {
    if (previousActivePath.current === activePath) {
      return;
    }
    previousActivePath.current = activePath;
    setDrawerOpen(false);
  }, [activePath]);

  // tablet 强制收起；离开平板后恢复进入前的持久状态
  const stateBeforeTablet = useRef<NavigationDisplayState | null>(null);
  useEffect(() => {
    if (isTablet && config.responsive.tablet) {
      if (stateBeforeTablet.current === null && displayState !== 'collapsed') {
        stateBeforeTablet.current = displayState;
      }
      if (displayState !== 'collapsed') {
        actions.setDisplayState('collapsed');
      }
      return;
    }
    if (stateBeforeTablet.current !== null) {
      actions.setDisplayState(stateBeforeTablet.current);
      stateBeforeTablet.current = null;
    }
  }, [actions, config.responsive.tablet, displayState, isTablet]);

  const mobileDrawer = isMobile && config.responsive.mobile === 'drawer';

  const main = (
    <div
      data-slot="navigation-main"
      className={cn('min-w-0 flex-1 overflow-auto', contentClassName)}
    >
      {children}
    </div>
  );

  if (mobileDrawer) {
    return (
      <div
        data-slot="navigation-shell"
        data-responsive="mobile"
        className={cn('relative flex h-full w-full min-w-0', className)}
        style={style}
      >
        {main}
        {mobileTrigger ? (
          <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
            <SheetTrigger
              render={
                <button
                  type="button"
                  aria-label={drawerOpen ? labels.closeMenu : labels.openMenu}
                  aria-expanded={drawerOpen}
                  className="fixed start-(--navigation-mobile-trigger-inline-start) top-(--navigation-mobile-trigger-top) z-40 inline-flex size-11 items-center justify-center rounded-md border border-border bg-background text-foreground shadow-sm outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-[3px] focus-visible:ring-ring"
                />
              }
            >
              <MenuIcon aria-hidden className="size-4" />
            </SheetTrigger>
            <SheetContent
              side="left"
              closeLabel={labels.closeOverlay}
              data-navigation-drawer=""
              className="w-3/4 max-w-sm p-0"
            >
              <SheetTitle className="sr-only">{labels.label}</SheetTitle>
              <NavigationExpandedLayout
                header={header}
                footer={footer}
                stateOverride="expanded"
                showCollapseControl={false}
                widthMode="full"
                className="h-full w-full border-e-0"
              >
                {navigationContent}
              </NavigationExpandedLayout>
            </SheetContent>
          </Sheet>
        ) : null}
      </div>
    );
  }

  // 页面级二级导航：sidebar 位于导航与内容之间；top 位于内容上方。
  // 组件内部按 activeModule 有无子菜单决定是否渲染。
  const pageNavPosition = config.pageNavigation.position;

  return (
    <div
      data-slot="navigation-shell"
      className={cn('flex h-full w-full min-w-0', className)}
      style={style}
    >
      <NavigationRoot header={header} footer={footer}>
        {navigationContent}
      </NavigationRoot>
      {pageNavPosition === 'sidebar' ? <NavigationPageNavigation /> : null}
      {pageNavPosition === 'top' ? (
        <div className="flex min-w-0 flex-1 flex-col">
          <NavigationPageNavigation />
          {main}
        </div>
      ) : (
        main
      )}
    </div>
  );
}
