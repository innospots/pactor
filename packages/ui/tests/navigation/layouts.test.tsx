// @vitest-environment jsdom
/**
 * 布局测试（task 6.3）：
 * - Expanded 三种结构（tree / accordion / group）与收起态行为分派；
 * - Rail `full-height` / `dock` 两种容器、仅一级模块、Body 滚动隔离；
 * - `hidden` 不渲染导航容器，应用主内容自然占满。
 */
import '../components/setup.js';

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { NavigationExpandedLayout } from '../../src/ui/navigation/layouts/expanded.js';
import { NavigationRailLayout } from '../../src/ui/navigation/layouts/rail.js';
import { NavigationPrimaryOverlay } from '../../src/ui/navigation/overlays/primary.js';
import { NavigationSecondaryOverlay } from '../../src/ui/navigation/overlays/secondary.js';
import {
  NavigationProvider,
  useNavigation,
} from '../../src/ui/navigation/provider.js';
import type {
  NavigationAction,
  NavigationConfig,
  NavigationDisplayState,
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
];

const GROUP_ITEMS: NavigationItem[] = [
  {
    id: 'g1',
    type: 'group',
    label: '分组一',
    children: [{ id: 'c1', label: '子一', route: '/a/b' }],
  },
];

function OverlayProbe() {
  const nav = useNavigation();
  return (
    <span data-testid="overlay">
      {nav.overlayState}:{nav.overlayModuleId ?? ''}
    </span>
  );
}

function renderExpanded(options: {
  items?: NavigationItem[];
  navigation?: NavigationConfig;
  defaultState?: NavigationDisplayState;
  displayState?: NavigationDisplayState;
  activePath?: string;
  footer?: boolean;
} = {}) {
  const {
    items = ITEMS,
    navigation,
    defaultState,
    displayState,
    activePath,
    footer = false,
  } = options;
  return render(
    <NavigationProvider
      items={items}
      navigation={navigation}
      defaultState={defaultState}
      displayState={displayState}
      activePath={activePath}
      labels={{ label: '主导航' }}
      renderIcon={(name) => <svg data-icon={name} />}
    >
      <NavigationExpandedLayout
        header={<span>品牌</span>}
        footer={footer ? <span>用户</span> : undefined}
      />
      <OverlayProbe />
    </NavigationProvider>,
  );
}

function renderRail(options: {
  items?: NavigationItem[];
  navigation?: NavigationConfig;
  header?: boolean;
  footer?: boolean;
  onNavigate?: (payload: { item: NavigationItem; route: string }) => void;
  actions?: Record<string, NavigationAction>;
} = {}) {
  const { items = ITEMS, navigation, header = true, footer = true, onNavigate, actions } = options;
  return render(
    <NavigationProvider
      items={items}
      navigation={navigation}
      labels={{ label: '主导航' }}
      renderIcon={(name) => <svg data-icon={name} />}
      onNavigate={onNavigate}
      actions={actions}
    >
      <NavigationRailLayout
        header={header ? <span>Logo</span> : undefined}
        footer={footer ? <span>用户</span> : undefined}
      />
      <NavigationPrimaryOverlay />
      <NavigationSecondaryOverlay />
    </NavigationProvider>,
  );
}

afterEach(cleanup);

