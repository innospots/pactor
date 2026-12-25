import {
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
} from 'react';

import { cn } from '../lib/utils.js';

export type OtpInputMode = 'numeric' | 'text';
export type OtpInputSize = 'small' | 'middle' | 'large';

export interface OtpInputSurfaceProps {
  /** 位数，缺省 6 */
  length?: number;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  /** 满位回调（完整字符串长度等于 length 时触发） */
  onComplete?: (value: string) => void;
  /** 可见标签与 group 名称（不传时由 groupLabel 或 texts.defaultLabel 兜底） */
  label?: string;
  /** 仅覆盖 group / 槽位的可访问名称（外部已渲染 label 时使用） */
  groupLabel?: string;
  description?: string;
  /** 错误文案：设置 aria-invalid / role=alert 并在变化时轻晃一次输入行 */
  error?: string;
  inputMode?: OtpInputMode;
  autoFocus?: boolean;
  disabled?: boolean;
  /** 掩码显示（密码样式点号替代明文数字/字符） */
  mask?: boolean;
  size?: OtpInputSize;
  id?: string;
  className?: string;
  style?: CSSProperties;
  texts?: {
    defaultLabel?: string;
    formatSlotLabel?: (groupLabel: string, index: number, length: number) => string;
  };
}

function sanitizeInput(raw: string, mode: OtpInputMode) {
  return mode === 'numeric' ? raw.replace(/\D/g, '') : raw.replace(/\s/g, '');
}

