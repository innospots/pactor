/**
 * 导航 context / Provider：把归一化配置、active 推导、持久布局状态、
 * 浮层状态与动作集中在一处。组件不订阅路由，也不做 i18n；路由由
 * `activePath` 驱动，文案由 `labels` 注入。浮层默认点击展开；
 * `interaction.trigger: 'hover'` 时悬停一级项按 `openDelay` 打开、
 * 指针离开导航与浮层后按 `closeDelay` 关闭。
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
  NavigationAction,
  NavigationActionMenu,
  NavigationConfig,
  NavigationDisplayState,
  NavigationItem,
  NavigationLabels,
  NavigationOverlayState,
  NavigationProfile,
  NavigationSize,
} from './types.js';

/** 固定功能动作触发载荷（route 之外的动作统一回传宿主） */
export interface NavigationActionPayload {
  /** 动作资源 id（菜单项触发时为 `动作id/菜单项id`） */
  id: string;
  action: NavigationAction;
}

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
  /**
   * 悬停触发：调度浮层打开（仅 trigger='hover' 且处于紧凑态生效）；
   * 浮层已打开时切换模块取 min(openDelay, 50)，避免扫过中间项抖动
   */
  scheduleOverlayOpen: (
    overlay: Exclude<NavigationOverlayState, 'closed'>,
    moduleId?: string | null,
  ) => void;
  /** 悬停触发：closeDelay 后关闭浮层（同时取消待执行的打开） */
  scheduleOverlayClose: () => void;
  /** 悬停触发：取消待执行的关闭（指针进入导航 / 浮层面板时调用） */
  cancelOverlayClose: () => void;
  /** 菜单项导航：绑定 onNavigate 时阻止默认跳转并回传 */
  navigate: (
    event: MouseEvent<HTMLElement>,
    item: NavigationItem,
    route?: string,
  ) => void;
  /** 菜单项触发元素登记（Esc 关闭后焦点回归） */
  registerTrigger: (moduleId: string, element: HTMLElement | null) => void;
  /** 打开固定功能菜单（自动关闭业务浮层与其他功能菜单） */
  openActionMenu: (id: string) => void;
  /** 关闭固定功能菜单 */
  closeActionMenu: () => void;
  /** 触发固定功能动作（type=action / 菜单项 action，回传宿主 onAction） */
  triggerAction: (id: string, action: NavigationAction) => void;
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
  /** 固定功能动作资源（按 id 引用） */
  actionResources: Readonly<Record<string, NavigationAction>>;
  /** 固定功能菜单资源（menuRef 引用） */
  actionMenus: Readonly<Record<string, NavigationActionMenu>>;
  /** 个人信息（profile 动作触发内容） */
  profile?: NavigationProfile;
  /** 当前打开的固定功能菜单 id（与业务浮层互斥） */
  openActionMenuId: string | null;
  actions: NavigationActions;
}

const NavigationContext = createContext<NavigationContextValue | null>(null);

const EMPTY_ACTIONS: Readonly<Record<string, NavigationAction>> = {};
const EMPTY_MENUS: Readonly<Record<string, NavigationActionMenu>> = {};

export interface NavigationProviderProps {
  /** 导航资源树 */
  items?: NavigationItem[];
  /** 配置（缺省归一化为 Expanded / tree / middle） */
  navigation?: NavigationConfig;
  /** 当前路径：组件据此推导 active，不订阅路由 */
  activePath?: string;
  /** 尺寸档位（默认 md；DSL 层由 ControlSize 映射 small→sm / middle→md / large→lg） */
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
  /** 固定功能动作资源（regions 的 ref 按 id 引用） */
  actions?: Record<string, NavigationAction>;
  /** 固定功能菜单资源（动作 menuRef / 菜单项 menuRef 引用） */
  actionMenus?: Record<string, NavigationActionMenu>;
  /** 个人信息（profile 动作触发内容） */
  profile?: NavigationProfile;
  /** 固定功能动作触发（route 之外的 action 统一回传） */
  onAction?: (payload: NavigationActionPayload) => void;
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
  size = 'md',
  labels,
  displayState: controlledDisplayState,
  onDisplayStateChange,
  defaultState,
  permissions,
  onNavigate,
  actions: actionResources,
  actionMenus,
  profile,
  onAction,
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

  // 悬停触发计时器：打开 / 关闭各一个；点击路径与卸载时统一清理
  const hoverOpenTimerRef = useRef<number | null>(null);
  const hoverCloseTimerRef = useRef<number | null>(null);
  const clearHoverTimers = useCallback(() => {
    if (hoverOpenTimerRef.current !== null) {
      window.clearTimeout(hoverOpenTimerRef.current);
      hoverOpenTimerRef.current = null;
    }
    if (hoverCloseTimerRef.current !== null) {
      window.clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
    }
  }, []);
  useEffect(() => clearHoverTimers, [clearHoverTimers]);

