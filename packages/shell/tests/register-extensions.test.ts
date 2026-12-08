import type { ComponentType } from 'react';

import { describe, expect, it, vi } from 'vitest';

import {
  mergeModuleActions,
  mergeModuleComponents,
  mergeModuleMessages,
} from '../src/client/register-extensions.js';

const A: ComponentType<unknown> = () => null;
const B: ComponentType<unknown> = () => null;

describe('mergeModuleComponents', () => {
  it('注册原名与命名空间键', () => {
    const merged = mergeModuleComponents({ m1: { components: { Panel: A } } });
    expect(merged.Panel).toBe(A);
    expect(merged['m1/Panel']).toBe(A);
  });

  it('重名时先注册者占短名并告警，后续模块只保留命名空间键', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const merged = mergeModuleComponents({
      m1: { components: { Panel: A } },
      m2: { components: { Panel: B } },
    });
    expect(merged.Panel).toBe(A);
    expect(merged['m2/Panel']).toBe(B);
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });
});

describe('mergeModuleActions', () => {
  it('合并动作并带命名空间键', () => {
    const act = () => ({ ok: true });
    const merged = mergeModuleActions({ m1: { actions: { refresh: act } } });
    expect(merged.refresh).toBe(act);
    expect(merged['m1/refresh']).toBe(act);
  });
});

describe('mergeModuleMessages', () => {
  const extensions = {
    m1: {
      messages: {
        'zh-CN': { 'common.enabled': '启用', 'm1.title': '模块一' },
        'en-US': { 'common.enabled': 'Enabled', 'm1.title': 'Module one' },
      },
    },
    m2: {
      messages: {
        'zh-CN': { 'm2.title': '模块二' },
        'en-US': { 'm2.title': 'Module two' },
      },
    },
  };

  it('先铺缺省语言，再用当前语言覆盖', () => {
    expect(mergeModuleMessages(extensions, 'zh-CN')).toEqual({
      'common.enabled': '启用',
      'm1.title': '模块一',
      'm2.title': '模块二',
    });
    expect(mergeModuleMessages(extensions, 'en-US')).toEqual({
      'common.enabled': 'Enabled',
      'm1.title': 'Module one',
      'm2.title': 'Module two',
    });
  });

  it('缺省语言缺失的 key 由当前语言补齐（反之亦然）', () => {
    const merged = mergeModuleMessages(
      { m1: { messages: { 'en-US': { 'only.en': 'EN' } } } },
      'en-US',
    );
    expect(merged['only.en']).toBe('EN');
  });

  it('无文案的模块与未知语言返回空表', () => {
    expect(mergeModuleMessages({ m1: {} }, 'zh-CN')).toEqual({});
    expect(mergeModuleMessages(extensions, 'ja-JP')).toMatchObject({
      'common.enabled': '启用',
    });
  });

  it('同名 key 值不同时告警并以后装配模块为准', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const merged = mergeModuleMessages(
      {
        m1: { messages: { 'zh-CN': { 'common.enabled': '启用' } } },
        m2: { messages: { 'zh-CN': { 'common.enabled': '可用' } } },
      },
      'zh-CN',
    );
    expect(merged['common.enabled']).toBe('可用');
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });
});
