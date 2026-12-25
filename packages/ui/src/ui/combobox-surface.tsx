import { CheckIcon, ChevronDownIcon, SearchIcon, XIcon } from 'lucide-react';
import { createPortal } from 'react-dom';
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from 'react';

import { cn } from '../lib/utils.js';

export interface ComboboxSurfaceOption {
  value: string | number;
  label: string;
  disabled?: boolean;
  /** 额外搜索关键词 / 别名（与 label 一同参与大小写不敏感匹配） */
  keywords?: string[];
  /** 前置图标（未输入搜索词且有选中时也会显示在输入框左侧） */
  icon?: ReactNode;
}

export interface ComboboxSurfaceTexts {
  listboxLabel?: string;
  clearLabel?: string;
}

export interface ComboboxSurfaceProps {
  options?: ComboboxSurfaceOption[];
  value?: string | number;
  defaultValue?: string | number;
  onValueChange?: (value: string | number | undefined) => void;
  /** 可见字段标签（位于控件上方，经 htmlFor 关联输入框） */
  label?: string;
  description?: string;
  placeholder?: string;
  emptyMessage?: string;
  /** 外部说明节点 id（Form 模式下由外层渲染 description 时传入） */
  describedBy?: string;
  /** 是否允许输入过滤（false 时输入框只读，点击展开完整列表），缺省 true */
  searchable?: boolean;
  disabled?: boolean;
  /** 有值时显示右侧清除按钮，缺省 true */
  allowClear?: boolean;
  name?: string;
  /** 传给输入框的 autoComplete（缺省 off，避免浏览器历史下拉遮挡） */
  autoComplete?: string;
  id?: string;
  className?: string;
  controlClassName?: string;
  inputClassName?: string;
  iconClassName?: string;
  style?: CSSProperties;
  texts?: ComboboxSurfaceTexts;
  onFocus?: () => void;
}

