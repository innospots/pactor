import {
  createThemeAssetHandler,
  listThemeSkinNames,
} from "@pactor-app/shell/server";

/**
 * 预置皮肤 CSS：直接从已安装的 `@pactor-app/theme` 读取，
 * 不再把 14 份皮肤复制进本工程的 `public/themes`。
 *
 * `SkinHeadScript` 首屏插入的 `/themes/<skin>.css` 命中这里；
 * `generateStaticParams` 让每个皮肤在构建期预渲染成静态响应，
 * 生产环境表现与 public 资源一致（CDN 可直接缓存）。
 */
export function generateStaticParams() {
  return listThemeSkinNames().map((skin) => ({ skin: `${skin}.css` }));
}

export const dynamic = "force-static";

export const GET = createThemeAssetHandler();
