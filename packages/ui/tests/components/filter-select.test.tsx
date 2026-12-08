// @vitest-environment jsdom
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import {
  FILTER_ALL_VALUE,
  FilterSelect,
} from '../../src/components/components/FilterSelect/index.js';
import { renderDsl } from './helpers.js';

const options = [
  { label: '全部', value: '' },
  { label: '启用', value: 'ENABLED' },
  { label: '停用', value: 'DISABLED' },
];

/** 与当前 trigger 绑定的 listbox（避免并行用例里其它 Select portal 污染全局 role 查询） */
async function listboxForTrigger(trigger: Element): Promise<HTMLElement> {
  return vi.waitFor(() => {
    const id = trigger.getAttribute('aria-controls');
    if (!id) throw new Error('missing aria-controls');
    const node = document.getElementById(id);
    if (!node) throw new Error('missing listbox');
    return node;
  });
}

describe('FilterSelect', () => {
  it('空值选项映射为「全部」并在触发器中正确回显', () => {
    const { container } = render(
      <FilterSelect options={options} value={FILTER_ALL_VALUE} />,
    );
    expect(container.querySelector('[data-slot=select-trigger]')?.textContent).toContain(
      '全部',
    );
  });

  it('选中具体选项传出接口值，选中「全部」还原为空串', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { container } = render(
      <FilterSelect options={options} value={FILTER_ALL_VALUE} onChange={onChange} />,
    );
    const trigger = container.querySelector('[data-slot=select-trigger]')!;

    await user.click(trigger);
    const listbox = await listboxForTrigger(trigger);
    await user.click(
      Array.from(listbox.querySelectorAll('[data-slot=select-item]')).find((node) =>
        node.textContent?.includes('启用'),
      )!,
    );
    expect(onChange).toHaveBeenLastCalledWith('ENABLED');

    await user.click(trigger);
    const reopened = await listboxForTrigger(trigger);
    await user.click(
      Array.from(reopened.querySelectorAll('[data-slot=select-item]')).find((node) =>
        node.textContent?.includes('全部'),
      )!,
    );
    expect(onChange).toHaveBeenLastCalledWith('');
  });

  it('Form 内初始值为空时自动回填「全部」哨兵值', () => {
    const { container } = renderDsl({
      type: 'Form',
      props: { name: 'filter' },
      children: [{ type: 'FilterSelect', props: { name: 'status', options } }],
    });
    expect(container.querySelector('[data-slot=select-trigger]')?.textContent).toContain(
      '全部',
    );
  });
});
