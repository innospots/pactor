// @vitest-environment jsdom
/**
 * DSL `Navigation` 测试（task 9.4 / 9.5）：
 * - 默认配置渲染、注册与 size 数据属性；
 * - activePath 选中态、onNavigate 阻止默认跳转并回传载荷；
 * - labelKey 中英文解析与缺省回退、内置文案随 locale 切换；
 * - children 完整布局、content 槽优先、空 items 不报错；
 * - 尺寸/皮肤令牌与 reduced-motion 的源码契约；
 * - 旧 `Sidebar` 类型渲染保持独立。
 */
import type { DslNode, I18nMessages } from '@pactor-app/core';
import {
  createRuntimeContext,
  DslRenderer,
  I18nContextProvider,
  registerBuiltinActions,
} from '@pactor-app/runtime';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { existsSync, readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createComponentRegistry } from '../../src/components/index.js';
import { expectEventState, renderDsl } from './helpers.js';

afterEach(cleanup);

const ITEMS = [
  {
    id: 'home',
    type: 'item',
    label: '首页',
    icon: 'home',
    route: '/',
  },
  {
    id: 'docs',
    type: 'module',
    label: '文档',
    icon: 'book',
    children: [{ id: 'guide', label: '指南', route: '/docs/guide' }],
  },
];

function navigationNode(
  props: Record<string, unknown> = {},
  children?: DslNode[],
): DslNode {
  return { type: 'Navigation', props: { items: ITEMS, ...props }, children };
}

function renderDslWithLocale(
  node: DslNode,
  locale: string,
  messages?: I18nMessages,
) {
  const context = createRuntimeContext({
    locale,
    messages,
    components: createComponentRegistry(),
  });
  registerBuiltinActions(context.actions);
  return render(
    <I18nContextProvider value={context.i18n}>
      <DslRenderer context={context} node={node} />
    </I18nContextProvider>,
  );
}

describe('DSL Navigation 默认渲染', () => {
  it('默认 Expanded / tree / md，注册类型可直接使用', () => {
    const { container } = renderDsl(
      navigationNode({ brand: { title: 'Pactor' } }),
    );
    const nav = screen.getByRole('navigation', { name: '主导航' });
    expect(nav.getAttribute('data-layout')).toBe('expanded');
    expect(nav.getAttribute('data-size')).toBe('md');
    expect(nav.getAttribute('data-state')).toBe('expanded');
    expect(container.querySelector('[data-slot="navigation-tree"]')).not.toBeNull();
    expect(screen.getByText('Pactor')).toBeTruthy();
    expect(screen.getByText('首页')).toBeTruthy();
  });

  it('size（ControlSize）映射为导航五级尺寸档位的 data-size', () => {
    const sizes = { small: 'sm', middle: 'md', large: 'lg' } as const;
    for (const [size, expected] of Object.entries(sizes)) {
      const { unmount } = renderDsl(
        navigationNode({ size: size as 'small' | 'middle' | 'large' }),
      );
      expect(
        screen.getByRole('navigation').getAttribute('data-size'),
      ).toBe(expected);
      unmount();
    }
    // 五级档位直通
    const { unmount } = renderDsl(navigationNode({ size: 'xl' }));
    expect(
      screen.getByRole('navigation').getAttribute('data-size'),
    ).toBe('xl');
    unmount();
  });

  it('未提供 items / content 时 Body 为空且不报错', () => {
    expect(() => renderDsl({ type: 'Navigation', props: {} })).not.toThrow();
    expect(document.querySelector('[data-slot="navigation-body"]')).not.toBeNull();
    expect(
      document.querySelectorAll('[data-slot="navigation-item"]'),
    ).toHaveLength(0);
  });
});

describe('DSL Navigation 选中态与导航事件', () => {
  it('activePath 推导子项选中态并展开祖先', () => {
    renderDsl(navigationNode({ activePath: '/docs/guide' }));
    const link = screen.getByRole('link', { name: '指南' });
    expect(link.getAttribute('aria-current')).toBe('page');
    expect(link.getAttribute('data-active')).toBe('');
    expect(link.getAttribute('href')).toBe('/docs/guide');
  });

  it('onNavigate 阻止默认跳转并回传 { item, route }', () => {
    const onNavigate = vi.fn();
    renderDsl(
      navigationNode({ activePath: '/docs/guide', onNavigate }),
    );
    fireEvent.click(screen.getByRole('link', { name: '指南' }));
    expect(onNavigate).toHaveBeenCalledTimes(1);
    const payload = onNavigate.mock.calls[0][0];
    expect(payload.route).toBe('/docs/guide');
    expect(payload.item.id).toBe('guide');
  });
});

