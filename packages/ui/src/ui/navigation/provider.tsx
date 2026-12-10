/**
 * 导航 context / Provider：把归一化配置、active 推导、持久布局状态、
 * 浮层状态与动作集中在一处。组件不订阅路由，也不做 i18n；路由由
 * `activePath` 驱动，文案由 `labels` 注入。浮层仅由点击展开，悬停只用于
 * 图标 tooltip 与打开态高亮。
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useReducer,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from 'react';

import {
  normalizeNavigationConfig,
  normalizeNavigationItems,
  type NormalizedNavigationItem,
} from './config.js';
import { mergeNavigationLabels } from './labels.js';
import {
  buildDefaultExpanded,
  buildNavigationIndex,
  collectAncestors,
  resolveActive,
  type NavigationIndexEntry,
} from './resolve.js';
import {
  createInitialNavigationState,
  navigationReducer,
  readPersistedDisplayState,
  readPersistedExpandedNodes,
  writePersistedDisplayState,
  writePersistedExpandedNodes,
} from './state.js';
import type {
  NavigationConfig,
  NavigationDisplayState,
  NavigationItem,
  NavigationLabels,
  NavigationOverlayState,
  NavigationSize,
} from './types.js';

export interface NavigationActions {
  /** 设置持久布局状态（受控时只触发 onDisplayStateChange） */
  setDisplayState: (state: NavigationDisplayState) => void;
  /** 展开 ⇄ 收起 */
  toggleDisplayState: () => void;
  /** 切换节点展开（自动应用 single-sibling / accordion single 互斥） */
  toggleNode: (id: string) => void;
  /** 仅展开节点（已展开时保持，不清除其他节点） */
  expandNode: (id: string) => void;
  /** 打开浮层（点击触发；再次点击同一项由菜单项切换关闭） */
  openOverlay: (
    overlay: Exclude<NavigationOverlayState, 'closed'>,
    moduleId?: string | null,
  ) => void;
  /** 关闭浮层（可选焦点回归触发项） */
  closeOverlay: (options?: { restoreFocus?: boolean }) => void;
  /** 菜单项导航：绑定 onNavigate 时阻止默认跳转并回传 */
  navigate: (
    event: MouseEvent<HTMLElement>,
    item: NavigationItem,
    route?: string,
  ) => void;
  /** 菜单项触发元素登记（Esc 关闭后焦点回归） */
  registerTrigger: (moduleId: string, element: HTMLElement | null) => void;
}

export interface NavigationContextValue {
  config: ReturnType<typeof normalizeNavigationConfig>;
  items: NormalizedNavigationItem[];
  index: ReadonlyMap<string, NavigationIndexEntry>;
  size: NavigationSize;
  labels: NavigationLabels;
  activePath?: string;
  activeModuleId: string | null;
  activeMenuId: string | null;
  displayState: NavigationDisplayState;
  /** 当前打开浮层的一级模块（用于触发项高亮） */
  highlightedModuleId: string | null;
  overlayState: NavigationOverlayState;
  overlayModuleId: string | null;
  /** 每次成功导航自增，供移动端抽屉等宿主关闭临时界面 */
  navigationVersion: number;
  /** 浮层面板 id 前缀（aria-controls / aria-labelledby） */
  domIdPrefix: string;
  expandedNodeIds: ReadonlySet<string>;
  isExpanded: (id: string) => boolean;
  isActive: (id: string) => boolean;
  hasChildren: (id: string) => boolean;
  renderIcon?: (name: string) => ReactNode;
  actions: NavigationActions;
}

const NavigationContext = createContext<NavigationContextValue | null>(null);

