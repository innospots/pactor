import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';

import { resolveDefaultSiteDir } from '../src/assemble/default-site.js';

interface DslNode {
  type?: string;
  props?: Record<string, unknown>;
  children?: DslNode[];
}

describe('包默认站点：admin 布局', () => {
  const dir = resolveDefaultSiteDir();

  it('默认 admin 布局使用应用级 ShellNavigation（配置来自外观设置）', () => {
    expect(dir).toBeTruthy();
    const layout = parse(
      readFileSync(join(dir!, 'layouts/admin.layout.yaml'), 'utf8'),
    ) as { body?: DslNode };
    const navigation = layout.body?.children?.find(
      (node) => node.type === 'ShellNavigation',
    );
    expect(navigation).toBeTruthy();
    expect(navigation?.props?.brand).toBeTruthy();
  });

  it('admin 布局仍渲染页面出口与菜单数据', () => {
    const layout = parse(
      readFileSync(join(dir!, 'layouts/admin.layout.yaml'), 'utf8'),
    ) as { body?: DslNode };
    const navigation = layout.body?.children?.find(
      (node) => node.type === 'ShellNavigation',
    );
    expect(navigation?.props?.menus).toBeTruthy();
    const content = layout.body?.children?.find((node) => node.type === 'Content');
    expect(content?.children?.some((node) => node.type === 'PageOutlet')).toBe(true);
  });
});
