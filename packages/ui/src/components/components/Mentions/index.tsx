import { useI18n } from '@pactor-app/runtime';
import { HashIcon } from 'lucide-react';
import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  type UIEvent,
} from 'react';
import { createPortal } from 'react-dom';

import { cn } from '../../../lib/utils.js';
import { CONTROL_SIZE_AREA, type ControlSize } from '../../control-size.js';
import { useFormContext } from '../Form/context.js';
import { FieldShell } from '../Form/form-item.js';
import type { FieldRule } from '../Input/index.js';

/** Mentions 候选项 */
export interface MentionOption {
  label: string;
  value: string;
  /** 头像图片 URL（缺省显示 label 首字圆形占位） */
  avatar?: string;
  /** 名称下方的辅助说明（如角色、部门） */
  description?: string;
  /** 额外搜索关键词（与 label、value 一同匹配） */
  keywords?: string[];
  disabled?: boolean;
}

export interface MentionsProps {
  /** 字段名；在 Form 内声明 name 即自动成为表单项 */
  name?: string;
  /** 表单项标签（仅 Form 内展示；独立渲染只保留输入区域） */
  label?: string;
  /** 校验规则 */
  rules?: FieldRule[];
  /** 候选列表 */
  options?: MentionOption[];
  /** 单触发字符（缺省 '@'）；多触发场景请用 triggers */
  trigger?: string;
  /** 多触发符候选映射（如 { '@': 成员列表, '#': 话题列表 }）；键为触发字符，值为该触发符的候选列表 */
  triggers?: Record<string, MentionOption[]>;
  /** 文本域行数（作为最小行数 minRows 的兼容别名） */
  rows?: number;
  /** 最小行数（缺省取 rows 或 3） */
  minRows?: number;
  /** 最大行数（超过后输入区内部滚动），缺省 8 */
  maxRows?: number;
  /** 单次最多展示的候选条数，缺省 6 */
  maxSuggestions?: number;
  /** 候选弹层方向：auto 在下方空间不足时翻到上方，缺省 auto */
  placement?: 'auto' | 'top' | 'bottom';
  /** Enter 直接提交（Shift+Enter 换行；IME 组合输入期间不触发），缺省 false */
  submitOnEnter?: boolean;
  /** submitOnEnter 时的提交回调（传出完整字符串） */
  onSubmit?: (value: string) => void;
  placeholder?: string;
  /** 受控值（完整字符串）；Form 内作为字段初始值 */
  value?: string;
  disabled?: boolean;
  /** 控件尺寸（默认 middle；影响内边距与字号，高度随行数/内容自适应） */
  size?: ControlSize;
  /** 输入变化事件，传出完整字符串 */
  onChange?: (value: string) => void;
  /** 通用：根节点 class（Form 内为 form-item 容器，独立渲染时为输入区域根节点） */
  className?: string;
  /** 通用：根节点内联样式（同 className 的挂载规则） */
  style?: CSSProperties;
  /** 控件 id；缺省自动生成。供 label htmlFor 关联 */
  id?: string;
}

interface MentionContext {
  start: number;
  caret: number;
  query: string;
  trigger: string;
}

interface TokenRange {
  start: number;
  end: number;
  /** token 原文（编辑时校验未破坏才保留） */
  text: string;
  /** 产生该 token 的触发字符（用于分色样式） */
  trigger: string;
}

const POPOVER_WIDTH = 272;

