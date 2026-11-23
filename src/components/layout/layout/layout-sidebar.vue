<template>
  <aside :class="sidebarClasses" :style="sidebarStyle">
    <!-- 自定义折叠触发器 -->
    <slot name="trigger">
      <div
        v-if="showCollapseTrigger"
        :class="el('collapse-trigger')"
        role="button"
        tabindex="0"
        :aria-label="collapsed ? t('layout.sidebar.expand') : t('layout.sidebar.collapse')"
        :aria-expanded="!collapsed"
        @click="$emit('collapse', !collapsed)"
        @keydown.enter="$emit('collapse', !collapsed)"
        @keydown.space.prevent="$emit('collapse', !collapsed)"
      >
        <YdIcon name="chevronDown" :size="16" :rotate="collapsed ? 90 : -90" />
      </div>
    </slot>

    <!-- Logo 区域 - 点击可折叠/展开侧边栏 -->
    <div
      :class="el('logo')"
      role="button"
      tabindex="0"
      :aria-label="collapsed ? t('layout.sidebar.expand') : t('layout.sidebar.collapse')"
      :aria-expanded="!collapsed"
      @click="$emit('collapse', !collapsed)"
      @keydown.enter="$emit('collapse', !collapsed)"
      @keydown.space.prevent="$emit('collapse', !collapsed)"
      style="cursor: pointer"
    >
      <slot name="logo">
        <template v-if="logo">
          <img :src="logo" :class="el('logo-image')" :alt="title" />
        </template>
        <template v-else>
          <div :class="el('logo-icon')">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="28"
              height="28"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
              <line x1="3" y1="9" x2="21" y2="9" />
              <line x1="9" y1="21" x2="9" y2="9" />
            </svg>
          </div>
        </template>
      </slot>
      <Transition name="yd-layout-fade">
        <span v-if="!collapsed" :class="el('logo-title')">{{ title }}</span>
      </Transition>
    </div>

    <!-- 搜索框 -->
    <div v-if="searchable && !collapsed" :class="el('search')">
      <input
        v-model="searchQuery"
        type="text"
        :class="el('search-input')"
        :placeholder="t('layout.sidebar.searchPlaceholder')"
        :aria-label="t('layout.sidebar.searchPlaceholder')"
      />
      <span
        v-if="searchQuery"
        :class="el('search-clear')"
        role="button"
        tabindex="0"
        :aria-label="t('layout.sidebar.clearSearch')"
        @click="clearSearch"
        @keydown.enter="clearSearch"
        @keydown.space.prevent="clearSearch"
        >×</span
      >
    </div>

    <!-- 菜单区域 -->
    <div :class="el('menu-wrapper')">
      <slot name="sider">
        <YdSkeleton v-if="loading" :rows="6" :title="false" :animated="true" />
        <YdMenu
          v-else-if="displayMenuItems.length > 0"
          :model-value="activeKey"
          :items="
            displayMenuItems as import('../../../components/navigation/menu/use-menu-renderer').MenuItem[]
          "
          :mode="'vertical'"
          :collapsed="collapsed"
          :waterfall="waterfall"
          :layout="layout"
          :popup-align="popupAlign"
          :image-style="imageStyle"
          :reserve-icon-space="reserveIconSpace"
          :show-submenu-icon="showSubmenuIcon"
          :popup-offset-x="popupOffsetX"
          :popup-offset-y="popupOffsetY"
          :popup-fixed-top="popupFixedTop"
          :popup-height-offset="popupHeightOffset"
          :dropdown-theme="theme === 'dark' ? 'dark' : 'default'"
          :size="size"
          :dropdown-padding="dropdownPadding"
          :dropdown-gap="dropdownGap"
          :dropdown-min-col-width="dropdownMinColWidth"
          :dropdown-min-popup-width="dropdownMinPopupWidth"
          :dropdown-max-width="dropdownMaxWidth"
          :dropdown-card-border="dropdownCardBorder"
          :dropdown-breakpoints="dropdownBreakpoints"
          @update:model-value="handleMenuClick"
        />
        <div v-else-if="searchQuery && displayMenuItems.length === 0" :class="el('search-empty')">
          {{ t("layout.sidebar.noMatch") }}
        </div>
      </slot>
    </div>

    <!-- 底部支持信息 -->
    <div v-if="(footerText || $slots.footer) && !collapsed" :class="el('footer')">
      <slot name="footer">
        <div :class="el('footer-content')">{{ footerText }}</div>
      </slot>
    </div>

    <!-- 拖拽调整手柄（键盘可用：←/→ 每次 ±16px，Home 回最小、End 到最大） -->
    <div
      v-if="resizable && !collapsed && !isMobile"
      :class="el('resize-handle')"
      role="separator"
      tabindex="0"
      aria-orientation="vertical"
      :aria-label="t('layout.sidebar.resizeHandle')"
      :aria-valuenow="localWidth"
      :aria-valuemin="widthBounds[0]"
      :aria-valuemax="widthBounds[1]"
      @mousedown="handleDragStart"
      @keydown.left.prevent="nudgeWidth(-16)"
      @keydown.right.prevent="nudgeWidth(16)"
      @keydown.home.prevent="nudgeWidth(widthBounds[0] - localWidth)"
      @keydown.end.prevent="nudgeWidth(widthBounds[1] - localWidth)"
    />
  </aside>
