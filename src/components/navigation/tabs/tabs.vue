<template>
  <div :class="tabsClasses" role="tablist" :aria-label="ariaLabel" @keydown="handleKeydown">
    <YdTabBar
      :tabs="mergedTabs"
      :model-value="modelValue"
      :virtual-scroll="virtualScroll"
      :item-height="itemHeight"
      :max-height="maxHeight"
      :editable="editable"
      :effective-theme="effectiveTheme"
      :sanitize-label="sanitizeLabel"
      :empty-state="emptyState"
      :tooltip-refresh="tooltipRefresh"
      :tooltip-close="tooltipClose"
      :suppress-tooltip="contextMenuVisible"
      :tab-id-prefix="uidPrefix"
      :panel-id="hasPanel ? panelId : undefined"
      @tab-click="(tab) => emit('update:modelValue', tab.key)"
      @tab-close="(tab) => emit('edit', 'remove', tab)"
      @add="emit('edit', 'add')"
      @context-menu="openContextMenu"
      @drag-start="(index, tab) => emit('drag-start', index, tab)"
      @drag-end="(payload) => emit('drag-end', payload)"
      @reorder="handleReorder"
      @refresh="(tab) => emit('refresh', tab)"
    >
      <template #empty>
        <slot name="empty" />
      </template>
    </YdTabBar>

    <YdTabContent :no-content="props.noContent" :panel-id="panelId" :active-tab-id="activeTabId">
      <slot />
    </YdTabContent>

    <YdTabContextMenu
      :visible="contextMenuVisible"
      :style="contextMenuStyle"
      :items="contextMenuItems"
      :current-tab="contextTab"
      @select="handleCtxSelect"
      @close="closeContextMenu"
    >
      <template v-if="$slots['context-menu']" #default="{ tab, actions }">
        <slot name="context-menu" :tab="tab" :actions="actions" />
      </template>
    </YdTabContextMenu>
  </div>
</template>

<script setup lang="ts">
import "./tabs.css";
import { computed, onUnmounted, ref, useId, watch } from "vue";
import { cn } from "../../../utils/core";
import type { TabItem } from "../../../types";
import { useTabPersistence } from "../../../composables/use-tab-persistence";
import { useConfig } from "../../../composables/use-config";
import YdTabBar from "./tab-bar.vue";
import YdTabContent from "./tab-content.vue";
import YdTabContextMenu from "./tab-context-menu.vue";
import { Z_INDEX } from "../../../styles/tokens";
import { logger } from "../../../utils/logger";
import { onEvent } from "../../../utils/event-registry";

defineOptions({ name: "YdTabs" });

// ============================================
// Props & Emits
// ============================================

interface Props {
  modelValue?: string;
  modelTabs?: TabItem[];
  items?: TabItem[];
  type?:
    | "line"
    | "card"
    | "segment"
    | "border-card"
    | "chrome"
    | "rounded"
    | "minimal"
    | "envelope"
    | "glass";
  editable?: boolean;
  /** 本地覆盖主题（不传则跟随 ConfigProvider），§9.10.1 只读本地覆盖 */
  theme?: "light" | "dark" | "corporate";
  storageKey?: string;
  virtualScroll?: boolean;
  itemHeight?: number;
  /** 标签栏最大高度（px）；不传则不限高 */
  maxHeight?: number;
  keyboardNavigation?: boolean;
  emptyState?: "default" | "none" | "slot";
  warnOnDuplicateKey?: boolean;
  closeBehavior?: "select-prev" | "select-next" | "none";
  /** 标签文本 HTML 清洗（默认开）。⚠️ 逃生口仅供静态文案：关闭后 label 将以
   *  v-html 原样注入，含用户输入时是 XSS 注入点 */
  sanitizeLabel?: boolean;
  ariaLabel?: string;
  noContent?: boolean;
  /** 是否在 tooltip 中显示刷新按钮 */
  tooltipRefresh?: boolean;
  /** 是否在 tooltip 中显示关闭按钮（需配合 tab.closable） */
  tooltipClose?: boolean;
  /** 全局上下文菜单项（当 tab.contextMenu 未设置时使用） */
  contextMenuItems?: Array<
    "refresh" | "close" | "closeRight" | "closeOthers" | "closeAll" | "fullscreen"
  >;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: "",
  modelTabs: () => [],
  items: () => [],
  type: "line",
  editable: false,
  theme: undefined,
  storageKey: "",
  virtualScroll: false,
  itemHeight: 32,
  maxHeight: undefined,
  keyboardNavigation: false,
  emptyState: "default",
  warnOnDuplicateKey: true,
  closeBehavior: "select-prev",
  sanitizeLabel: true,
  ariaLabel: "",
  noContent: false,
  tooltipRefresh: true,
  tooltipClose: true,
  contextMenuItems: undefined,
});

