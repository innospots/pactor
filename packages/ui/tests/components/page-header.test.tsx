// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { PageHeader } from '../../src/components/components/PageHeader/index.js';

afterEach(cleanup);

describe('PageHeader', () => {
  it('标题 + 说明 + 右侧操作区', () => {
    render(
      <PageHeader title="数据看板" description="汇总访问与渠道数据">
        <button type="button">刷新</button>
      </PageHeader>,
    );
    expect(screen.getByRole('heading', { level: 1 })).toHaveProperty(
      'textContent',
      '数据看板',
    );
    expect(screen.getByText('汇总访问与渠道数据')).toBeTruthy();
    expect(screen.getByRole('button', { name: '刷新' })).toBeTruthy();
  });

  it('省略说明与操作区时不渲染空节点', () => {
    const { container } = render(<PageHeader title="字典管理" />);
    expect(container.querySelector('[data-slot="page-header"]')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('字典管理');
    expect(container.querySelectorAll('p').length).toBe(0);
    expect(container.querySelectorAll('button').length).toBe(0);
  });
});