</template>

<script setup lang="ts">
import "./layout-sidebar.css";
import { computed, ref, watch } from "vue";
import { cn } from "../../../utils/core";
import { t } from "../../../locales";
import { YdIcon } from "../../base/icon";
import { YdMenu } from "../../navigation/menu";
import { YdSkeleton } from "../../feedback/skeleton";
import type { LayoutTheme, MenuItem, Breakpoint } from "./types";
import type { ComponentSize } from "../../../types/base";
import { BREAKPOINT_VALUES } from "./types";
import { useBreakpoint } from "../../../composables/use-breakpoint";
import {
  findMenuPath,
  findMenuItem,
  searchMenuItems,
  filterMenuItems,
} from "../../../composables/use-menu";
import { useSidebarResize, normalizeWidthBounds } from "../../../composables/use-sidebar-resize";
import { Z_INDEX } from "../../../styles/tokens";

defineOptions({ name: "YdLayoutSidebar" });

interface Props {
  /** Logo 图片 */
  logo?: string;
  /** 标题 */
  title?: string;
  /** 是否折叠 */
  collapsed?: boolean;
  /** 主题 */
  theme?: LayoutTheme;
  /** 菜单数据 */
  menuItems?: MenuItem[];
  /** 当前激活菜单 */
  activeKey?: string;
  /** 折叠时的宽度 */
  collapsedWidth?: number;
  /** 展开时的宽度 */
  expandedWidth?: number;
  /** 最小宽度 */
  minWidth?: number;
  /** 最大宽度 */
  maxWidth?: number;
  /** 是否允许拖拽调整宽度 */
  resizable?: boolean;
  /** 是否移动端模式 */
  isMobile?: boolean;
  /** 菜单瀑布流模式 - 子菜单横向展开为网格 */
  waterfall?: boolean;
  /** 瀑布流布局算法: auto-自适应网格, classic-经典多列, masonry-智能分配(列间等高) */
  layout?: "auto" | "classic" | "masonry";
  /** 弹窗对齐方式: 'trigger' 对齐触发项, 'container' 对齐整个菜单容器 */
  popupAlign?: "trigger" | "container";
  /** 菜单图片风格: default-传统, category-紧凑(瀑布流), elegant-优雅 */
  imageStyle?: "default" | "category" | "elegant";
  /** 底部支持文字 */
  footerText?: string;
  /** 是否显示搜索框 */
  searchable?: boolean;
  /** 当前用户角色 - 用于权限过滤 */
  roles?: string | string[];
  /** 点击 Logo 是否触发折叠（默认 true） */
  showCollapseTrigger?: boolean;
  /** 是否预留图标空间 - 保证菜单项文字对齐 */
  reserveIconSpace?: boolean;
  /** 响应式断点，达到断点时自动折叠 */
  breakpoint?: Breakpoint;
  /** 是否显示加载骨架屏 */
  loading?: boolean;
  /** 二级/三级菜单是否显示前缀图标 */
  showSubmenuIcon?: boolean;
  /** 弹窗水平偏移量（px），默认 4 */
  popupOffsetX?: number;
  /** 弹窗垂直偏移量（px），默认 4 */
  popupOffsetY?: number;
  /** 弹出层固定顶部位置（px），设置后所有弹出层统一从该位置开始 */
  popupFixedTop?: number;
  /** 弹窗底部偏移量（px），正值减小弹窗高度，负值增大弹窗高度，默认 0 */
  popupHeightOffset?: number;
  /** 菜单尺寸 */
  size?: ComponentSize;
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
  /** Card 边框宽度（px），默认 2 */
  dropdownCardBorder?: number;
  /** 自定义断点配置，覆盖默认渐进式比例 */
  dropdownBreakpoints?: Array<{ threshold: number; ratio: number }>;
}