describe('Expanded 布局', () => {
  it('默认 tree 结构渲染递归菜单', () => {
    const { container } = renderExpanded({
      navigation: { expanded: { defaultExpanded: 'all' } },
    });
    const nav = screen.getByRole('navigation', { name: '主导航' });
    expect(nav.getAttribute('data-layout')).toBe('expanded');
    expect(nav.getAttribute('data-state')).toBe('expanded');
    expect(nav.className).toContain('w-(--navigation-panel-width)');
    expect(container.querySelector('[data-slot="navigation-tree"]')).not.toBeNull();
    expect(screen.getByText('子一')).toBeTruthy();
  });

  it('accordion 结构渲染折叠节并展开 active 模块', () => {
    const { container } = renderExpanded({
      activePath: '/a/b',
      navigation: {
        expanded: {
          presentation: { type: 'accordion', accordion: { mode: 'single' } },
        },
      },
      defaultState: 'expanded',
    });
    expect(
      container.querySelector('[data-slot="navigation-accordion"]'),
    ).not.toBeNull();
    const sections = container.querySelectorAll(
      '[data-slot="navigation-accordion-section"]',
    );
    expect(sections).toHaveLength(2);
    expect(sections[0]?.getAttribute('data-expanded')).toBe('true');
    expect(screen.getByText('子一')).toBeTruthy();
  });

  it('group 结构渲染不可导航的分组标题', () => {
    const { container } = renderExpanded({ items: GROUP_ITEMS,
      navigation: { expanded: {
        presentation: { type: 'group' },
        defaultExpanded: 'all',
      } } });
    const title = container.querySelector<HTMLElement>(
      '[data-slot="navigation-group-title"]',
    );
    expect(title?.textContent).toContain('分组一');
    expect(title?.tagName).toBe('DIV');
    expect(screen.getByText('子一')).toBeTruthy();
  });

  it('收起态只保留一级模块，点击模块打开完整菜单浮层', () => {
    const { container } = renderExpanded({
      defaultState: 'collapsed',
      navigation: { expanded: { collapsed: { behavior: 'expand-navigation' } } },
    });
    const nav = screen.getByRole('navigation', { name: '主导航' });
    expect(nav.getAttribute('data-state')).toBe('collapsed');
    expect(nav.className).toContain('w-(--navigation-rail-width-value)');
    expect(screen.queryByText('子一')).toBeNull();
    expect(container.querySelector('[data-slot="navigation-rail-menu"]')).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: '模块一' }));
    expect(screen.getByTestId('overlay').textContent).toBe('navigation:m1');

    // 再次点击同一模块关闭
    fireEvent.click(screen.getByRole('button', { name: '模块一' }));
    expect(screen.getByTestId('overlay').textContent).toBe('closed:');
  });

  it('收起态 expand-secondary：点击模块打开对应二级浮层', () => {
    renderExpanded({
      defaultState: 'collapsed',
      navigation: {
        expanded: {
          collapsed: { behavior: 'expand-secondary' },
        },
      },
    });

    fireEvent.click(screen.getByRole('button', { name: '模块一' }));
    expect(screen.getByTestId('overlay').textContent).toBe('secondary:m1');
  });

  it('收起态 expand-primary：点击模块打开一级自身浮层', () => {
    renderExpanded({
      defaultState: 'collapsed',
      navigation: {
        expanded: { collapsed: { behavior: 'expand-primary' } },
      },
    });

    fireEvent.click(screen.getByRole('button', { name: '模块一' }));
    expect(screen.getByTestId('overlay').textContent).toBe('primary:m1');
  });

  it('收起态 none：点击模块不展开任何浮层', () => {
    renderExpanded({
      defaultState: 'collapsed',
      navigation: {
        expanded: { collapsed: { behavior: 'none' } },
      },
    });

    fireEvent.click(screen.getByRole('button', { name: '模块一' }));
    expect(screen.getByTestId('overlay').textContent).toBe('closed:');
  });

  it('Header 组合：品牌内容占满剩余空间，收起控制为图标按钮', () => {
    const { container } = renderExpanded();
    const headerContent = container.querySelector<HTMLElement>(
      '[data-slot=navigation-header-content]',
    );
    expect(headerContent?.className).toContain('flex-1');
    const control = container.querySelector<HTMLElement>(
      '[data-slot=navigation-collapse-control]',
    );
    expect(control?.className).toContain('size-8');
    expect(control?.textContent).toBe('');
  });

  it('收起态仍保留 Footer 自定义内容与折叠控制', () => {
    const { container } = renderExpanded({
      defaultState: 'collapsed',
      footer: true,
      navigation: {
        expanded: { collapse: { control: { position: 'footer' } } },
      },
    });
    const footer = container.querySelector('[data-slot=navigation-footer]');
    expect(footer?.textContent).toContain('用户');
    expect(
      footer?.querySelector('[data-slot=navigation-collapse-control]'),
    ).not.toBeNull();
  });

  it('密度档位独立于尺寸：data-density 缺省 normal，可配置覆盖', () => {
    renderExpanded();
    expect(
      screen.getByRole('navigation').getAttribute('data-density'),
    ).toBe('normal');
    cleanup();

    renderExpanded({ navigation: { appearance: { density: 'compact' } } });
    const nav = screen.getByRole('navigation');
    expect(nav.getAttribute('data-density')).toBe('compact');
    expect(nav.getAttribute('data-size')).toBe('md');
  });

  it('expanded.size / collapsed.size 独立配置，缺省跟随 Provider size', () => {
    renderExpanded({ navigation: { expanded: { size: 'lg' } } });
    expect(screen.getByRole('navigation').getAttribute('data-size')).toBe('lg',
    );
    cleanup();

    // 展开态配了 large、收起态未配：收起时回退 Provider size（middle）
    renderExpanded({
      navigation: { expanded: { size: 'lg' } },
      displayState: 'collapsed',
    });
    expect(screen.getByRole('navigation').getAttribute('data-size')).toBe('md',
    );
    cleanup();

    renderExpanded({
      navigation: { expanded: { size: 'lg', collapsed: { size: 'sm' } } },
      displayState: 'collapsed',
    });
    expect(screen.getByRole('navigation').getAttribute('data-size')).toBe('sm',
    );
  });

  it('collapse.enabled=false 或 control.position=external 时不渲染折叠控制', () => {
    const first = renderExpanded({
      navigation: { expanded: { collapse: { enabled: false } } },
    });
    expect(
      first.container.querySelector('[data-slot=navigation-collapse-control]'),
    ).toBeNull();
    cleanup();

    const second = renderExpanded({
      navigation: {
        expanded: { collapse: { control: { position: 'external' } } },
      },
    });
    expect(
      second.container.querySelector('[data-slot=navigation-collapse-control]'),
    ).toBeNull();
  });

  it('collapsed.item 覆盖收起态图标条的展示形态', () => {
    const { container } = renderExpanded({
      navigation: {
        expanded: {
          collapsed: {
            item: { display: 'icon-label', direction: 'horizontal' },
          },
        },
      },
      displayState: 'collapsed',
    });
    const menu = container.querySelector('[data-slot=navigation-rail-menu]')!;
    expect(menu.getAttribute('data-display')).toBe('icon-label');
    expect(menu.getAttribute('data-direction')).toBe('horizontal');
  });

  it('collapsed.item.tooltip=never：仅图标项保留 aria-label 但不显示 Tooltip', async () => {
    renderExpanded({
      navigation: { expanded: { collapsed: { item: { tooltip: 'never' } } } },
      displayState: 'collapsed',
    });
    const parent = screen.getByRole('button', { name: '模块一' });
    expect(parent.getAttribute('aria-label')).toBe('模块一');

    const user = userEvent.setup();
    await user.hover(parent);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByText('模块一')).toBeNull();
  });

  it('hidden 不渲染导航容器，主内容保持占位', () => {
    render(
      <NavigationProvider
        items={ITEMS}
        displayState="hidden"
        labels={{ label: '主导航' }}
      >
        <div data-testid="app" className="flex">
          <NavigationExpandedLayout />
          <main data-testid="main" className="flex-1">
            主内容
          </main>
        </div>
      </NavigationProvider>,
    );
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(screen.getByTestId('main').className).toContain('flex-1');
  });
});

