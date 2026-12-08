/**
 * 预置皮肤 CSS 的 HTTP 出口。
 *
 * 首屏防闪烁时 `<head>` 里会同步插入 `<link href="/themes/<skin>.css">`
 * （见 `SkinHeadScript`），因此皮肤 CSS 需要一个稳定的公开 URL；而
 * `node_modules` 里的文件不能被 Next 直接当静态资源访问。
 *
 * 这里不把皮肤复制进宿主 `public/`：`@pactor-app/theme` 构建时已把每套
 * 皮肤编译成「CSS 文本」chunk（`THEME_LOADERS`），直接按需 `import()`
 * 取原文即可——皮肤升级随依赖版本走，宿主无需同步副本，也不需要读文件系统。
 *
 * 路由片段名约定为 `[skin]`；配合 `generateStaticParams` 可在构建期
 * 预渲染为静态响应（生产环境等价于 public 资源）。
 */
import { isThemeName, loadThemeCss, THEME_NAMES } from '@pactor-app/theme';

/** 全部预置皮肤名（顺序同 themes.json） */
export function listThemeSkinNames(): string[] {
  return [...THEME_NAMES];
}

/**
 * 读取皮肤 CSS 原文。
 *
 * @param name 皮肤名，可带 `.css` 后缀（`/themes/qing-hui.css` 的片段直接可用）
 * @returns 未知皮肤 / 非法文件名返回 `null`（调用方转 404）
 */
export async function readThemeSkinCss(name: string): Promise<string | null> {
  const skin = name.endsWith('.css') ? name.slice(0, -'.css'.length) : name;
  if (!isThemeName(skin)) {
    return null;
  }
  return loadThemeCss(skin);
}

export interface ThemeAssetHandlerOptions {
  /** 缺省 `public, max-age=0, must-revalidate`（避免主题包升级后浏览器长期用旧皮肤） */
  cacheControl?: string;
}

/**
 * 生成 `/themes/[skin]` 的 GET handler。
 *
 * 宿主路由文件需保持片段名 `[skin]`：
 *
 * ```ts
 * // app/themes/[skin]/route.ts
 * import { createThemeAssetHandler, listThemeSkinNames } from '@pactor-app/shell/server';
 *
 * export function generateStaticParams() {
 *   return listThemeSkinNames().map((skin) => ({ skin: `${skin}.css` }));
 * }
 *
 * export const GET = createThemeAssetHandler();
 * ```
 */
export function createThemeAssetHandler(options: ThemeAssetHandlerOptions = {}) {
  const cacheControl = options.cacheControl ?? 'public, max-age=0, must-revalidate';
  return async function GET(
    _request: Request,
    context: { params: Promise<{ skin: string }> },
  ): Promise<Response> {
    const { skin } = await context.params;
    const css = await readThemeSkinCss(skin ?? '');
    if (css === null) {
      return new Response('Not Found', {
        status: 404,
        headers: { 'content-type': 'text/plain; charset=utf-8' },
      });
    }
    return new Response(css, {
      headers: {
        'content-type': 'text/css; charset=utf-8',
        'cache-control': cacheControl,
      },
    });
  };
}
