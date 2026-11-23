/**
 * useMenuInteractive — YdMenu 交互逻辑 Composables
 *
 * 提取自 menu.vue 的交互状态与事件处理函数：
 * - 子菜单展开/收起（点击、悬停）
 * - 下拉定位计算（含瀑布式布局）
 * - 键盘导航
 * - 异步子菜单加载
 * - 点击外部关闭
 * - 滚动定位更新
 */

import { computed, inject, nextTick, onUnmounted, ref, shallowRef, watch } from "vue";
import { routerKey } from "vue-router";
import { cn, debounce } from "../utils/core";
import { onEvent } from "../utils/event-registry";
import { logger } from "../utils/logger";
import type { ComponentSize } from "../types";
import { useMenuMasonry } from "./use-menu-masonry";
import { useMenuPopover } from "./use-menu-popover";

const menuLogger = logger.create("menu");

/** Local MenuItem type matching YdMenu component's interface */
export interface MenuItem {
  label: string;
  key: string;
  icon?: string | { component: string; props?: Record<string, unknown> };
  disabled?: boolean;
  route?: string;
  badge?: string | number;
  badgeType?: "primary" | "success" | "warning" | "danger" | "info";
  image?: string;
  children?: MenuItem[] | (() => Promise<MenuItem[]>);
  extra?: unknown;
  permission?: string | string[];
  hidden?: boolean;
  /** Internal: icon load error state (managed by composable) */
  _iconError?: boolean;
  /** Internal: async children loading state (managed by composable) */
  _loading?: boolean;
  raw?: Record<string, unknown>;
}

/**
 * Props accepted by the composable — must be reactive (pass the component's props object directly)
 */
export interface MenuInteractiveProps {
  mode: "vertical" | "horizontal";
  collapsed: boolean;
  waterfall: boolean;
  imageStyle?: "default" | "category" | "elegant";
  router: boolean;
  size?: ComponentSize;
  popupAlign: "trigger" | "container";
  keyboardNavigation: boolean;
  popupOffsetX?: number;
  popupOffsetY?: number;
  /** 弹出层固定顶部位置（px），设置后弹出层将忽略触发元素位置，统一使用该值作为 top */
  popupFixedTop?: number;
  /** 弹窗底部偏移量（px），正值减小弹窗高度，负值增大弹窗高度，默认 0 */
  popupHeightOffset?: number;
  /** 弹窗内边距（px），默认 16 */
  dropdownPadding?: number;
  /** 列间距（px），默认 16 */
  dropdownGap?: number;
  /** 列最小宽度（px），默认 140 */
  dropdownMinColWidth?: number;
  /** 弹窗最小宽度（px），默认 200 */
  dropdownMinPopupWidth?: number;
  /** 弹窗最大宽度（px），默认 800 */
  dropdownMaxWidth?: number;
  /** Card 边框宽度（px），默认 2（1px × 2） */
  dropdownCardBorder?: number;
  /** 自定义断点配置，覆盖默认渐进式比例 */
  dropdownBreakpoints?: Array<{ threshold: number; ratio: number }>;
  /** 瀑布流布局算法: auto-自适应网格, classic-经典多列, masonry-智能分配(列间等高)，默认 auto */
  layout?: "auto" | "classic" | "masonry";
}

