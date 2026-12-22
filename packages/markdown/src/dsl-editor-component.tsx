import type { CSSProperties } from 'react';

import { MarkdownEditor, type MarkdownEditorMode } from './editor.js';

export interface MarkdownEditorDslComponentProps {
  /**
   * Markdown 内容（DSL props.value）。
   * `${state.xxx}` 等表达式由 Renderer 在 props 下发前解析；
   * 外部 value 变化经 setMarkdown 同步进编辑器（见 MarkdownEditor）。
   */
  value?: string;
  /** 占位文本 */
  placeholder?: string;
  /** 只读模式（隐藏工具栏；权限 denied 策略 readonly 注入同名字段） */
  readOnly?: boolean;
  /** 是否渲染工具栏，默认 true */
  toolbar?: boolean;
  /** 是否显示编辑 / 预览切换栏，默认 true */
  previewToggle?: boolean;
  /** 受控视图模式（'edit' | 'source' | 'preview'），可绑定 state 表达式 */
  mode?: MarkdownEditorMode;
  /** 非受控初始视图模式，默认 'edit' */
  defaultMode?: MarkdownEditorMode;
  /** 切换视图模式回调（DSL events.onModeChange 绑定注入，${event} 为模式字符串） */
  onModeChange?: (mode: MarkdownEditorMode) => void;
  /** 编辑页签文案，默认 '编辑' */
  editLabel?: string;
  /** 预览页签文案，默认 '预览' */
  previewLabel?: string;
  /** 源码页签文案，默认 '源码' */
  sourceLabel?: string;
  /** 自动聚焦 */
  autoFocus?: boolean;
  /**
   * 内容变化回调（由 DSL events.onChange 绑定注入）：
   * 事件对象为新的 Markdown 字符串，action 中以 `${event}` 引用。
   */
  onChange?: (value: string) => void;
  /** 通用：根节点 class（与基础 class 并存） */
  className?: string;
  /** 通用：根节点内联样式 */
  style?: CSSProperties;
  /** 主题：缺省跟随 data-pactor-theme，可显式覆盖 */
  theme?: 'light' | 'dark';
}

/**
 * DSL 组件适配：`{ type: 'MarkdownEditor', props: { value }, events: { onChange } }`。
 * 仅做 props 透传，编辑能力全部委托给 MarkdownEditor。
 * 典型用法：value 绑定 state 表达式，onChange action 把 `${event}` 写回同一 state。
 */
export function MarkdownEditorDslComponent({
  value,
  placeholder,
  readOnly,
  toolbar,
  previewToggle,
  mode,
  defaultMode,
  onModeChange,
  editLabel,
  previewLabel,
  sourceLabel,
  autoFocus,
  onChange,
  className,
  style,
  theme,
}: MarkdownEditorDslComponentProps) {
  return (
    <MarkdownEditor
      value={value}
      placeholder={placeholder}
      readOnly={readOnly}
      toolbar={toolbar}
      previewToggle={previewToggle}
      mode={mode}
      defaultMode={defaultMode}
      onModeChange={onModeChange}
      editLabel={editLabel}
      previewLabel={previewLabel}
      sourceLabel={sourceLabel}
      autoFocus={autoFocus}
      onChange={onChange}
      className={className}
      style={style}
      theme={theme}
    />
  );
}
