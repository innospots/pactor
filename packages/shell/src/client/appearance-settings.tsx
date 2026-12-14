'use client';

import {
  APPEARANCE_SETTINGS_EVENT,
  applyAppearanceSettings,
  normalizeAppearanceSettings,
  readAppearancePreview,
  subscribeAppearancePreview,
  withNavigationDensity,
  type AppearanceSettings,
} from '@pactor-app/appearance';
import type { NavigationConfig } from '@pactor-app/ui/ui';
import { clearShellSkin } from './skin.js';
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

/** 宿主读写外观设置的默认端点（与设置页保存的文档同源） */
export const SHELL_APPEARANCE_ENDPOINT = '/api/settings/appearance';

interface ShellAppearanceContextValue {
  settings: AppearanceSettings | null;
  /** 已按外观密度归一化的导航配置，直接喂给 Navigation */
  navigation: NavigationConfig;
}

const ShellAppearanceContext = createContext<ShellAppearanceContextValue>({
  settings: null,
  navigation: {},
});

export interface ShellAppearanceProviderProps {
  endpoint?: string;
  children: ReactNode;
}

/**
 * 外壳级外观设置：拉取保存的 JSON、应用到 document，并把归一化后的导航配置
 * 提供给外壳导航。设置页保存后广播 `pactor:appearance-settings-change`，
 * 这里重新拉取，导航与主题即时更新。
 */
export function ShellAppearanceProvider({
  endpoint = SHELL_APPEARANCE_ENDPOINT,
  children,
}: ShellAppearanceProviderProps) {
  const [settings, setSettings] = useState<AppearanceSettings | null>(null);
  const [preview, setPreview] = useState<AppearanceSettings | null>(() => readAppearancePreview());
  const reloadRef = useRef<() => void>(() => {});

  useEffect(() => {
    let alive = true;

    async function load() {
      try {
        const response = await fetch(endpoint, { cache: 'no-store' });
        if (!response.ok) return;
        const raw: unknown = await response.json();
        if (!alive) return;
        setSettings(normalizeAppearanceSettings(raw, { warn: false }).value);
      } catch {
        // 端点不可用：保持默认外观
      }
    }

    reloadRef.current = () => void load();
    void load();
    const onChange = () => void load();
    window.addEventListener(APPEARANCE_SETTINGS_EVENT, onChange);
    return () => {
      alive = false;
      window.removeEventListener(APPEARANCE_SETTINGS_EVENT, onChange);
    };
  }, [endpoint]);

  // 设置页的草稿优先于已保存配置：改动未保存也能在导航上实时看到；
  // 草稿结束（离开页面 / 提交完成）后重新拉取已保存配置。
  useEffect(
    () =>
      subscribeAppearancePreview(() => {
        const next = readAppearancePreview();
        setPreview(next);
        if (next === null) reloadRef.current();
      }),
    [],
  );

  const effective = preview ?? settings;

  useEffect(() => {
    if (!effective) return;
    applyAppearanceSettings(effective);
    // 明确「不使用任何皮肤」时清掉旧的本地皮肤偏好，避免下次首屏又套上
    if (effective.appearance.theme === null) clearShellSkin();
  }, [effective]);

  const value = useMemo<ShellAppearanceContextValue>(
    () => ({
      settings: effective,
      navigation: effective ? withNavigationDensity(effective).navigation : {},
    }),
    [effective],
  );

  return (
    <ShellAppearanceContext.Provider value={value}>{children}</ShellAppearanceContext.Provider>
  );
}

export function useShellAppearance(): ShellAppearanceContextValue {
  return useContext(ShellAppearanceContext);
}
