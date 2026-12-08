"use client";

import { useI18n } from '@pactor-app/runtime';
import { useMemo, useState, type FormEvent } from 'react';

import { cn } from '../../lib/utils.js';

/** 字典项：编码 + 显示名称 */
export interface DictionaryItem {
  itemValue: string;
  itemName: string;
}

/** 字典类型（组件数据契约；字段名与宿主字典接口保持一致） */
export interface DictionaryValue {
  id: string;
  code: string;
  name: string;
  status: string;
  items: DictionaryItem[];
}

export type DictionaryEditorMode = 'view' | 'edit' | 'create';

export interface DictionaryStatusOption {
  value: string;
  label: string;
}

/** 文案覆盖：缺省取运行时内置文案（pactor.dictionaryEditor.*） */
export interface DictionaryEditorLabels {
  basic: string;
  name: string;
  code: string;
  codeTitle: string;
  status: string;
  items: string;
  addItem: string;
  itemValue: string;
  itemName: string;
  /** 支持 {{index}} 占位（从 1 开始） */
  itemValueAria: string;
  /** 支持 {{index}} 占位（从 1 开始） */
  itemNameAria: string;
  emptyItems: string;
  save: string;
  saving: string;
  saveError: string;
  deleteItem: string;
  missingEndpoint: string;
  statusEnabled: string;
  statusDisabled: string;
}

export interface DictionaryEditorProps {
  mode?: DictionaryEditorMode;
  value?: DictionaryValue;
  /**
   * 保存端点。打包为 Shell 模块时，装配会按模块 `apiPrefixes`
   * 把 `/api/<module-prefix>/...` 改写成 `/api/modules/<id>/...`。
   * 与 `onSave` 二选一，`onSave` 优先。
   */
  endpoint?: string;
  /** 自定义保存实现（React 复用场景）；reject 表示失败 */
  onSave?: (
    draft: DictionaryValue,
    mode: DictionaryEditorMode,
  ) => Promise<void> | void;
  /** 保存成功（DSL events.onSaved） */
  onSaved?: (draft: DictionaryValue) => void;
  /** 保存失败（默认同时内联展示错误文案） */
  onError?: (error: unknown) => void;
  /** 状态选项，缺省启用 / 禁用 */
  statusOptions?: DictionaryStatusOption[];
  /** 新建时的初始值（`status` 缺省取 `defaultStatus`） */
  initialValue?: Partial<DictionaryValue>;
  /** 新建时的缺省状态，缺省 ENABLED */
  defaultStatus?: string;
  /** 类型编码校验正则（HTML pattern），缺省字母开头 + 字母/数字/下划线 */
  codePattern?: string;
  /** 类型名称最大长度，缺省 80 */
  nameMaxLength?: number;
  /** 是否允许修改类型编码，缺省仅 create 可改 */
  codeEditable?: boolean;
  /** 保存请求方法，缺省 POST */
  method?: string;
  /** 附加请求头（content-type 由组件补齐） */
  headers?: Record<string, string>;
  labels?: Partial<DictionaryEditorLabels>;
  className?: string;
}

/** 组件缺省值：调用方按需覆盖 */
export const DICTIONARY_EDITOR_DEFAULTS = {
  codePattern: '[A-Za-z][A-Za-z0-9_]*',
  nameMaxLength: 80,
  defaultStatus: 'ENABLED',
  method: 'POST',
} as const;

const FIELD_CLASS = cn(
  'h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm text-foreground',
  'outline-none transition-colors placeholder:text-muted-foreground',
  'focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30',
  'read-only:cursor-not-allowed read-only:bg-muted/40',
  'disabled:cursor-not-allowed disabled:opacity-60',
);

const SECONDARY_BUTTON_CLASS = cn(
  'h-8 shrink-0 rounded-md border border-border px-3 text-xs text-foreground',
  'transition-colors hover:bg-muted/60',
);

const PRIMARY_BUTTON_CLASS = cn(
  'h-9 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground',
  'transition-opacity hover:opacity-90 disabled:opacity-60',
);

/** 新建草稿：`value` 存在时深拷贝，否则按初始值 + 缺省状态构造 */
function createDraft(
  value: DictionaryValue | undefined,
  initialValue: Partial<DictionaryValue> | undefined,
  defaultStatus: string,
): DictionaryValue {
  if (value) {
    return { ...value, items: (value.items ?? []).map((item) => ({ ...item })) };
  }
  return {
    id: '',
    code: '',
    name: '',
    status: defaultStatus,
    ...initialValue,
    items: (initialValue?.items ?? []).map((item) => ({ ...item })),
  };
}

