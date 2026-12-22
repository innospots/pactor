import { forwardRef, useEffect, useId, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';

import { useI18n } from '@pactor-app/runtime';

import {
  applySourceFormat,
  buildToolbarLabelMatcher,
  sourceBlockTypeAction,
  type SourceFormatAction,
} from './source-format.js';
import { createMdxTranslation } from './editor-i18n.js';
import { MarkdownRenderer } from './renderer.js';
import type { MDXEditorMethods, MDXEditorProps } from '@mdxeditor/editor';
import {
  BlockTypeSelect,
  BoldItalicUnderlineToggles,
  codeBlockPlugin,
  codeMirrorPlugin,
  CodeToggle,
  CreateLink,
  headingsPlugin,
  InsertCodeBlock,
  InsertTable,
  InsertThematicBreak,
  linkDialogPlugin,
  linkPlugin,
  listsPlugin,
  ListsToggle,
  markdownShortcutPlugin,
  MDXEditor,
  quotePlugin,
  Select,
  Separator,
  tablePlugin,
  thematicBreakPlugin,
  toolbarPlugin,
  UndoRedo,
} from '@mdxeditor/editor';

/** 工具栏自定义渲染：拿到默认工具栏内容，可包裹 / 替换 */
export type MarkdownEditorToolbarRender = (defaultContents: ReactNode) => ReactNode;

/** 编辑器视图模式：edit 富文本编辑 / source Markdown 源码编辑 / preview Markdown 预览 */
export type MarkdownEditorMode = 'edit' | 'source' | 'preview';

export interface MarkdownEditorProps {
  /** Markdown 源文本（受控） */
  value?: string;
  /** 内容变化回调（编辑器内部每次变更后触发） */
  onChange?: (value: string) => void;
  /** 失焦回调 */
  onBlur?: (event: FocusEvent) => void;
  /** 占位文本 */
  placeholder?: ReactNode;
  /** 只读模式（隐藏工具栏） */
  readOnly?: boolean;
  /** 自动聚焦 */
  autoFocus?: boolean;
  /** 附加 className，与基础 class `pactor-markdown-editor` 并存 */
  className?: string;
  /** 通用：根节点内联样式 */
  style?: CSSProperties;
  /** 主题：缺省跟随 documentElement 的 data-pactor-theme（与库换肤机制一致），可显式覆盖 */
  theme?: 'light' | 'dark';
  /** 是否渲染工具栏，默认 true（readOnly 时强制隐藏） */
  toolbar?: boolean;
  /** 是否显示编辑 / 预览切换栏，默认 true（关闭后仍可通过 mode 受控切换） */
  previewToggle?: boolean;
  /** 受控视图模式（不传则内部维护，默认取 defaultMode） */
  mode?: MarkdownEditorMode;
  /** 非受控初始视图模式，默认 'edit' */
  defaultMode?: MarkdownEditorMode;
  /** 用户点击切换视图模式回调；DSL events.onModeChange 中以 ${event} 引用模式字符串 */
  onModeChange?: (mode: MarkdownEditorMode) => void;
  /** 编辑页签文案，缺省取 i18n 词条 pactor.markdownEditor.mode.edit（zh-CN 为 '编辑'） */
  editLabel?: string;
  /** 预览页签文案，缺省取 i18n 词条 pactor.markdownEditor.mode.preview（zh-CN 为 '预览'） */
  previewLabel?: string;
  /** 源码页签文案，缺省取 i18n 词条 pactor.markdownEditor.mode.source（zh-CN 为 '源码'） */
  sourceLabel?: string;
  /** 自定义工具栏内容：参数为默认工具栏节点 */
  renderToolbar?: MarkdownEditorToolbarRender;
  /**
   * 追加的 MDXEditor 插件（插在默认插件集之后）。
   * 默认插件集：headings / lists / quote / thematicBreak / link(+dialog) /
   * table / codeBlock(+codeMirror) / markdownShortcut，以及工具栏。
   */
  plugins?: MDXEditorProps['plugins'];
  /** 透传给底层 MDXEditor 的其余 props（会被上述显式 props 覆盖） */
  editorProps?: Omit<
    MDXEditorProps,
    'markdown' | 'onChange' | 'onBlur' | 'readOnly' | 'autoFocus' | 'placeholder' | 'plugins'
  >;
}

/** 读取并跟随 pactor 主题（documentElement 的 data-pactor-theme，缺省 light） */
function usePactorTheme(): 'light' | 'dark' {
  const read = (): 'light' | 'dark' =>
    typeof document !== 'undefined' &&
    document.documentElement.getAttribute('data-pactor-theme') === 'dark'
      ? 'dark'
      : 'light';
  const [theme, setTheme] = useState<'light' | 'dark'>(read);
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const observer = new MutationObserver(() => setTheme(read()));
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-pactor-theme'],
    });
    return () => observer.disconnect();
  }, []);
  return theme;
}

