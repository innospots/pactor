import { Star } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import type {
  CSSProperties,
  KeyboardEvent,
  MouseEvent,
  PointerEvent,
} from 'react';

import { cn } from '../lib/utils.js';

export interface RatingProps {
  /** 控件根节点 id（缺省自动生成） */
  id?: string;
  /** 可见字段标签（显示在星组上方，同时作为 radiogroup 的 accessible name） */
  label?: string;
  /** 无可见 label 时的无障碍名称 */
  ariaLabel?: string;
  value?: number;
  defaultValue?: number;
  /** 提交值回调；allowClear 下清除时传出 0 */
  onChange?: (value: number) => void;
  /** 星数上限（缺省 5） */
  max?: number;
  /** 只读展示：渲染 role="img" 静态星组而非单选按钮 */
  readOnly?: boolean;
  disabled?: boolean;
  /** 星组下方的辅助说明（通过 aria-describedby 关联） */
  description?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  style?: CSSProperties;
  /** 指针、触摸与方向键按半星步进 */
  allowHalf?: boolean;
  /** 再次选择当前值清除评分，Backspace / Delete 也可清除（缺省 true） */
  allowClear?: boolean;
  /** 在星组旁显示当前预览值对应的文字（缺省 true） */
  showValue?: boolean;
  /** 每个整星对应的评价词（仅整数模式展示） */
  valueLabels?: readonly string[];
  /** 值为 0 时显示的文字 */
  emptyLabel?: string;
  /** 清除评分时 live region 播报文案 */
  clearedLabel?: string;
  /** 自定义单个 radio 的无障碍名称（value 为步进值） */
  radioAriaLabel?: (value: number) => string;
  /** 原生表单隐藏 input 的 name（传入则随外层 form 提交） */
  name?: string;
}

type Gesture = {
  start: number;
  last: number;
  scrub: boolean;
  touch: boolean;
};

const CELL_CLASS = { sm: 'size-7', md: 'size-9', lg: 'size-11' } as const;
const GLYPH_CLASS = {
  sm: 'size-[18px]',
  md: 'size-6',
  lg: 'size-[30px]',
} as const;
const NEG_MARGIN_CLASS = {
  sm: '-mx-[5px]',
  md: '-mx-1.5',
  lg: '-mx-[7px]',
} as const;

function clipPathFor(fraction: number): string {
  const clamped = Math.min(1, Math.max(0, fraction));
  return `inset(0 ${(1 - clamped) * 100}% 0 0)`;
}

/**
 * Arc 风格 Rating 纯 UI 组件（https://uiarc.dev/components/rating）：
 * radiogroup / radio 语义与 roving tabindex、半星（双层裁剪：已提交淡色底层 +
 * 预览实心顶层）、指针悬停预览与拖拽 scrub、点击当前值清除、Backspace/Delete
 * 清除、1-9 数字键、Home/End、方向键步进、旁侧文字标签、readOnly 静态 img 模式
 * 以及隐藏 input 原生表单提交。动效基于 CSS transition/animation 与
 * data-slot 作用域，自动遵循 pactor 的 prefers-reduced-motion 规则。
 */