interface Emits {
  (e: "update:modelValue", value: string): void;
  (e: "update:modelTabs", value: TabItem[]): void;
  (e: "edit", action: "add" | "remove", item?: TabItem): void;
  (e: "context-menu", action: string, item: TabItem): void;
  (e: "reorder", payload: { from: number; to: number; tabs: TabItem[]; tab: TabItem }): void;
  (e: "drag-start", index: number, item: TabItem): void;
  (e: "drag-end", payload: { from: number; to: number; success: boolean }): void;
  (e: "refresh", item: TabItem): void;
}

const emit = defineEmits<Emits>();

// ============================================
// Theme Detection
// ============================================

const { theme: configTheme } = useConfig();

const effectiveTheme = computed(() => {
  if (props.theme) return props.theme;
  return configTheme.value === "dark" ? "dark" : "light";
});

// ============================================
// Tab State & Persistence
// ============================================

const internalTabs = ref<TabItem[]>([]);
const persistence = useTabPersistence(props);

/**
 * `withDefaults` 只兜 undefined；显式传 null（后端接口返回 null 是常态）会穿透到组件内。
 * 两个列表 prop 统一在这里归一，下游（含 YdTabBar 的 `[...mergedTabs]`）才不必各自守卫。
 */
const safeItems = computed<TabItem[]>(() => props.items ?? []);
const safeModelTabs = computed<TabItem[]>(() => props.modelTabs ?? []);

const mergedTabs = computed(() => {
  if (safeModelTabs.value.length > 0) return safeModelTabs.value;
  if (internalTabs.value.length > 0) return internalTabs.value;
  return safeItems.value;
});

const tabsClasses = computed(() => cn("yd-tabs", `yd-tabs--${props.type}`));

/**
 * tab / tabpanel 的 id 前缀。
 * WAI-ARIA tabs 模式要求双向关联：`tab[aria-controls]` → panel，`panel[aria-labelledby]` → tab。
 * 两侧都必须有稳定 id；用 `useId()` 保证同页多个 YdTabs 不撞。
 */
const uidPrefix = `yd-tabs-${useId()}`;
const panelId = computed(() => `${uidPrefix}-panel`);
/**
 * roving tabindex 的落点键 —— 必须与实际渲染出来的那个可 Tab 的 tab 同源。
 * 未传 v-model、或 modelValue 指向已被关闭的 tab 时，tab-bar 会回落到首个可用 tab；
 * 这里不跟着回落的话，`activeTabId` / `panel[aria-labelledby]` 都会悬空。
 */
const tabbableKey = computed(() => {
  const list = mergedTabs.value;
  const active = list.find((tab) => tab.key === props.modelValue);
  if (active && !active.disabled) return active.key;
  return list.find((tab) => !tab.disabled)?.key;
});
/** 当前激活 tab 的元素 id（panel 的 aria-labelledby 指向它） */
const activeTabId = computed(() =>
  tabbableKey.value ? `${uidPrefix}-tab-${tabbableKey.value}` : undefined,
);
/**
 * 是否真的会渲染 tabpanel。
 * ⚠️ `aria-controls` 指向一个不存在的 id 是**悬空引用** —— 比不写更糟，
 * 读屏会尝试跳转到一个空目标。
 * 注意 `YdTabContent` 内部的 `<slot />` 让它的 `slots.default` 恒为函数，
 * 所以只要不是 `noContent` 就一定会渲染 panel（消费者没传内容时是一个空容器）——
 * 这里的判断必须与那条实际渲染规则一致，不能用「消费者是否传了插槽」。
 */
const hasPanel = computed(() => !props.noContent);

// ============================================
// Context Menu State
// ============================================

const contextMenuVisible = ref(false);
const contextMenuStyle = ref<Record<string, string>>({});
const contextTab = ref<TabItem | null>(null);

const contextMenuItems = computed(() => {
  // Per-tab contextMenu takes priority; fallback to global contextMenuItems prop
  const tab = contextTab.value;
  const tabMenu = tab?.contextMenu;

  // If it's a function, call it with the tab
  if (typeof tabMenu === "function" && tab) {
    return tabMenu(tab);
  }

  // If it's an array, use it directly
  if (Array.isArray(tabMenu)) {
    return tabMenu;
  }

  // Fallback to global prop
  return props.contextMenuItems;
});

function openContextMenu(event: MouseEvent, tab: TabItem) {
  contextTab.value = tab;
  contextMenuStyle.value = {
    position: "fixed",
    top: `${event.clientY}px`,
    left: `${event.clientX}px`,
    zIndex: String(Z_INDEX.TOP_LAYER),
  };
  contextMenuVisible.value = true;
}

function closeContextMenu() {
  contextMenuVisible.value = false;
  contextTab.value = null;
}

