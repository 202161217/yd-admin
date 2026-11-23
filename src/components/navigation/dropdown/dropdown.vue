<template>
  <div
    ref="triggerRef"
    :class="cn('yd-dropdown')"
    role="button"
    tabindex="0"
    :aria-expanded="visible"
    aria-haspopup="true"
    :aria-label="displayTriggerLabel"
    @mouseenter="handleMouseEnter"
    @mouseleave="handleMouseLeave"
    @click="handleTriggerClick"
    @keydown.enter="handleTriggerClick"
    @keydown.space.prevent="handleTriggerClick"
    @keydown.down.prevent="handleTriggerKeydown"
    @keydown.up.prevent="handleTriggerKeydown"
  >
    <slot />
    <Teleport to="body">
      <Transition name="yd-dropdown">
        <div
          v-if="visible"
          ref="menuRef"
          :class="e('menu')"
          role="menu"
          :style="menuStyle"
          @click.stop
          @mouseenter="handleMenuEnter"
          @mouseleave="handleMenuLeave"
          @keydown.esc="handleEscape"
          @keydown.down.prevent="handleMenuKeydown"
          @keydown.up.prevent="handleMenuKeydown"
          @keydown.home.prevent="handleHomeKey"
          @keydown.end.prevent="handleEndKey"
          @keydown.tab="handleTab"
        >
          <!-- Virtual scroll container for large lists -->
          <div
            v-if="isVirtualActive"
            ref="scrollContainerRef"
            :class="e('virtual-container')"
            :style="{ height: virtualContainerHeight + 'px', overflow: 'auto' }"
            @scroll="handleVirtualScroll"
          >
            <div :style="{ height: virtualTotalHeight + 'px', position: 'relative' }">
              <div :style="{ transform: `translateY(${virtualOffsetY}px)` }">
                <template v-for="(item, vIdx) in virtualVisibleItems" :key="item.key">
                  <div v-if="item.type === 'divider'" :class="e('divider')" role="separator" />
                  <div
                    v-else
                    :class="[
                      e('item'),
                      { [e('item--disabled')]: item.disabled },
                      { [e('item--highlighted')]: highlightedIndex === virtualStartIndex + vIdx },
                    ]"
                    role="menuitem"
                    :aria-disabled="item.disabled"
                    :tabindex="-1"
                    @click="handleItemClick(item)"
                    @mouseenter="highlightedIndex = virtualStartIndex + vIdx"
                  >
                    <span v-if="item.icon" :class="e('item-icon')">{{ item.icon }}</span>
                    <span :class="e('item-label')">{{ item.label }}</span>
                    <span v-if="item.badge" :class="e('item-badge')">{{ item.badge }}</span>
                    <span
                      v-if="item.children?.length"
                      :class="e('item-arrow')"
                      @mouseenter.stop="handleSubmenuEnter(item, $event)"
                      @mouseleave="handleSubmenuLeave"
                      >&#8250;</span
                    >
                  </div>
                </template>
              </div>
            </div>
          </div>

          <!-- Normal (non-virtual) list -->
          <template v-else>
            <template v-for="(item, idx) in items" :key="item.key">
              <div v-if="item.type === 'divider'" :class="e('divider')" role="separator" />
              <div
                v-else
                :class="[
                  e('item'),
                  { [e('item--disabled')]: item.disabled },
                  { [e('item--highlighted')]: highlightedIndex === idx },
                ]"
                role="menuitem"
                :aria-disabled="item.disabled"
                :tabindex="-1"
                @click="handleItemClick(item)"
                @mouseenter="highlightedIndex = idx"
              >
                <span v-if="item.icon" :class="e('item-icon')">{{ item.icon }}</span>
                <span :class="e('item-label')">{{ item.label }}</span>
                <span v-if="item.badge" :class="e('item-badge')">{{ item.badge }}</span>
                <span
                  v-if="item.children?.length"
                  :class="e('item-arrow')"
                  @mouseenter.stop="handleSubmenuEnter(item, $event)"
                  @mouseleave="handleSubmenuLeave"
                  >&#8250;</span
                >
              </div>
              <!-- Submenu -->
              <Teleport v-if="item.children?.length && submenuTarget?.key === item.key" to="body">
                <div
                  ref="submenuRef"
                  :class="e('menu')"
                  role="menu"
                  :style="submenuStyle"
                  @click.stop
                  @mouseenter="handleMenuEnter"
                  @mouseleave="handleSubmenuLeave"
                  @keydown.esc="handleEscape"
                >
                  <template v-for="child in item.children" :key="child.key">
                    <div v-if="child.type === 'divider'" :class="e('divider')" role="separator" />
                    <div
                      v-else
                      :class="[e('item'), { [e('item--disabled')]: child.disabled }]"
                      role="menuitem"
                      :aria-disabled="child.disabled"
                      :tabindex="-1"
                      @click="handleItemClick(child)"
                    >
                      <span v-if="child.icon" :class="e('item-icon')">{{ child.icon }}</span>
                      {{ child.label }}
                    </div>
                  </template>
                </div>
              </Teleport>
            </template>
          </template>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import "./dropdown.css";
