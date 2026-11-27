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
          tabindex="-1"
          :aria-activedescendant="activeDescendantId"
          :style="menuStyle"
          @click.stop
          @mouseenter="handleMenuEnter"
          @mouseleave="handleMenuLeave"
          @keydown.esc="handleEscape($event)"
          @keydown.down.prevent="handleMenuKeydown"
          @keydown.up.prevent="handleMenuKeydown"
          @keydown.enter="handleMenuKeydown"
          @keydown.space.prevent="handleMenuKeydown"
          @keydown.home.prevent="handleHomeKey"
          @keydown.end.prevent="handleEndKey"
          @keydown.tab="handleTab"
        >
          <!-- Virtual scroll container for large lists -->
          <div
            v-if="isVirtualActive"
            ref="scrollContainerRef"
            :class="e('virtual-container')"
            :style="{ height: virtualViewportHeight + 'px', overflow: 'auto' }"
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
                    :id="itemDomId(virtualStartIndex + vIdx)"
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
            <template v-for="item in items" :key="item.key">
              <div v-if="item.type === 'divider'" :class="e('divider')" role="separator" />
              <div
                v-else
                :class="[
                  e('item'),
                  { [e('item--disabled')]: item.disabled },
                  { [e('item--highlighted')]: highlightedIndex === flatIndexOf(item) },
                ]"
                :id="itemDomId(flatIndexOf(item))"
                role="menuitem"
                :aria-disabled="item.disabled"
                :tabindex="-1"
                @click="handleItemClick(item)"
                @mouseenter="highlightedIndex = flatIndexOf(item)"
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
          </template>

          <!-- Submenu（两条分支共用一份：虚拟列表此前只渲染了箭头、没有这个 Teleport，
               hover 后 submenuTarget 被赋值却无人消费，子菜单完全不出现） -->
          <Teleport v-if="submenuTarget?.children?.length" to="body">
            <div
              ref="submenuRef"
              :class="e('menu')"
              role="menu"
              :style="submenuStyle"
              @click.stop
              @mouseenter="handleMenuEnter"
              @mouseleave="handleSubmenuLeave"
              @keydown.esc="handleEscape($event)"
            >
              <template v-for="child in submenuTarget.children" :key="child.key">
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
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import "./dropdown.css";
import { computed, nextTick, onUnmounted, ref, useId, watch } from "vue";
import { Z_INDEX } from "../../../styles/tokens";
import { cn, debounce } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
import { useEscapeLayer } from "../../../composables/use-escape-layer";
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
// 菜单是独立的一层：宿主弹窗内打开下拉时，Escape 应只关下拉
const escapeLayer = useEscapeLayer(() => visible.value);
const triggerRef = ref<HTMLElement>();
const menuRef = ref<HTMLElement>();
const submenuRef = ref<HTMLElement[]>();
const scrollContainerRef = ref<HTMLElement>();
let closeTimer: ReturnType<typeof setTimeout> | null = null;
let submenuTimer: ReturnType<typeof setTimeout> | null = null;

// ─── Keyboard Navigation State ────────────────────────────────────────────
const highlightedIndex = ref(-1);
const submenuTarget = ref<DropdownItem | null>(null);
/** 子菜单的锚点父条目 —— 必须存**元素**，不能靠下标反推 */
const submenuAnchor = ref<HTMLElement | null>(null);

// ─── Virtual Scrolling State ──────────────────────────────────────────────
const virtualScrollTop = ref(0);
const VIRTUAL_ITEM_HEIGHT = 36;

const isVirtualActive = computed(() => props.items.length > safeThreshold.value);

/**
 * 数值 prop 必须先归一再用 —— `vue-tsc` 只保证是 `number`，`NaN` / `Infinity` /
 * 负数全部合法，而它们在这三处的失效方向都是「静默放开或清空」：
 *
 * - `virtualThreshold: NaN` ⇒ `length > NaN` 恒假 ⇒ **虚拟滚动彻底关闭**，30 项全量渲染；
 * - `virtualContainerHeight: NaN` ⇒ `height: NaNpx` 被浏览器丢弃、可视计数为 `NaN`
 *   ⇒ `slice` 返回空数组 ⇒ **30 个条目全部消失**（实测 0 项）；`-100` 同样 0 项；
 * - `submenuDelay: NaN` ⇒ `setTimeout(fn, NaN)` 被钳到 ≈0 ⇒ 延迟形同虚设。
 *
 * 同族 `select.vue` / `tree-select.vue` 各有 `safeRowHeight` / `safeMaxHeight` 一族的
 * 归一函数，只有本组件没有 —— 这就是缺口位置。
 */
