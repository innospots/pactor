"use client";

import { useI18n } from '@pactor-app/runtime';
import { resolveI18nText } from '@pactor-app/ui/components';
import { useMemo, type ReactNode } from 'react';

import { cn } from '../../lib/utils.js';

type I18nValue = string | Record<string, string> | null | undefined;

/** catalog 中的授权项（页面 / 操作） */
export interface CatalogGrantItem {
  resourceKey?: string | null;
  grantName?: string | null;
  displayName?: I18nValue;
  description?: I18nValue;
}

/** catalog 中的授权分组 */
export interface CatalogGrantGroup {
  group?: string | null;
  displayName?: I18nValue;
  resourceKey?: string | null;
  items?: CatalogGrantItem[] | null;
}

/** catalog 节点（`catalog/tree` 结构；仅在 MODULE 节点上带 `grants`） */
export interface CatalogNode {
  resourceKey?: string | null;
  resourceType?: string | null;
  entryPageKey?: string | null;
  displayName?: I18nValue;
  children?: CatalogNode[] | null;
  grants?: {
    viewGroups?: CatalogGrantGroup[] | null;
    operationGroups?: CatalogGrantGroup[] | null;
  } | null;
}

/** 一条已授权记录 */
export interface PermissionGrant {
  resourceKey?: string | null;
  constraintDefinition?: string | null;
}

export interface PermissionGrantPanelProps {
  /** catalog 树（数组 / `{ children }` / `{ data }` 均可） */
  catalog?: unknown;
  /** 左侧选中的资源键（页面或模块） */
  selectedResourceKey?: string;
  /** 已保存的授权 */
  grants?: unknown;
  /** 编辑中的授权（优先于 grants，用于未保存态回显） */
  draftGrants?: unknown;
  className?: string;
  onChange?: (event: { grants: PermissionGrant[]; dirty: boolean }) => void;
}

function normalizeCatalogSource(raw: unknown): CatalogNode[] {
  if (Array.isArray(raw)) {
    return raw as CatalogNode[];
  }
  if (typeof raw === 'object' && raw !== null) {
    const record = raw as Record<string, unknown>;
    if (Array.isArray(record.children)) {
      return record.children as CatalogNode[];
    }
    if (Array.isArray(record.data)) {
      return record.data as CatalogNode[];
    }
  }
  return [];
}

function normalizeGrants(raw: unknown): PermissionGrant[] {
  if (Array.isArray(raw)) {
    return raw.filter(
      (item): item is PermissionGrant => typeof item === 'object' && item !== null,
    );
  }
  if (typeof raw === 'object' && raw !== null) {
    const grants = (raw as Record<string, unknown>).grants;
    if (Array.isArray(grants)) {
      return grants.filter(
        (item): item is PermissionGrant => typeof item === 'object' && item !== null,
      );
    }
  }
  return [];
}

function grantKey(
  item: CatalogGrantItem | PermissionGrant | CatalogGrantGroup | null | undefined,
): string {
  return item?.resourceKey?.trim() ?? '';
}

/** 勾选/取消单条授权（保持顺序，重复键不追加） */
export function updateGrantSelection(
  grants: PermissionGrant[],
  key: string,
  checked: boolean,
): PermissionGrant[] {
  if (!checked) return grants.filter((item) => grantKey(item) !== key);
  return grants.some((item) => grantKey(item) === key)
    ? grants
    : [...grants, { resourceKey: key }];
}

function findCatalogPath(
  nodes: CatalogNode[],
  selectedKey: string,
  ancestors: CatalogNode[] = [],
): CatalogNode[] | null {
  for (const node of nodes) {
    if (node == null) {
      continue;
    }
    const nextPath = [...ancestors, node];
    if (grantKey(node) === selectedKey) {
      return nextPath;
    }
    const children = Array.isArray(node.children) ? node.children : [];
    const found = findCatalogPath(children, selectedKey, nextPath);
    if (found != null) {
      return found;
    }
  }
  return null;
}

