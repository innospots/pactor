'use client';

import type { NavigationAction } from '@pactor-app/ui/ui';
import { useEffect, useMemo, useRef, useState } from 'react';

import { applyAppearanceSettings } from '../apply.js';
import { publishAppearancePreview } from '../live-preview.js';
import { withNavigationDensity } from '../navigation-density.js';
import { normalizeAppearanceSettings } from '../normalize.js';
import { applyAppearancePreset } from '../presets.js';
import type { AppearanceSettings } from '../schema.js';
import type { AppearanceSettingsInput } from './context.js';
import { AppearanceSettings as AppearancePanel } from './AppearanceSettings.js';
import { NavigationSettings } from './NavigationSettings.js';

export interface AppearanceStudioProps {
  /**
   * 初始设置文档：DSL 里绑 `${data.appearance}`（dataSource 加载完成后自动采用）。
   * 与 Form 组件的 `initialValues` 语义一致——只在用户没有未保存改动时跟随。
   */
  initialValues?: AppearanceSettingsInput;
  /** 数据源刷新后的新值（等价于 initialValues 的更新形态，便于受控） */
  value?: AppearanceSettingsInput;
  /** 任一设置变化（DSL `events.onValuesChange`） */
  onValuesChange?: (next: AppearanceSettings) => void;
  /** 兼容旧命名：等价于 onValuesChange */
  onChange?: (next: AppearanceSettings) => void;
  /** 保存（DSL `events.onSubmit`）：由页面用 request 动作提交整份 JSON */
  onSubmit?: (settings: AppearanceSettings) => void;
  /** 区域 tab 可引用的动作资源 */
  availableActions?: Record<string, NavigationAction>;
  /** 可选：账户菜单显隐（宿主未提供时隐藏该项） */
  userMenu?: { enabled: boolean; onChange: (enabled: boolean) => void };
  className?: string;
}

type StudioTab = 'appearance' | 'navigation';

export function AppearanceStudio({
  initialValues,
  value,
  onValuesChange,
  onChange,
  onSubmit,
  availableActions,
  userMenu,
  className,
}: AppearanceStudioProps) {
  const [internal, setInternal] = useState(() =>
    normalizeAppearanceSettings(value ?? initialValues, { warn: false }).value,
  );
  const [tab, setTab] = useState<StudioTab>('appearance');
  const dirtyRef = useRef(false);

  const incomingKey = useMemo(() => JSON.stringify(value ?? null), [value]);

  // 数据源变化（首次加载 / 保存后 reload）时，若用户没有未保存改动就采用新值
  useEffect(() => {
    if (value === undefined) return;
    const next = normalizeAppearanceSettings(value, { warn: false }).value;
    setInternal((current) => (dirtyRef.current ? current : next));
  }, [incomingKey, value]);

  const draft = internal;

  // 布局密度同时决定导航行距：导航配置里的 density 始终由外观密度派生，
  // 面板不再重复暴露一份，避免两处值打架。
  const document: AppearanceSettings = useMemo(() => withNavigationDensity(draft), [draft]);

  // 外观改动即时应用到页面，并广播草稿给外壳（导航实时预览，不需要先保存）
  useEffect(() => {
    applyAppearanceSettings(document);
    publishAppearancePreview(document);
  }, [document]);

  // 离开设置页：结束预览，外壳回落到已保存的配置
  useEffect(() => () => publishAppearancePreview(null), []);

  function commit(next: AppearanceSettings) {
    dirtyRef.current = true;
    setInternal(next);
    onValuesChange?.(next);
    onChange?.(next);
  }

  function handleSubmit() {
    // 提交后允许数据源 reload 回来的新值覆盖草稿
    dirtyRef.current = false;
    onSubmit?.(document);
  }

  return (
    <div className={`pactor-appearance ${className ?? ''}`.trim()}>
      <div className="pactor-appearance-page">
          <header className="pactor-appearance-head">
            <div>
              <h1 className="pactor-appearance-title">外观设置</h1>
              <p className="pactor-appearance-subtitle">
                颜色、主题、字体与导航形态；改动即时作用于左侧导航。
              </p>
            </div>
            <button
              type="button"
              className="pactor-appearance-save"
              onClick={handleSubmit}
            >
              保存
            </button>
          </header>

          <div className="pactor-appearance-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'appearance'}
              className="pactor-appearance-tab"
              onClick={() => setTab('appearance')}
            >
              外观
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'navigation'}
              className="pactor-appearance-tab"
              onClick={() => setTab('navigation')}
            >
              导航
            </button>
          </div>

          <div className="pactor-appearance-panel">
            {tab === 'appearance' ? (
              <AppearancePanel
                value={document.appearance}
                presetId={document.meta?.presetId}
                onPresetSelect={(presetId) => commit(applyAppearancePreset(document, presetId))}
                onChange={(appearance) =>
                  commit({
                    ...document,
                    appearance,
                    meta: { ...document.meta, presetId: 'custom' },
                  })
                }
              />
            ) : (
              <NavigationSettings
                value={document.navigation}
                availableActions={availableActions}
                userMenu={userMenu}
                onChange={(next) =>
                  commit({
                    ...document,
                    navigation: next,
                    meta: { ...document.meta, presetId: 'custom' },
                  })
                }
              />
            )}
          </div>

          <footer className="pactor-appearance-footer">
            <span className="pactor-appearance-status">
              改动即时生效，点击保存后在服务端持久化
            </span>
          </footer>
      </div>
    </div>
  );
}
