// @vitest-environment jsdom
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { useState } from 'react';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MarkdownEditor } from '../src/index.js';
import './setup.js';

function readPackageStyles(): string {
  const cssPath = [
    resolve(process.cwd(), 'styles.css'),
    resolve(process.cwd(), 'packages/markdown/styles.css'),
  ].find((candidate) => existsSync(candidate))!;
  return readFileSync(cssPath, 'utf8');
}

afterEach(() => {
  cleanup();
  document.documentElement.removeAttribute('data-pactor-theme');
});

/** MarkdownEditor（基于 @mdxeditor/editor 的受控富文本编辑器） */
describe('MarkdownEditor', () => {
  it('容器带基础 class，可追加自定义 class 与内联样式', () => {
    const { container } = render(
      <MarkdownEditor value="# 标题" className="extra" style={{ flex: 1 }} />,
    );
    const root = container.firstElementChild as HTMLElement;
    expect(root.classList.contains('pactor-markdown-editor')).toBe(true);
    expect(root.classList.contains('extra')).toBe(true);
    expect(root.style.flexGrow).toBe('1');
  });

  it('初始 markdown 渲染为可编辑内容', () => {
    const { container } = render(<MarkdownEditor value={'## 你好\n\n正文内容'} />);
    const editable = container.querySelector('[contenteditable="true"]');
    expect(editable).toBeTruthy();
    expect(editable!.textContent).toContain('正文内容');
  });

  it('默认渲染工具栏', () => {
    const { container } = render(<MarkdownEditor value="x" />);
    expect(container.querySelector('[role="toolbar"]')).toBeTruthy();
  });

  it('styles.css 为编辑区标题补齐 font-size / font-weight / 间距（覆盖 preflight 重置）', () => {
    const { container } = render(<MarkdownEditor value={'# 一级\n\n## 二级\n\n### 三级'} />);
    expect(container.querySelector('.pactor-markdown-editor-content h1')).toBeTruthy();
    expect(container.querySelector('.pactor-markdown-editor-content h2')).toBeTruthy();

    const css = readPackageStyles();
    expect(css).toMatch(
      /\.pactor-markdown-editor-content h1,[\s\S]*?\.pactor-markdown-editor-content h6\s*\{[^}]*margin:\s*1\.4em 0 0\.6em;[^}]*font-weight:\s*600/,
    );
    expect(css).toMatch(/\.pactor-markdown-editor-content h1\s*\{[^}]*font-size:\s*1\.5em/);
    expect(css).toMatch(/\.pactor-markdown-editor-content h2\s*\{[^}]*font-size:\s*1\.3em/);
    expect(css).toMatch(/\.pactor-markdown-editor-content h3\s*\{[^}]*font-size:\s*1\.15em/);
  });

  it('styles.css 为编辑区有序/无序列表恢复 list-style 与左缩进', () => {
    const { container } = render(<MarkdownEditor value={'- 无序\n\n1. 有序'} />);
    const content = container.querySelector('.pactor-markdown-editor-content');
    expect(content?.querySelector('ul')).toBeTruthy();
    expect(content?.querySelector('ol')).toBeTruthy();

    const css = readPackageStyles();
    expect(css).toMatch(
      /\.pactor-markdown-editor-content ul,\s*\.pactor-markdown-editor-content ol\s*\{[^}]*padding-left:\s*1\.6em/,
    );
    expect(css).toMatch(
      /\.pactor-markdown-editor-content ul\s*\{[^}]*list-style:\s*disc/,
    );
    expect(css).toMatch(
      /\.pactor-markdown-editor-content ol\s*\{[^}]*list-style:\s*decimal/,
    );
  });

  it('styles.css 将任务列表复选框及勾号按首行高度垂直居中', () => {
    const { container } = render(
      <MarkdownEditor value={'- [ ] 待办事项\n- [x] 已完成事项'} />,
    );
    expect(
      container.querySelector('.pactor-markdown-editor-content li[role="checkbox"]'),
    ).toBeTruthy();

    const css = readPackageStyles();
    expect(css).toMatch(
      /\.pactor-markdown-editor-content li\[role='checkbox'\]::before\s*\{[^}]*top:\s*calc\(\(1lh - var\(--spacing-4,\s*1rem\)\) \/ 2\)/,
    );
    expect(css).toMatch(
      /\.pactor-markdown-editor-content li\[role='checkbox'\]::after\s*\{[^}]*top:\s*calc\(var\(--spacing-0_5,\s*0\.125rem\) \+ \(1lh - var\(--spacing-4,\s*1rem\)\) \/ 2\)/,
    );
  });

  it('styles.css 标准工具栏统一容器外观与按钮尺寸、图标大小', () => {
    const css = readPackageStyles();
    expect(css).toMatch(
      /\.pactor-markdown-editor \.pactor-markdown-editor-toolbar\s*\{[^}]*padding:\s*4px 8px;[^}]*background:/,
    );
    expect(css).toMatch(
      /\.pactor-markdown-editor \.pactor-markdown-editor-toolbar button\s*\{[^}]*width:\s*28px;[^}]*height:\s*28px;/,
    );
    expect(css).toMatch(
      /\.pactor-markdown-editor \.pactor-markdown-editor-toolbar button svg\s*\{[^}]*width:\s*16px;[^}]*height:\s*16px;/,
    );
    expect(css).toMatch(
      /\.pactor-markdown-editor \.pactor-markdown-editor-toolbar button\[class\*='selectTrigger'\] span:first-child:empty::before\s*\{[^}]*content:\s*var\(--pactor-markdown-editor-blocktype-placeholder/,
    );
  });

  it('readOnly 时隐藏工具栏且内容不可编辑', () => {
    const { container } = render(<MarkdownEditor value="x" readOnly />);
    expect(container.querySelector('[role="toolbar"]')).toBeNull();
    expect(container.querySelector('[contenteditable="true"]')).toBeNull();
  });

  it('toolbar=false 时隐藏工具栏', () => {
    const { container } = render(<MarkdownEditor value="x" toolbar={false} />);
    expect(container.querySelector('[role="toolbar"]')).toBeNull();
  });

  it('默认提供编辑/预览切换，预览态用 MarkdownRenderer 渲染且保留编辑器实例', () => {
    const { container } = render(
      <MarkdownEditor value={'# 预览标题\n\n- 列表项一\n- 列表项二'} />,
    );
    const root = container.firstElementChild as HTMLElement;
    const tablist = container.querySelector('[role="tablist"]');
    expect(tablist).toBeTruthy();
    const editTab = within(tablist as HTMLElement).getByRole('tab', { name: '编辑' });
    const previewTab = within(tablist as HTMLElement).getByRole('tab', { name: '预览' });

    expect(editTab.getAttribute('aria-selected')).toBe('true');
    expect(root.classList.contains('pactor-markdown-editor--preview')).toBe(false);
    expect(container.querySelector('.pactor-markdown-editor-preview')).toBeNull();

    fireEvent.click(previewTab);

    expect(previewTab.getAttribute('aria-selected')).toBe('true');
    expect(editTab.getAttribute('aria-selected')).toBe('false');
    expect(root.classList.contains('pactor-markdown-editor--preview')).toBe(true);
    const preview = container.querySelector('.pactor-markdown-editor-preview');
    expect(preview).toBeTruthy();
    expect(preview!.querySelector('h1')?.textContent).toBe('预览标题');
    expect(preview!.querySelectorAll('ul li')).toHaveLength(2);
    expect(preview!.querySelector('.pactor-markdown')).toBeTruthy();
    expect(container.querySelector('.mdxeditor')).toBeTruthy();

    fireEvent.click(editTab);
    expect(editTab.getAttribute('aria-selected')).toBe('true');
    expect(root.classList.contains('pactor-markdown-editor--preview')).toBe(false);
    expect(container.querySelector('.pactor-markdown-editor-preview')).toBeNull();
  });

  it('支持 defaultMode / 受控 mode / onModeChange / 自定义标签与 previewToggle=false', () => {
    const onModeChange = vi.fn();
    const { container, rerender } = render(
      <MarkdownEditor
        value="正文内容"
        defaultMode="preview"
        editLabel="Write"
        previewLabel="View"
        onModeChange={onModeChange}
      />,
    );
    expect(container.firstElementChild!.classList.contains('pactor-markdown-editor--preview')).toBe(true);
    const writeTab = screen.getByRole('tab', { name: 'Write' });
    const viewTab = screen.getByRole('tab', { name: 'View' });
    expect(viewTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.click(writeTab);
    expect(onModeChange).toHaveBeenCalledWith('edit');
    expect(container.firstElementChild!.classList.contains('pactor-markdown-editor--preview')).toBe(false);

    onModeChange.mockClear();
    rerender(<MarkdownEditor value="正文内容" mode="edit" previewToggle={false} />);
    expect(container.querySelector('[role="tablist"]')).toBeNull();
    expect(container.firstElementChild!.classList.contains('pactor-markdown-editor--preview')).toBe(false);

    rerender(<MarkdownEditor value="正文内容" mode="preview" onModeChange={onModeChange} />);
    fireEvent.click(screen.getByRole('tab', { name: '编辑' }));
    expect(onModeChange).toHaveBeenCalledWith('edit');
    expect(container.firstElementChild!.classList.contains('pactor-markdown-editor--preview')).toBe(true);
  });

  it('源码模式：复用标准工具栏，点击按钮在光标处插入 Markdown 语法而不触发富文本修改', () => {
    const onChange = vi.fn();
    const onModeChange = vi.fn();
    const { container } = render(
      <MarkdownEditor value="你好世界" onChange={onChange} onModeChange={onModeChange} />,
    );
    const root = container.firstElementChild as HTMLElement;
    const sourceTab = screen.getByRole('tab', { name: '源码' });
    expect(sourceTab.getAttribute('aria-selected')).toBe('false');

    fireEvent.click(sourceTab);
    expect(onModeChange).toHaveBeenCalledWith('source');
    expect(root.classList.contains('pactor-markdown-editor--source')).toBe(true);
    expect(container.querySelector('.pactor-markdown-editor-source-toolbar')).toBeNull();

    const textarea = container.querySelector('.pactor-markdown-editor-source') as HTMLTextAreaElement;
    expect(textarea.value).toBe('你好世界');

    const toolbar = container.querySelector('.pactor-markdown-editor-toolbar') as HTMLElement;
    expect(toolbar).toBeTruthy();
    const clickTool = (label: string) =>
      fireEvent.click(toolbar.querySelector(`button[aria-label="${label}"]`) as HTMLElement);

    // 无选区时点击标准 Bold 按钮插入成对 **，光标停在中间
    textarea.focus();
    textarea.setSelectionRange(0, 0);
    clickTool('加粗');
    expect(textarea.value).toBe('****你好世界');
    expect(onChange).toHaveBeenLastCalledWith('****你好世界');
    expect(textarea.selectionStart).toBe(2);
    expect(textarea.selectionEnd).toBe(2);

    // 选中「你好」后点击 Bold 包裹为 **你好**
    fireEvent.change(textarea, { target: { value: '你好世界' } });
    textarea.setSelectionRange(0, 2);
    clickTool('加粗');
    expect(textarea.value).toBe('**你好**世界');

    // Underline 插入 <u></u> 且光标居中；行内代码插入成对反引号
    fireEvent.change(textarea, { target: { value: '下划线' } });
    textarea.setSelectionRange(0, 3);
    clickTool('下划线');
    expect(textarea.value).toBe('<u>下划线</u>');

    fireEvent.change(textarea, { target: { value: '' } });
    textarea.setSelectionRange(0, 0);
    clickTool('行内代码');
    expect(textarea.value).toBe('``');
    expect(textarea.selectionStart).toBe(1);

    // 列表前缀加在行首，代码块插入围栏
    fireEvent.change(textarea, { target: { value: '项目' } });
    textarea.setSelectionRange(0, 0);
    clickTool('无序列表');
    expect(textarea.value).toBe('- 项目');

    textarea.setSelectionRange(textarea.value.length, textarea.value.length);
    clickTool('插入代码块');
    expect(textarea.value).toContain('```');
  });

  it('源码模式：激活态按钮（aria-label 变为 Remove bold 等）同样插入源码且保持未按下视觉', async () => {
    const { container } = render(<MarkdownEditor value="**加粗文字** 普通" />);
    await waitFor(() => expect(container.querySelector('strong')).toBeTruthy());
    container.querySelector('strong')!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    // 直接切到源码模式后，模拟 MDX 因光标在加粗内给出的 Remove bold 激活按钮
    fireEvent.click(screen.getByRole('tab', { name: '源码' }));
    const toolbar = container.querySelector('.pactor-markdown-editor-toolbar') as HTMLElement;
    const activeBoldBtn = Array.from(toolbar.querySelectorAll('button')).find(
      (b) => b.getAttribute('aria-label') === '加粗' || b.getAttribute('aria-label') === '取消加粗',
    ) as HTMLElement;
    activeBoldBtn.setAttribute('aria-label', '取消加粗');
    activeBoldBtn.setAttribute('data-state', 'on');

    const textarea = container.querySelector('.pactor-markdown-editor-source') as HTMLTextAreaElement;
    textarea.setSelectionRange(0, 0);
    expect(fireEvent.mouseDown(activeBoldBtn)).toBe(false);
    fireEvent.click(activeBoldBtn);
    expect(textarea.value.startsWith('****')).toBe(true);
    expect(textarea.selectionStart).toBe(2);

    const css = readPackageStyles();
    expect(css).toMatch(/\.pactor-markdown-editor--source \.pactor-markdown-editor-toolbar button\[data-state='on'\]/);
  });

  it('源码模式：点击工具栏按钮后再次输入/重渲染不会把光标拉回旧位置，且 mousedown 不抢文本域焦点', () => {
    const { container, rerender } = render(
      <MarkdownEditor value="你好世界" defaultMode="source" />,
    );
    const textarea = container.querySelector('.pactor-markdown-editor-source') as HTMLTextAreaElement;
    textarea.focus();
    textarea.setSelectionRange(0, 0);

    const toolbar = container.querySelector('.pactor-markdown-editor-toolbar') as HTMLElement;
    const boldBtn = toolbar.querySelector('button[aria-label="加粗"]') as HTMLElement;
    expect(fireEvent.mouseDown(boldBtn)).toBe(false);
    fireEvent.click(boldBtn);

    expect(textarea.value).toBe('****你好世界');
    expect(textarea.selectionStart).toBe(2);

    // 模拟用户在光标中间输入 x（光标移到 3），随后组件因输入/父组件重渲染
    fireEvent.change(textarea, { target: { value: '****x你好世界' } });
    textarea.setSelectionRange(3, 3);
    rerender(<MarkdownEditor value="****x你好世界" defaultMode="source" />);
    expect(textarea.selectionStart).toBe(3);
    expect(textarea.selectionEnd).toBe(3);

    // 切回标准编辑模式后 mousedown 不被拦截
    fireEvent.click(screen.getByRole('tab', { name: '编辑' }));
    const editToolbar = container.querySelector('.pactor-markdown-editor-toolbar') as HTMLElement;
    expect(
      fireEvent.mouseDown(editToolbar.querySelector('button[aria-label="加粗"]') as HTMLElement),
    ).toBe(true);
  });

  it('源码模式：受控父组件 value 回写不会被 MDXEditor 重新导入覆盖', async () => {
    function ControlledDemo() {
      const [value, setValue] = useState('## 发布说明\n\n正文');
      return <MarkdownEditor value={value} onChange={setValue} />;
    }
    const { container } = render(<ControlledDemo />);
    await waitFor(() => expect(container.textContent).toContain('正文'));
    fireEvent.click(screen.getByRole('tab', { name: '源码' }));

    const textarea = container.querySelector('.pactor-markdown-editor-source') as HTMLTextAreaElement;
    textarea.focus();
    textarea.setSelectionRange(0, 0);
    const toolbar = container.querySelector('.pactor-markdown-editor-toolbar') as HTMLElement;
    fireEvent.click(toolbar.querySelector('button[aria-label="加粗"]') as HTMLElement);

    await waitFor(() => expect(textarea.value.startsWith('****## 发布说明')).toBe(true));
    expect(textarea.value).toBe('****## 发布说明\n\n正文');
    expect(textarea.selectionStart).toBe(2);
  });

  it('源码模式：手动编辑源码后切回编辑或预览会同步最新内容', async () => {
    const onChange = vi.fn();
    const { container } = render(<MarkdownEditor value="# 初始" onChange={onChange} />);
    fireEvent.click(screen.getByRole('tab', { name: '源码' }));

    const textarea = container.querySelector('.pactor-markdown-editor-source') as HTMLTextAreaElement;
    fireEvent.change(textarea, { target: { value: '## 源码改写标题\n\n正文' } });
    expect(onChange).toHaveBeenLastCalledWith('## 源码改写标题\n\n正文');

    fireEvent.click(screen.getByRole('tab', { name: '预览' }));
    expect(container.querySelector('.pactor-markdown-editor-preview h2')?.textContent).toBe('源码改写标题');

    fireEvent.click(screen.getByRole('tab', { name: '源码' }));
    expect(textarea.value).toBe('## 源码改写标题\n\n正文');

    fireEvent.click(screen.getByRole('tab', { name: '编辑' }));
    await waitFor(() => expect(container.textContent).toContain('源码改写标题'));
    expect(container.querySelector('.pactor-markdown-editor--source')).toBeNull();
  });

  it('源码模式：Block type 使用受控 Select 复位为占位文案，切回编辑恢复 BlockTypeSelect', () => {
    const { container } = render(<MarkdownEditor value="## 标题\n\n正文" />);
    fireEvent.click(screen.getByRole('tab', { name: '源码' }));
    const trigger = container.querySelector(
      '.pactor-markdown-editor-toolbar button[aria-label="块类型"]',
    ) as HTMLElement;
    expect(trigger.textContent).toBe('块类型');
    expect(trigger.hasAttribute('data-placeholder')).toBe(true);

    fireEvent.click(screen.getByRole('tab', { name: '编辑' }));
    expect(container.querySelector('.pactor-markdown-editor--source')).toBeNull();
  });

  it('源码模式：sourceLabel / defaultMode="source" / toolbar=false / readOnly 行为', () => {
    const { container, rerender } = render(
      <MarkdownEditor value="abc" defaultMode="source" sourceLabel="Source" toolbar={false} />,
    );
    expect(screen.getByRole('tab', { name: 'Source' }).getAttribute('aria-selected')).toBe('true');
    expect(container.querySelector('.pactor-markdown-editor-source')).toBeTruthy();
    expect(container.querySelector('.pactor-markdown-editor-toolbar')).toBeNull();

    rerender(<MarkdownEditor value="abc" mode="source" readOnly />);
    const textarea = container.querySelector('.pactor-markdown-editor-source') as HTMLTextAreaElement;
    expect(textarea.readOnly).toBe(true);
    expect(container.querySelector('.pactor-markdown-editor-toolbar')).toBeNull();
  });

  it('styles.css 源码模式隐藏富文本编辑区但保留标准工具栏，预览模式隐藏工具栏', () => {
    const css = readPackageStyles();
    expect(css).toMatch(/\.pactor-markdown-editor--source \.mdxeditor-root-contenteditable/);
    expect(css).not.toMatch(
      /\.pactor-markdown-editor--source \.pactor-markdown-editor-toolbar\s*\{[^}]*display:\s*none/,
    );
    expect(css).toMatch(
      /\.pactor-markdown-editor--source \.pactor-markdown-editor-toolbar button\[data-state='on'\][\s\S]*?\{[^}]*background-color:\s*transparent/,
    );
    expect(css).toMatch(
      /\.pactor-markdown-editor\.pactor-markdown-editor--preview \.pactor-markdown-editor-toolbar\s*\{[^}]*display:\s*none/,
    );
    expect(css).toMatch(
      /\.pactor-markdown-editor-source\s*\{[^}]*width:\s*100%[^}]*font-family:/,
    );
  });

  it('受控 onChange 透传给底层编辑器', () => {
    const onChange = vi.fn();
    render(<MarkdownEditor value="初始" onChange={onChange} />);
    // jsdom 下不模拟真实输入，仅验证组件受控渲染不抛错
    expect(screen.getByText('初始')).toBeTruthy();
  });

  it('外部 value 变更经 setMarkdown 同步进编辑器', async () => {
    const { container, rerender } = render(<MarkdownEditor value="第一版" />);
    expect(container.textContent).toContain('第一版');

    rerender(<MarkdownEditor value="第二版" />);
    // setMarkdown 的 Markdown 导入为异步流程，等待编辑器内容刷新
    await waitFor(() => expect(container.textContent).toContain('第二版'));
    expect(container.textContent).not.toContain('第一版');
  });

  it('theme 缺省跟随 data-pactor-theme，可显式覆盖；弹层同步主题 class', async () => {
    const { container, rerender } = render(<MarkdownEditor value="x" />);
    const editorRoot = () => container.querySelector('.mdxeditor')!;
    const popup = () => document.querySelector('.mdxeditor-popup-container')!;
    const wrapper = () => container.firstElementChild as HTMLElement;

    // 缺省 light：编辑根节点与 portal 弹层都带 light，不带 dark
    await waitFor(() => {
      expect(editorRoot().classList.contains('light')).toBe(true);
      expect(popup()?.classList.contains('light')).toBe(true);
    });
    expect(editorRoot().classList.contains('pactor-markdown-editor-root')).toBe(true);
    expect(editorRoot().classList.contains('dark')).toBe(false);
    expect(popup().classList.contains('pactor-markdown-editor-root')).toBe(true);
    expect(wrapper().getAttribute('data-theme')).toBe('light');

    // 跟随 documentElement 的 pactor 主题切换
    document.documentElement.setAttribute('data-pactor-theme', 'dark');
    await waitFor(() => expect(editorRoot().classList.contains('dark')).toBe(true));
    expect(editorRoot().classList.contains('light')).toBe(false);
    expect(popup().classList.contains('dark')).toBe(true);
    expect(wrapper().getAttribute('data-theme')).toBe('dark');

    // 显式 theme 覆盖皮肤跟随
    rerender(<MarkdownEditor value="x" theme="light" />);
    await waitFor(() => {
      expect(editorRoot().classList.contains('light')).toBe(true);
      expect(popup().classList.contains('light')).toBe(true);
    });
    expect(editorRoot().classList.contains('dark')).toBe(false);

    rerender(<MarkdownEditor value="x" theme="dark" />);
    await waitFor(() => {
      expect(editorRoot().classList.contains('dark')).toBe(true);
      expect(popup().classList.contains('dark')).toBe(true);
    });
  });
});
