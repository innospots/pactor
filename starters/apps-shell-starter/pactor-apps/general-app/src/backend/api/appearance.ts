import { DEFAULT_APPEARANCE_SETTINGS } from "@pactor-app/appearance";
import {
  createAppearanceSettingsHandler,
  memorySettingsStore,
} from "@pactor-app/appearance/server";

import { corsHeaders } from "./http";

type Store = ReturnType<typeof memorySettingsStore>;
const state = globalThis as typeof globalThis & { starterAppearanceStore?: Store };
state.starterAppearanceStore ??= memorySettingsStore(DEFAULT_APPEARANCE_SETTINGS);

// 演示接口不校验会话：独立运行（8030）没有登录入口，接入 Shell 后页面访问
// 本身仍由模块 access 与菜单权限约束；真实项目按需补 authorize。
const handler = createAppearanceSettingsHandler({
  store: state.starterAppearanceStore,
});

async function withCors(response: Response, request: Request): Promise<Response> {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(corsHeaders(request))) {
    headers.set(key, value);
  }
  return new Response(response.body, { status: response.status, headers });
}

export async function GET(request: Request) {
  return withCors(await handler(request), request);
}

export async function POST(request: Request) {
  return withCors(await handler(request), request);
}
