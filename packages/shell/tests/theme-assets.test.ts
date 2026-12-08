import { describe, expect, it } from 'vitest';

import {
  createThemeAssetHandler,
  listThemeSkinNames,
  readThemeSkinCss,
} from '../src/server/theme-assets.js';

describe('theme assets', () => {
  it('列出主题包登记的全部预置皮肤', () => {
    const names = listThemeSkinNames();
    expect(names.length).toBeGreaterThanOrEqual(14);
    expect(names).toContain('qing-hui');
    expect(names).toContain('portal');
  });

  it('读取皮肤 CSS 原文（带不带 .css 后缀均可）', async () => {
    const bare = await readThemeSkinCss('qing-hui');
    const withSuffix = await readThemeSkinCss('qing-hui.css');
    expect(bare).toBeTruthy();
    expect(bare).toContain('--theme-source');
    expect(withSuffix).toBe(bare);
  });

  it('未知皮肤与路径穿越返回 null', async () => {
    expect(await readThemeSkinCss('nope')).toBeNull();
    expect(await readThemeSkinCss('../themes/qing-hui')).toBeNull();
    expect(await readThemeSkinCss('')).toBeNull();
    expect(await readThemeSkinCss('qing-hui/extra.css')).toBeNull();
  });

  it('handler 返回 text/css 与缺省缓存头', async () => {
    const GET = createThemeAssetHandler();
    const response = await GET(new Request('http://localhost/themes/qing-hui.css'), {
      params: Promise.resolve({ skin: 'qing-hui.css' }),
    });
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('text/css; charset=utf-8');
    expect(response.headers.get('cache-control')).toBe(
      'public, max-age=0, must-revalidate',
    );
    expect(await response.text()).toContain('--theme-source');
  });

  it('handler 对未知皮肤返回 404，支持自定义缓存头', async () => {
    const GET = createThemeAssetHandler({ cacheControl: 'public, max-age=60' });
    const notFound = await GET(new Request('http://localhost/themes/nope.css'), {
      params: Promise.resolve({ skin: 'nope.css' }),
    });
    expect(notFound.status).toBe(404);

    const ok = await GET(new Request('http://localhost/themes/portal.css'), {
      params: Promise.resolve({ skin: 'portal.css' }),
    });
    expect(ok.headers.get('cache-control')).toBe('public, max-age=60');
  });
});
