// @vitest-environment jsdom
import type { PageDsl } from '@pactor-app/core';
import { Registry } from '@pactor-app/core';
import { createPageRuntime, PageRuntimeView } from '@pactor-app/runtime';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
  MARKDOWN_DSL_TYPE,
  MARKDOWN_EDITOR_DSL_TYPE,
  MarkdownDslComponent,
  MarkdownEditorDslComponent,
  registerMarkdownComponents,
} from '../src/index.js';
import './setup.js';

/** DSL 组件注册（spec: markdown-renderer / Requirement: DSL 组件注册） */
describe('registerMarkdownComponents', () => {
  it('注册 DSL 类型 Markdown 与 MarkdownEditor', () => {
    const registry = new Registry<unknown>('ComponentRegistry');
    registerMarkdownComponents(registry);
    expect(registry.has(MARKDOWN_DSL_TYPE)).toBe(true);
    expect(registry.get(MARKDOWN_DSL_TYPE)).toBe(MarkdownDslComponent);
    expect(registry.has(MARKDOWN_EDITOR_DSL_TYPE)).toBe(true);
    expect(registry.get(MARKDOWN_EDITOR_DSL_TYPE)).toBe(MarkdownEditorDslComponent);
  });
});

describe('PageRuntime 端到端', () => {
  it('DSL Markdown 节点渲染出 strong 元素（Scenario: DSL 渲染 Markdown）', async () => {
    const pageDsl: PageDsl = {
      dsl: '1.0',
      page: { id: 'markdown-demo', title: 'Markdown 示例' },
      body: {
        type: 'Markdown',
        props: { content: '**加粗** 与 [外链](https://example.com)' },
      },
    };

    const components = new Registry<unknown>('ComponentRegistry');
    registerMarkdownComponents(components);

    const runtime = createPageRuntime(pageDsl, { components });
    const { container } = render(<PageRuntimeView runtime={runtime} />);
    await runtime.initialized;

    expect(container.querySelector('.pactor-markdown strong')?.textContent).toBe(
      '加粗',
    );
    const link = screen.getByRole('link', { name: '外链' });
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toContain('noreferrer');

    await runtime.destroy();
  });

  it('props.content 中的表达式由 Renderer 解析后传入', async () => {
    const pageDsl: PageDsl = {
      dsl: '1.0',
      page: { id: 'markdown-expr', title: '表达式' },
      state: { keyword: '手机' },
      body: {
        type: 'Markdown',
        props: { content: '当前筛选：**${state.keyword}**' },
      },
    };

    const components = new Registry<unknown>('ComponentRegistry');
    registerMarkdownComponents(components);

    const runtime = createPageRuntime(pageDsl, { components });
    const { container } = render(<PageRuntimeView runtime={runtime} />);
    await runtime.initialized;

    expect(container.querySelector('strong')?.textContent).toBe('手机');

    await runtime.destroy();
  });

  it('DSL MarkdownEditor 节点渲染可编辑区与工具栏，value 表达式解析后传入', async () => {
    const pageDsl: PageDsl = {
      dsl: '1.0',
      page: { id: 'markdown-editor-demo', title: 'MarkdownEditor 示例' },
      state: { draft: '## 草稿\n\n初始内容' },
      body: {
        type: 'MarkdownEditor',
        props: { value: '${state.draft}' },
        events: {
          onChange: [{ action: 'setState', params: { draft: '${event}' } }],
        },
      },
    };

    const components = new Registry<unknown>('ComponentRegistry');
    registerMarkdownComponents(components);

    const runtime = createPageRuntime(pageDsl, { components });
    const { container } = render(<PageRuntimeView runtime={runtime} />);
    await runtime.initialized;

    const editable = container.querySelector('[contenteditable="true"]');
    expect(editable).toBeTruthy();
    expect(editable!.textContent).toContain('初始内容');
    expect(container.querySelector('[role="toolbar"]')).toBeTruthy();

    await runtime.destroy();
  });

  it('DSL MarkdownEditor 只读与隐藏工具栏（readOnly / toolbar=false）', async () => {
    const pageDsl: PageDsl = {
      dsl: '1.0',
      page: { id: 'markdown-editor-readonly', title: '只读' },
      body: {
        type: 'MarkdownEditor',
        props: { value: '正文', readOnly: true },
      },
    };

    const components = new Registry<unknown>('ComponentRegistry');
    registerMarkdownComponents(components);

    const runtime = createPageRuntime(pageDsl, { components });
    const { container } = render(<PageRuntimeView runtime={runtime} />);
    await runtime.initialized;

    expect(container.querySelector('[role="toolbar"]')).toBeNull();
    expect(container.querySelector('[contenteditable="true"]')).toBeNull();

    await runtime.destroy();
  });

  it('DSL MarkdownEditor 支持 defaultMode 与 onModeChange 受控切换编辑/预览', async () => {
    const pageDsl: PageDsl = {
      dsl: '1.0',
      page: { id: 'markdown-editor-mode', title: '编辑预览切换' },
      state: { viewMode: 'edit' },
      body: {
        type: 'MarkdownEditor',
        props: { value: '## 切换预览', mode: '${state.viewMode}', editLabel: '编写', previewLabel: '预览效果' },
        events: {
          onModeChange: [{ action: 'setState', params: { viewMode: '${event}' } }],
        },
      },
    };

    const components = new Registry<unknown>('ComponentRegistry');
    registerMarkdownComponents(components);

    const runtime = createPageRuntime(pageDsl, { components });
    const { container } = render(<PageRuntimeView runtime={runtime} />);
    await runtime.initialized;

    const root = container.querySelector('.pactor-markdown-editor') as HTMLElement;
    expect(root.classList.contains('pactor-markdown-editor--preview')).toBe(false);

    fireEvent.click(within(container).getByRole('tab', { name: '预览效果' }));
    await waitFor(() =>
      expect(root.classList.contains('pactor-markdown-editor--preview')).toBe(true),
    );
    expect(container.querySelector('.pactor-markdown-editor-preview h2')?.textContent).toBe('切换预览');

    fireEvent.click(within(container).getByRole('tab', { name: '编写' }));
    await waitFor(() =>
      expect(root.classList.contains('pactor-markdown-editor--preview')).toBe(false),
    );

    await runtime.destroy();
  });

  it('DSL MarkdownEditor 支持 source 源码模式与 sourceLabel / 工具栏插入语法', async () => {
    const pageDsl: PageDsl = {
      dsl: '1.0',
      page: { id: 'markdown-editor-source', title: '源码模式' },
      state: { viewMode: 'source' },
      body: {
        type: 'MarkdownEditor',
        props: {
          value: '正文',
          mode: '${state.viewMode}',
          sourceLabel: 'Markdown 源码',
        },
        events: {
          onModeChange: [{ action: 'setState', params: { viewMode: '${event}' } }],
        },
      },
    };

    const components = new Registry<unknown>('ComponentRegistry');
    registerMarkdownComponents(components);

    const runtime = createPageRuntime(pageDsl, { components });
    const { container } = render(<PageRuntimeView runtime={runtime} />);
    await runtime.initialized;

    const root = container.querySelector('.pactor-markdown-editor') as HTMLElement;
    expect(root.classList.contains('pactor-markdown-editor--source')).toBe(true);
    expect(within(container).getByRole('tab', { name: 'Markdown 源码' }).getAttribute('aria-selected')).toBe('true');

    const textarea = container.querySelector('.pactor-markdown-editor-source') as HTMLTextAreaElement;
    textarea.focus();
    textarea.setSelectionRange(2, 2);
    const toolbar = container.querySelector('.pactor-markdown-editor-toolbar') as HTMLElement;
    expect(container.querySelector('.pactor-markdown-editor-source-toolbar')).toBeNull();
    fireEvent.click(toolbar.querySelector('button[aria-label="加粗"]') as HTMLElement);
    expect(textarea.value).toBe('正文****');
    expect(textarea.selectionStart).toBe(4);

    fireEvent.click(within(container).getByRole('tab', { name: '预览' }));
    await waitFor(() => expect(root.classList.contains('pactor-markdown-editor--preview')).toBe(true));

    await runtime.destroy();
  });
});
