"use client";

import { AppearanceStudio } from "@pactor-app/appearance/react";
import type { AppearanceSettings } from "@pactor-app/appearance";

export interface AppearanceStudioPanelProps {
  /** 当前设置文档（DSL 数据源注入） */
  value?: Partial<AppearanceSettings>;
  /** 数据源未就绪时的兜底 */
  initialValue?: Partial<AppearanceSettings>;
  /** 保存端点（装配器按 apiPrefixes 改写） */
  endpoint?: string;
  onChange?: (next: AppearanceSettings) => void;
  onSaved?: (next: AppearanceSettings) => void;
  onError?: (error: unknown) => void;
}

/** DSL 适配层：把页面数据源与保存事件接到 AppearanceStudio。 */
export function AppearanceStudioPanel({
  value,
  initialValue,
  endpoint,
  onChange,
  onSaved,
  onError,
}: AppearanceStudioPanelProps) {
  return (
    <AppearanceStudio
      value={value}
      initialValue={initialValue}
      endpoint={endpoint}
      onChange={onChange}
      onSaved={onSaved}
      onError={onError}
    />
  );
}