describe('DSL Navigation 国际化', () => {
  it('labelKey 按 locale 解析，未命中时回退 label', () => {
    const node: DslNode = {
      type: 'Navigation',
      props: {
        items: [
          {
            id: 'home',
            label: '回退首页',
            labelKey: 'app.nav.home',
            shortLabel: '回退首',
            shortLabelKey: 'app.nav.homeShort',
            route: '/',
          },
          {
            id: 'missing',
            label: '缺省文案',
            labelKey: 'app.nav.missing',
            route: '/missing',
          },
        ],
      },
    };
    const messages: I18nMessages = {
      'zh-CN': {
        'app.nav.home': '首页',
        'app.nav.homeShort': '首',
      },
      'en-US': {
        'app.nav.home': 'Home',
        'app.nav.homeShort': 'HM',
      },
    };

    const zh = renderDslWithLocale(node, 'zh-CN', messages);
    expect(screen.getByText('首页')).toBeTruthy();
    expect(screen.getByText('缺省文案')).toBeTruthy();
    zh.unmount();

    renderDslWithLocale(node, 'en-US', messages);
    expect(screen.getByText('Home')).toBeTruthy();
    expect(screen.getByText('缺省文案')).toBeTruthy();
  });

  it('内置文案随 locale 切换（导航地标名）', () => {
    const zh = renderDslWithLocale({ type: 'Navigation', props: {} }, 'zh-CN');
    expect(screen.getByRole('navigation', { name: '主导航' })).toBeTruthy();
    zh.unmount();

    renderDslWithLocale({ type: 'Navigation', props: {} }, 'en-US');
    expect(
      screen.getByRole('navigation', { name: 'Main navigation' }),
    ).toBeTruthy();
  });
});

describe('DSL Navigation 布局状态', () => {
  it('defaultState 作为非受控初始状态，折叠控制可切换展开/收起', () => {
    renderDsl(navigationNode({ defaultState: 'collapsed' }));
    const nav = screen.getByRole('navigation');
    expect(nav.getAttribute('data-state')).toBe('collapsed');

    fireEvent.click(screen.getByRole('button', { name: '展开导航' }));
    expect(nav.getAttribute('data-state')).toBe('expanded');
    expect(
      screen.getByRole('button', { name: '收起导航' }),
    ).toBeTruthy();
  });

  it('displayState 受控：内部点击只回传请求，不自行改写状态', () => {
    const onDisplayStateChange = vi.fn();
    renderDsl(
      navigationNode({
        displayState: 'expanded',
        onDisplayStateChange,
      }),
    );
    const nav = screen.getByRole('navigation');

    fireEvent.click(screen.getByRole('button', { name: '收起导航' }));
    expect(onDisplayStateChange).toHaveBeenCalledTimes(1);
    expect(onDisplayStateChange).toHaveBeenCalledWith('collapsed');
    expect(nav.getAttribute('data-state')).toBe('expanded');
  });

  it('hidden 状态不渲染导航表面，主内容仍正常渲染', () => {
    const { container } = renderDsl(
      navigationNode({ displayState: 'hidden' }, [
        { type: 'Text', props: { text: '主内容' } },
      ]),
    );
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(
      container.querySelector('[data-slot="navigation"]'),
    ).toBeNull();
    expect(screen.getByText('主内容')).toBeTruthy();
  });

  it('DSL state 驱动 displayState，折叠事件经 setState 写回并更新导航', async () => {
    const node: DslNode = {
      type: 'Navigation',
      props: {
        items: ITEMS,
        displayState: '${state.displayState}',
      },
      events: {
        onDisplayStateChange: {
          action: 'setState',
          params: { displayState: '${event}' },
        },
      },
    };
    const { context } = renderDsl(node, {
      state: { displayState: 'expanded' },
    });
    const nav = screen.getByRole('navigation');
    expect(nav.getAttribute('data-state')).toBe('expanded');

    fireEvent.click(screen.getByRole('button', { name: '收起导航' }));
    await expectEventState(context, 'displayState', 'collapsed');
    await vi.waitFor(() => {
      expect(nav.getAttribute('data-state')).toBe('collapsed');
    });
  });
});

