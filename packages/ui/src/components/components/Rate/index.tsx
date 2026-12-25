import { useI18n } from '@pactor-app/runtime';
import { useEffect, useId, useState, type CSSProperties } from 'react';

import { Rating } from '../../../ui/rating.js';
import { useFormContext } from '../Form/context.js';
import { FieldShell } from '../Form/form-item.js';
import type { FieldRule } from '../Input/index.js';

export interface RateProps {
  /** 字段名；在 Form 内声明 name 即自动成为表单项 */
  name?: string;
  /** 标签（Form 内经 FieldShell 展示；独立渲染时显示在星组上方，同时作为星组无障碍名称） */
  label?: string;
  /** 校验规则 */
  rules?: FieldRule[];
  /** 受控值（独立渲染时生效）；Form 内作为字段初始值（优先于 Form initialValues） */
  value?: number;
  /** 星总数，缺省 5 */
  count?: number;
  /** 允许半星（指针、触摸与方向键按 0.5 步进） */
  allowHalf?: boolean;
  /** 只读展示：渲染静态 role="img" 星组，不可交互 */
  readOnly?: boolean;
  disabled?: boolean;
  /** 星组下方辅助说明 */
  description?: string;
  /** 星形尺寸档位，缺省 md */
  size?: 'sm' | 'md' | 'lg';
  /** 再次选择当前值或按 Backspace / Delete 清除为 0（缺省 true） */
  allowClear?: boolean;
  /** 在星组旁显示预览值文字（缺省 true） */
  showValue?: boolean;
  /** 每个整星对应的评价词（缺省 5 星整星模式取 i18n 内置 5 档文案） */
  valueLabels?: string[];
  /** 值为 0 时显示的文字（缺省 i18n「未评分」/ Not rated） */
  emptyLabel?: string;
  /** 评分变化事件，传出 number（清除时为 0） */
  onChange?: (value: number) => void;
  /** 通用：根节点 class（Form 内为 form-item 容器，独立渲染时为控件本身） */
  className?: string;
  /** 通用：根节点内联样式（同 className 的挂载规则） */
  style?: CSSProperties;
  /** 控件根节点 id；缺省自动生成。分组控件无法被 label 的 htmlFor 关联，
   * 供外部 aria-labelledby 引用（独立渲染时也可作为锚点） */
  id?: string;
}

/**
 * Rate 适配器（Arc 风格，参考 https://uiarc.dev/components/rating）：
 * 标准 radiogroup / radio 语义与 roving tabindex；半星支持指针悬停预览、
 * 触摸滑动选择与方向键步进；支持点击当前值或 Backspace/Delete 清除、
 * 1-9 数字键、Home/End、旁侧预览文字、readOnly、description 与尺寸档位；
 * Form 内声明 `name` 自动成为表单项。onChange 传出 number（DSL 语义值）。
 */
export function Rate({
  name,
  label,
  rules,
  value,
  count = 5,
  allowHalf,
  readOnly = false,
  disabled,
  description,
  size = 'md',
  allowClear = true,
  showValue = true,
  valueLabels,
  emptyLabel,
  onChange,
  className,
  style,
  id,
}: RateProps) {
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

  const [innerValue, setInnerValue] = useState(value);
  useEffect(() => {
    if (!inForm) setInnerValue(value);
  }, [inForm, value]);

  const current = inForm && form && name ? form.values[name] : innerValue;
  const rating = typeof current === 'number' ? current : 0;

  const handleChange = (next: number) => {
    if (disabled || readOnly) return;
    if (inForm && form && name) {
      form.setValue(name, next);
    } else {
      setInnerValue(next);
    }
    onChange?.(next);
  };

  const defaultWords = [
    t('pactor.rate.word1'),
    t('pactor.rate.word2'),
    t('pactor.rate.word3'),
    t('pactor.rate.word4'),
    t('pactor.rate.word5'),
  ];
  const resolvedLabels =
    valueLabels ?? (count === 5 && !allowHalf ? defaultWords : undefined);

  const ratingControl = (
    <Rating
      id={controlId}
      label={inForm ? undefined : label}
      value={rating}
      onChange={handleChange}
      max={count}
      readOnly={readOnly}
      disabled={disabled}
      description={description}
      size={size}
      allowHalf={allowHalf}
      allowClear={allowClear}
      showValue={showValue}
      valueLabels={resolvedLabels}
      emptyLabel={emptyLabel ?? t('pactor.rate.empty')}
      clearedLabel={t('pactor.rate.cleared')}
      ariaLabel={label ?? t('pactor.rate.defaultLabel')}
      name={!inForm ? name : undefined}
      radioAriaLabel={(next) =>
        !allowHalf
          ? t('pactor.rate.star', { index: next })
          : next % 1 !== 0
            ? t('pactor.rate.starLeft', { index: Math.ceil(next) })
            : t('pactor.rate.starRight', { index: next })
      }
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
        {ratingControl}
      </FieldShell>
    );
  }

  return ratingControl;
}
