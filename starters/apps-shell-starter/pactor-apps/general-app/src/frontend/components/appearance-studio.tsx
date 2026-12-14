"use client";

import type { AppearanceSettings } from "@pactor-app/appearance";
import { AppearanceStudio } from "@pactor-app/appearance/react";

export interface AppearanceStudioPanelProps {
  settings?: AppearanceSettings;
  saveEndpoint?: string;
}

/** DSL 适配层：把页面注入的设置文档与保存地址接到 AppearanceStudio。 */
export function AppearanceStudioPanel({
  settings,
  saveEndpoint,
}: AppearanceStudioPanelProps) {
  return <AppearanceStudio defaultValue={settings} saveEndpoint={saveEndpoint} />;
}
