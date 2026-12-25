import { useI18n } from '@pactor-app/runtime';
import {
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  isBefore,
  isValid,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfWeek,
  subDays,
  subMonths,
} from 'date-fns';
import { enUS, zhCN } from 'date-fns/locale';
import { Calendar as CalendarIcon, ChevronDownIcon } from 'lucide-react';
import { DayButton, type DayButtonProps, type Matcher } from 'react-day-picker';
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react';

import { cn } from '../../../lib/utils.js';
import { CalendarSurface } from '../../../ui/calendar-surface.js';
import { Calendar as ShadcnCalendar } from '../../../ui/calendar.js';
import { Popover, PopoverContent, PopoverTrigger } from '../../../ui/popover.js';
import { CLEARABLE_GROUP, CLEARABLE_ICON_HIDE, ClearHoverButton } from '../../clearable.js';
import { CONTROL_SIZE_BOX, type ControlSize } from '../../control-size.js';
import {
  defaultEndTime,
  defaultStartTime,
  TimeColumns,
  timeOfDate,
  withTime,
  type TimeParts,
} from '../../time-columns.js';
import { formItemClass, useFormContext } from '../Form/context.js';
import type { FieldRule } from '../Input/index.js';

/** 时间精度（showTime 时生效）：'HH:mm:ss'（缺省，含秒列）或 'HH:mm'（无秒列、值无秒） */
export type DatePickerTimeFormat = 'HH:mm:ss' | 'HH:mm';

/** range 模式值（ISO 日期对；showTime 时两端为日期时间字符串） */
export interface DateRangeValue {
  start: string;
  end: string;
}

/** 内置预设 key（计算与文案由框架提供，label 可覆盖） */
export type DatePickerPresetKey = 'today' | 'thisWeek' | 'thisMonth';

/**
 * presets 数组项的三种形态：
 * - `{ key, label? }`：内置项（today / thisWeek / thisMonth），label 覆盖内置 i18n 文案
 * - `{ label, days: N }`：最近 N 天（含今天）
 * - `{ label, range: { start, end } }`：显式 ISO 区间
 */
export type DatePickerPreset =
  | { key: DatePickerPresetKey; label?: string }
  | { label: string; days: number }
  | { label: string; range: DateRangeValue };

interface DatePickerCommonProps {
  /** 字段名；在 Form 内声明 name 即自动成为表单项 */
  name?: string;
  /** 表单项标签 */
  label?: string;
  /** 校验规则 */
  rules?: FieldRule[];
  /** 字段下方辅助说明文案（与触发器经 aria-describedby 关联） */
  description?: string;
  /** 占位文案（缺省取 i18n key，按 mode 区分 single/range） */
  placeholder?: string;
  disabled?: boolean;
  /** 控件尺寸（默认 middle，即现行 h-9 尺寸） */
  size?: ControlSize;
  /** 同时选择时间：浮层内日历右侧渲染时/分（/秒）列，值带时间（缺省关闭） */
  showTime?: boolean;
  /** 时间精度（仅在 showTime 时生效）：'HH:mm:ss'（缺省，含秒列）或 'HH:mm'（无秒列、值无秒） */
  timeFormat?: DatePickerTimeFormat;
  /** hover 清除（缺省开启，传 false 关闭）：有值时悬停触发器，右侧箭头替换为 ×，点击清空当前值 */
  allowClear?: boolean;
  /**
   * 快捷预设栏：未提供时 range 模式缺省为内置三项（今天/本周/本月），
   * single 模式不渲染；`false` 显式关闭
   */
  presets?: DatePickerPreset[] | false;
  /** 最早可选日期（ISO 日期字符串 yyyy-MM-dd），同时约束切月边界 */
  minDate?: string;
  /** 最晚可选日期（ISO 日期字符串 yyyy-MM-dd），同时约束切月边界 */
  maxDate?: string;
  /** 禁用日期：ISO 字符串数组（DSL 可用）或判定函数（React 用法） */
  disabledDates?: string[] | ((date: Date) => boolean);
  /** 按星期禁用（0 = 周日 … 6 = 周六，如 [0, 6] 禁用周末） */
  disabledWeekdays?: number[];
  /** 每周起始日（0 = 周日 … 6 = 周六），缺省随 locale */
  weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  /** single 模式下在日历头部显示「今天」快捷按钮（缺省 false） */
  showToday?: boolean;
  /** 触发器值显示格式（Intl.DateTimeFormatOptions）；不传时沿用 ISO 字符串显示 */
  formatOptions?: Intl.DateTimeFormatOptions;
  /** 通用：根节点 class（Form 内为 form-item 容器；独立无 label/description 时为触发器，否则为字段容器） */
  className?: string;
  /** 通用：根节点内联样式（同 className 的挂载规则） */
  style?: CSSProperties;
  /** 触发器 id；缺省自动生成。独立渲染时供外部 label 的 htmlFor 关联 */
  id?: string;
  /** 触发器 class：独立渲染时补充设计稿尺寸 / 圆角等样式 */
  triggerClassName?: string;
  /** 触发器右侧图标 class：定制图标尺寸 / 颜色，clearable 的悬停隐藏自动合并 */
  iconClassName?: string;
}

