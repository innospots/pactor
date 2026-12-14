import { THEME_NAMES } from '@pactor-app/theme';

export interface SkinHeadScriptProps {
  /** 皮肤持久化键，缺省 pactor.theme */
  storageKey?: string;
  /** 无持久化值时的缺省皮肤；不传则不注入首屏 <link>（保留宿主基础皮肤） */
  defaultSkin?: string;
  /** light/dark 模式持久化键，缺省 pactor.mode */
  modeStorageKey?: string;
  /** 皮肤 CSS 的 URL 前缀，缺省 /themes（宿主 `/themes/[skin]` 路由，或 theme sync 的 public 产物） */
  themesPath?: string;
  /** 允许的皮肤名单，缺省主题包全部预置 */
  allowedSkins?: string[];
  /**
   * 服务端下发的皮肤：`null` 表示明确不使用任何皮肤（走宿主基础样式），
   * 会覆盖 localStorage 里的旧偏好；不传则沿用持久化值。
   */
  skin?: string | null;
  /** 服务端下发的颜色模式；提供时忽略 localStorage 的 pactor.mode */
  mode?: 'light' | 'dark' | 'system';
}

/**
 * 首屏防闪烁内联脚本（宿主放根 layout <head>，如
 * `<head><SkinHeadScript /></head>`）。语义与 next-app-starter 根 layout 的
 * 内联脚本一致：同步恢复持久化皮肤 <link> 与 light/dark 模式属性，避免
 * 水合前闪烁；根 <html> 需配 suppressHydrationWarning。
 */
export function SkinHeadScript({
  storageKey = 'pactor.theme',
  defaultSkin,
  modeStorageKey = 'pactor.mode',
  themesPath = '/themes',
  allowedSkins,
  skin: skinOverride,
  mode: modeOverride,
}: SkinHeadScriptProps) {
  const overrideJs = skinOverride === undefined ? 'undefined' : JSON.stringify(skinOverride);
  const modeJs = modeOverride === undefined ? 'undefined' : JSON.stringify(modeOverride);
  const js = `(function(){var root=document.documentElement;var allowed=${JSON.stringify(allowedSkins ?? [...THEME_NAMES])};var override=${overrideJs};var skin=null;if(override!==undefined){skin=override}else{try{skin=localStorage.getItem(${JSON.stringify(storageKey)})}catch(e){}if(allowed.indexOf(skin)<0){skin=${defaultSkin === undefined ? 'null' : JSON.stringify(defaultSkin)}}}if(skin){root.setAttribute("data-requested-skin",skin);root.setAttribute("data-pactor-skin",skin);var link=document.createElement("link");link.rel="stylesheet";link.href=${JSON.stringify(themesPath)}+"/"+skin+".css";link.setAttribute("data-pactor-skin",skin);document.head.appendChild(link)}var m=window.matchMedia("(prefers-color-scheme: dark)");var modeOverride=${modeJs};function apply(){var mode=modeOverride;if(mode===undefined){try{mode=localStorage.getItem(${JSON.stringify(modeStorageKey)})}catch(e){}}var dark=mode==="dark"||(mode!=="light"&&m.matches);if(dark){root.setAttribute("data-pactor-theme","dark")}else{root.removeAttribute("data-pactor-theme")}}apply();m.addEventListener("change",apply)})()`;
  return <script dangerouslySetInnerHTML={{ __html: js }} />;
}
