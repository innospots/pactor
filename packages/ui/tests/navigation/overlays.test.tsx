// @vitest-environment jsdom
/**
 * 浮层测试（task 7.4）：Card / Full-height 二级浮层、一级自身展开、收起态
 * 完整菜单；hover 不改 active、无子级不渲染、Esc 焦点回归、closeOnSelect。
 */
import '../components/setup.js';

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { NavigationExpandedLayout } from '../../src/ui/navigation/layouts/expanded.js';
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

function Controls() {
  const nav = useNavigation();
  return (
    <div>
      <span data-testid="overlay">
        {nav.overlayState}:{nav.overlayModuleId ?? ''}
      </span>
      <button onClick={() => nav.actions.openOverlay('primary', 'm1')}>
        open-primary
      </button>
      <button onClick={() => nav.actions.openOverlay('secondary', 'm1')}>
        open-secondary-m1
      </button>
      <button onClick={() => nav.actions.openOverlay('secondary', 'm2')}>
        open-secondary-m2
      </button>
      <button onClick={() => nav.actions.openOverlay('secondary', 'm3')}>
        open-secondary-m3
      </button>
      <button onClick={() => nav.actions.openOverlay('navigation')}>
        open-navigation
      </button>
      <button onClick={() => nav.actions.closeOverlay()}>close</button>
    </div>
  );
}

function renderOverlays(options: {
  navigation?: NavigationConfig;
  activePath?: string;
  defaultState?: 'expanded' | 'collapsed';
  onNavigate?: (payload: { item: NavigationItem; route: string }) => void;
} = {}) {
  const { navigation, activePath, defaultState = 'expanded', onNavigate } = options;
  return render(
    <NavigationProvider
      items={ITEMS}
      navigation={{
        expanded: { defaultExpanded: 'all' },
        ...navigation,
      }}
      activePath={activePath}
      defaultState={defaultState}
      labels={{ label: '主导航' }}
      renderIcon={(name) => <svg data-icon={name} />}
      onNavigate={onNavigate}
    >
      <NavigationExpandedLayout />
      <NavigationPrimaryOverlay />
      <NavigationSecondaryOverlay />
      <NavigationNavigationOverlay />
      <Controls />
    </NavigationProvider>,
  );
}

function panel(overlay: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(
    `[data-slot="navigation-panel"][data-overlay="${overlay}"]`,
  );
}

afterEach(cleanup);

