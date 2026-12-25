import type { DslNode } from '@pactor-app/core';
import { useI18n, useRenderer } from '@pactor-app/runtime';
import { ChevronsDownUp, ChevronsUpDown, LoaderCircle, RotateCw } from 'lucide-react';
import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
} from 'react';

import { cn } from '../../../lib/utils.js';
import { Checkbox as ShadcnCheckbox } from '../../../ui/checkbox.js';
import { Spinner as ShadcnSpinner } from '../../../ui/spinner.js';
import {
  Table as ShadcnTable,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../../ui/table.js';
import { Icon } from '../Icon/index.js';
import { Pagination } from '../Pagination/index.js';
import type { ControlSize } from '../../control-size.js';
import {
  childrenOf,
  collectParentKeys,
  flattenRows,
  moveRow,
  rowKeyOf,
  sortTreeRows,
  type FlatRow,
} from './row-dnd.js';

/**
 * 列定义；`cell` 为行模板 DSL 子树，每个单元格经 Renderer 子作用域
 * 机制渲染，作用域注入 `row`（当前行记录）与 `rowIndex`（设计决策 D4）。
 */
export interface TableColumn {
  title?: string;
  dataIndex?: string;
  width?: number | string;
  /**
   * 按内容收缩列宽：列宽由单元格内容决定，剩余空间分给其他列。
   * 操作列（尤其配合 `align: 'center'`）用它替代固定 `width`；
   * 两者同时声明时以 `width` 为准。
   * 仅在 `table-layout: auto` 的表格中生效；`fixed` 布局的表格请显式声明 `width`。
   */
  fitContent?: boolean;
  /** 列内容水平对齐（表头与单元格同时生效），默认 left */
  align?: 'left' | 'center' | 'right';
  /** 列固定（sticky）：right 常用于操作列固定最右；单侧仅支持一列 */
  fixed?: 'left' | 'right';
  /** 可排序列：表头带 ⇅/↑/↓ 图标，点击三态循环 asc → desc → 取消（单例排序） */
  sorter?: boolean;
  /** 默认排序方向（仅 sorter 列；页面初始序） */
  defaultSortOrder?: SortOrder;
  /**
   * 行模板 DSL 子树：单节点，或以数组声明多个并列节点（操作列常用）。
   * 数组节点直接作为单元格子元素渲染，不额外包裹容器，
   * 列的 `align` 因此直接作用于这些节点，列宽也可由 `fitContent` 按内容收缩。
   */
  cell?: DslNode | DslNode[];
}

/** 排序方向 */
export type SortOrder = 'ascend' | 'descend';

/** DSL 分页配置：false 关闭，`{ pageSize }` 简化映射 */
export type TablePagination = false | { pageSize?: number };

/** 分页 / 排序变化事件参数 */
export interface TablePaginationInfo {
  current?: number;
  pageSize?: number;
  total?: number;
  /** 当前排序字段（取消排序为 undefined） */
  field?: string;
  /** 当前排序方向（取消排序为 undefined） */
  order?: SortOrder;
}

/** 行拖拽放下事件参数（同级排序：目标前 / 目标后） */
export interface TableRowDropInfo {
  dragKey: string | number;
  dropKey: string | number;
  position: 'before' | 'after';
}

/** 行密度档位：middle = 跟随全局密度令牌（不加覆盖类）；small / large 强制局部档 */
const TABLE_SIZE: Record<ControlSize, { head: string; cell: string }> = {
  small: { head: 'h-8', cell: 'px-2 py-1' },
  middle: { head: '', cell: '' },
  large: { head: 'h-12 px-3', cell: 'px-3 py-2.5' },
};

export interface TableProps {
  columns?: TableColumn[];
  /** 数据行（通常为 `${data.xxx}` 表达式解析结果） */
  dataSource?: Record<string, unknown>[];
  /** 行 key 字段，默认 'id' */
  rowKey?: string;
  loading?: boolean;
  pagination?: TablePagination;
  /** 行密度：middle（缺省，跟随全局密度档位）/ small / large（强制局部档，与全局密度独立） */
  size?: ControlSize;
  /** 空态文案（缺省走 i18n「暂无数据」）；空态同时展示图标 */
  emptyText?: string;
  /** 行多选：首列渲染 Checkbox（表头为当前页全选），选中变化经 onSelectChange 传出；
   * 树形数据下父项勾选自动联动子孙项并支持半选态 */
  rowSelection?: boolean;
  /** 行数据字段名：该字段值为 true 的行禁用选择（如无选择权限的内置行） */
  selectionDisabledField?: string;
  /** 选中行 key 数组（受控；rowSelection 开启时生效，缺省内部管理） */
  selectedRowKeys?: (string | number)[];
  /** 选中变化事件，传出选中行 key 数组（rowSelection 开启时生效） */
  onSelectChange?: (keys: (string | number)[]) => void;
  /** 分页 / 排序变化事件，传出 pagination 信息 */
  onChange?: (pagination: TablePaginationInfo) => void;
  /**
   * 树形数据的子级字段名，默认 'children'：行数据含该字段（非空数组）时
   * 自动展示为树形表格（首列带展开箭头与层级缩进）；设为 false 禁用树形
   */
  childrenColumnName?: string | false;
  /** 树形表格每一层的缩进宽度（px），默认 16 */
  indentSize?: number;
  /** 树形表格初始展开全部行（缺省为全部收起，点击箭头 toggle） */
  defaultExpandAllRows?: boolean;
  /** 受控展开行 key 数组（不传则内部管理） */
  expandedRowKeys?: (string | number)[];
  /** 非受控初始展开行 key 数组（优先于 defaultExpandAllRows） */
  defaultExpandedRowKeys?: (string | number)[];
  /** 树形展开集合变化事件，传出展开行 key 数组 */
  onExpandedChange?: (keys: (string | number)[]) => void;
  /** 懒加载标记字段（默认 'hasChildren'）：该字段为 true 且子级未加载时首次展开触发 loadChildren */
  hasChildrenField?: string;
  /** 懒加载子行函数（React/JS 宿主传入）：首次展开未加载子级时调用，reject 显示重试行 */
  loadChildren?: (
    key: string | number,
    row: Record<string, unknown>,
  ) => Promise<Record<string, unknown>[]>;
  /** 行拖拽排序：首列渲染拖拽手柄（仅手柄可拖），同级内排序；变化经 onRowDrop 传出 */
  rowDraggable?: boolean;
  /** 行拖拽放下事件，传出 { dragKey, dropKey, position } */
  onRowDrop?: (info: TableRowDropInfo) => void;
  /** 表体最大高度（px）：超过后表体纵向滚动、表头固定（sticky），便于一页展示大量数据 */
  scrollY?: number;
  /** 表体最大高度（支持数字 px 或字符串如 '24rem'），与 scrollY 等价且优先于 scrollY */
  maxHeight?: number | string;
  /** 树形模式的 treegrid 无障碍名称（缺省 i18n「树形表格 / Tree table」） */
  treeLabel?: string;
  /** 通用：根节点 class（与内置样式合并） */
  className?: string;
  /** 通用：根节点内联样式 */
  style?: CSSProperties;
}

function renderCellValue(value: unknown): string {
  if (value === undefined || value === null) {
    return '';
  }
  if (typeof value === 'object') {
    return JSON.stringify(value);
  }
  return String(value);
}

/** 列水平对齐 → text-align 类（left 为表格默认，无需加类） */
const columnAlignClass = {
  left: undefined,
  center: 'text-center',
  right: 'text-right',
} as const;

/** 列固定（sticky）类：底色覆盖横向滚动经过的内容；默认无分隔线 */
const columnFixedClass = {
  left: 'sticky left-0 z-10 bg-card transition-shadow',
  right: 'sticky right-0 z-10 bg-card transition-shadow',
} as const;

/** 横向滚动后 fixed 列的阴影（inset 投在列内侧边缘，色值走 --shadow-color 令牌；回滚到边缘后消失） */
const columnFixedShadowClass = {
  left: 'shadow-[inset_-10px_0_8px_-8px_var(--shadow-color)]',
  right: 'shadow-[inset_10px_0_8px_-8px_var(--shadow-color)]',
} as const;

/** 行拖拽落点指示线（投在行内所有单元格的上 / 下边缘） */
const rowDropIndicatorClass = {
  before: 'shadow-[inset_0_2px_0_0_var(--color-primary)]',
  after: 'shadow-[inset_0_-2px_0_0_var(--color-primary)]',
} as const;

/** 表头/单元格共有列类（对齐 + 固定 + 滚动阴影 + 排序浅底色） */
function columnClass(
  column: TableColumn,
  scrolledX: boolean,
  sorted: boolean,
): string | undefined {
  return cn(
    column.align ? columnAlignClass[column.align] : undefined,
    column.fixed ? columnFixedClass[column.fixed] : undefined,
    // fixed 右侧列：滚动条离开最左（右侧有内容被遮）时投左阴影
    column.fixed === 'right' && scrolledX ? columnFixedShadowClass.right : undefined,
    // 当前排序列：浅底色区分（表头与单元格同效）
    sorted ? 'bg-muted/50' : undefined,
  );
}

/** 列宽样式：width + minWidth 同设，避免 table auto 布局把 width 压缩为建议值 */
function columnWidthStyle(column: TableColumn): CSSProperties | undefined {
  if (column.width !== undefined) {
    return { width: column.width, minWidth: column.width };
  }
  return column.fitContent ? { width: '1%' } : undefined;
}

/**
 * Table（Arc 风格统一表格，合并 TreeTable 能力）：
 * 保留现有 columns / dataSource / rowKey / loading / pagination / size /
 * rowSelection / sorter / cell 行模板 / rowDraggable / scrollY / fixed / fitContent
 * 全部 API 与契约；外层卡片采用 TreeTable 的圆角边框 + 细分割线 + 低饱和表头 +
 * 排序图标按需显隐 + 选中浅主色底视觉。
 *
 * 树形增强（数据含 childrenColumnName 或懒加载 hasChildrenField 标记时自动启用）：
 * - 受控/非受控展开（expandedRowKeys / defaultExpandedRowKeys / onExpandedChange）、
 *   表头树列一键全展开/收起、缩进引导线随悬停/聚焦高亮当前分支；
 * - 树形行勾选父子级联与半选态（平铺表格保持原有按行勾选语义不变）；
 * - 懒加载 loadChildren：展开未加载子节点时拉取，带加载指示与失败重试行，
 *   已勾选父节点新加载子项自动纳入勾选；
 * - maxHeight（或 scrollY）固定表头、<table role="treegrid"> 层级 aria 属性。
 */
export function Table({
  columns = [],
  dataSource = [],
  rowKey = 'id',
  loading,
  pagination,
  size = 'middle',
  emptyText,
  rowSelection,
  selectionDisabledField,
  selectedRowKeys,
  onSelectChange,
  onChange,
  childrenColumnName = 'children',
  indentSize = 16,
  defaultExpandAllRows,
  expandedRowKeys,
  defaultExpandedRowKeys,
  onExpandedChange,
  hasChildrenField = 'hasChildren',
  loadChildren,
  rowDraggable,
  onRowDrop,
  scrollY,
  maxHeight,
  treeLabel,
  className,
  style,
}: TableProps) {
  const { renderChildren } = useRenderer();
  const { t } = useI18n();
  const tier = TABLE_SIZE[size] ?? TABLE_SIZE.middle;
  const [current, setCurrent] = useState(1);

  const childrenField = childrenColumnName;
  const lazyEnabled = typeof loadChildren === 'function';
  const lazyField = lazyEnabled ? hasChildrenField : undefined;
  const treeOptions = useMemo(
    () => ({ rowKey, childrenField, hasChildrenField: lazyField }),
    [rowKey, childrenField, lazyField],
  );

  // 行拖拽内部副本（dataSource JSON 变化时回同步）
  const signature = JSON.stringify(dataSource);
  const [innerRows, setInnerRows] = useState(dataSource);
  const signatureRef = useRef(signature);
  if (signatureRef.current !== signature) {
    signatureRef.current = signature;
    setInnerRows(dataSource);
  }
  const baseRows = rowDraggable ? innerRows : dataSource;

  // 懒加载缓存与状态（按字符串化行 key 索引）
  const [loadedChildren, setLoadedChildren] = useState<
    Record<string, Record<string, unknown>[]>
  >({});
  const [lazyStatus, setLazyStatus] = useState<
    Record<string, 'loading' | 'error'>
  >({});
  const [liveMessage, setLiveMessage] = useState('');

  const rowsSource = useMemo(() => {
    if (Object.keys(loadedChildren).length === 0 || childrenField === false) {
      return baseRows;
    }
    const mergeList = (
      list: Record<string, unknown>[],
      keyPath = '',
    ): Record<string, unknown>[] =>
      list.map((row, index) => {
        const path = keyPath === '' ? String(index) : `${keyPath}-${index}`;
        const key = rowKeyOf(row, rowKey, path);
        const kids = childrenOf(row, childrenField);
        const merged = kids ?? loadedChildren[String(key)];
        const nextRow =
          merged && row[childrenField] !== merged
            ? { ...row, [childrenField]: merged }
            : row;
        const childrenArr = childrenOf(nextRow, childrenField);
        return childrenArr
          ? { ...nextRow, [childrenField]: mergeList(childrenArr, path) }
          : nextRow;
      });
    return mergeList(baseRows);
  }, [baseRows, loadedChildren, childrenField, rowKey]);

  // 展开状态：expandedRowKeys 受控优先；defaultExpandedRowKeys 优先于 defaultExpandAllRows
  const [innerExpandedKeys, setInnerExpandedKeys] = useState<
    (string | number)[]
  >(() =>
    defaultExpandedRowKeys !== undefined
      ? defaultExpandedRowKeys
      : defaultExpandAllRows
        ? collectParentKeys(dataSource, { rowKey, childrenField })
        : [],
  );
  const expandedKeys = useMemo(
    () => new Set(expandedRowKeys ?? innerExpandedKeys),
    [expandedRowKeys, innerExpandedKeys],
  );

  const setExpandedList = (next: Set<string | number>) => {
    const list = [...next];
    if (expandedRowKeys === undefined) setInnerExpandedKeys(list);
    onExpandedChange?.(list);
  };

  const toggleExpand = (key: string | number) => {
    const next = new Set(expandedKeys);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setExpandedList(next);
  };

  /** 数据中是否存在任意子级或懒加载子级（决定首列是否渲染树列） */
  const hasTreeData = useMemo(() => {
    if (childrenField === false) return false;
    const walk = (rows: Record<string, unknown>[]): boolean =>
      rows.some(
        (row) =>
          childrenOf(row, childrenField) !== undefined ||
          (lazyField !== undefined && row[lazyField] === true) ||
          walk(childrenOf(row, childrenField) ?? []),
      );
    return walk(rowsSource);
  }, [rowsSource, childrenField, lazyField]);

  // 行多选：受控（selectedRowKeys）优先，否则内部管理；变化统一经 emitSelect 传出
  const [innerKeys, setInnerKeys] = useState<(string | number)[]>([]);
  const selectedKeys = selectedRowKeys ?? innerKeys;
  const emitSelect = (next: (string | number)[]) => {
    if (selectedRowKeys === undefined) setInnerKeys(next);
    onSelectChange?.(next);
  };
  const isRowSelectionDisabled = (row: Record<string, unknown>): boolean =>
    selectionDisabledField !== undefined && row[selectionDisabledField] === true;

  // 树形父子索引（仅统计未禁用子项用于父项归一化；禁用项本身状态保持）
  const treeSelectionIndex = useMemo(() => {
    const childrenMap = new Map<string | number, (string | number)[]>();
    const recordByKey = new Map<string | number, Record<string, unknown>>();
    const allKeys: (string | number)[] = [];
    const visit = (list: Record<string, unknown>[], keyPath = '') => {
      list.forEach((row, index) => {
        const path = keyPath === '' ? String(index) : `${keyPath}-${index}`;
        const key = rowKeyOf(row, rowKey, path);
        allKeys.push(key);
        recordByKey.set(key, row);
        const kids = childrenOf(row, childrenField);
        if (kids) {
          const enabledKidKeys = kids.map((kid, kidIndex) =>
            rowKeyOf(kid, rowKey, `${path}-${kidIndex}`),
          );
          childrenMap.set(key, enabledKidKeys);
          visit(kids, path);
        }
      });
    };
    visit(rowsSource);
    return { childrenMap, recordByKey, allKeys };
  }, [rowsSource, rowKey, childrenField]);

  const mixedTreeKeys = useMemo(() => {
    if (!hasTreeData) return new Set<string | number>();
    const selected = new Set(selectedKeys);
    const mixed = new Set<string | number>();
    const visit = (key: string | number): boolean => {
      const kids = treeSelectionIndex.childrenMap.get(key);
      let any = selected.has(key);
      kids?.forEach((kid) => {
        if (visit(kid)) any = true;
      });
      if (any && !selected.has(key)) mixed.add(key);
      return any;
    };
    treeSelectionIndex.allKeys.forEach((key) => visit(key));
    return mixed;
  }, [hasTreeData, selectedKeys, treeSelectionIndex]);

  const normalizeTreeSelection = (next: Set<string | number>) => {
    const settle = (key: string | number): boolean => {
      const rowRecord = treeSelectionIndex.recordByKey.get(key);
      if (rowRecord && isRowSelectionDisabled(rowRecord)) {
        return next.has(key);
      }
      const kids = treeSelectionIndex.childrenMap.get(key);
      if (!kids || kids.length === 0) return next.has(key);
      const states = kids.map(settle);
      if (states.every(Boolean)) next.add(key);
      else next.delete(key);
      return next.has(key);
    };
    allRootKeys(rowsSource, rowKey).forEach((rootKey) => settle(rootKey));
    return next;
  };

  const descendantsOfTreeKey = (key: string | number): (string | number)[] =>
    (treeSelectionIndex.childrenMap.get(key) ?? []).flatMap((kid) => [
      kid,
      ...descendantsOfTreeKey(kid),
    ]);

  const toggleRow = (flat: FlatRow) => {
    if (isRowSelectionDisabled(flat.row)) return;
    if (!hasTreeData) {
      // 平铺数据保持原有按行切换行为
      emitSelect(
        selectedKeys.includes(flat.key)
          ? selectedKeys.filter((k) => k !== flat.key)
          : [...selectedKeys, flat.key],
      );
      return;
    }
    const next = new Set(selectedKeys);
    const on = !next.has(flat.key);
    [flat.key, ...descendantsOfTreeKey(flat.key)].forEach((member) => {
      if (on) next.add(member);
      else next.delete(member);
    });
    emitSelect([...normalizeTreeSelection(next)]);
  };

  const togglePageAll = () => {
    emitSelect(
      pageAllSelected
        ? selectedKeys.filter((k) => !selectablePageKeys.includes(k))
        : [
            ...selectedKeys,
            ...selectablePageKeys.filter((k) => !selectedKeys.includes(k)),
          ],
    );
  };

  // 单例排序：{ dataIndex, order } | null；初始取声明 defaultSortOrder 的列
  const [sort, setSort] = useState<{ dataIndex: string; order: SortOrder } | null>(
    () => {
      const col = columns.find((c) => c.sorter && c.defaultSortOrder && c.dataIndex);
      return col ? { dataIndex: col.dataIndex!, order: col.defaultSortOrder! } : null;
    },
  );

  const emitChange = (info: TablePaginationInfo) => {
    onChange?.({
      ...info,
      field: sort?.dataIndex,
      order: sort?.order,
    });
  };

  const toggleSort = (column: TableColumn) => {
    if (!column.sorter || !column.dataIndex) return;
    const dataIndex = column.dataIndex;
    const next =
      sort?.dataIndex !== dataIndex
        ? { dataIndex, order: 'ascend' as SortOrder }
        : sort.order === 'ascend'
          ? { dataIndex, order: 'descend' as SortOrder }
          : null;
    setSort(next);
    setCurrent(1);
    onChange?.({
      current: 1,
      pageSize,
      total,
      field: next?.dataIndex,
      order: next?.order,
    });
  };

  // 排序作用于全量数据（分页切片之前）：树形数据按层递归排序（层级结构不变）
  const sortedRows = useMemo(() => {
    if (!sort) return rowsSource;
    return sortTreeRows(rowsSource, sort.dataIndex, sort.order, childrenField);
  }, [rowsSource, sort, childrenField]);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const [scrolledX, setScrolledX] = useState(false);
  useEffect(() => {
    const scrollRoot = rootRef.current?.querySelector<HTMLElement>(
      '[data-slot=table-container]',
    );
    if (!scrollRoot) return undefined;
    const update = () => setScrolledX(scrollRoot.scrollLeft > 0);
    update();
    scrollRoot.addEventListener('scroll', update, { passive: true });
    const ro =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    ro?.observe(scrollRoot);
    return () => {
      scrollRoot.removeEventListener('scroll', update);
      ro?.disconnect();
    };
  }, []);

  const pageSize = pagination === false ? undefined : pagination?.pageSize;
  const total = rowsSource.length;
  const pagedRows =
    pageSize !== undefined && pageSize > 0
      ? sortedRows.slice((current - 1) * pageSize, current * pageSize)
      : sortedRows;

  const flatRows = useMemo(
    () => flattenRows(pagedRows, expandedKeys, treeOptions),
    [pagedRows, expandedKeys, treeOptions],
  );
  const flatByKey = useMemo(() => {
    const map = new Map<string | number, FlatRow>();
    flatRows.forEach((flat) => map.set(flat.key, flat));
    return map;
  }, [flatRows]);

  // 懒加载拉取（守卫 loading 防并发重复）
  const lazyStatusRef = useRef(lazyStatus);
  lazyStatusRef.current = lazyStatus;
  const selectedRef = useRef(selectedKeys);
  selectedRef.current = selectedKeys;
  const emitSelectRef = useRef(emitSelect);
  emitSelectRef.current = emitSelect;

  const fetchChildrenFor = useCallback(
    (key: string | number, row: Record<string, unknown>) => {
      if (!loadChildren || childrenField === false) return;
      const mapKey = String(key);
      if (lazyStatusRef.current[mapKey] === 'loading') return;
      lazyStatusRef.current = {
        ...lazyStatusRef.current,
        [mapKey]: 'loading',
      };
      setLazyStatus((currentStatus) => ({
        ...currentStatus,
        [mapKey]: 'loading',
      }));
      loadChildren(key, row).then(
        (kids) => {
          setLoadedChildren((currentLoaded) => ({
            ...currentLoaded,
            [mapKey]: kids,
          }));
          setLazyStatus((currentStatus) => {
            const next = { ...currentStatus };
            delete next[mapKey];
            return next;
          });
          setLiveMessage(t('pactor.table.lazyLoaded', { count: kids.length }));
          // 已勾选父行新加载的子行自动勾选
          if (selectedRef.current.includes(key) && kids.length > 0) {
            const collectLoaded = (
              list: Record<string, unknown>[],
            ): (string | number)[] =>
              list.flatMap((kid, kidIndex) => {
                const kidKey = rowKeyOf(kid, rowKey, `${key}-${kidIndex}`);
                const grandKids = childrenOf(kid, childrenField);
                return [
                  kidKey,
                  ...(grandKids ? collectLoaded(grandKids) : []),
                ];
              });
            emitSelectRef.current([
              ...new Set([
                ...selectedRef.current,
                ...collectLoaded(kids),
              ]),
            ]);
          }
        },
        () => {
          setLazyStatus((currentStatus) => ({
            ...currentStatus,
            [mapKey]: 'error',
          }));
          setLiveMessage(t('pactor.table.loadError'));
        },
      );
    },
    [loadChildren, childrenField, rowKey, t],
  );

  // 展开状态下尚未加载子级且未处于加载/错误态的懒加载父行：自动触发拉取
  const pendingFetchKey = flatRows
    .filter(
      (flat) =>
        flat.hasChildren &&
        expandedKeys.has(flat.key) &&
        childrenOf(flat.row, childrenField) === undefined,
    )
    .map((flat) => String(flat.key))
    .filter((k) => !lazyStatus[k])
    .join('|');
  useEffect(() => {
    if (!pendingFetchKey) return;
    pendingFetchKey.split('|').forEach((k) => {
      const flat = flatRows.find((f) => String(f.key) === k);
      if (flat) fetchChildrenFor(flat.key, flat.row);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingFetchKey, fetchChildrenFor]);

  // 可展开父行 key（含已加载子级或懒加载标记）
  const allExpandableKeys = useMemo(() => {
    if (!hasTreeData) return [];
    const keys: (string | number)[] = [];
    const walk = (list: Record<string, unknown>[], keyPath = '') => {
      list.forEach((row, index) => {
        const path = keyPath === '' ? String(index) : `${keyPath}-${index}`;
        const key = rowKeyOf(row, rowKey, path);
        const hasKids =
          childrenOf(row, childrenField) !== undefined ||
          (lazyField !== undefined && row[lazyField] === true);
        if (hasKids) {
          keys.push(key);
          const kids = childrenOf(row, childrenField);
          if (kids) walk(kids, path);
        }
      });
    };
    walk(rowsSource);
    return keys;
  }, [hasTreeData, rowsSource, rowKey, childrenField, lazyField]);

  const everyTreeOpen =
    allExpandableKeys.length > 0 &&
    allExpandableKeys.every((key) => expandedKeys.has(key));
  const toggleExpandAll = () => {
    setExpandedList(
      everyTreeOpen ? new Set() : new Set([...expandedKeys, ...allExpandableKeys]),
    );
  };

  // 祖先链查询（从可见行 parentKey 回溯）与引导线当前分支高亮
  const parentByKey = useMemo(() => {
    const map = new Map<string | number, string | number | null>();
    flatRows.forEach((flat) => map.set(flat.key, flat.parentKey));
    return map;
  }, [flatRows]);

  const [hoverTreeKey, setHoverTreeKey] = useState<string | number | null>(null);
  const activeBranchKey =
    hoverTreeKey !== null && hasTreeData
      ? expandedKeys.has(hoverTreeKey)
        ? hoverTreeKey
        : (parentByKey.get(hoverTreeKey) ?? null)
      : null;

  const ancestorsOfFlat = (flat: FlatRow): (string | number)[] => {
    const chain: (string | number)[] = [];
    let cursor = flat.parentKey;
    while (cursor !== null && cursor !== undefined) {
      chain.unshift(cursor);
      cursor = parentByKey.get(cursor) ?? null;
    }
    return chain;
  };

  // 行拖拽：手柄 dragstart 记录 dragKey；dragover 判定同父级后给出落点指示
  const [dragKey, setDragKey] = useState<string | number | null>(null);
  const [dropIndicator, setDropIndicator] = useState<{
    key: string | number;
    position: 'before' | 'after';
  } | null>(null);
  const resetDrag = () => {
    setDragKey(null);
    setDropIndicator(null);
  };
  const handleDragStart = (
    flat: FlatRow,
    event: DragEvent<HTMLButtonElement>,
  ) => {
    event.dataTransfer.setData('text/plain', String(flat.key));
    event.dataTransfer.effectAllowed = 'move';
    setDragKey(flat.key);
  };
  const handleRowDragOver = (
    flat: FlatRow,
    event: DragEvent<HTMLTableRowElement>,
  ) => {
    if (dragKey === null || dragKey === flat.key) return;
    const dragFlat = flatByKey.get(dragKey);
    if (!dragFlat || dragFlat.parentKey !== flat.parentKey) {
      if (dropIndicator !== null) setDropIndicator(null);
      return;
    }
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    const rect = event.currentTarget.getBoundingClientRect();
    const position =
      event.clientY < rect.top + rect.height / 2 ? ('before' as const) : ('after' as const);
    setDropIndicator((prev) =>
      prev && prev.key === flat.key && prev.position === position
        ? prev
        : { key: flat.key, position },
    );
  };
  const handleRowDrop = (
    flat: FlatRow,
    event: DragEvent<HTMLTableRowElement>,
  ) => {
    event.preventDefault();
    if (dragKey !== null && dropIndicator && dropIndicator.key === flat.key) {
      const next = moveRow(
        rowsSource,
        dragKey,
        flat.key,
        dropIndicator.position,
        treeOptions,
      );
      if (next) {
        setInnerRows(next);
        onRowDrop?.({
          dragKey,
          dropKey: flat.key,
          position: dropIndicator.position,
        });
      }
    }
    resetDrag();
  };
  const dropIndicatorClass = (key: string | number): string | undefined =>
    dropIndicator && dropIndicator.key === key
      ? rowDropIndicatorClass[dropIndicator.position]
      : undefined;

  // 全选/半选仅统计可选行（禁用行不参与）
  const selectablePageKeys = flatRows
    .filter((flat) => !isRowSelectionDisabled(flat.row))
    .map((flat) => flat.key);
  const pageSelectedCount = selectablePageKeys.filter((k) =>
    selectedKeys.includes(k),
  ).length;
  const pageAllSelected =
    selectablePageKeys.length > 0 && pageSelectedCount === selectablePageKeys.length;
  const pageIndeterminate = pageSelectedCount > 0 && !pageAllSelected;

  const goToPage = (page: number) => {
    setCurrent(page);
    emitChange({ current: page, pageSize, total });
  };

  const effectiveMaxHeight =
    maxHeight !== undefined
      ? maxHeight
      : scrollY !== undefined && scrollY > 0
        ? scrollY
        : undefined;
  const stickyHeader = effectiveMaxHeight !== undefined;
  const stickyHeadClass = (column: TableColumn | null, sorted: boolean) =>
    stickyHeader
      ? cn(
          'sticky top-0',
          column?.fixed ? 'z-30' : 'z-20',
          sorted ? 'bg-muted' : 'bg-card',
        )
      : undefined;

  const colSpan = Math.max(
    1,
    columns.length + (rowSelection ? 1 : 0) + (rowDraggable ? 1 : 0),
  );

  return (
    <div
      ref={rootRef}
      data-slot="dsl-table"
      className={cn('relative', className)}
      style={style}
    >
      {loading ? (
        <div
          data-slot="table-loading"
          className="absolute inset-0 z-40 flex items-center justify-center bg-card/60"
        >
          <ShadcnSpinner className="size-6 text-muted-foreground" />
        </div>
      ) : null}
      <div className="pactor-table-surface">
        <ShadcnTable
          role={hasTreeData ? 'treegrid' : undefined}
          aria-label={
            hasTreeData ? (treeLabel ?? t('pactor.table.treeLabel')) : undefined
          }
          containerClassName={stickyHeader ? 'overflow-y-auto' : undefined}
          containerStyle={
            stickyHeader ? { maxHeight: effectiveMaxHeight } : undefined
          }
        >
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              {rowDraggable ? (
                <TableHead
                  data-slot="table-drag-head"
                  className={cn(stickyHeadClass(null, false), tier.head)}
                  style={{ width: 36, minWidth: 36 }}
                />
              ) : null}
              {rowSelection ? (
                <TableHead
                  data-slot="table-selection-head"
                  className={cn(stickyHeadClass(null, false), tier.head)}
                  style={{ width: 36, minWidth: 36 }}
                >
                  <ShadcnCheckbox
                    aria-label={t('pactor.table.selectAll')}
                    className="inline-flex items-center justify-center"
                    checked={pageAllSelected}
                    indeterminate={pageIndeterminate}
                    onCheckedChange={togglePageAll}
                  />
                </TableHead>
              ) : null}
              {columns.map((column, index) => {
                const sortable = column.sorter === true && column.dataIndex !== undefined;
                const isSortedColumn =
                  sort !== null &&
                  column.dataIndex !== undefined &&
                  sort.dataIndex === column.dataIndex;
                const activeOrder = sortable && isSortedColumn ? sort.order : null;
                const isTreeHeader = hasTreeData && index === 0;
                const labelNode = sortable ? (
                  <button
                    type="button"
                    data-slot="table-sorter"
                    data-sort-state={activeOrder ?? 'none'}
                    onClick={() => toggleSort(column)}
                    className={cn(
                      'inline-flex cursor-pointer items-center gap-1 font-medium',
                      column.align === 'right' && 'flex-row-reverse',
                    )}
                  >
                    {column.title}
                    <Icon
                      name={
                        activeOrder === 'ascend'
                          ? 'arrow-up'
                          : activeOrder === 'descend'
                            ? 'arrow-down'
                            : 'chevrons-up-down'
                      }
                      size="sm"
                      className={
                        activeOrder ? 'text-foreground' : 'text-muted-foreground'
                      }
                    />
                  </button>
                ) : (
                  column.title
                );
                return (
                  <TableHead
                    key={column.dataIndex ?? String(index)}
                    data-tree={isTreeHeader || undefined}
                    className={cn(
                      columnClass(column, scrolledX, isSortedColumn),
                      stickyHeadClass(column, isSortedColumn),
                      tier.head,
                    )}
                    style={columnWidthStyle(column)}
                    aria-sort={
                      activeOrder === 'ascend'
                        ? 'ascending'
                        : activeOrder === 'descend'
                          ? 'descending'
                          : undefined
                    }
                  >
                    {isTreeHeader ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          data-slot="table-expand-all"
                          aria-label={
                            everyTreeOpen
                              ? t('pactor.table.collapseAll')
                              : t('pactor.table.expandAll')
                          }
                          onClick={toggleExpandAll}
                          className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                        >
                          {everyTreeOpen ? (
                            <ChevronsDownUp className="size-3.5" aria-hidden="true" />
                          ) : (
                            <ChevronsUpDown className="size-3.5" aria-hidden="true" />
                          )}
                        </button>
                        {labelNode}
                      </div>
                    ) : (
                      labelNode
                    )}
                  </TableHead>
                );
              })}
            </TableRow>
          </TableHeader>
          <TableBody>
            {flatRows.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={colSpan} className={cn(tier.cell)}>
                  <div
                    data-slot="table-empty"
                    className="flex flex-col items-center gap-2 py-8 text-muted-foreground"
                  >
                    <Icon name="inbox" size="lg" />
                    <div className="text-sm">{emptyText ?? t('pactor.table.empty')}</div>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              flatRows.map((flat, rowIndex) => {
                const isExpanded = expandedKeys.has(flat.key);
                const isSelected = rowSelection
                  ? selectedKeys.includes(flat.key)
                  : false;
                const hasLoadedChildren =
                  childrenOf(flat.row, childrenField) !== undefined;
                const lazyKey = String(flat.key);
                const lazyState = lazyStatus[lazyKey];
                const showPendingRow =
                  hasTreeData &&
                  flat.hasChildren &&
                  isExpanded &&
                  !hasLoadedChildren;
                const ancestors = hasTreeData ? ancestorsOfFlat(flat) : [];
                const rowContent = (
                  <TableRow
                    aria-level={hasTreeData ? flat.level + 1 : undefined}
                    aria-expanded={
                      hasTreeData && flat.hasChildren
                        ? isExpanded
                        : undefined
                    }
                    aria-selected={rowSelection ? isSelected : undefined}
                    data-tree-selected={isSelected || undefined}
                    onPointerEnter={(event) => {
                      if (event.pointerType !== 'touch' && hasTreeData) {
                        setHoverTreeKey(flat.key);
                      }
                    }}
                    onPointerLeave={() => {
                      if (hasTreeData) {
                        setHoverTreeKey((currentKey) =>
                          currentKey === flat.key ? null : currentKey,
                        );
                      }
                    }}
                    className={cn(
                      dragKey === flat.key ? 'opacity-50' : undefined,
                      'animate-in fade-in-0 duration-150',
                    )}
                    onDragOver={
                      rowDraggable
                        ? (event) => handleRowDragOver(flat, event)
                        : undefined
                    }
                    onDrop={
                      rowDraggable
                        ? (event) => handleRowDrop(flat, event)
                        : undefined
                    }
                  >
                    {rowDraggable ? (
                      <TableCell
                        data-slot="table-drag-cell"
                        className={cn(dropIndicatorClass(flat.key), tier.cell)}
                      >
                        <button
                          type="button"
                          data-slot="table-drag-handle"
                          aria-label={t('pactor.table.dragRow')}
                          draggable
                          onDragStart={(event) => handleDragStart(flat, event)}
                          onDragEnd={resetDrag}
                          className="inline-flex size-4 cursor-move items-center justify-center text-muted-foreground hover:text-foreground"
                        >
                          <Icon name="grip-vertical" size="sm" />
                        </button>
                      </TableCell>
                    ) : null}
                    {rowSelection ? (
                      <TableCell
                        data-slot="table-selection-cell"
                        className={cn(dropIndicatorClass(flat.key), tier.cell)}
                      >
                        <ShadcnCheckbox
                          aria-label={t('pactor.table.selectRow')}
                          className="inline-flex items-center justify-center"
                          checked={isSelected}
                          indeterminate={
                            hasTreeData ? mixedTreeKeys.has(flat.key) : false
                          }
                          disabled={isRowSelectionDisabled(flat.row)}
                          onCheckedChange={() => toggleRow(flat)}
                        />
                      </TableCell>
                    ) : null}
                    {columns.map((column, columnIndex) => {
                      const cellContent = column.cell
                        ? renderChildren(
                            Array.isArray(column.cell)
                              ? column.cell
                              : [column.cell],
                            { row: flat.row, rowIndex },
                          )
                        : renderCellValue(
                            column.dataIndex === undefined
                              ? undefined
                              : flat.row[column.dataIndex],
                          );
                      const withTree = hasTreeData && columnIndex === 0;
                      return (
                        <TableCell
                          key={column.dataIndex ?? String(columnIndex)}
                          className={cn(
                            columnClass(
                              column,
                              scrolledX,
                              sort !== null &&
                                column.dataIndex !== undefined &&
                                sort.dataIndex === column.dataIndex,
                            ),
                            dropIndicatorClass(flat.key),
                            tier.cell,
                          )}
                          style={columnWidthStyle(column)}
                        >
                          {withTree ? (
                            <div
                              className="pactor-table-tree-cell relative flex items-center gap-1"
                              style={{
                                paddingLeft: flat.level * indentSize,
                              }}
                            >
                              {ancestors.map((ancestorKey, levelIndex) => (
                                <span
                                  key={String(ancestorKey)}
                                  aria-hidden="true"
                                  data-slot="table-indent-guide"
                                  data-active={
                                    (activeBranchKey !== null &&
                                      ancestorKey === activeBranchKey) ||
                                    undefined
                                  }
                                  style={{
                                    left: `${levelIndex * indentSize + 12}px`,
                                  }}
                                />
                              ))}
                              {flat.hasChildren ? (
                                <button
                                  type="button"
                                  data-slot="table-expand"
                                  aria-label={
                                    isExpanded
                                      ? t('pactor.table.collapseRow')
                                      : t('pactor.table.expandRow')
                                  }
                                  aria-expanded={isExpanded}
                                  onClick={() => toggleExpand(flat.key)}
                                  className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-background/80 hover:text-foreground"
                                >
                                  {lazyState === 'loading' &&
                                  !hasLoadedChildren ? (
                                    <LoaderCircle
                                      className="size-4 animate-spin"
                                      aria-hidden="true"
                                    />
                                  ) : (
                                    <Icon
                                      name="chevron-right"
                                      size="sm"
                                      className={cn(
                                        'transition-transform duration-150',
                                        isExpanded && 'rotate-90',
                                      )}
                                    />
                                  )}
                                </button>
                              ) : (
                                <span
                                  className="inline-block size-6 shrink-0"
                                  aria-hidden="true"
                                />
                              )}
                              <div className="min-w-0 flex-1">{cellContent}</div>
                            </div>
                          ) : (
                            cellContent
                          )}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                );

                if (!showPendingRow) {
                  return <Fragment key={String(flat.key)}>{rowContent}</Fragment>;
                }

                return (
                  <Fragment key={String(flat.key)}>
                    {rowContent}
                    <TableRow
                      data-slot="table-tree-pending"
                      data-pending={lazyState === 'error' ? 'error' : 'loading'}
                      className="hover:bg-transparent"
                    >
                      <TableCell colSpan={colSpan} className={cn(tier.cell)}>
                        <div
                          className="flex items-center gap-2 text-xs text-muted-foreground"
                          style={{
                            paddingLeft:
                              (flat.level + 1) * indentSize + 28,
                          }}
                        >
                          {lazyState === 'error' ? (
                            <>
                              <span className="text-destructive">
                                {t('pactor.table.loadError')}
                              </span>
                              <button
                                type="button"
                                data-slot="table-tree-retry"
                                onClick={() =>
                                  fetchChildrenFor(flat.key, flat.row)
                                }
                                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-border bg-card px-2 py-1 font-medium text-foreground transition-colors hover:bg-muted"
                              >
                                <RotateCw className="size-3" aria-hidden="true" />
                                {t('pactor.table.retry')}
                              </button>
                            </>
                          ) : (
                            <>
                              <LoaderCircle
                                className="size-3.5 animate-spin"
                                aria-hidden="true"
                              />
                              {t('pactor.table.loading')}
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  </Fragment>
                );
              })
            )}
          </TableBody>
        </ShadcnTable>
      </div>
      {pageSize !== undefined && pageSize > 0 ? (
        <div data-slot="table-pagination" className="mt-3">
          <Pagination
            total={total}
            pageSize={pageSize}
            page={current}
            align="right"
            showTotal
            onChange={goToPage}
          />
        </div>
      ) : null}
      <p className="sr-only" aria-live="polite">
        {liveMessage}
      </p>
    </div>
  );
}

function allRootKeys(
  rows: Record<string, unknown>[],
  rowKey: string,
): (string | number)[] {
  return rows.map((row, index) => rowKeyOf(row, rowKey, String(index)));
}