describe('Rail 布局', () => {
  it('full-height：全高、右边框、宽度来自 rail 令牌', () => {
    const { container } = renderRail({
      navigation: { rail: { variant: 'full-height' } },
    });
    const nav = screen.getByRole('navigation', { name: '主导航' });
    expect(nav.getAttribute('data-layout')).toBe('rail');
    expect(nav.getAttribute('data-variant')).toBe('full-height');
    expect(nav.className).toContain('h-full');
    expect(nav.className).toContain('w-(--navigation-rail-width-value)');
    expect(screen.getByText('Logo')).toBeTruthy();
    expect(screen.getByText('用户')).toBeTruthy();
    expect(screen.queryByText('子一')).toBeNull();
    expect(container.querySelector('[data-slot="navigation-tree"]')).toBeNull();

    const body = container.querySelector<HTMLElement>(
      '[data-slot="navigation-body"]',
    )!;
    expect(body.className).toContain('overflow-y-auto');
    const footer = screen.getByText('用户').parentElement as HTMLElement;
    expect(footer.className).toContain('shrink-0');
    expect(
      Array.from(nav.querySelectorAll<HTMLElement>('[data-slot]')).filter(
        (element) => element.className.includes('overflow-y-auto'),
      ),
    ).toEqual([body]);
  });

  it('rail.size 覆盖 Provider size', () => {
    renderRail();
    expect(
      screen.getByRole('navigation', { name: '主导航' }).getAttribute('data-size'),
    ).toBe('md');
    cleanup();

    renderRail({ navigation: { rail: { size: 'lg' } } });
    expect(
      screen.getByRole('navigation', { name: '主导航' }).getAttribute('data-size'),
    ).toBe('lg');
  });

  it('dock：卡片容器，高度自适应且 Footer 可访问', () => {
    renderRail({ navigation: { rail: { variant: 'dock' } } });
    const nav = screen.getByRole('navigation', { name: '主导航' });
    expect(nav.getAttribute('data-variant')).toBe('dock');
    // Dock 几何：布局槽承载 offset / 对齐，视觉容器（surface）承载限高
    expect(nav.style.margin).toBe('12px');
    expect(nav.style.alignSelf).toBe('center');
    const surface = nav.querySelector<HTMLElement>(
      '[data-slot="navigation-surface"]',
    )!;
    expect(surface.style.maxHeight).toBe('calc(90% - 24px)');
    // 圆角 / 阴影走 data 属性（样式见 styles.css 的 data-dock-radius/shadow 规则）
    expect(surface.getAttribute('data-dock-radius')).toBe('lg');
    expect(surface.getAttribute('data-dock-shadow')).toBe('lg');
    expect(nav.className).not.toContain('h-full');
    expect(screen.getByText('用户')).toBeTruthy();
  });

  it('Dock 几何可配置：offset / padding / gap / maxHeight / 对齐', () => {
    renderRail({
      navigation: {
        rail: {
          variant: 'dock',
          item: { display: 'icon-label', direction: 'vertical' },
          dock: {
            offset: 16,
            padding: 12,
            gap: 8,
            maxHeight: '80%',
            align: 'end',
          },
        },
      },
    });
    const nav = screen.getByRole('navigation', { name: '主导航' });
    expect(nav.getAttribute('data-rail-display')).toBe('icon-label');
    expect(nav.style.margin).toBe('16px');
    expect(nav.style.alignSelf).toBe('flex-end');
    const surface = nav.querySelector<HTMLElement>(
      '[data-slot="navigation-surface"]',
    )!;
    expect(surface.style.maxHeight).toBe('calc(80% - 32px)');
    expect(nav.style.getPropertyValue('--navigation-padding-x')).toBe('12px');
    expect(nav.style.getPropertyValue('--navigation-rail-gap')).toBe('8px');
    expect(screen.getByText('模块一')).toBeTruthy();
  });

  it('未提供 Header/Footer 时不渲染对应区域', () => {
    const { container } = renderRail({ header: false, footer: false });
    expect(container.querySelector('[data-slot="navigation-header"]')).toBeNull();
    expect(container.querySelector('[data-slot="navigation-footer"]')).toBeNull();
    expect(
      container.querySelector('[data-slot="navigation-rail-menu"]'),
    ).not.toBeNull();
  });
});

