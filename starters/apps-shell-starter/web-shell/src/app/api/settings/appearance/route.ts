import { fileSettingsStore } from '@pactor-app/appearance/server';

/**
 * 外壳读取外观设置：与「外观设置」页保存的 JSON 同源（模块 handler 也写这个文件），
 * 供 ShellNavigation / ShellAppearanceProvider 拉取。
 */
const store = fileSettingsStore(process.env.PACTOR_APPEARANCE_FILE ?? '.data/appearance.json');

export async function GET() {
  const value = await store.read();
  return Response.json(value ?? null, {
    headers: { 'cache-control': 'no-store' },
  });
}