/** 读取响应体：空体返回 null，非 JSON 原样返回文本 */
async function readPayload(response: Response): Promise<unknown> {
  const text = await response.text();
  if (text.length === 0) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** 从响应体提取错误文案：支持 { error } / { message } / 纯文本 */
function extractError(payload: unknown): string | undefined {
  if (typeof payload === 'string') {
    const text = payload.trim();
    return text.length > 0 ? text : undefined;
  }
  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>;
    for (const key of ['error', 'message']) {
      const value = record[key];
      if (typeof value === 'string' && value.trim().length > 0) {
        return value.trim();
      }
    }
  }
  return undefined;
}

function formatIndex(template: string, index: number): string {
  return template.split('{{index}}').join(String(index));
}

function buildDefaultLabels(t: ReturnType<typeof useI18n>['t']): DictionaryEditorLabels {
  return {
    basic: t('pactor.dictionaryEditor.basic'),
    name: t('pactor.dictionaryEditor.name'),
    code: t('pactor.dictionaryEditor.code'),
    codeTitle: t('pactor.dictionaryEditor.codeTitle'),
    status: t('pactor.dictionaryEditor.status'),
    items: t('pactor.dictionaryEditor.items'),
    addItem: t('pactor.dictionaryEditor.addItem'),
    itemValue: t('pactor.dictionaryEditor.itemValue'),
    itemName: t('pactor.dictionaryEditor.itemName'),
    itemValueAria: t('pactor.dictionaryEditor.itemValueAria', { index: '{{index}}' }),
    itemNameAria: t('pactor.dictionaryEditor.itemNameAria', { index: '{{index}}' }),
    emptyItems: t('pactor.dictionaryEditor.emptyItems'),
    save: t('pactor.dictionaryEditor.save'),
    saving: t('pactor.dictionaryEditor.saving'),
    saveError: t('pactor.dictionaryEditor.saveError'),
    deleteItem: t('pactor.dictionaryEditor.deleteItem'),
    missingEndpoint: t('pactor.dictionaryEditor.missingEndpoint'),
    statusEnabled: t('pactor.dictionaryEditor.statusEnabled'),
    statusDisabled: t('pactor.dictionaryEditor.statusDisabled'),
  };
}

/**
 * 字典类型编辑表单（通用区块组件）。
 *
 * 只负责「表单交互 + 保存编排」，业务差异全部经 props 注入：
 * - 保存端点 / 方法 / 请求头，或自定义 `onSave`；
 * - 状态枚举与文案、编码正则、名称长度、缺省状态；
 * - 只读与编码编辑权限（`mode` + `codeEditable`）；
 * - 文案表（缺省 pactor.dictionaryEditor.*，可整体或局部覆盖）。
 */
