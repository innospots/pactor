// @vitest-environment jsdom
/**
 * 区域与折叠控制单测（task 5.3）：
 * - Header / Footer `shrink-0`，Body 是唯一的 `flex-1 / min-h-0 / overflow-auto`
 *   滚动容器，滚动 Body 不改变固定区域；
 * - 折叠控制位置属性、展开/收起两态独立图标与图文配置、本地化可访问名称；
 * - `displayState: 'hidden'` 时不渲染折叠控制（整个布局不渲染由 6.3 覆盖）。
 */
import '../components/setup.js';

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { NavigationProvider } from '../../src/ui/navigation/provider.js';
import type {
  NavigationConfig,
  NavigationDisplayState,
  NavigationItem,
} from '../../src/ui/navigation/types.js';
import { NavigationBody } from '../../src/ui/navigation/regions/body.js';
import { NavigationCollapseControl } from '../../src/ui/navigation/regions/collapse-control.js';
import { NavigationFooter } from '../../src/ui/navigation/regions/footer.js';
import { NavigationHeader } from '../../src/ui/navigation/regions/header.js';

const ITEMS: NavigationItem[] = [
  { id: 'm1', label: '模块一', route: '/a' },
];

const LABELS = {
  expand: '展开导航',
  collapse: '收起导航',
  toggle: '切换导航显示',
};

function renderRegions(options: {
  navigation?: NavigationConfig;
  displayState?: NavigationDisplayState;
  controlSlot?: 'header' | 'footer';
  renderIcon?: (name: string) => ReactNode;
} = {}) {
  const { navigation, displayState, controlSlot = 'header', renderIcon } = options;
  return render(
    <NavigationProvider
      items={ITEMS}
      navigation={navigation}
      displayState={displayState}
      labels={LABELS}
      renderIcon={renderIcon}
    >
      <div data-testid="frame" className="flex h-64 flex-col">
        <NavigationHeader>
          <span>应用名</span>
          {controlSlot === 'header' ? (
            <NavigationCollapseControl />
          ) : null}
        </NavigationHeader>
        <NavigationBody>
          <div style={{ height: 2000 }}>超长菜单</div>
        </NavigationBody>
        <NavigationFooter>
          <span>用户</span>
          {controlSlot === 'footer' ? (
            <NavigationCollapseControl />
          ) : null}
        </NavigationFooter>
      </div>
    </NavigationProvider>,
  );
}

afterEach(cleanup);

describe('Navigation 区域', () => {
  it('Header / Footer 固定，Body 独立滚动', () => {
    renderRegions();

    const header = screen.getByText('应用名').parentElement as HTMLElement;
    const body = screen.getByText('超长菜单').parentElement as HTMLElement;
    const footer = screen.getByText('用户').parentElement as HTMLElement;

    expect(header.getAttribute('data-slot')).toBe('navigation-header');
    expect(footer.getAttribute('data-slot')).toBe('navigation-footer');
    expect(body.getAttribute('data-slot')).toBe('navigation-body');

    expect(header.className).toContain('shrink-0');
    expect(footer.className).toContain('shrink-0');
    expect(body.className).toContain('flex-1');
    expect(body.className).toContain('min-h-0');
    expect(body.className).toContain('overflow-y-auto');

    // 仅 Body 是可滚动容器；滚动后固定区域仍在原位
    const scrollable = Array.from(
      screen.getByTestId('frame').querySelectorAll<HTMLElement>(
        '[data-slot^="navigation-"]',
      ),
    ).filter((element) => element.className.includes('overflow-y-auto'));
    expect(scrollable).toEqual([body]);

    Object.defineProperty(body, 'scrollTop', { value: 480, writable: true });
    fireEvent.scroll(body);
    expect(body.scrollTop).toBe(480);
    expect(screen.getByText('应用名')).toBeTruthy();
    expect(screen.getByText('用户')).toBeTruthy();
  });

  it('折叠控制位于 Footer 时带位置标记', () => {
    renderRegions({
      controlSlot: 'footer',
      navigation: { expanded: { collapse: { control: { position: 'footer' } } } },
    });
    const control = screen.getByRole('button', { name: '收起导航' });
    expect(control.getAttribute('data-position')).toBe('footer');
    expect(control.closest('[data-slot="navigation-footer"]')).not.toBeNull();
  });

  it('展开 / 收起两态使用独立图标与图文配置', () => {
    const renderIcon = vi.fn((name: string) => (
      <svg data-icon={name} aria-hidden />
    ));
    renderRegions({
      renderIcon,
      navigation: {
        expanded: {
          collapse: {
            control: {
              expanded: { icon: 'panel-close', label: '折叠菜单' },
              collapsed: { label: '展开菜单' },
            },
          },
        },
      },
    });

    const control = screen.getByRole('button', { name: '折叠菜单' });
    expect(control.getAttribute('data-state')).toBe('expanded');
    expect(control.getAttribute('aria-expanded')).toBe('true');
    expect(renderIcon).toHaveBeenCalledWith('panel-close');
    expect(
      control.querySelector('[data-icon="panel-close"]'),
    ).not.toBeNull();

    fireEvent.click(control);

    const collapsed = screen.getByRole('button', { name: '展开菜单' });
    expect(collapsed.getAttribute('data-state')).toBe('collapsed');
    expect(collapsed.getAttribute('aria-expanded')).toBe('false');
    // 收起态只保留图标；名称由 aria-label / title 提供
    expect(collapsed.textContent).toBe('');
    expect(collapsed.querySelector('svg')).not.toBeNull();
  });

  it('隐藏态不渲染折叠控制', () => {
    renderRegions({ displayState: 'hidden' });
    expect(screen.queryByRole('button', { name: '收起导航' })).toBeNull();
    expect(
      document.querySelector('[data-slot="navigation-collapse-control"]'),
    ).toBeNull();
    // 区域本身仍可作为纯展示结构单独使用（hidden 由布局层整体抑制）
    expect(screen.getByText('应用名')).toBeTruthy();
  });
});