import { computed, nextTick, onUnmounted, ref, watch } from "vue";
import { Z_INDEX } from "../../../styles/tokens";
import { cn, debounce } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import { onEvent } from "../../../utils/event-registry";
import type { PopperScrollBehavior } from "../../../composables/use-popper";
const { e } = useNamespace("yd-dropdown");
const { t } = useI18nSafe();

defineOptions({ name: "YdDropdown" });

export interface DropdownItem {
  label: string;
  key: string;
  disabled?: boolean;
  type?: "item" | "divider";
  icon?: string;
  badge?: number;
  /** Nested submenu items */
  children?: DropdownItem[];
}

/**
 * YdDropdown Props
 * @description 下拉菜单组件 — 支持12方向定位、键盘导航、子菜单、虚拟滚动
 */
interface Props {
  /** 菜单项列表 */
  items?: DropdownItem[];
  /** 触发方式 */
  trigger?: "hover" | "click";
  /** 菜单位置 */
  placement?:
    | "bottom-start"
    | "bottom"
    | "bottom-end"
    | "top-start"
    | "top"
    | "top-end"
    | "left-start"
    | "left"
    | "left-end"
    | "right-start"
    | "right"
    | "right-end";
  /** 触发器 aria-label */
  triggerLabel?: string;
  /** 滚动时行为：重定位或关闭 */
  scrollBehavior?: PopperScrollBehavior;
  /** 虚拟滚动阈值 — 超过此数量自动启用 */
  virtualThreshold?: number;
  /** 虚拟滚动容器高度 (px) */
  virtualContainerHeight?: number;
  /** 子菜单展开延迟 (ms) */
  submenuDelay?: number;
}

const props = withDefaults(defineProps<Props>(), {
  items: () => [],
  trigger: "hover",
  placement: "bottom-start",
  triggerLabel: "",
  scrollBehavior: "reposition",
  virtualThreshold: 100,
  virtualContainerHeight: 320,
  submenuDelay: 200,
});

const displayTriggerLabel = computed(() => props.triggerLabel || t("dropdown.triggerLabel"));

interface Emits {
  (e: "select", item: DropdownItem): void;
  (e: "open"): void;
  (e: "close"): void;
}

const emit = defineEmits<Emits>();
const visible = ref(false);
const triggerRef = ref<HTMLElement>();
const menuRef = ref<HTMLElement>();
const submenuRef = ref<HTMLElement[]>();
const scrollContainerRef = ref<HTMLElement>();
let closeTimer: ReturnType<typeof setTimeout> | null = null;
let submenuTimer: ReturnType<typeof setTimeout> | null = null;

// ─── Keyboard Navigation State ────────────────────────────────────────────
const highlightedIndex = ref(-1);
const submenuTarget = ref<DropdownItem | null>(null);