export interface DatePickerSingleProps extends DatePickerCommonProps {
  /** 选择模式（缺省 single） */
  mode?: 'single';
  /** 受控值（ISO 日期字符串 yyyy-MM-dd；showTime 时为 yyyy-MM-dd HH:mm[:ss]）；Form 内作为字段初始值 */
  value?: string;
  /** 选中日期事件，传出 ISO 日期字符串（showTime 时带时间），清除传 undefined */
  onChange?: (value: string | undefined) => void;
}

export interface DatePickerRangeProps extends DatePickerCommonProps {
  mode: 'range';
  /** 受控值（{ start, end } ISO 对；showTime 时两端带时间）；Form 内作为字段初始值 */
  value?: DateRangeValue;
  /** 范围选定事件，仅两端齐备时触发，传出 { start, end } ISO 对象（showTime 时两端带时间） */
  onChange?: (value: DateRangeValue | undefined) => void;
}

export type DatePickerProps = DatePickerSingleProps | DatePickerRangeProps;

/** useI18n().locale → date-fns locale（内置 zh-CN/en-US，未知回退 en-US） */
function toDateFnsLocale(locale: string) {
  switch (locale) {
    case 'zh-CN':
      return zhCN;
    case 'en-US':
      return enUS;
    default:
      return enUS;
  }
}

/** ISO 字符串 → Date（非法输入返回 undefined） */
function parseDate(value: unknown): Date | undefined {
  if (typeof value !== 'string' || value === '') return undefined;
  const date = parseISO(value);
  return isValid(date) ? date : undefined;
}

/** { start, end } ISO 对象 → Date 对（任一端非法返回 undefined） */
function parseRange(value: unknown): { from: Date; to: Date } | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const { start, end } = value as Partial<DateRangeValue>;
  const from = parseDate(start);
  const to = parseDate(end);
  return from && to ? { from, to } : undefined;
}

/** range 端点的选中态样式（含 calendar-selected-background 标记） */
const RANGE_ENDPOINT_CLASSES =
  '[&>button]:bg-(--calendar-selected-background) [&>button]:text-(--calendar-selected-foreground) [&>button]:hover:bg-(--calendar-selected-background) [&>button]:hover:text-(--calendar-selected-foreground)';
/** 区间中间日期的过渡样式（含 calendar-range-background 标记，胶囊色带在 CSS 中绘制） */
const IN_RANGE_CLASSES =
  '[&>button]:bg-(--calendar-range-background) [&>button]:text-(--calendar-range-foreground) [&>button]:rounded-none';

