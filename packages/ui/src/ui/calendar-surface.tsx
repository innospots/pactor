import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
import {
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type KeyboardEvent,
} from 'react';

import { cn } from '../lib/utils.js';

export type CalendarDateMatcher = (date: Date) => boolean;

export interface CalendarSurfaceTexts {
  today?: string;
  previousMonth?: string;
  nextMonth?: string;
}

export interface CalendarSurfaceProps {
  /** 选中的日期（受控） */
  value?: Date;
  /** 非受控初始选中日期 */
  defaultValue?: Date;
  onChange?: (date: Date) => void;
  /** 受控可见月份（取该月 1 日） */
  month?: Date;
  defaultMonth?: Date;
  /** 月份切换回调，参数为新月份 1 日 */
  onMonthChange?: (month: Date) => void;
  minDate?: Date;
  maxDate?: Date;
  /** 返回 true 则禁用该日期 */
  disabledDates?: CalendarDateMatcher;
  /** 每周起始日（0 = 周日，1 = 周一），缺省 0 */
  weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  /** BCP 47 locale（月份、星期与日期 aria-label 使用 Intl 格式化），缺省 en-US */
  locale?: string;
  /** 显示「今天」快捷按钮：回到当月并在可选时选中今天 */
  showToday?: boolean;
  /** 是否显示并允许点选相邻月份的补位日期，缺省 true（固定六行网格不变） */
  showOutsideDays?: boolean;
  /** 禁用整个日历 */
  disabled?: boolean;
  texts?: CalendarSurfaceTexts;
  id?: string;
  className?: string;
  style?: CSSProperties;
}

export const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate());
const monthStart = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), 1);
export const sameDay = (a?: Date, b?: Date) =>
  Boolean(
    a &&
      b &&
      a.getFullYear() === b.getFullYear() &&
      a.getMonth() === b.getMonth() &&
      a.getDate() === b.getDate(),
  );
const sameMonth = (a?: Date, b?: Date) =>
  Boolean(a && b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth());
export const addDays = (date: Date, amount: number) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + amount);
export const addMonths = (date: Date, amount: number) =>
  new Date(date.getFullYear(), date.getMonth() + amount, 1);
const shiftMonths = (date: Date, amount: number) =>
  new Date(
    date.getFullYear(),
    date.getMonth() + amount,
    Math.min(
      date.getDate(),
      new Date(date.getFullYear(), date.getMonth() + amount + 1, 0).getDate(),
    ),
  );
const isBefore = (a: Date, b?: Date) =>
  Boolean(b && startOfDay(a).getTime() < startOfDay(b).getTime());
const isAfter = (a: Date, b?: Date) =>
  Boolean(b && startOfDay(a).getTime() > startOfDay(b).getTime());
const dateKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const DEFAULT_TEXTS: Required<CalendarSurfaceTexts> = {
  today: 'Today',
  previousMonth: 'Previous month',
  nextMonth: 'Next month',
};

const subscribeNothing = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;
const subscribeToday = (notify: () => void) => {
  let timer = 0;
  const schedule = () => {
    const now = new Date();
    const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    timer = window.setTimeout(
      () => {
        notify();
        schedule();
      },
      nextMidnight.getTime() - now.getTime() + 1000,
    );
  };
  const onVisible = () => {
    if (document.visibilityState === 'visible') notify();
  };
  schedule();
  document.addEventListener('visibilitychange', onVisible);
  window.addEventListener('focus', notify);
  return () => {
    window.clearTimeout(timer);
    document.removeEventListener('visibilitychange', onVisible);
    window.removeEventListener('focus', notify);
  };
};
const readToday = () => dateKey(new Date());
const serverToday = () => '';
const fromKey = (key: string) => {
  const [year = 1970, month = 1, day = 1] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
};

/** 本地今天日期：跨午夜自动更新 */
export function useToday() {
  const key = useSyncExternalStore(subscribeToday, readToday, serverToday);
  return useMemo(() => (key ? fromKey(key) : undefined), [key]);
}

/**
 * Arc 风格单月日历面：固定六周网格、圆形滑动选中盘、今日圆点、键盘方向键导航。
 * 纯 UI 原语，日期以 Date 传递；ISO 字符串与 i18n 由 DSL 适配层处理。
 */