/** 从选中节点向上找最近的带 grants 的 MODULE 节点 */
function resolveGrantModule(path: CatalogNode[] | null): CatalogNode | null {
  if (path == null) {
    return null;
  }
  for (let index = path.length - 1; index >= 0; index -= 1) {
    const node = path[index];
    if (node.resourceType === 'MODULE' && node.grants != null) {
      return node;
    }
  }
  return null;
}

function viewGroupUsesItems(group: CatalogGrantGroup): boolean {
  return (group.items?.length ?? 0) > 0;
}

function viewGroupSelectableKeys(group: CatalogGrantGroup): string[] {
  if (viewGroupUsesItems(group)) {
    return (group.items ?? []).map((item) => grantKey(item)).filter((key) => key.length > 0);
  }
  const key = grantKey(group);
  return key.length > 0 ? [key] : [];
}

type Translator = ReturnType<typeof useI18n>;

function itemTitle(item: CatalogGrantItem | CatalogNode, i18n: Translator): string {
  return (
    resolveI18nText(item.displayName, {
      locale: i18n.locale,
      defaultLocale: i18n.defaultLocale,
    }) ||
    (item as CatalogGrantItem).grantName?.trim() ||
    grantKey(item)
  );
}

function itemDescription(item: CatalogGrantItem, i18n: Translator): string {
  return resolveI18nText(item.description, {
    locale: i18n.locale,
    defaultLocale: i18n.defaultLocale,
  });
}

function groupTitle(group: CatalogGrantGroup, i18n: Translator): string {
  return (
    resolveI18nText(group.displayName, {
      locale: i18n.locale,
      defaultLocale: i18n.defaultLocale,
    }) ||
    group.group?.trim() ||
    ''
  );
}

function GrantCheckbox({
  item,
  checked,
  currentPage,
  onChange,
}: {
  item: CatalogGrantItem;
  checked: boolean;
  /** 该授权项对应左侧选中页面时展示「当前页面」标记 */
  currentPage?: boolean;
  onChange: (checked: boolean) => void;
}) {
  const i18n = useI18n();
  const { t } = i18n;
  const description = itemDescription(item, i18n);
  return (
    <label
      className={cn(
        'flex cursor-pointer items-start gap-3 rounded-md border border-border px-3 py-2.5',
        'transition-colors hover:bg-muted/50',
      )}
    >
      <input
        type="checkbox"
        className="mt-0.5 size-4 shrink-0 accent-primary"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="min-w-0">
        <span className="flex flex-wrap items-center gap-2 text-sm font-medium text-foreground">
          {itemTitle(item, i18n)}
          {currentPage ? (
            <span className="rounded-sm bg-primary/10 px-1.5 py-0.5 text-xs font-normal text-primary">
              {t('pactor.permissionGrant.currentPage')}
            </span>
          ) : null}
        </span>
        {description.length > 0 ? (
          <span className="mt-1 block text-xs leading-5 text-muted-foreground">
            {description}
          </span>
        ) : null}
        <span className="mt-1 block break-all font-mono text-xs text-muted-foreground">
          {grantKey(item)}
        </span>
      </span>
    </label>
  );
}

function ViewGroupCard({
  group,
  checked,
  onChange,
}: {
  group: CatalogGrantGroup;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const i18n = useI18n();
  const { t } = i18n;
  const key = grantKey(group);
  return (
    <label
      className={cn(
        'flex cursor-pointer flex-col gap-2 rounded-lg border px-4 py-3 transition-colors',
        checked
          ? 'border-primary/50 bg-primary/5 shadow-sm'
          : 'border-border hover:bg-muted/50',
      )}
    >
      <span className="flex items-start gap-3">
        <input
          type="checkbox"
          className="mt-0.5 size-4 shrink-0 accent-primary"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
        />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium text-foreground">
            {groupTitle(group, i18n) || t('pactor.permissionGrant.browseGroups')}
          </span>
          <span className="mt-1 block break-all font-mono text-xs text-muted-foreground">
            {key}
          </span>
        </span>
      </span>
    </label>
  );
}

function EmptyHint({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'flex min-h-56 items-center justify-center rounded-md border border-dashed border-border px-6 py-10',
        'text-center text-sm text-muted-foreground',
        className,
      )}
    >
      {children}
    </div>
  );
}

