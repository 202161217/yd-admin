<template>
  <Teleport to="body">
    <div
      v-if="visible"
      ref="menuRef"
      :class="e('context-menu')"
      :style="style"
      role="menu"
      @click.stop
    >
      <!-- 内置菜单项 -->
      <template v-if="!$slots.default">
        <div
          v-for="item in resolvedItems"
          :key="item.action"
          :class="e('ctx-item')"
          role="menuitem"
          tabindex="0"
          @click="$emit('select', item.action)"
          @keydown.enter="$emit('select', item.action)"
          @keydown.space.prevent="$emit('select', item.action)"
        >
          {{ item.label }}
        </div>
      </template>

      <!-- 自定义插槽内容 -->
      <slot v-else :tab="currentTab" :actions="LABEL_MAP" />
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import "./tab-context-menu.css";
import { computed, onUnmounted, ref } from "vue";
import { useNamespace } from "../../../composables/use-namespace";
import { t } from "../../../locales/index.js";
import { isClickOutside } from "../../../utils/click-outside";
import { onEvent } from "../../../utils/event-registry";
import type { TabItem } from "../../../types";

defineOptions({ name: "YdTabContextMenu" });

const { e } = useNamespace("yd-tabs");

type ContextMenuAction =
  | "refresh"
  | "close"
  | "closeRight"
  | "closeOthers"
  | "closeAll"
  | "fullscreen";

const LABEL_MAP: Record<ContextMenuAction, string> = {
  refresh: t("tabs.refresh"),
  close: t("tabs.close"),
  closeRight: t("tabs.closeRight"),
  closeOthers: t("tabs.closeOthers"),
  closeAll: t("tabs.closeAll"),
  fullscreen: t("tabs.fullscreen"),
};

const DEFAULT_ITEMS: { action: ContextMenuAction; label: string }[] = Object.entries(LABEL_MAP).map(
  ([action, label]) => ({ action: action as ContextMenuAction, label }),
);

interface Props {
  visible: boolean;
  style: Record<string, string>;
  /** 自定义菜单项列表，不传则显示默认全部项 */
  items?: ContextMenuAction[];
  /** 当前右键点击的 Tab（用于插槽） */
  currentTab?: TabItem | null;
}

const props = withDefaults(defineProps<Props>(), {
  items: undefined,
  currentTab: null,
});

const resolvedItems = computed(() => {
  if (props.items && props.items.length > 0) {
    return props.items.map((action) => ({
      action,
      label: LABEL_MAP[action],
    }));
  }
  return DEFAULT_ITEMS;
});

interface Emits {
  (e: "select", action: string): void;
  (e: "close"): void;
}

const emit = defineEmits<Emits>();

const menuRef = ref<HTMLElement>();

// Listen for clicks outside to close
function handleClickOutside(event: MouseEvent) {
  if (isClickOutside(event, menuRef.value)) {
    emit("close");
  }
}

const unsubscribeClick = onEvent("click", handleClickOutside as (e: Event) => void);

onUnmounted(() => {
  unsubscribeClick();
});
</script>
