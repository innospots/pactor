import { useI18n } from '@pactor-app/runtime';
import { useEffect, useId, useState, type CSSProperties } from 'react';

import { cn } from '../../../lib/utils.js';
import { OtpInputSurface, type OtpInputMode } from '../../../ui/otp-input-surface.js';
import { formItemClass, useFormContext } from '../Form/context.js';
import type { FieldRule } from '../Input/index.js';

export interface InputOTPProps {
  /** 字段名；在 Form 内声明 name 即自动成为表单项 */
  name?: string;
  /** 表单项标签（独立渲染时也显示在验证码格上方） */
  label?: string;
  /** 校验规则 */
  rules?: FieldRule[];
  /** OTP 位数（缺省 6） */
  length?: number;
  /** 受控值（独立渲染时生效）；Form 内作为字段初始值 */
  value?: string;
  /** 辅助说明文案（位于验证码格下方，经 aria-describedby 关联） */
  description?: string;
  /** 外部错误文案：设置 aria-invalid / role=alert 并触发整行轻晃；未传时 Form 内自动取字段校验错误 */
  error?: string;
  /** 输入模式：numeric 只接受数字（默认，手机唤起数字键盘），text 允许非空白字符 */
  inputMode?: OtpInputMode;
  /** 挂载后自动聚焦第一格，缺省 false */
  autoFocus?: boolean;
  /** 掩码显示（以圆点替代字符），缺省 false */
  mask?: boolean;
  /** 槽位尺寸（small / middle / large），缺省 middle（42×48） */
  size?: 'small' | 'middle' | 'large';
  disabled?: boolean;
  /** 输入事件，传出当前字符串 */
  onChange?: (value: string) => void;
  /** 输入满 length 位时触发，传出完整 OTP 字符串 */
  onComplete?: (value: string) => void;
  /** 通用：根节点 class（Form 内为 form-item 容器） */
  className?: string;
  /** 通用：根节点内联样式（同 className 的挂载规则） */
  style?: CSSProperties;
  /** 第一格输入框 id；缺省自动生成。供外部 label 的 htmlFor 关联 */
  id?: string;
}

/**
 * InputOTP 适配器（参考 Arc OtpInput 优化）：每格独立单字符输入 + 整行共享滑动焦点环、
 * 粘贴/多字符自动分发填充并触发左至右波浪进入、字符浮起去模糊、自动 one-time-code 属性。
 * onChange 传出当前字符串、onComplete 满位触发；Form 内声明 `name` 自动成为表单项，
 * 字段校验错误自动驱动错误样式、抖动与 role="alert" 文案。文案走 pactor.inputOtp.* i18n。
 */
export function InputOTP({
  name,
  label,
  rules,
  length = 6,
  value,
  description,
  error: errorProp,
  inputMode = 'numeric',
  autoFocus = false,
  mask = false,
  size = 'middle',
  disabled,
  onChange,
  onComplete,
  className,
  style,
  id,
}: InputOTPProps) {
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

  const [innerValue, setInnerValue] = useState(typeof value === 'string' ? value : '');
  useEffect(() => {
    if (!inForm) setInnerValue(typeof value === 'string' ? value : '');
  }, [inForm, value]);

  const current =
    inForm && form && name
      ? typeof form.values[name] === 'string'
        ? (form.values[name] as string)
        : ''
      : innerValue;

  const formError = inForm && form && name ? form.errors[name] : undefined;
  const resolvedError = errorProp ?? (typeof formError === 'string' ? formError : undefined);

  const handleChange = (next: string) => {
    if (inForm && form && name) {
      form.setValue(name, next);
    } else {
      setInnerValue(next);
    }
    onChange?.(next);
    if (next.length === length) {
      onComplete?.(next);
    }
  };

  const control = (
    <OtpInputSurface
      id={controlId}
      length={length}
      value={current}
      onChange={handleChange}
      label={inForm ? undefined : label}
      groupLabel={label}
      description={description}
      error={resolvedError}
      inputMode={inputMode}
      autoFocus={autoFocus}
      disabled={disabled}
      mask={mask}
      size={size}
      texts={{
        defaultLabel: t('pactor.inputOtp.defaultLabel'),
        formatSlotLabel: (groupLabel, index, total) =>
          t('pactor.inputOtp.slotLabel', { label: groupLabel, index, length: total }),
      }}
    />
  );

  if (inForm && form && name) {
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
      </div>
    );
  }

  return (
    <div data-slot="input-otp-field" className={cn('inline-block', className)} style={style}>
      {control}
    </div>
  );
}