describe('Rail expand-primary 自身撑开', () => {
  const PRIMARY_CONFIG: NavigationConfig = {
    layout: 'rail',
    interaction: { behavior: 'expand-primary' },
  };

  function surface(): HTMLElement {
    const element = document.querySelector<HTMLElement>(
      '[data-slot="navigation-surface"]',
    );
    if (element === null) {
      throw new Error('navigation surface not found');
    }
    return element;
  }

  it('点击无路由模块：导航条自身撑开，只展示一级菜单，不渲染独立浮层', () => {
    renderRail({ navigation: PRIMARY_CONFIG });
    const nav = screen.getByRole('navigation', { name: '主导航' });
    // 常态：仅图标（一级名称不可见），布局槽为 Rail 宽度
    expect(nav.getAttribute('data-primary-expanded')).toBeNull();
    expect(screen.queryByText('模块一')).toBeNull();
    expect(nav.className).toContain('w-(--navigation-rail-width-value)');

    fireEvent.click(screen.getByRole('button', { name: '模块一' }));

    // 撑开：同一导航容器变宽（surface），布局槽宽度不变，无独立浮层面板
    expect(nav.getAttribute('data-primary-expanded')).toBe('');
    expect(nav.className).toContain('w-(--navigation-rail-width-value)');
    expect(surface().className).toContain('w-(--navigation-panel-width)');
    expect(
      document.querySelector(
        '[data-slot="navigation-panel"][data-overlay="primary"]',
      ),
    ).toBeNull();
    // 只展示一级菜单（icon-label），不混入二级菜单
    expect(screen.getByText('模块一')).toBeTruthy();
    expect(screen.getByText('模块二')).toBeTruthy();
    expect(screen.queryByText('子一')).toBeNull();
  });

  it('再次点击同一模块收起；Esc 关闭并回归触发项焦点', () => {
    renderRail({ navigation: PRIMARY_CONFIG });
    const nav = screen.getByRole('navigation', { name: '主导航' });
    const trigger = screen.getByRole('button', { name: '模块一' });

    fireEvent.click(trigger);
    expect(nav.getAttribute('data-primary-expanded')).toBe('');
    fireEvent.click(screen.getByRole('button', { name: '模块一' }));
    expect(nav.getAttribute('data-primary-expanded')).toBeNull();

    fireEvent.click(trigger);
    expect(nav.getAttribute('data-primary-expanded')).toBe('');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(nav.getAttribute('data-primary-expanded')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('外部点击关闭撑开态', () => {
    render(
      <div>
        <NavigationProvider
          items={ITEMS}
          navigation={PRIMARY_CONFIG}
          labels={{ label: '主导航' }}
          renderIcon={(name) => <svg data-icon={name} />}
        >
          <NavigationRailLayout />
        </NavigationProvider>
        <button type="button">外部</button>
      </div>,
    );
    const nav = screen.getByRole('navigation', { name: '主导航' });
    fireEvent.click(screen.getByRole('button', { name: '模块一' }));
    expect(nav.getAttribute('data-primary-expanded')).toBe('');

    fireEvent.pointerDown(screen.getByRole('button', { name: '外部' }));
    expect(nav.getAttribute('data-primary-expanded')).toBeNull();
  });

  it('有路由模块直接导航，不触发撑开', () => {
    const onNavigate = vi.fn();
    renderRail({
      items: [
        { id: 'm3', type: 'module', label: '模块三', icon: 'leaf', route: '/m3' },
      ],
      navigation: PRIMARY_CONFIG,
      onNavigate,
    });
    fireEvent.click(screen.getByRole('link', { name: '模块三' }));
    expect(onNavigate).toHaveBeenCalledWith(
      expect.objectContaining({ route: '/m3' }),
    );
    expect(
      screen
        .getByRole('navigation', { name: '主导航' })
        .getAttribute('data-primary-expanded'),
    ).toBeNull();
  });

  it('撑开宽度取 primaryPanel 尺寸档位，显式 width 优先', () => {
    renderRail({
      navigation: {
        ...PRIMARY_CONFIG,
        primaryPanel: { size: 'lg' },
      },
    });
    fireEvent.click(screen.getByRole('button', { name: '模块一' }));
    expect(surface().getAttribute('data-size')).toBe('lg');
    cleanup();

    renderRail({
      navigation: {
        ...PRIMARY_CONFIG,
        primaryPanel: { size: 'lg', width: '300px' },
      },
    });
    fireEvent.click(screen.getByRole('button', { name: '模块一' }));
    expect(surface().style.width).toBe('300px');
  });

  it('撑开时区域按展开态排列（regions 的 expanded 列表）', () => {
    renderRail({
      navigation: {
        ...PRIMARY_CONFIG,
        regions: {
          footer: {
            expanded: [{ ref: 'profile', display: 'full' }],
            collapsed: [{ ref: 'profile', display: 'avatar' }],
          },
        },
      },
      actions: { profile: { type: 'profile', label: '个人中心' } },
    });
    const region = () =>
      document.querySelector<HTMLElement>(
        '[data-slot="navigation-region"][data-area="footer"]',
      );
    expect(region()?.getAttribute('data-state')).toBe('collapsed');

    fireEvent.click(screen.getByRole('button', { name: '模块一' }));
    expect(region()?.getAttribute('data-state')).toBe('expanded');
  });

  it('appearance.background 映射导航容器背景 data 属性', () => {
    renderRail({
      navigation: { layout: 'rail', appearance: { background: 'brand' } },
    });
    expect(
      screen.getByRole('navigation', { name: '主导航' }).getAttribute('data-background'),
    ).toBe('brand');
    cleanup();

    renderExpanded({ navigation: { appearance: { background: 'glass' } } });
    expect(
      screen.getByRole('navigation', { name: '主导航' }).getAttribute('data-background'),
    ).toBe('glass');
  });
});
