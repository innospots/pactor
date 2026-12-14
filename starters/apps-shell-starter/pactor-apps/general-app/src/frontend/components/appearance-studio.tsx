"use client";

import { AppearanceStudio } from "@pactor-app/appearance/react";
import type { AppearanceSettings } from "@pactor-app/appearance";
import type { AppearanceSettingsInput } from "@pactor-app/appearance/react";

export interface AppearanceStudioPanelProps {
  /** 数据源注入的初始设置文档（DSL：${data.appearance}） */
  initialValues?: AppearanceSettingsInput;
  /** 编辑中回传（可选） */
  onValuesChange?: (next: AppearanceSettings) => void;
  /** 保存：页面用 request 动作提交整份 JSON */
  onSubmit?: (next: AppearanceSettings) => void;
}

/** DSL 适配层：把数据源与 onSubmit 事件接到 AppearanceStudio。 */
export function AppearanceStudioPanel({
  initialValues,
  onValuesChange,
  onSubmit,
}: AppearanceStudioPanelProps) {
  return (
    <AppearanceStudio
      initialValues={initialValues}
      onValuesChange={onValuesChange}
      onSubmit={onSubmit}
    />
  );
}