function isBoundaryBefore(ch: string | undefined) {
  return ch === undefined || /[\s([{"']/.test(ch);
}

function isBoundaryAfter(ch: string | undefined) {
  return ch === undefined || /\s/.test(ch) || /[.,!?;:)\]}"'，。！？、；：）】》]/.test(ch);
}

/** 初始回显推导已有提及 token（仅用于首次挂载种子；输入过程只承认从候选选中的 token） */
function seedTokenRanges(
  text: string,
  triggerOptions: Array<{ trigger: string; option: MentionOption }>,
): TokenRange[] {
  const found: Array<{ start: number; end: number; len: number; trigger: string }> = [];
  for (const { trigger, option } of triggerOptions) {
    if (!option.value || !trigger) continue;
    const needle = `${trigger}${option.value}`;
    let from = 0;
    for (;;) {
      const at = text.indexOf(needle, from);
      if (at < 0) break;
      const end = at + needle.length;
      if (isBoundaryBefore(text[at - 1]) && isBoundaryAfter(text[end])) {
        found.push({ start: at, end, len: needle.length, trigger });
      }
      from = at + 1;
    }
  }
  found.sort((a, b) => (a.start !== b.start ? a.start - b.start : b.len - a.len));
  const picked: TokenRange[] = [];
  let cursor = 0;
  for (const item of found) {
    if (item.start < cursor) continue;
    picked.push({
      start: item.start,
      end: item.end,
      text: text.slice(item.start, item.end),
      trigger: item.trigger,
    });
    cursor = item.end;
  }
  return picked;
}

/** 前后缀 diff 将已有 token 随编辑平移，与编辑区相交或被改动的 token 丢弃（同 Arc reconcile） */
function reconcileRanges(
  prevText: string,
  text: string,
  prevRanges: TokenRange[],
  hint: number,
): TokenRange[] {
  let prefix = 0;
  const maxPrefix = Math.min(prevText.length, text.length, Math.max(0, hint));
  while (prefix < maxPrefix && prevText[prefix] === text[prefix]) prefix += 1;
  let suffix = 0;
  while (
    suffix < prevText.length - prefix &&
    suffix < text.length - prefix &&
    prevText[prevText.length - 1 - suffix] === text[text.length - 1 - suffix]
  ) {
    suffix += 1;
  }
  const oldEnd = prevText.length - suffix;
  const delta = text.length - prevText.length;
  return prevRanges
    .flatMap((m) => {
      if (m.end <= prefix) return [m];
      if (m.start >= oldEnd) {
        return [{ ...m, start: m.start + delta, end: m.end + delta }];
      }
      return [];
    })
    .filter((m) => text.slice(m.start, m.end) === m.text)
    .sort((a, b) => a.start - b.start);
}

/** 提取光标前最近的合法触发上下文（支持多个触发符并存） */
function detectMention(
  text: string,
  caret: number,
  triggers: string[],
  tokens: TokenRange[],
): MentionContext | undefined {
  const before = text.slice(0, caret);
  const candidates: number[] = [];
  for (const trig of triggers) {
    if (!trig) continue;
    let from = 0;
    for (;;) {
      const at = before.indexOf(trig, from);
      if (at < 0) break;
      if (caret - at <= 48) candidates.push(at);
      from = at + 1;
    }
  }
  candidates.sort((a, b) => b - a);
  for (const start of candidates) {
    const matchedTrigger = triggers
      .filter((trig) => trig && text.startsWith(trig, start))
      .sort((a, b) => b.length - a.length)[0]!;
    if (!isBoundaryBefore(text[start - 1])) continue;
    if (tokens.some((t) => start >= t.start && start < t.end)) continue;
    const query = before.slice(start + matchedTrigger.length);
    if (query.length > 44 || /\s/.test(query)) continue;
    return { start, caret, query, trigger: matchedTrigger };
  }
  return undefined;
}

function rankOption(label: string, extra: string, query: string) {
  const name = label.toLowerCase();
  if (!query) return 1;
  if (name.startsWith(query)) return 4;
  if (name.split(/[\s\-_.]+/).some((word) => word.startsWith(query))) return 3;
  if (name.includes(query)) return 2;
  return extra.toLowerCase().includes(query) ? 1 : 0;
}

/** 高亮 label 中命中的查询片段 */
function HighlightMatch({ text, query }: { text: string; query: string }) {
  const at = query ? text.toLowerCase().indexOf(query.toLowerCase()) : -1;
  if (at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <mark className="pactor-mentions-match">{text.slice(at, at + query.length)}</mark>
      {text.slice(at + query.length)}
    </>
  );
}

/**
 * Mentions 适配器（参考 Arc mention-input 优化，只保留输入区域）：
 * 透明文字 textarea 叠加镜像高亮层，成形的提及 token 渲染软色调胶囊高亮，
 * 支持原子删除/光标跨越；输入 trigger 后按 label/value/keywords 排名过滤候选，
 * 候选带命中片段高亮、头像/首字占位与辅助说明，弹层锚定触发字符位置。
 * 值为完整字符串（插入 trigger + option.value），onChange 传出完整字符串；
 * Form 内声明 name 自动成为表单项。独立渲染不附带任何额外工具栏或标签区。
 */
export function Mentions({
  name,
  label,
  rules,
  options = [],
  trigger = '@',
  triggers,
  rows,
  minRows,
  maxRows = 8,
  maxSuggestions = 6,
  placement = 'auto',
  submitOnEnter = false,
  onSubmit,
  placeholder,
  value,
  disabled,
  size = 'middle',
  onChange,
  className,
  style,
  id,
}: MentionsProps) {
  const form = useFormContext();
  const { t } = useI18n();
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const listboxId = `${controlId}-listbox`;
  const inForm = form?.inForm === true && typeof name === 'string' && name !== '';
  const effectiveMinRows = minRows ?? rows ?? 3;

  // 多触发映射：triggers 非空时以它为主；若同时传了非空 options 则并合并单 trigger 项（triggers 同名键优先）
  const triggerMap = useMemo<Record<string, MentionOption[]>>(() => {
    const hasMulti = triggers && Object.keys(triggers).length > 0;
    if (!hasMulti) return { [trigger]: options };
    return {
      ...(options.length > 0 && !(trigger in triggers!) ? { [trigger]: options } : {}),
      ...triggers,
    };
  }, [triggers, trigger, options]);
  const triggerList = useMemo(
    () => Object.keys(triggerMap).filter((key) => key.length > 0),
    [triggerMap],
  );

  const rootRef = useRef<HTMLDivElement>(null);
  const mirrorContentRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const lastCaretRef = useRef(0);

  useEffect(() => {
    if (inForm && form && name) {
      form.registerField(name, rules, value);
      return () => form.unregisterField(name);
    }
    return undefined;
  });

  const [innerValue, setInnerValue] = useState(value ?? '');
  useEffect(() => {
    if (!inForm) setInnerValue(value ?? '');
  }, [inForm, value]);

  const fieldValue = inForm && form && name ? form.values[name] : undefined;
  const currentValue =
    typeof fieldValue === 'string' ? fieldValue : inForm ? '' : innerValue;

  const initialText = (() => {
    const v = inForm && form && name ? form.values[name] : value;
    return typeof v === 'string' ? v : '';
  })();
  const [tokenState, setTokenState] = useState<{ ranges: TokenRange[] }>(() => ({
    ranges: seedTokenRanges(
      initialText,
      Object.entries(triggerMap).flatMap(([trig, list]) =>
        list.map((option) => ({ trigger: trig, option })),
      ),
    ),
  }));
  const tokens = useMemo(
    () =>
      tokenState.ranges
        .filter((r) => currentValue.slice(r.start, r.end) === r.text)
        .slice()
        .sort((a, b) => a.start - b.start),
    [tokenState, currentValue],
  );

  const [mention, setMention] = useState<MentionContext | undefined>();
  const [dismissedStart, setDismissedStart] = useState<number | null>(null);
  const [highlight, setHighlight] = useState(0);
  const [focused, setFocused] = useState(false);
  const [fieldHeight, setFieldHeight] = useState<number | undefined>();
  const [popPos, setPopPos] = useState<{
    left: number;
    top?: number;
    bottom?: number;
    above: boolean;
  }>({ left: 0, top: 0, above: false });

  const activeOptions = mention ? (triggerMap[mention.trigger] ?? []) : options;
  const activeTrigger = mention?.trigger ?? trigger;

  const filtered = useMemo(() => {
    if (!mention) return [];
    const query = mention.query.trim().toLowerCase();
    const scored = activeOptions
      .filter((option) => !option.disabled)
      .map((option, index) => ({
        option,
        index,
        score: rankOption(
          option.label,
          [option.value, ...(option.keywords ?? [])].join(' '),
          query,
        ),
      }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => (b.score !== a.score ? b.score - a.score : a.index - b.index));
    return scored.slice(0, Math.max(1, maxSuggestions)).map((entry) => entry.option);
  }, [mention, activeOptions, maxSuggestions]);

  const open =
    mention !== undefined && !disabled && mention.start !== dismissedStart;
  const activeIndex = open
    ? Math.min(highlight, Math.max(0, filtered.length - 1))
    : 0;

  if (dismissedStart !== null && mention?.start !== dismissedStart) {
    setDismissedStart(null);
  }

  const commit = (next: string) => {
    if (inForm && form && name) {
      form.setValue(name, next);
    } else {
      setInnerValue(next);
    }
    onChange?.(next);
  };

  const handleChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    const next = event.target.value;
    const caret = event.target.selectionStart ?? next.length;
    const nextRanges = reconcileRanges(currentValue, next, tokenState.ranges, lastCaretRef.current);
    setTokenState({ ranges: nextRanges });
    lastCaretRef.current = caret;
    commit(next);
    setDismissedStart(null);
    setMention(detectMention(next, caret, triggerList, nextRanges));
    setHighlight(0);
  };

  const pick = (option: MentionOption | undefined) => {
    if (!option || option.disabled || !mention) return;
    const token = `${mention.trigger}${option.value}`;
    const after = currentValue[mention.caret];
    const inserted = after === undefined || !/\s/.test(after) ? `${token} ` : token;
    const next =
      currentValue.slice(0, mention.start) + inserted + currentValue.slice(mention.caret);
    const shifted = reconcileRanges(currentValue, next, tokenState.ranges, mention.start);
    const added: TokenRange = {
      start: mention.start,
      end: mention.start + token.length,
      text: token,
      trigger: mention.trigger,
    };
    const merged = [...shifted, added].sort((a, b) => a.start - b.start);
    setTokenState({ ranges: merged });
    commit(next);
    setMention(undefined);
    setDismissedStart(null);
    setHighlight(0);
    const caret = mention.start + inserted.length;
    lastCaretRef.current = caret;
    const focusAndSet = () => {
      textareaRef.current?.focus({ preventScroll: true });
      textareaRef.current?.setSelectionRange(caret, caret);
    };
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(focusAndSet);
    else focusAndSet();
  };

  // 光标不落在 token 内部：方向键逐格移动时直接跨过整个 token；选区相交时吸附到边界
  const handleSelect = () => {
    const area = textareaRef.current;
    if (!area) return;
    let start = area.selectionStart;
    let end = area.selectionEnd;
    const collapsed = start === end;
    for (const token of tokens) {
      if (collapsed && start > token.start && start < token.end) {
        const stepped = Math.abs(start - lastCaretRef.current) === 1;
        const forward = start > lastCaretRef.current;
        const snapped = stepped
          ? forward
            ? token.end
            : token.start
          : start - token.start < token.end - start
            ? token.start
            : token.end;
        start = end = snapped;
      } else if (!collapsed) {
        if (start > token.start && start < token.end) start = token.start;
        if (end > token.start && end < token.end) end = token.end;
      }
    }
    if (start !== area.selectionStart || end !== area.selectionEnd) {
      area.setSelectionRange(start, end, area.selectionDirection);
    }
    lastCaretRef.current = start;
    setMention(
      collapsed ? detectMention(currentValue, start, triggerList, tokens) : undefined,
    );
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (disabled) return;
    if (open) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        if (filtered.length) {
          setHighlight(
            (activeIndex + (event.key === 'ArrowDown' ? 1 : -1) + filtered.length) %
              filtered.length,
          );
        }
        return;
      }
      if ((event.key === 'Enter' || event.key === 'Tab') && !event.shiftKey && !event.nativeEvent.isComposing) {
        if (filtered.length) {
          event.preventDefault();
          pick(filtered[activeIndex]);
          return;
        }
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setDismissedStart(mention?.start ?? null);
        return;
      }
    }

    const area = event.currentTarget;
    const start = area.selectionStart;
    const end = area.selectionEnd;
    if (start === end && !event.metaKey && (event.key === 'Backspace' || event.key === 'Delete')) {
      const hit = tokens.find((token) =>
        event.key === 'Backspace'
          ? start > token.start && start <= token.end
          : start >= token.start && start < token.end,
      );
      if (hit) area.setSelectionRange(hit.start, hit.end);
      return;
    }

    if (
      event.key === 'Enter' &&
      submitOnEnter &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      if (currentValue.trim()) onSubmit?.(currentValue);
    }
  };

  const handleScroll = (event: UIEvent<HTMLTextAreaElement>) => {
    if (mirrorContentRef.current) {
      mirrorContentRef.current.style.transform = `translateY(${-event.currentTarget.scrollTop}px)`;
    }
  };

  // 高度按镜像内容在 minRows ~ maxRows 间弹簧过渡；同步给内部滚动留出空间
  useLayoutEffect(() => {
    const fit = () => {
      const el = mirrorContentRef.current;
      if (!el) return;
      const cs = getComputedStyle(el);
      const line = Number.parseFloat(cs.lineHeight) || 20;
      const pad = (Number.parseFloat(cs.paddingTop) || 0) + (Number.parseFloat(cs.paddingBottom) || 0);
      const minH = line * effectiveMinRows + pad;
      const maxH = line * Math.max(effectiveMinRows, maxRows) + pad;
      const raw = el.offsetHeight;
      const target = raw > 0 ? Math.min(maxH, Math.max(minH, raw)) : undefined;
      setFieldHeight((prev) =>
        target !== undefined
          ? prev === undefined || Math.abs(prev - target) >= 0.5
            ? target
            : prev
          : prev,
      );
    };
    fit();
    if (typeof ResizeObserver === 'undefined' || !mirrorContentRef.current) return;
    const observer = new ResizeObserver(fit);
    observer.observe(mirrorContentRef.current);
    return () => observer.disconnect();
  }, [currentValue, size, effectiveMinRows, maxRows]);

  // 弹层锚定镜像文本中的触发字符位置；下方空间不足时自动翻到上方
  useLayoutEffect(() => {
    if (!open) return;
    const update = () => {
      const root = rootRef.current;
      if (!root) return;
      const rootRect = root.getBoundingClientRect();
      const marker = mirrorContentRef.current?.querySelector<HTMLElement>('[data-mentions-anchor]');
      if (marker) {
        const mRect = marker.getBoundingClientRect();
        const line = Number.parseFloat(getComputedStyle(marker.parentElement ?? marker).lineHeight) || 20;
        const maxLeft = Math.max(rootRect.left, rootRect.right - POPOVER_WIDTH);
        const left = Math.max(Math.min(mRect.left, maxLeft), Math.max(8, rootRect.left));
        const roomBelow = window.innerHeight - (mRect.top + line);
        const roomAbove = mRect.top;
        const above =
          placement === 'top' ||
          (placement === 'auto' && roomBelow < 240 && roomAbove > roomBelow);
        setPopPos(
          above
            ? { left, bottom: window.innerHeight - mRect.top + 6, above: true }
            : { left, top: mRect.top + line + 6, above: false },
        );
      } else {
        setPopPos({ left: Math.max(8, rootRect.left), top: rootRect.bottom + 6, above: false });
      }
    };
    update();
    window.addEventListener('scroll', update, true);
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update, true);
      window.removeEventListener('resize', update);
    };
  }, [open, mention?.start, currentValue, placement]);

  // 镜像文本：在 mention 区间绘制 token 胶囊，并在触发字符前放定位锚点
  const mirrorParts = useMemo(() => {
    const parts: ReactNode[] = [];
    const markAt = open && mention ? mention.start : -1;
    let cursor = 0;
    const pushText = (from: number, to: number) => {
      if (from >= to) return;
      if (markAt >= from && markAt < to) {
        if (markAt > from) parts.push(currentValue.slice(from, markAt));
        parts.push(<span key="mention-anchor" data-mentions-anchor="" />);
        if (to > markAt) parts.push(currentValue.slice(markAt, to));
        return;
      }
      parts.push(currentValue.slice(from, to));
    };
    tokens.forEach((token, index) => {
      if (token.end <= cursor) return;
      pushText(cursor, token.start);
      parts.push(
        <span key={`${token.start}-${index}`} className="pactor-mentions-token" data-trigger={token.trigger}>
          {currentValue.slice(token.start, token.end)}
        </span>,
      );
      cursor = token.end;
    });
    pushText(cursor, currentValue.length);
    return parts;
  }, [currentValue, tokens, open, mention?.start]);

  const optionId = (index: number) => `${controlId}-option-${index}`;
  const countLabel = open
    ? t('pactor.mentions.suggestionCount', { count: filtered.length })
    : '';
  const showPlaceholder = !currentValue;

  const inputArea = (
    <div
      ref={rootRef}
      data-slot="mentions"
      data-focused={focused || open || undefined}
      data-disabled={disabled || undefined}
      className={cn(
        'pactor-mentions-field bg-(--input-background) text-(--input-foreground)',
        !inForm && className,
      )}
      style={inForm ? { height: fieldHeight } : { ...style, height: fieldHeight ?? style?.height }}
    >
      <div className="pactor-mentions-backdrop" aria-hidden="true">
        <div
          ref={mirrorContentRef}
          className={cn('pactor-mentions-mirror-text', CONTROL_SIZE_AREA[size])}
        >
          {mirrorParts}
          {'\u200b'}
        </div>
      </div>
      <textarea
        ref={textareaRef}
        id={controlId}
        data-slot="mentions-textarea"
        name={inForm ? name : undefined}
        rows={effectiveMinRows}
        spellCheck
        role="combobox"
        aria-autocomplete="list"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-activedescendant={open && filtered.length ? optionId(activeIndex) : undefined}
        aria-label={!inForm && label ? label : undefined}
        placeholder={placeholder ?? t('pactor.input.placeholder')}
        disabled={disabled}
        value={currentValue}
        data-empty={showPlaceholder || undefined}
        className={cn('pactor-mentions-textarea', CONTROL_SIZE_AREA[size])}
        onChange={handleChange}
        onSelect={handleSelect}
        onKeyDown={handleKeyDown}
        onScroll={handleScroll}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          setMention(undefined);
        }}
      />
      <span className="sr-only" aria-live="polite">
        {countLabel}
      </span>
    </div>
  );

  const popup =
    open
      ? createPortal(
          <div
            data-slot="mentions-popup"
            className="pactor-mentions-popup"
            data-above={popPos.above || undefined}
            style={{
              left: popPos.left,
              top: popPos.top,
              bottom: popPos.bottom,
              transformOrigin: popPos.above ? '14px 100%' : '14px 0',
            }}
            onMouseDown={(event) => event.preventDefault()}
          >
            {filtered.length ? (
              <div
                id={listboxId}
                role="listbox"
                aria-label={t('pactor.mentions.listboxLabel')}
                className="pactor-mentions-listbox"
              >
                {filtered.map((option, index) => (
                  <div
                    key={option.value}
                    id={optionId(index)}
                    role="option"
                    aria-selected={index === activeIndex}
                    className="pactor-mentions-option"
                    onMouseEnter={() => setHighlight(index)}
                    onMouseDown={(event) => {
                      event.preventDefault();
                      pick(option);
                    }}
                  >
                    {option.avatar ? (
                      <img
                        src={option.avatar}
                        alt=""
                        loading="lazy"
                        className="pactor-mentions-avatar"
                      />
                    ) : activeTrigger === '#' ? (
                      <span className="pactor-mentions-glyph" aria-hidden="true">
                        <HashIcon className="size-4" />
                      </span>
                    ) : (
                      <span className="pactor-mentions-avatar pactor-mentions-avatar-fallback" aria-hidden="true">
                        {option.label.slice(0, 1)}
                      </span>
                    )}
                    <span className="pactor-mentions-option-text">
                      <span className="pactor-mentions-option-label">
                        <HighlightMatch text={option.label} query={mention?.query.trim() ?? ''} />
                      </span>
                      {option.description ? (
                        <span className="pactor-mentions-option-meta">{option.description}</span>
                      ) : null}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="pactor-mentions-empty" role="status">
                {t('pactor.chat.mentions.empty')}
              </div>
            )}
          </div>,
          document.body,
        )
      : null;

  if (inForm && form && name) {
    return (
      <>
        <FieldShell
          layout={form.layout}
          label={label}
          rules={rules}
          htmlFor={controlId}
          error={form.errors[name]}
          className={className}
          style={style}
        >
          {inputArea}
        </FieldShell>
        {popup}
      </>
    );
  }

  return (
    <>
      {inputArea}
      {popup}
    </>
  );
}