const renderDefaultToolbarContents = (
  blockTypeSelect: ReactNode,
): ReactNode => (
  <>
    <UndoRedo />
    <Separator />
    <BoldItalicUnderlineToggles />
    <CodeToggle />
    <Separator />
    <ListsToggle />
    <Separator />
    {blockTypeSelect}
    <Separator />
    <CreateLink />
    <InsertTable />
    <InsertThematicBreak />
    <InsertCodeBlock />
  </>
);

/**
 * Markdown 富文本编辑器：基于 @mdxeditor/editor（Lexical 内核）封装，
 * 受控 `value` / `onChange`，默认带 GFM 常用插件与工具栏，并内置编辑 / 源码 / 预览切换栏
 * （源码态直接编辑 Markdown 源文本，工具栏按钮在光标处插入对应 Markdown 语法；
 * 预览态复用 MarkdownRenderer，`previewToggle={false}` 可隐藏切换栏）。
 *
 * 样式：使用方需引入 `@mdxeditor/editor/style.css`（编辑器自身样式），
 * 容器外观与切换栏 / 列表样式见包根 `styles.css`
 * （`import '@pactor-app/markdown/styles.css'`），可被宿主主题覆盖。
 *
 * 注意：编辑器体积较大且依赖浏览器 DOM API，SSR 场景请动态导入
 * （如 next/dynamic 的 `ssr: false`）。
 */
