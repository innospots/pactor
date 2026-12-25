// @vitest-environment jsdom
/**
 * InputGroup 组合布局契约：
 * 组合外框统一承载高度与焦点样式（pactor-input-group-box + data-size），
 * 内部 Input（含包裹层或裸 input）与 Text/Button 子节点保持 DOM 结构契约。
 */
import { describe, expect, it } from 'vitest';

import { renderDsl } from './helpers.js';

describe('InputGroup（优化后）', () => {
  it('默认 middle 与自定义 size 传递尺寸标记，作用域类合并到根节点', () => {
    const { container, unmount } = renderDsl({
      type: 'InputGroup',
      props: { className: 'biz-group' },
      children: [{ type: 'Input', props: { placeholder: '搜索' } }],
    });
    const group = container.querySelector('[data-slot="input-group"]') as HTMLElement;
    expect(group.classList.contains('pactor-input-group-box')).toBe(true);
    expect(group.classList.contains('biz-group')).toBe(true);
    expect(group.getAttribute('data-size')).toBe('middle');
    unmount();

    const { container: smallC } = renderDsl({
      type: 'InputGroup',
      props: { size: 'small' },
      children: [{ type: 'Input', props: { placeholder: '搜索' } }],
    });
    expect(smallC.querySelector('[data-slot="input-group"]')?.getAttribute('data-size')).toBe('small');
  });

  it('裸输入（allowClear=false）与前缀/后缀 Text 及按钮共存渲染', () => {
    const { container } = renderDsl({
      type: 'InputGroup',
      children: [
        { type: 'Text', props: { text: 'https://' } },
        { type: 'Input', props: { placeholder: 'example.com', allowClear: false } },
        { type: 'Text', props: { text: '/docs' } },
        { type: 'Button', props: { text: '打开', variant: 'primary' } },
      ],
    });
    const group = container.querySelector('[data-slot="input-group"]') as HTMLElement;
    const texts = group.querySelectorAll('[data-slot="text"]');
    expect(texts).toHaveLength(2);
    expect(texts[0]!.textContent).toBe('https://');
    expect(texts[1]!.textContent).toBe('/docs');
    expect(group.querySelector('[data-slot="input"]')).not.toBeNull();
    expect(group.querySelector('button')?.textContent).toContain('打开');
  });
});
