/**
 * 浮层内部工具：
 * - `useNavigationTrigger`：按 moduleId 查找一级触发元素（Popover 锚点）；
 * - `useNavigationRect`：读取导航容器位置，供全高 / 一级浮层贴边定位；
 * - `useOverlayDismiss`：全高面板的 Esc 与外部点击关闭（Card 由 Popover 处理）；
 * - `useDialogFocus`：面板打开时聚焦首个可聚焦元素，并让 Tab 在面板内循环。
 */
import { useEffect, useState, type RefObject } from 'react';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

/** 面板焦点契约：初始焦点 + Tab 循环；关闭时由调用方 restoreFocus */
export function useDialogFocus(
  panelRef: RefObject<HTMLElement | null>,
  enabled: boolean,
): void {
  useEffect(() => {
    if (!enabled) {
      return;
    }
    const panel = panelRef.current;
    if (panel === null) {
      return;
    }
    const focusables = () =>
      Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
    (focusables()[0] ?? panel).focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') {
        return;
      }
      const items = focusables();
      if (items.length === 0) {
        event.preventDefault();
        panel.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const activeElement = document.activeElement;
      if (event.shiftKey) {
        if (activeElement === first || !panel.contains(activeElement)) {
          event.preventDefault();
          last.focus();
        }
        return;
      }
      if (activeElement === last || !panel.contains(activeElement)) {
        event.preventDefault();
        first.focus();
      }
    };

    panel.addEventListener('keydown', handleKeyDown);
    return () => panel.removeEventListener('keydown', handleKeyDown);
  }, [enabled, panelRef]);
}

/** 查找一级模块触发元素（菜单项渲染时带 data-module-id） */
export function useNavigationTrigger(
  moduleId: string | null,
): HTMLElement | null {
  const [element, setElement] = useState<HTMLElement | null>(null);

  useEffect(() => {
    if (moduleId === null) {
      setElement(null);
      return;
    }
    const candidates = document.querySelectorAll<HTMLElement>(
      '[data-slot="navigation-item"][data-module-id]',
    );
    setElement(
      Array.from(candidates).find(
        (candidate) => candidate.dataset.moduleId === moduleId,
      ) ?? null,
    );
  }, [moduleId]);

  return element;
}

/** 导航容器当前视口位置（随 resize / 滚动更新） */
export function useNavigationRect(enabled: boolean): DOMRect | null {
  const [rect, setRect] = useState<DOMRect | null>(null);

  useEffect(() => {
    if (!enabled) {
      setRect(null);
      return;
    }
    const element = document.querySelector<HTMLElement>(
      '[data-slot="navigation"][data-layout]',
    );
    if (element === null) {
      setRect(null);
      return;
    }
    const update = () => setRect(element.getBoundingClientRect());
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [enabled]);

  return rect;
}

/** 非 Popover 面板：Esc（回到触发项）与外部点击关闭 */
export function useOverlayDismiss(
  panelRef: RefObject<HTMLElement | null>,
  enabled: boolean,
  onClose: (restoreFocus: boolean) => void,
): void {
  useEffect(() => {
    if (!enabled) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') {
        return;
      }
      event.preventDefault();
      onClose(true);
    };
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) {
        return;
      }
      if (panelRef.current?.contains(target)) {
        return;
      }
      if (
        target instanceof Element &&
        target.closest('[data-slot="navigation"]') !== null
      ) {
        return;
      }
      onClose(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('pointerdown', handlePointerDown, true);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('pointerdown', handlePointerDown, true);
    };
  }, [enabled, onClose, panelRef]);
}
