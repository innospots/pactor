import { useI18n } from '@pactor-app/runtime';
import { useEffect, useId, type CSSProperties, type ReactNode } from 'react';

import {
  SliderSurface,
  type SliderMark,
  type SliderValue,
} from '../../../ui/slider-surface.js';
import { useFormContext } from '../Form/context.js';
import { FieldShell } from '../Form/form-item.js';
import type { FieldRule } from '../Input/index.js';

export interface SliderProps<T extends SliderValue = number> {
  /** 字段名；在 Form 内声明 name 即自动成为表单项 */
  name?: string;
  /** 表单项标签（独立渲染时显示在轨道上方） */
  label?: string;
  /** 校验规则 */
  rules?: FieldRule[];
  /** 受控值（独立渲染时生效）；Form 内作为字段初始值（优先于 Form initialValues）。
   * 传 [number, number] 元组可渲染双拇指区间滑杆 */
  value?: T;
  /** 非受控初始值（仅未传 value 时生效） */
  defaultValue?: T;
  /** 最小值，默认 0 */
  min?: number;
  /** 最大值，默认 100 */
  max?: number;
  /** 步长，默认 1 */
  step?: number;
  /** PageUp / PageDown / Shift+方向键的步距（缺省约为区间十分之一并按 step 对齐） */
  largeStep?: number;
  /** 轨道刻度；带 label 的刻度显示在轨道下方且可点击跳转 */
  marks?: (number | SliderMark)[];
  /** 区间模式两拇指最小间距（单位：step 的倍数，默认 0） */
  minStepsBetweenThumbs?: number;
  /** 自定义读数、气泡与 aria-valuetext 的格式化函数 */
  format?: (value: number) => string;
  /** 是否在标签行右侧显示当前值读数（默认 true） */
  showValue?: boolean;
  /** 是否在拖动 / 键盘聚焦 / 刚松开时显示拇指上方数值气泡（默认 true） */
  bubble?: boolean;
  /** 区间模式两拇指的无障碍名称 */
  thumbLabels?: [string, string];
  /** 轨道前方内容（如图标） */
  start?: ReactNode;
  /** 轨道后方内容 */
  end?: ReactNode;
  disabled?: boolean;
  /** 值变化事件（每次拖动步进与键盘变化均触发，含 Form 内），传出 number 或区间元组 */
  onChange?: (value: T) => void;
  /** onChange 的语义别名（与 onChange 同时提供时都会触发） */
  onValueChange?: (value: T) => void;
  /** 值提交事件：拖动松开或键盘步进完成后触发一次，适合放接口请求等重活 */
  onValueCommit?: (value: T) => void;
  /** 通用：根节点 class（Form 内为 form-item 容器，独立渲染时为控件本身） */
  className?: string;
  /** 通用：根节点内联样式（同 className 的挂载规则） */
  style?: CSSProperties;
  /** 控件根节点 id；缺省自动生成。供外部 aria-labelledby 引用
   * （如独立渲染时把可见标签挂到滑块上） */
  id?: string;
}

/**
 * Slider 适配器（Arc 风格，参考 https://uiarc.dev/components/slider）：
 * 保留原有 name / label / rules / value / min / max / step / disabled /
 * onChange / className / style / id 契约；value 传 [number, number] 元组时
 * 渲染双拇指区间。轨道按压吸附最近拇指、marks 刻度与可点击标签、数值气泡、
 * 旁侧读数、largeStep / PageUp / PageDown / Shift+方向键 / Home / End。
 * 重活请放 onValueCommit（拖动松开或按键完成后触发一次）。
 */
export function Slider<T extends SliderValue = number>(
  props: SliderProps<T>,
) {
  const {
    name,
    label,
    rules,
    value,
    defaultValue,
    min = 0,
    max = 100,
    step = 1,
    largeStep,
    marks,
    minStepsBetweenThumbs,
    format,
    showValue = true,
    bubble = true,
    thumbLabels,
    start,
    end,
    disabled,
    onChange,
    onValueChange,
    onValueCommit,
    className,
    style,
    id,
  } = props;

  const form = useFormContext();
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const inForm = form?.inForm === true && typeof name === 'string' && name !== '';
  const { t } = useI18n();

  useEffect(() => {
    if (inForm && form && name) {
      form.registerField(name, rules, value);
      return () => form.unregisterField(name);
    }
    return undefined;
  });

  const formCurrent = inForm && form && name ? form.values[name] : undefined;
  const controlledValue: T | undefined = inForm
    ? (Array.isArray(formCurrent)
        ? (formCurrent as T)
        : typeof formCurrent === 'number'
          ? (formCurrent as T)
          : (Array.isArray(defaultValue)
              ? (defaultValue as T)
              : (min as unknown as T)))
    : value;

  const handleValueChange = (next: T) => {
    if (disabled) return;
    if (inForm && form && name) {
      form.setValue(name, next);
    }
    onChange?.(next);
    onValueChange?.(next);
  };

  const minWord = t('pactor.slider.minThumb');
  const maxWord = t('pactor.slider.maxThumb');
  const resolvedThumbLabels: [string, string] = thumbLabels ?? [
    label ? `${label} ${minWord}` : minWord,
    label ? `${label} ${maxWord}` : maxWord,
  ];

  const slider = (
    <SliderSurface<T>
      id={controlId}
      label={inForm ? undefined : label}
      ariaLabel={label ?? t('pactor.slider.defaultLabel')}
      value={controlledValue}
      defaultValue={defaultValue}
      min={min}
      max={max}
      step={step}
      largeStep={largeStep}
      marks={marks}
      minStepsBetweenThumbs={minStepsBetweenThumbs}
      format={format}
      showValue={showValue}
      bubble={bubble}
      thumbLabels={resolvedThumbLabels}
      start={start}
      end={end}
      name={name}
      disabled={disabled}
      onValueChange={handleValueChange}
      onValueCommit={(next) => onValueCommit?.(next)}
      className={inForm ? undefined : className}
      style={inForm ? undefined : style}
    />
  );

  if (inForm && form && name) {
    return (
      <FieldShell
        layout={form.layout}
        label={label}
        rules={rules}
        error={form.errors[name]}
        className={className}
        style={style}
      >
        {slider}
      </FieldShell>
    );
  }

  return slider;
}
