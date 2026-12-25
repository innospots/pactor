// @vitest-environment jsdom
/**
 * Arc 风格 Mentions（只保留输入区域）契约：
 * 镜像 token 高亮、原子删除/光标跨越、别名与命中高亮、触发边界（邮箱不误触）、
 * Escape 关闭当前触发、maxSuggestions、submitOnEnter（IME/Shift 保护）与纯输入区 DOM。
 */
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useState } from 'react';
import { Mentions as DslMentions } from '../../src/components/components/Mentions/index.js';

import { expectEventState, renderDsl } from './helpers.js';

const options = [
  { label: '张三', value: 'zhangsan', description: '设计负责人', keywords: ['zs'] },
  { label: '李四', value: 'lisi', avatar: 'https://example.com/lisi.png' },
];

function typeAt(ta: HTMLTextAreaElement, value: string) {
  fireEvent.change(ta, { target: { value, selectionStart: value.length, selectionEnd: value.length } });
}

function area() {
  return screen.getByRole('combobox') as HTMLTextAreaElement;
}

describe('Mentions（Arc 优化 · 只保留输入区域）', () => {
  it('独立渲染只保留输入区域：无 label/工具栏/chips 列表，镜像 token 胶囊与 aria-hidden 镜像', () => {
    const { container } = renderDsl({
      type: 'Mentions',
      props: { label: '不应渲染的标签', value: 'hi @zhangsan ', options },
    });
    const root = container.querySelector('[data-slot="mentions"]') as HTMLElement;
    expect(root).toBeTruthy();
    expect(container.querySelector('label')).toBeNull();
    expect(root.querySelectorAll('textarea')).toHaveLength(1);
    // 子节点仅：镜像 backdrop + textarea + sr-only live region
    expect(root.children).toHaveLength(3);
    const token = root.querySelector('.pactor-mentions-token');
    expect(token?.textContent).toBe('@zhangsan');
    expect(root.querySelector('.pactor-mentions-backdrop')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('候选展示辅助说明/头像回退与 <mark> 命中高亮，支持 keywords 别名', () => {
    renderDsl({ type: 'Mentions', props: { options } });
    const ta = area();
    fireEvent.focus(ta);
    typeAt(ta, '@zs');
    const popup = document.querySelector('[data-slot="mentions-popup"]') as HTMLElement;
    expect(popup).not.toBeNull();
    const opt = within(popup).getByRole('option', { name: /张三/ });
    expect(opt.textContent).toContain('设计负责人');
    // label 本身命中片段渲染 <mark>
    typeAt(ta, '@张');
    expect(document.querySelector('.pactor-mentions-option-label mark')?.textContent).toBe('张');
    // 换成 'lisi' 触发头像 img
    typeAt(ta, '@lisi');
    expect(document.querySelector('.pactor-mentions-popup img.pactor-mentions-avatar')).not.toBeNull();
  });

  it('邮箱中间 @ 不触发（非行首/空白边界），空格后 @ 正常触发并锚定角色与 aria-activedescendant', () => {
    renderDsl({ type: 'Mentions', props: { options } });
    const ta = area();
    typeAt(ta, 'mail@z');
    expect(document.querySelector('[data-slot="mentions-popup"]')).toBeNull();
    expect(ta.getAttribute('aria-expanded')).toBe('false');

    typeAt(ta, 'mail @');
    expect(document.querySelector('[data-slot="mentions-popup"]')).not.toBeNull();
    expect(ta.getAttribute('aria-expanded')).toBe('true');
    expect(ta.getAttribute('aria-controls')).toBeTruthy();
    expect(ta.getAttribute('aria-autocomplete')).toBe('list');
    fireEvent.keyDown(ta, { key: 'ArrowDown' });
    expect(ta.getAttribute('aria-activedescendant')).toBeTruthy();
  });

  it('Backspace 相邻 mention 时一次选中整个 token，方向键光标落在 token 内自动吸附到边界', async () => {
    const { context } = renderDsl({
      type: 'Mentions',
      props: { options },
      events: { onChange: { action: 'setState', params: { t: '${event}' } } },
    });
    const ta = area();
    typeAt(ta, '@');
    fireEvent.keyDown(ta, { key: 'Enter' });
    await expectEventState(context, 't', '@zhangsan ');
    // 已插入 '@zhangsan '，token 区间为 0..9
    // 光标放在 token 内（下标 3）
    ta.setSelectionRange(3, 3);
    fireEvent.select(ta, { target: { selectionStart: 3, selectionEnd: 3 } });
    expect(ta.selectionStart === 0 || ta.selectionStart === 9).toBe(true);

    // 光标放到 token 末尾 9，按 Backspace → 选中整段 token
    ta.setSelectionRange(9, 9);
    fireEvent.keyDown(ta, { key: 'Backspace' });
    expect(ta.selectionStart).toBe(0);
    expect(ta.selectionEnd).toBe(9);

    // 模拟浏览器删除选区
    fireEvent.change(ta, { target: { value: ' ' } });
    await expectEventState(context, 't', ' ');
  });

  it('Escape 关闭当前触发的弹层且保留文本，新触发位置再次打开', () => {
    renderDsl({ type: 'Mentions', props: { options } });
    const ta = area();
    typeAt(ta, '@z');
    expect(document.querySelector('[data-slot="mentions-popup"]')).not.toBeNull();
    fireEvent.keyDown(ta, { key: 'Escape' });
    expect(document.querySelector('[data-slot="mentions-popup"]')).toBeNull();
    expect(ta.value).toBe('@z');

    typeAt(ta, '@z @l');
    expect(document.querySelector('[data-slot="mentions-popup"]')).not.toBeNull();
  });

  it('maxSuggestions 限制条数；submitOnEnter 回车提交、Shift+Enter 不提交', () => {
    const onSubmit = vi.fn();
    const { container } = render(
      <MentionsForSubmit onSubmit={onSubmit} />,
    );
    const ta = container.querySelector('textarea') as HTMLTextAreaElement;
    typeAt(ta, '@');
    expect(document.querySelectorAll('[role="option"]')).toHaveLength(2);
    fireEvent.keyDown(ta, { key: 'Escape' });
    expect(document.querySelector('[data-slot="mentions-popup"]')).toBeNull();

    typeAt(ta, '你好');
    fireEvent.keyDown(ta, { key: 'Enter', shiftKey: true });
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.keyDown(ta, { key: 'Enter' });
    expect(onSubmit).toHaveBeenCalledWith('你好');

  });
  it('多触发符 triggers：@ 与 # 在同一输入框内各自匹配对应候选列表与色调', async () => {
    const { context } = renderDsl({
      type: 'Mentions',
      props: {
        triggers: {
          '@': options,
          '#': [
            { label: '前端讨论', value: 'frontend' },
            { label: '产品发布', value: 'release' },
          ],
        },
      },
      events: { onChange: { action: 'setState', params: { text: '${event}' } } },
    });
    const ta = area();

    typeAt(ta, '@');
    expect(document.querySelectorAll('[role="option"]')).toHaveLength(2);
    fireEvent.keyDown(ta, { key: 'Escape' });

    typeAt(ta, '@ #');
    const topicOptions = document.querySelectorAll('[role="option"]');
    expect(topicOptions).toHaveLength(2);
    expect(topicOptions[0]!.textContent).toContain('前端讨论');
    expect(topicOptions[0]!.textContent).not.toContain('张三');
    expect(topicOptions[0]!.querySelector('.lucide-hash')).not.toBeNull();
    fireEvent.keyDown(ta, { key: 'ArrowDown' });
    fireEvent.keyDown(ta, { key: 'Enter' });
    await expectEventState(context, 'text', '@ #release ');

    expect(document.querySelector('.pactor-mentions-token[data-trigger="#"]')?.textContent).toBe('#release');

    typeAt(ta, '@ #release @li');
    expect(document.querySelectorAll('[role="option"]')).toHaveLength(1);
    expect(document.querySelector('[role="option"]')?.textContent).toContain('李四');
  });

  it('triggers 与非空 trigger + options 并存时同名键以 triggers 为准', () => {
    render(
      <DslMentions
        trigger="#"
        options={[{ label: '被覆盖项', value: 'x' }]}
        triggers={{ '#': [{ label: '标签一', value: 'tag1' }] }}
      />,
    );
    const ta = area();
    typeAt(ta, '#');
    expect(screen.getAllByRole('option')).toHaveLength(1);
    expect(screen.getByRole('option').textContent).toContain('标签一');
  });
});

afterEach(cleanup);

function MentionsForSubmit({ onSubmit }: { onSubmit: (v: string) => void }) {
  const [v, setV] = useState('你好');
  return (
    <DslMentions
      value={v}
      options={options}
      maxSuggestions={2}
      submitOnEnter
      onSubmit={onSubmit}
      onChange={setV}
    />
  );
}