describe('DSL Navigation 布局分支', () => {
  it('提供 children 时渲染导航 + 主内容完整布局', () => {
    const { container } = renderDsl(
      navigationNode({}, [{ type: 'Text', props: { text: '主内容' } }]),
    );
    expect(
      container.querySelector('[data-slot="navigation-shell"]'),
    ).not.toBeNull();
    expect(
      container.querySelector('[data-slot="navigation-main"]')?.textContent,
    ).toContain('主内容');
    expect(screen.getByRole('navigation')).toBeTruthy();
  });

  it('content 槽优先于 items 渲染 Body', () => {
    renderDsl(
      navigationNode({
        content: { type: 'Text', props: { text: '自定义 Body' } },
      }),
    );
    expect(screen.getByText('自定义 Body')).toBeTruthy();
    expect(screen.queryByText('首页')).toBeNull();
  });

  it('旧 Sidebar 类型仍按原契约渲染', () => {
    const { container } = renderDsl({
      type: 'Sidebar',
      props: {},
      children: [{ type: 'Text', props: { text: '主区' } }],
    });
    expect(container.querySelector('[data-slot="sidebar"]')).not.toBeNull();
    expect(container.querySelector('[data-slot="navigation"]')).toBeNull();
  });
});

describe('DSL Navigation 底栏账户菜单', () => {
  const USER_MENU = {
    user: { name: '林知远', email: 'lin@example.com', plan: 'Pro' },
    status: 'available',
    items: [
      { label: '个人资料', value: 'profile', icon: 'user' },
      { label: '设置', value: 'settings', icon: 'settings' },
    ],
  };

  it('userMenu 渲染在 Footer 固定区并位于 footer 槽之后（贴底）', () => {
    const { container } = renderDsl(
      navigationNode({
        footer: { type: 'Text', props: { text: 'v1.0.0' } },
        userMenu: USER_MENU,
      }),
    );

    const footer = container.querySelector('[data-slot="navigation-footer"]');
    expect(footer).not.toBeNull();
    expect(footer!.textContent).toContain('v1.0.0');

    const userMenu = footer!.querySelector('[data-slot="user-menu"]');
    expect(userMenu).not.toBeNull();
    expect(userMenu!.getAttribute('data-variant')).toBe('sidebar');

    // footer 槽在前，账户菜单在后：头像始终贴底
    const children = [...footer!.children];
    const textIndex = children.findIndex((node) =>
      node.textContent?.includes('v1.0.0'),
    );
    expect(children.indexOf(userMenu as Element)).toBeGreaterThan(textIndex);
  });

  it('未配置 userMenu 时底栏不渲染账户菜单', () => {
    const { container } = renderDsl(
      navigationNode({ footer: { type: 'Text', props: { text: 'v1.0.0' } } }),
    );
    expect(
      container.querySelector('[data-slot="navigation-footer"] [data-slot="user-menu"]'),
    ).toBeNull();
  });

  it('收起态切换 data-collapsible=icon，供 UserMenu 收成头像圆钮', () => {
    const { container } = renderDsl(navigationNode({ userMenu: USER_MENU }));
    const nav = screen.getByRole('navigation');
    expect(nav.getAttribute('data-collapsible')).toBeNull();
    expect(
      container.querySelector('[data-slot="navigation-footer"] [data-slot="user-menu"]'),
    ).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: '收起导航' }));
    expect(nav.getAttribute('data-collapsible')).toBe('icon');
  });

  it('Rail 布局固定为 icon 形态，底栏仍渲染账户菜单', () => {
    const { container } = renderDsl(
      navigationNode({
        navigation: { layout: 'rail' },
        userMenu: USER_MENU,
      }),
    );
    const nav = screen.getByRole('navigation');
    expect(nav.getAttribute('data-layout')).toBe('rail');
    expect(nav.getAttribute('data-collapsible')).toBe('icon');
    expect(
      container.querySelector('[data-slot="navigation-footer"] [data-slot="user-menu"]'),
    ).not.toBeNull();
  });

  it('展开态账户面板向上展开（data-side=top）', async () => {
    renderDsl(navigationNode({ userMenu: USER_MENU }));

    fireEvent.click(screen.getByRole('button', { name: /账户菜单/ }));
    await screen.findByRole('menuitem', { name: '个人资料' });
    expect(
      document
        .querySelector('[data-slot="user-menu-panel"]')
        ?.closest('[data-side]')
        ?.getAttribute('data-side'),
    ).toBe('top');
  });

  it('Rail 布局账户面板在导航右侧展开（data-side=right）', async () => {
    renderDsl(
      navigationNode({
        navigation: { layout: 'rail' },
        userMenu: USER_MENU,
      }),
    );

    fireEvent.click(screen.getByRole('button', { name: /账户菜单/ }));
    await screen.findByRole('menuitem', { name: '个人资料' });
    expect(
      document
        .querySelector('[data-slot="user-menu-panel"]')
        ?.closest('[data-side]')
        ?.getAttribute('data-side'),
    ).toBe('right');
  });

  it('收起态账户面板在导航右侧展开（data-side=right）', async () => {
    renderDsl(navigationNode({ userMenu: USER_MENU }));

    fireEvent.click(screen.getByRole('button', { name: '收起导航' }));
    fireEvent.click(screen.getByRole('button', { name: /账户菜单/ }));
    await screen.findByRole('menuitem', { name: '个人资料' });
    expect(
      document
        .querySelector('[data-slot="user-menu-panel"]')
        ?.closest('[data-side]')
        ?.getAttribute('data-side'),
    ).toBe('right');
  });

  it('账户入口与退出登录经 events 回传（onUserMenuSelect / onUserMenuSignOut）', async () => {
    const { context } = renderDsl({
      type: 'Navigation',
      props: { items: ITEMS, userMenu: USER_MENU },
      events: {
        onUserMenuSelect: {
          action: 'setState',
          params: { selected: '${event}' },
        },
        onUserMenuSignOut: {
          action: 'setState',
          params: { signedOut: true },
        },
      },
    });

    fireEvent.click(screen.getByRole('button', { name: /账户菜单/ }));
    expect(screen.getByText('lin@example.com')).toBeTruthy();
    fireEvent.click(screen.getByRole('menuitem', { name: '个人资料' }));
    await expectEventState(context, 'selected', 'profile');

    fireEvent.click(screen.getByRole('button', { name: /账户菜单/ }));
    fireEvent.click(screen.getByRole('menuitem', { name: '退出登录' }));
    await expectEventState(context, 'signedOut', true);
  });
});

