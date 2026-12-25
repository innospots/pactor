// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ContextMenuSurface } from '../../src/ui/context-menu-surface.js';

afterEach(() => {
  cleanup();
});

function renderSurface(props?: Partial<Parameters<typeof ContextMenuSurface>[0]>) {
  return render(
    <ContextMenuSurface
      label="文件操作"
      items={[
        { id: 'copy', label: '复制链接', onSelect: vi.fn() },
        { id: 'rename', label: '重命名', disabled: true },
        { id: 'pin', label: '置顶', checked: true },
        { id: 'delete', label: '删除', destructive: true, onSelect: vi.fn() },
      ]}
      {...props}
    >
      <div>目标卡片</div>
    </ContextMenuSurface>,
  );
}

describe('ContextMenuSurface', () => {
  it('右键在指针位置弹出菜单并聚焦首个可用项，左键点击缺省也可弹出', () => {
    renderSurface();
    const trigger = document.querySelector(
      '[data-slot="context-menu-trigger"]',
    ) as HTMLElement;
    expect(trigger.getAttribute('aria-haspopup')).toBe('menu');
    expect(trigger.getAttribute('aria-expanded')).toBe('false');

    fireEvent.contextMenu(trigger, { clientX: 120, clientY: 80 });
    const menu = screen.getByRole('menu', { name: '文件操作' });
    expect(menu.getAttribute('data-slot')).toBe('context-menu-content');
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement?.textContent).toContain('复制链接');

    // 再次右键移动位置：更新菜单位置
    fireEvent.contextMenu(trigger, { clientX: 40, clientY: 30 });
    expect(screen.getByRole('menu').style.left).toBe('40px');
    expect(screen.getByRole('menu').style.top).toBe('30px');

    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(trigger);
  });

  it('靠近视口右下角时菜单收拢在视口内', () => {
    renderSurface();
    const trigger = document.querySelector(
      '[data-slot="context-menu-trigger"]',
    ) as HTMLElement;
    fireEvent.contextMenu(trigger, {
      clientX: window.innerWidth - 2,
      clientY: window.innerHeight - 2,
    });
    const menu = screen.getByRole('menu');
    const left = parseFloat(menu.style.left);
    const top = parseFloat(menu.style.top);
    expect(left).toBeGreaterThanOrEqual(8);
    expect(left).toBeLessThan(window.innerWidth - 8);
    expect(top).toBeGreaterThanOrEqual(8);
    expect(top).toBeLessThan(window.innerHeight - 8);
  });

  it('openOnClick=false 时左键点击不弹出，右键与 Shift+F10 仍可弹出', () => {
    renderSurface({ openOnClick: false });
    const trigger = document.querySelector(
      '[data-slot="context-menu-trigger"]',
    ) as HTMLElement;
    fireEvent.click(trigger);
    expect(screen.queryByRole('menu')).toBeNull();

    fireEvent.keyDown(trigger, { key: 'F10', shiftKey: true });
    expect(screen.getByRole('menu')).toBeTruthy();
  });

  it('键盘方向键跳过禁用项循环移动，Escape 关闭并归还焦点', () => {
    renderSurface({ openOnClick: false });
    const trigger = document.querySelector(
      '[data-slot="context-menu-trigger"]',
    ) as HTMLElement;
    trigger.focus();
    fireEvent.keyDown(trigger, { key: 'ContextMenu' });
    const menu = screen.getByRole('menu');
    // 首个可用项「复制链接」已聚焦，ArrowDown 跳过禁用的「重命名」到「置顶」
    expect(document.activeElement?.textContent).toContain('复制链接');
    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect(document.activeElement?.textContent).toContain('置顶');
    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect(document.activeElement?.textContent).toContain('删除');
    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect(document.activeElement?.textContent).toContain('复制链接');
    fireEvent.keyDown(menu, { key: 'End' });
    expect(document.activeElement?.textContent).toContain('删除');
    fireEvent.keyDown(menu, { key: 'Home' });
    expect(document.activeElement?.textContent).toContain('复制链接');

    fireEvent.keyDown(menu, { key: 'Escape' });
    expect(document.activeElement).toBe(trigger);
  });

  it('普通项选中后关闭并回调，勾选态项保持展开并暴露 aria-checked', () => {
    const onSelect = vi.fn();
    renderSurface({
      items: [
        { id: 'pin', label: '置顶', checked: true },
        { id: 'copy', label: '复制链接', onSelect },
      ],
    });
    const trigger = document.querySelector(
      '[data-slot="context-menu-trigger"]',
    ) as HTMLElement;
    fireEvent.contextMenu(trigger, { clientX: 100, clientY: 100 });

    const checkboxItem = screen.getByRole('menuitemcheckbox', { name: '置顶' });
    expect(checkboxItem.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(checkboxItem);
    expect(screen.getByRole('menu')).toBeTruthy();
    expect(trigger.getAttribute('aria-expanded')).toBe('true');

    fireEvent.click(screen.getByRole('menuitem', { name: '复制链接' }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
  });

  it('指针滑过高亮块移动且 destructive 行带 danger 标记；外部按下与滚动关闭菜单', () => {
    renderSurface();
    const trigger = document.querySelector(
      '[data-slot="context-menu-trigger"]',
    ) as HTMLElement;
    fireEvent.contextMenu(trigger, { clientX: 100, clientY: 100 });
    const dangerItem = screen.getByRole('menuitem', { name: '删除' });
    Object.defineProperty(dangerItem, 'offsetTop', { value: 40, configurable: true });
    Object.defineProperty(dangerItem, 'offsetHeight', { value: 34, configurable: true });

    fireEvent.pointerMove(dangerItem);
    const highlight = document.querySelector(
      '[data-slot="context-menu-highlight"]',
    ) as HTMLElement;
    expect(highlight.getAttribute('data-tone')).toBe('danger');
    expect(highlight.style.opacity).toBe('1');

    fireEvent.pointerDown(document.body);
    expect(trigger.getAttribute('aria-expanded')).toBe('false');

    fireEvent.contextMenu(trigger, { clientX: 100, clientY: 100 });
    fireEvent.scroll(window);
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
  });
});