function handleCtxSelect(action: string) {
  if (!contextTab.value) return;
  switch (action) {
    case "fullscreen":
      emit("context-menu", "fullscreen", contextTab.value);
      break;
    case "refresh":
      emit("context-menu", "refresh", contextTab.value);
      emit("refresh", contextTab.value);
      break;
    case "close":
      emit("context-menu", "close", contextTab.value);
      emit("edit", "remove", contextTab.value);
      break;
    case "closeRight":
      emit("context-menu", "closeRight", contextTab.value);
      closeRight(contextTab.value.key);
      break;
    case "closeOthers":
      emit("context-menu", "closeOthers", contextTab.value);
      for (const item of mergedTabs.value) {
        if (item.key !== contextTab.value.key && item.closable !== false) {
          emit("edit", "remove", item);
        }
      }
      break;
    case "closeAll":
      emit("context-menu", "closeAll", contextTab.value);
      for (const item of mergedTabs.value) {
        if (item.closable !== false) emit("edit", "remove", item);
      }
      break;
  }
  closeContextMenu();
}

function handleClickOutside() {
  contextMenuVisible.value = false;
}

// ============================================
// Drag Reorder
// ============================================

function handleReorder(payload: { from: number; to: number; tabs: TabItem[]; tab: TabItem }) {
  if (safeModelTabs.value.length > 0) {
    emit("update:modelTabs", payload.tabs);
  } else {
    internalTabs.value = payload.tabs;
  }
  emit("reorder", payload);
  persistence.saveTabs(payload.tabs);
}

// ============================================
// Keyboard Navigation (A11y)
// ============================================

function handleKeydown(event: KeyboardEvent) {
  if (!props.keyboardNavigation || mergedTabs.value.length === 0) return;
  const currentIndex = mergedTabs.value.findIndex((t) => t.key === props.modelValue);
  switch (event.key) {
    case "ArrowLeft":
      event.preventDefault();
      if (currentIndex > 0) {
        const prevTab = mergedTabs.value[currentIndex - 1];
        if (prevTab) emit("update:modelValue", prevTab.key);
      }
      break;
    case "ArrowRight":
      event.preventDefault();
      if (currentIndex < mergedTabs.value.length - 1) {
        const nextTab = mergedTabs.value[currentIndex + 1];
        if (nextTab) emit("update:modelValue", nextTab.key);
      }
      break;
    case "Home":
      event.preventDefault();
      if (mergedTabs.value.length > 0) {
        const firstTab = mergedTabs.value[0];
        if (firstTab) emit("update:modelValue", firstTab.key);
      }
      break;
    case "End":
      event.preventDefault();
      if (mergedTabs.value.length > 0) {
        const lastTab = mergedTabs.value[mergedTabs.value.length - 1];
        if (lastTab) emit("update:modelValue", lastTab.key);
      }
      break;
    case "Delete":
    case "Backspace": {
      const currentTab = currentIndex >= 0 ? mergedTabs.value[currentIndex] : undefined;
      if (currentTab && currentTab.closable !== false) {
        event.preventDefault();
        closeTab(currentTab.key);
      }
      break;
    }
    case "Escape":
      event.preventDefault();
      contextMenuVisible.value = false;
      break;
  }
}

// ============================================
// Duplicate Key Warning
// ============================================

function checkDuplicateKeys(tabs: TabItem[]) {
  if (!props.warnOnDuplicateKey || import.meta.env?.PROD) return;
  const keySet = new Set<string>();
  for (const tab of tabs) {
    if (keySet.has(tab.key))
      logger.create("tabs").warn(`[YdTabs] Duplicate tab key detected: "${tab.key}"`);
    keySet.add(tab.key);
  }
}

watch(mergedTabs, (tabs) => checkDuplicateKeys(tabs), { immediate: true });

// ============================================
// Watches: Sync items & storage
// ============================================

watch(
  safeItems,
  (newItems) => {
    if (safeModelTabs.value.length === 0 && newItems.length > 0) {
      internalTabs.value = newItems;
    }
  },
  { immediate: true },
);

watch(
  () => props.storageKey,
  (key) => {
    if (key) {
      (async () => {
        const stored = await persistence.loadTabs();
        if (stored && stored.length > 0) internalTabs.value = stored;
      })();
    }
  },
  { immediate: true },
);

// ============================================
// Programmatic API
// ============================================

