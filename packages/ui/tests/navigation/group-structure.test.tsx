// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { NavigationProvider, NavigationRoot } from '../../src/ui/navigation/index.js';

afterEach(() => cleanup());

const items = [
  {
    id: 'system',
    label: '系统管理',
    children: [
      { id: 'settings', label: '系统设置', route: '/settings' },
      { id: 'users', label: '用户管理', route: '/users' },
    ],
  },
  { id: 'docs', label: '文档', route: '/docs' },
];

function renderStructure(type: 'tree' | 'accordion' | 'group') {
  return render(
    <NavigationProvider
      items={items}
      navigation={{ expanded: { presentation: { type } } }}
      activePath="/settings"
    >
      <NavigationRoot />
    </NavigationProvider>,
  );
}

describe('expanded presentation', () => {
  it('renders the group menu when structure is group', () => {
    const { container } = renderStructure('group');
    expect(container.querySelector('[data-slot="navigation-group-menu"]')).not.toBeNull();
    expect(container.querySelector('[data-slot="navigation-tree"]')).toBeNull();
    expect(container.textContent).toContain('系统管理');
    expect(container.textContent).toContain('系统设置');
  });

  it('keeps tree and accordion structures distinct', () => {
    const tree = renderStructure('tree');
    expect(tree.container.querySelector('[data-slot="navigation-tree"]')).not.toBeNull();
    cleanup();

    const accordion = renderStructure('accordion');
    expect(accordion.container.querySelector('[data-slot="navigation-accordion"]')).not.toBeNull();
  });
});