export function DictionaryEditor({
  mode = 'create',
  value,
  endpoint,
  onSave,
  onSaved,
  onError,
  statusOptions,
  initialValue,
  defaultStatus = DICTIONARY_EDITOR_DEFAULTS.defaultStatus,
  codePattern = DICTIONARY_EDITOR_DEFAULTS.codePattern,
  nameMaxLength = DICTIONARY_EDITOR_DEFAULTS.nameMaxLength,
  codeEditable,
  method = DICTIONARY_EDITOR_DEFAULTS.method,
  headers,
  labels: labelsProp,
  className,
}: DictionaryEditorProps) {
  const { t } = useI18n();
  const labels = useMemo<DictionaryEditorLabels>(
    () => ({ ...buildDefaultLabels(t), ...labelsProp }),
    [t, labelsProp],
  );

  const [draft, setDraft] = useState<DictionaryValue>(() =>
    createDraft(value, initialValue, defaultStatus),
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const readOnly = mode === 'view';
  const canEditCode = codeEditable ?? mode === 'create';
  const canEditItems = !readOnly;

  const options = useMemo<DictionaryStatusOption[]>(() => {
    const base: DictionaryStatusOption[] = statusOptions ?? [
      { value: 'ENABLED', label: labels.statusEnabled },
      { value: 'DISABLED', label: labels.statusDisabled },
    ];
    if (draft.status && !base.some((option) => option.value === draft.status)) {
      return [...base, { value: draft.status, label: draft.status }];
    }
    return base;
  }, [statusOptions, draft.status, labels.statusEnabled, labels.statusDisabled]);

  function patchDraft(patch: Partial<DictionaryValue>) {
    setDraft((current) => ({ ...current, ...patch }));
  }

  function updateItem(index: number, field: keyof DictionaryItem, next: string) {
    setDraft((current) => ({
      ...current,
      items: current.items.map((item, i) =>
        i === index ? { ...item, [field]: next } : item,
      ),
    }));
  }

  function addItem() {
    setDraft((current) => ({
      ...current,
      items: [...current.items, { itemValue: '', itemName: '' }],
    }));
  }

  function removeItem(index: number) {
    setDraft((current) => ({
      ...current,
      items: current.items.filter((_, i) => i !== index),
    }));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (saving || readOnly) return;
    setSaving(true);
    setError(null);
    try {
      const snapshot: DictionaryValue = {
        ...draft,
        items: draft.items.map((item) => ({ ...item })),
      };
      if (onSave) {
        await onSave(snapshot, mode);
      } else if (endpoint) {
        const response = await fetch(endpoint, {
          method,
          headers: { 'content-type': 'application/json', ...headers },
          body: JSON.stringify(snapshot),
        });
        const payload = await readPayload(response);
        if (!response.ok) {
          throw new Error(extractError(payload) ?? '');
        }
      } else {
        throw new Error(labels.missingEndpoint);
      }
      onSaved?.(snapshot);
    } catch (cause) {
      const message =
        cause instanceof Error && cause.message.trim().length > 0
          ? cause.message
          : labels.saveError;
      setError(message);
      onError?.(cause);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className={cn('flex flex-col gap-4', className)} onSubmit={submit}>
      <h3 className="text-sm font-semibold text-foreground">{labels.basic}</h3>
      <label className="flex flex-col gap-1.5 text-sm font-medium text-foreground">
        {labels.name}
        <input
          className={FIELD_CLASS}
          required
          maxLength={nameMaxLength}
          readOnly={readOnly}
          value={draft.name}
          onChange={(event) => patchDraft({ name: event.target.value })}
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium text-foreground">
        {labels.code}
        <input
          className={FIELD_CLASS}
          required
          pattern={codePattern}
          title={labels.codeTitle}
          readOnly={readOnly || !canEditCode}
          value={draft.code}
          onChange={(event) => patchDraft({ code: event.target.value })}
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium text-foreground">
        {labels.status}
        <select
          className={FIELD_CLASS}
          disabled={readOnly}
          value={draft.status}
          onChange={(event) => patchDraft({ status: event.target.value })}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>

      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-foreground">{labels.items}</h3>
        {canEditItems ? (
          <button type="button" className={SECONDARY_BUTTON_CLASS} onClick={addItem}>
            {labels.addItem}
          </button>
        ) : null}
      </div>

      {draft.items.map((item, index) => (
        <div
          className="grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-center"
          key={index}
        >
          <input
            className={FIELD_CLASS}
            required
            readOnly={readOnly}
            aria-label={formatIndex(labels.itemValueAria, index + 1)}
            placeholder={labels.itemValue}
            value={item.itemValue}
            onChange={(event) => updateItem(index, 'itemValue', event.target.value)}
          />
          <input
            className={FIELD_CLASS}
            required
            readOnly={readOnly}
            aria-label={formatIndex(labels.itemNameAria, index + 1)}
            placeholder={labels.itemName}
            value={item.itemName}
            onChange={(event) => updateItem(index, 'itemName', event.target.value)}
          />
          {canEditItems ? (
            <button
              type="button"
              className={SECONDARY_BUTTON_CLASS}
              onClick={() => removeItem(index)}
            >
              {labels.deleteItem}
            </button>
          ) : null}
        </div>
      ))}

      {!draft.items.length ? (
        <p className="text-sm text-muted-foreground">{labels.emptyItems}</p>
      ) : null}

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      {!readOnly ? (
        <div className="flex justify-end gap-2">
          <button className={PRIMARY_BUTTON_CLASS} disabled={saving}>
            {saving ? labels.saving : labels.save}
          </button>
        </div>
      ) : null}
    </form>
  );
}
