// @vitest-environment jsdom
/**
 * Root / Shell 测试（task 8.4）：
 * - Root 按 layout 分派 Expanded / Rail，并挂载浮层宿主；
 * - Shell 移动端（<768px）Sheet 抽屉与 `responsive.mobile: 'inline'`；
 * - `responsive.tablet` 在 768–1024px 强制收起、离开后恢复；
 * - 键盘激活收起态模块打开浮层，Esc 关闭并回归焦点；
 * - reduced-motion 由 `tests/ui/motion-tokens.test.ts` 锁定（通用
 *   `[data-slot]` 规则已覆盖导航，组件未新增独立动画）。
 */
import '../components/setup.js';

import {
  act,
  cleanup,
  render,
  screen,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';

import { NavigationProvider } from '../../src/ui/navigation/provider.js';
import { NavigationRoot } from '../../src/ui/navigation/root.js';
import { NavigationShell } from '../../src/ui/navigation/shell.js';
import type {
  NavigationConfig,
  NavigationDisplayState,
  NavigationItem,
} from '../../src/ui/navigation/types.js';

const ITEMS: NavigationItem[] = [
  {
    id: 'm1',
    type: 'module',
    label: '模块一',
    shortLabel: '一',
    icon: 'home',
    children: [{ id: 'c1', label: '子一', route: '/a/b' }],
  },
  {
    id: 'm2',
    type: 'module',
    label: '模块二',
    shortLabel: '二',
    icon: 'box',
    children: [{ id: 'c2', label: '子二', route: '/x/y' }],
  },
];

const LABELS = {
  label: '主导航',
  openMenu: '打开菜单',
  closeOverlay: '关闭浮层',
};

type Viewport = { mobile: boolean; tablet: boolean; touch: boolean };

let viewport: Viewport = { mobile: false, tablet: false, touch: false };
const listeners = new Map<
  string,
  Set<(event: MediaQueryListEvent) => void>
>();
const originalMatchMedia = window.matchMedia;

function matches(query: string, current: Viewport): boolean {
  if (query === '(max-width: 767px)') {
    return current.mobile;
  }
  if (query === '(min-width: 768px) and (max-width: 1024px)') {
    return current.tablet;
  }
  if (query === '(hover: none)') {
    return current.touch;
  }
  return false;
}

function installViewport(initial: Partial<Viewport>): void {
  viewport = { mobile: false, tablet: false, touch: false, ...initial };
  window.matchMedia = ((query: string) => {
    const set = listeners.get(query) ?? new Set();
    listeners.set(query, set);
    return {
      get matches() {
        return matches(query, viewport);
      },
      media: query,
      onchange: null,
      addListener: (callback: (event: MediaQueryListEvent) => void) =>
        set.add(callback),
      removeListener: (callback: (event: MediaQueryListEvent) => void) =>
        set.delete(callback),
      addEventListener: (
        _type: string,
        callback: (event: MediaQueryListEvent) => void,
      ) => set.add(callback),
      removeEventListener: (
        _type: string,
        callback: (event: MediaQueryListEvent) => void,
      ) => set.delete(callback),
      dispatchEvent: () => false,
    } as unknown as MediaQueryList;
  }) as typeof window.matchMedia;
}

function updateViewport(next: Partial<Viewport>): void {
  viewport = { ...viewport, ...next };
  for (const [query, set] of listeners) {
    const event = { matches: matches(query, viewport) } as MediaQueryListEvent;
    set.forEach((callback) => callback(event));
  }
}

function renderShell(options: {
  navigation?: NavigationConfig;
  defaultState?: NavigationDisplayState;
  header?: boolean;
  content?: string;
} = {}) {
  const {
    navigation,
    defaultState,
    header = true,
    content = '主内容',
  } = options;
  return render(
    <NavigationProvider
      items={ITEMS}
      navigation={navigation}
      defaultState={defaultState}
      labels={LABELS}
      renderIcon={(name) => <svg data-icon={name} />}
    >
      <NavigationShell header={header ? <span>品牌</span> : undefined}>
        <main data-testid="main">{content}</main>
      </NavigationShell>
    </NavigationProvider>,
  );
}

afterEach(() => {
  cleanup();
  listeners.clear();
  window.matchMedia = originalMatchMedia;
  viewport = { mobile: false, tablet: false, touch: false };
});

describe('NavigationRoot', () => {
  it('默认按 expanded 分派，并挂载浮层宿主', () => {
    const { container } = render(
      <NavigationProvider
        items={ITEMS}
        labels={LABELS}
        renderIcon={(name) => <svg data-icon={name} />}
      >
        <NavigationRoot header={<span>品牌</span>} />
      </NavigationProvider>,
    );
    const nav = screen.getByRole('navigation', { name: '主导航' });
    expect(nav.getAttribute('data-layout')).toBe('expanded');
    expect(container.querySelector('[data-slot="navigation-primary-overlay"]')).toBeNull();
    expect(screen.getByText('品牌')).toBeTruthy();
  });

  it('layout 覆盖为 rail 时分派 Rail 表面', () => {
    render(
      <NavigationProvider
        items={ITEMS}
        labels={LABELS}
        renderIcon={(name) => <svg data-icon={name} />}
      >
        <NavigationRoot layout="rail" />
      </NavigationProvider>,
    );
    const nav = screen.getByRole('navigation', { name: '主导航' });
    expect(nav.getAttribute('data-layout')).toBe('rail');
    expect(nav.getAttribute('data-variant')).toBe('full-height');
  });
});

describe('NavigationShell 响应式', () => {
  it('移动端 drawer：主内容占满，抽屉按钮打开完整导航', async () => {
    installViewport({ mobile: true, touch: true });
    const user = userEvent.setup();
    const { container } = renderShell({
      navigation: { responsive: { mobile: 'drawer' } },
    });

    expect(screen.getByTestId('main').textContent).toBe('主内容');
    expect(container.querySelector('[data-slot="navigation"]')).toBeNull();

    const trigger = screen.getByRole('button', { name: '打开菜单' });
    await user.click(trigger);

    const dialog = screen.getByRole('dialog');
    const nav = dialog.querySelector<HTMLElement>('[data-slot="navigation"]');
    expect(nav).not.toBeNull();
    expect(nav?.getAttribute('data-layout')).toBe('expanded');
    expect(nav?.getAttribute('data-state')).toBe('expanded');
    expect(nav?.className).toContain('w-full');
    expect(
      dialog.querySelector('[data-slot="navigation-collapse-control"]'),
    ).toBeNull();
  });

  it('移动端 inline：导航直接占位，不渲染抽屉按钮', () => {
    installViewport({ mobile: true });
    renderShell({ navigation: { responsive: { mobile: 'inline' } } });
    expect(screen.getByRole('navigation', { name: '主导航' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: '打开菜单' })).toBeNull();
  });

  it('平板断点：responsive.tablet 强制收起，离开后恢复', () => {
    installViewport({ tablet: true });
    renderShell({
      navigation: { responsive: { tablet: true } },
      defaultState: 'expanded',
    });
    const nav = screen.getByRole('navigation', { name: '主导航' });
    expect(nav.getAttribute('data-state')).toBe('collapsed');

    act(() => updateViewport({ tablet: false }));
    expect(
      screen.getByRole('navigation', { name: '主导航' }).getAttribute('data-state'),
    ).toBe('expanded');
  });

  it('未启用 responsive.tablet 时平板宽度不改变状态', () => {
    installViewport({ tablet: true });
    renderShell({ defaultState: 'expanded' });
    expect(
      screen.getByRole('navigation', { name: '主导航' }).getAttribute('data-state'),
    ).toBe('expanded');
  });
});

describe('NavigationRoot 键盘交互', () => {
  it('键盘激活收起态模块打开完整导航浮层，Esc 关闭并回归焦点', async () => {
    const user = userEvent.setup();
    render(
      <NavigationProvider
        items={ITEMS}
        navigation={{
          expanded: { collapsed: { behavior: 'expand-navigation' } },
        }}
        defaultState="collapsed"
        labels={LABELS}
        renderIcon={(name) => <svg data-icon={name} />}
      >
        <NavigationRoot />
      </NavigationProvider>,
    );

    const trigger = screen.getByRole('button', { name: '模块一' });
    trigger.focus();
    await user.keyboard('{Enter}');

    const panel = document.querySelector<HTMLElement>(
      '[data-slot="navigation-panel"][data-overlay="navigation"]',
    );
    expect(panel).not.toBeNull();
    expect(panel?.getAttribute('role')).toBe('dialog');

    await user.keyboard('{Escape}');
    expect(
      document.querySelector(
        '[data-slot="navigation-panel"][data-overlay="navigation"]',
      ),
    ).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });
});
