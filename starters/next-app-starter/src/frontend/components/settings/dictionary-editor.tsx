"use client";

import { useMemo, useState, type FormEvent } from "react";

import { useHostI18n } from "../../i18n/messages";

/** 字典项：编码 + 显示名称 */
export interface DictionaryItem {
  itemValue: string;
  itemName: string;
}

/** 字典类型（组件数据契约，与 general-app 后端保持一致） */
export interface DictionaryValue {
  id: string;
  code: string;
  name: string;
  status: string;
  items: DictionaryItem[];
}

export type DictionaryEditorMode = "view" | "edit" | "create";

export interface DictionaryStatusOption {
  value: string;
  label: string;
}

/** 文案覆盖：缺省取模块语言包（dictionary.* / common.*） */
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
}

export interface DictionaryEditorProps {
  mode?: DictionaryEditorMode;
  value?: DictionaryValue;
  /**
   * 保存端点（模块逻辑路径，如 `/api/general-app/dictionaries`）。
   * 打包为 Shell 模块时，装配会按 `apiPrefixes` 把它改写成
   * `/api/modules/<moduleId>/general-app/...`；与 `onSave` 二选一，`onSave` 优先。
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

/** 组件缺省值：调用方只需按需覆盖 */
export const DICTIONARY_EDITOR_DEFAULTS = {
  codePattern: "[A-Za-z][A-Za-z0-9_]*",
  nameMaxLength: 80,
  defaultStatus: "ENABLED",
  method: "POST",
} as const;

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
    id: "",
    code: "",
    name: "",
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
  if (typeof payload === "string") {
    const text = payload.trim();
    return text.length > 0 ? text : undefined;
  }
  if (payload && typeof payload === "object") {
    const record = payload as Record<string, unknown>;
    for (const key of ["error", "message"]) {
      const value = record[key];
      if (typeof value === "string" && value.trim().length > 0) {
        return value.trim();
      }
    }
  }
  return undefined;
}

function formatIndex(template: string, index: number): string {
  return template.replaceAll("{{index}}", String(index));
}

/**
 * 字典编辑表单（模块内沉淀组件）。
 *
 * 只负责「表单交互 + 保存编排」，所有业务差异经 props 注入：
 * - 保存端点 / 方法 / 请求头，或自定义 `onSave`；
 * - 状态枚举与文案、编码校验正则、名称长度、缺省状态；
 * - 只读与编辑权限（`mode` + `codeEditable`）；
 * - 文案表（缺省使用模块语言包，可整体或局部覆盖）。
 *
 * 用法：
 * - DSL：`type: DictionaryEditor`，`props: { mode, value, endpoint }`；
 * - React：直接传 `value` + `onSave` / `onSaved`。
 */
export function DictionaryEditor({
  mode = "create",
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
  const { t } = useHostI18n();
  const labels: DictionaryEditorLabels = {
    basic: t("dictionary.form.basic"),
    name: t("dictionary.form.name"),
    code: t("dictionary.form.code"),
    codeTitle: t("dictionary.form.codeTitle"),
    status: t("dictionary.form.status"),
    items: t("dictionary.form.items"),
    addItem: t("dictionary.form.addItem"),
    itemValue: t("dictionary.form.itemValue"),
    itemName: t("dictionary.form.itemName"),
    itemValueAria: t("dictionary.form.itemValueAria", { index: "{{index}}" }),
    itemNameAria: t("dictionary.form.itemNameAria", { index: "{{index}}" }),
    emptyItems: t("dictionary.form.emptyItems"),
    save: t("dictionary.form.saveAll"),
    saving: t("common.saving"),
    saveError: t("dictionary.saveError"),
    deleteItem: t("common.delete"),
    missingEndpoint: t("dictionary.form.missingEndpoint"),
    ...labelsProp,
  };

  const [draft, setDraft] = useState<DictionaryValue>(() =>
    createDraft(value, initialValue, defaultStatus),
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const readOnly = mode === "view";
  const canEditCode = codeEditable ?? mode === "create";
  const canEditItems = !readOnly;

  const options = useMemo<DictionaryStatusOption[]>(() => {
    const base: DictionaryStatusOption[] = statusOptions ?? [
      { value: "ENABLED", label: t("dictionary.enabled") },
      { value: "DISABLED", label: t("dictionary.disabled") },
    ];
    if (draft.status && !base.some((option) => option.value === draft.status)) {
      return [...base, { value: draft.status, label: draft.status }];
    }
    return base;
  }, [statusOptions, draft.status, t]);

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
      items: [...current.items, { itemValue: "", itemName: "" }],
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
          headers: { "content-type": "application/json", ...headers },
          body: JSON.stringify(snapshot),
        });
        const payload = await readPayload(response);
        if (!response.ok) {
          throw new Error(extractError(payload) ?? "");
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
    <form
      className={["dictionary-editor", className].filter(Boolean).join(" ")}
      onSubmit={submit}
    >
      <h3>{labels.basic}</h3>
      <label>
        {labels.name}
        <input
          required
          maxLength={nameMaxLength}
          readOnly={readOnly}
          value={draft.name}
          onChange={(event) => patchDraft({ name: event.target.value })}
        />
      </label>
      <label>
        {labels.code}
        <input
          required
          pattern={codePattern}
          title={labels.codeTitle}
          readOnly={readOnly || !canEditCode}
          value={draft.code}
          onChange={(event) => patchDraft({ code: event.target.value })}
        />
      </label>
      <label>
        {labels.status}
        <select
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

      <div className="dictionary-items-head">
        <h3>{labels.items}</h3>
        {canEditItems ? (
          <button type="button" className="doc-button" onClick={addItem}>
            {labels.addItem}
          </button>
        ) : null}
      </div>

      {draft.items.map((item, index) => (
        <div className="dictionary-item" key={index}>
          <input
            required
            readOnly={readOnly}
            aria-label={formatIndex(labels.itemValueAria, index + 1)}
            placeholder={labels.itemValue}
            value={item.itemValue}
            onChange={(event) => updateItem(index, "itemValue", event.target.value)}
          />
          <input
            required
            readOnly={readOnly}
            aria-label={formatIndex(labels.itemNameAria, index + 1)}
            placeholder={labels.itemName}
            value={item.itemName}
            onChange={(event) => updateItem(index, "itemName", event.target.value)}
          />
          {canEditItems ? (
            <button
              type="button"
              className="doc-button"
              onClick={() => removeItem(index)}
            >
              {labels.deleteItem}
            </button>
          ) : null}
        </div>
      ))}

      {!draft.items.length ? (
        <p className="dictionary-empty">{labels.emptyItems}</p>
      ) : null}

      {error ? (
        <p className="kb-error" role="alert">
          {error}
        </p>
      ) : null}

      {!readOnly ? (
        <div className="doc-dialog-actions">
          <button className="doc-button primary" disabled={saving}>
            {saving ? labels.saving : labels.save}
          </button>
        </div>
      ) : null}
    </form>
  );
}
