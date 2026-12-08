// @vitest-environment jsdom
import { createI18nContext } from '@pactor-app/core';
import { I18nContextProvider } from '@pactor-app/runtime';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  PermissionGrantPanel,
  updateGrantSelection,
} from '../src/components/PermissionGrantPanel/index.js';

afterEach(cleanup);

function withLocale(locale: string, children: ReactNode): ReactNode {
  return (
    <I18nContextProvider value={createI18nContext({ locale, messages: {} })}>
      {children}
    </I18nContextProvider>
  );
}

const catalog = [
  {
    resourceKey: 'mod:system',
    resourceType: 'MODULE',
    displayName: { 'zh-CN': '系统管理', 'en-US': 'System' },
    grants: {
      viewGroups: [
        {
          group: 'pages',
          displayName: { 'zh-CN': '页面访问', 'en-US': 'Page access' },
          items: [
            {
              resourceKey: 'page:users',
              displayName: { 'zh-CN': '用户管理', 'en-US': 'Users' },
              description: { 'zh-CN': '维护平台用户', 'en-US': 'Manage users' },
            },
            { resourceKey: 'page:roles', displayName: { 'zh-CN': '角色管理' } },
          ],
        },
      ],
      operationGroups: [
        {
          group: 'ops',
          items: [{ resourceKey: 'op:delete', grantName: '删除' }],
        },
      ],
    },
    children: [
      { resourceKey: 'menu:users', resourceType: 'MENU', displayName: { 'zh-CN': '用户管理' } },
      { resourceKey: 'page:users', resourceType: 'PAGE', displayName: { 'zh-CN': '用户管理' } },
    ],
  },
];

describe('updateGrantSelection', () => {
  it('勾选追加、取消移除，重复勾选不追加', () => {
    const once = updateGrantSelection([], 'a', true);
    expect(once).toEqual([{ resourceKey: 'a' }]);
    expect(updateGrantSelection(once, 'a', true)).toEqual([{ resourceKey: 'a' }]);
    expect(updateGrantSelection(once, 'a', false)).toEqual([]);
  });
});

describe('PermissionGrantPanel', () => {
  it('MENU 选中时向上定位所属 MODULE 并展示中英文案', () => {
    render(<PermissionGrantPanel catalog={catalog} selectedResourceKey="menu:users" />);
    expect(screen.getAllByText('系统管理').length).toBeGreaterThan(0);
    expect(screen.getByText('查看权限')).toBeTruthy();
    expect(screen.getByText('操作权限')).toBeTruthy();
    expect(screen.getByText('已从菜单“用户管理”定位到所属模块')).toBeTruthy();
  });

  it('未选中资源时展示引导文案', () => {
    render(<PermissionGrantPanel catalog={catalog} />);
    expect(
      screen.getByText('在左侧选择页面或模块，以查看和配置访问与操作权限。'),
    ).toBeTruthy();
  });

  it('选中节点无可配置模块时展示空态', () => {
    render(
      <PermissionGrantPanel
        catalog={[{ resourceKey: 'menu:orphan', resourceType: 'MENU' }]}
        selectedResourceKey="menu:orphan"
      />,
    );
    expect(screen.getByText('所选节点没有可配置的权限模块。')).toBeTruthy();
  });

  it('当前选中页面在授权项上展示「当前页面」标记', () => {
    render(<PermissionGrantPanel catalog={catalog} selectedResourceKey="page:users" />);
    expect(screen.getByText('当前页面')).toBeTruthy();
  });

  it('勾选授权项经 onChange 传出完整授权列表', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <PermissionGrantPanel
        catalog={catalog}
        selectedResourceKey="menu:users"
        grants={[]}
        onChange={onChange}
      />,
    );
    const checkbox = screen.getAllByRole('checkbox')[0];
    await user.click(checkbox);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0].grants).toEqual([{ resourceKey: 'page:users' }]);
    expect(onChange.mock.calls[0][0].dirty).toBe(true);
  });

  it('en-US 下展示英文文案', () => {
    render(
      withLocale(
        'en-US',
        <PermissionGrantPanel catalog={catalog} selectedResourceKey="menu:users" />,
      ),
    );
    expect(screen.getByText('View permissions')).toBeTruthy();
    expect(screen.getByText('Operation permissions')).toBeTruthy();
  });
});