function prefersReducedMotion() {
  try {
    return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}


/** Arc 风格分段滚动值：仅变化的数字段上滚（更晚）/ 下滚（更早），分隔符静止，textContent 保持原字符串 */
function RollingText({ text, direction }: { text: string; direction: number }) {
  const parts = useMemo(() => text.split(/(\d+)/).filter((part) => part !== ''), [text]);
  return (
    <span className="pactor-dp-rolling">
      {parts.map((part, index) => {
        const isDigit = /^\d+$/.test(part);
        return (
          <span
            key={`${index}-${part}`}
            className={isDigit ? 'pactor-dp-roll-part' : 'pactor-dp-roll-sep'}
            data-roll-dir={isDigit ? direction : undefined}
          >
            {part}
          </span>
        );
      })}
    </span>
  );
}

/**
 * DatePicker 适配器（Arc 风格优化）：
 * - 触发器：左日历图标 + 值（切换时淡入滚动）+ 右侧可旋转 chevron（hover 清除原位替换），
 *   支持独立 label / description 与 formatOptions 格式化显示。
 * - single：Arc CalendarSurface（固定六周、滑动圆盘、键盘导航、min/max/disabledDates 约束）
 *   + 底部清除与状态栏；未开 showTime 时选中后短暂停留（约 180ms 让圆盘落位）自动收起。
 * - range：双面板保持「任意面板两次点击」即时提交与 ISO `{ start, end }` 契约，叠加 Arc 的
 *   悬停区间拉伸预览、连续胶囊区间色带、今日圆点、激活预设高亮、预设栏方向键导航与底部
 *   区间摘要（天数 / 结束日提示）+ 清除 / 完成按钮。
 */
export function DatePicker(props: DatePickerProps) {
  const {
    name,
    label,
    rules,
    description,
    placeholder,
    disabled,
    size = 'middle',
    showTime,
    timeFormat = 'HH:mm:ss',
    allowClear,
    presets,
    minDate,
    maxDate,
    disabledDates,
    disabledWeekdays,
    weekStartsOn,
    showToday = false,
    formatOptions,
    className,
    style,
    id,
    triggerClassName,
    iconClassName,
  } = props;
  const mode = props.mode ?? 'single';
  const isRange = mode === 'range';
  const timeEnabled = showTime === true;
  const withSeconds = timeFormat !== 'HH:mm';
  const timePanelWidth = withSeconds ? 'w-[209px]' : 'w-[145px]';
  const value = props.value;
  const onChange = props.onChange as
    | ((value: string | DateRangeValue | undefined) => void)
    | undefined;

  const form = useFormContext();
  const { locale, t } = useI18n();
  const dfLocale = toDateFnsLocale(locale);
  const resolvedWeekStartsOn = (weekStartsOn ?? dfLocale.options?.weekStartsOn ?? (locale === 'zh-CN' ? 1 : 0)) as 0 | 1 | 2 | 3 | 4 | 5 | 6;
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const hintId = description ? `${controlId}-description` : undefined;
  const inForm = form?.inForm === true && typeof name === 'string' && name !== '';
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (inForm && form && name) {
      form.registerField(name, rules, value);
      return () => form.unregisterField(name);
    }
    return undefined;
  });

  useEffect(() => {
    return () => window.clearTimeout(closeTimerRef.current);
  }, []);

  const [innerValue, setInnerValue] = useState(value);
  useEffect(() => {
    if (!inForm) setInnerValue(value);
  }, [inForm, value]);

  const [pendingTime, setPendingTime] = useState<TimeParts>(() => {
    const parsed = parseDate(value);
    return parsed ? timeOfDate(parsed) : defaultStartTime();
  });

  const [pendingStart, setPendingStart] = useState<Date | undefined>();
  const [hoverDate, setHoverDate] = useState<Date | undefined>();
  const [pendingStartTime, setPendingStartTime] = useState<TimeParts>(() =>
    defaultStartTime(),
  );
  const [pendingEndTime, setPendingEndTime] = useState<TimeParts>(() =>
    defaultEndTime(withSeconds),
  );
  const [startMonth, setStartMonth] = useState<Date>(() =>
    startOfMonth(new Date()),
  );
  const [endMonth, setEndMonth] = useState<Date>(() =>
    startOfMonth(addMonths(new Date(), 1)),
  );

  const current = inForm && form && name ? form.values[name] : innerValue;

  const minDateObj = parseDate(minDate);
  const maxDateObj = parseDate(maxDate);

  const isDateBlocked = useCallback(
    (date: Date) => {
      const day = startOfDay(date);
      if (minDateObj && isBefore(day, startOfDay(minDateObj))) return true;
      if (maxDateObj && isBefore(startOfDay(maxDateObj), day)) return true;
      if (Array.isArray(disabledWeekdays) && disabledWeekdays.includes(date.getDay())) return true;
      if (Array.isArray(disabledDates) && disabledDates.includes(format(day, 'yyyy-MM-dd'))) return true;
      if (typeof disabledDates === 'function' && disabledDates(date)) return true;
      return false;
    },
    [minDateObj?.getTime(), maxDateObj?.getTime(), disabledWeekdays, disabledDates],
  );

  const rangeDisabledMatchers = useMemo(() => {
    const list: Matcher[] = [];
    if (minDateObj) list.push({ before: startOfDay(minDateObj) });
    if (maxDateObj) list.push({ after: startOfDay(maxDateObj) });
    if (
      (Array.isArray(disabledWeekdays) && disabledWeekdays.length > 0) ||
      (Array.isArray(disabledDates) && disabledDates.length > 0) ||
      typeof disabledDates === 'function'
    ) {
      list.push((date: Date) => isDateBlocked(date));
    }
    return list.length > 0 ? list : undefined;
  }, [minDateObj?.getTime(), maxDateObj?.getTime(), disabledWeekdays, disabledDates, isDateBlocked]);

  const setPanelMonths = (start: Date, end: Date) => {
    const s = startOfMonth(start);
    const e = startOfMonth(end);
    setStartMonth(s);
    setEndMonth(isBefore(e, addMonths(s, 1)) ? addMonths(s, 1) : e);
  };

  const inMonthBounds = (target: Date) => {
    const m = startOfMonth(target).getTime();
    if (minDateObj && m < startOfMonth(minDateObj).getTime()) return false;
    if (maxDateObj && m > startOfMonth(maxDateObj).getTime()) return false;
    return true;
  };

  const handleStartMonthChange = (month: Date) => {
    const s = startOfMonth(month);
    if (!inMonthBounds(s)) return;
    setStartMonth(s);
    setEndMonth((prev) => (isBefore(s, prev) ? prev : addMonths(s, 1)));
  };

  const handleEndMonthChange = (month: Date) => {
    const e = startOfMonth(month);
    if (!inMonthBounds(e)) return;
    setEndMonth(e);
    setStartMonth((prev) => (isBefore(prev, e) ? prev : subMonths(e, 1)));
  };

  const lastRangeDaysRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!isRange) return;
    const parsed = parseRange(current);
    setPendingStart(undefined);
    setHoverDate(undefined);
    setPendingStartTime(parsed ? timeOfDate(parsed.from) : defaultStartTime());
    setPendingEndTime(parsed ? timeOfDate(parsed.to) : defaultEndTime(withSeconds));
    const daysKey = parsed
      ? `${format(startOfDay(parsed.from), 'yyyy-MM-dd')}|${format(startOfDay(parsed.to), 'yyyy-MM-dd')}`
      : '';
    if (lastRangeDaysRef.current === daysKey) return;
    lastRangeDaysRef.current = daysKey;
    setPanelMonths(
      parsed?.from ?? new Date(),
      parsed?.to ?? addMonths(new Date(), 1),
    );
  }, [isRange, current, withSeconds]);

  useEffect(() => {
    if (!timeEnabled || isRange) return;
    const parsed = parseDate(current);
    setPendingTime(parsed ? timeOfDate(parsed) : defaultStartTime());
  }, [timeEnabled, isRange, current]);

  const closePopoverNow = useCallback(() => {
    window.clearTimeout(closeTimerRef.current);
    setOpen(false);
  }, []);

  const closePopover = useCallback(
    (restoreFocus = true) => {
      if (restoreFocus && popoverRef.current?.contains(document.activeElement)) {
        triggerRef.current?.focus({ preventScroll: true });
      }
      closePopoverNow();
    },
    [closePopoverNow],
  );

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      const root = popoverRef.current;
      if (!root) return;
      if (isRange) {
        root
          .querySelector<HTMLButtonElement>('[data-slot="datepicker-start-panel"] .rdp-day_button:not([disabled])')
          ?.focus({ preventScroll: true });
      } else {
        root
          .querySelector<HTMLButtonElement>('[data-slot="calendar-surface"] .pactor-cal-day[tabindex="0"]')
          ?.focus({ preventScroll: true });
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [open, isRange]);

  const commit = (next: string | DateRangeValue | undefined) => {
    if (inForm && form && name) {
      form.setValue(name, next);
    } else {
      setInnerValue(next);
    }
    onChange?.(next);
  };

  const formatDateTime = (date: Date, time: TimeParts) =>
    timeEnabled
      ? format(withTime(startOfDay(date), time), `yyyy-MM-dd ${timeFormat}`)
      : format(date, 'yyyy-MM-dd');

  const commitRange = (from: Date, to: Date) => {
    commit(
      timeEnabled
        ? {
            start: formatDateTime(from, pendingStartTime),
            end: formatDateTime(to, pendingEndTime),
          }
        : { start: format(from, 'yyyy-MM-dd'), end: format(to, 'yyyy-MM-dd') },
    );
  };

  const commitPresetRange = (from: Date, to: Date) => {
    commit(
      timeEnabled
        ? {
            start: formatDateTime(from, defaultStartTime()),
            end: formatDateTime(to, defaultEndTime(withSeconds)),
          }
        : { start: format(from, 'yyyy-MM-dd'), end: format(to, 'yyyy-MM-dd') },
    );
  };

  const handleSingleSelect = (date: Date | undefined) => {
    commit(date ? formatDateTime(date, pendingTime) : undefined);
    if (date && !timeEnabled) {
      window.clearTimeout(closeTimerRef.current);
      if (prefersReducedMotion()) {
        closePopoverNow();
        return;
      }
      // 让选中圆盘滑动落位后再收起弹层，焦点交还触发器
      closeTimerRef.current = window.setTimeout(() => {
        if (popoverRef.current?.contains(document.activeElement)) {
          triggerRef.current?.focus({ preventScroll: true });
        }
        setOpen(false);
      }, 180);
    }
  };

  const parsedRange = isRange ? parseRange(current) : undefined;
  const rangeStartDay = pendingStart ? startOfDay(pendingStart) : parsedRange ? startOfDay(parsedRange.from) : undefined;
  const committedEndDay = pendingStart !== undefined ? undefined : parsedRange ? startOfDay(parsedRange.to) : undefined;

  // Arc 悬停区间拉伸预览：首击选定开始日后，悬停日期作为临时另一端绘制区间条与端点
  const previewDay = pendingStart && hoverDate ? startOfDay(hoverDate) : undefined;
  const shownStartDay = previewDay && rangeStartDay && isBefore(previewDay, rangeStartDay)
    ? previewDay
    : rangeStartDay;
  const shownEndDay = pendingStart
    ? previewDay && !isBefore(previewDay, startOfDay(pendingStart))
      ? previewDay
      : undefined
    : committedEndDay;

  const handleRangeDaySelect = (date: Date | undefined) => {
    if (!date) return;
    const day = startOfDay(date);
    if (isDateBlocked(day)) return;
    if (pendingStart) {
      if (isBefore(day, startOfDay(pendingStart))) {
        setPendingStart(day);
        setHoverDate(undefined);
      } else {
        commitRange(startOfDay(pendingStart), day);
      }
    } else {
      setPendingStart(day);
      setHoverDate(undefined);
    }
  };

  const hoverDayRef = useRef<(date: Date) => void>(() => {});
  hoverDayRef.current = (date: Date) => {
    if (pendingStart && !isDateBlocked(date)) setHoverDate(startOfDay(date));
  };
  const rangeComponents = useMemo(
    () => ({
      DayButton: function HoverPreviewDayButton(dayProps: DayButtonProps) {
        return (
          <DayButton
            {...dayProps}
            onMouseEnter={(event) => {
              dayProps.onMouseEnter?.(event);
              hoverDayRef.current(dayProps.day.date);
            }}
          />
        );
      },
    }),
    [],
  );

  const presetList =
    presets === false
      ? []
      : (presets ??
        (isRange
          ? ([{ key: 'today' }, { key: 'thisWeek' }, { key: 'thisMonth' }] as const)
          : []));

  const resolvePreset = (
    preset: DatePickerPreset,
  ): { label: string; from: Date; to: Date } => {
    const now = new Date();
    if ('key' in preset) {
      const key = preset.key;
      const label = preset.label ?? t(`pactor.datePicker.${key}`);
      if (key === 'today') return { label, from: now, to: now };
      if (key === 'thisWeek') {
        return {
          label,
          from: startOfWeek(now, { locale: dfLocale }),
          to: endOfWeek(now, { locale: dfLocale }),
        };
      }
      return { label, from: startOfMonth(now), to: endOfMonth(now) };
    }
    if ('days' in preset) {
      return { label: preset.label, from: subDays(now, preset.days - 1), to: now };
    }
    return {
      label: preset.label,
      from: parseDate(preset.range.start) ?? now,
      to: parseDate(preset.range.end) ?? now,
    };
  };

  const handlePresetClick = (preset: DatePickerPreset, from: Date, to: Date) => {
    if ('key' in preset && preset.key === 'today') {
      const today = startOfDay(new Date());
      if (isRange) {
        setPendingStart(today);
        setHoverDate(undefined);
        setPanelMonths(today, addMonths(today, 1));
      } else {
        commit(formatDateTime(today, pendingTime));
      }
      return;
    }
    commitPresetRange(from, to);
  };

  const singleDate = isRange ? undefined : parseDate(current);

  const handleSingleTimeChange = (parts: TimeParts) => {
    setPendingTime(parts);
    if (!timeEnabled || !singleDate) return;
    commit(formatDateTime(singleDate, parts));
  };

  const handleRangeTimeChange = (endpoint: 'start' | 'end', parts: TimeParts) => {
    if (!timeEnabled) return;
    if (endpoint === 'start') {
      setPendingStartTime(parts);
    } else {
      setPendingEndTime(parts);
    }
    if (pendingStart !== undefined || !parsedRange) return;
    commit({
      start: formatDateTime(
        parsedRange.from,
        endpoint === 'start' ? parts : timeOfDate(parsedRange.from),
      ),
      end: formatDateTime(
        parsedRange.to,
        endpoint === 'end' ? parts : timeOfDate(parsedRange.to),
      ),
    });
  };

  const hasInnerRange =
    isRange &&
    shownStartDay !== undefined &&
    shownEndDay !== undefined &&
    isBefore(shownStartDay, shownEndDay);
  const rangeModifiers = isRange
    ? {
        ...(shownStartDay ? { rangeStart: shownStartDay } : {}),
        ...(shownEndDay ? { rangeEnd: shownEndDay } : {}),
        ...(hasInnerRange
          ? { inRange: { after: shownStartDay, before: shownEndDay } }
          : {}),
      }
    : undefined;
  const rangeModifierClassNames = rangeModifiers
    ? {
        ...(rangeModifiers.rangeStart
          ? { rangeStart: `pactor-dp-range-start ${RANGE_ENDPOINT_CLASSES}` }
          : {}),
        ...(rangeModifiers.rangeEnd
          ? { rangeEnd: `pactor-dp-range-end ${RANGE_ENDPOINT_CLASSES}` }
          : {}),
        ...(hasInnerRange ? { inRange: IN_RANGE_CLASSES } : {}),
      }
    : undefined;

  const intlFormatter = useMemo(
    () => (formatOptions ? new Intl.DateTimeFormat(locale, formatOptions) : undefined),
    [locale, formatOptions],
  );
  const displayText = useMemo(() => {
    if (isRange) {
      if (typeof current !== 'object' || current === null) return '';
      const { start, end } = current as DateRangeValue;
      if (intlFormatter) {
        const f = parseDate(start);
        const tDate = parseDate(end);
        if (f && tDate) {
          const formatRange = (
            intlFormatter as unknown as {
              formatRange?: (start: Date, end: Date) => string;
            }
          ).formatRange;
          return formatRange
            ? formatRange.call(intlFormatter, f, tDate)
            : `${intlFormatter.format(f)} ~ ${intlFormatter.format(tDate)}`;
        }
      }
      return start && end ? `${start} ~ ${end}` : '';
    }
    if (typeof current !== 'string') return '';
    if (intlFormatter) {
      const d = parseDate(current);
      if (d) {
        const datePart = intlFormatter.format(d);
        if (timeEnabled) return `${datePart} ${current.slice(11)}`;
        return datePart;
      }
    }
    return current;
  }, [isRange, current, intlFormatter, timeEnabled]);

  const [shownMeta, setShownMeta] = useState({ text: displayText, dir: 1 });
  if (shownMeta.text !== displayText) {
    const dir = displayText < shownMeta.text ? -1 : 1;
    setShownMeta({ text: displayText, dir });
  }

  const showClear = allowClear !== false && disabled !== true && displayText !== '';
  const placeholderText =
    placeholder ??
    t(isRange ? 'pactor.datePicker.placeholderRange' : 'pactor.datePicker.placeholder');

  const activePresetIndex = presetList.findIndex((preset) => {
    if (isRange) {
      if ('key' in preset && preset.key === 'today') return false;
      if (pendingStart || !parsedRange) return false;
      const r = resolvePreset(preset);
      return (
        startOfDay(r.from).getTime() === startOfDay(parsedRange.from).getTime() &&
        startOfDay(r.to).getTime() === startOfDay(parsedRange.to).getTime()
      );
    }
    if (!singleDate) return false;
    return startOfDay(resolvePreset(preset).from).getTime() === startOfDay(singleDate).getTime();
  });

  const onPresetRailKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const keys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
    if (!keys.includes(event.key)) return;
    const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button'));
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (index < 0) return;
    event.preventDefault();
    const forward = event.key === 'ArrowDown' || event.key === 'ArrowRight';
    const next = (index + (forward ? 1 : -1) + buttons.length) % buttons.length;
    buttons[next]?.focus();
  };

  const handleCalendarKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      triggerRef.current?.focus({ preventScroll: true });
      closePopover(false);
    }
  };

  const dateDisabledMatcher = (() => {
    const hasCustom =
      (Array.isArray(disabledDates) && disabledDates.length > 0) ||
      typeof disabledDates === 'function' ||
      (Array.isArray(disabledWeekdays) && disabledWeekdays.length > 0);
    return hasCustom ? isDateBlocked : undefined;
  })();

  const calendar = isRange ? (
    <div
      className="pactor-dp-calendar-row flex items-stretch"
      onMouseLeave={() => {
        if (pendingStart) setHoverDate(undefined);
      }}
    >
      <div
        data-slot="datepicker-start-panel"
        className="border-r border-border"
      >
        <ShadcnCalendar
          mode="single"
          month={startMonth}
          onMonthChange={handleStartMonthChange}
          onSelect={handleRangeDaySelect}
          startMonth={minDateObj ? startOfMonth(minDateObj) : undefined}
          endMonth={maxDateObj ? startOfMonth(maxDateObj) : undefined}
          disabled={rangeDisabledMatchers}
          modifiers={rangeModifiers}
          modifiersClassNames={rangeModifierClassNames}
          components={rangeComponents}
          locale={dfLocale}
          weekStartsOn={resolvedWeekStartsOn}
          showOutsideDays={false}
        />
      </div>
      {timeEnabled ? (
        <div
          data-slot="datepicker-start-time"
          className={cn(
            'relative border-r border-border bg-card',
            timePanelWidth,
          )}
        >
          <div className="absolute inset-0 flex p-3">
            <TimeColumns
              slotPrefix="datepicker-start"
              value={pendingStartTime}
              onChange={(parts) => handleRangeTimeChange('start', parts)}
              withSeconds={withSeconds}
              fillHeight
            />
          </div>
        </div>
      ) : null}
      <div
        data-slot="datepicker-end-panel"
        className={timeEnabled ? 'border-r border-border' : undefined}
      >
        <ShadcnCalendar
          mode="single"
          month={endMonth}
          onMonthChange={handleEndMonthChange}
          onSelect={handleRangeDaySelect}
          startMonth={minDateObj ? startOfMonth(minDateObj) : undefined}
          endMonth={maxDateObj ? startOfMonth(maxDateObj) : undefined}
          disabled={rangeDisabledMatchers}
          modifiers={rangeModifiers}
          modifiersClassNames={rangeModifierClassNames}
          components={rangeComponents}
          locale={dfLocale}
          weekStartsOn={resolvedWeekStartsOn}
          showOutsideDays={false}
        />
      </div>
      {timeEnabled ? (
        <div
          data-slot="datepicker-end-time"
          className={cn('relative bg-card', timePanelWidth)}
        >
          <div className="absolute inset-0 flex p-3">
            <TimeColumns
              slotPrefix="datepicker-end"
              value={pendingEndTime}
              onChange={(parts) => handleRangeTimeChange('end', parts)}
              withSeconds={withSeconds}
              fillHeight
            />
          </div>
        </div>
      ) : null}
    </div>
  ) : (
    <div className="pactor-dp-calendar-row flex items-stretch">
      <CalendarSurface
        value={singleDate ? startOfDay(singleDate) : undefined}
        onChange={handleSingleSelect}
        minDate={minDateObj}
        maxDate={maxDateObj}
        disabledDates={dateDisabledMatcher}
        weekStartsOn={resolvedWeekStartsOn}
        locale={locale === 'zh-CN' ? 'zh-CN' : locale || 'en-US'}
        showToday={showToday}
        disabled={disabled === true}
        texts={{
          today: t('pactor.calendar.today'),
          previousMonth: t('pactor.calendar.previousMonth'),
          nextMonth: t('pactor.calendar.nextMonth'),
        }}
        className="bg-card"
      />
      {timeEnabled ? (
        <div
          data-slot="datepicker-time"
          className={cn(
            'relative border-l border-border bg-card',
            timePanelWidth,
          )}
        >
          <div className="absolute inset-0 flex p-3">
            <TimeColumns
              slotPrefix="datepicker"
              value={pendingTime}
              onChange={handleSingleTimeChange}
              withSeconds={withSeconds}
              fillHeight
            />
          </div>
        </div>
      ) : null}
    </div>
  );

  // range 底部摘要：区间文本 + 天数 / 结束日提示
  const summaryDays = useMemo(() => {
    const start = shownStartDay;
    const end = shownEndDay;
    if (!start || !end) return undefined;
    return Math.round((startOfDay(end).getTime() - startOfDay(start).getTime()) / 864e5) + 1;
  }, [shownStartDay?.getTime(), shownEndDay?.getTime()]);
  const dayCountText =
    summaryDays !== undefined
      ? locale === 'en-US' && summaryDays === 1
        ? t('pactor.datePicker.dayCountOne')
        : t('pactor.datePicker.daysCount', { count: summaryDays })
      : '';

  const footer = (
    <div data-slot="datepicker-footer" className="pactor-dp-footer" onKeyDown={handleCalendarKeyDown}>
      {isRange ? (
        <>
          <div className="pactor-dp-summary">
            <span className="pactor-dp-summary-value">
              {pendingStart
                ? `${format(startOfDay(pendingStart), 'yyyy-MM-dd')} ~ ${shownEndDay ? format(shownEndDay, 'yyyy-MM-dd') : '…'}`
                : displayText || placeholderText}
            </span>
            <span className="pactor-dp-summary-sub">
              {pendingStart ? t('pactor.datePicker.pickEndDate') : dayCountText}
            </span>
          </div>
          <div className="pactor-dp-actions">
            <button
              type="button"
              data-slot="datepicker-clear"
              className="pactor-dp-clear-btn"
              disabled={displayText === '' && !pendingStart}
              onClick={() => {
                setPendingStart(undefined);
                setHoverDate(undefined);
                commit(undefined);
              }}
            >
              {t('pactor.control.clear')}
            </button>
            <button
              type="button"
              data-slot="datepicker-done"
              className="pactor-dp-done-btn"
              onClick={() => {
                triggerRef.current?.focus({ preventScroll: true });
                closePopover(false);
              }}
            >
              {t('pactor.datePicker.done')}
            </button>
          </div>
        </>
      ) : (
        <>
          <button
            type="button"
            data-slot="datepicker-clear"
            className="pactor-dp-clear-btn"
            disabled={displayText === ''}
            onClick={() => {
              commit(undefined);
              triggerRef.current?.focus({ preventScroll: true });
              closePopover(false);
            }}
          >
            {t('pactor.control.clear')}
          </button>
          <span key={displayText || '__hint__'} className="pactor-dp-status pactor-dp-status-anim">
            {displayText !== '' ? displayText : t('pactor.datePicker.footerHint')}
          </span>
        </>
      )}
    </div>
  );

  const standaloneBare = !inForm && !label && !description;

  const popoverBody = (
    <>
      <div className="pactor-dp-body">
        {presetList.length > 0 ? (
          <div
            data-slot="datepicker-presets"
            role="group"
            aria-label="Presets"
            className="pactor-dp-presets flex flex-col gap-1 border-r border-border p-3"
            onKeyDown={onPresetRailKeyDown}
          >
            {presetList.map((preset, index) => {
              const resolved = resolvePreset(preset);
              return (
                <button
                  key={`${resolved.label}-${index}`}
                  type="button"
                  aria-pressed={index === activePresetIndex || undefined}
                  className="pactor-dp-preset cursor-pointer rounded-md px-3 py-1.5 text-left text-sm whitespace-nowrap hover:bg-accent hover:text-accent-foreground"
                  onClick={() =>
                    handlePresetClick(preset, resolved.from, resolved.to)
                  }
                >
                  {resolved.label}
                </button>
              );
            })}
          </div>
        ) : null}
        {calendar}
      </div>
      {footer}
    </>
  );

  const control = (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        ref={triggerRef}
        id={controlId}
        type="button"
        disabled={disabled}
        aria-describedby={hintId}
        data-slot="datepicker-trigger"
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' && !open && !disabled) {
            event.preventDefault();
            setOpen(true);
          }
        }}
        className={cn(
          'pactor-dp-trigger flex h-9 w-full min-w-0 cursor-pointer items-center justify-between gap-2 rounded-md border border-input bg-(--input-background) px-3 py-1 text-sm text-(--input-foreground) shadow-xs transition-colors outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50',
          CONTROL_SIZE_BOX[size],
          CLEARABLE_GROUP,
          displayText === '' && 'text-muted-foreground',
          standaloneBare && className,
          triggerClassName,
        )}
        style={standaloneBare ? style : undefined}
      >
        <CalendarIcon
          className="size-4 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
        <span className="min-w-0 flex-1 truncate text-left tabular-nums">
          <RollingText
            text={displayText === '' ? placeholderText : displayText}
            direction={shownMeta.dir}
          />
        </span>
        {showClear ? (
          <ClearHoverButton
            label={t('pactor.control.clear')}
            onClear={() => commit(undefined)}
          />
        ) : null}
        <ChevronDownIcon
          className={cn(
            'pactor-dp-chevron size-4 shrink-0 text-muted-foreground',
            showClear && CLEARABLE_ICON_HIDE,
            iconClassName,
          )}
          aria-hidden="true"
        />
      </PopoverTrigger>
      <PopoverContent
        ref={popoverRef}
        align="start"
        sideOffset={8}
        data-mode={isRange ? 'range' : 'single'}
        data-time={timeEnabled ? 'true' : undefined}
        onKeyDown={handleCalendarKeyDown}
        className="pactor-dp-popover w-auto border-border p-0"
      >
        {popoverBody}
      </PopoverContent>
    </Popover>
  );

  if (inForm && form && name) {
    const error = form.errors[name];
    return (
      <div
        data-slot="form-item"
        className={cn(formItemClass(form.layout), className)}
        style={style}
      >
        {label ? (
          <label
            htmlFor={controlId}
            className="shrink-0 text-sm leading-none font-medium whitespace-nowrap"
          >
            {label}
          </label>
        ) : null}
        {control}
        {description ? (
          <div id={hintId} className="text-xs text-muted-foreground">
            {description}
          </div>
        ) : null}
        {error ? (
          <div data-slot="form-error" className="text-sm text-destructive">
            {error}
          </div>
        ) : null}
      </div>
    );
  }

  if (label || description) {
    return (
      <div className={cn('pactor-dp-field', className)} style={style} data-open={open || undefined}>
        {label ? (
          <label htmlFor={controlId} className="pactor-dp-label">
            {label}
          </label>
        ) : null}
        {control}
        {description ? (
          <div id={hintId} className="pactor-dp-description">
            {description}
          </div>
        ) : null}
      </div>
    );
  }

  return control;
}
