import { useEffect, useId, useRef, useState } from 'react';
import type {
  CSSProperties,
  KeyboardEvent,
  PointerEvent as ReactPointerEvent,
  ReactNode,
} from 'react';

import { cn } from '../lib/utils.js';

export type SliderValue = number | [number, number];

export interface SliderMark {
  value: number;
  label?: string;
}

export interface SliderSurfaceProps<T extends SliderValue = SliderValue> {
  /** 可见标签（显示在轨道上方；range 拇指默认以 thumbLabels 或 label 命名） */
  label?: string;
  /** 无可见 label 时的无障碍名称 */
  ariaLabel?: string;
  value?: T;
  defaultValue?: T;
  /** 拖动或按键过程中的每次步进回调 */
  onValueChange?: (value: T) => void;
  /** 拖动松开或按键变更后提交一次的回调（适合放重活，如接口请求） */
  onValueCommit?: (value: T) => void;
  min?: number;
  max?: number;
  step?: number;
  /** PageUp / PageDown / Shift+方向键的步距（缺省取区间约十分之一并按 step 对齐） */
  largeStep?: number;
  /** 轨道刻度；带 label 的刻度在轨道下方打印文字且可点击跳转 */
  marks?: (number | SliderMark)[];
  /** range 两拇指之间的最小间距（单位：step 的倍数） */
  minStepsBetweenThumbs?: number;
  /** 格式化旁侧读数、气泡与 aria-valuetext */
  format?: (value: number) => string;
  /** 是否在标签行右侧显示当前值读数（缺省 true） */
  showValue?: boolean;
  /** 拖动、键盘聚焦或刚松开时是否在拇指上方显示数值气泡（缺省 true） */
  bubble?: boolean;
  /** range 两拇指的无障碍名称 */
  thumbLabels?: [string, string];
  /** 轨道前内容（如图标、静音按钮） */
  start?: ReactNode;
  /** 轨道后内容 */
  end?: ReactNode;
  /** 原生表单提交 name（每个拇指渲染一个隐藏 input） */
  name?: string;
  disabled?: boolean;
  id?: string;
  className?: string;
  style?: CSSProperties;
}

type DragState = {
  pointerId: number;
  index: number;
  /** 指针位置相对拇指中心的偏移百分比（直接按住拇指拖动时保留抓取偏移） */
  grabOffset: number;
  /** 本次手势是否修改过值 */
  changed: boolean;
};

const decimalsOf = (value: number) =>
  (String(value).split('.')[1] ?? '').length;
const clamp = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, value));

/**
 * Arc 风格 Slider 组合组件（https://uiarc.dev/components/slider）：
 * 单值（number）与双滑块区间（[number, number]）共用一个实现；
 * 轨道按压选最近拇指、拇指抓取偏移、pointer capture 拖动、范围钳制；
 * 支持 marks 刻度与可点击刻度标签、range 最小间距、largeStep / PageUp /
 * PageDown / Shift+方向键 / Home / End、旁侧 tabular-nums 读数、拇指上方
 * 数值气泡（显示中位置边缘收拢）、start/end 槽位、隐藏 input 与完整
 * role="slider" aria 属性。轨道与拇指沿用 pactor --slider-* 与密度令牌。
 */
