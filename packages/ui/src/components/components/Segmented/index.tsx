import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";

import { cn } from "../../../lib/utils.js";
import { useFormContext } from "../Form/context.js";
import { FieldShell } from "../Form/form-item.js";
import { Icon } from "../Icon/index.js";
import type { FieldRule } from "../Input/index.js";

/** 分段选项；`icon` 为 Icon 白名单图标名（kebab-case 或 PascalCase） */
export interface SegmentedOption {
  label: string;
  value: string | number;
  icon?: string;
  disabled?: boolean;
  /** label 后的附加内容（ReactNode，如小徽标、图标等） */
  accessory?: ReactNode;
  /** label 后的轻量数字/文本角标（DSL 可直接声明，如未读数 3）；accessory 存在时优先 accessory */
  badge?: string | number;
}

export type SegmentedShape = "rounded" | "pill";

export interface SegmentedProps {
  /** 字段名；在 Form 内声明 name 即自动成为表单项 */
  name?: string;
  /** 表单项标签 */
  label?: string;
  /** 校验规则 */
  rules?: FieldRule[];
  /** 选项列表（可含表达式解析后的数组） */
  options?: SegmentedOption[];
  /** 受控值（独立渲染时生效）；Form 内作为字段初始值（优先于 Form initialValues） */
  value?: string | number;
  /** 整体禁用 */
  disabled?: boolean;
  /** 选中变化事件，传出选中项的 value */
  onChange?: (value: string | number) => void;
  /** onChange 的语义别名（Arc onValueChange；同时提供时都会触发） */
  onValueChange?: (value: string | number) => void;
  /** 指针进入或焦点到达某选项但尚未选择时触发（可用于预加载该选项对应的数据） */
  onOptionIntent?: (value: string | number) => void;
  /** 撑满父容器宽度并将宽度均分给各分段（默认 false，适合手机或窄面板） */
  fullWidth?: boolean;
  /** 外观形状：rounded 为 Arc 圆角矩形浮起卡片（默认）；pill 为全圆角胶囊 */
  shape?: SegmentedShape;
  /** 通用：根节点 class（Form 内为 form-item 容器，独立渲染时为控件本身） */
  className?: string;
  /** 通用：根节点内联样式（同 className 的挂载规则） */
  style?: CSSProperties;
  /** 控件根节点 id；缺省自动生成。分组控件无法被 label 的 htmlFor 关联，
   * 供外部 aria-labelledby 引用（独立渲染时也可作为锚点） */
  id?: string;
  /** 分组无障碍名；缺省独立渲染回退 label，Form 内用 label 的 aria-labelledby */
  "aria-label"?: string;
}

const FADE_ROOM_PX = 20;
const EMPTY_OPTIONS: SegmentedOption[] = [];

/**
 * Segmented 适配器（Arc 风格参考 https://uiarc.dev/components/segmented-control）：
 * 圆角矩形双层同心圆角轨道 + 细边框浮起选中卡片滑动（默认 shape="rounded"，
 * 可选 shape="pill" 胶囊形态）；轨道宽度受 max-width:100% 约束，选项超出时
 * 内部横向滚动（隐藏滚动条）并按滚动位置在有余量侧显示 20px 边缘渐隐，选中项
 * 自动平滑滚入可视区。支持选项 badge/accessory、onOptionIntent 预加载意图与
 * fullWidth 均分拉伸。保留原 radiogroup/radio 角色、roving tabindex、键盘跳过
 * 禁用项、Form 表单项集成及 onChange 语义。
 */
