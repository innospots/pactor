import { describe, expect, it } from 'vitest';

import {
  filterCatalogTree,
  mapCatalogNodes,
  updateGrantSelection,
} from '../packages/blocks/src/index.ts';

/**
 * catalog → Tree 映射与授权勾选的基础契约。
 * 组件已上移到 @pactor-app/blocks（standalone starter 只做注册），
 * 这里直接对包源码做约定测试，避免依赖构建产物。
 */
describe('starter permission catalog', () => {
  const source = [
    {
      resourceKey: 'system',
      displayName: { 'zh-CN': '系统管理', 'en-US': 'System' },
      children: [
        { resourceKey: 'users', displayName: { 'zh-CN': '用户', 'en-US': 'Users' } },
        { resourceKey: 'roles', displayName: { 'zh-CN': '角色', 'en-US': 'Roles' } },
      ],
    },
  ];

  it('localizes catalog nodes and filters without retaining unrelated children', () => {
    const nodes = mapCatalogNodes(source, 'en-US', 'zh-CN');
    expect(nodes[0].title).toBe('System');
    expect(filterCatalogTree(nodes, 'users')[0].children?.map((child) => child.title)).toEqual([
      'Users',
    ]);
    expect(filterCatalogTree(nodes, 'system')[0].children).toBeUndefined();
    expect(filterCatalogTree(nodes, 'missing')).toEqual([]);
    expect(mapCatalogNodes(source, 'zh-CN', 'en-US')[0].children?.[1].title).toBe('角色');
  });

  it('retains unrelated grants and their constraints when changing a selection', () => {
    const grants = [
      { resourceKey: 'unknown', constraintDefinition: 'owner-only' },
      { resourceKey: 'users' },
    ];
    expect(updateGrantSelection(grants, 'roles', true)).toEqual([
      ...grants,
      { resourceKey: 'roles' },
    ]);
    expect(updateGrantSelection(grants, 'users', false)).toEqual([grants[0]]);
    expect(updateGrantSelection(grants, 'unknown', true)).toEqual(grants);
  });
});
