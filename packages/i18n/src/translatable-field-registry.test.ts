import { describe, expect, it } from 'vitest';

import { I18nError } from './errors.js';
import {
  createDefaultTranslatableFieldRegistry,
  TranslatableFieldRegistry,
} from './translatable-field-registry.js';

describe('TranslatableFieldRegistry 注册与匹配', () => {
  it('内置注册表覆盖页面标准头部（PageHeader）标题与说明', () => {
    const registry = createDefaultTranslatableFieldRegistry();
    expect(registry.isTranslatable('PageHeader', 'props.title')).toBe(true);
    expect(registry.isTranslatable('PageHeader', 'props.description')).toBe(true);
    expect(registry.isTranslatable('PageHeader', 'props.className')).toBe(false);
  });

  it('内置注册表覆盖列表筛选 Select（FilterSelect）的文案字段', () => {
    const registry = createDefaultTranslatableFieldRegistry();
    expect(registry.isTranslatable('FilterSelect', 'props.placeholder')).toBe(true);
    expect(registry.isTranslatable('FilterSelect', 'props.options[*].label')).toBe(true);
    expect(registry.isTranslatable('FilterSelect', 'props.options[*].value')).toBe(false);
  });

  it('内置注册表覆盖导航组件（Navigation）品牌与两级菜单文案', () => {
    const registry = createDefaultTranslatableFieldRegistry();
    for (const path of [
      'props.brand.title',
      'props.items[*].label',
      'props.items[*].shortLabel',
      'props.items[*].children[*].label',
      'props.items[*].children[*].shortLabel',
      'props.userMenu.items[*].label',
    ]) {
      expect(registry.isTranslatable('Navigation', path)).toBe(true);
    }
    expect(registry.isTranslatable('Navigation', 'props.items[*].route')).toBe(false);
  });

  it('注册普通字段与数组通配字段', () => {
    const registry = new TranslatableFieldRegistry();
    registry.register('Card', ['props.title', 'props.items[*].label']);
    expect(registry.isTranslatable('Card', 'props.title')).toBe(true);
    expect(registry.isTranslatable('Card', 'props.items[*].label')).toBe(true);
    expect(registry.isTranslatable('Card', 'props.items[*].value')).toBe(false);
    expect(registry.isTranslatable('Card', 'props.name')).toBe(false);
  });

  it('重复注册同一 type 累积合并', () => {
    const registry = new TranslatableFieldRegistry();
    registry.register('Card', 'props.title');
    registry.register('Card', ['props.subtitle']);
    expect(registry.isTranslatable('Card', 'props.title')).toBe(true);
    expect(registry.isTranslatable('Card', 'props.subtitle')).toBe(true);
    expect(registry.registeredComponents()).toEqual(['Card']);
  });

  it('未注册 type / undefined type 一律不匹配', () => {
    const registry = new TranslatableFieldRegistry();
    registry.register('Card', 'props.title');
    expect(registry.isTranslatable('Other', 'props.title')).toBe(false);
    expect(registry.isTranslatable(undefined, 'props.title')).toBe(false);
  });

  it('注册动作字段', () => {
    const registry = new TranslatableFieldRegistry();
    registry.registerAction('notify', ['params.text', 'params.list[*].label']);
    expect(registry.isTranslatableActionField('notify', 'params.text')).toBe(true);
    expect(registry.isTranslatableActionField('notify', 'params.list[*].label')).toBe(true);
    expect(registry.isTranslatableActionField('notify', 'params.url')).toBe(false);
    expect(registry.isTranslatableActionField('other', 'params.text')).toBe(false);
    expect(registry.registeredActions()).toEqual(['notify']);
  });

  it('组件字段路径必须以 props. 开头', () => {
    const registry = new TranslatableFieldRegistry();
    for (const bad of ['text', 'params.text', '', 'props', '.props.text']) {
      expect(() => registry.register('Card', bad)).toThrowError(
        expect.objectContaining({ code: 'INVALID_FIELD_PATH' }),
      );
    }
  });

  it('动作字段路径必须以 params. 开头', () => {
    const registry = new TranslatableFieldRegistry();
    expect(() => registry.registerAction('notify', 'props.text')).toThrowError(
      expect.objectContaining({ code: 'INVALID_FIELD_PATH' }),
    );
  });

  it('非法段（空段、孤立方括号、多个通配后缀）被拒绝', () => {
    const registry = new TranslatableFieldRegistry();
    for (const bad of ['props..text', 'props.columns[*][*].title', 'props.[*].title', 'props.a[*extra].b']) {
      expect(() => registry.register('Card', bad)).toThrowError(
        expect.objectContaining({ code: 'INVALID_FIELD_PATH' }),
      );
    }
  });

  it('组件 type / 动作名必须为非空字符串', () => {
    const registry = new TranslatableFieldRegistry();
    expect(() => registry.register('', 'props.text')).toThrowError(I18nError);
    expect(() => registry.registerAction('', 'params.text')).toThrowError(I18nError);
  });
});

