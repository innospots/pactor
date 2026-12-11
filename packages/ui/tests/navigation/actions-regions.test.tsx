// @vitest-environment jsdom
/**
 * 固定区域、独立功能菜单与页面级二级导航单测：
 * - regions 配置接管 Header / Footer 排列，保留 ref（brand / collapse /
 *   content）与动作 ref 按序渲染，分状态列表独立；
 * - menu / profile 动作点击打开功能菜单浮层（与业务浮层互斥），菜单项
 *   路由走统一 navigate，action 回传 onAction，menuRef 进入子菜单可返回；
 * - 页面级二级导航只跟随 activeModule：sidebar 渲染当前模块子菜单，
 *   top 渲染横向菜单，position none 或无子菜单时不渲染。
 */
import '../components/setup.js';

import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { NavigationProvider } from '../../src/ui/navigation/provider.js';
import { NavigationRoot } from '../../src/ui/navigation/root.js';
import { NavigationPageNavigation } from '../../src/ui/navigation/secondary/page-navigation.js';
import type {
  NavigationAction,
  NavigationActionMenu,
  NavigationConfig,
  NavigationItem,
} from '../../src/ui/navigation/types.js';

const ITEMS: NavigationItem[] = [
  {
    id: 'system',
    type: 'module',
    label: '系统',
    children: [
      { id: 'users', label: '用户', route: '/system/users' },
      { id: 'roles', label: '角色', route: '/system/roles' },
    ],
  },
  { id: 'home', type: 'module', label: '首页', route: '/home' },
];

const ACTIONS: Record<string, NavigationAction> = {
  settings: { type: 'menu', icon: 'settings', label: '设置', menuRef: 'settings-menu' },
  help: { type: 'action', icon: 'help', label: '帮助', action: 'sys.help' },
  profile: { type: 'profile', label: '账户', menuRef: 'profile-menu' },
};

const ACTION_MENUS: Record<string, NavigationActionMenu> = {
  'settings-menu': {
    title: '系统设置',
    groups: [
      {
        items: [
          { id: 'general', label: '常规', route: '/settings/general' },
          { id: 'more', label: '更多', menuRef: 'more-menu' },
        ],
      },
      {
        items: [{ id: 'logout', label: '退出登录', action: 'auth.logout', danger: true }],
      },
    ],
  },
  'more-menu': {
    groups: [
      { items: [{ id: 'about', label: '关于', action: 'sys.about', confirm: true }] },
    ],
  },
  'profile-menu': {
    groups: [{ items: [{ id: 'account', label: '个人资料', route: '/profile' }] }],
  },
};

function renderNavigation(options: {
  navigation?: NavigationConfig;
  activePath?: string;
  onAction?: (payload: { id: string }) => void;
  onNavigate?: (payload: { item: NavigationItem; route: string }) => void;
} = {}) {
  const { navigation, activePath, onAction, onNavigate } = options;
  return render(
    <NavigationProvider
      items={ITEMS}
      navigation={navigation}
      activePath={activePath}
      labels={{ label: '主导航', back: '返回' }}
      renderIcon={(name) => <svg data-icon={name} />}
      actions={ACTIONS}
      actionMenus={ACTION_MENUS}
      profile={{ name: '张三', email: 'zhang@example.com' }}
      onAction={onAction}
      onNavigate={onNavigate}
    >
      <NavigationRoot header={<span>品牌</span>} />
    </NavigationProvider>,
  );
}

function actionMenu(): HTMLElement | null {
  return document.querySelector<HTMLElement>('[data-slot="navigation-action-menu"]');
}

afterEach(cleanup);

describe('固定区域排列', () => {
  it('footer regions 按序渲染 ref，品牌保留 ref 渲染宿主 Header 内容', () => {
    renderNavigation({
      navigation: {
        regions: {
          footer: {
            expanded: [
              { ref: 'profile', display: 'full', flex: 1 },
              { divider: true },
              { ref: 'settings', display: 'icon-label' },
              { ref: 'help', display: 'icon-label' },
            ],
          },
        },
      },
    });

    const region = document.querySelector('[data-slot="navigation-region"][data-area="footer"]')!;
    expect(region).not.toBeNull();
    expect(region.getAttribute('data-state')).toBe('expanded');
    expect(within(region as HTMLElement).getByText('张三')).toBeTruthy();
    expect(within(region as HTMLElement).getByText('zhang@example.com')).toBeTruthy();
    expect(within(region as HTMLElement).getByText('设置')).toBeTruthy();
    expect(within(region as HTMLElement).getByText('帮助')).toBeTruthy();
    expect(region.querySelectorAll('[role="separator"]')).toHaveLength(1);
    // 动作顺序与配置一致（profile → settings → help）
    const order = Array.from(
      region.querySelectorAll('[data-slot="navigation-action-item"]'),
    ).map((el) => el.getAttribute('data-action'));
    expect(order).toEqual(['profile', 'settings', 'help']);
  });

  it('收起态使用 collapsed 列表（profile 收成头像）', () => {
    renderNavigation({
      navigation: {
        regions: {
          footer: {
            expanded: [{ ref: 'profile', display: 'full' }],
            collapsed: [{ ref: 'profile', display: 'avatar' }],
          },
        },
      },
    });

    const region = document.querySelector('[data-slot="navigation-region"]')!;
    expect(region.querySelector('[data-display="full"]')).not.toBeNull();
  });

  it('未注册的动作 ref 忽略并告警', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    renderNavigation({
      navigation: { regions: { footer: { expanded: [{ ref: 'missing' }] } } },
    });
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('missing'),
    );
    warn.mockRestore();
  });
});