/** 辅助/错误文案高度容器：ResizeObserver 测量内容高度，CSS 平滑过渡高度 */
function MessageSlot({
  id,
  text,
  className,
  alert,
}: {
  id?: string;
  text?: string;
  className?: string;
  alert?: boolean;
}) {
  const innerRef = useRef<HTMLSpanElement>(null);
  const [height, setHeight] = useState<number | 'auto'>(text ? 'auto' : 0);

  useEffect(() => {
    const node = innerRef.current;
    if (!node) return;
    const measure = () => {
      const h = node.offsetHeight;
      if (h > 0) setHeight(h);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [text]);

  if (!text) return null;
  return (
    <div
      className="pactor-otp-message-slot"
      style={height !== 'auto' && height > 0 ? { height } : undefined}
    >
      <span
        ref={innerRef}
        id={id}
        className={cn('pactor-otp-message', className)}
        role={alert ? 'alert' : undefined}
      >
        {text}
      </span>
    </div>
  );
}

/**
 * Arc 风格 OTP 输入面：每格一个单字符 input，支持粘贴/多字符分发填充、聚焦自动全选、
 * 整行共享的滑动焦点环、字符浮起去模糊与粘贴左至右波浪延迟、错误状态整行轻晃。
 * 值为拼接后的完整字符串（onChange 每次编辑/粘贴后传出）。
 */
export function OtpInputSurface({
  length = 6,
  value,
  defaultValue = '',
  onChange,
  onComplete,
  label,
  groupLabel: groupLabelProp,
  description,
  error,
  inputMode = 'numeric',
  autoFocus = false,
  disabled = false,
  mask = false,
  size = 'middle',
  id,
  className,
  style,
  texts,
}: OtpInputSurfaceProps) {
  const generatedId = useId();
  const baseId = id ?? generatedId;
  const scopeRef = useRef<HTMLDivElement>(null);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const [uncontrolled, setUncontrolled] = useState(defaultValue);
  const current = value !== undefined ? value : uncontrolled;
  const values = Array.from({ length }, (_, index) => current[index] ?? '');

  const hintId = description ? `${baseId}-description` : undefined;
  const errorId = error ? `${baseId}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;
  const groupLabel = groupLabelProp ?? label ?? texts?.defaultLabel ?? 'Verification code';
  const slotLabel = (index: number) =>
    texts?.formatSlotLabel
      ? texts.formatSlotLabel(groupLabel, index + 1, length)
      : `${groupLabel}, digit ${index + 1} of ${length}`;

  const [ring, setRing] = useState({
    x: 0,
    y: 0,
    width: 0,
    height: 0,
    shown: false,
  });
  const [shaking, setShaking] = useState(false);
  const [wave, setWave] = useState<{ start: number; count: number; token: number } | null>(null);
  const prevErrorRef = useRef(error);

  // 新错误出现时整行轻晃一次（不换 key 重挂输入框，保留焦点）
  useEffect(() => {
    if (error && error !== prevErrorRef.current) {
      setShaking(false);
      const raf = requestAnimationFrame(() => setShaking(true));
      const timer = window.setTimeout(() => setShaking(false), 340);
      prevErrorRef.current = error;
      return () => {
        cancelAnimationFrame(raf);
        window.clearTimeout(timer);
      };
    }
    prevErrorRef.current = error;
    return undefined;
  }, [error]);

  useEffect(() => {
    if (autoFocus) inputRefs.current[0]?.focus();
  }, [autoFocus]);

  // 粘贴/批量填充波浪动画结束后清理延迟，避免影响后续逐字输入
  useEffect(() => {
    if (!wave) return;
    const timer = window.setTimeout(() => setWave(null), 500);
    return () => window.clearTimeout(timer);
  }, [wave]);

  // 尺寸/布局变化时跟随焦点格位置更新焦点环
  useEffect(() => {
    const row = scopeRef.current;
    if (!row || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      const active = document.activeElement;
      if (!active || !row.contains(active)) return;
      const slot = active.parentElement as HTMLElement | null;
      if (!slot) return;
      setRing((prev) =>
        prev.x === slot.offsetLeft &&
        prev.y === slot.offsetTop &&
        prev.width === slot.offsetWidth &&
        prev.height === slot.offsetHeight
          ? prev
          : {
              x: slot.offsetLeft,
              y: slot.offsetTop,
              width: slot.offsetWidth,
              height: slot.offsetHeight,
              shown: true,
            },
      );
    });
    observer.observe(row);
    return () => observer.disconnect();
  }, []);

  const focusAt = (index: number) => {
    inputRefs.current[Math.max(0, Math.min(index, length - 1))]?.focus();
  };

  const commit = (next: string) => {
    if (value === undefined) setUncontrolled(next);
    onChange?.(next);
    if (next.length === length) onComplete?.(next);
  };

  const handleChange = (index: number, event: ChangeEvent<HTMLInputElement>) => {
    const raw = sanitizeInput(event.target.value, inputMode);
    const next = values.slice();
    if (raw.length <= 1) {
      next[index] = raw;
      commit(next.join(''));
      if (raw && index < length - 1) focusAt(index + 1);
      return;
    }
    const fill = raw.slice(0, length - index);
    fill.split('').forEach((ch, offset) => {
      next[index + offset] = ch;
    });
    commit(next.join(''));
    setWave({ start: index, count: fill.length, token: Date.now() });
    focusAt(Math.min(index + fill.length, length - 1));
  };

  const handlePaste = (index: number, event: ClipboardEvent<HTMLInputElement>) => {
    event.preventDefault();
    const pasted = sanitizeInput(event.clipboardData.getData('text'), inputMode).slice(
      0,
      length - index,
    );
    if (!pasted) return;
    const next = values.slice();
    pasted.split('').forEach((ch, offset) => {
      next[index + offset] = ch;
    });
    commit(next.join(''));
    setWave({ start: index, count: pasted.length, token: Date.now() });
    focusAt(Math.min(index + pasted.length, length - 1));
  };

  const handleKeyDown = (index: number, event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      focusAt(index - 1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      focusAt(index + 1);
    } else if (event.key === 'Backspace' && !values[index] && index > 0) {
      event.preventDefault();
      const next = values.slice();
      next[index - 1] = '';
      commit(next.join(''));
      focusAt(index - 1);
    } else if (event.key === 'Delete' && values[index]) {
      event.preventDefault();
      const next = values.slice();
      next[index] = '';
      commit(next.join(''));
    }
  };

  const handleFocus = (event: FocusEvent<HTMLInputElement>) => {
    event.target.select();
    const slot = event.currentTarget.parentElement as HTMLElement;
    if (!slot) return;
    setRing((prev) => {
      const next = {
        x: slot.offsetLeft,
        y: slot.offsetTop,
        width: slot.offsetWidth,
        height: slot.offsetHeight,
        shown: true,
      };
      return prev.shown && prev.x === next.x && prev.y === next.y ? prev : next;
    });
  };

  const handleBlur = (event: FocusEvent<HTMLInputElement>) => {
    if (!scopeRef.current?.contains(event.relatedTarget as Node | null)) {
      setRing((prev) => ({ ...prev, shown: false }));
    }
  };

  return (
    <div className={cn('pactor-otp-field', className)} style={style} data-size={size}>
      {label ? <span className="pactor-otp-label">{label}</span> : null}
      <div
        ref={scopeRef}
        role="group"
        aria-label={groupLabel}
        data-slot="input-otp-group"
        data-invalid={error ? 'true' : undefined}
        data-size={size}
        className={cn('pactor-otp-inputs', shaking && 'pactor-otp-shake')}
        onAnimationEnd={() => {
          if (shaking) setShaking(false);
        }}
      >
        {values.map((character, index) => (
          <div
            key={`${baseId}-${index}`}
            data-slot="input-otp-slot"
            className="pactor-otp-slot"
          >
            <input
              ref={(node) => {
                inputRefs.current[index] = node;
              }}
              id={index === 0 ? baseId : `${baseId}-${index}`}
              type="text"
              className="pactor-otp-input"
              aria-label={slotLabel(index)}
              aria-describedby={describedBy}
              aria-invalid={error ? true : undefined}
              value={character}
              data-filled={character ? 'true' : undefined}
              maxLength={index === 0 ? length : 1}
              inputMode={inputMode}
              autoComplete={index === 0 ? 'one-time-code' : 'off'}
              disabled={disabled}
              onChange={(event) => handleChange(index, event)}
              onPaste={(event) => handlePaste(index, event)}
              onKeyDown={(event) => handleKeyDown(index, event)}
              onFocus={handleFocus}
              onBlur={handleBlur}
            />
            {character ? (
              <span
                className="pactor-otp-glyph"
                aria-hidden="true"
                style={
                  wave && index >= wave.start && index < wave.start + wave.count
                    ? { animationDelay: `${(index - wave.start) * 35}ms` }
                    : undefined
                }
              >
                {mask ? '•' : character}
              </span>
            ) : null}
          </div>
        ))}
        <span
          className="pactor-otp-ring"
          aria-hidden="true"
          data-shown={ring.shown || undefined}
          style={{
            transform: `translate(${ring.x}px, ${ring.y}px)`,
            width: ring.width || undefined,
            height: ring.height || undefined,
          }}
        />
      </div>
      <MessageSlot id={hintId} text={description} className="pactor-otp-description" />
      <MessageSlot
        id={errorId}
        text={error}
        className="pactor-otp-error"
        alert
      />
    </div>
  );
}