export function CalendarSurface({
  value,
  defaultValue,
  onChange,
  month: controlledMonth,
  defaultMonth,
  onMonthChange,
  minDate,
  maxDate,
  disabledDates,
  weekStartsOn = 0,
  locale = 'en-US',
  showToday = false,
  showOutsideDays = true,
  disabled = false,
  texts,
  id,
  className,
  style,
}: CalendarSurfaceProps) {
  const titleId = useId();
  const today = useToday();
  const hydrated = useSyncExternalStore(subscribeNothing, clientSnapshot, serverSnapshot);
  const [uncontrolledValue, setUncontrolledValue] = useState<Date | undefined>(defaultValue);
  const selectedValue = value ?? uncontrolledValue;

  const isControlledMonth = controlledMonth !== undefined;
  const [internalMonth, setInternalMonth] = useState<Date>(() =>
    monthStart(defaultMonth ?? value ?? defaultValue ?? today ?? new Date()),
  );
  const month = monthStart(controlledMonth ?? internalMonth);

  const valueMonthTime = value ? monthStart(value).getTime() : undefined;
  const [lastValueMonth, setLastValueMonth] = useState(valueMonthTime);
  if (valueMonthTime !== lastValueMonth) {
    setLastValueMonth(valueMonthTime);
    if (!isControlledMonth && valueMonthTime !== undefined) {
      setInternalMonth(new Date(valueMonthTime));
    }
  }

  const monthTime = month.getTime();
  const [navState, setNavState] = useState({ monthTime, direction: 0 });
  if (navState.monthTime !== monthTime) {
    setNavState({
      monthTime,
      direction: monthTime > navState.monthTime ? 1 : -1,
    });
  }
  const direction = hydrated ? navState.direction : 0;

  const [focusedDate, setFocusedDate] = useState<Date | undefined>(selectedValue);
  const viewportRef = useRef<HTMLDivElement>(null);
  const focusRequest = useRef<string | null>(null);

  const labels = useMemo(() => {
    const monthFmt = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' });
    const weekdayFmt = new Intl.DateTimeFormat(locale, { weekday: 'short' });
    const fullFmt = new Intl.DateTimeFormat(locale, { dateStyle: 'full' });
    const weekdays = Array.from({ length: 7 }, (_, index) =>
      weekdayFmt.format(new Date(2024, 0, 7 + weekStartsOn + index)).slice(0, 2),
    );
    return { monthFmt, fullFmt, weekdays };
  }, [locale, weekStartsOn]);

  const weeks = useMemo(() => {
    const offset = (month.getDay() - weekStartsOn + 7) % 7;
    const start = addDays(month, -offset);
    return Array.from({ length: 6 }, (_, week) =>
      Array.from({ length: 7 }, (_, day) => addDays(start, week * 7 + day)),
    );
  }, [month, weekStartsOn]);

  const flatDays = useMemo(() => weeks.flat(), [weeks]);
  const gridStartTime = startOfDay(flatDays[0]!).getTime();

  const isDayDisabled = (date: Date) =>
    disabled ||
    isBefore(date, minDate) ||
    isAfter(date, maxDate) ||
    Boolean(disabledDates?.(date));

  const monthLabel = labels.monthFmt.format(month);
  const monthKey = dateKey(month);

  const prevMonth = addMonths(month, -1);
  const nextMonth = addMonths(month, 1);
  const previousDisabled =
    disabled ||
    Boolean(minDate && monthStart(prevMonth).getTime() < monthStart(minDate).getTime());
  const nextDisabled =
    disabled ||
    Boolean(maxDate && monthStart(nextMonth).getTime() > monthStart(maxDate).getTime());
  const todaySelectable = Boolean(today && !isDayDisabled(today) && onChange);
  const todayIdle = Boolean(
    today && sameMonth(month, today) && (!todaySelectable || sameDay(selectedValue, today)),
  );

  const valueKey = selectedValue ? dateKey(selectedValue) : '';
  const [lastSelection, setLastSelection] = useState({ key: valueKey, date: selectedValue });
  const [handoff, setHandoff] = useState({ from: '', to: '', distance: 0 });
  if (lastSelection.key !== valueKey) {
    const days =
      lastSelection.date && selectedValue
        ? Math.round(
            (startOfDay(selectedValue).getTime() - startOfDay(lastSelection.date).getTime()) /
              864e5,
          )
        : 0;
    const columns =
      lastSelection.date && selectedValue
        ? selectedValue.getDay() - lastSelection.date.getDay()
        : 0;
    setLastSelection({ key: valueKey, date: selectedValue });
    setHandoff({
      from: lastSelection.key,
      to: valueKey,
      distance: Math.hypot(columns, (days - columns) / 7),
    });
  }
  const numberDelay = (key: string): CSSProperties | undefined => {
    if (!handoff.distance || (key !== handoff.to && key !== handoff.from)) return undefined;
    const delay =
      key === handoff.to
        ? Math.min(260, 95 + 85 * Math.log(handoff.distance))
        : Math.max(20, 130 / handoff.distance);
    return { '--cal-number-delay': `${Math.round(delay)}ms` } as CSSProperties;
  };

  const cellOfSelected = (() => {
    if (!selectedValue) return -1;
    const diffDays = Math.round(
      (startOfDay(selectedValue).getTime() - gridStartTime) / 864e5,
    );
    return diffDays >= 0 && diffDays < 42 ? diffDays : -1;
  })();
  const lastCellRef = useRef(0);
  if (cellOfSelected >= 0) lastCellRef.current = cellOfSelected;
  const discCell = cellOfSelected >= 0 ? cellOfSelected : lastCellRef.current;
  const discVisible = cellOfSelected >= 0;

  const openKey = (date?: Date) =>
    date && sameMonth(date, month) && !isDayDisabled(date) ? dateKey(date) : '';
  const firstOpenDay = flatDays.find((d) => sameMonth(d, month) && !isDayDisabled(d));
  const tabbableKey =
    openKey(focusedDate) || openKey(selectedValue) || openKey(today) || (firstOpenDay ? dateKey(firstOpenDay) : '');

  const changeMonth = (target: Date) => {
    const normalized = monthStart(target);
    if (!isControlledMonth) setInternalMonth(normalized);
    onMonthChange?.(normalized);
  };

  useLayoutEffect(() => {
    const key = focusRequest.current;
    if (!key) return;
    const button = viewportRef.current?.querySelector<HTMLButtonElement>(
      `button[data-date="${key}"]`,
    );
    if (button) {
      focusRequest.current = null;
      button.focus({ preventScroll: true });
    }
  });

  const moveFocus = (from: Date, target: Date, step: number) => {
    let next =
      isBefore(target, minDate) && minDate
        ? startOfDay(minDate)
        : isAfter(target, maxDate) && maxDate
          ? startOfDay(maxDate)
          : target;
    for (let tries = 0; tries < 42 && isDayDisabled(next); tries += 1) {
      next = addDays(next, step);
    }
    if (isDayDisabled(next) || sameDay(next, from)) return;
    setFocusedDate(next);
    focusRequest.current = dateKey(next);
    if (!sameMonth(next, month)) changeMonth(next);
  };

  const onDayKeyDown = (event: KeyboardEvent<HTMLButtonElement>, date: Date) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!isDayDisabled(date)) {
        if (value === undefined) setUncontrolledValue(date);
        onChange?.(date);
      }
      return;
    }
    const weekOffset = (date.getDay() - weekStartsOn + 7) % 7;
    const moves: Record<string, [Date, number]> = {
      ArrowLeft: [addDays(date, -1), -1],
      ArrowRight: [addDays(date, 1), 1],
      ArrowUp: [addDays(date, -7), -1],
      ArrowDown: [addDays(date, 7), 1],
      Home: [addDays(date, -weekOffset), 1],
      End: [addDays(date, 6 - weekOffset), -1],
      PageUp: [shiftMonths(date, event.shiftKey ? -12 : -1), -1],
      PageDown: [shiftMonths(date, event.shiftKey ? 12 : 1), 1],
    };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    moveFocus(date, move[0], move[1]);
  };

  const pickDate = (date: Date) => {
    if (value === undefined) setUncontrolledValue(date);
    onChange?.(date);
  };

  const goToToday = () => {
    if (!today || todayIdle || disabled) return;
    setFocusedDate(today);
    if (!sameMonth(today, month)) changeMonth(today);
    if (todaySelectable && !sameDay(selectedValue, today)) pickDate(today);
  };

  const t = { ...DEFAULT_TEXTS, ...texts };

  return (
    <section
      id={id}
      data-slot="calendar-surface"
      aria-labelledby={titleId}
      className={cn('pactor-calendar-surface', className)}
      style={style}
    >
      <div className="pactor-cal-header">
        <h2 id={titleId} className="pactor-cal-heading" aria-live="polite">
          <span
            key={monthKey}
            className="pactor-cal-title-text"
            data-direction={direction || undefined}
          >
            {monthLabel}
          </span>
        </h2>
        <div className="pactor-cal-nav">
          {showToday ? (
            <button
              type="button"
              className="pactor-cal-today-btn"
              aria-disabled={todayIdle || undefined}
              disabled={disabled}
              title={today ? labels.fullFmt.format(today) : undefined}
              onClick={goToToday}
            >
              {t.today}
            </button>
          ) : null}
          <button
            type="button"
            className="pactor-cal-nav-btn"
            aria-label={t.previousMonth}
            aria-disabled={previousDisabled || undefined}
            disabled={disabled}
            onClick={() => {
              if (!previousDisabled) changeMonth(prevMonth);
            }}
          >
            <ChevronLeftIcon className="size-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            className="pactor-cal-nav-btn"
            aria-label={t.nextMonth}
            aria-disabled={nextDisabled || undefined}
            disabled={disabled}
            onClick={() => {
              if (!nextDisabled) changeMonth(nextMonth);
            }}
          >
            <ChevronRightIcon className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className="pactor-cal-weekdays" aria-hidden="true">
        {labels.weekdays.map((day, index) => (
          <span key={`${day}-${index}`}>{day}</span>
        ))}
      </div>
      <div className="pactor-cal-viewport" ref={viewportRef}>
        <div
          key={monthKey}
          className="pactor-cal-month-body"
          data-direction={direction || undefined}
        >
          <div className="pactor-cal-grid" role="grid" aria-label={monthLabel}>
            <span
              className="pactor-cal-highlight"
              data-visible={discVisible || undefined}
              aria-hidden="true"
              style={{
                transform: `translate(calc(${discCell % 7} * (100% + 4px)), calc(${Math.floor(discCell / 7)} * (100% + 4px)))`,
              }}
            >
              <span className="pactor-cal-highlight-fill" />
            </span>
            {weeks.map((week) => (
              <div key={dateKey(week[0]!)} className="pactor-cal-week" role="row">
                {week.map((date) => {
                  const key = dateKey(date);
                  const outside = !sameMonth(date, month);
                  const selected = sameDay(date, selectedValue);
                  const isToday = sameDay(date, today);
                  const dayDisabled = isDayDisabled(date);
                  return (
                    <button
                      key={key}
                      type="button"
                      role="gridcell"
                      data-date={key}
                      data-outside={outside || undefined}
                      data-selected={selected || undefined}
                      data-today={isToday || undefined}
                      aria-label={labels.fullFmt.format(date)}
                      aria-selected={selected}
                      aria-current={isToday ? 'date' : undefined}
                      tabIndex={key === tabbableKey ? 0 : -1}
                      disabled={dayDisabled}
                      style={numberDelay(key)}
                      className={cn(
                        'pactor-cal-day',
                        outside && 'pactor-cal-outside',
                        selected && 'pactor-cal-selected',
                        isToday && 'pactor-cal-today',
                        outside && !showOutsideDays && 'pactor-cal-outside-hidden',
                      )}
                      onFocus={() => setFocusedDate(date)}
                      onKeyDown={(event) => onDayKeyDown(event, date)}
                      onClick={() => {
                        if (!dayDisabled) pickDate(date);
                      }}
                    >
                      {outside && !showOutsideDays ? null : (
                        <span className="pactor-cal-day-number">{date.getDate()}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