export function SliderSurface<T extends SliderValue = SliderValue>(
  props: SliderSurfaceProps<T>,
) {
  const {
    label,
    ariaLabel,
    value,
    defaultValue,
    onValueChange,
    onValueCommit,
    min = 0,
    max = 100,
    step: stepProp = 1,
    largeStep,
    marks,
    minStepsBetweenThumbs = 0,
    format,
    showValue = true,
    bubble = true,
    thumbLabels,
    start,
    end,
    name,
    disabled = false,
    id,
    className,
    style,
  } = props;

  const labelId = useId();
  const step = stepProp > 0 ? stepProp : 1;
  const span = max - min || 1;
  const initialSource = value ?? defaultValue;
  const isRange =
    Array.isArray(initialSource) ||
    (Array.isArray(value) && value.length === 2);

  const toArray = (input: SliderValue | undefined): number[] => {
    if (input === undefined) return isRange ? [min, max] : [min];
    if (Array.isArray(input)) return [input[0] ?? min, input[1] ?? max];
    return [input];
  };

  const [internal, setInternal] = useState<number[]>(() => toArray(defaultValue));
  const rawValues = value !== undefined ? toArray(value) : internal;
  const decimals = Math.max(decimalsOf(step), decimalsOf(min));
  const formatValue =
    format ?? ((input: number) => String(Number(input.toFixed(decimals))));

  const gap = isRange ? minStepsBetweenThumbs * step : 0;
  const pct = (input: number) => ((input - min) / span) * 100;
  const valueAt = (percent: number) => min + (percent / 100) * span;
  const snap = (input: number) =>
    Number((min + Math.round((input - min) / step) * step).toFixed(decimals));
  const lowOf = (index: number, current: number[]) =>
    index === 1 ? (current[0] ?? min) + gap : min;
  const highOf = (index: number, current: number[]) =>
    index === 0 && isRange ? (current[1] ?? max) - gap : max;
  const settle = (index: number, input: number, current: number[]) =>
    clamp(
      snap(clamp(input, min, max)),
      lowOf(index, current),
      highOf(index, current),
    );

  const effectiveValues = isRange
    ? [rawValues[0] ?? min, rawValues[1] ?? max]
    : [rawValues[0] ?? min];

  const latest = useRef(effectiveValues);
  latest.current = effectiveValues;

  const [dragging, setDragging] = useState<number | null>(null);
  const [keyFocus, setKeyFocus] = useState<number | null>(null);
  const [linger, setLinger] = useState<number | null>(null);
  const [lastActive, setLastActive] = useState(isRange ? 1 : 0);
  const dragRef = useRef<DragState | null>(null);
  const lingerTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const controlRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const thumbRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(
    () => () => {
      if (lingerTimer.current) clearTimeout(lingerTimer.current);
    },
    [],
  );

  const emit = (next: number[]) =>
    (isRange ? [next[0], next[1]] : next[0]) as T;

  const commit = (index: number, next: number): boolean => {
    const current = latest.current;
    if (current[index] === next) return false;
    const updated = current.map((item, at) => (at === index ? next : item));
    latest.current = updated;
    if (value === undefined) setInternal(updated);
    onValueChange?.(emit(updated));
    return true;
  };

  const nearest = (atPct: number, current: number[]) => {
    if (!isRange) return 0;
    const low = Math.abs(atPct - pct(current[0] ?? min));
    const high = Math.abs(atPct - pct(current[1] ?? max));
    return low === high
      ? atPct < pct(current[0] ?? min)
        ? 0
        : 1
      : low < high
        ? 0
        : 1;
  };

  const holdBubble = (index: number) => {
    if (lingerTimer.current) clearTimeout(lingerTimer.current);
    setLinger(index);
    lingerTimer.current = setTimeout(() => setLinger(null), 700);
  };

  const focusThumb = (index: number) => {
    thumbRefs.current[index]?.focus({ preventScroll: true });
  };

  const pointerPercent = (clientX: number) => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect) return 0;
    return ((clientX - rect.left) / (rect.width || 1)) * 100;
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (disabled || event.button !== 0 || event.isPrimary === false) return;
    const current = latest.current;
    const at = pointerPercent(event.clientX);
    const thumbEl = (event.target as HTMLElement).closest<HTMLElement>(
      '[data-slot="slider-thumb"]',
    );
    let index: number;
    let grabOffset = 0;
    if (thumbEl && thumbEl.dataset.index !== undefined) {
      index = Number(thumbEl.dataset.index);
      grabOffset = at - pct(current[index] ?? min);
    } else {
      index = nearest(at, current);
    }

    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // jsdom / 不支持 pointer capture 的环境仍可正常跟踪事件
    }
    dragRef.current = { pointerId: event.pointerId, index, grabOffset, changed: false };
    setDragging(index);
    setLastActive(index);
    setKeyFocus(null);
    if (lingerTimer.current) clearTimeout(lingerTimer.current);
    setLinger(null);
    thumbRefs.current[index]?.focus({ preventScroll: true });

    if (!thumbEl) {
      const next = settle(index, valueAt(at), current);
      dragRef.current.changed = commit(index, next);
    }
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId || disabled) return;
    const current = latest.current;
    const rawPct = pointerPercent(event.clientX) - drag.grabOffset;
    const next = settle(drag.index, valueAt(rawPct), current);
    if (commit(drag.index, next)) drag.changed = true;
  };

  const endDrag = (
    event: ReactPointerEvent<HTMLDivElement>,
    cancelled = false,
  ) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    try {
      if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // 忽略释放异常
    }
    setDragging(null);
    holdBubble(drag.index);
    if (!cancelled) {
      const current = latest.current;
      // 拖动结束若值与最新内部一致则 commit 已在 move 中完成；统一补一次最终步进对齐
      const next = settle(drag.index, current[drag.index] ?? min, current);
      commit(drag.index, next);
      onValueCommit?.(emit(latest.current));
    }
  };

  const onThumbKeyDown = (
    index: number,
    event: KeyboardEvent<HTMLDivElement>,
  ) => {
    if (disabled) return;
    const current = latest.current;
    const now = current[index] ?? min;
    const defaultLarge =
      largeStep && largeStep > 0
        ? largeStep
        : Math.max(step, Math.round(span / 10 / step) * step);
    const moves: Record<string, number> = {
      ArrowRight: step,
      ArrowUp: step,
      ArrowLeft: -step,
      ArrowDown: -step,
      PageUp: defaultLarge,
      PageDown: -defaultLarge,
    };
    let wanted: number;
    if (event.key === 'Home') wanted = lowOf(index, current);
    else if (event.key === 'End') wanted = highOf(index, current);
    else if (event.key in moves) {
      const delta = moves[event.key] ?? 0;
      wanted =
        now +
        (event.shiftKey && event.key.startsWith('Arrow')
          ? Math.sign(delta) * defaultLarge
          : delta);
    } else return;

    event.preventDefault();
    setKeyFocus(index);
    setLastActive(index);
    if (lingerTimer.current) clearTimeout(lingerTimer.current);
    setLinger(null);
    const next = settle(index, wanted, current);
    if (commit(index, next)) {
      onValueCommit?.(emit(latest.current));
    }
  };

  const jumpTo = (target: number) => {
    if (disabled) return;
    const current = latest.current;
    const index = nearest(pct(target), current);
    const next = settle(index, target, current);
    setLastActive(index);
    holdBubble(index);
    focusThumb(index);
    if (commit(index, next)) {
      onValueCommit?.(emit(latest.current));
    }
  };

  const markList = (marks ?? [])
    .map((mark) => (typeof mark === 'number' ? { value: mark } : mark))
    .filter((mark) => mark.value >= min && mark.value <= max);
  const ticks = markList.filter(
    (mark) => mark.value > min && mark.value < max,
  );
  const labelled = markList.filter((mark) => mark.label);

  const firstValue = effectiveValues[0] ?? min;
  const secondValue = effectiveValues[1] ?? max;
  const fromPct = isRange
    ? clamp(pct(firstValue), 0, 100)
    : 0;
  const toPct = clamp(pct(isRange ? secondValue : firstValue), 0, 100);

  const defaultRangeNames: [string, string] = [
    'Minimum',
    'Maximum',
  ];

  const renderTickDots = (inFill: boolean) =>
    ticks.map((mark) => (
      <span
        key={mark.value}
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute top-1/2 size-1 -translate-x-1/2 -translate-y-1/2 rounded-full',
          inFill ? 'bg-primary-foreground/70' : 'bg-foreground/30',
        )}
        style={{ left: `${pct(mark.value)}%` }}
      />
    ));

  return (
    <div
      id={id}
      data-slot="slider"
      data-disabled={disabled || undefined}
      data-dragging={dragging !== null || undefined}
      className={cn('block w-full min-w-0 select-none text-sm', className)}
      style={style}
    >
      {label || showValue ? (
        <div
          data-slot="slider-header"
          className="mb-1.5 flex min-w-0 items-baseline justify-between gap-4"
        >
          {label ? (
            <span
              id={labelId}
              data-slot="slider-label"
              className="min-w-0 truncate font-medium text-foreground"
            >
              {label}
            </span>
          ) : (
            <span />
          )}
          {showValue ? (
            <span
              aria-hidden="true"
              data-slot="slider-readout"
              className="inline-flex flex-none items-center gap-1 text-muted-foreground tabular-nums whitespace-nowrap"
            >
              <span>{formatValue(firstValue)}</span>
              {isRange ? (
                <>
                  <span className="text-muted-foreground/50">–</span>
                  <span>{formatValue(secondValue)}</span>
                </>
              ) : null}
            </span>
          ) : null}
        </div>
      ) : null}
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center">
        {start ? (
          <div
            data-slot="slider-start"
            className="col-start-1 mr-3 flex items-center text-muted-foreground"
          >
            {start}
          </div>
        ) : null}
        <div
          ref={controlRef}
          data-slot="slider-control"
          className={cn(
            'relative col-start-2 flex h-8 w-full touch-pan-y cursor-pointer items-center px-[calc(var(--pactor-control-box)/2)]',
            disabled && 'cursor-not-allowed',
            dragging !== null && 'cursor-grabbing',
          )}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={(event) => endDrag(event)}
          onPointerCancel={(event) => endDrag(event, true)}
          onLostPointerCapture={(event) => endDrag(event)}
        >
          <div
            ref={trackRef}
            data-slot="slider-track"
            className="relative h-(--pactor-slider-track-size) flex-1 rounded-full bg-(--slider-track)"
          >
            {renderTickDots(false)}
            <div
              data-slot="slider-indicator"
              className="absolute inset-0 rounded-full bg-(--slider-range)"
              style={{
                clipPath: `inset(0 ${(100 - toPct).toFixed(3)}% 0 ${fromPct.toFixed(3)}% round 999px)`,
                transition: dragging !== null ? 'none' : 'clip-path 150ms ease-out',
              }}
            >
              {renderTickDots(true)}
            </div>
          </div>
          <div className="pointer-events-none absolute inset-x-[calc(var(--pactor-control-box)/2)] inset-y-0">
            {effectiveValues.map((item, index) => {
              const positionPct = clamp(pct(item), 0, 100);
              return (
                <div
                  key={index}
                  className="pointer-events-none absolute top-1/2 -translate-y-1/2"
                  style={{
                    left: `${positionPct}%`,
                    zIndex: lastActive === index ? 2 : 1,
                  }}
                >
                  <div
                    ref={(node) => {
                      thumbRefs.current[index] = node;
                    }}
                    role="slider"
                    data-slot="slider-thumb"
                    data-index={index}
                    data-active={dragging === index || undefined}
                    tabIndex={disabled ? -1 : 0}
                    aria-label={
                      thumbLabels
                        ? thumbLabels[index]
                        : isRange
                          ? defaultRangeNames[index]
                          : label
                            ? undefined
                            : ariaLabel
                    }
                    aria-labelledby={
                      thumbLabels
                        ? undefined
                        : isRange
                          ? undefined
                          : label
                            ? labelId
                            : undefined
                    }
                    aria-valuemin={lowOf(index, effectiveValues)}
                    aria-valuemax={highOf(index, effectiveValues)}
                    aria-valuenow={item}
                    aria-valuetext={formatValue(item)}
                    aria-orientation="horizontal"
                    aria-disabled={disabled || undefined}
                    className={cn(
                      'pointer-events-auto block size-(--pactor-control-box) -translate-x-1/2 cursor-grab rounded-full border border-primary bg-(--slider-thumb) shadow-sm outline-none transition-[scale,box-shadow] duration-150 focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50',
                      dragging === index && 'cursor-grabbing scale-110',
                    )}
                    onKeyDown={(event) => onThumbKeyDown(index, event)}
                    onFocus={(event) => {
                      if (event.currentTarget.matches(':focus-visible')) {
                        setKeyFocus(index);
                      }
                    }}
                    onBlur={() => {
                      setKeyFocus((currentIndex) =>
                        currentIndex === index ? null : currentIndex,
                      );
                    }}
                  />
                </div>
              );
            })}
            {bubble
              ? effectiveValues.map((item, index) => {
                  const positionPct = clamp(pct(item), 0, 100);
                  const visible =
                    !disabled &&
                    (dragging === index ||
                      keyFocus === index ||
                      linger === index);
                  return (
                    <div
                      key={`bubble-${index}`}
                      aria-hidden="true"
                      data-slot="slider-bubble"
                      data-visible={visible || undefined}
                      className="pointer-events-none absolute bottom-1/2 left-0 mb-3"
                      style={{
                        left: `clamp(40px, ${positionPct}%, calc(100% - 40px))`,
                      }}
                    >
                      <span
                        className={cn(
                          'inline-flex min-h-7 -translate-x-1/2 items-center rounded-full bg-foreground px-3 text-xs font-medium text-background shadow-md tabular-nums whitespace-nowrap transition-[opacity,scale,translate] duration-150 ease-ui-out',
                          visible
                            ? 'translate-y-0 scale-100 opacity-100'
                            : 'translate-y-1 scale-95 opacity-0',
                        )}
                      >
                        {formatValue(item)}
                      </span>
                    </div>
                  );
                })
              : null}
          </div>
        </div>
        {end ? (
          <div
            data-slot="slider-end"
            className="col-start-3 ml-3 flex items-center text-muted-foreground"
          >
            {end}
          </div>
        ) : null}
        {labelled.length > 0 ? (
          <div
            aria-hidden="true"
            data-slot="slider-marks"
            className="relative col-start-2 row-start-2 mt-0.5 h-5 text-xs text-muted-foreground tabular-nums"
            style={{
              marginInline: 'calc(var(--pactor-control-box) / 2)',
            }}
          >
            {labelled.map((mark) => {
              const on = isRange
                ? mark.value >= firstValue && mark.value <= secondValue
                : mark.value <= firstValue;
              const isStart = mark.value === min;
              const isEnd = mark.value === max;
              return (
                <span
                  key={mark.value}
                  data-slot="slider-mark"
                  data-on={on || undefined}
                  className={cn(
                    'absolute top-0 cursor-pointer transition-colors duration-150 hover:text-foreground',
                    on ? 'text-foreground' : 'text-muted-foreground',
                    disabled && 'cursor-not-allowed',
                  )}
                  style={{
                    left: `${pct(mark.value)}%`,
                    transform: isStart
                      ? 'none'
                      : isEnd
                        ? 'translateX(-100%)'
                        : 'translateX(-50%)',
                  }}
                  onClick={() => jumpTo(mark.value)}
                >
                  {mark.label}
                </span>
              );
            })}
          </div>
        ) : null}
      </div>
      {name
        ? effectiveValues.map((item, index) => (
            <input
              key={index}
              type="hidden"
              name={name}
              value={item}
              disabled={disabled}
            />
          ))
        : null}
    </div>
  );
}
