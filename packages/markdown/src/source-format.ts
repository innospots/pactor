export type SourceFormatAction =
  | 'bold'
  | 'italic'
  | 'underline'
  | 'strikethrough'
  | 'code'
  | 'link'
  | 'heading'
  | 'paragraph'
  | 'heading1'
  | 'heading2'
  | 'heading3'
  | 'heading4'
  | 'heading5'
  | 'heading6'
  | 'quote'
  | 'bulletList'
  | 'orderedList'
  | 'taskList'
  | 'codeBlock'
  | 'table'
  | 'thematicBreak';

export interface SourceFormatResult {
  value: string;
  selectionStart: number;
  selectionEnd: number;
}

/** 源码插入模板中的本地化文字（链接占位文字与表格表头/单元格） */
export interface SourceTemplateStrings {
  linkText?: string;
  tableHeader1?: string;
  tableHeader2?: string;
  tableCell?: string;
}

const WRAPPERS: Partial<Record<SourceFormatAction, { open: string; close: string }>> = {
  bold: { open: '**', close: '**' },
  italic: { open: '*', close: '*' },
  underline: { open: '<u>', close: '</u>' },
  strikethrough: { open: '~~', close: '~~' },
  code: { open: '`', close: '`' },
};

const LINE_PREFIXES: Partial<Record<SourceFormatAction, string>> = {
  quote: '> ',
  bulletList: '- ',
  taskList: '- [ ] ',
  orderedList: '1. ',
};

const HEADING_ACTION_LEVEL: Partial<Record<SourceFormatAction, number>> = {
  heading: 2,
  heading1: 1,
  heading2: 2,
  heading3: 3,
  heading4: 4,
  heading5: 5,
  heading6: 6,
};

function wrapSelection(
  value: string,
  start: number,
  end: number,
  open: string,
  close: string,
): SourceFormatResult {
  const selected = value.slice(start, end);
  const next = value.slice(0, start) + open + selected + close + value.slice(end);
  const innerStart = start + open.length;
  return { value: next, selectionStart: innerStart, selectionEnd: innerStart + selected.length };
}

/** 对选区覆盖到的每一行做「行首前缀替换」，并同步映射光标位置 */
function replaceLinePrefixes(
  value: string,
  start: number,
  end: number,
  matchOldPrefix: (line: string) => number,
  nextPrefix: (line: string, index: number) => string,
): SourceFormatResult {
  const lineStart = value.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
  const nextNewline = value.indexOf('\n', end);
  const lineEnd = nextNewline === -1 ? value.length : nextNewline;
  const lines = value.slice(lineStart, lineEnd).split('\n');

  const spans: { oldStart: number; newStart: number; oldLen: number; removed: number; added: number }[] = [];
  const nextLines: string[] = [];
  let oldOffset = 0;
  let newOffset = 0;

  lines.forEach((line, index) => {
    const removed = matchOldPrefix(line);
    const prefix = nextPrefix(line, index);
    const text = prefix + line.slice(removed);
    spans.push({ oldStart: oldOffset, newStart: newOffset, oldLen: line.length, removed, added: prefix.length });
    nextLines.push(text);
    oldOffset += line.length + 1;
    newOffset += text.length + 1;
  });

  const mapPosition = (pos: number): number => {
    for (let i = spans.length - 1; i >= 0; i -= 1) {
      const span = spans[i];
      if (pos >= span.oldStart || i === 0) {
        return Math.max(span.newStart, span.newStart + (pos - span.oldStart) - span.removed + span.added);
      }
    }
    return pos;
  };

  const next = value.slice(0, lineStart) + nextLines.join('\n') + value.slice(lineEnd);
  return {
    value: next,
    selectionStart: mapPosition(start),
    selectionEnd: mapPosition(end),
  };
}