// ─── Virtual Scrolling State ──────────────────────────────────────────────
const virtualScrollTop = ref(0);
const VIRTUAL_ITEM_HEIGHT = 36;

const isVirtualActive = computed(() => props.items.length > props.virtualThreshold);

const flatItems = computed(() => {
  return props.items.filter((item) => item.type !== "divider");
});

const virtualTotalHeight = computed(() => flatItems.value.length * VIRTUAL_ITEM_HEIGHT);

const virtualContainerHeight = computed(() => {
  const maxH = props.virtualContainerHeight;
  return Math.min(maxH, virtualTotalHeight.value);
});

const virtualStartIndex = computed(() => Math.floor(virtualScrollTop.value / VIRTUAL_ITEM_HEIGHT));

const virtualVisibleCount = computed(
  () => Math.ceil(virtualContainerHeight.value / VIRTUAL_ITEM_HEIGHT) + 2,
);

const virtualVisibleItems = computed(() => {
  const start = virtualStartIndex.value;
  const count = virtualVisibleCount.value;
  return flatItems.value.slice(start, start + count);
});

const virtualOffsetY = computed(() => virtualStartIndex.value * VIRTUAL_ITEM_HEIGHT);

function handleVirtualScroll() {
  if (scrollContainerRef.value) {
    virtualScrollTop.value = scrollContainerRef.value.scrollTop;
  }
}

// ─── Placement / Positioning ──────────────────────────────────────────────

const menuStyle = computed(() => {
  if (!triggerRef.value) return {};
  const rect = triggerRef.value.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const offset = 4;
  const margin = 8;

  // Estimate menu dimensions
  const estimatedItemHeight = 36;
  const menuHeight = isVirtualActive.value
    ? virtualContainerHeight.value
    : Math.min(props.items.length * estimatedItemHeight + 16, 400);
  const menuWidth = 180;

  let top = 0;
  let left = 0;

  // Compute initial position
  switch (props.placement) {
    case "bottom-start":
      top = rect.bottom + offset;
      left = rect.left;
      break;
    case "bottom":
      top = rect.bottom + offset;
      left = rect.left + rect.width / 2 - menuWidth / 2;
      break;
    case "bottom-end":
      top = rect.bottom + offset;
      left = rect.right - menuWidth;
      break;
    case "top-start":
      top = rect.top - menuHeight - offset;
      left = rect.left;
      break;
    case "top":
      top = rect.top - menuHeight - offset;
      left = rect.left + rect.width / 2 - menuWidth / 2;
      break;
    case "top-end":
      top = rect.top - menuHeight - offset;
      left = rect.right - menuWidth;
      break;
    case "left-start":
      top = rect.top;
      left = rect.left - menuWidth - offset;
      break;
    case "left":
      top = rect.top + rect.height / 2 - menuHeight / 2;
      left = rect.left - menuWidth - offset;
      break;
    case "left-end":
      top = rect.bottom - menuHeight;
      left = rect.left - menuWidth - offset;
      break;
    case "right-start":
      top = rect.top;
      left = rect.right + offset;
      break;
    case "right":
      top = rect.top + rect.height / 2 - menuHeight / 2;
      left = rect.right + offset;
      break;
    case "right-end":
      top = rect.bottom - menuHeight;
      left = rect.right + offset;
      break;
  }

  // Auto-flip on overflow
  const isVertical = props.placement.startsWith("bottom") || props.placement.startsWith("top");
  const isHorizontal = props.placement.startsWith("left") || props.placement.startsWith("right");

  if (isVertical) {
    const goesDown = props.placement.startsWith("bottom");
    if (goesDown && top + menuHeight > vh - margin) {
      top = rect.top - menuHeight - offset;
    } else if (!goesDown && top < margin) {
      top = rect.bottom + offset;
    }
  }

  if (isHorizontal) {
    const goesLeft = props.placement.startsWith("left");
    if (goesLeft && left < margin) {
      left = rect.right + offset;
    } else if (!goesLeft && left + menuWidth > vw - margin) {
      left = rect.left - menuWidth - offset;
    }
  }

  // Viewport clamp
  if (left + menuWidth > vw - margin) left = vw - menuWidth - margin;
  if (left < margin) left = margin;
  if (top + menuHeight > vh - margin) top = vh - menuHeight - margin;
  if (top < margin) top = margin;

  return {
    position: "fixed" as const,
    top: `${top}px`,
    left: `${left}px`,
    zIndex: Z_INDEX.DROPDOWN,
  };
});

