import { useCallback, useEffect, useRef, useState } from 'react';
import { isValidElement, type ReactNode } from 'react';
import { PrismLight as SyntaxHighlighter } from 'react-syntax-highlighter';
import bash from 'react-syntax-highlighter/dist/esm/languages/prism/bash';
import css from 'react-syntax-highlighter/dist/esm/languages/prism/css';
import javascript from 'react-syntax-highlighter/dist/esm/languages/prism/javascript';
import json from 'react-syntax-highlighter/dist/esm/languages/prism/json';
import jsx from 'react-syntax-highlighter/dist/esm/languages/prism/jsx';
import markdown from 'react-syntax-highlighter/dist/esm/languages/prism/markdown';
import markup from 'react-syntax-highlighter/dist/esm/languages/prism/markup';
import python from 'react-syntax-highlighter/dist/esm/languages/prism/python';
import tsx from 'react-syntax-highlighter/dist/esm/languages/prism/tsx';
import typescript from 'react-syntax-highlighter/dist/esm/languages/prism/typescript';
import yaml from 'react-syntax-highlighter/dist/esm/languages/prism/yaml';
import oneDark from 'react-syntax-highlighter/dist/esm/styles/prism/one-dark';
import oneLight from 'react-syntax-highlighter/dist/esm/styles/prism/one-light';

/**
 * 代码语法高亮（技术选型参考 DeepTutor web：react-syntax-highlighter）。
 *
 * 使用 Prism **Light** 构建按需注册常用语言，避免全量语言包拖大体积；
 * 未注册语言的代码块由调用方降级为普通 `<pre><code>`。
 */

const LANGUAGES: Record<string, unknown> = {
  bash,
  css,
  html: markup,
  javascript,
  js: javascript,
  json,
  jsx,
  markdown,
  md: markdown,
  markup,
  python,
  py: python,
  tsx,
  typescript,
  ts: typescript,
  xml: markup,
  yaml,
  yml: yaml,
};

let registered = false;

/** 幂等注册内置语言表（模块加载时由 MarkdownRenderer 触发一次） */
export function registerCodeLanguages(): void {
  if (registered) {
    return;
  }
  registered = true;
  for (const [name, language] of Object.entries(LANGUAGES)) {
    // registerLanguage 同名重复调用会告警，registered 门挡保证只注册一次
    SyntaxHighlighter.registerLanguage(name, language);
  }
}

/** 语言是否已注册（未注册时调用方应降级渲染） */
export function isCodeLanguageRegistered(language: string): boolean {
  return language.toLowerCase() in LANGUAGES;
}

export interface CodeBlockProps {
  language: string;
  children: string;
  /** 是否显示复制按钮（hover 出现），默认 true */
  copyable?: boolean;
  /** 复制按钮无障碍文案（缺省 Copy code；宿主可传入本地化文案） */
  copyLabel?: string;
  /** 复制成功后的无障碍文案（缺省 Copied） */
  copiedLabel?: string;
}

/**
 * 当前是否深色模式：优先读宿主的 data-pactor-theme 三态属性
 *（'dark' 强制暗 / 'light' 强制亮），缺省跟随系统 prefers-color-scheme。
 */
function resolveDarkMode(): boolean {
  if (typeof document === 'undefined') {
    return false;
  }
  const theme = document.documentElement.getAttribute('data-pactor-theme');
  if (theme === 'dark') {
    return true;
  }
  if (theme === 'light') {
    return false;
  }
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  );
}

/** 订阅深色模式变化（data-pactor-theme 属性变更 + 系统主题切换） */
function useDarkMode(): boolean {
  const [dark, setDark] = useState(resolveDarkMode);
  useEffect(() => {
    if (typeof document === 'undefined') {
      return;
    }
    const update = () => setDark(resolveDarkMode());
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-pactor-theme'],
    });
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    media?.addEventListener?.('change', update);
    return () => {
      observer.disconnect();
      media?.removeEventListener?.('change', update);
    };
  }, []);
  return dark;
}

/** 写剪贴板：clipboard API 优先，非安全上下文回退隐藏 textarea + execCommand */
async function writeClipboard(text: string): Promise<boolean> {
  try {
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.clipboard?.writeText === 'function'
    ) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // 剪贴板权限被拒时继续走回退路径
  }
  if (typeof document === 'undefined') {
    return false;
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  textarea.remove();
  return ok;
}

/** 复制状态：成功后 2s 复位；卸载时清理定时器 */
function useCopyState(text: string): {
  copied: boolean;
  copy: () => Promise<void>;
} {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    [],
  );
  const copy = useCallback(async () => {
    if (!(await writeClipboard(text))) return;
    setCopied(true);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setCopied(false), 2000);
  }, [text]);
  return { copied, copy };
}

function CopyIcon(): ReactNode {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
      <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
    </svg>
  );
}

function CheckIcon(): ReactNode {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

/** fenced 代码块高亮渲染（Prism Light + one-light / one-dark 随深浅模式切换）+ 复制按钮 */
export function CodeBlock({
  language,
  children,
  copyable = true,
  copyLabel = 'Copy code',
  copiedLabel = 'Copied',
}: CodeBlockProps) {
  const dark = useDarkMode();
  const code = children.replace(/\n$/, '');
  const { copied, copy } = useCopyState(code);
  return (
    <div data-slot="pactor-code-block" className="pactor-code-block">
      {copyable ? (
        <button
          type="button"
          data-slot="pactor-code-block-copy"
          className="pactor-code-block-copy"
          aria-label={copied ? copiedLabel : copyLabel}
          title={copied ? copiedLabel : copyLabel}
          onClick={() => {
            void copy();
          }}
        >
          {copied ? <CheckIcon /> : <CopyIcon />}
        </button>
      ) : null}
      <SyntaxHighlighter
        language={language.toLowerCase()}
        style={dark ? oneDark : oneLight}
        customStyle={{ margin: 0, background: 'transparent', fontSize: '0.85em' }}
        codeTagProps={{ className: `language-${language.toLowerCase()}` }}
      >
        {code}
      </SyntaxHighlighter>
    </div>
  );
}

/** react-markdown `pre` 覆盖所需的最小组件 props 形状 */
interface MarkdownCodeElementProps {
  className?: string;
  children?: ReactNode;
}

/**
 * 从 `<pre>` 的唯一 `<code>` 子节点提取语言与源码；
 * 非"单 code 子节点"结构或缺少 language class 时返回 null（调用方原样渲染）。
 */
export function extractFencedCode(
  preChildren: ReactNode,
): { language: string; code: string } | null {
  if (!isValidElement<MarkdownCodeElementProps>(preChildren)) {
    return null;
  }
  const { className, children } = preChildren.props;
  const match = /language-([\w-]+)/.exec(className ?? '');
  if (!match) {
    return null;
  }
  return { language: match[1]!, code: String(children ?? '') };
}
