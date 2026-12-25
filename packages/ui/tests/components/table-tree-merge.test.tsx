// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { expectEventState, renderDsl } from './helpers.js';

afterEach(() => {
  cleanup();
});

const COLUMNS = [
  { title: '名称', dataIndex: 'name', sorter: true },
  { title: '预算', dataIndex: 'budget', align: 'right' as const },
];

const TREE_ROWS = [
  {
    id: 'rd',
    name: '研发部',
    budget: 100,
    children: [
      { id: 'fe', name: '前端组', budget: 40 },
      { id: 'be', name: '后端组', budget: 60 },
    ],
  },
  { id: 'design', name: '设计部', budget: 80 },
];

describe('Table 合并 TreeTable 能力', () => {
  it('树形模式自动带 role="treegrid" 与行级 aria，表头一键全展开/收起', () => {
    const { container } = renderDsl({
      type: 'Table',
      props: { columns: COLUMNS, dataSource: TREE_ROWS },
    });
    expect(screen.getByRole('treegrid')).toBeTruthy();
    expect(container.querySelectorAll('tbody tr[data-level], tbody tr').length).toBeGreaterThanOrEqual(2);
    const designRow = screen.getByText('设计部').closest('tr')!;
    expect(designRow.getAttribute('aria-level')).toBe('1');
    expect(designRow.getAttribute('aria-expanded')).toBeNull();

    const expandAll = container.querySelector('[data-slot=table-expand-all]')!;
    fireEvent.click(expandAll);
    expect(screen.getByText('前端组')).toBeTruthy();
    const rdRow = screen.getByText('研发部').closest('tr')!;
    expect(rdRow.getAttribute('aria-expanded')).toBe('true');

    fireEvent.click(container.querySelector('[data-slot=table-expand-all]')!);
    expect(screen.queryByText('前端组')).toBeNull();
  });

  it('受控 expandedRowKeys 与 onExpandedChange 传出 key 数组', async () => {
    const { container, context } = renderDsl({
      type: 'Table',
      props: { columns: COLUMNS, dataSource: TREE_ROWS, expandedRowKeys: ['rd'] },
      events: {
        onExpandedChange: { action: 'setState', params: { openKeys: '${event}' } },
      },
    });
    expect(screen.getByText('前端组')).toBeTruthy();
    fireEvent.click(container.querySelector('[data-slot=table-expand]')!);
    await expectEventState(context, 'openKeys', []);
  });

  it('树形行多选：勾选子项父项半选，全选子项父项勾选并纳入 key 数组', async () => {
    renderDsl({
      type: 'Table',
      props: {
        columns: COLUMNS,
        dataSource: TREE_ROWS,
        rowSelection: true,
        defaultExpandedRowKeys: ['rd'],
      },
    });
    const checkboxes = screen.getAllByRole('checkbox');
    // [表头全选, 研发部, 前端组, 后端组, 设计部]
    const parentCheckbox = checkboxes[1];
    fireEvent.click(checkboxes[2]);
    expect(parentCheckbox.getAttribute('aria-checked')).toBe('mixed');
    fireEvent.click(checkboxes[3]);
    expect(parentCheckbox.getAttribute('aria-checked')).toBe('true');
    // 取消一个子项，父项回到半选且取消勾选父项会清空其子孙
    fireEvent.click(checkboxes[2]);
    expect(parentCheckbox.getAttribute('aria-checked')).toBe('mixed');
    fireEvent.click(parentCheckbox);
    expect(checkboxes[2].getAttribute('aria-checked')).toBe('true');
    fireEvent.click(parentCheckbox);
    expect(parentCheckbox.getAttribute('aria-checked')).toBe('false');
    expect(checkboxes[2].getAttribute('aria-checked')).toBe('false');
  });

  it('平铺 rowSelection 仍保持原有按行勾选（父级联不影响平铺）', async () => {
    const { context } = renderDsl({
      type: 'Table',
      props: {
        columns: COLUMNS,
        dataSource: [{ id: 1, name: 'A' }, { id: 2, name: 'B' }],
        rowSelection: true,
      },
      events: {
        onSelectChange: { action: 'setState', params: { sel: '${event}' } },
      },
    });
    const boxes = screen.getAllByRole('checkbox');
    fireEvent.click(boxes[1]);
    await expectEventState(context, 'sel', [1]);
  });

  it('懒加载 loadChildren：展开触发拉取并显示 loading 行，失败后可点击重试', async () => {
    const loadChildren = vi
      .fn()
      .mockRejectedValueOnce(new Error('fail'))
      .mockResolvedValueOnce([{ id: 'lazy-a', name: '懒加载子行', budget: 5 }]);
    const { container } = renderDsl({
      type: 'Table',
      props: {
        columns: COLUMNS,
        dataSource: [{ id: 'lazy-root', name: '懒加载目录', budget: 0, hasChildren: true }],
        loadChildren,
      },
    });
    fireEvent.click(container.querySelector('[data-slot=table-expand]')!);
    expect(document.querySelector('[data-slot="table-tree-pending"]')).not.toBeNull();
    await waitFor(() =>
      expect(
        document.querySelector('[data-slot="table-tree-pending"][data-pending="error"]'),
      ).not.toBeNull(),
    );
    fireEvent.click(screen.getByRole('button', { name: '重试' }));
    await waitFor(() => expect(screen.getByText('懒加载子行')).toBeTruthy());
    expect(loadChildren).toHaveBeenCalledTimes(2);
  });

  it('maxHeight 字符串别名启用限高与表头 sticky，优先于 scrollY', () => {
    const { container } = renderDsl({
      type: 'Table',
      props: { columns: COLUMNS, dataSource: TREE_ROWS, scrollY: 100, maxHeight: '24rem' },
    });
    const scroller = container.querySelector('[data-slot=table-container]') as HTMLElement;
    expect(scroller.style.maxHeight).toBe('24rem');
    expect(scroller.className).toContain('overflow-y-auto');
    expect(container.querySelector('thead th')!.className).toContain('sticky');
  });
});
