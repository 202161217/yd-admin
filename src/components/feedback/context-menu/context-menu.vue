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
        <!-- ⚠️ 遍历 `renderItems`（已归一化并完成类型收窄），**不要**直接遍历 `props.items`：
             判别字段 `separator?: false` 是**可选**的，Vue 模板侧的 `v-if/v-else` 隐式收窄
             对可选的判别属性不可靠 → 否则模板里每处字段访问都得写一遍 `asActionItem(item)!`。 -->
        <template v-for="(entry, index) in renderItems" :key="entry.key || index">
          <!-- Separator -->
          <div v-if="entry.separator" :class="e('separator')" />
          <!-- Menu Item -->
          <div
            v-else-if="entry.action"
            :class="[
              e('item'),
              { [e('item--disabled')]: entry.action.disabled },
              { [e('item--active')]: entry.action.active },
            ]"
            role="menuitem"
            :tabindex="entry.action.disabled ? -1 : 0"
            :aria-disabled="entry.action.disabled || undefined"
            @click="handleClick(entry.action)"
            @mouseenter="handleItemMouseEnter(entry.action)"
            @keydown.enter.space.prevent="handleClick(entry.action)"
          >
            <YdIcon
              v-if="entry.action.icon"
              :class="e('item-icon')"
              :name="entry.action.icon"
              :size="16"
            />
            <span :class="e('item-label')">{{ entry.action.label }}</span>
            <span v-if="entry.action.shortcut" :class="e('item-shortcut')">{{
              entry.action.shortcut
            }}</span>
            <!-- Submenu Arrow -->
            <YdIcon
              v-if="entry.action.children?.length"
              :class="e('item-arrow')"
              name="arrowRight"
              size="16"
            />
          </div>
          <!-- Submenu -->
          <div
            v-if="entry.action?.children?.length && isSubmenuOpen(entry.action)"
            :class="e('submenu')"
            :style="getSubmenuStyle()"
          >
            <YdContextMenu
              v-if="props.depth < 3"
              :items="entry.action.children"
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
import { cn } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
import { useEscapeLayer } from "../../../composables/use-escape-layer";
import { Z_INDEX } from "../../../styles/tokens";
import YdIcon from "../../base/icon/icon.vue";
import { onEvent } from "../../../utils/event-registry";
import type { ContextMenuItem, ContextMenuActionItem } from "./types";
const { e } = useNamespace("yd-context-menu");

defineOptions({ name: "YdContextMenu" });

// ⚠️ `ContextMenuItem` 统一从 ./types 引入（原在此处重复声明，会与 types.ts 漂移）。
// 对外透出由 feedback/index.ts 的 `export type { ContextMenuItem }` 负责。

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
// 菜单是独立的一层：宿主弹窗内右键菜单打开时，Escape 应只关菜单
const escapeLayer = useEscapeLayer(() => props.visible);
const activeSubmenuKey = ref<string | null>(null);
const focusedIndex = ref(-1);

/**
 * 把判别联合 `ContextMenuItem` 归一化成**已收窄**的渲染条目：
 * 分隔线 → `{ separator: true }`；普通项 → `{ separator: false, action }`。
 *
 * ⚠️ 必须做这一步而不能在模板里直接访问 `item.label` 等字段：
 * 判别字段写成 `separator?: false`（**可选**）时，Vue 模板的 `v-if/v-else` 不做可靠收窄
 * （TS 只对**必选**的判别属性做成员收窄），模板侧会退化成
 * 「每处字段访问都写一遍 `asActionItem(item)!`」。
 *
 * 这里把它换成**必选**判别字段 `separator: boolean` + `action?`：
 * `v-if="entry.separator"` / `v-else-if="entry.action"` 走的都是可靠路径。
 */
interface RenderEntry {
  key?: string;
  separator: boolean;
  action?: ContextMenuActionItem;
}

/**
 * 归一后的条目列表。
 *
 * `withDefaults` 只兜 `undefined`：消费者传 `:items="null"`（接口字段为 null 是常态）时
 * `null` 会原样进来，`renderItems` 的 `.map` 在它上面抛 TypeError ——
 * `visible` 为真时整块菜单挂载即崩。模板与 `renderItems` 统一从这里取。
 *
 * 数组项也可能为 `null`（后端稀疏结果、`any` 化的接口层）：`renderItems` 读
 * `item.separator` / `item.key` 会抛 TypeError，症状与上一条完全相同。
 */
const menuItems = computed(() => {
  const list = Array.isArray(props.items) ? props.items : [];
  return list.some((item) => !item) ? list.filter(Boolean) : list;
});

const renderItems = computed<RenderEntry[]>(() =>
  menuItems.value.map((item) =>
    item.separator
      ? { key: item.key, separator: true }
      : { key: item.key, separator: false, action: item },
  ),
);

// ⚠️ `disabled` 只在 `ContextMenuActionItem` 上 → 从已收窄的 `renderItems` 取，
// 不能直接 filter `props.items`（联合类型下拿不到 `disabled`）。
const interactableItems = computed(() =>
  renderItems.value
    .map((entry) => entry.action)
    .filter((action): action is ContextMenuActionItem => !!action && !action.disabled),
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
      const current = interactableItems.value[focusedIndex.value];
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
      // 内嵌在 Modal 等弹层里时，只有本层是栈顶才消费这次按键
      if (!escapeLayer.claim(event)) break;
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

/**
 * ⚠️ 坐标必须归一（第九十一轮）：右键菜单是 `position: fixed` 浮层，
 * `x` / `y` 来自鼠标事件（`e.clientX/Y`）或调用方计算 —— `NaN` 拼出 `"left: NaNpx"`
 * 被浏览器丢弃后落到 `left: auto`，菜单出现在**文档流默认位置**（通常挤在浮层容器左上角
 * 或已经完全跑出视口），用户看到的是「右键没反应」而不是「位置算错了」。
 * 非法值回落 0；负数保留（贴边的极端位置是合法值）。
 */
const menuStyle = computed(() => ({
  position: "fixed" as const,
  left: `${typeof props.x === "number" && Number.isFinite(props.x) ? props.x : 0}px`,
  top: `${typeof props.y === "number" && Number.isFinite(props.y) ? props.y : 0}px`,
  zIndex: Z_INDEX.TOP_LAYER,
}));

/**
 * ⚠️ 入参类型是 `ContextMenuActionItem`（已收窄），不是 `ContextMenuItem` ——
 * 原实现收 `ContextMenuItem` 却访问 `item.key`，在联合类型下靠可选字段侥幸通过，
 * 是「调用点必须先自己收窄」的隐患。改由归一化后的 `entry.action` 传入。
 */
function isSubmenuOpen(item: ContextMenuActionItem) {
  return item.key ? activeSubmenuKey.value === item.key : false;
}

/**
 * ⚠️ 原实现收 `ContextMenuItem` 形参但**完全未使用**（`_item`）—— 它只按菜单根元素
 * （`menuRef`）的 `getBoundingClientRect()` 定位。改为无参，避免类型上声称
 * 「按项定位」而实际不是。
 */
function getSubmenuStyle() {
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

function handleClick(item: ContextMenuActionItem) {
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

function handleItemMouseEnter(item: ContextMenuActionItem) {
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
