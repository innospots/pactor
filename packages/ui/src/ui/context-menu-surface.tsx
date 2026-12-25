import { Check } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type {
  CSSProperties,
  FocusEvent,
  KeyboardEvent,
  PointerEvent as ReactPointerEvent,
  ReactNode,
} from 'react';
import { createPortal } from 'react-dom';

import { cn } from '../lib/utils.js';

export interface ContextMenuSurfaceItem {
  id: string;
  label: string;
  icon?: ReactNode;
  disabled?: boolean;
  destructive?: boolean;
  /** 提供该字段时按 menuitemcheckbox 呈现（勾选不自动关闭菜单） */
  checked?: boolean;
  onSelect?: () => void;
}

export interface ContextMenuSurfaceProps {
  children: ReactNode;
  items: ContextMenuSurfaceItem[];
  /** 触发区域与菜单的无障碍名称 */
  label?: string;
  /** 左键点击 / 触摸轻点目标时也打开菜单（缺省 true）；关闭后仅右键与键盘打开 */
  openOnClick?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** 挂在弹出菜单根节点 */
  className?: string;
  style?: CSSProperties;
  /** 挂在触发区域容器 */
  triggerClassName?: string;
  triggerStyle?: CSSProperties;
}

type Highlight = {
  index: number;
  top: number;
  height: number;
  danger: boolean;
  glide: boolean;
};

const MENU_MIN_WIDTH = 208;
const MENU_MAX_HEIGHT = 300;
const EXIT_DURATION_MS = 120;
const HIGHLIGHT_CLEAR_DELAY_MS = 70;

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function clampTo(x: number, y: number, width: number, height: number) {
  const viewportWidth = typeof window === 'undefined' ? 1024 : window.innerWidth;
  const viewportHeight = typeof window === 'undefined' ? 768 : window.innerHeight;
  const left = Math.max(8, Math.min(x, viewportWidth - width - 8));
  const top = Math.max(8, Math.min(y, viewportHeight - height - 8));
  return {
    x: left,
    y: top,
    originX: Math.max(0, Math.min(width, x - left)),
    originY: Math.max(0, Math.min(height, y - top)),
  };
}

/**
 * Arc 风格 ContextMenu 组合组件（https://uiarc.dev/components/context-menu）：
 * - 右键在指针坐标弹出；openOnClick 时左键 / 触摸轻点在目标下方弹出；
 *   Shift+F10 / ContextMenu 键 / Enter / Space 在目标下方弹出；
 * - 菜单按指针 origin 做缩放淡入与快速淡出，打开瞬间按实测尺寸收拢到
 *   视口内 8px（宽上限 100vw-16px，高上限 min(300px, 100vh-16px)）；
 * - 共享高亮块：指针移动时在行间滑动，键盘导航时即时跳转；destructive
 *   行使用淡红高亮；checked 行右侧显示勾选标记且不自动关闭；
 * - 方向键循环、Home/End、Enter/Space 选择、Escape 关闭并归还焦点；
 * - 外部按下、滚动（菜单内部滚动除外）、resize 时关闭。
 */
