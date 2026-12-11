/**
 * 导航内核状态：reducer（持久状态与临时浮层状态分离）与 localStorage
 * 持久化。全部浏览器 API 访问均 try/catch + SSR 守卫，存储不可用时自动
 * 降级为内存态。
 */
import type {
  NavigationDisplayState,
  NavigationOverlayState,
} from './types.js';

export const navigationStoragePrefix = 'pactor.navigation:';

export interface NavigationState {
  /** 持久布局状态（Expanded 的展开 / 收起 / 隐藏） */
  displayState: NavigationDisplayState;
  /** 树 / 手风琴节点展开集合（共享） */
  expandedNodeIds: string[];
  /** 当前打开浮层对应的一级模块（仅驱动触发项高亮，绝不写 active） */
  highlightedModuleId: string | null;
  /** 浮层状态 */
  overlayState: NavigationOverlayState;
  /** 浮层对应的一级模块（primary / secondary 时存在） */
  overlayModuleId: string | null;
  /** 当前打开的固定功能菜单（actionMenus 的 id）；与业务浮层互斥 */
  openActionMenuId: string | null;
}

export type NavigationAction =
  | { type: 'setDisplayState'; displayState: NavigationDisplayState }
  | { type: 'setExpandedNodes'; ids: string[] }
  | {
      type: 'toggleNode';
      id: string;
      /** single-sibling / accordion single 时需同时收起的同层节点 */
      exclusiveIds?: string[];
    }
  | { type: 'expandNodes'; ids: string[] }
  | { type: 'highlightModule'; id: string | null }
  | {
      type: 'openOverlay';
      overlay: Exclude<NavigationOverlayState, 'closed'>;
      moduleId: string | null;
    }
  | { type: 'closeOverlay' }
  | { type: 'openActionMenu'; id: string }
  | { type: 'closeActionMenu' };

export function createInitialNavigationState(
  displayState: NavigationDisplayState,
  expandedNodeIds: string[] = [],
): NavigationState {
  return {
    displayState,
    expandedNodeIds: [...new Set(expandedNodeIds)],
    highlightedModuleId: null,
    overlayState: 'closed',
    overlayModuleId: null,
    openActionMenuId: null,
  };
}

function withoutIds(current: readonly string[], remove: readonly string[]): string[] {
  const removeSet = new Set(remove);
  return current.filter((id) => !removeSet.has(id));
}

export function navigationReducer(
  state: NavigationState,
  action: NavigationAction,
): NavigationState {
  switch (action.type) {
    case 'setDisplayState':
      return state.displayState === action.displayState
        ? state
        : { ...state, displayState: action.displayState };
    case 'setExpandedNodes':
      return { ...state, expandedNodeIds: [...new Set(action.ids)] };
    case 'expandNodes': {
      const next = new Set(state.expandedNodeIds);
      for (const id of action.ids) {
        next.add(id);
      }
      return { ...state, expandedNodeIds: [...next] };
    }
    case 'toggleNode': {
      if (state.expandedNodeIds.includes(action.id)) {
        return {
          ...state,
          expandedNodeIds: state.expandedNodeIds.filter((id) => id !== action.id),
        };
      }
      const exclusive = action.exclusiveIds ?? [];
      return {
        ...state,
        expandedNodeIds: [
          ...withoutIds(state.expandedNodeIds, exclusive.filter((id) => id !== action.id)),
          action.id,
        ],
      };
    }
    case 'highlightModule':
      return state.highlightedModuleId === action.id
        ? state
        : { ...state, highlightedModuleId: action.id };
    case 'openOverlay':
      if (
        state.overlayState === action.overlay &&
        state.overlayModuleId === action.moduleId
      ) {
        return state;
      }
      return {
        ...state,
        overlayState: action.overlay,
        overlayModuleId: action.moduleId,
        // 业务浮层与固定功能菜单互斥
        openActionMenuId: null,
      };
    case 'closeOverlay':
      if (state.overlayState === 'closed' && state.overlayModuleId === null) {
        return state;
      }
      return { ...state, overlayState: 'closed', overlayModuleId: null };
    case 'openActionMenu':
      if (state.openActionMenuId === action.id) {
        return state;
      }
      return {
        ...state,
        openActionMenuId: action.id,
        // 功能菜单打开时关闭业务浮层与高亮
        overlayState: 'closed',
        overlayModuleId: null,
        highlightedModuleId: null,
      };
    case 'closeActionMenu':
      if (state.openActionMenuId === null) {
        return state;
      }
      return { ...state, openActionMenuId: null };
    default:
      return state;
  }
}

/** localStorage key：`pactor.navigation:<persistKey|default>` */
export function navigationStorageKey(persistKey?: string): string {
  return `${navigationStoragePrefix}${persistKey ?? 'default'}`;
}

function getStorage(): Storage | null {
  try {
    if (typeof window === 'undefined' || window.localStorage === undefined) {
      return null;
    }
    return window.localStorage;
  } catch {
    return null;
  }
}

/** 读取持久化布局状态；不可用 / 非法值返回 null */
export function readPersistedDisplayState(
  persistKey?: string,
): NavigationDisplayState | null {
  try {
    const value = getStorage()?.getItem(navigationStorageKey(persistKey));
    if (value === 'expanded' || value === 'collapsed' || value === 'hidden') {
      return value;
    }
    return null;
  } catch {
    return null;
  }
}

/** 写入持久化布局状态；异常静默降级（不抛错） */
export function writePersistedDisplayState(
  state: NavigationDisplayState,
  persistKey?: string,
): void {
  try {
    getStorage()?.setItem(navigationStorageKey(persistKey), state);
  } catch {
    // 隐私模式 / 配额满：仅内存态
  }
}

/** 节点展开集合的存储 key（与布局状态同 persistKey 命名空间） */
function expandedNodesStorageKey(persistKey?: string): string {
  return `${navigationStorageKey(persistKey)}:nodes`;
}

/** 读取持久化的节点展开集合；不可用 / 非法值返回 null */
export function readPersistedExpandedNodes(
  persistKey?: string,
): string[] | null {
  try {
    const raw = getStorage()?.getItem(expandedNodesStorageKey(persistKey));
    if (raw === null || raw === undefined) {
      return null;
    }
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((id): id is string => typeof id === 'string');
    }
    return null;
  } catch {
    return null;
  }
}

/** 写入持久化节点展开集合；异常静默降级（不抛错） */
export function writePersistedExpandedNodes(
  ids: readonly string[],
  persistKey?: string,
): void {
  try {
    getStorage()?.setItem(
      expandedNodesStorageKey(persistKey),
      JSON.stringify([...new Set(ids)]),
    );
  } catch {
    // 隐私模式 / 配额满：仅内存态
  }
}
