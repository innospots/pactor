// @vitest-environment jsdom
/**
 * NavigationProvider 单测（task 3.5）：点击开闭浮层、触发项高亮、
 * 导航版本自增、受控状态不被内部改写、activePath 同步、持久化与焦点回归。
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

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
  { id: 'm2', type: 'module', label: '模块二', route: '/x' },
];

function Probe() {
  const nav = useNavigation();
  return (
    <div>
      <span data-testid="state">{nav.displayState}</span>
      <span data-testid="active-module">{nav.activeModuleId ?? 'none'}</span>
      <span data-testid="active-menu">{nav.activeMenuId ?? 'none'}</span>
      <span data-testid="highlighted">
        {nav.highlightedModuleId ?? 'none'}
      </span>
      <span data-testid="overlay">{nav.overlayState}</span>
      <span data-testid="overlay-module">{nav.overlayModuleId ?? 'none'}</span>
      <span data-testid="version">{nav.navigationVersion}</span>
      <span data-testid="expanded">
        {[...nav.expandedNodeIds].sort().join(',')}
      </span>
      <span data-testid="items">
        {nav.items.map((item) => item.id).join(',')}
      </span>
      <button
        onClick={(event) => nav.actions.navigate(event, ITEMS[0]!, '/a/b')}
      >
        navigate
      </button>
      <button onClick={() => nav.actions.toggleDisplayState()}>toggle</button>
      <button onClick={() => nav.actions.setDisplayState('hidden')}>hide</button>
      <button onClick={() => nav.actions.openOverlay('secondary', 'm1')}>
        open
      </button>
      <button onClick={() => nav.actions.closeOverlay()}>close</button>
      <button
        onClick={() => nav.actions.closeOverlay({ restoreFocus: true })}
      >
        close-restore
      </button>
      <button
        data-testid="trigger"
        ref={(element) => nav.actions.registerTrigger('m1', element)}
      >
        trigger
      </button>
    </div>
  );
}

interface RenderOptions {
  items?: NavigationItem[];
  navigation?: NavigationConfig;
  activePath?: string;
  displayState?: 'expanded' | 'collapsed' | 'hidden';
  defaultState?: 'expanded' | 'collapsed' | 'hidden';
  onDisplayStateChange?: (state: 'expanded' | 'collapsed' | 'hidden') => void;
  permissions?: readonly string[];
  remember?: boolean;
  persistKey?: string;
}

function renderProvider(options: RenderOptions = {}) {
  const {
    items = ITEMS,
    navigation,
    activePath,
    displayState,
    defaultState,
    onDisplayStateChange,
    permissions,
    remember = false,
    persistKey,
  } = options;
  const config: NavigationConfig | undefined =
    navigation ??
    (remember
      ? { expanded: { collapse: { remember, persistKey } } }
      : undefined);

  const result = render(
    <NavigationProvider
      items={items}
      navigation={config}
      activePath={activePath}
      displayState={displayState}
      defaultState={defaultState}
      onDisplayStateChange={onDisplayStateChange}
      permissions={permissions}
    >
      <Probe />
    </NavigationProvider>,
  );
  return result;
}

function text(testId: string): string {
  return screen.getByTestId(testId).textContent ?? '';
}

describe('NavigationProvider', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it('点击打开浮层并高亮触发模块，关闭后清空高亮', () => {
    window.localStorage.clear();
    renderProvider();

    fireEvent.click(screen.getByText('open'));
    expect(text('overlay')).toBe('secondary');
    expect(text('overlay-module')).toBe('m1');
    expect(text('highlighted')).toBe('m1');
    expect(text('active-menu')).toBe('none');

    fireEvent.click(screen.getByText('close'));
    expect(text('overlay')).toBe('closed');
    expect(text('highlighted')).toBe('none');
  });

  it('导航成功后 navigationVersion 自增并按 closeOnSelect 关闭浮层', () => {
    window.localStorage.clear();
    renderProvider();
    fireEvent.click(screen.getByText('open'));

    fireEvent.click(screen.getByText('navigate'));
    expect(text('version')).toBe('1');
    expect(text('overlay')).toBe('closed');
    expect(text('highlighted')).toBe('none');

    fireEvent.click(screen.getByText('navigate'));
    expect(text('version')).toBe('2');
  });

  it('closeOnSelect:false 时导航保留浮层', () => {
    window.localStorage.clear();
    renderProvider({
      navigation: { interaction: { closeOnSelect: false } },
    });
    fireEvent.click(screen.getByText('open'));

    fireEvent.click(screen.getByText('navigate'));
    expect(text('version')).toBe('1');
    expect(text('overlay')).toBe('secondary');
    expect(text('highlighted')).toBe('m1');
  });

  it('受控 displayState 不被内部改写，只回调 onDisplayStateChange', () => {
    const onChange = vi.fn();
    renderProvider({
      displayState: 'collapsed',
      onDisplayStateChange: onChange,
    });

    expect(text('state')).toBe('collapsed');

    fireEvent.click(screen.getByText('toggle'));
    expect(onChange).toHaveBeenCalledWith('expanded');
    expect(text('state')).toBe('collapsed');

    fireEvent.click(screen.getByText('hide'));
    expect(onChange).toHaveBeenLastCalledWith('hidden');
    expect(text('state')).toBe('collapsed');
    expect(window.localStorage.getItem('pactor.navigation:default')).toBeNull();
  });

  it('非受控状态切换与持久化：remember 时写入并在重挂载后恢复', () => {
    const first = renderProvider({ remember: true, persistKey: 'admin' });

    fireEvent.click(screen.getByText('toggle'));
    expect(text('state')).toBe('collapsed');
    expect(window.localStorage.getItem('pactor.navigation:admin')).toBe(
      'collapsed',
    );

    first.unmount();
    renderProvider({ remember: true, persistKey: 'admin' });
    expect(text('state')).toBe('collapsed');
  });

  it('config collapse.defaultState 作为初始状态；prop defaultState 优先', () => {
    renderProvider({
      navigation: { expanded: { collapse: { defaultState: 'collapsed' } } },
    });
    expect(text('state')).toBe('collapsed');
    cleanup();

    renderProvider({
      navigation: { expanded: { collapse: { defaultState: 'collapsed' } } },
      defaultState: 'expanded',
    });
    expect(text('state')).toBe('expanded');
  });

  it('collapse.target=hidden 时 toggle 在展开与隐藏之间切换', () => {
    renderProvider({
      navigation: { expanded: { collapse: { target: 'hidden' } } },
    });
    fireEvent.click(screen.getByText('toggle'));
    expect(text('state')).toBe('hidden');
    fireEvent.click(screen.getByText('toggle'));
    expect(text('state')).toBe('expanded');
  });

  it('remember 时节点展开集合持久化并在重挂载后恢复', () => {
    const first = renderProvider({
      remember: true,
      persistKey: 'nodes',
      activePath: '/a/b',
    });
    expect(text('expanded')).toBe('m1');
    expect(
      window.localStorage.getItem('pactor.navigation:nodes:nodes'),
    ).toBe('["m1"]');
    first.unmount();

    // 无 activePath 时默认展开为空，持久化集合优先恢复
    renderProvider({ remember: true, persistKey: 'nodes' });
    expect(text('expanded')).toBe('m1');
  });

  it('permissions 过滤未授权菜单项（含子孙）', () => {
    renderProvider({
      items: [
        { id: 'a', label: 'A', route: '/a', permission: 'perm.a' },
        {
          id: 'b',
          type: 'module',
          label: 'B',
          children: [
            { id: 'b1', label: 'B1', route: '/b/1' },
            { id: 'b2', label: 'B2', route: '/b/2', permission: 'perm.b2' },
          ],
        },
      ],
      permissions: [],
    });
    expect(text('items')).toBe('b');
  });

  it('remember:false 不写 localStorage', () => {
    renderProvider();
    fireEvent.click(screen.getByText('hide'));
    expect(text('state')).toBe('hidden');
    expect(window.localStorage.getItem('pactor.navigation:default')).toBeNull();
  });

  it('按 activePath 推导 active 并默认展开祖先', () => {
    renderProvider({ activePath: '/a/b' });

    expect(text('active-module')).toBe('m1');
    expect(text('active-menu')).toBe('c1');
    expect(text('expanded')).toBe('m1');
  });

  it('activePath 变化时关闭浮层并展开新的 active 路径', () => {
    const { rerender } = render(
      <NavigationProvider items={ITEMS} activePath="/a/b">
        <Probe />
      </NavigationProvider>,
    );
    fireEvent.click(screen.getByText('open'));
    expect(text('overlay')).toBe('secondary');

    rerender(
      <NavigationProvider items={ITEMS} activePath="/x">
        <Probe />
      </NavigationProvider>,
    );
    expect(text('overlay')).toBe('closed');
    expect(text('active-menu')).toBe('m2');
  });

  it('closeOverlay({ restoreFocus }) 把焦点还给触发项', () => {
    renderProvider();
    const trigger = screen.getByTestId('trigger');

    fireEvent.click(screen.getByText('open'));
    trigger.focus();
    expect(document.activeElement).toBe(trigger);

    fireEvent.click(screen.getByText('close-restore'));
    expect(text('overlay')).toBe('closed');
    expect(document.activeElement).toBe(trigger);
  });

  it('切换布局状态会关闭浮层', () => {
    renderProvider();
    fireEvent.click(screen.getByText('open'));
    expect(text('overlay')).toBe('secondary');

    fireEvent.click(screen.getByText('toggle'));
    expect(text('overlay')).toBe('closed');
    expect(text('state')).toBe('collapsed');
  });

  it('useNavigation 在 Provider 外抛出明确错误', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Probe />)).toThrow('useNavigation');
    error.mockRestore();
  });
});
