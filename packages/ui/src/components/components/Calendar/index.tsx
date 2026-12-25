import { useI18n } from '@pactor-app/runtime';
import { format, isValid, parseISO } from 'date-fns';
import { enUS, zhCN } from 'date-fns/locale';
import { useEffect, useId, type CSSProperties } from 'react';

import { cn } from '../../../lib/utils.js';
import {
  CalendarSurface,
  type CalendarDateMatcher,
} from '../../../ui/calendar-surface.js';
import { formItemClass, useFormContext } from '../Form/context.js';
import type { FieldRule } from '../Input/index.js';

export interface CalendarProps {
  /** 字段名；在 Form 内声明 name 即自动成为表单项 */
  name?: string;
  /** 表单项标签 */
  label?: string;
  /** 校验规则 */
  rules?: FieldRule[];
  /** 选择模式（当前仅支持 single） */
  mode?: 'single';
  /** 受控值（ISO 日期字符串 yyyy-MM-dd）；Form 内作为字段初始值 */
  value?: string;
  /** 受控可见月份（ISO 月份 yyyy-MM 或日期 yyyy-MM-dd） */
  month?: string;
  /** 非受控初始可见月份（yyyy-MM 或 yyyy-MM-dd） */
  defaultMonth?: string;
  /** 月份切换事件，传出新月份 ISO 字符串（yyyy-MM） */
  onMonthChange?: (month: string) => void;
  /** 最早可选日期（ISO 日期字符串 yyyy-MM-dd），同时约束上一月导航边界 */
  minDate?: string;
  /** 最晚可选日期（ISO 日期字符串 yyyy-MM-dd），同时约束下一月导航边界 */
  maxDate?: string;
  /** 禁用日期：ISO 日期字符串数组（yyyy-MM-dd）或判定函数（React 用法） */
  disabledDates?: string[] | CalendarDateMatcher;
  /** 按星期禁用的星期值列表（0 = 周日 … 6 = 周六，如 [0, 6] 禁用周末） */
  disabledWeekdays?: number[];
  /** 每周起始日（0 = 周日，1 = 周一），缺省随 locale（zh-CN 为 1，en-US 为 0） */
  weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  /** 显示「今天」快捷按钮：回到当前月并在可选时选中今天 */
  showToday?: boolean;
  /** 是否显示相邻月份的补位日期（固定六行网格不变），缺省 true */
  showOutsideDays?: boolean;
  disabled?: boolean;
  /** 选中日期事件，传出 ISO 日期字符串（yyyy-MM-dd），清除传 undefined */
  onChange?: (value: string | undefined) => void;
  /** 通用：根节点 class（Form 内为 form-item 容器） */
  className?: string;
  /** 通用：根节点内联样式（同 className 的挂载规则） */
  style?: CSSProperties;
  /** 根节点 id；缺省自动生成。供外部 aria-labelledby 引用 */
  id?: string;
}

function parseDate(value: unknown): Date | undefined {
  if (typeof value !== 'string' || value === '') return undefined;
  const date = parseISO(value);
  return isValid(date) ? date : undefined;
}

function parseMonth(value: unknown): Date | undefined {
  if (typeof value !== 'string' || value === '') return undefined;
  const date = parseISO(value.length === 7 ? `${value}-01` : value);
  return isValid(date) ? new Date(date.getFullYear(), date.getMonth(), 1) : undefined;
}

function toDateFnsLocale(locale: string) {
  return locale === 'zh-CN' ? zhCN : enUS;
}

/**
 * Calendar 适配器（Arc 风格月历面）：DSL 值为 ISO 日期字符串（yyyy-MM-dd），
 * onChange 同样传出 ISO 字符串；支持 minDate / maxDate / disabledDates /
 * disabledWeekdays / month / showToday 与 i18n（Intl 月份、星期与按钮文案）。
 * Form 内声明 `name` 自动成为表单项。
 */
export function Calendar({
  name,
  label,
  rules,
  value,
  month,
  defaultMonth,
  onMonthChange,
  minDate,
  maxDate,
  disabledDates,
  disabledWeekdays,
  weekStartsOn,
  showToday = false,
  showOutsideDays = true,
  disabled,
  onChange,
  className,
  style,
  id,
}: CalendarProps) {
  const form = useFormContext();
  const { locale, t } = useI18n();
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const inForm = form?.inForm === true && typeof name === 'string' && name !== '';

  useEffect(() => {
    if (inForm && form && name) {
      form.registerField(name, rules, value);
      return () => form.unregisterField(name);
    }
    return undefined;
  });

  const current = inForm && form && name ? form.values[name] : value;
  const dfLocale = toDateFnsLocale(locale);
  const resolvedWeekStartsOn = weekStartsOn ?? dfLocale.options?.weekStartsOn ?? (locale === 'zh-CN' ? 1 : 0);

  const handleSelect = (date: Date) => {
    const next = format(date, 'yyyy-MM-dd');
    if (inForm && form && name) {
      form.setValue(name, next);
    }
    onChange?.(next);
  };

  const dateMatcher: CalendarDateMatcher | undefined = (() => {
    if (typeof disabledDates === 'function') return disabledDates;
    const blockedDates =
      Array.isArray(disabledDates) && disabledDates.length > 0
        ? new Set(disabledDates)
        : undefined;
    const blockedWeekdays =
      Array.isArray(disabledWeekdays) && disabledWeekdays.length > 0
        ? new Set(disabledWeekdays)
        : undefined;
    if (!blockedDates && !blockedWeekdays) return undefined;
    return (date) =>
      Boolean(
        (blockedDates && blockedDates.has(format(date, 'yyyy-MM-dd'))) ||
          (blockedWeekdays && blockedWeekdays.has(date.getDay())),
      );
  })();

  const calendar = (
    <CalendarSurface
      id={controlId}
      value={parseDate(current)}
      onChange={handleSelect}
      month={parseMonth(month)}
      defaultMonth={parseMonth(defaultMonth)}
      onMonthChange={
        onMonthChange
          ? (nextMonth) => onMonthChange(format(nextMonth, 'yyyy-MM'))
          : undefined
      }
      minDate={parseDate(minDate)}
      maxDate={parseDate(maxDate)}
      disabledDates={dateMatcher}
      weekStartsOn={resolvedWeekStartsOn as 0 | 1 | 2 | 3 | 4 | 5 | 6}
      locale={locale === 'zh-CN' ? 'zh-CN' : locale || 'en-US'}
      showToday={showToday}
      showOutsideDays={showOutsideDays}
      disabled={disabled === true}
      texts={{
        today: t('pactor.calendar.today'),
        previousMonth: t('pactor.calendar.previousMonth'),
        nextMonth: t('pactor.calendar.nextMonth'),
      }}
      className={cn(!inForm && className)}
      style={inForm ? undefined : style}
    />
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
          <label className="shrink-0 text-sm leading-none font-medium whitespace-nowrap">
            {label}
          </label>
        ) : null}
        {calendar}
        {error ? (
          <div data-slot="form-error" className="text-sm text-destructive">
            {error}
          </div>
        ) : null}
      </div>
    );
  }

  return calendar;
}