export const MarkdownEditor = forwardRef<MDXEditorMethods, MarkdownEditorProps>(
  function MarkdownEditor(
    {
      value = '',
      onChange,
      onBlur,
      placeholder,
      readOnly = false,
      autoFocus,
      className,
      style,
      theme,
      toolbar = true,
      previewToggle = true,
      mode,
      defaultMode = 'edit',
      onModeChange,
      editLabel,
      previewLabel,
      sourceLabel,
      renderToolbar,
      plugins,
      editorProps,
    },
    ref,
  ) {
    const { t, locale } = useI18n();
    const editTabLabel = editLabel ?? t('pactor.markdownEditor.mode.edit');
    const sourceTabLabel = sourceLabel ?? t('pactor.markdownEditor.mode.source');
    const previewTabLabel = previewLabel ?? t('pactor.markdownEditor.mode.preview');
    const blockTypePlaceholder = t('pactor.markdownEditor.blockType.placeholder');
    const blockTypeTooltip = t('pactor.markdownEditor.blockType.tooltip');
    const showToolbar = toolbar && !readOnly;
    const [innerMode, setInnerMode] = useState<MarkdownEditorMode>(defaultMode);
    const activeMode = mode ?? innerMode;
    const isPreview = activeMode === 'preview';
    const isSource = activeMode === 'source';
    const containerClass = [
      'pactor-markdown-editor',
      className,
      isPreview ? 'pactor-markdown-editor--preview' : '',
      isSource ? 'pactor-markdown-editor--source' : '',
    ]
      .filter(Boolean)
      .join(' ');

    const pactorTheme = usePactorTheme();
    const resolvedTheme = theme ?? pactorTheme;
    /** 每个编辑器实例的稳定 class：用于定位其编辑根节点与 portal 弹层 */
    const instanceId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
    const instanceClass = `pactor-markdown-editor-instance-${instanceId}`;
    /**
     * MDXEditor 的 className 会同时下发到编辑根节点与 portal 的
     * `.mdxeditor-popup-container`（下拉 / 链接弹层）。这里只放稳定 class：
     * className 变化会触发 MDXEditor 重建 portal 容器，打开中的 Radix 下拉
     * 会丢失挂载点；因此明暗 class 改由 effect 原地切换，弹层节点在主题
     * 切换时保持不变。编辑器根节点 / 弹层可能晚于本组件挂载（Lexical
     * 初始化、portal 创建），用 MutationObserver 在节点出现时补上主题 class。
     */
    const mdxEditorClassName = [
      'pactor-markdown-editor-root',
      instanceClass,
      editorProps?.className,
    ]
      .filter(Boolean)
      .join(' ');

    useEffect(() => {
      if (typeof document === 'undefined') return;
      const selector = `.${instanceClass}`;
      const applyTheme = () => {
        document.querySelectorAll<HTMLElement>(selector).forEach((element) => {
          element.classList.toggle('dark', resolvedTheme === 'dark');
          element.classList.toggle('light', resolvedTheme === 'light');
        });
      };
      applyTheme();
      const observer = new MutationObserver((records) => {
        for (const record of records) {
          for (const node of record.addedNodes) {
            if (
              node instanceof Element &&
              (node.matches(selector) || node.querySelector(selector))
            ) {
              applyTheme();
              return;
            }
          }
        }
      });
      observer.observe(document.body, { childList: true, subtree: true });
      return () => observer.disconnect();
    }, [instanceClass, resolvedTheme]);

    /**
     * 受控同步：MDXEditor 的 markdown prop 仅作挂载初始值，
     * 外部 value 变化（DSL state 回写、父组件重设）经 setMarkdown 同步；
     * lastEmitted 记录最近一次由编辑器自身发出的值，用户输入回流时不重复导入，
     * 避免光标跳动。
     */
    const innerRef = useRef<MDXEditorMethods>(null);
    useImperativeHandle(ref, () => innerRef.current!, []);
    const lastEmittedRef = useRef(value);
    const [latestMarkdown, setLatestMarkdown] = useState(value);
    useEffect(() => {
      if (value !== lastEmittedRef.current) {
        lastEmittedRef.current = value;
        setLatestMarkdown(value);
        innerRef.current?.setMarkdown(value);
      }
    }, [value]);
    const latestMarkdownRef = useRef(latestMarkdown);
    latestMarkdownRef.current = latestMarkdown;
    const handleChange = (next: string) => {
      // 源码模式下隐藏富文本区；MDXEditor 若因受控 value 回流等原因触发
      // 重新导出，会规范化标记（如 - 改 *）并覆盖正在编辑的源码，这里忽略。
      if (activeMode === 'source') return;
      lastEmittedRef.current = next;
      setLatestMarkdown(next);
      onChange?.(next);
    };
    const containerRef = useRef<HTMLDivElement>(null);
    const sourceTextareaRef = useRef<HTMLTextAreaElement>(null);
    const pendingSourceSelectionRef = useRef<{ start: number; end: number } | null>(null);
    const lastSourceSelectionRef = useRef<{ start: number; end: number } | null>(null);
    useLayoutEffect(() => {
      const selection = pendingSourceSelectionRef.current;
      if (!selection) return;
      // 一次性消费：应用后立即清空，避免后续输入触发的重渲染把光标拉回旧位置
      pendingSourceSelectionRef.current = null;
      lastSourceSelectionRef.current = selection;
      const textarea = sourceTextareaRef.current;
      if (!textarea) return;
      textarea.focus();
      textarea.setSelectionRange(selection.start, selection.end);
    });

    const handleSourceChange = (next: string) => {
      lastEmittedRef.current = next;
      setLatestMarkdown(next);
      onChange?.(next);
    };
    const handleSourceAction = (action: SourceFormatAction) => {
      if (readOnly) return;
      const textarea = sourceTextareaRef.current;
      const start = textarea?.selectionStart ?? latestMarkdown.length;
      const end = textarea?.selectionEnd ?? latestMarkdown.length;
      const result = applySourceFormat(latestMarkdown, start, end, action, {
        linkText: t('pactor.markdownEditor.source.linkText'),
        tableHeader1: t('pactor.markdownEditor.source.tableHeader1'),
        tableHeader2: t('pactor.markdownEditor.source.tableHeader2'),
        tableCell: t('pactor.markdownEditor.source.tableCell'),
      });
      pendingSourceSelectionRef.current = {
        start: result.selectionStart,
        end: result.selectionEnd,
      };
      handleSourceChange(result.value);
    };
    const isSourceRef = useRef(isSource);
    isSourceRef.current = isSource;
    const handleSourceBlockTypeChange = (value: string) => {
      const action = sourceBlockTypeAction(value);
      if (!action) return;
      handleSourceAction(action);
      // Radix Select 收起弹层的收尾阶段可能把焦点移出文本域，等其结束后恢复焦点与光标
      window.setTimeout(() => {
        if (!isSourceRef.current) return;
        const textarea = sourceTextareaRef.current;
        const selection = lastSourceSelectionRef.current;
        if (!textarea || !selection) return;
        textarea.focus();
        textarea.setSelectionRange(selection.start, selection.end);
      }, 0);
    };

    /**
     * 源码模式复用标准 MDX 工具栏：在捕获阶段拦截工具栏按钮点击转为源码插入，
     * 阻止事件进入 React / Radix 处理器，不触发富文本命令。下拉触发器（role="combobox"）
     * 不拦截；源码态的 Block type 由 renderDefaultToolbarContents 替换为受控的 Select 原语，
     * 始终复位为占位文案，其选项选择经 React onChange 回调直接插入源码。
     */
    const mdxTranslation = createMdxTranslation(t);
    const toolbarMatcher = buildToolbarLabelMatcher((key, fallback) =>
      mdxTranslation(key, fallback),
    );
    const sourceToolbarApiRef = useRef({ handleSourceAction, handleSourceChange, toolbarMatcher });
    sourceToolbarApiRef.current = { handleSourceAction, handleSourceChange, toolbarMatcher };
    useEffect(() => {
      if (!isSource || typeof document === 'undefined') return;
      const rootElement = containerRef.current;

      const isLeafToolbarButton = (target: EventTarget | null): HTMLButtonElement | null => {
        if (!(target instanceof Element)) return null;
        const button = target.closest('button');
        if (!button || !rootElement?.contains(button)) return null;
        if (!button.closest('.pactor-markdown-editor-toolbar')) return null;
        if (button.getAttribute('role') === 'combobox') return null;
        return button;
      };

      // mousedown 阶段阻止焦点移入按钮，使文本域始终持有光标与选区
      const onToolbarMouseDownCapture = (event: MouseEvent) => {
        if (!isLeafToolbarButton(event.target)) return;
        event.preventDefault();
        event.stopPropagation();
      };

      const onToolbarClickCapture = (event: MouseEvent) => {
        const button = isLeafToolbarButton(event.target);
        if (!button) return;
        // 未识别的上下文工具栏按钮同样拦截，禁止在源码态改动隐藏的富文本实例
        event.preventDefault();
        event.stopPropagation();
        const matched = sourceToolbarApiRef.current.toolbarMatcher(button.getAttribute('aria-label'));
        if (!matched) return;
        if (matched === 'undo' || matched === 'redo') {
          const textarea = sourceTextareaRef.current;
          if (!textarea || button.getAttribute('data-disabled') !== null || button.disabled) return;
          textarea.focus();
          document.execCommand(matched);
          sourceToolbarApiRef.current.handleSourceChange(textarea.value);
          return;
        }
        sourceToolbarApiRef.current.handleSourceAction(matched);
      };

      rootElement?.addEventListener('mousedown', onToolbarMouseDownCapture, true);
      rootElement?.addEventListener('click', onToolbarClickCapture, true);
      return () => {
        rootElement?.removeEventListener('mousedown', onToolbarMouseDownCapture, true);
        rootElement?.removeEventListener('click', onToolbarClickCapture, true);
      };
    }, [isSource]);

    const mdxLocaleKey = [
      locale,
      editTabLabel,
      sourceTabLabel,
      previewTabLabel,
      blockTypePlaceholder,
      mdxTranslation('toolbar.bold', 'Bold'),
    ].join('|');

    const sourceBlockTypeItems = [
      { label: t('pactor.markdownEditor.blockType.paragraph'), value: 'paragraph' },
      { label: t('pactor.markdownEditor.blockType.quote'), value: 'quote' },
      ...[1, 2, 3, 4, 5, 6].map((level) => ({
        label: t('pactor.markdownEditor.blockType.heading', { level }),
        value: `h${level}`,
      })),
    ];
    const blockTypeSelectNode = isSource ? (
      <Select
        value=""
        onChange={handleSourceBlockTypeChange}
        triggerTitle={blockTypeTooltip}
        placeholder={blockTypePlaceholder}
        items={sourceBlockTypeItems}
      />
    ) : (
      <BlockTypeSelect />
    );

    const handleModeChange = (nextMode: MarkdownEditorMode) => {
      if (nextMode === activeMode) return;
      if (activeMode === 'source' && nextMode !== 'source') {
        pendingSourceSelectionRef.current = null;
        innerRef.current?.setMarkdown(latestMarkdown);
      }
      if (mode === undefined) setInnerMode(nextMode);
      onModeChange?.(nextMode);
    };

    return (
      <div
        ref={containerRef}
        className={containerClass}
        style={{
          '--pactor-markdown-editor-blocktype-placeholder': JSON.stringify(blockTypePlaceholder),
          ...style,
        } as CSSProperties}
        data-theme={resolvedTheme}
      >
        {previewToggle ? (
          <div className="pactor-markdown-editor-modebar">
            <div className="pactor-markdown-editor-modeswitch" role="tablist">
              <button
                type="button"
                role="tab"
                className="pactor-markdown-editor-modebtn"
                aria-selected={activeMode === 'edit'}
                onClick={() => handleModeChange('edit')}
              >
                {editTabLabel}
              </button>
              <button
                type="button"
                role="tab"
                className="pactor-markdown-editor-modebtn"
                aria-selected={isSource}
                onClick={() => handleModeChange('source')}
              >
                {sourceTabLabel}
              </button>
              <button
                type="button"
                role="tab"
                className="pactor-markdown-editor-modebtn"
                aria-selected={isPreview}
                onClick={() => handleModeChange('preview')}
              >
                {previewTabLabel}
              </button>
            </div>
          </div>
        ) : null}
        <MDXEditor
          key={mdxLocaleKey}
          ref={innerRef}
          markdown={latestMarkdownRef.current}
          translation={mdxTranslation}
          onChange={handleChange}
          onBlur={onBlur}
          readOnly={readOnly}
          autoFocus={autoFocus}
          placeholder={placeholder}
          contentEditableClassName="pactor-markdown-editor-content"
          plugins={[
            headingsPlugin(),
            listsPlugin(),
            quotePlugin(),
            thematicBreakPlugin(),
            linkPlugin(),
            linkDialogPlugin(),
            tablePlugin(),
            codeBlockPlugin({ defaultCodeBlockLanguage: '' }),
            codeMirrorPlugin({
              codeBlockLanguages: {
                '': 'Plain text',
                js: 'JavaScript',
                ts: 'TypeScript',
                tsx: 'TSX',
                css: 'CSS',
                html: 'HTML',
                json: 'JSON',
                yaml: 'YAML',
                bash: 'Bash',
                python: 'Python',
                go: 'Go',
                rust: 'Rust',
                sql: 'SQL',
              },
            }),
            markdownShortcutPlugin(),
            ...(showToolbar
              ? [
                  toolbarPlugin({
                    toolbarClassName: 'pactor-markdown-editor-toolbar',
                    toolbarContents: () => {
                      const contents = renderDefaultToolbarContents(blockTypeSelectNode);
                      return renderToolbar ? renderToolbar(contents) : contents;
                    },
                  }),
                ]
              : []),
            ...(plugins ?? []),
          ]}
          {...editorProps}
          className={mdxEditorClassName}
        />
        {isSource ? (
          <textarea
            ref={sourceTextareaRef}
            className="pactor-markdown-editor-source"
            aria-label={t('pactor.markdownEditor.source.ariaLabel')}
            value={latestMarkdown}
            onChange={(event) => handleSourceChange(event.target.value)}
            readOnly={readOnly}
            placeholder={typeof placeholder === 'string' ? placeholder : undefined}
            spellCheck={false}
            rows={12}
          />
        ) : null}
        {isPreview ? (
          <div className="pactor-markdown-editor-preview">
            <MarkdownRenderer content={latestMarkdown} />
          </div>
        ) : null}
      </div>
    );
  },
);
