// @vitest-environment jsdom
/**
 * Arc 风格 Combobox（ComboboxSurface + DSL Combobox）契约：
 * 内联输入 role="combobox" 与 ARIA、keywords 别名过滤、搜索时保留已选标签占位、
 * 键盘环绕跳过禁用与 Enter 选择、选项图标与勾、清除、searchable=false、
 * label/description 关联与 i18n。
 */
import { createRuntimeContext, I18nContextProvider, registerBuiltinActions } from '@pactor-app/runtime';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Combobox } from '../../src/components/components/Combobox/index.js';
import { ComboboxSurface } from '../../src/ui/combobox-surface.js';
import { expectEventState, renderDsl } from './helpers.js';

const options = [
  { label: 'UTC', value: 'utc' },
  { label: 'Central European', value: 'cet', keywords: ['zurich', 'berlin'] },
  { label: 'Pacific', value: 'pst', keywords: ['san francisco'], disabled: true },
  { label: 'Eastern', value: 'est' },
];

function getInput(container: HTMLElement) {
  return container.querySelector<HTMLInputElement>('[role="combobox"]')!;
}

describe('ComboboxSurface / Arc Combobox', () => {
  it('输入框 role=combobox 与 ARIA 属性齐全，ArrowDown/Enter 键盘选择与环绕跳过禁用项', () => {
    const onValueChange = vi.fn();
    const { container } = render(
      <ComboboxSurface label="Time zone" options={options} onValueChange={onValueChange} />,
    );
    const input = getInput(container);
    expect(input.getAttribute('role')).toBe('combobox');
    expect(input.getAttribute('aria-autocomplete')).toBe('list');
    expect(input.getAttribute('aria-expanded')).toBe('false');
    expect(container.querySelector('label')?.htmlFor).toBe(input.id);

    // 第一次 ArrowDown 打开，第二次 ArrowDown 高亮第一个可用项（UTC）
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(input.getAttribute('aria-expanded')).toBe('true');
    expect(input.getAttribute('aria-controls')).toBeTruthy();
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(input.getAttribute('aria-activedescendant')).toBeTruthy();
    expect(screen.getAllByRole('option')[0]!.getAttribute('data-active')).toBe('true');

    // 下移到 CET，再下移应跳过禁用的 Pacific 落到 Eastern
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(screen.getAllByRole('option')[3]!.getAttribute('data-active')).toBe('true');
    // 再下移环绕回 UTC
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(screen.getAllByRole('option')[0]!.getAttribute('data-active')).toBe('true');

    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onValueChange).toHaveBeenCalledWith('utc');
    expect(input.getAttribute('aria-expanded')).toBe('false');
    expect(input.value).toBe('UTC');
  });

  it('keywords 别名过滤；搜索时原选中标签保留为占位提示，Escape 丢弃查询还原已选标签', () => {
    const { container } = render(
      <ComboboxSurface label="时区" options={options} value="cet" placeholder="搜索或选择…" />,
    );
    const input = getInput(container);
    expect(input.value).toBe('Central European');

    fireEvent.focus(input);
    expect(input.value).toBe('');
    // 打开搜索时原选中标签作为 placeholder
    expect(input.placeholder).toBe('Central European');

    fireEvent.change(input, { target: { value: 'berlin' } });
    expect(screen.getAllByRole('option')).toHaveLength(1);
    expect(screen.getByRole('option').textContent).toContain('Central European');

    fireEvent.keyDown(input, { key: 'Escape' });
    expect(input.getAttribute('aria-expanded')).toBe('false');
    expect(input.value).toBe('Central European');
  });

  it('选项图标与选中勾：有选中图标时左侧显示选项图标，列表内选中项带勾', () => {
    const { container } = render(
      <ComboboxSurface
        options={[
          { label: 'Alpha', value: 'a', icon: <span data-testid="opt-icon">★</span> },
          { label: 'Beta', value: 'b' },
        ]}
        value="a"
      />,
    );
    expect(container.querySelectorAll('.pactor-combobox-leading-icon [data-testid="opt-icon"]')).toHaveLength(1);
    fireEvent.click(inputFocus(container));
    expect(document.querySelectorAll('.pactor-combobox-check')).toHaveLength(1);
  });

  it('过滤后仅剩一个可用项时 Enter 直接选中；无匹配时 role=status 显示 emptyMessage', () => {
    const onValueChange = vi.fn();
    const { container } = render(
      <ComboboxSurface options={options} onValueChange={onValueChange} emptyMessage="没有匹配项" />,
    );
    const input = getInput(container);
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'utc' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onValueChange).toHaveBeenCalledWith('utc');

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'zzzzz' } });
    const status = screen.getByRole('status');
    expect(status.textContent).toBe('没有匹配项');
  });
});

describe('DSL Combobox（Arc 优化）', () => {
  it('数值型 value 原样传出 onChange，label/description 关联与 hidden input', async () => {
    const { container, context } = renderDsl({
      type: 'Combobox',
      props: {
        label: '优先级',
        description: '数字越大优先级越高',
        name: 'prio',
        options: [
          { label: '低', value: 1 },
          { label: '高', value: 2, keywords: ['urgent'] },
        ],
      },
      events: { onChange: { action: 'setState', params: { picked: '${event}' } } },
    });
    const input = getInput(container);
    expect(input.getAttribute('aria-describedby')).toBeTruthy();
    expect(container.querySelector<HTMLInputElement>('input[type="hidden"]')?.name).toBe('prio');

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'urgent' } });
    fireEvent.click(screen.getByRole('option', { name: '高' }));
    await expectEventState(context, 'picked', 2);
    expect(input.value).toBe('高');
    expect(container.querySelector<HTMLInputElement>('input[type="hidden"]')?.value).toBe('2');
  });

  it('清除按钮传出 undefined 且 Form 字段值清空', async () => {
    const { container, context } = renderDsl({
      type: 'Form',
      children: [
        {
          type: 'Combobox',
          props: { name: 'city', value: 'bj', options: [{ label: '北京', value: 'bj' }] },
        },
        { type: 'Button', props: { text: '提交', submit: true } },
      ],
    });
    fireEvent.click(screen.getByLabelText('清除'));
    expect(getInput(container).value).toBe('');
    fireEvent.click(screen.getByRole('button', { name: '提交' }));
    await vi.waitFor(() => {
      expect(context.state.get('form')).toEqual({ city: undefined });
    });
  });

  it('searchable=false 输入框只读，点击展开完整列表', () => {
    const { container } = render(
      <Combobox searchable={false} options={options} />,
    );
    const input = getInput(container);
    expect(input.readOnly).toBe(true);
    fireEvent.click(input);
    expect(screen.getAllByRole('option')).toHaveLength(4);
  });

  it('i18n：en-US 下清除与列表标签英文，缺省空结果英文', () => {
    const context = createRuntimeContext({ locale: 'en-US' });
    registerBuiltinActions(context.actions);
    const { container } = render(
      <I18nContextProvider value={context.i18n}>
        <Combobox options={[{ label: 'X', value: 'x' }]} value="x" placeholder="Pick" />
      </I18nContextProvider>,
    );
    expect(screen.getByLabelText('Clear')).toBeTruthy();
    const input = getInput(container);
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'zzz' } });
    expect(screen.getByRole('listbox').getAttribute('aria-label')).toBe('Options');
    expect(screen.getByRole('status').textContent).toBe('No results found');
  });
});

function inputFocus(container: HTMLElement) {
  const input = getInput(container);
  fireEvent.focus(input);
  return input;
}
