<template>
  <Teleport to="body">
    <Transition name="yd-context-menu">
      <div
        v-if="visible"
        ref="menuRef"
        :class="cn('yd-context-menu')"
        :style="menuStyle"
        role="menu"
        @click.stop
        @keydown="handleKeydown"
      >
        <template v-for="(item, index) in items" :key="item.key || index">
          <!-- Separator -->
          <div v-if="item.separator" :class="e('separator')" />
          <!-- Menu Item -->
          <div
            v-else
            :class="[
              e('item'),
              { [e('item--disabled')]: item.disabled },
              { [e('item--active')]: item.active },
            ]"
            role="menuitem"
            :tabindex="item.disabled ? -1 : 0"
            :aria-disabled="item.disabled || undefined"
            @click="handleClick(item)"
            @mouseenter="handleItemMouseEnter(item)"
            @keydown.enter.space.prevent="handleClick(item)"
          >
            <YdIcon v-if="item.icon" :class="e('item-icon')" :name="item.icon" :size="16" />
            <span :class="e('item-label')">{{ item.label }}</span>
            <span v-if="item.shortcut" :class="e('item-shortcut')">{{ item.shortcut }}</span>
            <!-- Submenu Arrow -->
            <YdIcon
              v-if="item.children?.length"
              :class="e('item-arrow')"
              name="arrowRight"
              size="16"
            />
          </div>
          <!-- Submenu -->
          <div
            v-if="item.children?.length && isSubmenuOpen(item)"
            :class="e('submenu')"
            :style="getSubmenuStyle(item)"
          >
            <YdContextMenu
              v-if="props.depth < 3"
              :items="item.children"
              :visible="true"
              :depth="props.depth + 1"
              :style="{ position: 'static' }"
              @select="handleSelect"
            />
          </div>
        </template>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import "./context-menu.css";
import { computed, nextTick, onUnmounted, ref } from "vue";
import { cn } from "../../../utils";
import { useNamespace } from "../../../composables/use-namespace";
import { Z_INDEX } from "../../../styles/tokens";
import YdIcon from "../../base/icon/icon.vue";
import { onEvent } from "../../../utils/event-registry";
const { e } = useNamespace("yd-context-menu");

defineOptions({ name: "YdContextMenu" });

export interface ContextMenuItem {
  key?: string;
  label: string;
  icon?: string;
  shortcut?: string;
  disabled?: boolean;
  active?: boolean;
  separator?: boolean;
  children?: ContextMenuItem[];
}

interface Props {
  items?: ContextMenuItem[];
  visible?: boolean;
  x?: number;
  y?: number;
  depth?: number;
}

const props = withDefaults(defineProps<Props>(), {
  items: () => [],
  visible: false,
  x: 0,
  y: 0,
  depth: 0,
});

interface Emits {
  (e: "select", item: ContextMenuItem): void;
  (e: "update:visible", value: boolean): void;
}

const emit = defineEmits<Emits>();

const menuRef = ref<HTMLElement>();
const activeSubmenuKey = ref<string | null>(null);
const focusedIndex = ref(-1);

const interactableItems = computed(() =>
  props.items.filter((item) => !item.separator && !item.disabled),
);

function handleKeydown(event: KeyboardEvent) {
  const items = interactableItems.value;
  if (!items.length) return;

  switch (event.key) {
    case "ArrowDown":
      event.preventDefault();
      focusedIndex.value = (focusedIndex.value + 1) % items.length;
      focusItem(focusedIndex.value);
      break;
    case "ArrowUp":
      event.preventDefault();
      focusedIndex.value = focusedIndex.value <= 0 ? items.length - 1 : focusedIndex.value - 1;
      focusItem(focusedIndex.value);
      break;
    case "Home":
      event.preventDefault();
      focusedIndex.value = 0;
      focusItem(0);
      break;
    case "End":
      event.preventDefault();
      focusedIndex.value = items.length - 1;
      focusItem(focusedIndex.value);
      break;
    case "ArrowRight": {
      event.preventDefault();
      const currentItems = props.items.filter((i) => !i.separator);
      const current = currentItems[focusedIndex.value];
      if (current?.children?.length && current.key) {
        activeSubmenuKey.value = current.key;
      }
      break;
    }
    case "ArrowLeft": {
      event.preventDefault();
      if (props.depth > 0) {
        closeMenu();
      } else {
        activeSubmenuKey.value = null;
      }
      break;
    }
    case "Escape":
      event.preventDefault();
      closeMenu();
      break;
  }
}

function focusItem(index: number) {
  const allItems = menuRef.value?.querySelectorAll('[role="menuitem"]');
  const focusableItems = Array.from(allItems ?? []).filter(
    (el) => !el.hasAttribute("disabled") && el.getAttribute("tabindex") !== "-1",
  );
  (focusableItems[index] as HTMLElement)?.focus();
}

const menuStyle = computed(() => ({
  position: "fixed" as const,
  left: `${props.x}px`,
  top: `${props.y}px`,
  zIndex: Z_INDEX.TOP_LAYER,
}));

function isSubmenuOpen(item: ContextMenuItem) {
  return item.key ? activeSubmenuKey.value === item.key : false;
}

function getSubmenuStyle(_item: ContextMenuItem) {
  const triggerEl = menuRef.value;
  // SSR 兼容：无 window 时返回默认定位（客户端挂载后再按需计算）
  if (!triggerEl || typeof window === "undefined") {
    return { position: "absolute" as const, left: "100%", top: "0" };
  }
  const rect = triggerEl.getBoundingClientRect();
  const submenuWidth = 160;
  const spaceRight = window.innerWidth - rect.right;
  const placeLeft = spaceRight < submenuWidth + 8;
  return {
    position: "absolute" as const,
    left: placeLeft ? "auto" : "100%",
    right: placeLeft ? "100%" : "auto",
    top: "0",
  };
}

function handleClick(item: ContextMenuItem) {
  if (item.disabled) return;
  if (item.children?.length) {
    if (item.key) {
      activeSubmenuKey.value = activeSubmenuKey.value === item.key ? null : item.key;
    }
  } else {
    emit("select", item);
    emit("update:visible", false);
  }
}

function handleItemMouseEnter(item: ContextMenuItem) {
  if (item.children?.length && item.key) {
    activeSubmenuKey.value = item.key;
  }
}

function handleSelect(item: ContextMenuItem) {
  emit("select", item);
  emit("update:visible", false);
}

function closeMenu() {
  emit("update:visible", false);
}

function handleOutsideClick(event: MouseEvent) {
  if (menuRef.value && !menuRef.value.contains(event.target as Node)) {
    closeMenu();
  }
}

function handleOutsideContextmenu(event: MouseEvent) {
  // If another handler already called preventDefault (e.g. tree node opening its context menu),
  // don't close the menu — let that handler manage it.
  if (event.defaultPrevented) return;
  if (menuRef.value && !menuRef.value.contains(event.target as Node)) {
    closeMenu();
  }
}

const unsubscribeClick = onEvent("click", (e) => handleOutsideClick(e as MouseEvent));
const unsubscribeContextmenu = onEvent("contextmenu", (e) =>
  handleOutsideContextmenu(e as MouseEvent),
);
focusedIndex.value = -1;
nextTick(() => {
  const firstItem = menuRef.value?.querySelector('[role="menuitem"]:not([tabindex="-1"])');
  (firstItem as HTMLElement)?.focus();
});

onUnmounted(() => {
  unsubscribeClick();
  unsubscribeContextmenu();
});
</script>