export interface NavigationProviderProps {
  /** 导航资源树 */
  items?: NavigationItem[];
  /** 配置（缺省归一化为 Expanded / tree / middle） */
  navigation?: NavigationConfig;
  /** 当前路径：组件据此推导 active，不订阅路由 */
  activePath?: string;
  /** 尺寸档位（默认 middle） */
  size?: NavigationSize;
  /** UI 层文案（DSL 层必须注入 useI18n 结果） */
  labels?: Partial<NavigationLabels>;
  /** 受控布局状态 */
  displayState?: NavigationDisplayState;
  /** 受控状态变化回调 */
  onDisplayStateChange?: (state: NavigationDisplayState) => void;
  /** 非受控初始状态（缺省 expanded / 持久化值优先） */
  defaultState?: NavigationDisplayState;
  /** 已授予的权限标识集合；提供时按 item.permission 过滤菜单（前端兜底） */
  permissions?: readonly string[];
  /** 菜单项导航事件（提供时阻止原生跳转） */
  onNavigate?: (payload: { item: NavigationItem; route: string }) => void;
  /** 图标渲染注入（UI 层不依赖 Icon 组件） */
  renderIcon?: (name: string) => ReactNode;
  children: ReactNode;
}

/** 读取导航 context；必须在 NavigationProvider 内使用 */
export function useNavigation(): NavigationContextValue {
  const ctx = useContext(NavigationContext);
  if (ctx === null) {
    throw new Error('useNavigation 必须在 NavigationProvider 内使用');
  }
  return ctx;
}

