import type {
  NavigationAction,
  NavigationConfig,
  NormalizedNavigationConfig,
  NavigationSize,
} from '@pactor-app/ui/ui';

import type { NavigationVisibility } from '../../visibility.js';

export type NavigationTab = 'layout' | 'style' | 'regions';

export interface NavigationDraftApi {
  config: NavigationConfig;
  resolved: NormalizedNavigationConfig;
  visibility: NavigationVisibility;
  update: (path: readonly (string | number)[], value: unknown) => void;
  availableActions?: Record<string, NavigationAction>;
  userMenu?: { enabled: boolean; onChange: (enabled: boolean) => void };
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** 不可变深写：返回新对象，未命中的中间层补空对象。 */
export function setIn(
  source: unknown,
  path: readonly (string | number)[],
  value: unknown,
): unknown {
  if (path.length === 0) return value;
  const [head, ...rest] = path;
  if (head === undefined) return source;

  if (typeof head === 'number') {
    const list = Array.isArray(source) ? [...source] : [];
    list[head] = setIn(list[head], rest, value);
    return list;
  }

  const record = isRecord(source) ? { ...source } : {};
  record[head] = setIn(record[head], rest, value);
  return record;
}

export const SIZE_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: 'xs', label: 'XS' },
  { value: 'sm', label: 'SM' },
  { value: 'md', label: 'MD' },
  { value: 'lg', label: 'LG' },
  { value: 'xl', label: 'XL' },
];

export const FOLLOW_SIZE_OPTIONS = [{ value: '', label: '跟随' }, ...SIZE_OPTIONS];

export function sizeValue(size: NavigationSize | undefined): string {
  return size ?? '';
}

export function parseSize(value: string): NavigationSize | undefined {
  return value ? (value as NavigationSize) : undefined;
}