  /** 悬停开合仅在 hover 触发且处于紧凑态（Rail 布局 / 收起态）时生效 */
  const hoverOverlayEnabled = useCallback(
    () =>
      configRef.current.interaction.trigger === 'hover' &&
      (configRef.current.layout === 'rail' ||
        displayStateRef.current === 'collapsed'),
    [],
  );

  const scheduleOverlayOpen = useCallback(
    (
      overlay: Exclude<NavigationOverlayState, 'closed'>,
      moduleId: string | null = null,
    ) => {
      if (!hoverOverlayEnabled()) {
        return;
      }
      const current = stateRef.current;
      if (
        current.overlayState === overlay &&
        current.overlayModuleId === moduleId
      ) {
        // 已在目标浮层：仅取消待执行的关闭
        if (hoverCloseTimerRef.current !== null) {
          window.clearTimeout(hoverCloseTimerRef.current);
          hoverCloseTimerRef.current = null;
        }
        return;
      }
      clearHoverTimers();
      // 浮层已打开时切换模块用短延迟，避免指针扫过中间项时抖动
      const openDelay = configRef.current.interaction.openDelay;
      const delay =
        current.overlayState !== 'closed' ? Math.min(openDelay, 50) : openDelay;
      hoverOpenTimerRef.current = window.setTimeout(() => {
        hoverOpenTimerRef.current = null;
        if (!hoverOverlayEnabled()) {
          return;
        }
        dispatch({ type: 'highlightModule', id: moduleId });
        dispatch({ type: 'openOverlay', overlay, moduleId });
      }, delay);
    },
    [clearHoverTimers, hoverOverlayEnabled],
  );

  const scheduleOverlayClose = useCallback(() => {
    if (configRef.current.interaction.trigger !== 'hover') {
      return;
    }
    if (
      hoverOpenTimerRef.current === null &&
      stateRef.current.overlayState === 'closed'
    ) {
      return;
    }
    clearHoverTimers();
    hoverCloseTimerRef.current = window.setTimeout(() => {
      hoverCloseTimerRef.current = null;
      dispatch({ type: 'closeOverlay' });
      dispatch({ type: 'highlightModule', id: null });
    }, configRef.current.interaction.closeDelay);
  }, [clearHoverTimers]);

  const cancelOverlayClose = useCallback(() => {
    if (hoverCloseTimerRef.current !== null) {
      window.clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
    }
  }, []);

  const openOverlay = useCallback(
    (
      overlay: Exclude<NavigationOverlayState, 'closed'>,
      moduleId: string | null = null,
    ) => {
      clearHoverTimers();
      dispatch({ type: 'highlightModule', id: moduleId });
      dispatch({ type: 'openOverlay', overlay, moduleId });
    },
    [clearHoverTimers],
  );

  const closeOverlay = useCallback(
    (options?: { restoreFocus?: boolean }) => {
      clearHoverTimers();
      dispatch({ type: 'closeOverlay' });
      dispatch({ type: 'highlightModule', id: null });
      if (options?.restoreFocus === true) {
        restoreFocus();
      }
    },
    [clearHoverTimers, restoreFocus],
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
      dispatch({ type: 'closeActionMenu' });
      if (configRef.current.interaction.closeOnSelect) {
        dispatch({ type: 'closeOverlay' });
        dispatch({ type: 'highlightModule', id: null });
      }
    },
    [onNavigate],
  );

  const openActionMenu = useCallback((id: string) => {
    dispatch({ type: 'openActionMenu', id });
  }, []);

  const closeActionMenu = useCallback(() => {
    dispatch({ type: 'closeActionMenu' });
  }, []);

  const onActionRef = useRef(onAction);
  onActionRef.current = onAction;
  const triggerAction = useCallback((id: string, action: NavigationAction) => {
    if (action.disabled === true) {
      return;
    }
    onActionRef.current?.({ id, action });
  }, []);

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
      scheduleOverlayOpen,
      scheduleOverlayClose,
      cancelOverlayClose,
      navigate,
      registerTrigger,
      openActionMenu,
      closeActionMenu,
      triggerAction,
    }),
    [
      setDisplayState,
      toggleDisplayState,
      toggleNode,
      expandNode,
      openOverlay,
      closeOverlay,
      scheduleOverlayOpen,
      scheduleOverlayClose,
      cancelOverlayClose,
      navigate,
      registerTrigger,
      openActionMenu,
      closeActionMenu,
      triggerAction,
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
      actionResources: actionResources ?? EMPTY_ACTIONS,
      actionMenus: actionMenus ?? EMPTY_MENUS,
      profile,
      openActionMenuId: state.openActionMenuId,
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
      state.openActionMenuId,
      navigationVersion,
      domIdPrefix,
      expandedNodeIds,
      isExpanded,
      isActive,
      hasChildren,
      renderIcon,
      actionResources,
      actionMenus,
      profile,
      actions,
    ],
  );

  return (
    <NavigationContext.Provider value={value}>
      {children}
    </NavigationContext.Provider>
  );
}