export function Rating({
  id,
  label,
  ariaLabel,
  value,
  defaultValue = 0,
  onChange,
  max = 5,
  readOnly = false,
  disabled = false,
  description,
  size = 'md',
  className,
  style,
  allowHalf = false,
  allowClear = true,
  showValue = true,
  valueLabels,
  emptyLabel = 'Not rated',
  clearedLabel = 'Rating cleared',
  radioAriaLabel,
  name,
}: RatingProps) {
  const generatedId = useId();
  const labelId = `${generatedId}-label`;
  const descriptionId = `${generatedId}-description`;
  const step = allowHalf ? 0.5 : 1;
  const normalize = (next: number) =>
    Math.max(0, Math.min(max, Math.round(next / step) * step));

  const [internalValue, setInternalValue] = useState(defaultValue);
  const [preview, setPreview] = useState<number | null>(null);
  const [pressed, setPressed] = useState<number | null>(null);
  const [announcement, setAnnouncement] = useState('');

  const currentValue = normalize(value ?? internalValue);
  const displayValue = preview ?? currentValue;

  const cells = useRef<(HTMLSpanElement | null)[]>([]);
  const radios = useRef<(HTMLButtonElement | null)[]>([]);
  const groupRef = useRef<HTMLDivElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const heldAt = useRef<number | null>(null);
  const suppressClickUntil = useRef(0);
  const interactive = !readOnly && !disabled;

  const words =
    valueLabels ??
    (max === 5 && !allowHalf
      ? ['Poor', 'Fair', 'Good', 'Great', 'Excellent']
      : undefined);
  const wordFor = (next: number) =>
    Number.isInteger(next) ? words?.[next - 1] : undefined;
  const textFor = (next: number) =>
    next <= 0 ? emptyLabel : wordFor(next) ?? `${next} / ${max}`;
  const spokenFor = (next: number) =>
    radioAriaLabel
      ? radioAriaLabel(next)
      : [wordFor(next), `${next} of ${max} stars`].filter(Boolean).join(', ');
  const steps = Array.from(
    { length: Math.round(max / step) },
    (_, index) => (index + 1) * step,
  );

  const commit = (
    next: number,
    options: { toggle?: boolean; announce?: boolean } = {},
  ) => {
    if (!interactive) return;
    const { toggle = false, announce = true } = options;
    let chosen = normalize(next);
    if (toggle && allowClear && chosen === currentValue) chosen = 0;
    if (!allowClear) chosen = Math.max(step, chosen);
    if (preview !== null) heldAt.current = preview;
    setPreview(null);
    if (announce) {
      setAnnouncement(chosen === 0 ? clearedLabel : spokenFor(chosen));
    }
    if (chosen === currentValue) return;
    setInternalValue(chosen);
    onChange?.(chosen);
  };

  const valueAt = (x: number): number => {
    for (let index = 0; index < max; index += 1) {
      const rect = cells.current[index]?.getBoundingClientRect();
      if (!rect) continue;
      if (index === 0 && x < rect.left - rect.width / 2) {
        return allowClear ? 0 : step;
      }
      if (x <= rect.right + 1 || index === max - 1) {
        return allowHalf && x < rect.left + rect.width / 2
          ? index + 0.5
          : index + 1;
      }
    }
    return currentValue;
  };

  const starOf = (next: number) => (next > 0 ? Math.ceil(next) - 1 : null);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!interactive || event.button !== 0) return;
    const at = valueAt(event.clientX);
    const touch = event.pointerType !== 'mouse';
    gesture.current = { start: at, last: at, scrub: false, touch };
    if (touch) {
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // jsdom / 部分宿主不支持 pointer capture 时退化为局部手势
      }
      setPreview(at);
    }
    setPressed(starOf(at));
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!interactive) return;
    const at = valueAt(event.clientX);
    const active = gesture.current;
    if (active) {
      if (at !== active.last) {
        active.last = at;
        active.scrub = true;
      }
      setPressed(starOf(at));
      if (active.touch || active.scrub) setPreview(at);
      return;
    }
    if (event.pointerType !== 'mouse') return;
    if (heldAt.current === at) return;
    heldAt.current = null;
    setPreview(at);
  };

  const endGesture = (
    event: PointerEvent<HTMLDivElement>,
    cancelled = false,
  ) => {
    const active = gesture.current;
    gesture.current = null;
    setPressed(null);
    if (!active) return;
    if (!cancelled && (active.touch || active.scrub)) {
      const at = valueAt(event.clientX);
      suppressClickUntil.current = event.timeStamp + 500;
      commit(at, { toggle: !active.scrub });
      heldAt.current = active.touch ? null : at;
      if (active.scrub && groupRef.current?.contains(document.activeElement)) {
        const focusIndex = Math.max(
          0,
          Math.round(normalize(at) / step) - 1,
        );
        radios.current[focusIndex]?.focus({ preventScroll: true });
      }
    }
    if (active.touch) setPreview(null);
  };

  const onPointerLeave = (event: PointerEvent<HTMLDivElement>) => {
    if (gesture.current?.touch) return;
    gesture.current = null;
    heldAt.current = null;
    setPressed(null);
    if (event.pointerType === 'mouse') setPreview(null);
  };

  const onRadioClick = (
    event: MouseEvent<HTMLButtonElement>,
    next: number,
  ) => {
    if (event.detail > 0 && event.timeStamp < suppressClickUntil.current) return;
    commit(next, { toggle: true });
  };

  const focusRadioFor = (chosen: number) => {
    const focusIndex = Math.max(0, Math.round(chosen / step) - 1);
    radios.current[focusIndex]?.focus({ preventScroll: true });
  };

  const onRadioKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    own: number,
  ) => {
    const moves: Record<string, number> = {
      ArrowRight: currentValue + step,
      ArrowUp: currentValue + step,
      ArrowLeft: currentValue - step,
      ArrowDown: currentValue - step,
      Home: step,
      End: max,
    };
    let next: number | undefined = moves[event.key];
    const activationKey = event.key === ' ' || event.key === 'Enter';
    const clearKey =
      (event.key === 'Backspace' || event.key === 'Delete') && allowClear;
    if (activationKey) next = own;
    if (clearKey) next = 0;
    if (/^[1-9]$/.test(event.key) && Number(event.key) <= max) {
      next = Number(event.key);
    }
    if (next === undefined) return;
    // 阻止原生 button 的 Enter/Space 合成 click，避免重复提交或误触发清除
    event.preventDefault();
    const chosen = next === 0 ? 0 : Math.max(step, Math.min(max, next));
    commit(chosen, { toggle: activationKey, announce: activationKey || clearKey });
    focusRadioFor(chosen);
  };

  const tabStop = currentValue > 0 ? currentValue : step;

  const renderRadio = (next: number, side: 'left' | 'right' | 'full') => (
    <button
      key={next}
      ref={(node) => {
        radios.current[Math.round(next / step) - 1] = node;
      }}
      type="button"
      role="radio"
      data-slot="rate-radio"
      aria-checked={currentValue === next}
      aria-label={spokenFor(next)}
      tabIndex={interactive && next === tabStop ? 0 : -1}
      disabled={disabled}
      className={cn(
        'absolute m-0 cursor-pointer border-0 bg-transparent p-0 outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-inset disabled:cursor-not-allowed',
        side === 'full' && 'inset-0 rounded-[calc(var(--radius)-6px)]',
        side === 'left' && 'inset-y-0 left-0 w-1/2 rounded-l-[calc(var(--radius)-6px)]',
        side === 'right' && 'inset-y-0 right-0 w-1/2 rounded-r-[calc(var(--radius)-6px)]',
      )}
      onClick={(event) => onRadioClick(event, next)}
      onKeyDown={(event) => onRadioKeyDown(event, next)}
    />
  );

  return (
    <div
      id={id ?? generatedId}
      data-slot="rate"
      data-disabled={disabled || undefined}
      data-readonly={readOnly || undefined}
      className={cn('grid min-w-0 justify-items-start gap-1.5', className)}
      style={style}
    >
      {label ? (
        <span
          id={labelId}
          data-slot="rate-label"
          className="text-sm font-medium leading-5 text-foreground"
        >
          {label}
        </span>
      ) : null}
      <div className="flex max-w-full flex-wrap items-center gap-x-2 gap-y-0.5">
        <div
          ref={groupRef}
          data-slot="rate-stars"
          data-rated={displayValue > 0 || undefined}
          role={readOnly ? 'img' : 'radiogroup'}
          aria-labelledby={readOnly || !label ? undefined : labelId}
          aria-label={
            readOnly
              ? [
                  ariaLabel ?? label,
                  currentValue > 0 ? `${currentValue} / ${max}` : emptyLabel,
                ]
                  .filter(Boolean)
                  .join(': ')
              : label
                ? undefined
                : ariaLabel
          }
          aria-describedby={description && !readOnly ? descriptionId : undefined}
          aria-disabled={disabled || undefined}
          className={cn(
            'inline-flex touch-pan-y select-none gap-0.5',
            NEG_MARGIN_CLASS[size],
          )}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={(event) => endGesture(event)}
          onPointerCancel={(event) => endGesture(event, true)}
          onPointerLeave={onPointerLeave}
        >
          {Array.from({ length: max }, (_, index) => {
            const fill = Math.max(0, Math.min(1, displayValue - index));
            const kept = Math.max(0, Math.min(1, currentValue - index));
            return (
              <span
                key={`${generatedId}-${index}`}
                ref={(node) => {
                  cells.current[index] = node;
                }}
                data-slot="rate-star"
                data-index={index}
                className={cn(
                  'relative grid flex-none place-items-center rounded-md',
                  CELL_CLASS[size],
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'grid transition-transform duration-(--duration-ui-fast) ease-ui-out',
                    GLYPH_CLASS[size],
                    pressed === index ? 'scale-95' : 'scale-100',
                  )}
                >
                  <Star
                    strokeWidth={1.5}
                    className={cn(
                      'col-start-1 row-start-1 size-full transition-colors duration-(--duration-ui-base)',
                      displayValue > 0
                        ? 'fill-border/70 text-border'
                        : 'fill-transparent text-muted-foreground/50',
                    )}
                  />
                  <span
                    data-slot="rate-star-kept"
                    className="col-start-1 row-start-1 grid transition-[clip-path] duration-(--duration-ui-fast) ease-ui-out"
                    style={{ clipPath: clipPathFor(kept) }}
                  >
                    <Star
                      strokeWidth={1.5}
                      className="size-full fill-current text-warning/30"
                    />
                  </span>
                  <span
                    data-slot="rate-star-fill"
                    className="col-start-1 row-start-1 grid transition-[clip-path] duration-(--duration-ui-fast) ease-ui-out"
                    style={{
                      clipPath: clipPathFor(fill),
                      transitionDelay:
                        displayValue === currentValue
                          ? undefined
                          : `${index * 20}ms`,
                    }}
                  >
                    <Star
                      strokeWidth={1.5}
                      className="size-full fill-current text-warning"
                    />
                  </span>
                </span>
                {!readOnly && allowHalf ? renderRadio(index + 0.5, 'left') : null}
                {!readOnly
                  ? renderRadio(index + 1, allowHalf ? 'right' : 'full')
                  : null}
              </span>
            );
          })}
        </div>
        {showValue ? (
          <span
            aria-hidden="true"
            data-slot="rate-value"
            data-empty={displayValue === 0 || undefined}
            className={cn(
              'inline-grid whitespace-nowrap text-sm leading-5 tabular-nums transition-colors',
              displayValue === 0 ? 'text-muted-foreground/70' : 'text-muted-foreground',
            )}
          >
            {[0, ...steps].map((next) => (
              <span
                key={next}
                aria-hidden="true"
                className="invisible col-start-1 row-start-1"
              >
                {textFor(next)}
              </span>
            ))}
            <span
              key={textFor(displayValue)}
              data-slot="rate-value-current"
              className="col-start-1 row-start-1 animate-in fade-in-0 duration-150"
            >
              {textFor(displayValue)}
            </span>
          </span>
        ) : null}
      </div>
      {description ? (
        <span
          id={descriptionId}
          data-slot="rate-description"
          className="text-xs leading-5 text-muted-foreground"
        >
          {description}
        </span>
      ) : null}
      {!readOnly ? (
        <span
          className="sr-only"
          aria-live="polite"
          data-slot="rate-live"
        >
          {announcement}
        </span>
      ) : null}
      {name ? <input type="hidden" name={name} value={currentValue} /> : null}
    </div>
  );
}
