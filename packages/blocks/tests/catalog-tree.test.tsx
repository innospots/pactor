// @vitest-environment jsdom
import { createI18nContext } from '@pactor-app/core';
import { I18nContextProvider } from '@pactor-app/runtime';
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';

import {
  CatalogTree,
  filterCatalogTree,
  mapCatalogNodes,
} from '../src/components/CatalogTree/index.js';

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
    displayName: { 'zh-CN': '系统管理', 'en-US': 'System' },
    children: [
      {
        resourceKey: 'page:users',
        displayName: { 'zh-CN': '用户管理', 'en-US': 'Users' },
      },
    ],
  },
];

describe('CatalogTree', () => {
  it('catalog 节点映射为 Tree 节点：缺失资源键的节点被跳过', () => {
    const nodes = mapCatalogNodes(
      [...catalog, { displayName: { 'zh-CN': '无资源键' } }],
      'zh-CN',
      'zh-CN',
    );
    expect(nodes).toHaveLength(1);
    expect(nodes[0].key).toBe('mod:system');
    expect(nodes[0].title).toBe('系统管理');
    expect(nodes[0].children?.[0].title).toBe('用户管理');
  });

  it('显示名缺失时回退资源键', () => {
    const nodes = mapCatalogNodes([{ resourceKey: 'page:raw' }], 'zh-CN', 'zh-CN');
    expect(nodes[0].title).toBe('page:raw');
  });

  it('搜索命中后代时保留祖先链', () => {
    const nodes = mapCatalogNodes(catalog, 'zh-CN', 'zh-CN');
    const filtered = filterCatalogTree(nodes, '用户');
    expect(filtered).toHaveLength(1);
    expect(filtered[0].children?.[0].key).toBe('page:users');
    expect(filterCatalogTree(nodes, '不存在')).toHaveLength(0);
  });

  it('支持裸数组 / { children } / { data } 三种下发形态', () => {
    expect(mapCatalogNodes(catalog, 'zh-CN', 'zh-CN')).toHaveLength(1);
    const { container: withChildren } = render(
      <CatalogTree treeData={{ children: catalog }} />,
    );
    expect(withChildren.textContent).toContain('系统管理');
    const { container: withData } = render(<CatalogTree treeData={{ data: catalog }} />);
    expect(withData.textContent).toContain('系统管理');
  });

  it('空目录展示内置中文文案，en-US 下展示英文文案', () => {
    render(<CatalogTree treeData={[]} />);
    expect(
      screen.getByText('暂无资源目录；如果刚安装插件，请尝试同步目录。'),
    ).toBeTruthy();
    cleanup();
    render(withLocale('en-US', <CatalogTree treeData={[]} />));
    expect(
      screen.getByText(
        'No catalog resources. If you just installed a plugin, try syncing the catalog.',
      ),
    ).toBeTruthy();
  });

  it('emptyText 可覆盖内置文案', () => {
    render(<CatalogTree treeData={null} emptyText="没有目录" />);
    expect(screen.getByText('没有目录')).toBeTruthy();
  });
});