// ─── Submenu Positioning ──────────────────────────────────────────────────

const submenuStyle = computed(() => {
  if (!submenuTarget.value || !triggerRef.value) return {};
  // Position submenu to the right of the parent item
  const triggerRect = triggerRef.value.getBoundingClientRect();
  const estimatedItemHeight = 36;
  const menuWidth = 160;
  const menuHeight = (submenuTarget.value.children?.length || 0) * estimatedItemHeight + 16;

  // Find the parent item's position
  const parentIdx = props.items.findIndex((i) => i.key === submenuTarget.value?.key);
  const parentTop = triggerRect.top + parentIdx * estimatedItemHeight + 4;
  const parentLeft = triggerRect.right;

  let top = parentTop;
  let left = parentLeft + 4;

  const vw = window.innerWidth;
  const vh = window.innerHeight;

  if (left + menuWidth > vw - 8) left = triggerRect.left - menuWidth - 4;
  if (top + menuHeight > vh - 8) top = vh - menuHeight - 8;
  if (top < 8) top = 8;

  return {
    position: "fixed" as const,
    top: `${top}px`,
    left: `${left}px`,
    zIndex: Z_INDEX.DROPDOWN + 1,
  };
});

// ─── Flat index for keyboard navigation ───────────────────────────────────

const nonDividerItems = computed(() => props.items.filter((i) => i.type !== "divider"));

function getMaxIndex() {
  return nonDividerItems.value.length - 1;
}

// ─── Event Handlers ───────────────────────────────────────────────────────

function handleMouseEnter() {
  if (props.trigger === "hover") {
    clearCloseTimer();
    visible.value = true;
  }
}

function handleMouseLeave() {
  if (props.trigger === "hover") {
    scheduleClose();
  }
}

function handleMenuEnter() {
  clearCloseTimer();
}

function handleMenuLeave() {
  if (props.trigger === "hover") {
    scheduleClose();
  }
}

function handleTriggerClick() {
  if (props.trigger === "click") {
    visible.value = !visible.value;
    if (visible.value) {
      emit("open");
      nextTick(() => menuRef.value?.focus());
    } else {
      emit("close");
    }
  }
}

function handleItemClick(item: DropdownItem) {
  if (!item.disabled) {
    emit("select", item);
    visible.value = false;
    emit("close");
    highlightedIndex.value = -1;
  }
}

function handleEscape() {
  visible.value = false;
  emit("close");
  triggerRef.value?.focus();
  highlightedIndex.value = -1;
  submenuTarget.value = null;
}

function handleClickOutside(event: MouseEvent) {
  if (!visible.value) return;
  const isInsideTrigger = triggerRef.value?.contains(event.target as Node);
  const isInsideMenu = menuRef.value?.contains(event.target as Node);
  const isInsideSubmenu = submenuRef.value?.some((el) => el?.contains(event.target as Node));
  if (!isInsideTrigger && !isInsideMenu && !isInsideSubmenu) {
    visible.value = false;
    emit("close");
    highlightedIndex.value = -1;
  }
}

// ─── Keyboard Navigation ──────────────────────────────────────────────────

function handleTriggerKeydown(e: KeyboardEvent) {
  if (!visible.value) {
    visible.value = true;
    emit("open");
    nextTick(() => {
      highlightedIndex.value = 0;
      menuRef.value?.focus();
    });
    return;
  }
  navigateHighlight(e.key === "ArrowDown" ? 1 : -1);
}