const props = withDefaults(defineProps<Props>(), {
  logo: "",
  title: "Admin",
  collapsed: false,
  theme: "light",
  menuItems: () => [],
  activeKey: "",
  collapsedWidth: 48,
  expandedWidth: 200,
  minWidth: 160,
  maxWidth: 480,
  resizable: true,
  waterfall: false,
  layout: "auto",
  popupAlign: "trigger",
  imageStyle: "category",
  footerText: "",
  searchable: false,
  roles: () => [] as string[],
  showCollapseTrigger: false,
  reserveIconSpace: true,
  breakpoint: undefined,
  loading: false,
  showSubmenuIcon: false,
  popupOffsetX: 0,
  popupOffsetY: 4,
  popupHeightOffset: 0,
});

interface Emits {
  (e: "collapse", collapsed: boolean): void;
  (e: "menu-click", key: string, item: MenuItem): void;
  (e: "width-change", width: number): void;
  (e: "path-change", path: string[]): void;
  (e: "breakpoint", broken: boolean): void;
}

const emit = defineEmits<Emits>();

// 拖拽调整宽度 — useSidebarResize composable
const { localWidth, handleDragStart, nudgeWidth } = useSidebarResize({
  initialWidth: props.expandedWidth,
  minWidth: () => props.minWidth,
  maxWidth: () => props.maxWidth,
  onWidthChange: (width) => emit("width-change", width),
});

/**
 * 归一后的宽度上下界 —— 与 `useSidebarResize` 内部夹值用**同一套规则**。
 *
 * `aria-valuemin`/`aria-valuemax` 若直接用原始 prop，`min > max`（传反）时会渲染出
 * `aria-valuemin="400" aria-valuemax="200"`，ARIA 明确禁止；`NaN` 还会变成字面量。
 * 视觉上宽度其实早已被夹进交换后的区间，三元组必须跟着一致。
 */
const widthBounds = computed(() => normalizeWidthBounds(props.minWidth, props.maxWidth));

// 断点检测 — 复用 useBreakpoint（全库唯一的 resize 监听来源），
// 不再手写 window.addEventListener("resize") + debounce(150)。
// ⚠️ 此前是第三套独立监听：layout.vue 一套（100ms）、header 一套（100ms）、
// 侧边栏一套（150ms），三者的判定阈值与节流时机都不一致，同一个视口变化
// 可能触发不同结论的 breakpoint 事件。
const { width: viewportWidth } = useBreakpoint();
const isBelowBreakpoint = computed(() => {
  if (!props.breakpoint) return false;
  return viewportWidth.value < BREAKPOINT_VALUES[props.breakpoint];
});

// 仅在「跨过阈值」时发事件（而非每次 resize 都发），避免抖动
watch(isBelowBreakpoint, (broken) => {
  if (!props.breakpoint) return;
  emit("breakpoint", broken);
});

// 监听外部宽度变化
watch(
  () => props.expandedWidth,
  (val) => {
    if (val && val !== localWidth.value) {
      localWidth.value = val;
    }
  },
);

// 搜索相关
const searchQuery = ref("");

function clearSearch() {
  searchQuery.value = "";
}

