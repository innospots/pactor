// @vitest-environment jsdom
import { createI18nContext } from '@pactor-app/core';
import { I18nContextProvider } from '@pactor-app/runtime';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { ReactNode } from 'react';

import { MarkdownEditor } from '../src/index.js';
import './setup.js';

function wrapI18n(locale: string, messages: Record<string, string | Record<string, string>> = {}) {
  const value = createI18nContext({ locale, messages });
  return function Wrapper({ children }: { children?: ReactNode }) {
    return <I18nContextProvider value={value}>{children}</I18nContextProvider>;
  };
}

afterEach(() => {
  cleanup();
});

describe('MarkdownEditor 国际化（遵循 Pactor useI18n / pactor.* 内置词条约定）', () => {
  it('缺省 zh-CN：页签、MDX 工具栏 label 与源码插入模板均使用中文词条，源码按钮拦截正常', () => {
    const { container } = render(<MarkdownEditor value="正文" defaultMode="source" />);
    expect(screen.getByRole('tab', { name: '编辑' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: '源码' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tab', { name: '预览' })).toBeTruthy();

    const textarea = container.querySelector('textarea.pactor-markdown-editor-source') as HTMLTextAreaElement;
    expect(textarea.getAttribute('aria-label')).toBe('Markdown 源码编辑区');

    const toolbar = container.querySelector('.pactor-markdown-editor-toolbar') as HTMLElement;
    const boldBtn = toolbar.querySelector('button[aria-label="加粗"]') as HTMLElement;
    expect(boldBtn).toBeTruthy();
    textarea.focus();
    textarea.setSelectionRange(0, 0);
    fireEvent.click(boldBtn);
    expect(textarea.value).toBe('****正文');
    expect(textarea.selectionStart).toBe(2);

    // 中文链接按钮插入中文链接占位文字
    fireEvent.change(textarea, { target: { value: '链接' } });
    textarea.setSelectionRange(0, 2);
    fireEvent.click(toolbar.querySelector('button[aria-label="插入链接"]') as HTMLElement);
    expect(textarea.value).toBe('[链接](https://example.com)');

    const blockTrigger = toolbar.querySelector('button[aria-label="块类型"]') as HTMLElement;
    expect(blockTrigger).toBeTruthy();
    expect(blockTrigger.textContent).toBe('块类型');
  });

  it('I18nContextProvider 提供 en-US 且 messages 为空时回退英文内置词条，切换 locale 原地更新且保留内容', async () => {
    const zhWrapper = wrapI18n('zh-CN', {});
    const enWrapper = wrapI18n('en-US', {});
    const renderWith = (Wrapper: ReturnType<typeof wrapI18n>) => (
      <Wrapper>
        <MarkdownEditor value="# 保留内容" defaultMode="source" />
      </Wrapper>
    );
    const { container, rerender } = render(renderWith(zhWrapper));
    expect(screen.getByRole('tab', { name: '源码' })).toBeTruthy();
    expect(container.querySelector('button[aria-label="加粗"]')).toBeTruthy();

    rerender(renderWith(enWrapper));
    await waitFor(() => expect(screen.getByRole('tab', { name: 'Source' })).toBeTruthy());
    expect(screen.getByRole('tab', { name: 'Edit' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Preview' })).toBeTruthy();

    const textarea = container.querySelector('textarea.pactor-markdown-editor-source') as HTMLTextAreaElement;
    expect(textarea.value).toContain('保留内容');
    expect(textarea.getAttribute('aria-label')).toBe('Markdown source editor');

    const toolbar = container.querySelector('.pactor-markdown-editor-toolbar') as HTMLElement;
    expect(toolbar.querySelector('button[aria-label="Bold"]')).toBeTruthy();
    const blockTrigger = toolbar.querySelector('button[aria-label="Block type"]') as HTMLElement;
    expect(blockTrigger.textContent).toBe('Block type');

    // 英文界面下源码模式按钮匹配器按英文 aria-label 插入语法
    textarea.focus();
    textarea.setSelectionRange(0, 0);
    fireEvent.click(toolbar.querySelector('button[aria-label="Bold"]') as HTMLElement);
    expect(textarea.value.startsWith('****')).toBe(true);
    expect(textarea.selectionStart).toBe(2);
  });

  it('Provider messages 覆盖优先于内置词条，显式 label props 优先于词条', () => {
    const Wrapper = wrapI18n('zh-CN', {
      'pactor.markdownEditor.mode.edit': '撰写',
      'pactor.markdownEditor.toolbar.bold': '加粗文字',
      'pactor.markdownEditor.toolbar.removeBold': '去掉加粗文字',
    });
    const { container } = render(
      <Wrapper>
        <MarkdownEditor value="abc" defaultMode="source" editLabel="Write" />
      </Wrapper>,
    );
    expect(screen.getByRole('tab', { name: 'Write' })).toBeTruthy();
    expect(screen.queryByRole('tab', { name: '撰写' })).toBeNull();

    const toolbar = container.querySelector('.pactor-markdown-editor-toolbar') as HTMLElement;
    const customBold = toolbar.querySelector('button[aria-label="加粗文字"]') as HTMLElement;
    expect(customBold).toBeTruthy();
    const textarea = container.querySelector('textarea.pactor-markdown-editor-source') as HTMLTextAreaElement;
    textarea.setSelectionRange(0, 0);
    fireEvent.click(customBold);
    expect(textarea.value).toBe('****abc');
  });

  it('英文 locale 下源码插入模板使用英文占位文字', () => {
    const Wrapper = wrapI18n('en-US', {});
    const { container } = render(
      <Wrapper>
        <MarkdownEditor value="" defaultMode="source" />
      </Wrapper>,
    );
    const textarea = container.querySelector('textarea.pactor-markdown-editor-source') as HTMLTextAreaElement;
    textarea.setSelectionRange(0, 0);
    fireEvent.click(container.querySelector('button[aria-label="Create link"]') as HTMLElement);
    expect(textarea.value).toBe('[Link text](https://example.com)');
  });
});
