<template>
  <Teleport to="body">
    <div
      v-if="visible"
      ref="menuRef"
      :class="e('context-menu')"
      :style="style"
      role="menu"
      @click.stop
      @keydown="handleKeydown"
    >
      <!-- 内置菜单项 -->
      <template v-if="!$slots.default">
        <div
          v-for="item in resolvedItems"
          :key="item.action"
          :class="e('ctx-item')"
          role="menuitem"
          :tabindex="-1"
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
import { computed, nextTick, onUnmounted, ref, watch } from "vue";
import { useNamespace } from "../../../composables/use-namespace";
import { useEscapeLayer } from "../../../composables/use-escape-layer";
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

/**
 * 右键菜单的键盘可达性（第一百九十五轮）。
 *
 * 同族 `context-menu.vue` 打开后会把焦点落到首个可用项，并让容器响应
 * Escape 关闭；本组件此前两者都没有 —— 菜单渲染出 6 个 `menuitem`，
 * 焦点却停在 `<body>`：键盘用户 Tab 进来只能从头逐个穿过，按 Escape
 * 也关不掉（`role="menu"` 的键盘约定完全落空）。
 *
 * Escape 走 `useEscapeLayer`：宿主 Modal / Drawer 也在监听 Escape，
 * 用层级栈保证只有最上面这层响应。
 */
const layer = useEscapeLayer(() => props.visible);

function handleKeydown(event: KeyboardEvent) {
  if (event.key === "Escape") {
    if (!layer.claim(event)) return;
    event.preventDefault();
    emit("close");
    return;
  }
  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;

  const items = Array.from(menuRef.value?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
  if (items.length === 0) return;
  event.preventDefault();

  const at = items.indexOf(document.activeElement as HTMLElement);
  const next =
    event.key === "Home"
      ? 0
      : event.key === "End"
        ? items.length - 1
        : event.key === "ArrowDown"
          ? (at + 1) % items.length
          : at <= 0
            ? items.length - 1
            : at - 1;
  items[next]?.focus();
}

/** 打开时把焦点交给首个菜单项；自定义插槽内容不受控，跳过 */
function focusFirstItem() {
  nextTick(() => {
    const first = menuRef.value?.querySelector<HTMLElement>('[role="menuitem"]');
    first?.focus();
  });
}

watch(
  () => props.visible,
  (open) => {
    if (open) focusFirstItem();
  },
  { immediate: true },
);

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
