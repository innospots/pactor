import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('../../src/styles.css', import.meta.url), 'utf8');

describe('Navigation glass 样式', () => {
  it('标准滤镜属性放在前缀声明之后，避免宿主 CSS 编译丢失', () => {
    const property = ['backdrop', 'filter'].join('-');
    const orderedBlur = `-webkit-${property}: blur(12px) saturate(1.4);\n  ${property}: blur(12px) saturate(1.4);`;
    expect(css.split(orderedBlur)).toHaveLength(3);
  });
});
