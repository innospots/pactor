import { useI18n } from '@pactor-app/runtime';
import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react';

import { cn } from '../../lib/utils.js';
import { Button } from '@pactor-app/ui/ui';
import { Icon } from '@pactor-app/ui/components';

/** Agent 提问选项 */
export interface AgentQuestionOption {
  id: string;
  label: string;
  description?: string;
  /** 图标名（ui Icon 白名单） */
  icon?: string;
}

/** Agent 提问的推荐项 */
export interface AgentQuestionSuggestion {
  optionId: string;
  reason?: string;
}

/** 回答结果：选项 id 列表 + 其他自由输入 */
export interface AgentQuestionAnswer {
  optionIds: string[];
  other?: string;
}

/** 提问卡状态机 */
export type AgentQuestionStatus = 'pending' | 'answered' | 'delegated';

export interface AgentQuestionProps {
  /** 问题文本 */
  question: string;
  /** 问题补充说明 */
  description?: string;
  /** 选项列表 */
  options?: AgentQuestionOption[];
  /** 多选（缺省单选；两种模式都经确定按钮提交） */
  multiple?: boolean;
  /** 允许自由输入（展示「其他…」卡片；选项为空时自动启用） */
  allowOther?: boolean;
  /** agent 推荐项（高亮并展示理由） */
  suggested?: AgentQuestionSuggestion;
  /** 受控状态（提供即受控） */
  status?: AgentQuestionStatus;
  /** 受控选中的选项 id（提供即受控，主要用于多选） */
  selected?: string[];
  /** 选中项变化 */
  onSelectedChange?: (optionIds: string[]) => void;
  /** 受控回答（answered / delegated 展示用） */
  answer?: AgentQuestionAnswer;
  /** 提交回答（点击确定按钮提交；自由输入也可用 Enter） */
  onSubmit?: (answer: AgentQuestionAnswer) => void;
  /** 让 agent 自行决定 */
  onDelegate?: () => void;
  /** 撤销已回答 / 已委托状态，回到 pending */
  onUndo?: () => void;
  /** 通用：根节点 class（与内置样式合并） */
  className?: string;
  /** 通用：根节点内联样式 */
  style?: CSSProperties;
}

/** 单选圆点 / 多选勾选框 */
function SelectionIndicator({
  selected,
  multiple,
}: {
  selected: boolean;
  multiple: boolean;
}) {
  return (
    <span
      aria-hidden="true"
      data-slot="agent-question-indicator"
      data-selected={selected || undefined}
      className={cn(
        'mt-0.5 flex size-5 shrink-0 items-center justify-center border transition-colors',
        multiple ? 'rounded-[5px]' : 'rounded-full',
        selected
          ? 'border-primary bg-primary text-primary-foreground'
          : 'border-muted-foreground/40 bg-background text-transparent group-hover:border-primary/50',
      )}
    >
      {multiple ? (
        <Icon name="check" size={12} strokeWidth={3} />
      ) : (
        <span
          className={cn(
            'size-2 rounded-full transition-colors',
            selected ? 'bg-primary-foreground' : 'bg-transparent',
          )}
        />
      )}
    </span>
  );
}

/**
 * AgentQuestion：agent 向用户提问的交互卡。
 *
 * - 单选（`radiogroup`）/ 多选（`group`）都只标记选中，经确定按钮统一提交
 * - `suggested` 推荐项高亮并展示理由
 * - `allowOther` 提供「其他…」自定义输入（展开输入框，Enter 提交、
 *   Shift+Enter 换行、Esc 收起；选项为空时自动启用）
 * - 「让 agent 决定」进入 delegated；已回答 / 已委托可 Undo 并展示答案 chips
 * - 方向键在选项间移动焦点（roving tabindex），Home / End 到首尾
 * - 状态跟读经 `role="status" aria-live="polite"` 播报
 *
 * 同时作为 DSL 组件注册（registerChatComponents），可被 LLM 生成的
 * DSL 直接使用。
 */