export function Segmented({
  name,
  label,
  rules,
  options = EMPTY_OPTIONS,
  value,
  disabled,
  onChange,
  onValueChange,
  onOptionIntent,
  fullWidth = false,
  shape = "rounded",
  className,
  style,
  id,
  "aria-label": ariaLabel,
}: SegmentedProps) {
  const form = useFormContext();
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const labelId = `${controlId}-label`;
  const inForm =
    form?.inForm === true && typeof name === "string" && name !== "";
  const [innerValue, setInnerValue] = useState<string | number | undefined>(
    value,
  );

  useEffect(() => {
    if (inForm && form && name) {
      form.registerField(name, rules, value);
      return () => form.unregisterField(name);
    }
    return undefined;
  });

  const current =
    inForm && form && name ? form.values[name] : (value ?? innerValue);

  const handleChange = (option: SegmentedOption) => {
    if (disabled || option.disabled) return;
    if (inForm && form && name) {
      form.setValue(name, option.value);
    } else if (value === undefined) {
      setInnerValue(option.value);
    }
    onChange?.(option.value);
    onValueChange?.(option.value);
  };

  const trackRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [indicator, setIndicator] = useState<{
    left: number;
    width: number;
  } | null>(null);
  const [edges, setEdges] = useState({ start: false, end: false });
  const firstScrollRef = useRef(true);

  const activeIndex = options.findIndex((option) => option.value === current);
  const enabledIndexes = options
    .map((option, index) => (option.disabled ? -1 : index))
    .filter((index) => index >= 0);
  const tabStopIndex = disabled
    ? -1
    : activeIndex >= 0 && !options[activeIndex]?.disabled
      ? activeIndex
      : (enabledIndexes[0] ?? -1);

  const measure = useCallback(() => {
    const track = trackRef.current;
    const el = activeIndex >= 0 ? itemRefs.current[activeIndex] : null;
    const nextIndicator = el
      ? { left: el.offsetLeft, width: el.offsetWidth }
      : null;
    setIndicator((prev) =>
      prev &&
      nextIndicator &&
      prev.left === nextIndicator.left &&
      prev.width === nextIndicator.width
        ? prev
        : prev === nextIndicator
          ? prev
          : nextIndicator,
    );
    if (track) {
      const rest = track.scrollWidth - track.clientWidth - track.scrollLeft;
      const start = track.scrollLeft > 1;
      const end = rest > 1;
      setEdges((prev) =>
        prev.start === start && prev.end === end ? prev : { start, end },
      );
    }
  }, [activeIndex, options, fullWidth]);

  useLayoutEffect(() => {
    measure();
    const track = trackRef.current;
    window.addEventListener("resize", measure);
    const observer =
      track && typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(measure)
        : null;
    if (track) observer?.observe(track);
    return () => {
      window.removeEventListener("resize", measure);
      observer?.disconnect();
    };
  }, [measure]);

  useEffect(() => {
    const track = trackRef.current;
    const button = activeIndex >= 0 ? itemRefs.current[activeIndex] : null;
    if (!track || !button || track.scrollWidth <= track.clientWidth) {
      firstScrollRef.current = false;
      return;
    }
    const start = button.offsetLeft - FADE_ROOM_PX;
    const end =
      button.offsetLeft +
      button.offsetWidth +
      FADE_ROOM_PX -
      track.clientWidth;
    let left = track.scrollLeft;
    if (track.scrollLeft > start) left = start;
    else if (track.scrollLeft < end) left = end;
    if (left !== track.scrollLeft) {
      const reduced =
        typeof window !== "undefined" &&
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const behavior = firstScrollRef.current || reduced ? "auto" : "smooth";
      if (typeof track.scrollTo === "function") {
        track.scrollTo({ left: Math.max(0, left), behavior });
      } else {
        track.scrollLeft = Math.max(0, left);
      }
    }
    firstScrollRef.current = false;
  }, [activeIndex, current, options]);

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (disabled || enabledIndexes.length === 0) return;
    const { key } = event;
    if (
      key !== "ArrowRight" &&
      key !== "ArrowDown" &&
      key !== "ArrowLeft" &&
      key !== "ArrowUp" &&
      key !== "Home" &&
      key !== "End"
    ) {
      return;
    }
    event.preventDefault();

    const first = enabledIndexes[0]!;
    const last = enabledIndexes[enabledIndexes.length - 1]!;
    if (key === "Home" || key === "End") {
      const target = key === "Home" ? first : last;
      handleChange(options[target]!);
      itemRefs.current[target]?.focus({ preventScroll: true });
      return;
    }

    const currentIndex = enabledIndexes.includes(activeIndex)
      ? activeIndex
      : tabStopIndex >= 0
        ? tabStopIndex
        : first;
    const position = enabledIndexes.indexOf(currentIndex);
    const delta = key === "ArrowRight" || key === "ArrowDown" ? 1 : -1;
    const nextIndex =
      enabledIndexes[
        (position + delta + enabledIndexes.length) % enabledIndexes.length
      ]!;
    handleChange(options[nextIndex]!);
    itemRefs.current[nextIndex]?.focus({ preventScroll: true });
  };

  const pillShape = shape === "pill";
  const itemRadius = pillShape
    ? "rounded-full"
    : "rounded-[calc(var(--radius)-4px)]";

  const control = (
    <div
      id={controlId}
      ref={trackRef}
      data-slot="segmented"
      data-shape={shape}
      data-fade-start={edges.start || undefined}
      data-fade-end={edges.end || undefined}
      role="radiogroup"
      aria-label={ariaLabel ?? (!inForm ? label : undefined)}
      aria-labelledby={
        !ariaLabel && inForm && label ? labelId : undefined
      }
      aria-disabled={disabled || undefined}
      onKeyDown={handleKeyDown}
      onScroll={measure}
      className={cn(
        "relative inline-flex max-w-full min-w-0 items-center gap-0.5 overflow-x-auto overscroll-behavior-x-contain border border-border bg-muted p-[3px]",
        fullWidth ? "w-full" : "w-fit flex-shrink",
        pillShape ? "rounded-full" : "rounded-[var(--radius)]",
        disabled && "cursor-not-allowed opacity-50",
        inForm ? undefined : className,
      )}
      style={inForm ? undefined : style}
    >
      {indicator ? (
        <span
          data-slot="segmented-indicator"
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute top-[3px] bottom-[3px] border border-border bg-card shadow-xs",
            itemRadius,
            "motion-safe:transition-[left,width] motion-safe:duration-(--duration-ui-base) motion-safe:ease-ui-out",
          )}
          style={{ left: indicator.left, width: indicator.width }}
        />
      ) : null}
      {options.map((option, index) => {
        const active = current === option.value;
        const isOptionDisabled = disabled === true || option.disabled === true;
        return (
          <button
            key={option.value}
            ref={(el) => {
              itemRefs.current[index] = el;
            }}
            type="button"
            role="radio"
            aria-checked={active}
            data-slot="segmented-item"
            data-value={option.value}
            tabIndex={index === tabStopIndex ? 0 : -1}
            disabled={isOptionDisabled}
            onClick={() => handleChange(option)}
            onPointerEnter={() => {
              if (!isOptionDisabled) onOptionIntent?.(option.value);
            }}
            onFocus={() => {
              if (!isOptionDisabled) onOptionIntent?.(option.value);
            }}
            className={cn(
              "relative inline-flex min-h-(--pactor-control-height-sm) items-center justify-center gap-1.5 px-3 text-sm font-medium whitespace-nowrap transition-colors",
              itemRadius,
              fullWidth ? "flex-1" : "flex-none",
              active
                ? "cursor-default text-foreground"
                : "cursor-pointer text-muted-foreground hover:text-foreground",
              "disabled:cursor-not-allowed disabled:opacity-50",
            )}
          >
            {option.icon ? <Icon name={option.icon} size="sm" /> : null}
            <span className="min-w-0 truncate">{option.label}</span>
            {option.accessory !== undefined && option.accessory !== null ? (
              <span className="inline-flex flex-none items-center">
                {option.accessory}
              </span>
            ) : option.badge !== undefined ? (
              <span
                data-slot="segmented-badge"
                className={cn(
                  "inline-flex flex-none items-center rounded-full px-1.5 text-[11px] leading-4 font-medium tabular-nums",
                  active
                    ? "bg-primary/10 text-primary"
                    : "bg-foreground/10 text-muted-foreground",
                )}
              >
                {option.badge}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );

  if (inForm && form && name) {
    return (
      <FieldShell
        layout={form.layout}
        label={label}
        labelId={labelId}
        ariaTarget="group"
        rules={rules}
        error={form.errors[name]}
        className={className}
        style={style}
      >
        {control}
      </FieldShell>
    );
  }

  return control;
}