describe('Navigation 浮层', () => {
  it('Card 二级浮层打开渲染子菜单，关闭后移除', async () => {
    renderOverlays();
    fireEvent.click(screen.getByText('open-secondary-m1'));

    await waitFor(() => expect(panel('secondary')).not.toBeNull());
    const card = panel('secondary')!;
    expect(card.getAttribute('data-variant')).toBe('card');
    expect(within(card).getByText('子一')).toBeTruthy();
    expect(within(card).getByText('模块一')).toBeTruthy();

    fireEvent.click(screen.getByText('close'));
    await waitFor(() => expect(panel('secondary')).toBeNull());
  });

  it('hover 打开浮层不改变 active', async () => {
    renderOverlays({ activePath: '/a/b' });
    const activeItem = document.querySelector<HTMLElement>(
      '[data-slot="navigation-item"][data-module-id="m1"]',
    )!;
    expect(activeItem.getAttribute('data-active')).toBe('');

    fireEvent.click(screen.getByText('open-secondary-m2'));
    await waitFor(() => expect(panel('secondary')).not.toBeNull());

    expect(activeItem.getAttribute('data-active')).toBe('');
    expect(
      document
        .querySelector<HTMLElement>(
          '[data-slot="navigation-item"][data-module-id="m2"]',
        )
        ?.getAttribute('data-active'),
    ).toBeNull();
  });

  it('无子级模块不渲染空面板', async () => {
    renderOverlays();
    fireEvent.click(screen.getByText('open-secondary-m3'));
    expect(screen.getByTestId('overlay').textContent).toBe('secondary:m3');
    expect(panel('secondary')).toBeNull();
  });

  it('Full-height 二级浮层：Esc 关闭并回归触发项', async () => {
    renderOverlays({
      navigation: { secondaryPanel: { variant: 'full-height' } },
    });
    fireEvent.click(screen.getByText('open-secondary-m1'));
    await waitFor(() => expect(panel('secondary')).not.toBeNull());
    expect(panel('secondary')!.getAttribute('data-variant')).toBe(
      'full-height',
    );

    const trigger = document.querySelector<HTMLElement>(
      '[data-slot="navigation-item"][data-module-id="m1"]',
    )!;
    trigger.focus();
    fireEvent.keyDown(document, { key: 'Escape' });

    await waitFor(() => expect(panel('secondary')).toBeNull());
    expect(screen.getByTestId('overlay').textContent).toBe('closed:');
    expect(document.activeElement).toBe(trigger);
  });

  it('closeOnSelect 关闭浮层；false 时保持打开', async () => {
    const onNavigate = vi.fn();
    const { unmount } = renderOverlays({
      navigation: { secondaryPanel: { variant: 'full-height' } },
      onNavigate,
    });
    fireEvent.click(screen.getByText('open-secondary-m1'));
    await waitFor(() => expect(panel('secondary')).not.toBeNull());

    fireEvent.click(within(panel('secondary')!).getByText('子一'));
    expect(onNavigate).toHaveBeenCalledWith(
      expect.objectContaining({ route: '/a/b' }),
    );
    await waitFor(() =>
      expect(screen.getByTestId('overlay').textContent).toBe('closed:'),
    );
    unmount();

    renderOverlays({
      navigation: {
        secondaryPanel: { variant: 'full-height' },
        interaction: { closeOnSelect: false },
      },
      onNavigate: vi.fn(),
    });
    fireEvent.click(screen.getByText('open-secondary-m1'));
    await waitFor(() => expect(panel('secondary')).not.toBeNull());
    fireEvent.click(within(panel('secondary')!).getByText('子一'));
    expect(screen.getByTestId('overlay').textContent).toBe('secondary:m1');
  });

  it('expand-primary 浮层只展示一级菜单且不触发路由', async () => {
    const onNavigate = vi.fn();
    renderOverlays({
      navigation: { interaction: { overlay: { size: 'large' } } },
      onNavigate,
    });
    fireEvent.click(screen.getByText('open-primary'));

    await waitFor(() => expect(panel('primary')).not.toBeNull());
    const primary = panel('primary')!;
    expect(primary.getAttribute('data-size')).toBe('large');
    expect(within(primary).getByText('模块一')).toBeTruthy();
    expect(within(primary).getByText('模块二')).toBeTruthy();
    expect(within(primary).queryByText('子一')).toBeNull();
    expect(onNavigate).not.toHaveBeenCalled();
  });

  it('面板 size 优先于 interaction.overlay.size，缺省再跟随 Provider size', async () => {
    renderOverlays({
      navigation: {
        interaction: { overlay: { size: 'large' } },
        primaryPanel: { size: 'small' },
      },
    });
    fireEvent.click(screen.getByText('open-primary'));
    await waitFor(() => expect(panel('primary')).not.toBeNull());
    // primaryPanel.size 覆盖 interaction.overlay.size
    expect(panel('primary')!.getAttribute('data-size')).toBe('small');
    fireEvent.click(screen.getByText('close'));

    fireEvent.click(screen.getByText('open-secondary-m1'));
    await waitFor(() => expect(panel('secondary')).not.toBeNull());
    // secondaryPanel.size 未配置：回退 interaction.overlay.size
    expect(panel('secondary')!.getAttribute('data-size')).toBe('large');
  });

  it('secondaryPanel.presentation=list：平铺渲染、分组拆平且无展开指示', async () => {
    renderOverlays({
      navigation: { secondaryPanel: { presentation: 'list' } },
    });
    fireEvent.click(screen.getByText('open-secondary-m1'));
    await waitFor(() => expect(panel('secondary')).not.toBeNull());
    const body = panel('secondary')!.querySelector(
      '[data-slot=navigation-panel-body]',
    )!;
    expect(body.getAttribute('data-presentation')).toBe('list');
    expect(body.querySelector('[data-slot=navigation-tree]')).toBeNull();
    expect(body.querySelector('[data-expand-icon]')).toBeNull();
    expect(within(body as HTMLElement).getByText('子一')).toBeTruthy();
  });

  it('secondaryPanel.presentation=accordion：渲染手风琴结构', async () => {
    renderOverlays({
      navigation: { secondaryPanel: { presentation: 'accordion' } },
    });
    fireEvent.click(screen.getByText('open-secondary-m1'));
    await waitFor(() => expect(panel('secondary')).not.toBeNull());
    const body = panel('secondary')!.querySelector(
      '[data-slot=navigation-panel-body]',
    )!;
    expect(body.getAttribute('data-presentation')).toBe('accordion');
    expect(
      body.querySelector('[data-slot=navigation-accordion]'),
    ).not.toBeNull();
  });

  it('收起态完整菜单浮层渲染与展开态一致的菜单', async () => {
    renderOverlays({
      defaultState: 'collapsed',
      navigation: {
        expanded: {
          defaultExpanded: 'all',
          collapsed: { behavior: 'expand-navigation' },
        },
      },
    });
    fireEvent.click(screen.getByText('open-navigation'));

    await waitFor(() => expect(panel('navigation')).not.toBeNull());
    const overlay = panel('navigation')!;
    expect(within(overlay).getByText('模块一')).toBeTruthy();
    expect(within(overlay).getByText('子一')).toBeTruthy();
    expect(
      overlay.querySelector('[data-slot="navigation-tree"]'),
    ).not.toBeNull();

    fireEvent.click(screen.getByText('close'));
    await waitFor(() => expect(panel('navigation')).toBeNull());
  });
});
