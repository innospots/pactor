'use client';

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { applyAppearanceSettings, resetAppearanceSettings } from '../apply.js';
import { normalizeAppearanceSettings } from '../normalize.js';
import type {
  AppearanceFontSettings,
  AppearanceSection,
  AppearanceSettings,
} from '../schema.js';

interface AppearanceContextValue {
  settings: AppearanceSettings;
  setSettings: (next: AppearanceSettings) => void;
}

const AppearanceContext = createContext<AppearanceContextValue | null>(null);

/**
 * 入参允许深层部分省略：normalize 会把缺失字段补成默认值。
 * （`Partial<AppearanceSettings>` 只放宽到 appearance 一层，实际调用方常只传若干字段。）
 */
export type AppearanceSettingsInput = Partial<Omit<AppearanceSettings, 'appearance'>> & {
  appearance?: Partial<Omit<AppearanceSection, 'font'>> & {
    font?: Partial<AppearanceFontSettings>;
  };
};

export interface AppearanceProviderProps {
  /** 受控：变化时重新应用 */
  settings?: AppearanceSettingsInput;
  /** 非受控初始值 */
  defaultSettings?: AppearanceSettingsInput;
  onSettingsChange?: (next: AppearanceSettings) => void;
  children: ReactNode;
}

export function AppearanceProvider({
  settings,
  defaultSettings,
  onSettingsChange,
  children,
}: AppearanceProviderProps) {
  const controlled = settings !== undefined;
  const [internal, setInternal] = useState(() =>
    normalizeAppearanceSettings(defaultSettings, { warn: false }).value,
  );

  const current = useMemo(
    () =>
      controlled
        ? normalizeAppearanceSettings(settings, { warn: false }).value
        : internal,
    [controlled, settings, internal],
  );

  useEffect(() => {
    applyAppearanceSettings(current);
    return () => resetAppearanceSettings();
  }, [current]);

  const value = useMemo<AppearanceContextValue>(
    () => ({
      settings: current,
      setSettings(next) {
        if (!controlled) setInternal(next);
        onSettingsChange?.(next);
      },
    }),
    [current, controlled, onSettingsChange],
  );

  return <AppearanceContext.Provider value={value}>{children}</AppearanceContext.Provider>;
}

export function useAppearanceSettings(): AppearanceContextValue {
  const value = useContext(AppearanceContext);
  if (value === null) {
    throw new Error('useAppearanceSettings 必须在 <AppearanceProvider> 内使用');
  }
  return value;
}