function handleMenuKeydown(e: KeyboardEvent) {
  if (e.key === "ArrowDown") {
    navigateHighlight(1);
  } else if (e.key === "ArrowUp") {
    navigateHighlight(-1);
  }
}

function handleHomeKey() {
  highlightedIndex.value = 0;
  scrollToHighlighted();
}

function handleEndKey() {
  highlightedIndex.value = getMaxIndex();
  scrollToHighlighted();
}

function handleTab() {
  visible.value = false;
  emit("close");
  highlightedIndex.value = -1;
}

function navigateHighlight(direction: 1 | -1) {
  const max = getMaxIndex();
  if (max < 0) return;

  let next = highlightedIndex.value + direction;
  if (next < 0) next = max;
  if (next > max) next = 0;

  // Skip disabled items
  let attempts = 0;
  while (nonDividerItems.value[next]?.disabled && attempts < max + 1) {
    next += direction;
    if (next < 0) next = max;
    if (next > max) next = 0;
    attempts++;
  }

  highlightedIndex.value = next;
  scrollToHighlighted();
}

function scrollToHighlighted() {
  if (!scrollContainerRef.value || !isVirtualActive.value) return;
  const itemTop = highlightedIndex.value * VIRTUAL_ITEM_HEIGHT;
  const container = scrollContainerRef.value;
  if (itemTop < container.scrollTop) {
    container.scrollTop = itemTop;
  } else if (itemTop + VIRTUAL_ITEM_HEIGHT > container.scrollTop + props.virtualContainerHeight) {
    container.scrollTop = itemTop + VIRTUAL_ITEM_HEIGHT - props.virtualContainerHeight;
  }
}

// ─── Submenu Handlers ─────────────────────────────────────────────────────

function handleSubmenuEnter(item: DropdownItem, event: MouseEvent) {
  if (submenuTimer) clearTimeout(submenuTimer);
  submenuTimer = setTimeout(() => {
    submenuTarget.value = item;
  }, props.submenuDelay);
}

function handleSubmenuLeave() {
  if (submenuTimer) clearTimeout(submenuTimer);
  submenuTimer = setTimeout(() => {
    submenuTarget.value = null;
  }, 200);
}

// ─── Scroll / Resize ──────────────────────────────────────────────────────

function handleScroll() {
  if (!visible.value) return;
  if (props.scrollBehavior === "close") {
    visible.value = false;
    emit("close");
    return;
  }
  // Reposition is handled by menuStyle computed
}

// ─── Timer Management ─────────────────────────────────────────────────────

function scheduleClose() {
  clearCloseTimer();
  closeTimer = setTimeout(() => {
    visible.value = false;
    emit("close");
    highlightedIndex.value = -1;
    submenuTarget.value = null;
  }, 200);
}

function clearCloseTimer() {
  if (closeTimer) {
    clearTimeout(closeTimer);
    closeTimer = null;
  }
}

// ─── Watchers ─────────────────────────────────────────────────────────────

watch(visible, (v) => {
  if (v) {
    highlightedIndex.value = -1;
    submenuTarget.value = null;
  }
});

// ─── Lifecycle ────────────────────────────────────────────────────────────

const debouncedScrollHandler = debounce(handleScroll, 100);

const unsubscribeClick = onEvent("click", handleClickOutside as (e: Event) => void);
const unsubscribeScroll = onEvent("scroll", debouncedScrollHandler as (e: Event) => void, true);

onUnmounted(() => {
  unsubscribeClick();
  unsubscribeScroll();
  debouncedScrollHandler.cancel();
  if (closeTimer) clearTimeout(closeTimer);
  if (submenuTimer) clearTimeout(submenuTimer);
});

defineExpose({
  open: () => {
    visible.value = true;
    emit("open");
  },
  close: () => {
    visible.value = false;
    emit("close");
    highlightedIndex.value = -1;
  },
  getVisible: () => visible.value,
});
</script>
