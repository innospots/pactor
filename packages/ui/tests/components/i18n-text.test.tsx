// @vitest-environment jsdom
import { createI18nContext } from '@pactor-app/core';
import { I18nContextProvider } from '@pactor-app/runtime';
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';

import {
  I18nText,
  resolveI18nText,
} from '../../src/components/components/I18nText/index.js';

afterEach(cleanup);

function withLocale(locale: string, children: ReactNode): ReactNode {
  return (
    <I18nContextProvider value={createI18nContext({ locale, messages: {} })}>
      {children}
    </I18nContextProvider>
  );
}

describe('resolveI18nText', () => {
  it('纯字符串原样返回', () => {
    expect(
      resolveI18nText('文本', { locale: 'zh-CN', defaultLocale: 'zh-CN' }),
    ).toBe('文本');
  });

  it('按 locale → 主语言 → defaultLocale 顺序回退', () => {
    const value = { 'zh-CN': '中文', 'en-US': 'English' };
    expect(resolveI18nText(value, { locale: 'zh-CN', defaultLocale: 'en-US' })).toBe(
      '中文',
    );
    expect(resolveI18nText(value, { locale: 'zh-HK', defaultLocale: 'en-US' })).toBe(
      '中文',
    );
    expect(resolveI18nText(value, { locale: 'ja-JP', defaultLocale: 'en-US' })).toBe(
      'English',
    );
  });

  it('preferredLocales 优先于 locale', () => {
    const value = { 'zh-CN': '中文', 'en-US': 'English' };
    expect(
      resolveI18nText(value, {
        locale: 'zh-CN',
        defaultLocale: 'zh-CN',
        preferredLocales: ['en-US'],
      }),
    ).toBe('English');
  });

  it('无可用值时回退空串', () => {
    expect(resolveI18nText({}, { locale: 'zh-CN', defaultLocale: 'zh-CN' })).toBe('');
    expect(
      resolveI18nText(undefined, { locale: 'zh-CN', defaultLocale: 'zh-CN' }),
    ).toBe('');
  });
});

describe('I18nText', () => {
  it('缺省 locale 取运行时上下文', () => {
    render(<I18nText value={{ 'zh-CN': '中文', 'en-US': 'English' }} />);
    expect(screen.getByText('中文')).toBeTruthy();
  });

  it('跟随 Provider locale', () => {
    render(
      withLocale('en-US', <I18nText value={{ 'zh-CN': '中文', 'en-US': 'English' }} />),
    );
    expect(screen.getByText('English')).toBeTruthy();
  });

  it('空值展示 fallback', () => {
    render(<I18nText value={{}} fallback="—" />);
    expect(screen.getByText('—')).toBeTruthy();
  });
});