export function NavigationProvider({
  items: rawItems,
  navigation,
  activePath,
  size = 'middle',
  labels,
  displayState: controlledDisplayState,
  onDisplayStateChange,
  defaultState,
  permissions,
  onNavigate,
  renderIcon,
  children,
}: NavigationProviderProps) {
  const config = useMemo(
    () => normalizeNavigationConfig(navigation),
    [navigation],
  );
  const permissionSet = useMemo(
    () => (permissions === undefined ? undefined : new Set(permissions)),
    [permissions],
  );
  const items = useMemo(
    () => normalizeNavigationItems(rawItems ?? [], permissionSet),
    [rawItems, permissionSet],
  );
  const index = useMemo(() => buildNavigationIndex(items), [items]);
  const active = useMemo(
    () => resolveActive(activePath, items),
    [activePath, items],
  );

  const remember = config.expanded.collapse.remember;
  const persistKey = config.expanded.collapse.persistKey;

  const [state, dispatch] = useReducer(navigationReducer, undefined, () => {
    const persisted =
      controlledDisplayState === undefined && remember
        ? readPersistedDisplayState(persistKey)
        : null;
    const initial =
      controlledDisplayState ??
      persisted ??
      defaultState ??
      config.expanded.collapse.defaultState ??
      'expanded';
    // 状态记忆：remember 时优先恢复上次节点展开集合（过滤已不存在的 id）
    const persistedNodes = remember ? readPersistedExpandedNodes(persistKey) : null;
    const expanded =
      persistedNodes !== null
        ? persistedNodes.filter((id) => index.has(id))
        : buildDefaultExpanded(
            config.expanded.defaultExpanded,
            activePath,
            items,
          );
    // 手风琴：当前 active 一级模块默认展开（single 模式下其他节由 reducer 收起）
    if (
      config.expanded.presentation.type === 'accordion' &&
      active.activeModuleId !== null
    ) {
      const entry = index.get(active.activeModuleId);
      if ((entry?.item.children?.length ?? 0) > 0) {
        expanded.push(active.activeModuleId);
      }
    }
    return createInitialNavigationState(initial, expanded);
  });

  const displayState = controlledDisplayState ?? state.displayState;
  const domIdPrefix = useId();
  const [navigationVersion, setNavigationVersion] = useState(0);

  // 供稳定回调读取最新状态（避免事件闭包过期）
  const stateRef = useRef(state);
  stateRef.current = state;
  const indexRef = useRef(index);
  indexRef.current = index;
  const configRef = useRef(config);
  configRef.current = config;
  const displayStateRef = useRef(displayState);
  displayStateRef.current = displayState;
  const controlledRef = useRef(controlledDisplayState);
  controlledRef.current = controlledDisplayState;

  const triggerRefs = useRef(new Map<string, HTMLElement>());

  /** 子级 id 集合（single-sibling / accordion single 互斥用） */
  const exclusiveIdsFor = useCallback((id: string): string[] => {
    const entry = indexRef.current.get(id);
    if (entry === undefined) {
      return [];
    }
    const cfg = configRef.current.expanded.presentation;
    if (cfg.type === 'tree' && cfg.tree.expandMode === 'single-sibling') {
      const siblings: string[] = [];
      for (const other of indexRef.current.values()) {
        if (other.parentId === entry.parentId && other.item.id !== id) {
          siblings.push(other.item.id);
        }
      }
      return siblings;
    }
    if (cfg.type === 'accordion' && cfg.accordion.mode === 'single' && entry.depth === 0) {
      return items
        .filter((item) => item.id !== id && item.children !== undefined)
        .map((item) => item.id);
    }
    return [];
  }, [items]);

  const restoreFocus = useCallback(() => {
    const moduleId = stateRef.current.overlayModuleId;
    if (moduleId !== null) {
      const element =
        triggerRefs.current.get(moduleId) ??
        Array.from(
          document.querySelectorAll<HTMLElement>(
            '[data-slot="navigation-item"][data-module-id]',
          ),
        ).find((candidate) => candidate.dataset.moduleId === moduleId);
      element?.focus();
      return;
    }
    document
      .querySelector<HTMLElement>('[data-slot="navigation"][data-layout]')
      ?.focus();
  }, []);

  // displayState 变化（含受控 prop 更新）时立即关闭临时浮层
  const prevDisplayState = useRef(displayState);
  useEffect(() => {
    if (prevDisplayState.current === displayState) {
      return;
    }
    prevDisplayState.current = displayState;
    dispatch({ type: 'highlightModule', id: null });
    dispatch({ type: 'closeOverlay' });
  }, [displayState]);

  // activePath 变化：关闭浮层，并按 active-path 策略重新展开祖先
  const prevActivePath = useRef(activePath);
  useEffect(() => {
    if (prevActivePath.current === activePath) {
      return;
    }
    prevActivePath.current = activePath;
    dispatch({ type: 'highlightModule', id: null });
    dispatch({ type: 'closeOverlay' });
    const config = configRef.current;
    const ids =
      active.activeMenuId !== null
        ? collectAncestors(items, active.activeMenuId)
        : [];
    if (
      config.expanded.presentation.type === 'accordion' &&
      active.activeModuleId !== null
    ) {
      ids.push(active.activeModuleId);
    }
    const shouldExpand =
      config.expanded.presentation.type === 'accordion' ||
      config.expanded.defaultExpanded === 'active-path';
    if (shouldExpand && ids.length > 0) {
      dispatch({ type: 'expandNodes', ids });
    }
  }, [activePath, active.activeMenuId, active.activeModuleId, items]);

  const setDisplayState = useCallback(
    (next: NavigationDisplayState) => {
      dispatch({ type: 'highlightModule', id: null });
      dispatch({ type: 'closeOverlay' });
      if (controlledRef.current !== undefined) {
        onDisplayStateChange?.(next);
        return;
      }
      dispatch({ type: 'setDisplayState', displayState: next });
      if (configRef.current.expanded.collapse.remember) {
        writePersistedDisplayState(
          next,
          configRef.current.expanded.collapse.persistKey,
        );
      }
    },
    [onDisplayStateChange],
  );

  // 状态记忆：remember 时持久化节点展开集合
  useEffect(() => {
    if (remember) {
      writePersistedExpandedNodes(state.expandedNodeIds, persistKey);
    }
  }, [remember, persistKey, state.expandedNodeIds]);

  const toggleDisplayState = useCallback(() => {
    // 收起目标态可配：collapsed 图标条 / hidden 完全隐藏
    const target = configRef.current.expanded.collapse.target;
    setDisplayState(
      displayStateRef.current === 'expanded' ? target : 'expanded',
    );
  }, [setDisplayState]);

  const toggleNode = useCallback((id: string) => {
    dispatch({ type: 'toggleNode', id, exclusiveIds: exclusiveIdsFor(id) });
  }, [exclusiveIdsFor]);

  const expandNode = useCallback((id: string) => {
    dispatch({ type: 'expandNodes', ids: [id] });
  }, []);

  const openOverlay = useCallback(
    (
      overlay: Exclude<NavigationOverlayState, 'closed'>,
      moduleId: string | null = null,
    ) => {
      dispatch({ type: 'highlightModule', id: moduleId });
      dispatch({ type: 'openOverlay', overlay, moduleId });
    },
    [],
  );

  const closeOverlay = useCallback(
    (options?: { restoreFocus?: boolean }) => {
      dispatch({ type: 'closeOverlay' });
      dispatch({ type: 'highlightModule', id: null });
      if (options?.restoreFocus === true) {
        restoreFocus();
      }
    },
    [restoreFocus],
  );

  const navigate = useCallback(
    (
      event: MouseEvent<HTMLElement>,
      item: NavigationItem,
      route?: string,
    ) => {
      if (item.disabled === true) {
        event.preventDefault();
        return;
      }
      if (route === undefined) {
        return;
      }
      if (onNavigate !== undefined) {
        event.preventDefault();
        onNavigate({ item, route });
      }
      setNavigationVersion((version) => version + 1);
      if (configRef.current.interaction.closeOnSelect) {
        dispatch({ type: 'closeOverlay' });
        dispatch({ type: 'highlightModule', id: null });
      }
    },
    [onNavigate],
  );

  const registerTrigger = useCallback(
    (moduleId: string, element: HTMLElement | null) => {
      if (element === null) {
        triggerRefs.current.delete(moduleId);
      } else {
        triggerRefs.current.set(moduleId, element);
      }
    },
    [],
  );

  const expandedNodeIds = useMemo(
    () => new Set(state.expandedNodeIds),
    [state.expandedNodeIds],
  );

  const isExpanded = useCallback(
    (id: string) => expandedNodeIds.has(id),
    [expandedNodeIds],
  );
  const isActive = useCallback(
    (id: string) =>
      id === active.activeMenuId || id === active.activeModuleId,
    [active.activeMenuId, active.activeModuleId],
  );
  const hasChildren = useCallback(
    (id: string) => (index.get(id)?.item.children?.length ?? 0) > 0,
    [index],
  );

  const actions = useMemo<NavigationActions>(
    () => ({
      setDisplayState,
      toggleDisplayState,
      toggleNode,
      expandNode,
      openOverlay,
      closeOverlay,
      navigate,
      registerTrigger,
    }),
    [
      setDisplayState,
      toggleDisplayState,
      toggleNode,
      expandNode,
      openOverlay,
      closeOverlay,
      navigate,
      registerTrigger,
    ],
  );

  const value = useMemo<NavigationContextValue>(
    () => ({
      config,
      items,
      index,
      size,
      labels: mergeNavigationLabels(labels),
      activePath,
      activeModuleId: active.activeModuleId,
      activeMenuId: active.activeMenuId,
      displayState,
      highlightedModuleId: state.highlightedModuleId,
      overlayState: state.overlayState,
      overlayModuleId: state.overlayModuleId,
      navigationVersion,
      domIdPrefix,
      expandedNodeIds,
      isExpanded,
      isActive,
      hasChildren,
      renderIcon,
      actions,
    }),
    [
      config,
      items,
      index,
      size,
      labels,
      activePath,
      active.activeModuleId,
      active.activeMenuId,
      displayState,
      state.highlightedModuleId,
      state.overlayState,
      state.overlayModuleId,
      navigationVersion,
      domIdPrefix,
      expandedNodeIds,
      isExpanded,
      isActive,
      hasChildren,
      renderIcon,
      actions,
    ],
  );

  return (
    <NavigationContext.Provider value={value}>
      {children}
    </NavigationContext.Provider>
  );
}