function applyLinePrefix(
  value: string,
  start: number,
  end: number,
  prefix: string,
): SourceFormatResult {
  const regex = prefix === '1. ' ? /^(\d+)\. / : null;
  const matchLength = (line: string) => {
    if (regex) return line.match(regex)?.[0].length ?? 0;
    return line.startsWith(prefix) ? prefix.length : 0;
  };
  const allPrefixed = value
    .slice(value.lastIndexOf('\n', Math.max(0, start - 1)) + 1, (value.indexOf('\n', end) === -1 ? value.length : value.indexOf('\n', end)))
    .split('\n')
    .every((line) => matchLength(line) > 0);

  return replaceLinePrefixes(
    value,
    start,
    end,
    matchLength,
    (_line, index) => (allPrefixed ? '' : regex ? `${index + 1}. ` : prefix),
  );
}

function applyHeading(
  value: string,
  start: number,
  end: number,
  level: number,
): SourceFormatResult {
  const targetPrefix = level === 0 ? '' : `${'#'.repeat(level)} `;
  const allTarget = value
    .slice(value.lastIndexOf('\n', Math.max(0, start - 1)) + 1, (value.indexOf('\n', end) === -1 ? value.length : value.indexOf('\n', end)))
    .split('\n')
    .every((line) => (targetPrefix ? line.startsWith(targetPrefix) : !/^#{1,6} /.test(line)));

  return replaceLinePrefixes(
    value,
    start,
    end,
    (line) => line.match(/^#{1,6} /)?.[0].length ?? 0,
    () => (allTarget && level > 0 ? '' : targetPrefix),
  );
}

function ensureBlockBoundaries(
  value: string,
  start: number,
  end: number,
  block: string,
): SourceFormatResult {
  const before = value.slice(0, start);
  const after = value.slice(end);
  const lead = before.length === 0 || before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n';
  const trail = after.length === 0 || after.startsWith('\n\n') ? '' : after.startsWith('\n') ? '\n' : '\n\n';
  const inserted = lead + block + trail;
  const next = before + inserted + after;
  const cursor = start + lead.length + block.length;
  return { value: next, selectionStart: cursor, selectionEnd: cursor };
}

export function applySourceFormat(
  value: string,
  selectionStart: number,
  selectionEnd: number,
  action: SourceFormatAction,
  strings?: SourceTemplateStrings,
): SourceFormatResult {
  const start = Math.max(0, Math.min(selectionStart, value.length));
  const end = Math.max(start, Math.min(selectionEnd, value.length));
  const selected = value.slice(start, end);

  const wrapper = WRAPPERS[action];
  if (wrapper) return wrapSelection(value, start, end, wrapper.open, wrapper.close);

  const headingLevel = HEADING_ACTION_LEVEL[action];
  if (headingLevel !== undefined) return applyHeading(value, start, end, headingLevel);
  if (action === 'paragraph') return applyHeading(value, start, end, 0);

  const linePrefix = LINE_PREFIXES[action];
  if (linePrefix) return applyLinePrefix(value, start, end, linePrefix);

  switch (action) {
    case 'link': {
      const text = selected || strings?.linkText || '链接文字';
      const url = 'https://example.com';
      const snippet = `[${text}](${url})`;
      const next = value.slice(0, start) + snippet + value.slice(end);
      const urlStart = start + text.length + 3;
      return { value: next, selectionStart: urlStart, selectionEnd: urlStart + url.length };
    }
    case 'codeBlock': {
      const fence = '```';
      const block = selected ? `${fence}\n${selected}\n${fence}` : `${fence}\n\n${fence}`;
      const result = ensureBlockBoundaries(value, start, end, block);
      if (selected) return result;
      const cursor = result.selectionStart - fence.length - 1;
      return { ...result, selectionStart: cursor, selectionEnd: cursor };
    }
    case 'table':
      return ensureBlockBoundaries(
        value,
        start,
        end,
        `| ${strings?.tableHeader1 || '列 1'} | ${strings?.tableHeader2 || '列 2'} |\n| --- | --- |\n| ${strings?.tableCell || '内容'} | ${strings?.tableCell || '内容'} |`,
      );
    case 'thematicBreak':
      return ensureBlockBoundaries(value, start, end, '---');
    default:
      return { value, selectionStart: start, selectionEnd: end };
  }
}

/**
 * 构造源码模式下的工具栏按钮匹配器：按当前 `toolbarT`（MDX translation）解析出的
 * 本地化标题（含 Bold/Remove bold 等开关态标题）匹配按钮 aria-label，同时保留默认
 * 英文标题兜底，支持任意 locale 及自定义词条。
 */
export function buildToolbarLabelMatcher(
  toolbarT: (key: string, defaultValue: string) => string,
): (ariaLabel: string | null) => SourceFormatAction | 'undo' | 'redo' | null {
  const exact: Record<string, SourceFormatAction> = {
    Bold: 'bold',
    'Remove bold': 'bold',
    Italic: 'italic',
    'Remove italic': 'italic',
    Underline: 'underline',
    'Remove underline': 'underline',
    'Inline code format': 'code',
    'Remove code format': 'code',
  };
  const add = (key: string, defaultValue: string, action: SourceFormatAction) => {
    const label = toolbarT(key, defaultValue);
    if (label) exact[label] = action;
  };
  const groups: [string, string, string, string, SourceFormatAction][] = [
    ['toolbar.bold', 'Bold', 'toolbar.removeBold', 'Remove bold', 'bold'],
    ['toolbar.italic', 'Italic', 'toolbar.removeItalic', 'Remove italic', 'italic'],
    ['toolbar.underline', 'Underline', 'toolbar.removeUnderline', 'Remove underline', 'underline'],
    ['toolbar.inlineCode', 'Inline code format', 'toolbar.removeInlineCode', 'Remove code format', 'code'],
  ];
  for (const [onKey, onLabel, offKey, offLabel, action] of groups) {
    add(onKey, onLabel, action);
    add(offKey, offLabel, action);
  }
  exact['Strikethrough'] = 'strikethrough';
  exact['Remove strikethrough'] = 'strikethrough';
  const single: Record<string, SourceFormatAction> = {
    'Bulleted list': 'bulletList',
    'Numbered list': 'orderedList',
    'Check list': 'taskList',
    'Create link': 'link',
    'Insert Table': 'table',
    'Insert thematic break': 'thematicBreak',
    'Insert Code Block': 'codeBlock',
  };
  Object.assign(exact, single);
  add('toolbar.bulletedList', 'Bulleted list', 'bulletList');
  add('toolbar.numberedList', 'Numbered list', 'orderedList');
  add('toolbar.checkList', 'Check list', 'taskList');
  add('toolbar.link', 'Create link', 'link');
  add('toolbar.table', 'Insert Table', 'table');
  add('toolbar.thematicBreak', 'Insert thematic break', 'thematicBreak');
  add('toolbar.codeBlock', 'Insert Code Block', 'codeBlock');

  const prefixOf = (template: string, fallback: string) =>
    (template || fallback).split('{{')[0] || fallback;
  const undoPrefixes = uniqueStrings([
    prefixOf(toolbarT('toolbar.undo', 'Undo {{shortcut}}'), 'Undo '),
    'Undo ',
  ]);
  const redoPrefixes = uniqueStrings([
    prefixOf(toolbarT('toolbar.redo', 'Redo {{shortcut}}'), 'Redo '),
    'Redo ',
  ]);

  return (ariaLabel: string | null) => {
    if (!ariaLabel) return null;
    if (exact[ariaLabel]) return exact[ariaLabel];
    if (undoPrefixes.some((prefix) => prefix && ariaLabel.startsWith(prefix))) return 'undo';
    if (redoPrefixes.some((prefix) => prefix && ariaLabel.startsWith(prefix))) return 'redo';
    return null;
  };
}

function uniqueStrings(items: string[]): string[] {
  return Array.from(new Set(items.filter(Boolean)));
}

/** 源码模式 Block type 下拉项 value → 源码动作（非本组件选项返回 null） */
export function sourceBlockTypeAction(value: string): SourceFormatAction | null {
  if (value === 'paragraph') return 'paragraph';
  if (value === 'quote') return 'quote';
  const headingMatch = /^h([1-6])$/.exec(value);
  if (headingMatch) return `heading${headingMatch[1]}` as SourceFormatAction;
  return null;
}
