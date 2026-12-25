import { useI18n } from '@pactor-app/runtime';
import { useEffect, useId, useMemo, useState, type CSSProperties } from 'react';

import { cn } from '../../../lib/utils.js';
import { ComboboxSurface } from '../../../ui/combobox-surface.js';
import { CONTROL_SIZE_BOX, type ControlSize } from '../../control-size.js';
import { formItemClass, useFormContext } from '../Form/context.js';
import { Icon } from '../Icon/index.js';
import type { FieldRule } from '../Input/index.js';

/** Combobox 选项（支持表达式解析后的数组；keywords 参与搜索别名匹配） */
export interface ComboboxOption {
  label: string;
  value: string | number;
  disabled?: boolean;
  /** 搜索别名 / 关键词（输入时与 label 一同过滤） */
  keywords?: string[];
  /** 选项图标名（lucide 白名单，同 Select icon） */
  icon?: string;
}

export interface ComboboxProps {
  /** 字段名；在 Form 内声明 name 即自动成为表单项 */
  name?: string;
  /** 表单项标签（独立渲染时显示在输入框上方并关联） */
  label?: string;
  /** 校验规则 */
  rules?: FieldRule[];
  /** 选项列表 */
  options?: ComboboxOption[];
  /** 受控值（独立渲染时生效）；Form 内作为字段初始值（优先于 Form initialValues） */
  value?: string | number;
  placeholder?: string;
  /** 空结果提示文案（缺省取 pactor.command.empty） */
  emptyMessage?: string;
  /** 字段下方辅助说明（独立 label 下或 Form 内控件下方，经 aria-describedby 关联） */
  description?: string;
  /** 是否可直接输入搜索过滤（缺省 true；false 时输入框只读、点击展开列表） */
  searchable?: boolean;
  disabled?: boolean;
  /** 控件尺寸（默认 middle，即现行 h-9 尺寸） */
  size?: ControlSize;
  /** 有值时显示清除按钮（缺省开启，传 false 关闭）：点击清空（传出 undefined） */
  allowClear?: boolean;
  /** 选中变化事件，传出选中项的原始 value，清除传 undefined */
  onChange?: (value: string | number | undefined) => void;
  /** onChange 的别名（Arc 习惯命名，仅在未传 onChange 时生效） */
  onValueChange?: (value: string | number | undefined) => void;
  /** 通用：根节点 class（Form 内为 form-item 容器，独立渲染时为字段/控件容器） */
  className?: string;
  /** 通用：根节点内联样式（同 className 的挂载规则） */
  style?: CSSProperties;
  /** 输入框 id；缺省自动生成。供 label htmlFor 关联 */
  id?: string;
  /** 输入框外框 class：补充设计稿尺寸 / 圆角等样式 */
  triggerClassName?: string;
  /** 右侧 chevron 图标 class */
  iconClassName?: string;
}

/**
 * Combobox 适配器（Arc 风格可搜索单选）：输入框即 combobox（role="combobox"），
 * 直接在字段中输入过滤（匹配 label / value / keywords 别名），搜索时原选中标签
 * 保留为占位提示；值仍传出原始 value（string | number），清除传 undefined。
 * Form 内声明 `name` 自动成为表单项；i18n 文案随 locale 切换。
 */
export function Combobox({
  name,
  label,
  rules,
  options = [],
  value,
  placeholder,
  emptyMessage,
  description,
  searchable = true,
  disabled,
  size = 'middle',
  allowClear,
  onChange,
  onValueChange,
  className,
  style,
  id,
  triggerClassName,
  iconClassName,
}: ComboboxProps) {
  const form = useFormContext();
  const { t } = useI18n();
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

  const [innerValue, setInnerValue] = useState(value);
  useEffect(() => {
    if (!inForm) setInnerValue(value);
  }, [inForm, value]);
  const current = (inForm && form && name ? form.values[name] : innerValue) as string | number | undefined;

  const surfaceOptions = useMemo(
    () =>
      options.map((option) => ({
        value: option.value,
        label: option.label,
        disabled: option.disabled,
        keywords: option.keywords,
        icon: option.icon ? <Icon name={option.icon} size="sm" /> : undefined,
      })),
    [options],
  );

  const handleValueChange = (next: string | number | undefined) => {
    if (inForm && form && name) {
      form.setValue(name, next);
    } else {
      setInnerValue(next);
    }
    (onChange ?? onValueChange)?.(next);
  };

  const placeholderText = placeholder ?? t('pactor.select.placeholder');
  const hintId = description ? `${controlId}-description` : undefined;

  const surface = (
    <ComboboxSurface
      id={controlId}
      options={surfaceOptions}
      value={current}
      onValueChange={handleValueChange}
      label={inForm ? undefined : label}
      description={inForm ? undefined : description}
      placeholder={placeholderText}
      emptyMessage={emptyMessage ?? t('pactor.command.empty')}
      describedBy={inForm && description ? hintId : undefined}
      searchable={searchable}
      disabled={disabled}
      allowClear={allowClear !== false}
      name={name}
      controlClassName={cn(CONTROL_SIZE_BOX[size], triggerClassName)}
      iconClassName={iconClassName}
      texts={{
        listboxLabel: t('pactor.combobox.listboxLabel'),
        clearLabel: t('pactor.control.clear'),
      }}
      className={!inForm ? className : undefined}
      style={!inForm ? style : undefined}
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
          <label
            htmlFor={controlId}
            className="shrink-0 text-sm leading-none font-medium whitespace-nowrap"
          >
            {label}
          </label>
        ) : null}
        {surface}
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

  return surface;
}