function prefersReducedMotion() {
  try {
    return (
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  } catch {
    return false;
  }
}

/** 列表盒高度随过滤平滑过渡（ResizeObserver 驱动；jsdom 或 reduce motion 下保持 auto） */
function AutoHeight({ children }: { children: ReactNode }) {
  const innerRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | 'auto'>('auto');

  useEffect(() => {
    const inner = innerRef.current;
    if (!inner || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      if (prefersReducedMotion()) return;
      setHeight(inner.offsetHeight || 'auto');
    });
    observer.observe(inner);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      data-slot="combobox-autoheight"
      className="pactor-combobox-autoheight"
      style={height === 'auto' ? undefined : { height }}
    >
      <div ref={innerRef}>{children}</div>
    </div>
  );
}

/**
 * Arc 风格可搜索单选 Combobox：输入框本身即 combobox（role="combobox"），
 * 打开搜索时原选中标签保留为占位提示；选项按 label / value / keywords 匹配，
 * 支持键盘环绕导航、清除按钮缩放进入与高度跟随动画。
 */
export function ComboboxSurface({
  options = [],
  value,
  defaultValue,
  onValueChange,
  label,
  description,
  placeholder = 'Select or search…',
  emptyMessage = 'No matches found',
  describedBy,
  searchable = true,
  disabled = false,
  allowClear = true,
  name,
  autoComplete = 'off',
  id,
  className,
  controlClassName,
  inputClassName,
  iconClassName,
  style,
  texts,
  onFocus,
}: ComboboxSurfaceProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const listboxId = `${controlId}-listbox`;
  const hintId = description ? `${controlId}-description` : undefined;
  const rootRef = useRef<HTMLDivElement>(null);
  const controlRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listboxRef = useRef<HTMLDivElement>(null);
  const [popupPos, setPopupPos] = useState<{ left: number; top: number; width: number } | null>(null);

  const updatePopupPos = useCallback(() => {
    const el = controlRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setPopupPos({ left: rect.left, top: rect.bottom + 8, width: rect.width });
  }, []);

  const [uncontrolledValue, setUncontrolledValue] = useState<
    string | number | undefined
  >(defaultValue);
  const isControlled = value !== undefined;
  const selectedValue = isControlled ? value : uncontrolledValue;
  const selectedOption = options.find((option) => option.value === selectedValue);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);

  const filteredOptions = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    if (!normalized) return options;
    return options.filter((option) =>
      [option.label, String(option.value), ...(option.keywords ?? [])].some(
        (term) => term.toLocaleLowerCase().includes(normalized),
      ),
    );
  }, [options, query]);

  const enabledIndices = useMemo(
    () =>
      filteredOptions.reduce<number[]>((indices, option, index) => {
        if (!option.disabled) indices.push(index);
        return indices;
      }, []),
    [filteredOptions],
  );

  // 选中值变化（非输入搜索中）时给输入框一次轻量淡入动画（对应 Arc settledValue 动效）
  const settledValue = useRef(selectedValue);
  useEffect(() => {
    if (settledValue.current === selectedValue) return;
    settledValue.current = selectedValue;
    const input = inputRef.current;
    if (
      !input ||
      typeof input.animate !== 'function' ||
      prefersReducedMotion() ||
      (selectedValue !== undefined && open)
    ) {
      return;
    }
    const controls = input.animate(
      [
        { opacity: 0.55, filter: 'blur(2px)', transform: 'translateY(3px)' },
        { opacity: 1, filter: 'blur(0px)', transform: 'translateY(0)' },
      ],
      { duration: 200, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
    );
    return () => controls.cancel();
  }, [selectedValue, open]);

  // 键盘高亮项保持可见
  useEffect(() => {
    if (!open || activeIndex < 0) return;
    const activeOption = filteredOptions[activeIndex];
    if (!activeOption) return;
    const listbox = listboxRef.current;
    const optionEl = listbox?.querySelector<HTMLElement>(
      `[data-option-value="${CSS.escape(String(activeOption.value))}"]`,
    );
    if (!optionEl || !listbox) return;
    const top = optionEl.offsetTop;
    const bottom = top + optionEl.offsetHeight;
    if (top < listbox.scrollTop) listbox.scrollTop = top;
    else if (bottom > listbox.scrollTop + listbox.clientHeight) {
      listbox.scrollTop = bottom - listbox.clientHeight;
    }
  }, [activeIndex, filteredOptions, open]);

  useEffect(() => {
    if (!open) {
      setPopupPos(null);
      return;
    }
    updatePopupPos();
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (rootRef.current?.contains(target) || popoverRef.current?.contains(target)) return;
      setOpen(false);
      setQuery('');
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('scroll', updatePopupPos, true);
    window.addEventListener('resize', updatePopupPos);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('scroll', updatePopupPos, true);
      window.removeEventListener('resize', updatePopupPos);
    };
  }, [open, updatePopupPos]);

  const openMenu = () => {
    if (disabled) return;
    if (!open) {
      setOpen(true);
      setQuery('');
      setActiveIndex(-1);
    }
  };

  const closeMenu = () => {
    setOpen(false);
    setQuery('');
  };

  const choose = (option: ComboboxSurfaceOption) => {
    if (option.disabled) return;
    if (!isControlled) setUncontrolledValue(option.value);
    onValueChange?.(option.value);
    setQuery('');
    setOpen(false);
    inputRef.current?.focus({ preventScroll: true });
  };

  const handleClear = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    if (!isControlled) setUncontrolledValue(undefined);
    onValueChange?.(undefined);
    setQuery('');
    setOpen(true);
    inputRef.current?.focus({ preventScroll: true });
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (disabled) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) {
        openMenu();
        return;
      }
      if (!enabledIndices.length) return;
      const currentPosition = enabledIndices.indexOf(activeIndex);
      const nextPosition =
        event.key === 'ArrowDown'
          ? (currentPosition + 1) % enabledIndices.length
          : (currentPosition - 1 + enabledIndices.length) % enabledIndices.length;
      setActiveIndex(enabledIndices[nextPosition]!);
      return;
    }
    if (event.key === 'Enter' && open && activeIndex >= 0) {
      event.preventDefault();
      const option = filteredOptions[activeIndex];
      if (option) choose(option);
      return;
    }
    if (event.key === 'Enter' && open && activeIndex === -1 && enabledIndices.length === 1) {
      // 过滤后仅剩一个可用项时，直接回车选中（快捷单选体验）
      const only = filteredOptions[enabledIndices[0]!];
      if (only) {
        event.preventDefault();
        choose(only);
      }
      return;
    }
    if (event.key === 'Escape' && open) {
      event.preventDefault();
      event.stopPropagation();
      closeMenu();
    }
  };

  const inputValue = open && searchable ? query : (selectedOption?.label ?? '');
  const inputPlaceholder =
    open && searchable && selectedOption ? selectedOption.label : placeholder;
  const activeOption = activeIndex >= 0 ? filteredOptions[activeIndex] : undefined;
  const showClear = allowClear && selectedOption !== undefined && !disabled;
  const listboxLabel = label
    ? `${label} · ${texts?.listboxLabel ?? 'Options'}`
    : (texts?.listboxLabel ?? 'Options');

  const optionDomId = (option: ComboboxSurfaceOption) =>
    `${controlId}-option-${encodeURIComponent(String(option.value))}`;

  return (
    <div
      ref={rootRef}
      className={cn('pactor-combobox-field', className)}
      style={style}
      data-open={open || undefined}
      onBlur={(event: FocusEvent<HTMLDivElement>) => {
        const next = event.relatedTarget as Node | null;
        if (open && next && !event.currentTarget.contains(next)) closeMenu();
      }}
    >
      {label ? (
        <label htmlFor={controlId} className="pactor-combobox-label">
          {label}
        </label>
      ) : null}
      <div
        ref={controlRef}
        role="presentation"
        data-slot="combobox-trigger"
        data-open={open || undefined}
        className={cn(
          'pactor-combobox-control bg-(--input-background) px-3 text-sm text-(--input-foreground)',
          open && 'pactor-combobox-control-open',
          disabled && 'pactor-combobox-control-disabled',
          controlClassName,
        )}
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            inputRef.current?.focus({ preventScroll: true });
            openMenu();
          }
        }}
      >
        {!query && selectedOption?.icon ? (
          <span className="pactor-combobox-leading-icon">{selectedOption.icon}</span>
        ) : (
          <SearchIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        )}
        <input
          ref={inputRef}
          id={controlId}
          type="text"
          role="combobox"
          data-slot="combobox-input"
          autoComplete={autoComplete}
          value={inputValue}
          placeholder={inputPlaceholder}
          readOnly={!searchable}
          disabled={disabled}
          aria-describedby={cn(hintId, describedBy) || undefined}
          aria-expanded={open}
          aria-controls={open ? listboxId : undefined}
          aria-autocomplete="list"
          aria-activedescendant={
            open && activeOption ? optionDomId(activeOption) : undefined
          }
          onFocus={() => {
            onFocus?.();
            openMenu();
          }}
          onClick={() => openMenu()}
          onChange={(event) => {
            if (!searchable) return;
            setQuery(event.target.value);
            setOpen(true);
            setActiveIndex(-1);
          }}
          onKeyDown={handleKeyDown}
          className={cn('pactor-combobox-input', inputClassName)}
        />
        {showClear ? (
          <button
            type="button"
            tabIndex={-1}
            className="pactor-combobox-clear"
            aria-label={texts?.clearLabel ?? 'Clear selection'}
            onMouseDown={(event) => event.preventDefault()}
            onClick={handleClear}
          >
            <XIcon className="size-3.5" aria-hidden="true" />
          </button>
        ) : null}
        <ChevronDownIcon
          className={cn('pactor-combobox-chevron size-4 shrink-0', iconClassName)}
          aria-hidden="true"
        />
      </div>
      {description ? (
        <span id={hintId} className="pactor-combobox-hint">
          {description}
        </span>
      ) : null}
      {name !== undefined && name !== '' ? (
        <input type="hidden" name={name} value={selectedValue ?? ''} />
      ) : null}
      {open
        ? createPortal(
            <div
              ref={popoverRef}
              className="pactor-combobox-popover"
              role="presentation"
              style={{
                left: popupPos?.left ?? 0,
                top: popupPos?.top ?? 0,
                width: popupPos?.width || undefined,
              }}
              onMouseDown={(event) => event.preventDefault()}
            >
              <AutoHeight>
                <div
                  ref={listboxRef}
                  id={listboxId}
                  role="listbox"
                  aria-label={listboxLabel}
                  className="pactor-combobox-listbox"
                >
                  {filteredOptions.length ? (
                    filteredOptions.map((option, index) => {
                      const selected = option.value === selectedValue;
                      const active = index === activeIndex;
                      return (
                        <div
                          key={String(option.value)}
                          id={optionDomId(option)}
                          data-option-value={String(option.value)}
                          data-active={active || undefined}
                          data-disabled={option.disabled || undefined}
                          role="option"
                          aria-selected={selected}
                          aria-disabled={option.disabled || undefined}
                          className="pactor-combobox-option"
                          onMouseDown={(event) => event.preventDefault()}
                          onMouseEnter={() => {
                            if (!option.disabled) setActiveIndex(index);
                          }}
                          onClick={() => choose(option)}
                        >
                          <span className="pactor-combobox-option-content">
                            {option.icon ? (
                              <span className="pactor-combobox-option-icon">
                                {option.icon}
                              </span>
                            ) : null}
                            <span>{option.label}</span>
                          </span>
                          {selected ? (
                            <CheckIcon
                              className="pactor-combobox-check size-4 shrink-0"
                              aria-hidden="true"
                            />
                          ) : null}
                        </div>
                      );
                    })
                  ) : (
                    <div className="pactor-combobox-empty" role="status">
                      {emptyMessage}
                    </div>
                  )}
                </div>
              </AutoHeight>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
