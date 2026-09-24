<template>
  <div :class="tabsClasses" role="tablist" :aria-label="ariaLabel" @keydown="handleKeydown">
    <YdTabBar
      :tabs="mergedTabs"
      :model-value="modelValue"
      :virtual-scroll="virtualScroll"
      :item-height="itemHeight"
      :max-height="maxHeight"
      :editable="editable"
      :type="type"
      :effective-theme="effectiveTheme"
      :sanitize-label="sanitizeLabel"
      :empty-state="emptyState"
      :aria-label="ariaLabel"
      :tooltip-refresh="tooltipRefresh"
      :tooltip-close="tooltipClose"
      :suppress-tooltip="contextMenuVisible"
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

    <YdTabContent :no-content="props.noContent">
      <slot />
    </YdTabContent>

    <YdTabContextMenu
      :visible="contextMenuVisible"
      :style="contextMenuStyle"
      :items="contextMenuItems"
      :current-tab="contextTab"
      @select="handleCtxSelect"
      @close="closeContextMenu"
    />
  </div>
</template>

<script setup lang="ts">
import "./tabs.css";
import { computed, onUnmounted, ref, watch } from "vue";
import { cn } from "../../../utils";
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
  maxHeight?: number;
  persistHandler?: { save: (tabs: TabItem[]) => void; load: () => TabItem[] | null };
  keyboardNavigation?: boolean;
  emptyState?: "default" | "none" | "slot";
  warnOnDuplicateKey?: boolean;
  closeBehavior?: "select-prev" | "select-next" | "none";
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
  maxHeight: 40,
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

const mergedTabs = computed(() => {
  if (props.modelTabs.length > 0) return props.modelTabs;
  if (internalTabs.value.length > 0) return internalTabs.value;
  return props.items;
});

const tabsClasses = computed(() => cn("yd-tabs", `yd-tabs--${props.type}`));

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
  if (props.modelTabs.length > 0) {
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
  if (!props.warnOnDuplicateKey || import.meta.env.PROD) return;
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
  () => props.items,
  (newItems) => {
    if (props.modelTabs.length === 0 && newItems.length > 0) {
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
  if (props.modelTabs.length > 0) {
    emit("update:modelTabs", [...props.modelTabs, newTab]);
  } else {
    internalTabs.value = [...internalTabs.value, newTab];
  }
  emit("update:modelValue", newTab.key);
  emit("edit", "add", newTab);
  // 使用 mergedTabs.value（已包含 newTab）进行持久化，
  // 避免 props.modelTabs 尚未更新或 internalTabs 重复添加的问题
  persistence.saveTabs(mergedTabs.value);
}

function closeTab(key: string) {
  const idx = mergedTabs.value.findIndex((t) => t.key === key);
  if (idx === -1) {
    logger.create("tabs").warn(`[YdTabs] Tab with key "${key}" not found`);
    return;
  }
  const tab = mergedTabs.value[idx];
  if (props.modelTabs.length > 0) {
    emit(
      "update:modelTabs",
      props.modelTabs.filter((t) => t.key !== key),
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
    props.modelTabs.length > 0 ? props.modelTabs.filter((t) => t.key !== key) : internalTabs.value;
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
  if (props.modelTabs.length > 0) {
    emit(
      "update:modelTabs",
      props.modelTabs.filter((t) => !rightKeySet.has(t.key)),
    );
  } else {
    internalTabs.value = internalTabs.value.filter((t) => !rightKeySet.has(t.key));
  }
  rightTabs.forEach((tab) => emit("edit", "remove", tab));
  const updatedTabs =
    props.modelTabs.length > 0
      ? props.modelTabs.filter((t) => !rightKeySet.has(t.key))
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
  if (props.modelTabs.length > 0) {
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
