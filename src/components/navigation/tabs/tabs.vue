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
      :items="contextMenuResolved"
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
import { computed, nextTick, onUnmounted, ref, useId, watch } from "vue";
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
 *
 * 数组项也可能为 `null`（后端稀疏结果、`any` 化的接口层）：`mergedTabs` 的
 * `.find((tab) => tab.key === …)` 与 tab-bar 的渲染都会抛 TypeError，整块标签页挂载即崩。
 */
const safeItems = computed<TabItem[]>(() => {
  const list = props.items ?? [];
  return list.some((tab) => !tab) ? list.filter(Boolean) : list;
});
const safeModelTabs = computed<TabItem[]>(() => {
  const list = props.modelTabs ?? [];
  return list.some((tab) => !tab) ? list.filter(Boolean) : list;
});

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

/**
 * 传给右键菜单的项。
 *
 * ⚠️ `YdTabContextMenu` 在拿不到非空 `items` 时会回落到**全部 6 项**，
 * 于是只剩下一个标签时仍能点到「关闭右侧」「关闭全部」—— 点了没有任何反应
 * （处理函数的目标集为空）。实测「1 个 tab → 6 个菜单项」。
 * 这里按当前标签状态算出真正可执行的子集；消费者显式配置了菜单则原样尊重。
 */
const contextMenuResolved = computed(() => {
  const configured = contextMenuItems.value;
  if (configured && configured.length > 0) return configured;

  const tab = contextTab.value;
  if (!tab) return undefined;
  const list = mergedTabs.value;
  const index = list.findIndex((t) => t.key === tab.key);
  const closable = tab.closable !== false;
  const hasClosableRight = index >= 0 && list.slice(index + 1).some((t) => t.closable !== false);
  const hasClosableOther = list.some((t) => t.key !== tab.key && t.closable !== false);

  const items: NonNullable<Props["contextMenuItems"]> = ["refresh"];
  if (closable) items.push("close");
  if (hasClosableRight) items.push("closeRight");
  if (hasClosableOther) {
    if (closable) items.push("closeOthers");
    items.push("closeAll");
  }
  items.push("fullscreen");
  return items;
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
      // ⚠️ `closable: false` 的 tab 连 × 按钮都不渲染（tab-bar 的 `v-if="tab.closable"`），
      // 右键菜单不得越过这一契约把它删掉 —— 实测菜单「关闭」会直接移除它。
      // `closeRight` / `closeOthers` / `closeAll` 的目标本就已按 `closable !== false` 过滤，
      // 只有「关闭」这一条作用于上下文 tab 自身、此前漏了同一判据。
      if (contextTab.value.closable !== false) emit("edit", "remove", contextTab.value);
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

/**
 * 选中某个 tab 并把焦点一起搬过去。
 *
 * ⚠️ roving tabindex 的两半必须同时做：`update:modelValue` 只让 `tabindex`
 * 从 `0` 变成 `-1`，**焦点不会自己跟过去** —— 焦点仍停在旧 tab 上，而它此刻
 * 已经不可 Tab（`tabindex="-1"`），读屏同时播报「未选中」与「已选中」两个矛盾状态。
 * 同族 `prompt-library` 的注释写得很明确：「焦点跟着选中走（roving tabindex 的必要一半）」。
 */
function activateTab(key: string) {
  emit("update:modelValue", key);
  nextTick(() => {
    document.getElementById(`${uidPrefix}-tab-${key}`)?.focus();
  });
}

/**
 * 沿方向找下一个可聚焦的 tab（**跳过 disabled**，到边界即停、不回绕）。
 *
 * ⚠️ 旧实现直接取 `currentIndex ± 1` 并 emit —— 方向键会「选中」一个
 * `aria-disabled="true"` 的 tab（实测 `aria-selected` 落在禁用项上），
 * 而 `tabbableKey` 又因为禁用而回落到别处，选中态与 roving 落点当场分叉。
 * WAI-ARIA tabs 模式要求禁用项不参与键盘巡检。
 *
 * ⚠️ 不回绕是既有契约（`tabs-branches-extra` 的「首项 ArrowLeft / 末项 ArrowRight
 * 什么都不做」两条用例），APG 对是否回绕两种做法都允许 —— 这里保持原有语义。
 */
function findEnabledKey(from: number, step: 1 | -1): string | undefined {
  const list = mergedTabs.value;
  for (let i = from + step; i >= 0 && i < list.length; i += step) {
    const candidate = list[i];
    if (candidate && !candidate.disabled) return candidate.key;
  }
  return undefined;
}

function handleKeydown(event: KeyboardEvent) {
  if (!props.keyboardNavigation || mergedTabs.value.length === 0) return;
  /**
   * ⚠️ 根元素同时包住 tablist 与 tabpanel，而 keydown 监听只能挂在根上 ——
   * 面板内容里的按键会一路冒泡到这里。实测（受控 v-model 探针）：
   * 面板输入框里按 Backspace **直接关掉当前标签页**（`edit:remove` + 选中回退），
   * 方向键 / Home / End 则抢走光标导航去切标签。
   * 面板内的按键属于面板内容，与 tablist 的键盘模型无关，必须整体放行。
   */
  const target = event.target as HTMLElement | null;
  if (target?.closest?.('[role="tabpanel"]')) return;
  const currentIndex = mergedTabs.value.findIndex((t) => t.key === props.modelValue);
  // modelValue 指向已关闭 / 非法 key 时，从 roving 落点起算，否则箭头会从 -1 起步跳错项
  const baseIndex =
    currentIndex >= 0
      ? currentIndex
      : mergedTabs.value.findIndex((t) => t.key === tabbableKey.value);
  switch (event.key) {
    case "ArrowLeft":
    case "ArrowRight": {
      event.preventDefault();
      const key = findEnabledKey(baseIndex, event.key === "ArrowLeft" ? -1 : 1);
      if (key !== undefined) activateTab(key);
      break;
    }
    case "Home": {
      event.preventDefault();
      const first = findEnabledKey(-1, 1);
      if (first !== undefined) activateTab(first);
      break;
    }
    case "End": {
      event.preventDefault();
      const last = findEnabledKey(mergedTabs.value.length, -1);
      if (last !== undefined) activateTab(last);
      break;
    }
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

/**
 * 存储读回的序号。
 *
 * `loadTabs` 是异步的（解密 + 可选解压），而 `storageKey` 是可变的 prop。
 * 没有序号时旧键的读回**可能在切换之后才返回**，把新键刚渲染出来的标签页覆盖掉
 * —— 实测 A→B 时 B 先到（渲染 B1）、A 迟到后界面变回 A1，全程无报错。
 */
let storageLoadSeq = 0;

watch(
  () => props.storageKey,
  (key) => {
    const seq = ++storageLoadSeq;
    // 切到「无持久化」的键：上一个键的标签页必须一并清掉，
    // 否则界面停留在旧命名空间的内容上（实测 A→B 且 B 无存档时仍显示 A1）。
    if (!key) {
      internalTabs.value = safeItems.value;
      return;
    }
    void (async () => {
      const stored = await persistence.loadTabs();
      // 迟到的旧键结果丢弃；新键无存档时回落到 items，而不是保留旧键状态。
      if (seq !== storageLoadSeq) return;
      internalTabs.value = stored && stored.length > 0 ? stored : safeItems.value;
    })();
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
