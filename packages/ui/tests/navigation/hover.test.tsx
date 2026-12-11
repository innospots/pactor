// @vitest-environment jsdom
/**
 * 悬停触发测试（interaction.trigger='hover'）：一级项悬停按 openDelay 打开
 * 浮层、浮层间切换用短延迟、离开导航 / 浮层按 closeDelay 关闭、重新进入
 * 取消关闭；默认 click 触发下悬停不打开浮层。
 */
import '../components/setup.js';

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { NavigationExpandedLayout } from '../../src/ui/navigation/layouts/expanded.js';
import { NavigationRailLayout } from '../../src/ui/navigation/layouts/rail.js';
import { NavigationNavigationOverlay } from '../../src/ui/navigation/overlays/navigation.js';
import { NavigationPrimaryOverlay } from '../../src/ui/navigation/overlays/primary.js';
import { NavigationSecondaryOverlay } from '../../src/ui/navigation/overlays/secondary.js';
import {
  NavigationProvider,
  useNavigation,
} from '../../src/ui/navigation/provider.js';
import type {
  NavigationConfig,
  NavigationItem,
} from '../../src/ui/navigation/types.js';

const ITEMS: NavigationItem[] = [
  {
    id: 'm1',
    type: 'module',
    label: '模块一',
    icon: 'home',
    children: [{ id: 'c1', label: '子一', route: '/a/b' }],
  },
  {
    id: 'm2',
    type: 'module',
    label: '模块二',
    icon: 'box',
    children: [{ id: 'c2', label: '子二', route: '/x/y' }],
  },
  { id: 'm3', type: 'module', label: '模块三', icon: 'leaf', route: '/leaf' },
];

function OverlayState() {
  const nav = useNavigation();
  return (
    <span data-testid="overlay">
      {nav.overlayState}:{nav.overlayModuleId ?? ''}
    </span>
  );
}

function renderHover(
  options: {
    navigation?: NavigationConfig;
    layout?: 'expanded' | 'rail';
  } = {},
) {
  const { navigation, layout = 'expanded' } = options;
  return render(
    <NavigationProvider
      items={ITEMS}
      navigation={{
        ...navigation,
        expanded: {
          defaultExpanded: 'all',
          collapsed: { behavior: 'expand-secondary' },
          ...navigation?.expanded,
        },
        interaction: {
          trigger: 'hover',
          openDelay: 200,
          closeDelay: 300,
          ...navigation?.interaction,
        },
      }}
      defaultState="collapsed"
      labels={{ label: '主导航' }}
      renderIcon={(name) => <svg data-icon={name} />}
    >
      {layout === 'rail' ? (
        <NavigationRailLayout />
      ) : (
        <NavigationExpandedLayout />
      )}
      <NavigationPrimaryOverlay />
      <NavigationSecondaryOverlay />
      <NavigationNavigationOverlay />
      <OverlayState />
    </NavigationProvider>,
  );
}

function overlay(): string {
  return screen.getByTestId('overlay').textContent ?? '';
}

function moduleItem(id: string): HTMLElement {
  const element = document.querySelector<HTMLElement>(
    `[data-slot="navigation-item"][data-module-id="${id}"]`,
  );
  if (element === null) {
    throw new Error(`module item ${id} not found`);
  }
  return element;
}

function navElement(): HTMLElement {
  const element = document.querySelector<HTMLElement>(
    '[data-slot="navigation"][data-layout]',
  );
  if (element === null) {
    throw new Error('navigation element not found');
  }
  return element;
}

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('Navigation 悬停触发', () => {
  it('默认 click 触发：悬停一级项不打开浮层', () => {
    render(
      <NavigationProvider
        items={ITEMS}
        navigation={{ expanded: { defaultExpanded: 'all' } }}
        defaultState="collapsed"
        labels={{ label: '主导航' }}
        renderIcon={(name) => <svg data-icon={name} />}
      >
        <NavigationExpandedLayout />
        <NavigationSecondaryOverlay />
        <OverlayState />
      </NavigationProvider>,
    );
    fireEvent.pointerEnter(moduleItem('m1'));
    advance(1000);
    expect(overlay()).toBe('closed:');
  });

  it('hover：悬停一级项按 openDelay 打开二级浮层', () => {
    renderHover();
    fireEvent.pointerEnter(moduleItem('m1'));
    expect(overlay()).toBe('closed:');
    advance(199);
    expect(overlay()).toBe('closed:');
    advance(1);
    expect(overlay()).toBe('secondary:m1');
  });

  it('hover：浮层打开时切换模块取 min(openDelay, 50) 短延迟', () => {
    renderHover();
    fireEvent.pointerEnter(moduleItem('m1'));
    advance(200);
    expect(overlay()).toBe('secondary:m1');
    fireEvent.pointerEnter(moduleItem('m2'));
    advance(49);
    expect(overlay()).toBe('secondary:m1');
    advance(1);
    expect(overlay()).toBe('secondary:m2');
  });

  it('hover：离开导航按 closeDelay 关闭；重新进入取消关闭', () => {
    renderHover();
    fireEvent.pointerEnter(moduleItem('m1'));
    advance(200);
    expect(overlay()).toBe('secondary:m1');

    fireEvent.pointerLeave(navElement());
    advance(299);
    expect(overlay()).toBe('secondary:m1');
    advance(1);
    expect(overlay()).toBe('closed:');

    fireEvent.pointerEnter(moduleItem('m1'));
    advance(200);
    fireEvent.pointerLeave(navElement());
    fireEvent.pointerEnter(navElement());
    advance(1000);
    expect(overlay()).toBe('secondary:m1');
  });

  it('hover：悬停无子级的模块关闭已打开的二级浮层', () => {
    renderHover();
    fireEvent.pointerEnter(moduleItem('m1'));
    advance(200);
    expect(overlay()).toBe('secondary:m1');
    fireEvent.pointerEnter(moduleItem('m3'));
    advance(300);
    expect(overlay()).toBe('closed:');
  });

  it('hover：进入浮层面板取消关闭，离开面板按 closeDelay 关闭', () => {
    renderHover();
    fireEvent.pointerEnter(moduleItem('m1'));
    advance(200);
    const panel = document.querySelector<HTMLElement>(
      '[data-slot="navigation-panel"][data-overlay="secondary"]',
    );
    expect(panel).not.toBeNull();

    fireEvent.pointerLeave(navElement());
    fireEvent.pointerEnter(panel!);
    advance(1000);
    expect(overlay()).toBe('secondary:m1');

    fireEvent.pointerLeave(panel!);
    advance(300);
    expect(overlay()).toBe('closed:');
  });

  it('hover：点击仍立即打开浮层，不受 openDelay 影响', () => {
    renderHover();
    fireEvent.click(moduleItem('m1'));
    expect(overlay()).toBe('secondary:m1');
  });

  it('hover + Rail 布局 expand-primary：悬停菜单区打开一级浮层', () => {
    renderHover({
      layout: 'rail',
      navigation: {
        layout: 'rail',
        interaction: {
          trigger: 'hover',
          behavior: 'expand-primary',
          openDelay: 200,
          closeDelay: 300,
        },
      },
    });
    const railMenu = document.querySelector<HTMLElement>(
      '[data-slot="navigation-rail-menu"]',
    );
    expect(railMenu).not.toBeNull();
    fireEvent.pointerEnter(railMenu!);
    advance(200);
    expect(overlay()).toBe('primary:');
    fireEvent.pointerLeave(navElement());
    advance(300);
    expect(overlay()).toBe('closed:');
  });
});