export function ContextMenuSurface({
  children,
  items,
  label = 'Context menu',
  openOnClick = true,
  open: openProp,
  onOpenChange,
  className,
  style,
  triggerClassName,
  triggerStyle,
}: ContextMenuSurfaceProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const open = openProp ?? uncontrolledOpen;
  const [mounted, setMounted] = useState(open);
  const [closing, setClosing] = useState(false);
  const [point, setPoint] = useState({
    x: 0,
    y: 0,
    originX: 0,
    originY: 0,
    key: 0,
  });
  const [highlight, setHighlight] = useState<Highlight | null>(null);

  const menuRef = useRef<HTMLDivElement | null>(null);
  const targetRef = useRef<HTMLDivElement | null>(null);
  const anchorRef = useRef({ x: 0, y: 0 });
  const pointerModeRef = useRef(false);
  const pressedWhileOpenRef = useRef(false);
  const liveRef = useRef(open);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  liveRef.current = open;

  const setOpenState = (next: boolean) => {
    if (openProp === undefined) setUncontrolledOpen(next);
    onOpenChange?.(next);
  };

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    };
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setMounted(true);
    setClosing(false);
  }, [open]);

  useEffect(() => {
    if (open || !mounted) return;
    setHighlight(null);
    setClosing(true);
    closeTimerRef.current = setTimeout(
      () => {
        setMounted(false);
        setClosing(false);
      },
      prefersReducedMotion() ? 0 : EXIT_DURATION_MS,
    );
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, [open, mounted]);

  useLayoutEffect(() => {
    if (!open || !mounted) return;
    const node = menuRef.current;
    if (!node) return;
    const next = clampTo(
      anchorRef.current.x,
      anchorRef.current.y,
      node.offsetWidth || MENU_MIN_WIDTH,
      node.offsetHeight || MENU_MAX_HEIGHT,
    );
    setPoint((current) =>
      current.x === next.x &&
      current.y === next.y &&
      current.originX === next.originX &&
      current.originY === next.originY
        ? current
        : { ...next, key: current.key },
    );
  }, [open, mounted, point.key]);

  useEffect(() => {
    if (!open || !mounted) return;
    const menu = menuRef.current;
    menu
      ?.querySelector<HTMLElement>(
        '[data-slot="context-menu-item"]:not(:disabled)',
      )
      ?.focus({ preventScroll: true });

    const onPointerDown = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) closeMenu(false);
    };
    const onScroll = (event: Event) => {
      if (event.target instanceof Node && menuRef.current?.contains(event.target)) {
        return;
      }
      closeMenu(false);
    };
    const onResize = () => closeMenu(false);

    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mounted, point.key]);

  function closeMenu(restoreFocus: boolean) {
    if (!liveRef.current && openProp !== undefined) return;
    if (openProp === undefined && !uncontrolledOpen) return;
    setOpenState(false);
    if (restoreFocus) targetRef.current?.focus({ preventScroll: true });
  }

  function showMenu(x: number, y: number) {
    anchorRef.current = { x, y };
    const estimatedHeight = Math.min(MENU_MAX_HEIGHT, items.length * 34 + 12);
    const estimate = clampTo(x, y, MENU_MIN_WIDTH, estimatedHeight);
    if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    pointerModeRef.current = false;
    setHighlight(null);
    setClosing(false);
    setMounted(true);
    setPoint((current) => ({ ...estimate, key: current.key + 1 }));
    if (!open) setOpenState(true);
  }

  function showMenuAtTarget() {
    const rect = targetRef.current?.getBoundingClientRect();
    if (rect) showMenu(rect.left + 12, rect.bottom + 8);
  }

  function place(el: HTMLElement, glide: boolean) {
    const index = Number(el.dataset.index);
    const next = {
      index,
      top: el.offsetTop,
      height: el.offsetHeight,
      danger: el.dataset.tone === 'danger',
    };
    setHighlight((current) =>
      current &&
      current.index === next.index &&
      current.top === next.top &&
      current.height === next.height &&
      current.danger === next.danger &&
      current.glide === (glide && current !== null)
        ? current
        : { ...next, glide: glide && current !== null },
    );
  }

  function scheduleClearHighlight() {
    if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = setTimeout(
      () => setHighlight(null),
      HIGHLIGHT_CLEAR_DELAY_MS,
    );
  }

  function focusItemAt(enabledButtons: HTMLElement[], position: number) {
    const target = enabledButtons[position];
    if (target) {
      target.focus({ preventScroll: true });
      place(target, false);
    }
  }

  function onTargetKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (
      event.key === 'ContextMenu' ||
      (event.shiftKey && event.key === 'F10') ||
      event.key === 'Enter' ||
      event.key === ' '
    ) {
      event.preventDefault();
      pointerModeRef.current = false;
      showMenuAtTarget();
    }
  }

  function onTargetClick() {
    if (!openOnClick) return;
    if (pressedWhileOpenRef.current) {
      pressedWhileOpenRef.current = false;
      return;
    }
    showMenuAtTarget();
  }

  function onTargetPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    pressedWhileOpenRef.current = open && event.button === 0;
  }

  function onTargetContextMenu(event: React.MouseEvent<HTMLDivElement>) {
    event.preventDefault();
    if (event.clientX === 0 && event.clientY === 0) {
      showMenuAtTarget();
    } else {
      showMenu(event.clientX, event.clientY);
    }
  }

  function onMenuKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const menu = event.currentTarget;
    const buttons = Array.from(
      menu.querySelectorAll<HTMLElement>(
        '[data-slot="context-menu-item"]:not(:disabled)',
      ),
    );
    if (buttons.length === 0) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeMenu(true);
      }
      return;
    }
    const currentPosition = buttons.indexOf(
      document.activeElement as HTMLElement,
    );
    let nextPosition: number | undefined;
    if (event.key === 'ArrowDown') {
      nextPosition =
        currentPosition < 0 ? 0 : (currentPosition + 1) % buttons.length;
    } else if (event.key === 'ArrowUp') {
      nextPosition =
        currentPosition < 0
          ? buttons.length - 1
          : (currentPosition - 1 + buttons.length) % buttons.length;
    } else if (event.key === 'Home') {
      nextPosition = 0;
    } else if (event.key === 'End') {
      nextPosition = buttons.length - 1;
    }
    if (nextPosition !== undefined) {
      event.preventDefault();
      pointerModeRef.current = false;
      focusItemAt(buttons, nextPosition);
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      closeMenu(true);
    } else if (event.key === 'Tab') {
      closeMenu(false);
    }
  }

  function onMenuFocus(event: FocusEvent<HTMLDivElement>) {
    const item = event.target.closest<HTMLElement>(
      '[data-slot="context-menu-item"]',
    );
    if (item && !pointerModeRef.current) place(item, false);
  }

  function selectItem(item: ContextMenuSurfaceItem) {
    if (!liveRef.current) return;
    item.onSelect?.();
    if (item.checked === undefined) {
      liveRef.current = false;
      setOpenState(false);
      targetRef.current?.focus({ preventScroll: true });
    }
  }

  return (
    <>
      <div
        ref={targetRef}
        data-slot="context-menu-trigger"
        className={cn('block rounded-md outline-none', triggerClassName)}
        style={triggerStyle}
        tabIndex={0}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onPointerDown={onTargetPointerDown}
        onClick={onTargetClick}
        onContextMenu={onTargetContextMenu}
        onKeyDown={onTargetKeyDown}
      >
        {children}
      </div>
      {mounted && typeof document !== 'undefined'
        ? createPortal(
            <div
              key={point.key}
              ref={menuRef}
              data-slot="context-menu-content"
              data-state={closing || !open ? 'closed' : 'open'}
              role="menu"
              aria-label={label}
              tabIndex={-1}
              className={cn(
                'fixed z-50 w-max min-w-52 max-w-[calc(100vw-16px)] max-h-[min(300px,calc(100vh-16px))] overflow-x-hidden overflow-y-auto rounded-md border border-border bg-popover p-[5px] text-popover-foreground shadow-md outline-none ease-ui-out',
                closing
                  ? 'animate-out fade-out-0 zoom-out-95 fill-mode-forwards duration-100'
                  : 'animate-in fade-in-0 zoom-in-95 duration-150',
                className,
              )}
              style={{
                left: point.x,
                top: point.y,
                transformOrigin: `${point.originX}px ${point.originY}px`,
                ...style,
              }}
              onKeyDown={onMenuKeyDown}
              onKeyDownCapture={() => {
                pointerModeRef.current = false;
              }}
              onFocus={onMenuFocus}
              onPointerMoveCapture={() => {
                pointerModeRef.current = true;
                if (highlightTimerRef.current) {
                  clearTimeout(highlightTimerRef.current);
                }
              }}
              onPointerLeave={() => {
                scheduleClearHighlight();
              }}
            >
              <span
                aria-hidden="true"
                data-slot="context-menu-highlight"
                data-tone={highlight?.danger ? 'danger' : undefined}
                className="pointer-events-none absolute inset-x-[5px] top-0 rounded-sm bg-(--menu-hover-background) data-[tone=danger]:bg-destructive/10"
                style={{
                  height: highlight?.height ?? 0,
                  opacity: highlight ? 1 : 0,
                  transform: `translateY(${highlight?.top ?? 0}px)`,
                  transition: highlight?.glide
                    ? 'transform var(--duration-ui-fast) var(--ease-ui-out), height var(--duration-ui-fast) var(--ease-ui-out), opacity var(--duration-ui-fast) var(--ease-ui-out)'
                    : 'opacity var(--duration-ui-fast) var(--ease-ui-out)',
                }}
              />
              {items.map((item, index) => (
                <button
                  key={item.id}
                  type="button"
                  data-slot="context-menu-item"
                  data-index={index}
                  data-tone={item.destructive ? 'danger' : undefined}
                  role={
                    item.checked === undefined
                      ? 'menuitem'
                      : 'menuitemcheckbox'
                  }
                  aria-checked={item.checked}
                  tabIndex={-1}
                  disabled={item.disabled}
                  className="relative flex min-h-[34px] w-full cursor-pointer items-center gap-[9px] rounded-sm px-[11px] text-left text-[length:var(--pactor-control-text-md)] leading-5 select-none outline-none transition-colors duration-(--duration-ui-fast) active:not-disabled:bg-foreground/5 disabled:pointer-events-none disabled:opacity-45 data-[tone=danger]:text-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0"
                  onPointerMove={(event) => {
                    if (!liveRef.current) return;
                    pointerModeRef.current = true;
                    if (document.activeElement !== event.currentTarget) {
                      event.currentTarget.focus({ preventScroll: true });
                    }
                    place(event.currentTarget, true);
                  }}
                  onClick={() => selectItem(item)}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'inline-flex size-4 flex-none items-center justify-center',
                      item.destructive
                        ? 'text-destructive'
                        : 'text-muted-foreground',
                    )}
                  >
                    {item.icon ?? null}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  {item.checked !== undefined ? (
                    <span
                      aria-hidden="true"
                      data-slot="context-menu-item-check"
                      className="ml-auto inline-flex size-4 flex-none items-center justify-center text-primary"
                    >
                      {item.checked ? <Check className="size-4" /> : null}
                    </span>
                  ) : null}
                </button>
              ))}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
