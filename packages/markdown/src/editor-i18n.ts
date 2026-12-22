import type { Translation } from '@mdxeditor/editor';

/** Pactor `t` 函数签名（I18nContext['t']） */
export type TranslateFn = (key: string, params?: Record<string, unknown>) => string;

const NS = 'pactor.markdownEditor';

/** MDXEditor translation key → Pactor 内置词条 key（pactor.markdownEditor.*） */
export const MDX_TRANSLATION_TO_PACTOR: Record<string, string> = {
  'toolbar.undo': `${NS}.toolbar.undo`,
  'toolbar.redo': `${NS}.toolbar.redo`,
  'toolbar.bold': `${NS}.toolbar.bold`,
  'toolbar.removeBold': `${NS}.toolbar.removeBold`,
  'toolbar.italic': `${NS}.toolbar.italic`,
  'toolbar.removeItalic': `${NS}.toolbar.removeItalic`,
  'toolbar.underline': `${NS}.toolbar.underline`,
  'toolbar.removeUnderline': `${NS}.toolbar.removeUnderline`,
  'toolbar.inlineCode': `${NS}.toolbar.inlineCode`,
  'toolbar.removeInlineCode': `${NS}.toolbar.removeInlineCode`,
  'toolbar.bulletedList': `${NS}.toolbar.bulletedList`,
  'toolbar.numberedList': `${NS}.toolbar.numberedList`,
  'toolbar.checkList': `${NS}.toolbar.checkList`,
  'toolbar.link': `${NS}.toolbar.link`,
  'toolbar.table': `${NS}.toolbar.table`,
  'toolbar.thematicBreak': `${NS}.toolbar.thematicBreak`,
  'toolbar.codeBlock': `${NS}.toolbar.codeBlock`,
  'toolbar.blockTypeSelect.placeholder': `${NS}.blockType.placeholder`,
  'toolbar.blockTypeSelect.selectBlockTypeTooltip': `${NS}.blockType.tooltip`,
  'toolbar.blockTypes.paragraph': `${NS}.blockType.paragraph`,
  'toolbar.blockTypes.quote': `${NS}.blockType.quote`,
  'toolbar.blockTypes.heading': `${NS}.blockType.heading`,
};

function interpolateFallback(template: string, interpolations?: Record<string, unknown>): string {
  let value = template;
  for (const [k, v] of Object.entries(interpolations ?? {})) {
    value = value.split(`{{${k}}}`).join(String(v));
  }
  return value;
}

/**
 * 生成传给 MDXEditor `translation` prop 的函数：
 * 已收录的 MDX key 走 Pactor `t`（支持 `{{level}}` / `{{shortcut}}` 插值），
 * 未收录的 key 回退 MDX 默认英文文案并做同样的 `{{param}}` 插值。
 */
export function createMdxTranslation(t: TranslateFn): Translation {
  return (key, defaultValue, interpolations) => {
    const pactorKey = MDX_TRANSLATION_TO_PACTOR[key];
    if (pactorKey) {
      const translated = t(pactorKey, interpolations as Record<string, unknown> | undefined);
      if (translated !== pactorKey) return translated;
    }
    return interpolateFallback(defaultValue, interpolations as Record<string, unknown> | undefined);
  };
}
