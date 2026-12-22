import { describe, expect, it } from 'vitest';

import { applySourceFormat, buildToolbarLabelMatcher, sourceBlockTypeAction } from '../src/source-format.js';

describe('applySourceFormat（源码工具栏插入 Markdown 语法）', () => {
  it('空选区点击加粗插入成对 **（光标居中），非空选区包裹选中文本', () => {
    const empty = applySourceFormat('abcd', 2, 2, 'bold');
    expect(empty.value).toBe('ab****cd');
    expect(empty.selectionStart).toBe(4);
    expect(empty.selectionEnd).toBe(4);

    const wrapped = applySourceFormat('hello world', 0, 5, 'bold');
    expect(wrapped.value).toBe('**hello** world');
    expect(wrapped.value.slice(wrapped.selectionStart, wrapped.selectionEnd)).toBe('hello');
  });

  it('斜体 / 删除线 / 行内代码无选区时分别插入成对标记且光标居中', () => {
    const italic = applySourceFormat('', 0, 0, 'italic');
    expect(italic).toMatchObject({ value: '**', selectionStart: 1, selectionEnd: 1 });
    expect(applySourceFormat('x', 1, 1, 'strikethrough').value).toBe('x~~~~');
    const code = applySourceFormat('a', 1, 1, 'code');
    expect(code).toMatchObject({ value: 'a``', selectionStart: 2, selectionEnd: 2 });
    expect(applySourceFormat('code', 0, 4, 'code').value).toBe('`code`');
  });

  it('标题 / 引用 / 无序列表 / 任务列表前缀支持多行添加与再次点击取消', () => {
    const heading = applySourceFormat('第一行\n第二行', 0, 7, 'heading');
    expect(heading.value).toBe('## 第一行\n## 第二行');
    const toggled = applySourceFormat(heading.value, 0, heading.value.length, 'heading');
    expect(toggled.value).toBe('第一行\n第二行');

    expect(applySourceFormat('a\nb', 0, 3, 'bulletList').value).toBe('- a\n- b');
    expect(applySourceFormat('a', 0, 1, 'taskList').value).toBe('- [ ] a');
    expect(applySourceFormat('a\nb', 0, 3, 'orderedList').value).toBe('1. a\n2. b');
  });

  it('链接 / 代码块 / 表格 / 分割线插入 Markdown 片段并定位光标', () => {
    const link = applySourceFormat('点这里', 0, 3, 'link');
    expect(link.value).toBe('[点这里](https://example.com)');
    expect(link.value.slice(link.selectionStart, link.selectionEnd)).toBe('https://example.com');

    const code = applySourceFormat('const a = 1;', 0, 12, 'codeBlock');
    expect(code.value).toBe('```\nconst a = 1;\n```');

    const emptyCode = applySourceFormat('', 0, 0, 'codeBlock');
    expect(emptyCode.value).toBe('```\n\n```');
    expect(emptyCode.selectionStart).toBe(4);

    expect(applySourceFormat('段落', 2, 2, 'thematicBreak').value).toBe('段落\n\n---');
    expect(applySourceFormat('', 0, 0, 'table').value).toContain('| --- | --- |');
  });
});

describe('工具栏与下拉选项 → 源码动作映射', () => {
  it('buildToolbarLabelMatcher 映射默认/本地化按钮标签且不拦截下拉触发器', () => {
    const englishMatcher = buildToolbarLabelMatcher((_key, fallback) => fallback);
    expect(englishMatcher('Bold')).toBe('bold');
    expect(englishMatcher('Remove bold')).toBe('bold');
    expect(englishMatcher('Remove code format')).toBe('code');
    expect(englishMatcher('Remove underline')).toBe('underline');
    expect(englishMatcher('Check list')).toBe('taskList');
    expect(englishMatcher('Insert Code Block')).toBe('codeBlock');
    expect(englishMatcher('Undo ⌘Z')).toBe('undo');
    expect(englishMatcher('Block type')).toBeNull();
    expect(englishMatcher(null)).toBeNull();

    const zhLabels: Record<string, string> = {
      'toolbar.bold': '加粗',
      'toolbar.removeBold': '取消加粗',
      'toolbar.undo': '撤销 {{shortcut}}',
    };
    const zhMatcher = buildToolbarLabelMatcher((key, fallback) => zhLabels[key] ?? fallback);
    expect(zhMatcher('加粗')).toBe('bold');
    expect(zhMatcher('取消加粗')).toBe('bold');
    expect(zhMatcher('撤销 ⌘Z')).toBe('undo');
    expect(zhMatcher('Bold')).toBe('bold');
  });

  it('sourceBlockTypeAction 映射标题级别、段落与引用', () => {
    expect(sourceBlockTypeAction('paragraph')).toBe('paragraph');
    expect(sourceBlockTypeAction('quote')).toBe('quote');
    expect(sourceBlockTypeAction('h3')).toBe('heading3');
    expect(sourceBlockTypeAction('h6')).toBe('heading6');
    expect(sourceBlockTypeAction('unknown')).toBeNull();
  });

  it('heading1-6 替换已有标题级别，paragraph 清除标题前缀，underline 插入成对 <u>', () => {
    expect(applySourceFormat('# 标题', 0, 3, 'heading3').value).toBe('### 标题');
    expect(applySourceFormat('普通文本', 0, 4, 'paragraph').value).toBe('普通文本');
    expect(applySourceFormat('## 标题', 0, 4, 'paragraph').value).toBe('标题');
    const u = applySourceFormat('', 0, 0, 'underline');
    expect(u).toMatchObject({ value: '<u></u>', selectionStart: 3, selectionEnd: 3 });
  });
});