// 根据搜索词、hidden 与角色过滤菜单。
// 统一走 use-menu 的 filterMenuItems（单一实现），修复两点：
// ① 旧本地实现在 roles 为空时提前返回，`hidden: true` 的菜单项被照常渲染
//   （YdMenu 自身不消费 hidden）；② 异步 children（`() => Promise<MenuItem[]>`）
//   不是数组，被旧实现当作「过滤后为空的父级」整项丢弃。
const displayMenuItems = computed(() => {
  const userRoles = props.roles;
  const roleArray = Array.isArray(userRoles) ? userRoles : userRoles ? [userRoles] : [];
  // roles 未配置时只做 hidden 过滤；配置后叠加角色过滤（不启用 permission 维度）
  let items = filterMenuItems(
    props.menuItems || [],
    roleArray.length > 0 ? { roles: roleArray } : undefined,
  );

  // 搜索过滤
  if (!searchQuery.value || !searchQuery.value.trim()) {
    return items;
  }
  return searchMenuItems(items, searchQuery.value.trim());
});

// 监听折叠状态，清除搜索
watch(
  () => props.collapsed,
  () => {
    if (props.collapsed) {
      searchQuery.value = "";
    }
  },
);

// 是否移动端展开模式
const isMobileExpanded = computed(() => props.isMobile && !props.collapsed);

// 类名
const sidebarClasses = computed(() =>
  cn(
    "yd-layout-sidebar",
    `yd-layout-sidebar--${props.theme}`,
    props.collapsed && "yd-layout-sidebar--collapsed",
    isMobileExpanded.value && "yd-layout-sidebar--fixed",
  ),
);

// 生成子元素类名
function el(name: string) {
  return `yd-layout-sidebar__${name}`;
}

/**
 * 侧栏宽度（px）。
 *
 * 两条来源都必须归一：
 *  - `resizable` → `localWidth`（`useSidebarResize` 已夹过）；
 *  - 非 `resizable` → 直接读 `props.expandedWidth`，它是**消费者传入的 prop**，
 *    可以是负数 / NaN —— 负数产出 `width: -50px`，浏览器**整条丢弃**该声明，
 *    侧栏随之退回到内容撑开的宽度，与配置值完全无关。
 */
const normalizedExpandedWidth = computed(() => {
  const [lo, hi] = normalizeWidthBounds(props.minWidth, props.maxWidth);
  const raw = props.expandedWidth;
  if (!Number.isFinite(raw)) return lo;
  return Math.min(hi, Math.max(lo, raw));
});

/** 折叠宽度同样来自消费者，`-8px` 会被浏览器整条丢弃。 */
const normalizedCollapsedWidth = computed(() => {
  const raw = props.collapsedWidth;
  return Number.isFinite(raw) ? Math.max(0, raw) : 0;
});

// 样式
const sidebarStyle = computed(() => {
  const isMobileMode = props.isMobile && !props.collapsed;
  // 使用 localWidth 如果启用了 resizable，否则使用归一后的 expandedWidth
  const currentWidth =
    props.resizable && !props.collapsed && !isMobileMode
      ? localWidth.value
      : normalizedExpandedWidth.value;
  // 移动端展开时全屏覆盖
  const width = props.collapsed
    ? `${normalizedCollapsedWidth.value}px`
    : isMobileMode
      ? "100%"
      : `${currentWidth}px`;

  const style: Record<string, string> = {
    width,
    flex: isMobileMode ? "none" : `0 0 ${width}`,
  };

  // 移动端展开模式使用 fixed 定位
  if (isMobileMode) {
    style.position = "fixed";
    style.left = "0";
    style.top = "0";
    style.height = "100%";
    // 全局层级 token（原硬编码 1000 = dropdown，此处语义上属于「浮层抽屉」，
    // 仍取 dropdown 以保持与既有渲染完全一致；高于遮罩 999 才能盖住它）
    style.zIndex = String(Z_INDEX.DROPDOWN);
  }

  return style;
});

// 菜单点击处理 - 接收从 YdMenu 传来的事件
function handleMenuClick(keyOrItem: string | MenuItem) {
  // YdMenu emit 'update:modelValue' 传 key, emit 'select' 传 item
  const key = typeof keyOrItem === "string" ? keyOrItem : keyOrItem.key;
  const item =
    typeof keyOrItem === "string" ? findMenuItem(props.menuItems || [], keyOrItem) : keyOrItem;

  if (!item || item.disabled) return;

  // 计算面包屑路径
  const path = findMenuPath(props.menuItems || [], key);
  const pathLabels = path.map((p) => p.label);

  // 发送菜单点击和路径事件
  emit("menu-click", key, item);
  emit("path-change", pathLabels);
}
</script>
