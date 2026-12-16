// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  CodeBlock,
  isCodeLanguageRegistered,
  registerCodeLanguages,
} from '../src/code-block.js';
import { MarkdownRenderer } from '../src/index.js';
import './setup.js';

registerCodeLanguages();

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** CodeBlock 语言注册与复制按钮（spec: markdown-renderer / 代码块增强） */
describe('CodeBlock 语言注册', () => {
  it('html / xml / markup 已注册（Prism markup 语言包）', () => {
    expect(isCodeLanguageRegistered('html')).toBe(true);
    expect(isCodeLanguageRegistered('HTML')).toBe(true);
    expect(isCodeLanguageRegistered('xml')).toBe(true);
    expect(isCodeLanguageRegistered('markup')).toBe(true);
  });

  it('html 围栏代码块走高亮渲染（language class + token 化）', () => {
    const { container } = render(
      <MarkdownRenderer
        content={'```html\n<div class="demo">你好</div>\n```'}
      />,
    );
    const code = container.querySelector('pre code')!;
    expect(code.className).toContain('language-html');
    expect(code.textContent).toContain('<div class="demo">你好</div>');
    // 经 Prism 高亮（token 化），不是纯文本降级
    expect(code.querySelector('span.token')).toBeTruthy();
    // html 源码不会被解析为真实元素
    expect(code.querySelector('div.demo')).toBeNull();
  });
});

describe('CodeBlock 复制按钮', () => {
  function mockClipboard() {
    const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue();
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    return writeText;
  }

  it('默认渲染复制按钮，点击写入剪贴板并切换为已复制态', async () => {
    const writeText = mockClipboard();
    const { container } = render(
      <CodeBlock language="bash">pnpm build</CodeBlock>,
    );
    const button = screen.getByRole('button', { name: 'Copy code' });
    expect(
      container.querySelector('[data-slot=pactor-code-block-copy]'),
    ).toBe(button);
    fireEvent.click(button);
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith('pnpm build');
    });
    await screen.findByRole('button', { name: 'Copied' });
  });

  it('copyable=false 不渲染复制按钮', () => {
    const { container } = render(
      <CodeBlock language="bash" copyable={false}>
        pnpm build
      </CodeBlock>,
    );
    expect(
      container.querySelector('[data-slot=pactor-code-block-copy]'),
    ).toBeNull();
  });

  it('剪贴板不可用时按钮保持初始态（静默忽略）', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      value: undefined,
      configurable: true,
    });
    // execCommand 回退在 jsdom 中不可用 → 返回 false
    document.execCommand = undefined as unknown as typeof document.execCommand;
    render(<CodeBlock language="bash">pnpm build</CodeBlock>);
    const button = screen.getByRole('button', { name: 'Copy code' });
    fireEvent.click(button);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Copy code' })).toBeTruthy();
    });
  });
});