export function useMenuInteractive(
  /** Reactive props object (pass whole props from component — Vue's defineProps is reactive) */
  props: MenuInteractiveProps,
  /** Emit function from component */
  emit: {
    (e: "update:modelValue", value: string): void;
    (e: "select", item: MenuItem): void;
    (e: "icon-error", item: MenuItem, error: Event): void;
  },
  /** BEM namespace function `e()` */
  e: (className: string) => string,
  /** Getter for current items — uses composable's internal ref by default, but can be overridden for computed items */
  getItems: () => MenuItem[],
) {
  // ========== Router (vue-router may not be installed) ==========
  // Use inject() with a default value to suppress the dev-mode "injection not found" warning
  const router = inject(routerKey, null);

  // ========== State ==========
  const activeSubmenu = ref<string | null>(null);
  const menuRef = ref<HTMLElement>();
  /** RTL 下另有 `rtlRight`（锚点距视口右边缘），消费方按书写方向二选一 */
  const submenuPositions = ref<Record<string, { top: number; left: number; rtlRight?: number }>>(
    {},
  );

  let closeTimer: ReturnType<typeof setTimeout> | null = null;
  const focusedIndex = shallowRef(-1);
  const asyncChildrenCache = ref<Record<string, MenuItem[]>>({});
  const asyncChildrenLoading = ref<Record<string, boolean>>({});
  const dropdownContainerRef = ref<HTMLElement | null>(null);

  /**
   * 指定子菜单的二级分组数（弹窗宽度列数钳制用，与渲染数据同源）。
   */
  function getGroupCount(key: string): number {
    const topItem = getItems().find((item) => item.key === key);
    return topItem ? getItemChildren(topItem).length : 0;
  }

  /**
   * 当前激活子菜单的二级分组数 —— masonry 列数与弹窗宽度列数钳制的**同源口径**。
   * 依赖 asyncChildrenCache（经 getItemChildren 读取）：异步 children 解析完成后自动更新，
   * 驱动弹窗宽度重算与瀑布流重排（此前异步场景组数被冻结在打开瞬间的 0，布局静默失效）。
   */
  const activeGroupCount = computed(() =>
    activeSubmenu.value ? getGroupCount(activeSubmenu.value) : 0,
  );

  // 弹出层定位职责外移（P3.6）：宽度/位置计算与渲染期只读缓存
  const { dropdownStyleCache, getDropdownStyle, computeDropdownStyle, clearStyleCache } =
    useMenuPopover({ props, submenuPositions, menuRef, getGroupCount });

  // ========== Masonry Layout ==========
  const masonryColumnCount = computed(() => Math.min(4, Math.max(1, activeGroupCount.value || 1)));

  /**
   * v-for 内模板 ref 归一化：menu.vue 的 dropdownContainerRef 挂在顶层菜单项 v-for 里，
   * Vue 会把它绑定成**元素数组**（单弹层场景恒为 [el] 或 null）。不归一化则
   * container.clientWidth 为 undefined、列宽 NaN，masonry 布局静默失效（实测缺陷，2026-11 修复）。
   */
  const masonryContainer = computed<HTMLElement | null>(() => {
    const raw = dropdownContainerRef.value as unknown;
    if (Array.isArray(raw)) return (raw[0] as HTMLElement) ?? null;
    return (raw as HTMLElement) ?? null;
  });

  const {
    positions: masonryPositions,
    containerHeight: masonryContainerHeight,
    recalculate: recalculateMasonry,
    reset: resetMasonry,
  } = useMenuMasonry({
    containerRef: masonryContainer,
    columnCount: masonryColumnCount,
    columnGap: props.dropdownGap ?? 12,
    rowGap: props.dropdownGap ?? 12,
    itemCount: activeGroupCount,
  });

  /**
   * Masonry layout style for the dropdown grid container
   */
  const dropdownMasonryStyle = computed(() => {
    if (props.layout !== "masonry" || !activeSubmenu.value) return {};
    return {
      position: "relative" as const,
      height: `${masonryContainerHeight.value}px`,
    };
  });

  /**
   * Get masonry position for a specific group index
   */
  function getMasonryItemStyle(index: number) {
    if (props.layout !== "masonry") return {};
    const pos = masonryPositions.value[index];
    if (!pos) return {};
    return {
      position: "absolute" as const,
      top: `${pos.top}px`,
      left: `${pos.left}px`,
      width: `${pos.width}px`,
    };
  }

  // ========== Async Children Helpers ==========
  function resolveChildren(item: MenuItem): MenuItem[] | null {
    if (!item.children) return null;
    if (typeof item.children === "function") return null;
    return item.children;
  }

  async function loadAsyncChildren(item: MenuItem): Promise<void> {
    if (typeof item.children !== "function") return;
    item._loading = true;
    try {
      const children = await item.children();
      item.children = children;
    } catch (error) {
      menuLogger.warn(`Failed to load children for "${item.label}":`, error);
      item.children = [];
    } finally {
      item._loading = false;
    }
  }

  function handleIconError(item: MenuItem, event: Event) {
    item._iconError = true;
    emit("icon-error", item, event);
  }

  // ========== Keyboard Navigation ==========
  function handleKeydown(event: KeyboardEvent) {
    if (!props.keyboardNavigation) return;

    const allItems = getItems().filter((item) => !item.hidden);
    if (allItems.length === 0) return;

    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        focusedIndex.value = (focusedIndex.value + 1) % allItems.length;
        focusMenuItem(focusedIndex.value);
        break;
      case "ArrowUp":
        event.preventDefault();
        focusedIndex.value = (focusedIndex.value - 1 + allItems.length) % allItems.length;
        focusMenuItem(focusedIndex.value);
        break;
      case "Enter":
      case " ":
        event.preventDefault();
        if (focusedIndex.value >= 0 && focusedIndex.value < allItems.length) {
          const item = allItems[focusedIndex.value]!;
          if (item.children?.length) {
            toggleSubmenu(item.key);
          } else {
            handleSelect(item);
          }
        }
        break;
      case "Escape":
        event.preventDefault();
        if (activeSubmenu.value) {
          activeSubmenu.value = null;
        }
        break;
    }
  }

  function focusMenuItem(index: number) {
    const allItems = getItems().filter((item) => !item.hidden);
    const item = allItems[index];
    if (!item) return;

    const el = menuRef.value?.querySelector(
      `[data-menu-key="${CSS.escape(item.key)}"]`,
    ) as HTMLElement;
    if (el) {
      el.focus();
      el.scrollIntoView({ block: "nearest" });
    }
  }

  // ========== Async Children Resolution ==========
  function hasChildren(item: MenuItem): boolean {
    if (!item.children) return false;
    if (Array.isArray(item.children)) return item.children.length > 0;
    return true;
  }

  function getItemChildren(item: MenuItem): MenuItem[] {
    if (!item.children) return [];
    if (Array.isArray(item.children)) return item.children;
    return asyncChildrenCache.value[item.key] || [];
  }

  async function resolveAsyncChildren(item: MenuItem): Promise<void> {
    if (!item.children || Array.isArray(item.children)) return;
    if (asyncChildrenCache.value[item.key]) return;
    if (asyncChildrenLoading.value[item.key]) return;

    asyncChildrenLoading.value[item.key] = true;
    try {
      const resolved = await item.children();
      asyncChildrenCache.value[item.key] = resolved;
    } catch (e) {
      menuLogger.warn(`Failed to load async children for "${item.key}":`, e);
      asyncChildrenCache.value[item.key] = [];
    } finally {
      asyncChildrenLoading.value[item.key] = false;
    }
  }

  function ensureChildrenLoaded(item: MenuItem): void {
    if (item.children && !Array.isArray(item.children) && !asyncChildrenCache.value[item.key]) {
      void resolveAsyncChildren(item);
    }
  }

  // ========== Computed ==========
  const menuClasses = computed(() =>
    cn(
      "yd-menu",
      `yd-menu--${props.mode}`,
      props.collapsed && "yd-menu--collapsed",
      props.size && `yd-menu--${props.size}`,
    ),
  );

  const dropdownGridClasses = computed(() =>
    cn(
      e("dropdown-grid"),
      props.layout === "classic" && `${e("dropdown-grid")}--classic`,
      props.imageStyle === "elegant" && `${e("dropdown-grid")}--image-elegant`,
      props.imageStyle !== "default" &&
        props.imageStyle !== "elegant" &&
        `${e("dropdown-grid")}--image-category`,
      props.layout === "masonry" && `${e("dropdown-grid")}--masonry`,
    ),
  );

  /**
   * Dynamic grid style for classic mode: override column-count based on actual group count.
   * When groups < 4, reduce columns to avoid empty whitespace.
   * When masonry mode is enabled, use masonry style instead.
   */
  const dropdownGridStyle = computed(() => {
    if (!activeSubmenu.value) return {};

    // Masonry mode: use masonry style
    if (props.layout === "masonry") {
      return dropdownMasonryStyle.value;
    }

    // Classic mode: override column-count
    if (props.layout !== "classic") return {};
    const topItem = getItems().find((item) => item.key === activeSubmenu.value);
    if (!topItem) return {};
    const groupCount = getItemChildren(topItem).length;
    if (groupCount <= 0 || groupCount >= 4) return {};
    return { columnCount: groupCount };
  });

  // ========== Masonry Group Count Watcher ==========
  watch(activeSubmenu, (newKey) => {
    if (props.layout !== "masonry") return;
    if (!newKey) {
      // 弹层关闭：清空布局状态，杜绝再次打开（含切换到其他子菜单）时首帧串用旧定位
      resetMasonry();
      return;
    }
    // 组数已经由 activeGroupCount 响应式流动；这里显式重排一次，
    // 覆盖「切换前后组数相同、itemCount 的 watch 不触发」的场景
    void nextTick(() => {
      recalculateMasonry();
    });
  });

  // 组数变化（异步 children 解析、外部数据更新）时重算该弹窗的定位样式缓存：
  // 弹窗宽度口径依赖组数（方案 B'），缓存不同步会出现「组已变、宽未变」的陈旧弹窗
  watch(activeGroupCount, (count, prev) => {
    const key = activeSubmenu.value;
    if (!key || count === prev) return;
    if (submenuPositions.value[key]) {
      dropdownStyleCache.value[key] = computeDropdownStyle(key);
    }
  });

  // ========== Selection & Navigation ==========
  function handleSelect(item: MenuItem) {
    if (item.disabled) return;
    emit("update:modelValue", item.key);
    emit("select", item);
    if (props.router && item.route) {
      void router?.push(item.route);
    }
    if (props.mode === "horizontal" || props.waterfall) activeSubmenu.value = null;
  }

  function findItemByKey(key: string, items?: MenuItem[]): MenuItem | undefined {
    const source = items || getItems();
    for (const item of source || []) {
      if (item.key === key) return item;
      const children = Array.isArray(item.children) ? item.children : [];
      if (children.length > 0) {
        const found = findItemByKey(key, children);
        if (found) return found;
      }
    }
    return undefined;
  }

  function toggleSubmenu(key: string) {
    if (props.mode === "horizontal") return;
    const isOpening = activeSubmenu.value !== key;
    activeSubmenu.value = isOpening ? key : null;
    if (isOpening) {
      updateSubmenuPosition(key);
      const item = findItemByKey(key);
      if (item) ensureChildrenLoaded(item);
    }
  }

  // ========== Hover / Enter / Leave ==========
  function handleSubmenuEnter(key: string) {
    if (closeTimer) {
      clearTimeout(closeTimer);
      closeTimer = null;
    }
    if (props.mode === "horizontal" || props.waterfall) {
      updateSubmenuPosition(key);
      activeSubmenu.value = key;
      const item = findItemByKey(key);
      if (item) ensureChildrenLoaded(item);
    }
  }

  function handleSubmenuLeave(key: string) {
    if ((props.mode === "horizontal" || props.waterfall) && activeSubmenu.value === key) {
      closeTimer = setTimeout(() => {
        activeSubmenu.value = null;
        closeTimer = null;
      }, 200);
    }
  }

  // ========== Positioning ==========
  function updateSubmenuPosition(key: string) {
    if (!menuRef.value) return;
    const submenuEl = menuRef.value.querySelector(
      `[data-submenu="${CSS.escape(key)}"]`,
    ) as HTMLElement;
    if (!submenuEl) return;
    const titleEl = submenuEl.querySelector(`.${e("submenu-title")}`) as HTMLElement;
    const rect = titleEl ? titleEl.getBoundingClientRect() : submenuEl.getBoundingClientRect();
    // RTL 下子菜单要向**相反一侧**展开，而物理坐标只能表达"距左边缘多少"。
    // 因此同时记录 `rtlRight`（距右边缘多少），由消费方按方向二选一。
    // 这不改任何定位数学 —— 两套坐标都是同一个 rect 的直接换算。
    const viewportWidth = typeof window !== "undefined" ? window.innerWidth : 0;
    if (props.waterfall && props.mode === "vertical") {
      // LTR：从父项**右边缘**向右展开；RTL：从父项**左边缘**向左展开
      submenuPositions.value[key] = {
        top: rect.top,
        left: rect.right,
        rtlRight: viewportWidth - rect.left,
      };
    } else {
      // LTR：从父项**左边缘**向下展开；RTL：从父项**右边缘**向下展开
      submenuPositions.value[key] = {
        top: rect.bottom,
        left: rect.left,
        rtlRight: viewportWidth - rect.right,
      };
    }
    // 计算时机前移：菜单打开（toggleSubmenu/handleSubmenuEnter）与滚动（handleScroll）时，
    // 这里的 DOM 已就绪，一次性算好完整样式并写入缓存；渲染期 getDropdownStyle 直接读缓存，
    // 不再逐帧触发 querySelector/getBoundingClientRect 引发的 reflow。
    dropdownStyleCache.value[key] = computeDropdownStyle(key);
  }

  // ========== Click Outside ==========
  function handleClickOutside(event: MouseEvent) {
    if (props.mode === "vertical" && !props.waterfall) return;
    if (activeSubmenu.value === null) return;
    const isInsideMenu = menuRef.value && menuRef.value.contains(event.target as Node);
    const localDropdowns = menuRef.value?.querySelectorAll(`.${e("dropdown")}`) ?? [];
    const teleportedDropdowns = document.querySelectorAll(`.${e("dropdown")}`);
    let isInsideDropdown = false;
    const checkContains = (el: Element) => {
      if (el.contains(event.target as Node)) isInsideDropdown = true;
    };
    localDropdowns.forEach(checkContains);
    if (!isInsideDropdown) {
      teleportedDropdowns.forEach(checkContains);
    }
    if (!isInsideMenu && !isInsideDropdown) activeSubmenu.value = null;
  }

  // ========== Scroll ==========
  function handleScroll() {
    if (activeSubmenu.value) {
      const openMenus = Object.keys(submenuPositions.value);
      openMenus.forEach((key) => {
        updateSubmenuPosition(key);
      });
    }
  }

  const debouncedScrollHandler = debounce(handleScroll, 100);

  // ========== Dropdown Style Cache Invalidation ==========

  // 菜单关闭：已展开的面板随之卸载、不再渲染，清空缓存以释放内存并避免脏数据残留
  watch(activeSubmenu, (key) => {
    if (!key) {
      clearStyleCache();
    }
  });

  /** 窗口尺寸变化会使基于 getBoundingClientRect / window.innerWidth 计算的定位失效 */
  function handleResize() {
    // 清空缓存并重算已打开子菜单的位置，使面板适配新尺寸（清空会触发渲染期重新读取）
    clearStyleCache();
    const openMenus = Object.keys(submenuPositions.value);
    openMenus.forEach((key) => updateSubmenuPosition(key));
    // 瀑布流定位基于容器宽度测量，窗口尺寸变化后需要重排
    if (props.layout === "masonry" && activeSubmenu.value) {
      recalculateMasonry();
    }
  }

  // ========== Lifecycle ==========
  const unsubscribeClick = onEvent("click", (e) => handleClickOutside(e as MouseEvent));
  const unsubscribeScroll = onEvent("scroll", debouncedScrollHandler, true);
  const unsubscribeResize = onEvent("resize", handleResize);

  onUnmounted(() => {
    unsubscribeClick();
    unsubscribeScroll();
    unsubscribeResize();
    debouncedScrollHandler.cancel();
    if (closeTimer) {
      clearTimeout(closeTimer);
      closeTimer = null;
    }
  });

  // ========== Return ==========
  return {
    activeSubmenu,
    menuRef,
    submenuPositions,
    focusedIndex,
    asyncChildrenCache,
    asyncChildrenLoading,
    handleKeydown,
    focusMenuItem,
    hasChildren,
    getItemChildren,
    ensureChildrenLoaded,
    handleSelect,
    findItemByKey,
    toggleSubmenu,
    handleSubmenuEnter,
    handleSubmenuLeave,
    updateSubmenuPosition,
    getDropdownStyle,
    handleClickOutside,
    handleIconError,
    resolveChildren,
    loadAsyncChildren,
    resolveAsyncChildren,
    menuClasses,
    dropdownGridClasses,
    dropdownGridStyle,
    // Masonry layout
    dropdownContainerRef,
    getMasonryItemStyle,
    recalculateMasonry,
    masonryContainerHeight,
  };
}
