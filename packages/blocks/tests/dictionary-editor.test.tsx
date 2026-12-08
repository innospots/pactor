// @vitest-environment jsdom
import { createI18nContext } from '@pactor-app/core';
import { I18nContextProvider } from '@pactor-app/runtime';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  DictionaryEditor,
  type DictionaryValue,
} from '../src/components/DictionaryEditor/index.js';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function withLocale(locale: string, children: ReactNode): ReactNode {
  return (
    <I18nContextProvider value={createI18nContext({ locale, messages: {} })}>
      {children}
    </I18nContextProvider>
  );
}

const existing: DictionaryValue = {
  id: 'd-1',
  code: 'STATUS',
  name: '通用状态',
  status: 'ENABLED',
  items: [{ itemValue: 'A', itemName: '启用' }],
};

describe('DictionaryEditor', () => {
  it('缺省中文文案与新建初始状态', () => {
    render(<DictionaryEditor />);
    expect(screen.getByText('基本信息')).toBeTruthy();
    expect(screen.getByText('字典项')).toBeTruthy();
    expect(screen.getByRole('button', { name: '添加字典项' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '保存全部' })).toBeTruthy();
    expect(screen.getByText('暂无字典项')).toBeTruthy();
  });

  it('en-US 下使用内置英文文案', () => {
    render(withLocale('en-US', <DictionaryEditor />));
    expect(screen.getByText('Basic info')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Add item' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Save all' })).toBeTruthy();
  });

  it('labels / statusOptions 可覆盖内置文案与枚举', () => {
    render(
      <DictionaryEditor
        labels={{ basic: '基础' }}
        statusOptions={[
          { value: 'ENABLED', label: '可用' },
          { value: 'ARCHIVED', label: '归档' },
        ]}
      />,
    );
    expect(screen.getByText('基础')).toBeTruthy();
    expect(screen.getByRole('option', { name: '可用' })).toBeTruthy();
    expect(screen.getByRole('option', { name: '归档' })).toBeTruthy();
  });

  it('新建：自定义 onSave 收到快照，成功后触发 onSaved', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    const onSaved = vi.fn();
    const { container } = render(
      <DictionaryEditor onSave={onSave} onSaved={onSaved} />,
    );
    await user.type(container.querySelectorAll('label input')[0]!, '业务分类');
    await user.type(container.querySelectorAll('label input')[1]!, 'CATEGORY');
    await user.click(screen.getByRole('button', { name: '添加字典项' }));
    const itemInputs = container.querySelectorAll('.grid input');
    await user.type(itemInputs[0]!, 'A');
    await user.type(itemInputs[1]!, '甲');
    await user.click(screen.getByRole('button', { name: '保存全部' }));

    expect(onSave).toHaveBeenCalledTimes(1);
    const [draft, mode] = onSave.mock.calls[0]!;
    expect(mode).toBe('create');
    expect(draft).toMatchObject({
      name: '业务分类',
      code: 'CATEGORY',
      status: 'ENABLED',
      items: [{ itemValue: 'A', itemName: '甲' }],
    });
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  it('查看模式：全部只读且不渲染保存 / 添加按钮', () => {
    const { container } = render(
      <DictionaryEditor mode="view" value={existing} />,
    );
    const inputs = [...container.querySelectorAll('label input')];
    expect(inputs.every((input) => input.hasAttribute('readonly'))).toBe(true);
    expect(screen.queryByRole('button', { name: '保存全部' })).toBeNull();
    expect(screen.queryByRole('button', { name: '添加字典项' })).toBeNull();
  });

  it('编辑模式缺省锁定类型编码', () => {
    const { container } = render(
      <DictionaryEditor mode="edit" value={existing} />,
    );
    const inputs = container.querySelectorAll('label input');
    expect(inputs[0]!.hasAttribute('readonly')).toBe(false);
    expect(inputs[1]!.hasAttribute('readonly')).toBe(true);
  });

  it('endpoint：POST 草稿并在失败时透出服务端错误', async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: '编码已存在' }), { status: 400 }),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const onSaved = vi.fn();
    const onError = vi.fn();
    const { container } = render(
      <DictionaryEditor
        endpoint="/api/general-app/dictionaries"
        onSaved={onSaved}
        onError={onError}
      />,
    );

    await user.type(container.querySelectorAll('label input')[0]!, '业务分类');
    await user.type(container.querySelectorAll('label input')[1]!, 'CATEGORY');
    await user.click(screen.getByRole('button', { name: '添加字典项' }));
    const itemInputs = container.querySelectorAll('.grid input');
    await user.type(itemInputs[0]!, 'A');
    await user.type(itemInputs[1]!, '甲');

    await user.click(screen.getByRole('button', { name: '保存全部' }));
    expect((await screen.findByRole('alert')).textContent).toContain('编码已存在');
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onSaved).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: '保存全部' }));
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/general-app/dictionaries',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  it('既无 endpoint 也无 onSave 时提示未配置保存接口', async () => {
    const user = userEvent.setup();
    const { container } = render(<DictionaryEditor />);
    await user.type(container.querySelectorAll('label input')[0]!, 'X');
    await user.type(container.querySelectorAll('label input')[1]!, 'X');
    await user.click(screen.getByRole('button', { name: '添加字典项' }));
    const itemInputs = container.querySelectorAll('.grid input');
    await user.type(itemInputs[0]!, 'A');
    await user.type(itemInputs[1]!, '甲');
    await user.click(screen.getByRole('button', { name: '保存全部' }));
    expect((await screen.findByRole('alert')).textContent).toContain('未配置保存接口');
  });
});
