// @vitest-environment jsdom
/**
 * Arc 风格 InputOTP（OtpInputSurface + DSL InputOTP）契约：
 * 单字符格输入自动跳格、粘贴/多字符分发填充与波浪延迟、numeric/text 过滤、
 * 键盘导航与 Backspace 退格清除、滑动焦点环、error 抖动与 role=alert、
 * Form 校验错误联动、one-time-code / mask / autoFocus / i18n。
 */
import { createRuntimeContext, I18nContextProvider, registerBuiltinActions } from '@pactor-app/runtime';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { InputOTP as DslInputOTP } from '../../src/components/components/InputOTP/index.js';
import { OtpInputSurface } from '../../src/ui/otp-input-surface.js';
import { renderDsl } from './helpers.js';

function inputs(container: HTMLElement) {
  return Array.from(container.querySelectorAll<HTMLInputElement>('.pactor-otp-input'));
}

describe('OtpInputSurface / Arc InputOTP', () => {
  it('每格单输入框：首格 one-time-code，group 与槽位 aria-label 可访问', () => {
    const { container } = render(<OtpInputSurface label="验证码" length={4} />);
    const group = screen.getByRole('group', { name: '验证码' });
    expect(group.getAttribute('data-slot')).toBe('input-otp-group');
    const list = inputs(container);
    expect(list).toHaveLength(4);
    expect(list[0]!.getAttribute('autocomplete')).toBe('one-time-code');
    expect(list[0]!.getAttribute('maxlength')).toBe('4');
    expect(list[1]!.getAttribute('maxlength')).toBe('1');
    expect(list[2]!.getAttribute('aria-label')).toContain('3');
  });

  it('逐字输入自动前进；Backspace 空槽退一格清除；粘贴跨格填充并触发满位与波浪', () => {
    const onChange = vi.fn();
    const onComplete = vi.fn();
    const { container } = render(
      <OtpInputSurface length={6} onChange={onChange} onComplete={onComplete} />,
    );
    const list = inputs(container);
    list[0]!.focus();
    fireEvent.change(list[0]!, { target: { value: '4' } });
    expect(onChange).toHaveBeenLastCalledWith('4');
    expect(document.activeElement).toBe(list[1]);

    // 在空槽 index 1 按 Backspace → 清掉 index 0 并焦点回 0
    fireEvent.keyDown(list[1]!, { key: 'Backspace' });
    expect(onChange).toHaveBeenLastCalledWith('');
    expect(document.activeElement).toBe(list[0]);

    fireEvent.paste(list[0]!, {
      clipboardData: { getData: () => '483920' },
    });
    expect(onChange).toHaveBeenLastCalledWith('483920');
    expect(onComplete).toHaveBeenCalledWith('483920');
    expect(document.activeElement).toBe(list[5]);
    const secondGlyph = container.querySelectorAll('.pactor-otp-glyph')[1] as HTMLElement;
    expect(secondGlyph.style.animationDelay).toBe('35ms');
  });

  it('numeric 过滤非数字，text 模式允许字母；方向键移动与 Delete 清空当前格', () => {
    const onNum = vi.fn();
    const { container, unmount } = render(
      <OtpInputSurface length={4} inputMode="numeric" onChange={onNum} />,
    );
    fireEvent.change(inputs(container)[0]!, { target: { value: '1a2b' } });
    expect(onNum).toHaveBeenLastCalledWith('12');
    unmount();

    const onText = vi.fn();
    const { container: textC } = render(
      <OtpInputSurface length={4} inputMode="text" onChange={onText} />,
    );
    fireEvent.change(inputs(textC)[0]!, { target: { value: 'ab' } });
    expect(onText).toHaveBeenLastCalledWith('ab');

    const list = inputs(textC);
    fireEvent.keyDown(list[0]!, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(list[1]);
    list[0]!.focus();
    fireEvent.keyDown(list[0]!, { key: 'Delete' });
    expect(onText).toHaveBeenLastCalledWith('b');
  });

  it('焦点环在槽位间跟随并在离开整组时隐藏', () => {
    const { container } = render(<OtpInputSurface length={4} />);
    const list = inputs(container);
    const ring = container.querySelector('.pactor-otp-ring')!;
    expect(ring.getAttribute('data-shown')).toBeNull();

    fireEvent.focus(list[1]!);
    expect(ring.getAttribute('data-shown')).toBe('true');
    fireEvent.blur(list[1]!, { relatedTarget: document.body });
    expect(ring.getAttribute('data-shown')).toBeNull();
  });

  it('error 文案触发 aria-invalid、role=alert、aria-describedby 关联与整行抖动', async () => {
    const { container, rerender } = render(
      <OtpInputSurface length={4} description="短信已发送" />,
    );
    rerender(<OtpInputSurface length={4} description="短信已发送" error="验证码错误" />);
    const list = inputs(container);
    expect(list.every((el) => el.getAttribute('aria-invalid') === 'true')).toBe(true);
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toBe('验证码错误');
    expect(list[0]!.getAttribute('aria-describedby')).toContain(alert.id);

    await waitFor(() => {
      expect(container.querySelector('.pactor-otp-inputs')?.classList.contains('pactor-otp-shake')).toBe(true);
    });
  });

  it('mask 圆点显示但 onChange 传出真实值；autoFocus 挂载聚焦首格', () => {
    const onChange = vi.fn();
    const { container } = render(
      <OtpInputSurface length={4} mask autoFocus onChange={onChange} />,
    );
    const list = inputs(container);
    expect(document.activeElement).toBe(list[0]);
    fireEvent.change(list[0]!, { target: { value: '7' } });
    expect(onChange).toHaveBeenLastCalledWith('7');
    expect(container.querySelector('.pactor-otp-glyph')?.textContent).toBe('•');
  });
});

describe('DSL InputOTP（Arc 优化）', () => {
  it('Form 校验错误自动驱动错误样式与 role=alert（无需手传 error）', async () => {
    renderDsl({
      type: 'Form',
      children: [
        {
          type: 'InputOTP',
          props: { name: 'code', label: '验证码', length: 4, rules: [{ required: true, message: '请输入验证码' }] },
        },
        { type: 'Button', props: { text: '提交', submit: true } },
      ],
    });
    fireEvent.click(screen.getByRole('button', { name: '提交' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('请输入验证码');
    expect(screen.getAllByRole('textbox')[0]!.getAttribute('aria-invalid')).toBe('true');
  });

  it('i18n：zh-CN 槽位 aria-label 中文位数提示，en-US 英文提示', () => {
    const ctx = createRuntimeContext({ locale: 'en-US' });
    registerBuiltinActions(ctx.actions);
    render(
      <I18nContextProvider value={ctx.i18n}>
        <DslInputOTP label="Code" length={4} />
      </I18nContextProvider>,
    );
    expect(screen.getByLabelText('Code, digit 1 of 4')).toBeTruthy();

    const zh = renderDsl({ type: 'InputOTP', props: { label: '口令', length: 4 } });
    expect(zh.container.querySelector('input')!.getAttribute('aria-label')).toContain('第 1 位，共 4 位');
  });
});