describe('内置注册表（设计 4.4 常用展示字段）', () => {
  const registry = createDefaultTranslatableFieldRegistry();

  it('Button/Text/Input 常用字段', () => {
    expect(registry.isTranslatable('Button', 'props.text')).toBe(true);
    expect(registry.isTranslatable('Button', 'props.ariaLabel')).toBe(true);
    expect(registry.isTranslatable('Text', 'props.text')).toBe(true);
    expect(registry.isTranslatable('Input', 'props.label')).toBe(true);
    expect(registry.isTranslatable('Input', 'props.placeholder')).toBe(true);
    expect(registry.isTranslatable('Input', 'props.description')).toBe(true);
    expect(registry.isTranslatable('SearchInput', 'props.placeholder')).toBe(true);
    expect(registry.isTranslatable('SearchInput', 'props.buttonText')).toBe(true);
  });

  it('Login 品牌区、标题与账号提示', () => {
    expect(registry.isTranslatable('Login', 'props.brand.title')).toBe(true);
    expect(registry.isTranslatable('Login', 'props.brand.description')).toBe(true);
    expect(registry.isTranslatable('Login', 'props.title')).toBe(true);
    expect(registry.isTranslatable('Login', 'props.subtitle')).toBe(true);
    expect(registry.isTranslatable('Login', 'props.submitText')).toBe(true);
  });

  it('Table 列与 Select 选项', () => {
    expect(registry.isTranslatable('Table', 'props.columns[*].title')).toBe(true);
    expect(registry.isTranslatable('Table', 'props.columns[*].dataIndex')).toBe(false);
    expect(registry.isTranslatable('Select', 'props.options[*].label')).toBe(true);
    expect(registry.isTranslatable('Select', 'props.options[*].value')).toBe(false);
  });

  it('内置动作：message / confirm', () => {
    expect(registry.isTranslatableActionField('message', 'params.text')).toBe(true);
    expect(registry.isTranslatableActionField('confirm', 'params.title')).toBe(true);
    expect(registry.isTranslatableActionField('confirm', 'params.content')).toBe(true);
    expect(registry.isTranslatableActionField('confirm', 'params.onOk')).toBe(false);
  });

  it('Badge 文案', () => {
    expect(registry.isTranslatable('Badge', 'props.text')).toBe(true);
    expect(registry.isTranslatable('Badge', 'props.variant')).toBe(false);
  });

  it('Empty 空态标题与说明', () => {
    expect(registry.isTranslatable('Empty', 'props.title')).toBe(true);
    expect(registry.isTranslatable('Empty', 'props.description')).toBe(true);
    expect(registry.isTranslatable('Empty', 'props.className')).toBe(false);
  });

  it('不可翻译字段不注册（name/value/variant/className）', () => {
    for (const field of ['props.name', 'props.value', 'props.variant', 'props.className']) {
      expect(registry.isTranslatable('Button', field)).toBe(false);
      expect(registry.isTranslatable('Input', field)).toBe(false);
    }
  });
});
