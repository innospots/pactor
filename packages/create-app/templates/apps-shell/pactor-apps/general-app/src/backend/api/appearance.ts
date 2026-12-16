import { fileSettingsStore } from "@pactor-app/appearance/server";
import { createAppearanceSettingsHandler } from "@pactor-app/appearance/server";

import { corsHeaders } from "./http";

/**
 * 外观 / 导航设置：整份 JSON 覆盖保存。
 *
 * 与 Shell 的 `/api/settings/appearance` 共用同一个文件——独立运行（8030）时
 * 是 general-app 目录下的 `.data/appearance.json`，接入 Shell 后模块服务端
 * 运行在 Shell 进程内，cwd 为 web-shell，两侧天然共享同一份配置。
 */
const store = fileSettingsStore(
  process.env.PACTOR_APPEARANCE_FILE ?? ".data/appearance.json",
);

// 演示接口不校验会话：独立运行时没有登录入口；接入 Shell 后页面访问本身
// 仍由模块 access 与菜单权限约束，真实项目按需补 authorize。
const handler = createAppearanceSettingsHandler({ store });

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