export function AgentQuestion({
  question,
  description,
  options = [],
  multiple = false,
  allowOther = false,
  suggested,
  status: statusProp,
  selected: selectedProp,
  onSelectedChange,
  answer: answerProp,
  onSubmit,
  onDelegate,
  onUndo,
  className,
  style,
}: AgentQuestionProps) {
  const { t } = useI18n();
  const titleId = useId();
  const descId = useId();
  const otherInputId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const otherButtonRef = useRef<HTMLButtonElement>(null);
  const otherInputRef = useRef<HTMLTextAreaElement>(null);
  const prevStatusRef = useRef<AgentQuestionStatus | undefined>(statusProp);

  const [innerStatus, setInnerStatus] = useState<AgentQuestionStatus>('pending');
  const statusControlled = statusProp !== undefined;
  const status = statusControlled ? statusProp : innerStatus;

  const [innerSelected, setInnerSelected] = useState<string[]>([]);
  const selectedControlled = selectedProp !== undefined;
  const selected = selectedControlled ? selectedProp : innerSelected;

  const [other, setOther] = useState('');
  const [otherOpen, setOtherOpen] = useState(false);
  const [innerAnswer, setInnerAnswer] = useState<AgentQuestionAnswer | undefined>();
  const answer = answerProp ?? innerAnswer;
  const [announcement, setAnnouncement] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  // 选项为空时也必须能回答：自动启用自由输入
  const otherEnabled = allowOther || options.length === 0;
  // 选项总数（含「其他」卡片）用于 roving tabindex
  const optionCount = options.length + (otherEnabled ? 1 : 0);

  useEffect(() => {
    const previous = prevStatusRef.current;
    prevStatusRef.current = status;
    if (status === 'pending' && previous !== undefined && previous !== 'pending') {
      // 外部撤销后重置本地输入
      setOther('');
      setOtherOpen(false);
      setInnerAnswer(undefined);
      setActiveIndex(0);
      setAnnouncement('');
    }
  }, [status]);

  useEffect(() => {
    if (otherOpen) otherInputRef.current?.focus();
  }, [otherOpen]);

  const setStatus = (next: AgentQuestionStatus): void => {
    if (!statusControlled) setInnerStatus(next);
  };

  const setSelected = (next: string[]): void => {
    if (!selectedControlled) setInnerSelected(next);
    onSelectedChange?.(next);
  };

  const submit = (next: AgentQuestionAnswer): void => {
    setInnerAnswer(next);
    setStatus('answered');
    onSubmit?.(next);
    const labels = next.optionIds
      .map((id) => options.find((option) => option.id === id)?.label ?? id)
      .concat(next.other ? next.other : [])
      .join(', ');
    setAnnouncement(t('pactor.chat.agentQuestion.answer', { answer: labels }));
  };

  const trimmedOther = other.trim();
  const hasCustom = otherOpen && trimmedOther.length > 0;
  const selectionCount = selected.length + (hasCustom ? 1 : 0);
  const submitDisabled = selected.length === 0 && !hasCustom;

  const chooseOption = (option: AgentQuestionOption): void => {
    if (status !== 'pending') return;
    if (multiple) {
      const wasSelected = selected.includes(option.id);
      const next = wasSelected
        ? selected.filter((id) => id !== option.id)
        : [...selected, option.id];
      setSelected(next);
      setAnnouncement(
        t(
          wasSelected
            ? 'pactor.chat.agentQuestion.deselected'
            : 'pactor.chat.agentQuestion.selected',
          { option: option.label },
        ),
      );
    } else {
      // 单选只标记选中，经确定按钮提交；若此前展开了自定义输入，一并收起
      setOtherOpen(false);
      setOther('');
      setSelected([option.id]);
      setAnnouncement(
        t('pactor.chat.agentQuestion.selected', { option: option.label }),
      );
    }
  };

  const openOther = (): void => {
    if (status !== 'pending') return;
    if (!multiple && selected.length > 0) {
      // 单选下切到自定义回答时，取消已选项
      setSelected([]);
    }
    setOtherOpen(true);
    setActiveIndex(options.length);
  };

  const closeOther = (): void => {
    setOtherOpen(false);
    setOther('');
    setAnnouncement('');
    otherButtonRef.current?.focus();
  };

  const submitCustom = (): void => {
    if (!trimmedOther) return;
    if (multiple) {
      submit({ optionIds: selected, other: trimmedOther });
    } else {
      submit({ optionIds: [], other: trimmedOther });
    }
  };

  const submitCurrent = (): void => {
    if (submitDisabled) return;
    if (hasCustom) {
      submitCustom();
      return;
    }
    submit({ optionIds: selected });
  };

  const delegate = (): void => {
    if (status !== 'pending') return;
    setStatus('delegated');
    setAnnouncement(t('pactor.chat.agentQuestion.delegated'));
    onDelegate?.();
  };

  const undo = (): void => {
    setStatus('pending');
    setInnerAnswer(undefined);
    setSelected([]);
    setOther('');
    setOtherOpen(false);
    setActiveIndex(0);
    setAnnouncement('');
    onUndo?.();
  };

  const focusOption = (index: number): void => {
    const buttons = containerRef.current?.querySelectorAll<HTMLElement>(
      '[data-slot="agent-question-option"]',
    );
    const next = Math.min(Math.max(index, 0), (buttons?.length ?? 1) - 1);
    setActiveIndex(next);
    buttons?.[next]?.focus();
  };

  const handleOptionKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ): void => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault();
      focusOption(index + 1);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault();
      focusOption(index - 1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      focusOption(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      focusOption(optionCount - 1);
    }
  };

  const resolvedAnswer =
    answer ??
    (status === 'answered'
      ? { optionIds: selected, other: other || undefined }
      : undefined);

  const answerItems = resolvedAnswer
    ? [
        ...resolvedAnswer.optionIds.map((id) => ({
          id,
          label: options.find((option) => option.id === id)?.label ?? id,
          custom: false,
        })),
        ...(resolvedAnswer.other
          ? [{ id: '__other__', label: resolvedAnswer.other, custom: true }]
          : []),
      ]
    : [];
  const answerLabel = answerItems.map((item) => item.label).join(', ');

  if (status !== 'pending') {
    return (
      <div
        data-slot="agent-question"
        data-status={status}
        className={cn(
          'flex flex-col gap-2 rounded-xl border border-border bg-card p-3 text-card-foreground shadow-sm',
          className,
        )}
        style={style}
      >
        <p className="sr-only" role="status" aria-live="polite">
          {announcement}
        </p>
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className={cn(
              'flex size-7 shrink-0 items-center justify-center rounded-full',
              status === 'delegated'
                ? 'bg-info/10 text-info'
                : 'bg-success/10 text-success',
            )}
          >
            <Icon
              name={status === 'delegated' ? 'sparkles' : 'circle-check'}
              size={15}
            />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex items-start gap-2">
              <p className="min-w-0 flex-1 text-sm leading-5 font-medium">
                {question}
              </p>
              {onUndo ? (
                <button
                  type="button"
                  data-slot="agent-question-undo"
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium text-muted-foreground transition-colors outline-none hover:bg-accent hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  onClick={undo}
                >
                  <Icon name="rotate-ccw" size={12} />
                  {t('pactor.chat.agentQuestion.undo')}
                </button>
              ) : null}
            </div>
            {status === 'delegated' ? (
              <p
                data-slot="agent-question-result"
                className="text-xs text-muted-foreground"
              >
                {t('pactor.chat.agentQuestion.delegated')}
              </p>
            ) : answerItems.length > 0 ? (
              <div
                data-slot="agent-question-result"
                aria-label={answerLabel}
                className="flex flex-wrap items-center gap-1.5"
              >
                {answerItems.map((item) => (
                  <span
                    key={item.id}
                    data-slot="agent-question-answer-chip"
                    className="inline-flex max-w-full items-center gap-1 rounded-md border border-border bg-muted/60 px-1.5 py-0.5 text-xs font-medium"
                  >
                    <Icon
                      name={item.custom ? 'pen-line' : 'check'}
                      size={11}
                      className={
                        item.custom ? 'shrink-0 text-muted-foreground' : 'shrink-0 text-success'
                      }
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                ))}
              </div>
            ) : (
              <p
                data-slot="agent-question-result"
                className="text-xs text-muted-foreground"
              >
                {t('pactor.chat.agentQuestion.answered')}
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      data-slot="agent-question"
      data-status="pending"
      className={cn(
        'flex flex-col gap-3 rounded-xl border border-border bg-card p-4 text-card-foreground shadow-sm',
        className,
      )}
      style={style}
    >
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>

      <header data-slot="agent-question-header" className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"
        >
          <Icon name="help-circle" size={16} />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <p id={titleId} className="text-sm leading-5 font-semibold">
              {question}
            </p>
            <span
              data-slot="agent-question-mode"
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground"
            >
              {multiple ? (
                <Icon name="list" size={11} />
              ) : (
                <Icon name="focus" size={11} />
              )}
              {t(
                multiple
                  ? 'pactor.chat.agentQuestion.multiple'
                  : 'pactor.chat.agentQuestion.single',
              )}
            </span>
          </div>
          {description ? (
            <p id={descId} className="text-xs leading-5 text-muted-foreground">
              {description}
            </p>
          ) : null}
        </div>
      </header>

      <div
        role={multiple ? 'group' : 'radiogroup'}
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        className="flex flex-col gap-2"
      >
        {options.map((option, index) => {
          const isSelected = selected.includes(option.id);
          const isSuggested = suggested?.optionId === option.id;
          return (
            <button
              key={option.id}
              type="button"
              role={multiple ? 'checkbox' : 'radio'}
              aria-checked={isSelected}
              data-slot="agent-question-option"
              data-option-id={option.id}
              data-selected={isSelected || undefined}
              data-suggested={isSuggested || undefined}
              tabIndex={activeIndex === index ? 0 : -1}
              className={cn(
                'group relative flex w-full cursor-pointer items-start gap-3 rounded-lg border bg-background/60 px-3 py-2.5 text-left transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                isSelected
                  ? 'border-primary bg-primary/5 ring-1 ring-primary/20'
                  : isSuggested
                    ? 'border-primary/40 bg-primary/[0.03] hover:border-primary/60 hover:bg-accent'
                    : 'border-border hover:border-primary/30 hover:bg-accent',
              )}
              onClick={() => chooseOption(option)}
              onFocus={() => setActiveIndex(index)}
              onKeyDown={(event) => handleOptionKeyDown(event, index)}
            >
              <SelectionIndicator selected={isSelected} multiple={multiple} />
              {option.icon ? (
                <span
                  aria-hidden="true"
                  className={cn(
                    'mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md transition-colors',
                    isSelected
                      ? 'bg-primary/10 text-primary'
                      : 'bg-muted text-muted-foreground',
                  )}
                >
                  <Icon name={option.icon} size={16} />
                </span>
              ) : null}
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="text-sm leading-5 font-medium">
                    {option.label}
                  </span>
                  {isSuggested ? (
                    <span
                      data-slot="agent-question-suggested-badge"
                      className="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary"
                    >
                      <Icon name="sparkles" size={11} />
                      {t('pactor.chat.agentQuestion.suggested')}
                    </span>
                  ) : null}
                </span>
                {option.description ? (
                  <span className="text-xs leading-5 text-muted-foreground">
                    {option.description}
                  </span>
                ) : null}
                {isSuggested && suggested.reason ? (
                  <span
                    data-slot="agent-question-suggested-reason"
                    className="mt-0.5 inline-flex items-start gap-1 text-xs leading-5 text-primary/80"
                  >
                    <Icon name="sparkles" size={12} className="mt-0.5" />
                    <span>
                      {t('pactor.chat.agentQuestion.suggestedReason', {
                        reason: suggested.reason,
                      })}
                    </span>
                  </span>
                ) : null}
              </span>
            </button>
          );
        })}

        {otherEnabled ? (
          <div data-slot="agent-question-other" className="flex flex-col gap-2">
            <button
              ref={otherButtonRef}
              type="button"
              role={multiple ? undefined : 'radio'}
              aria-checked={multiple ? undefined : otherOpen}
              aria-expanded={multiple ? otherOpen : undefined}
              aria-controls={multiple ? otherInputId : undefined}
              data-slot="agent-question-option"
              data-option-id="__other__"
              data-selected={otherOpen || undefined}
              tabIndex={activeIndex === options.length ? 0 : -1}
              className={cn(
                'group flex w-full cursor-pointer items-start gap-3 rounded-lg border bg-background/60 px-3 py-2.5 text-left transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                otherOpen
                  ? 'border-primary bg-primary/5 ring-1 ring-primary/20'
                  : 'border-dashed border-border hover:border-primary/40 hover:bg-accent',
              )}
              onClick={openOther}
              onFocus={() => setActiveIndex(options.length)}
              onKeyDown={(event) => handleOptionKeyDown(event, options.length)}
            >
              <SelectionIndicator selected={otherOpen} multiple={multiple} />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex items-center gap-1.5 text-sm leading-5 font-medium">
                  <Icon
                    name="pen-line"
                    size={14}
                    className="text-muted-foreground"
                  />
                  {t('pactor.chat.agentQuestion.other')}
                </span>
                <span className="text-xs leading-5 text-muted-foreground">
                  {t('pactor.chat.agentQuestion.otherHint')}
                </span>
              </span>
            </button>
            {otherOpen ? (
              <div className="flex flex-col gap-1.5 pl-11">
                <div className="relative">
                  <textarea
                    id={otherInputId}
                    ref={otherInputRef}
                    data-slot="agent-question-other-input"
                    rows={2}
                    aria-label={t('pactor.chat.agentQuestion.otherPlaceholder')}
                    placeholder={t('pactor.chat.agentQuestion.otherPlaceholder')}
                    value={other}
                    className="w-full resize-y rounded-lg border border-input bg-background px-3 py-2 pr-9 text-sm leading-5 outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    onChange={(event) => setOther(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.nativeEvent.isComposing) return;
                      if (event.key === 'Enter' && !event.shiftKey) {
                        event.preventDefault();
                        submitCustom();
                      } else if (event.key === 'Escape') {
                        event.preventDefault();
                        closeOther();
                      }
                    }}
                  />
                  <button
                    type="button"
                    aria-label={t('pactor.chat.agentQuestion.otherClose')}
                    title={t('pactor.chat.agentQuestion.otherClose')}
                    className="absolute top-2 right-2 flex size-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors outline-none hover:bg-accent hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    onClick={closeOther}
                  >
                    <Icon name="x" size={12} />
                  </button>
                </div>
                <p className="text-[11px] leading-4 text-muted-foreground">
                  {t('pactor.chat.agentQuestion.otherKeyHint')}
                </p>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      <footer
        data-slot="agent-question-footer"
        className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3"
      >
        <Button
          variant="ghost"
          size="sm"
          className="-ml-2 text-muted-foreground hover:text-foreground"
          onClick={delegate}
        >
          <Icon name="sparkles" size={14} />
          {t('pactor.chat.agentQuestion.delegate')}
        </Button>
        <div className="flex flex-wrap items-center gap-2">
          {multiple ? (
            <span
              data-slot="agent-question-count"
              className="text-xs text-muted-foreground"
            >
              {t('pactor.chat.agentQuestion.selectedCount', {
                count: selectionCount,
              })}
            </span>
          ) : null}
          <Button
            size="sm"
            disabled={submitDisabled}
            onClick={submitCurrent}
          >
            <Icon name="send" size={14} />
            {t('pactor.chat.agentQuestion.submit')}
          </Button>
        </div>
      </footer>
    </div>
  );
}