function SectionHeader({ title, count }: { title: string; count: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <h4 className="text-sm font-semibold text-foreground">{title}</h4>
      <span className="text-xs text-muted-foreground">{count}</span>
    </div>
  );
}

function GroupDivider({ title }: { title: string }) {
  return (
    <div className="mb-2 flex items-center gap-2">
      <span className="text-xs font-medium text-muted-foreground">{title}</span>
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}

/**
 * 角色权限看板。
 *
 * 以 `catalog/tree` 全量树 + 当前选中资源键为输入：MENU 向上自动定位所属
 * MODULE，展示「查看权限（页面访问）」与「操作权限」两组可勾选项。
 * 组件本身无 I/O，勾选结果经 `onChange` 交给宿主保存。
 */
export function PermissionGrantPanel({
  catalog,
  selectedResourceKey,
  grants,
  draftGrants,
  className,
  onChange,
}: PermissionGrantPanelProps) {
  const i18n = useI18n();
  const { t } = i18n;
  const catalogNodes = useMemo(() => normalizeCatalogSource(catalog), [catalog]);
  const selectedKey = selectedResourceKey?.trim() ?? '';
  const selectedPath = useMemo(
    () => findCatalogPath(catalogNodes, selectedKey),
    [catalogNodes, selectedKey],
  );
  const moduleNode = useMemo(() => resolveGrantModule(selectedPath), [selectedPath]);
  const selectedNode = selectedPath?.[selectedPath.length - 1] ?? null;

  const savedGrants = useMemo(() => normalizeGrants(grants), [grants]);
  const effectiveGrants = useMemo(
    () => (Array.isArray(draftGrants) ? normalizeGrants(draftGrants) : savedGrants),
    [draftGrants, savedGrants],
  );
  const selectedKeys = useMemo(
    () => new Set(effectiveGrants.map((item) => grantKey(item)).filter((key) => key.length > 0)),
    [effectiveGrants],
  );

  const viewGroups = useMemo(() => moduleNode?.grants?.viewGroups ?? [], [moduleNode]);
  const operationGroups = useMemo(
    () => moduleNode?.grants?.operationGroups ?? [],
    [moduleNode],
  );
  /** 以「分组本身」作为可授权单元的查看权限组（卡片流式排布） */
  const viewGroupCards = useMemo(
    () => viewGroups.filter((group) => !viewGroupUsesItems(group) && grantKey(group).length > 0),
    [viewGroups],
  );
  const viewSelectableKeys = useMemo(
    () => viewGroups.flatMap((group) => viewGroupSelectableKeys(group)),
    [viewGroups],
  );
  const operationItemKeys = useMemo(
    () =>
      operationGroups
        .flatMap((group) => (group.items ?? []).map((item) => grantKey(item)))
        .filter((key) => key.length > 0),
    [operationGroups],
  );
  const moduleItemKeys = useMemo(
    () => [...viewSelectableKeys, ...operationItemKeys],
    [viewSelectableKeys, operationItemKeys],
  );
  const selectedCount = moduleItemKeys.filter((key) => selectedKeys.has(key)).length;

  const toggleGrant = (key: string, checked: boolean) => {
    onChange?.({ grants: updateGrantSelection(effectiveGrants, key, checked), dirty: true });
  };

  if (selectedKey.length === 0) {
    return (
      <EmptyHint className={className}>{t('pactor.permissionGrant.selectHint')}</EmptyHint>
    );
  }

  if (moduleNode == null) {
    return <EmptyHint className={className}>{t('pactor.permissionGrant.noModule')}</EmptyHint>;
  }

  const selectedName = selectedNode != null ? itemTitle(selectedNode, i18n) : selectedKey;
  const operationItemCount = operationGroups.reduce(
    (total, group) => total + (group.items?.length ?? 0),
    0,
  );

  return (
    <div className={cn('flex flex-col gap-4', className)}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-base font-semibold text-foreground">
            {itemTitle(moduleNode, i18n)}
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            {selectedNode?.resourceType === 'MENU'
              ? t('pactor.permissionGrant.locatedFromMenu', { name: selectedName })
              : t('pactor.permissionGrant.currentModule')}
          </div>
        </div>
        <div className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground">
          {t('pactor.permissionGrant.selectedCount', {
            selected: selectedCount,
            total: moduleItemKeys.length,
          })}
        </div>
      </div>

      <p className="rounded-md bg-muted/50 px-3 py-2 text-xs leading-5 text-muted-foreground">
        {t('pactor.permissionGrant.viewHint')}
      </p>

      <section className="rounded-lg border border-border p-4">
        <SectionHeader
          title={t('pactor.permissionGrant.viewPermissions')}
          count={t('pactor.permissionGrant.itemCount', { count: viewSelectableKeys.length })}
        />
        {viewSelectableKeys.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">
            {t('pactor.permissionGrant.noViewItems')}
          </p>
        ) : (
          <div className="mt-3 space-y-4">
            {viewGroups.map((group, groupIndex) => {
              if (!viewGroupUsesItems(group)) {
                return null;
              }
              return (
                <div key={`view-${group.group ?? 'group'}-${groupIndex}`}>
                  <GroupDivider
                    title={groupTitle(group, i18n) || t('pactor.permissionGrant.browseGroups')}
                  />
                  <div className="grid gap-2 xl:grid-cols-2">
                    {(group.items ?? []).map((item) => {
                      const key = grantKey(item);
                      return (
                        <GrantCheckbox
                          key={key}
                          item={item}
                          checked={selectedKeys.has(key)}
                          currentPage={key === selectedKey}
                          onChange={(checked) => toggleGrant(key, checked)}
                        />
                      );
                    })}
                  </div>
                </div>
              );
            })}
            {viewGroupCards.length > 0 ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {viewGroupCards.map((group) => {
                  const key = grantKey(group);
                  return (
                    <ViewGroupCard
                      key={key}
                      group={group}
                      checked={selectedKeys.has(key)}
                      onChange={(checked) => toggleGrant(key, checked)}
                    />
                  );
                })}
              </div>
            ) : null}
          </div>
        )}
      </section>

      <section className="rounded-lg border border-border p-4">
        <SectionHeader
          title={t('pactor.permissionGrant.operationPermissions')}
          count={t('pactor.permissionGrant.itemCount', { count: operationItemCount })}
        />
        {operationItemCount === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">
            {t('pactor.permissionGrant.noOperationItems')}
          </p>
        ) : (
          <div className="mt-3 space-y-4">
            {operationGroups.map((group, groupIndex) => {
              const items = group.items ?? [];
              if (items.length === 0) {
                return null;
              }
              return (
                <div key={`${group.group ?? 'default'}-${groupIndex}`}>
                  <GroupDivider
                    title={
                      resolveI18nText(group.displayName, {
                        locale: i18n.locale,
                        defaultLocale: i18n.defaultLocale,
                      }) ||
                      group.group ||
                      t('pactor.permissionGrant.actions')
                    }
                  />
                  <div className="grid gap-2 xl:grid-cols-2">
                    {items.map((item) => {
                      const key = grantKey(item);
                      return (
                        <GrantCheckbox
                          key={key}
                          item={item}
                          checked={selectedKeys.has(key)}
                          currentPage={key === selectedKey}
                          onChange={(checked) => toggleGrant(key, checked)}
                        />
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