describe('DSL Navigation 尺寸 / 皮肤 / 动效契约', () => {
  it('尺寸档位只控制宽度，密度由 data-density 独立控制并匹配设计规范', () => {
    const css = readStyles();
    // 尺寸档位（五级，对齐设计规范 §08）：面板 192–304，图标条 48–80
    expect(css).toContain('--navigation-width-md: 15rem;');
    expect(css).toContain('--navigation-rail-width-md: 4rem;');
    expect(css).toContain("[data-slot='navigation'][data-size='xs']");
    expect(css).toContain("--navigation-panel-width: var(--navigation-width-xs);");
    expect(css).toContain("--navigation-panel-width: var(--navigation-width-xl);");
    // 图文上下 / 纯文字与图文左右分列取宽
    expect(css).toContain('--navigation-rail-width-vertical-md: 5rem;');
    expect(css).toContain('--navigation-rail-width-horizontal-md: 9rem;');
    expect(css).toContain("[data-rail-direction='horizontal']");
    // 密度：normal 40px、compact 32px、comfortable 48px 行高
    expect(css).toContain('--navigation-row-height: 2.5rem;');
    expect(css).toContain("[data-slot='navigation'][data-density='compact']");
    expect(css).toContain('--navigation-row-height: 2rem;');
    expect(css).toContain(
      "[data-slot='navigation'][data-density='comfortable']",
    );
    expect(css).toContain('--navigation-row-height: 3rem;');
    expect(css).toContain('--navigation-font-size: 0.875rem;');
  });

  it('--navigation-* 令牌默认回退语义令牌，并可在根节点覆盖', () => {
    const css = readStyles();
    expect(css).toContain('--navigation-background: var(--sidebar);');
    expect(css).toContain('--navigation-foreground: var(--sidebar-foreground);');
    expect(css).toContain('--navigation-border: var(--sidebar-border);');
    expect(css).toContain(
      '--navigation-item-active-indicator: var(--sidebar-primary);',
    );

    renderDsl(
      navigationNode({
        style: { '--navigation-background': 'rgb(1, 2, 3)' },
      }),
    );
    const nav = screen.getByRole('navigation');
    expect(
      (nav as HTMLElement).style.getPropertyValue('--navigation-background'),
    ).toBe('rgb(1, 2, 3)');
  });

  it('reduced-motion 基线作用于导航 slot', () => {
    const css = readStyles();
    const start = css.indexOf('@media (prefers-reduced-motion: reduce)');
    const end = css.indexOf('\n}', start);
    const block = css.slice(start, end + 2);
    expect(block).toContain('[data-slot]');
    expect(block).toContain('transition-duration: 0.001ms !important');
  });
});

/** 读取源码 styles.css（兼容包内 / 仓库根两种 cwd） */
function readStyles(): string {
  const candidates = ['src/styles.css', 'packages/ui/src/styles.css'];
  const file = candidates.find((candidate) => existsSync(candidate));
  if (file === undefined) {
    throw new Error('styles.css not found');
  }
  return readFileSync(file, 'utf8');
}