function addTab(tab: Omit<TabItem, "key"> & { key: string }) {
  const newTab: TabItem = {
    label: tab.label,
    key: tab.key,
    closable: tab.closable ?? true,
    disabled: tab.disabled ?? false,
    icon: tab.icon,
    description: tab.description,
  };
  if (mergedTabs.value.some((t) => t.key === newTab.key)) {
    logger.create("tabs").warn(`[YdTabs] Tab with key "${newTab.key}" already exists`);
    return;
  }
  if (safeModelTabs.value.length > 0) {
    emit("update:modelTabs", [...safeModelTabs.value, newTab]);
  } else {
    internalTabs.value = [...internalTabs.value, newTab];
  }
  emit("update:modelValue", newTab.key);
  emit("edit", "add", newTab);
  // 使用 mergedTabs.value（已包含 newTab）进行持久化，
  // 避免 safeModelTabs.value 尚未更新或 internalTabs 重复添加的问题
  persistence.saveTabs(mergedTabs.value);
}

function closeTab(key: string) {
  const idx = mergedTabs.value.findIndex((t) => t.key === key);
  if (idx === -1) {
    logger.create("tabs").warn(`[YdTabs] Tab with key "${key}" not found`);
    return;
  }
  const tab = mergedTabs.value[idx];
  if (safeModelTabs.value.length > 0) {
    emit(
      "update:modelTabs",
      safeModelTabs.value.filter((t) => t.key !== key),
    );
  } else {
    internalTabs.value = internalTabs.value.filter((t) => t.key !== key);
  }
  emit("edit", "remove", tab);
  if (props.modelValue === key) {
    const remainingTabs = mergedTabs.value.filter((t) => t.key !== key);
    if (remainingTabs.length > 0) {
      let nextIndex = 0;
      switch (props.closeBehavior) {
        case "select-next":
          nextIndex = Math.min(remainingTabs.length - 1, idx);
          break;
        case "none":
          return;
        case "select-prev":
        default:
          nextIndex = Math.max(0, idx - 1);
      }
      const nextTab = remainingTabs[nextIndex];
      if (nextTab) {
        emit("update:modelValue", nextTab.key);
      }
    }
  }
  const updatedTabs =
    safeModelTabs.value.length > 0
      ? safeModelTabs.value.filter((t) => t.key !== key)
      : internalTabs.value;
  persistence.saveTabs(updatedTabs);
}

function refreshTab(key?: string) {
  const targetKey = key || props.modelValue;
  const tab = mergedTabs.value.find((t) => t.key === targetKey);
  if (!tab) {
    logger.create("tabs").warn(`[YdTabs] Tab with key "${targetKey}" not found`);
    return;
  }
  emit("refresh", tab);
}

function getTabs(): TabItem[] {
  return [...mergedTabs.value];
}

function setActiveTab(key: string) {
  const tab = mergedTabs.value.find((t) => t.key === key);
  if (!tab) {
    logger.create("tabs").warn(`[YdTabs] Tab with key "${key}" not found`);
    return;
  }
  if (tab.disabled) {
    logger.create("tabs").warn(`[YdTabs] Tab with key "${key}" is disabled`);
    return;
  }
  emit("update:modelValue", key);
}

function closeRight(key: string) {
  const index = mergedTabs.value.findIndex((t) => t.key === key);
  if (index === -1) {
    logger.create("tabs").warn(`[YdTabs] Tab with key "${key}" not found`);
    return;
  }
  const rightTabs = mergedTabs.value.slice(index + 1).filter((t) => t.closable !== false);
  if (rightTabs.length === 0) return;
  const rightKeys = rightTabs.map((t) => t.key);
  const rightKeySet = new Set(rightKeys);
  if (safeModelTabs.value.length > 0) {
    emit(
      "update:modelTabs",
      safeModelTabs.value.filter((t) => !rightKeySet.has(t.key)),
    );
  } else {
    internalTabs.value = internalTabs.value.filter((t) => !rightKeySet.has(t.key));
  }
  rightTabs.forEach((tab) => emit("edit", "remove", tab));
  const updatedTabs =
    safeModelTabs.value.length > 0
      ? safeModelTabs.value.filter((t) => !rightKeySet.has(t.key))
      : internalTabs.value;
  persistence.saveTabs(updatedTabs);
}

function updateTabTitle(key: string, newTitle: string) {
  const tab = mergedTabs.value.find((t) => t.key === key);
  if (!tab) {
    logger.create("tabs").warn(`[YdTabs] Tab with key "${key}" not found`);
    return;
  }
  const updatedTabs = mergedTabs.value.map((t) => (t.key === key ? { ...t, label: newTitle } : t));
  if (safeModelTabs.value.length > 0) {
    emit("update:modelTabs", updatedTabs);
  } else if (internalTabs.value.length > 0) {
    internalTabs.value = updatedTabs;
  }
}

// ============================================
// Expose API
// ============================================

defineExpose({
  addTab,
  closeTab,
  refreshTab,
  getTabs,
  setActiveTab,
  closeRight,
  updateTabTitle,
});

// ============================================
// Lifecycle
// ============================================

const unsubscribeClick = onEvent("click", handleClickOutside);

onUnmounted(() => {
  unsubscribeClick();
});
</script>