const safeThreshold = computed(() =>
  typeof props.virtualThreshold === "number" && Number.isFinite(props.virtualThreshold)
    ? Math.max(0, props.virtualThreshold)
    : 100,
);

const safeContainerHeight = computed(() =>
  typeof props.virtualContainerHeight === "number" &&
  Number.isFinite(props.virtualContainerHeight) &&
  props.virtualContainerHeight > 0
    ? props.virtualContainerHeight
    : 320,
);

const safeSubmenuDelay = computed(() =>
  typeof props.submenuDelay === "number" && Number.isFinite(props.submenuDelay)
    ? Math.max(0, props.submenuDelay)
    : 200,
);

const flatItems = computed(() => {
  return props.items.filter((item) => item.type !== "divider");
});

const virtualTotalHeight = computed(() => flatItems.value.length * VIRTUAL_ITEM_HEIGHT);

const virtualViewportHeight = computed(() => {
  return Math.min(safeContainerHeight.value, virtualTotalHeight.value);
});

const virtualStartIndex = computed(() => Math.floor(virtualScrollTop.value / VIRTUAL_ITEM_HEIGHT));

const virtualVisibleCount = computed(
  () => Math.ceil(virtualViewportHeight.value / VIRTUAL_ITEM_HEIGHT) + 2,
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

/**
 * 位置重算的触发器。
 *
 * `menuStyle` 只读 props 与 `triggerRef`，**没有任何响应式依赖会随滚动改变** ——
 * 原注释写的「Reposition is handled by menuStyle computed」是错的：`position: fixed`
 * 的浮层不会自己跟页面滚动，实测滚动 100px 后 `top` 仍是 336px，而触发器已到 200。
 * `scrollBehavior: "reposition"` 因此只做到了「不关闭」，没做到「跟随」。
 */
const positionTick = ref(0);

const menuStyle = computed(() => {
  // 订阅滚动，让上面的几何计算在每次滚动后重跑
  void positionTick.value;
  if (!triggerRef.value) return {};
  const rect = triggerRef.value.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const offset = 4;
  const margin = 8;

  // Estimate menu dimensions
  const estimatedItemHeight = 36;
  const menuHeight = isVirtualActive.value
    ? virtualViewportHeight.value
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
  // 与 menuStyle 同理：固定定位的浮层不会自己跟随滚动
  void positionTick.value;
  if (!submenuTarget.value || !triggerRef.value) return {};
  const menuWidth = 160;
  const menuHeight = (submenuTarget.value.children?.length || 0) * 36 + 16;

  // 锚定**真实的父条目**，而不是「触发器顶 + 原始下标 × 估算行高」。
  // 后者三处都不成立：菜单从触发器下方展开（起点不是 triggerRect.top）、
  // 分隔线不占行（原始下标比可见行多）、虚拟滚动下条目位置由滚动量决定。
  // 实测：Share 在第 3 行（真实 top 212）时子菜单画在 176，整整差一行。
  const anchor = submenuAnchor.value;
  let top: number;
  let left: number;
  if (anchor) {
    const rect = anchor.getBoundingClientRect();
    top = rect.top - 4;
    left = rect.right + 4;
  } else {
    // 键盘 / 无指针触发路径取不到条目元素时回落到触发器右侧
    const triggerRect = triggerRef.value.getBoundingClientRect();
    top = triggerRect.top;
    left = triggerRect.right + 4;
  }

  const vw = window.innerWidth;
  const vh = window.innerHeight;

  if (left + menuWidth > vw - 8) {
    left = anchor
      ? anchor.getBoundingClientRect().left - menuWidth - 4
      : triggerRef.value.getBoundingClientRect().left - menuWidth - 4;
  }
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

/**
 * 渲染侧的 `--highlighted` 与游标必须用同一套下标。
 *
 * `highlightedIndex` 的语义是「`nonDividerItems` 中的位置」（`navigateHighlight`
 * 与虚拟列表的 `virtualStartIndex + vIdx` 都按它写入），而模板此前拿 `v-for` 的
 * 原始下标比较 —— 两者仅在分隔线之前的条目上恰好相等。分隔线之后的条目会整体
 * 错位一格：键盘高亮落在错的行上，鼠标 hover 又把原始下标写进游标，下一次方向键
 * 从错误位置继续。
 */
const flatIndexByKey = computed(() => {
  const map = new Map<string, number>();
  nonDividerItems.value.forEach((item, index) => map.set(item.key, index));
  return map;
});

function flatIndexOf(item: DropdownItem): number {
  return flatIndexByKey.value.get(item.key) ?? -1;
}

/** 本实例的唯一前缀 —— 同页多个下拉时条目 id 不能相撞 */
const uid = useId();

/** 条目 DOM id：以**扁平下标**为键，键盘游标与渲染共用同一套编号 */
function itemDomId(index: number): string {
  return `${uid}-item-${index}`;
}

/**
 * 当前高亮项对应的条目 id（`aria-activedescendant` 的值）。
 *
 * 焦点始终停在菜单容器上（条目 `tabindex="-1"`），高亮只改 CSS 类 ——
 * 没有这个引用，读屏用户按方向键**听不到任何变化**，按 Enter 却会激活
 * 一个看不见的条目。与 `YdTree`（第一百九十八轮）同一条 ARIA 契约。
 *
 * 必须与游标同源：游标是 `nonDividerItems` 的下标，`itemDomId` 也按它编号。
 * 游标为 `-1`（未高亮）时返回 `undefined` —— Vue 会移除该属性，而不是渲染 "undefined"。
 */
const activeDescendantId = computed<string | undefined>(() =>
  highlightedIndex.value >= 0 ? itemDomId(highlightedIndex.value) : undefined,
);

/**
 * 把任意起点收敛到一个可高亮的条目。
 *
 * 四个入口（继续导航、Home、End、键盘打开时落到首项）必须共用这一份判定 ——
 * 否则「跳过禁用项」只在方向键上成立：Home/End 落在禁用项上时，CSS 的
 * `--highlighted:not(--disabled)` 会连高亮都不画，用户按键后屏幕上毫无变化。
 */
function resolveEnabledIndex(index: number, direction: 1 | -1): number {
  const max = getMaxIndex();
  if (max < 0) return -1;

  let next = index;
  if (next < 0) next = max;
  if (next > max) next = 0;

  let attempts = 0;
  while (nonDividerItems.value[next]?.disabled && attempts < max + 1) {
    next += direction;
    if (next < 0) next = max;
    if (next > max) next = 0;
    attempts++;
  }

  return nonDividerItems.value[next]?.disabled ? -1 : next;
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

function handleEscape(event?: KeyboardEvent) {
  // 内嵌在 Modal 等弹层里时，只有本层是栈顶才消费这次按键
  if (event && !escapeLayer.claim(event)) return;
  visible.value = false;
  emit("close");
  triggerRef.value?.focus();
  highlightedIndex.value = -1;
  submenuTarget.value = null;
  submenuAnchor.value = null;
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
      highlightedIndex.value = resolveEnabledIndex(0, 1);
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
  } else if (e.key === "Enter" || e.key === " ") {
    // 菜单容器持有焦点（与 context-menu / tab-context-menu 的键盘模型一致），
    // 焦点从不在条目上，所以 Enter / Space 只能由容器转交给当前高亮项。
    const target = nonDividerItems.value[highlightedIndex.value];
    if (target) handleItemClick(target);
  }
}

function handleHomeKey() {
  highlightedIndex.value = resolveEnabledIndex(0, 1);
  scrollToHighlighted();
}

function handleEndKey() {
  highlightedIndex.value = resolveEnabledIndex(getMaxIndex(), -1);
  scrollToHighlighted();
}

function handleTab() {
  visible.value = false;
  emit("close");
  highlightedIndex.value = -1;
}

function navigateHighlight(direction: 1 | -1) {
  if (getMaxIndex() < 0) return;
  highlightedIndex.value = resolveEnabledIndex(highlightedIndex.value + direction, direction);
  scrollToHighlighted();
}

function scrollToHighlighted() {
  const container = scrollContainerRef.value;

  // 虚拟模式：容器是 `virtual-container`，按固定行高估算位置
  if (container && isVirtualActive.value) {
    const itemTop = highlightedIndex.value * VIRTUAL_ITEM_HEIGHT;
    if (itemTop < container.scrollTop) {
      container.scrollTop = itemTop;
    } else if (itemTop + VIRTUAL_ITEM_HEIGHT > container.scrollTop + safeContainerHeight.value) {
      container.scrollTop = itemTop + VIRTUAL_ITEM_HEIGHT - safeContainerHeight.value;
    }
    return;
  }

  // 非虚拟模式：菜单自身可滚动（`max-height: 400px`），必须同样跟随。
  // 此前这里直接 `return` —— 20 项、菜单 400px 时按 `End` 高亮走到第 20 行、
  // 高亮正确，但 `scrollTop` 恒 0，用户**看不到自己选中了哪一项**。
  // 同族 `select.vue` 的 `scrollToIndex` 早就有这条分支，注释记录的正是同一症状。
  const menu = menuRef.value;
  if (!menu || highlightedIndex.value < 0) return;
  const target = menu.querySelector<HTMLElement>(
    `#${CSS.escape(itemDomId(highlightedIndex.value))}`,
  );
  if (!target) return;
  const itemTop = target.offsetTop;
  const itemBottom = itemTop + target.offsetHeight;
  if (itemTop < menu.scrollTop) {
    menu.scrollTop = itemTop;
  } else if (itemBottom > menu.scrollTop + menu.clientHeight) {
    menu.scrollTop = itemBottom - menu.clientHeight;
  }
}

// ─── Submenu Handlers ─────────────────────────────────────────────────────

function handleSubmenuEnter(item: DropdownItem, event: MouseEvent) {
  if (submenuTimer) clearTimeout(submenuTimer);
  // 锚点必须是**行元素**，不是触发子菜单的那个箭头 span（箭头只有 14px 宽）。
  // 在同步处理器里就求值：延迟 `submenuDelay` 之后 `event.currentTarget`
  // 已被置为 null（第一百二十四轮判据）。
  // `target` 与 `currentTarget` 哪个可用取决于派发方式，两者都查一遍。
  const arrow = (event.currentTarget ?? event.target) as HTMLElement | null;
  const anchor = arrow?.closest<HTMLElement>(`.${e("item")}`) ?? arrow?.parentElement ?? null;
  submenuTimer = setTimeout(() => {
    submenuAnchor.value = anchor;
    submenuTarget.value = item;
  }, safeSubmenuDelay.value);
}

function handleSubmenuLeave() {
  if (submenuTimer) clearTimeout(submenuTimer);
  submenuTimer = setTimeout(() => {
    submenuTarget.value = null;
    submenuAnchor.value = null;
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
  // 浮层是 position: fixed，几何必须重算 —— 见 positionTick 的说明
  positionTick.value++;
}

// ─── Timer Management ─────────────────────────────────────────────────────

function scheduleClose() {
  clearCloseTimer();
  closeTimer = setTimeout(() => {
    visible.value = false;
    emit("close");
    highlightedIndex.value = -1;
    submenuTarget.value = null;
    submenuAnchor.value = null;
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
    submenuAnchor.value = null;
  }
});

/**
 * 数据整体替换后游标必须复位。
 *
 * 游标是 `nonDividerItems` 的纯下标，列表重建后同一个数字指向的是**另一个条目**
 * （「3 项时 End 到 2」在换成 2 项后落到最后一项，而它并非用户选中的那个）；
 * 越界时更糟 —— 每个动作分支都前置 `nonDividerItems[highlightedIndex]`，
 * 方向键与 Enter 会一起静默失效。复位成 `-1`（本组件「无游标」的哨兵）。
 */
watch(
  () => props.items,
  () => {
    highlightedIndex.value = -1;
    submenuTarget.value = null;
    submenuAnchor.value = null;
  },
);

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
