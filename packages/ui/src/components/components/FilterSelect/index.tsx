"use client";

import { useEffect, useMemo } from "react";

import { Select } from "../Select/index.js";
import type { SelectOption, SelectOptionEntry, SelectOptionGroup } from "../Select/index.js";
import { useFormContext } from "../Form/context.js";
import type { SelectProps } from "../Select/index.js";

/**
 * 列表筛选「全部」哨兵值。
 *
 * 底层 Select 把空串视为「未选择」，无法作为可选项值；列表筛选又需要
 * 「全部 = 空查询参数」的语义，因此在组件内部把 `"" / null / undefined`
 * 选项映射为 `__ALL__`，回调时再还原成 `""` 交给接口层。
 */
export const FILTER_ALL_VALUE = "__ALL__";

function isOptionGroup(option: SelectOptionEntry): option is SelectOptionGroup {
  return Array.isArray((option as SelectOptionGroup).options);
}

function isEmptyFilterValue(value: unknown): boolean {
  return value === "" || value === null || value === undefined;
}

function hasAllOption(options: SelectOptionEntry[]): boolean {
  return options.some((option) =>
    isOptionGroup(option) ? hasAllOption(option.options) : isEmptyFilterValue(option.value),
  );
}

function mapLeafOption(option: SelectOption): SelectOption {
  return isEmptyFilterValue(option.value) ? { ...option, value: FILTER_ALL_VALUE } : option;
}

/** 平铺选项与分组混排时递归映射：分组标题原样保留，组内空值选项同样映射 */
function mapOptions(options: SelectOptionEntry[]): SelectOptionEntry[] {
  return options.map((option) =>
    isOptionGroup(option)
      ? { ...option, options: option.options.map(mapLeafOption) }
      : mapLeafOption(option),
  );
}

export interface FilterSelectProps extends SelectProps {
  /** 选项（含 `"" / null / undefined` 的「全部」项时，表单内自动选中该哨兵值） */
  options?: SelectOptionEntry[];
}

/**
 * 列表筛选用 Select：在标准 `Select` 之上补齐「全部」空值选项的展示与回填。
 *
 * - 选项里的空值（`""` / `null` / `undefined`）在渲染时映射为 `FILTER_ALL_VALUE`；
 * - 表单内初始值为空时自动写入哨兵值，使「全部」正常回显；
 * - `onChange` 永远传出接口语义值（`__ALL__` 还原为 `""`），取消选择同样回到 `""`。
 */
export function FilterSelect({
  options = [],
  name,
  allowClear,
  onChange,
  ...rest
}: FilterSelectProps) {
  const form = useFormContext();
  const mappedOptions = useMemo(() => mapOptions(options), [options]);
  const supportsAll = hasAllOption(options);

  useEffect(() => {
    if (!supportsAll || form?.inForm !== true || typeof name !== "string") {
      return;
    }
    const fieldName = name;
    if (isEmptyFilterValue(form.values[fieldName])) {
      form.setValue(fieldName, FILTER_ALL_VALUE);
    }
  }, [form, name, supportsAll]);

  return (
    <Select
      {...rest}
      name={name}
      options={mappedOptions}
      allowClear={allowClear ?? false}
      onChange={(next) => {
        if (next === undefined || next === null) {
          if (supportsAll && form?.inForm === true && typeof name === "string") {
            form.setValue(name, FILTER_ALL_VALUE);
          }
          onChange?.("");
          return;
        }
        onChange?.(next === FILTER_ALL_VALUE ? "" : next);
      }}
    />
  );
}