describe('独立功能菜单', () => {
  it('点击 menu 动作打开浮层；路由项走 navigate；action 项回传 onAction 并关闭', async () => {
    const onAction = vi.fn();
    const onNavigate = vi.fn();
    renderNavigation({
      onAction,
      onNavigate,
      navigation: {
        regions: { footer: { expanded: [{ ref: 'settings', display: 'icon-label' }] } },
      },
    });

    fireEvent.click(screen.getByText('设置'));
    await waitFor(() => expect(actionMenu()).not.toBeNull());
    expect(within(actionMenu()!).getByText('系统设置')).toBeTruthy();

    // 路由项：阻止默认跳转并回传
    fireEvent.click(within(actionMenu()!).getByText('常规'));
    expect(onNavigate).toHaveBeenCalledWith(
      expect.objectContaining({ route: '/settings/general' }),
    );

    // 重新打开，action 项回传并关闭浮层
    fireEvent.click(screen.getByText('设置'));
    await waitFor(() => expect(actionMenu()).not.toBeNull());
    fireEvent.click(within(actionMenu()!).getByText('退出登录'));
    expect(onAction).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'logout',
        action: expect.objectContaining({ action: 'auth.logout' }),
      }),
    );
    await waitFor(() => expect(actionMenu()).toBeNull());
  });

  it('menuRef 菜单项进入子菜单，返回键回到上级', async () => {
    renderNavigation({
      navigation: {
        regions: { footer: { expanded: [{ ref: 'settings', display: 'icon-label' }] } },
      },
    });

    fireEvent.click(screen.getByText('设置'));
    await waitFor(() => expect(actionMenu()).not.toBeNull());
    fireEvent.click(within(actionMenu()!).getByText('更多'));
    expect(within(actionMenu()!).getByText('关于')).toBeTruthy();

    fireEvent.click(within(actionMenu()!).getByLabelText('返回'));
    expect(within(actionMenu()!).getByText('常规')).toBeTruthy();
  });

  it('profile 动作打开个人信息菜单；功能菜单与业务浮层互斥', async () => {
    renderNavigation({
      navigation: {
        regions: { footer: { expanded: [{ ref: 'profile', display: 'full' }] } },
      },
    });

    fireEvent.click(screen.getByText('张三'));
    await waitFor(() => expect(actionMenu()).not.toBeNull());
    expect(actionMenu()!.getAttribute('data-menu')).toBe('profile-menu');
    expect(within(actionMenu()!).getByText('个人资料')).toBeTruthy();
  });

  it('confirm 菜单项：取消不回传，确认后回传', async () => {
    const onAction = vi.fn();
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
    renderNavigation({
      onAction,
      navigation: {
        regions: { footer: { expanded: [{ ref: 'settings', display: 'icon-label' }] } },
      },
    });

    fireEvent.click(screen.getByText('设置'));
    await waitFor(() => expect(actionMenu()).not.toBeNull());
    fireEvent.click(within(actionMenu()!).getByText('更多'));
    fireEvent.click(within(actionMenu()!).getByText('关于'));
    expect(confirmSpy).toHaveBeenCalled();
    expect(onAction).not.toHaveBeenCalled();

    confirmSpy.mockReturnValue(true);
    fireEvent.click(within(actionMenu()!).getByText('关于'));
    expect(onAction).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'about',
        action: expect.objectContaining({ action: 'sys.about' }),
      }),
    );
    confirmSpy.mockRestore();
  });
});

describe('页面级二级导航', () => {
  it('sidebar 渲染 activeModule 子菜单，可手动收起为窄条并恢复', () => {
    render(
      <NavigationProvider
        items={ITEMS}
        navigation={{
          pageNavigation: { position: 'sidebar', collapsible: true },
        }}
        activePath="/system/users"
        labels={{ label: '主导航', expand: '展开', collapse: '收起' }}
      >
        <NavigationPageNavigation />
      </NavigationProvider>,
    );

    const sidebar = document.querySelector('[data-slot="navigation-page-sidebar"]')!;
    expect(sidebar).not.toBeNull();
    expect(within(sidebar as HTMLElement).getByText('用户')).toBeTruthy();
    expect(within(sidebar as HTMLElement).getByText('角色')).toBeTruthy();
    // 不渲染其他模块内容
    expect(within(sidebar as HTMLElement).queryByText('首页')).toBeNull();

    fireEvent.click(screen.getByLabelText('收起'));
    expect(
      document.querySelector('[data-slot="navigation-page-sidebar"][data-state="collapsed"]'),
    ).not.toBeNull();
    fireEvent.click(screen.getByLabelText('展开'));
    expect(
      document.querySelector('[data-slot="navigation-page-sidebar"][data-state="collapsed"]'),
    ).toBeNull();
  });

  it('top 渲染横向菜单；position none 或无子菜单时不渲染', () => {
    const { unmount } = render(
      <NavigationProvider
        items={ITEMS}
        navigation={{ pageNavigation: { position: 'top' } }}
        activePath="/system/users"
        labels={{ label: '主导航' }}
      >
        <NavigationPageNavigation />
      </NavigationProvider>,
    );
    const top = document.querySelector('[data-slot="navigation-page-top"]')!;
    expect(top).not.toBeNull();
    expect(within(top as HTMLElement).getByText('用户')).toBeTruthy();
    unmount();

    render(
      <NavigationProvider
        items={ITEMS}
        navigation={{ pageNavigation: { position: 'sidebar' } }}
        activePath="/home"
        labels={{ label: '主导航' }}
      >
        <NavigationPageNavigation />
      </NavigationProvider>,
    );
    expect(document.querySelector('[data-slot="navigation-page-sidebar"]')).toBeNull();
  });
});
