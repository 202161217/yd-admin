<template>
  <component
    :is="watermarkWrapper.component"
    v-bind="watermarkWrapper.props"
    :class="layoutClasses"
    :data-theme="internalTheme"
    :style="layoutStyle"
  >
    <!-- 侧边栏 -->
    <slot
      name="sidebar"
      :collapsed="internalCollapsed"
      :theme="internalTheme"
      :toggle-collapsed="handleCollapse"
    >
      <YdLayoutSidebar
        v-if="hasSider"
        :logo="logo"
        :title="title"
        :collapsed="internalCollapsed"
        :theme="internalTheme"
        :menu-items="simple ? [] : resolvedMenuItems"
        :active-key="activeKey"
        :collapsed-width="siderCollapsedWidth"
        :expanded-width="internalSiderWidth"
        :is-mobile="isMobileMode"
        :waterfall="internalWaterfall"
        :popup-align="internalPopupAlign"
        :layout="props.layout"
        :image-style="props.imageStyle"
        :popup-offset-x="popupOffsetX"
        :popup-offset-y="popupOffsetY"
        :popup-fixed-top="effectivePopupFixedTop"
        :popup-height-offset="popupHeightOffset"
        :dropdown-padding="dropdownPadding"
        :dropdown-gap="dropdownGap"
        :dropdown-min-col-width="dropdownMinColWidth"
        :dropdown-min-popup-width="dropdownMinPopupWidth"
        :dropdown-max-width="dropdownMaxWidth"
        :dropdown-card-border="dropdownCardBorder"
        :dropdown-breakpoints="dropdownBreakpoints"
        :footer-text="simple ? '' : displayFooterText"
        :resizable="siderResizable"
        :searchable="searchable && !simple"
        :roles="roles"
        :show-collapse-trigger="showCollapseTrigger"
        :reserve-icon-space="reserveIconSpace"
        :breakpoint="simple ? undefined : breakpoint"
        @collapse="handleCollapse"
        @menu-click="handleMenuClick"
        @width-change="handleSiderWidthChange"
        @breakpoint="handleBreakpoint"
        @path-change="handlePathChange"
      >
        <template v-if="$slots.logo" #logo>
          <slot name="logo" />
        </template>
        <template v-if="$slots.sider" #sider>
          <slot name="sider" />
        </template>
        <template v-if="$slots['sidebar-footer']" #footer>
          <slot name="sidebar-footer" />
        </template>
      </YdLayoutSidebar>
    </slot>

    <!-- 桥接插槽：侧边栏和头部之间 -->
    <slot name="between-sidebar-and-header" />

    <!-- 主内容区 -->
    <div :class="mainClasses">
      <!-- 头部 -->
      <slot
        name="header-wrapper"
        :collapsed="internalCollapsed"
        :theme="internalTheme"
        :toggle-collapsed="handleCollapse"
      >
        <YdLayoutHeader
          v-if="hasHeader"
          :theme="internalTheme"
          :tabs="simple ? [] : resolvedTabs"
          :model-tabs="simple ? [] : resolvedTabs"
          :active-tab="activeTab"
          :user-info="simple ? undefined : userInfo"
          :user-info-mapping="userInfoMapping"
          :header-height="headerHeight"
          :is-mobile="isMobileMode"
          :fixed="headerFixed"
          :tabs-editable="tabsEditable"
          :tab-type="tabType"
          :context-menu-items="contextMenuItems"
          :show-settings="showSettings && !simple"
          :notification-count="notificationCount"
          :notification-mode="notificationMode"
          :show-language="showLanguage && !simple"
          :show-notification="showNotification && !simple"
          :language-items="displayLanguageItems"
          :user-menu-items="displayUserMenuItems"
          @tab-change="handleTabChange"
          @tab-close="handleTabClose"
          @tab-add="handleTabAdd"
          @tab-reorder="handleTabReorder"
          @update:model-tabs="handleModelTabsUpdate"
          @language-change="handleLanguageChange"
          @user-command="handleUserCommand"
          @notification-click="$emit('notification-click')"
          @toggle-sider="handleCollapse(true)"
          @settings-click="handleSettingsClick"
          @context-menu="handleContextMenu"
          @refresh="handleRefresh"
          @drag-start="handleDragStart"
          @drag-end="handleDragEnd"
        >
          <template #breadcrumb>
            <!-- 只有 showBreadcrumb 为 true 且 breadcrumbItems 有数据时才渲染 -->
            <YdBreadcrumb
              v-if="props.showBreadcrumb && breadcrumbItems.length > 0"
              :items="breadcrumbItems"
              :separator="props.breadcrumbSeparator"
            />
          </template>
          <template #prefix>
            <slot name="header-prefix" />
          </template>
          <template #actions>
            <slot name="header-actions" />
          </template>
          <!-- 透传 tab-context-menu 插槽 -->
          <template #tab-context-menu="{ tab, actions }">
            <slot name="tab-context-menu" :tab="tab" :actions="actions" />
          </template>
        </YdLayoutHeader>
      </slot>

      <!-- 内容区 -->
      <YdLayoutContent v-if="hasContent" :class="contentClass" :style="contentStyle">
        <slot />
      </YdLayoutContent>

      <!-- 底部区域 -->
      <YdLayoutFooter v-if="hasFooter">
        <slot name="footer" />
      </YdLayoutFooter>
    </div>

    <!-- 移动端遮罩层 -->
    <div v-if="maskVisible" :class="ns.e('mask')" @click="handleClickMask" />
    <YdLayoutSettings
      v-model:visible="settingsVisible"
      :settings-list="resolvedSettings"
      :theme="internalTheme"
      :collapsed="internalCollapsed"
      :sider-width="internalSiderWidth"
      :waterfall="internalWaterfall"
      :popup-align="internalPopupAlign"
      :font-size="internalFontSize as ComponentSize"
      @update:theme="internalTheme = $event"
      @update:collapsed="internalCollapsed = $event"
      @update:sider-width="internalSiderWidth = $event"
      @update:waterfall="internalWaterfall = $event"
      @update:popup-align="internalPopupAlign = $event"
      @update:font-size="internalFontSize = $event as ComponentSize"
    >
      <template #custom="{ slotName }">
        <slot :name="slotName" />
      </template>
    </YdLayoutSettings>
  </component>
</template>

<script setup lang="ts">
import "./layout.css";
import { computed, markRaw, onMounted, onUnmounted, provide, ref, watch } from "vue";
import { cn } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
import { useBreakpoint } from "../../../composables/use-breakpoint";
import { FONT_SIZE_MAP } from "../../../composables/use-font-size";
import { Z_INDEX } from "../../../styles/tokens";

import { useSyncedProp } from "../../../composables/use-synced-prop";
import { useConfig } from "../../../composables/use-config";
import { useLayoutRouter } from "../../../composables/use-layout-router";
import { useLayoutSettings } from "../../../composables/use-layout-settings";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import { useTabFullscreen } from "../../../composables/use-tab-fullscreen";
const ns = useNamespace("yd-layout");
const { t } = useI18nSafe();

import YdLayoutSidebar from "./layout-sidebar.vue";
import YdLayoutHeader from "./layout-header.vue";
import YdLayoutContent from "./layout-content.vue";
import YdLayoutFooter from "./layout-footer.vue";
import YdLayoutSettings from "./layout-settings.vue";
import YdWatermark from "../../data-display/watermark/watermark.vue";
import YdBreadcrumb from "../../navigation/breadcrumb/breadcrumb.vue";
import { DEFAULT_LAYOUT_SIZE, MENU_PRESETS, TABS_PRESETS, LAYOUT_CONTEXT_KEY } from "./types";
import type {
  LayoutTheme,
  MenuItem,
  UserInfo,
  UserInfoFieldMapping,
  LayoutContext,
  WatermarkConfig,
  SettingItem,
  MenuPreset,
  TabsPreset,
  Breakpoint,
} from "./types";
import type { TabItem, ComponentSize } from "../../../types";

defineOptions({ name: "YdLayout" });

// Props
interface Props {
  /** 是否折叠侧边栏 */
  collapsed?: boolean;
  /** 侧边栏宽度 */
  siderWidth?: number;
  /** 折叠时侧边栏宽度 */
  siderCollapsedWidth?: number;
  /** 头部高度 */
  headerHeight?: number;
  /** 主题（明暗模式 + 企业主题，由 ConfigProvider 统一控制） */
  theme?: LayoutTheme;
  /** 字体大小 */
  fontSize?: ComponentSize;
  /** Logo */
  logo?: string;
  /** 系统标题 */
  title?: string;
  /** 菜单数据 */
  menuItems?: MenuItem[];
  /** 当前激活菜单 */
  activeKey?: string;
  /** 标签页数据 */
  tabs?: TabItem[];
  /** 标签页双向绑定（支持拖拽排序） */
  modelTabs?: TabItem[];
  /** 当前激活标签 */
  activeTab?: string;
  /** 用户信息 */
  userInfo?: UserInfo;
  /** 用户信息字段映射（当后端字段名不是 name/avatar 时使用） */
  userInfoMapping?: UserInfoFieldMapping;
  /** 通知数量 */
  notificationCount?: number;
  /** 通知显示模式 */
  notificationMode?: "count" | "dot";
  /** 内容区内边距 */
  contentPadding?: number | string;
  /** 内容区自定义类名 */
  contentClass?: string;
  /** 是否显示侧边栏 */
  hasSider?: boolean;
  /** 是否显示头部 */
  hasHeader?: boolean;
  /** 是否显示内容区 */
  hasContent?: boolean;
  /** 是否移动端模式（可选，不传则自动检测） */
  isMobile?: boolean;
  /** 菜单瀑布流模式 - 子菜单横向展开为网格 */
  waterfall?: boolean;
  /** 弹窗对齐方式: 'trigger' 对齐触发项, 'container' 对齐整个菜单容器 */
  popupAlign?: "trigger" | "container";
  /** 瀑布流布局算法: auto-自适应网格, classic-经典多列, masonry-智能分配(列间等高) */
  layout?: "auto" | "classic" | "masonry";
  /** 菜单图片风格: default-传统, category-紧凑(瀑布流), elegant-优雅 */
  imageStyle?: "default" | "category" | "elegant";
  /** 侧边栏底部支持文字 */
  footerText?: string;
  /** Header 是否固定定位 */
  headerFixed?: boolean;
  /** 是否允许侧边栏拖拽调整宽度 */
  siderResizable?: boolean;
  /** 水印配置（传入则启用水印） */
  watermark?: WatermarkConfig;
  /** 是否显示设置功能 */
  showSettings?: boolean;
  /** 设置项列表（用于自定义设置面板内容） */
  settings?: SettingItem[];
  /** 菜单预设（当设置自定义 menuItems 时此属性无效） */
  menuPreset?: "default" | "minimal" | "full" | "none";
  /** 标签页预设（当设置自定义 tabs/modelTabs 时此属性无效） */
  tabsPreset?: "default" | "minimal" | "full" | "none";
  /** 设置预设（当设置自定义 settings 时此属性无效） */
  settingsPreset?: "default" | "minimal" | "full" | "none";
  /** 综合预设：一次性设置所有预设 */
  preset?: "default" | "minimal" | "full" | "none";
  /** 是否显示侧边栏搜索框 */
  searchable?: boolean;
  /** 用户角色 - 用于菜单权限过滤 */
  roles?: string | string[];
  /** 点击 Logo 是否触发折叠（默认 true） */
  showCollapseTrigger?: boolean;
  /** 是否显示语言切换 */
  showLanguage?: boolean;
  /** 是否显示通知按钮 */
  showNotification?: boolean;
  /** 自定义语言选项 */
  languageItems?: Array<{ key: string; label: string }>;
  /** 自定义用户菜单项 */
  userMenuItems?: Array<{ key: string; label: string; icon?: string; type?: "item" | "divider" }>;
  /** 是否预留菜单图标空间 - 保证菜单项文字对齐 */
  reserveIconSpace?: boolean;
  /** 侧边栏响应式断点 */
  breakpoint?: Breakpoint;
  /** 是否显示底部区域 */
  hasFooter?: boolean;
  /** 简单模式：仅作为纯布局容器，不集成菜单/标签页/用户系统等功能 */
  simple?: boolean;
  /** 侧边栏位置：'left' 或 'right' */
  direction?: "left" | "right";
  /** 自定义 HTML 标签 */
  tag?: string;
  // 注意：alias props（width/height/collapsible/showSider/showHeader/showContent）已被移除
  // 请使用主属性名: siderWidth, headerHeight, showCollapseTrigger, hasSider, hasHeader, hasContent
  /** 是否显示面包屑（需要菜单项有 path 字段） */
  showBreadcrumb?: boolean;
  /** 面包屑分隔符，默认 '/' */
  breadcrumbSeparator?: string;
  /** 自动同步 Menu 和 Tabs 激活状态与路由 */
  syncWithRouter?: boolean;
  /** 标签页是否可编辑（显示加号按钮），默认 true，设为 false 则隐藏加号 */
  tabsEditable?: boolean;
  /** 标签页样式类型 */
  tabType?:
    | "line"
    | "glass"
    | "card"
    | "segment"
    | "border-card"
    | "chrome"
    | "rounded"
    | "minimal"
    | "envelope";
  /** 全局右键菜单项配置（不传则显示全部默认项） */
  contextMenuItems?: Array<
    "refresh" | "close" | "closeRight" | "closeOthers" | "closeAll" | "fullscreen"
  >;
  /** 弹窗水平偏移量（px），默认 4 */
  popupOffsetX?: number;
  /** 弹窗垂直偏移量（px），默认 4 */
  popupOffsetY?: number;
  /** 弹出层固定顶部位置（px），设置后侧边栏菜单弹出层统一从该位置开始，常用于使弹窗从 Header 底部对齐 */
  popupFixedTop?: number;
  /** 弹窗底部偏移量（px），正值减小弹窗高度，负值增大弹窗高度，默认 0 */
  popupHeightOffset?: number;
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
  collapsed: false,
  siderWidth: DEFAULT_LAYOUT_SIZE.siderWidth,
  siderCollapsedWidth: DEFAULT_LAYOUT_SIZE.siderCollapsedWidth,
  headerHeight: DEFAULT_LAYOUT_SIZE.headerHeight,
  // 必须保持 undefined：theme 缺省时回落到 ConfigProvider 的全局主题（见 resolvedConfigTheme）
  theme: undefined,
  fontSize: "medium",
  logo: "",
  title: "Admin",
  menuItems: () => [],
  activeKey: "",
  tabs: () => [],
  modelTabs: () => [],
  activeTab: "",
  notificationCount: 0,
  notificationMode: "count",
  contentClass: "",
  contentPadding: 16,
  hasSider: true,
  hasHeader: true,
  hasContent: true,
  waterfall: true,
  popupAlign: "container",
  layout: "auto",
  imageStyle: "category",
  footerText: "",
  headerFixed: false,
  siderResizable: true,
  watermark: undefined,
  showSettings: true,
  // ⚠️ 默认必须是空数组而不是 DEFAULT_SETTINGS —— useLayoutSettings 以
  // 「settings 非空」为最高优先级，若默认塞满列表，settingsPreset / preset
  // 将永远不生效（menuItems / tabs 默认空数组所以没这个问题）。
  // 空数组时由 resolvedSettings 回落到 DEFAULT_SETTINGS，默认外观不变。
  settings: () => [],
  searchable: false,
  roles: () => [] as string[],
  showCollapseTrigger: false,
  showLanguage: true,
  showNotification: true,
  direction: "left",
  tag: "div",
  languageItems: () => [],
  userMenuItems: () => [],
  reserveIconSpace: true,
  breakpoint: undefined,
  hasFooter: false,
  simple: false,
  syncWithRouter: false,
  showBreadcrumb: true,
  breadcrumbSeparator: "/",
  tabsEditable: true,
  popupOffsetX: 0,
  popupOffsetY: 4,
  popupHeightOffset: 0,
  dropdownPadding: 12,
  dropdownGap: 12,
  dropdownMinColWidth: 140,
  dropdownMinPopupWidth: 200,
  dropdownMaxWidth: 800,
  dropdownCardBorder: 2,
  dropdownBreakpoints: undefined,
});
// 消费者可能显式传 null（接口未就绪时是常态）：withDefaults 只兜 undefined，
// 统一在这里归一，下游按非空类型读取。
const languageItems = computed<Array<{ key: string; label: string }>>(
  () => props.languageItems ?? [],
);
const userMenuItems = computed<
  Array<{ key: string; label: string; icon?: string; type?: "item" | "divider" }>
>(() => props.userMenuItems ?? []);

// Emits
interface Emits {
  (e: "update:collapsed", value: boolean): void;
  (e: "collapse", collapsed: boolean): void;
  (e: "menu-click", key: string, item: MenuItem): void;
  (e: "tab-change", key: string): void;
  (e: "tab-close", key: string): void;
  (e: "tab-add"): void;
  (e: "tab-reorder", payload: { from: number; to: number; tabs: TabItem[]; tab: TabItem }): void;
  (e: "update:modelTabs", value: TabItem[]): void;
  (e: "language-change", lang: string): void;
  (e: "user-command", command: string): void;
  (e: "notification-click"): void;
  (e: "settings-click"): void;
  (e: "update:theme", value: LayoutTheme): void;
  (e: "update:siderWidth", value: number): void;
  (e: "update:headerHeight", value: number): void;
  (e: "update:waterfall", value: boolean): void;
  (e: "update:popupAlign", value: "trigger" | "container"): void;
  (e: "breakpoint-change", broken: boolean): void;
  (e: "path-change", path: string[]): void;
  (
    e: "route-change",
    payload: { path: string; menuKey: string | undefined; tabId: string | undefined },
  ): void;
  (e: "context-menu", action: string, item: TabItem): void;
  (e: "refresh", item: TabItem): void;
  (e: "drag-start", index: number, item: TabItem): void;
  (e: "drag-end", payload: { from: number; to: number; success: boolean }): void;
  (e: "fullscreen-enter", tabKey: string): void;
  (e: "fullscreen-exit"): void;
}

const emit = defineEmits<Emits>();

// i18n fallbacks for text props
const displayFooterText = computed(() => props.footerText || t("layout.footerText"));
const displayLanguageItems = computed(() =>
  languageItems.value.length > 0
    ? languageItems.value
    : [
        { key: "zh", label: t("layout.header.languageZh") },
        { key: "en", label: t("layout.header.languageEn") },
      ],
);
const displayUserMenuItems = computed(() =>
  userMenuItems.value.length > 0
    ? userMenuItems.value
    : [
        { key: "profile", label: t("layout.header.menuProfile") },
        { key: "message", label: t("layout.header.menuMessage") },
        { key: "settings", label: t("layout.header.menuSettings") },
        { key: "divider", label: "", type: "divider" as const },
        { key: "logout", label: t("layout.header.menuLogout") },
      ],
);

// Fullscreen state management
const { isFullscreen, fullscreenTabKey, enterFullscreen, exitFullscreen } = useTabFullscreen({
  onEnter: (tabKey) => emit("fullscreen-enter", tabKey),
  onExit: () => emit("fullscreen-exit"),
  getCurrentTabKey: () => props.activeTab,
});

// 内部状态
// 内部状态优先于 props：用户在设置抽屉中的操作会实时生效
// useSyncedProp 自动同步 props → 内部状态（确保 v-model 双向绑定正常工作）
const config = useConfig();
// 桥接：ConfigProvider 的 theme 作为默认值，设置抽屉可本地覆盖并反向同步全局。
// ⚠️ props.theme 的默认值必须是 undefined —— 若默认 "light"，`??` 右侧的
// ConfigProvider 回落永不生效（withDefaults 的值永远非空），桥接沦为死代码。
// ThemeTokens（对象形式）不携带明暗语义，统一回落 light；"auto" 按
// ConfigProvider 同源的系统偏好即时解析（一次性读取，不追踪系统切换）。
const resolvedConfigTheme = computed<LayoutTheme>(() => {
  const t = config.theme.value;
  if (t === "dark" || t === "corporate") return t;
  if (t === "auto" && typeof window !== "undefined" && typeof window.matchMedia === "function") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  return "light";
});
const internalTheme = useSyncedProp(
  () => props.theme ?? resolvedConfigTheme.value,
  (v) => v !== undefined,
);
const internalCollapsed = useSyncedProp(() => props.collapsed);
const internalSiderWidth = useSyncedProp(
  () => props.siderWidth,
  (v) => v !== undefined,
);
const internalHeaderHeight = useSyncedProp(
  () => props.headerHeight,
  (v) => v !== undefined,
);
/**
 * 弹出层固定顶部：用户显式传 `popupFixedTop` 时以它为准，
 * 否则沿用「从 Header 底部对齐」的默认行为（internalHeaderHeight）。
 */
const effectivePopupFixedTop = computed(() => props.popupFixedTop ?? internalHeaderHeight.value);
const internalWaterfall = useSyncedProp(
  () => props.waterfall,
  (v) => v !== undefined,
);
const internalPopupAlign = useSyncedProp(
  () => props.popupAlign,
  (v) => v !== undefined,
);
const internalFontSize = useSyncedProp(
  () => props.fontSize,
  (v) => v !== undefined,
);
const { settingsVisible, resolvedSettings, handleSettingsClick } = useLayoutSettings({
  get settings() {
    return props.settings;
  },
  get settingsPreset() {
    return props.settingsPreset;
  },
  get preset() {
    return props.preset;
  },
});

// 移动端检测（使用断点系统 composable）
const { isMobile: autoIsMobile } = useBreakpoint();

// 移动端判断：优先使用 props.isMobile，否则使用自动检测
const isMobileMode = computed(() => {
  if (props.isMobile !== undefined) {
    return props.isMobile;
  }
  return autoIsMobile.value;
});

// breakpoint-change 的**去重状态**。两条通道（自动移动端判定 + 用户配置的
// breakpoint prop）可能在同一视口变化中给出相同结论，重复发事件是纯噪音。
// 状态提前声明在此，避免 watch 回调与下方函数之间出现 TDZ 隐患。
let lastEmittedBreakpoint: boolean | undefined;
function emitBreakpointChange(broken: boolean) {
  if (broken === lastEmittedBreakpoint) return;
  lastEmittedBreakpoint = broken;
  emit("breakpoint-change", broken);
}

// 监听移动端状态变化 → 触发 breakpoint-change 事件
// ⚠️ 监听 isMobileMode 而非 autoIsMobile：后者是纯自动检测，当用户传入
// isMobile prop 覆盖时它仍在变（只是被忽略），会发出与实际显示不符的事件。
// 原实现的 `if (oldVal !== undefined)` 守卫是死代码 —— 非 immediate 的 watch
// 首次触发时 oldVal 必为旧值，永不为 undefined。
watch(isMobileMode, (val) => {
  emitBreakpointChange(val);
});

// 移动端自动折叠
watch(
  isMobileMode,
  (val) => {
    if (val) {
      internalCollapsed.value = true;
    }
  },
  { immediate: true },
);

// 移动端遮罩显示（移动端 + 侧边栏展开时）
const maskVisible = computed(() => !internalCollapsed.value && isMobileMode.value);

// 点击遮罩关闭侧边栏
function handleClickMask() {
  handleCollapse(true);
}

// 简单模式：纯布局容器，不集成菜单/标签页/用户系统
// （直接使用 props.simple，withDefaults 默认 false）

// Props 由 withDefaults 提供默认值，直接使用 props 名称即可
// (此前已移除 showSider/width/collapsible 等别名 props 以及对应的 resolvedXxx computed)

// 预设解析：优先使用自定义值，否则使用预设
// 菜单数据：props.menuItems 有值则使用，否则根据 preset 取预设
const resolvedMenuItems = computed(() => {
  if (props.menuItems && props.menuItems.length > 0) {
    return props.menuItems;
  }
  // 优先使用具体预设，否则使用综合预设
  const menuPreset = props.menuPreset || props.preset;
  if (menuPreset) {
    return MENU_PRESETS[menuPreset as MenuPreset] || [];
  }
  return [];
});

// 标签页数据：props.tabs 或 props.modelTabs 有值则使用，否则根据 preset 取预设
const resolvedTabs = computed(() => {
  // 优先使用 tabs（单向绑定），其次 modelTabs（双向绑定），最后 preset
  if (props.tabs && props.tabs.length > 0) {
    return props.tabs;
  }
  if (props.modelTabs && props.modelTabs.length > 0) {
    return props.modelTabs;
  }
  // 优先使用具体预设，否则使用综合预设
  const tabsPresetValue = props.tabsPreset || props.preset;
  if (tabsPresetValue) {
    return TABS_PRESETS[tabsPresetValue as TabsPreset] || [];
  }
  return [];
});

// 类名
const layoutClasses = computed(() =>
  cn(
    ns.b(),
    ns.m(internalTheme.value),
    internalCollapsed.value && ns.m("collapsed"),
    props.direction === "right" && ns.m("direction-right"),
    isFullscreen.value && ns.m("fullscreen"),
  ),
);

// Watermark wrapper: dynamic component that wraps content when watermark is configured
const watermarkWrapper = computed(() => {
  if (props.watermark) {
    return {
      component: markRaw(YdWatermark) as typeof YdWatermark | string,
      // zIndex 用全局最高层 token（原硬编码 9999，与 --yd-z-index-maximum 同值）
      props: { ...props.watermark, zIndex: Z_INDEX.MAXIMUM, style: { height: "100%" } },
    };
  }
  return { component: (props.tag || "div") as string, props: {} };
});

// 主内容区类名 —— margin 通过 --yd-layout-sidebar-width CSS var 统一设置（见 layout.css），
// 由 layoutStyle 写入根元素，彻底消除此前 mainStyle inline style 的分散维护。
const mainClasses = computed(() => ns.e("main"));

// 样式
/**
 * ⚠️ 尺寸 prop 必须归一（第九十一轮）：`siderCollapsedWidth` / `headerHeight` 以 CSS 变量
 * 下发到整个布局骨架（`--yd-layout-sidebar-width*` / `--yd-layout-header-height`），
 * `NaN` 让 var 值非法 ⇒ 依赖它的 `width: var(...)` 与 `margin-inline-start` 一并失效 ——
 * 侧边栏与主内容区重叠、header 高度塌成内容高度。`useSyncedProp` 只做同步不做校验，
 * 所以在这里统一收口；非法值回落 DEFAULT_LAYOUT_SIZE，`0` 保留（显式折叠是合法配置）。
 */
function safeSize(value: number | undefined, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : fallback;
}

const layoutStyle = computed(() => {
  const basePx = parseInt(FONT_SIZE_MAP[internalFontSize.value]) || 14;
  const scale = basePx / 14;
  return {
    // ⚠️ 折叠宽度必须写 tokens 里真实被消费的变量名
    // （`--yd-layout-sidebar-width-collapsed`，layout-sidebar.css:23 引用）。
    // 此前写的是 `--yd-layout-sider-collapsed-width` —— 无任何消费方，
    // 折叠宽度实际一直靠 CSS 里的兜底值 48px 生效，siderCollapsedWidth 形同虚设。
    "--yd-layout-sidebar-width-collapsed": `${safeSize(props.siderCollapsedWidth, DEFAULT_LAYOUT_SIZE.siderCollapsedWidth)}px`,
    // ⚠️ 侧边栏当前有效宽度（含折叠态 / 移动端展开覆盖时的 0）。
    // 统一收口到根元素，.yd-layout__main 通过 margin-inline-start: var(...) 消费，
    // 彻底消除此前 mainStyle inline margin 的「第二处 offset 逻辑」。
    "--yd-layout-sidebar-width": `${siderCurrentWidth.value}px`,
    "--yd-layout-header-height": `${safeSize(internalHeaderHeight.value, DEFAULT_LAYOUT_SIZE.headerHeight)}px`,
    "--yd-font-size-xs": `${12 * scale}px`,
    "--yd-font-size-sm": `${14 * scale}px`,
    "--yd-font-size-base": `${basePx}px`,
    "--yd-font-size-lg": `${18 * scale}px`,
    "--yd-font-size-xl": `${20 * scale}px`,
    "--yd-font-size-2xl": `${24 * scale}px`,
    "--yd-font-size-3xl": `${32 * scale}px`,
    "--yd-font-size-4xl": `${48 * scale}px`,
  };
});

// 计算侧边栏当前宽度（用于主内容区的 margin-left）
// 移动端展开时全屏覆盖，不需要 margin-left
// ⚠️ 展开态读的是 `internalSiderWidth`（`siderWidth` 的同步副本），它与两个兄弟尺寸
// 走的是同一个 CSS 变量出口，必须同样过 `safeSize`（第二百一十九轮）：`useSyncedProp`
// 只做同步不做校验，`siderWidth: Infinity` 会写出 `--yd-layout-sidebar-width: Infinitypx`
// —— 非法 var 值让 `margin-inline-start: var(...)` 整条失效，主内容区压到侧边栏下面。
const siderCurrentWidth = computed(() => {
  if (isMobileMode.value && !internalCollapsed.value) {
    return 0;
  }
  return internalCollapsed.value
    ? safeSize(props.siderCollapsedWidth, DEFAULT_LAYOUT_SIZE.siderCollapsedWidth)
    : safeSize(internalSiderWidth.value, DEFAULT_LAYOUT_SIZE.siderWidth);
});

const contentStyle = computed(() => {
  const padding =
    typeof props.contentPadding === "number" ? `${props.contentPadding}px` : props.contentPadding;
  const style: Record<string, string> = { padding };

  // 如果 Header 固定定位，内容区需要 padding-top 避免被遮挡。
  // 用 calc 叠加：数字与字符串（rem / % 等）内边距都成立，
  // 避免 `parseInt("1rem") = 1` 式的单位混算。
  if (props.headerFixed) {
    style.paddingTop = `calc(${internalHeaderHeight.value}px + ${padding})`;
  }

  return style;
});

// 折叠处理
function handleCollapse(collapsed: boolean) {
  internalCollapsed.value = collapsed;
  emit("update:collapsed", collapsed);
  emit("collapse", collapsed);
}

// 菜单点击
function handleMenuClick(key: string, item: MenuItem) {
  // 移动端点击菜单后关闭侧边栏
  if (isMobileMode.value) {
    handleCollapse(true);
  }
  emit("menu-click", key, item);
}

// 标签页操作
function handleTabChange(key: string) {
  emit("tab-change", key);
}

function handleTabClose(key: string) {
  emit("tab-close", key);
}

function handleTabAdd() {
  emit("tab-add");
}

function handleTabReorder(payload: { from: number; to: number; tabs: TabItem[]; tab: TabItem }) {
  emit("tab-reorder", payload);
}

function handleModelTabsUpdate(tabs: TabItem[]) {
  emit("update:modelTabs", tabs);
}

// 右键菜单事件
function handleContextMenu(action: string, item: TabItem) {
  if (action === "fullscreen") {
    enterFullscreen(item.key);
  }
  emit("context-menu", action, item);
}

// 刷新事件
function handleRefresh(item: TabItem) {
  emit("refresh", item);
}

// 拖拽事件
function handleDragStart(index: number, item: TabItem) {
  emit("drag-start", index, item);
}

function handleDragEnd(payload: { from: number; to: number; success: boolean }) {
  emit("drag-end", payload);
}

// 语言切换
function handleLanguageChange(lang: string) {
  emit("language-change", lang);
}

// 用户操作
function handleUserCommand(command: string) {
  emit("user-command", command);
}

function handleSiderWidthChange(width: number) {
  // 只写内部态，不直接 emit —— `update:siderWidth` 由下方
  // `watch(internalSiderWidth, ...)` 统一转发（此处直发会造成同一次变更双发射：
  // 拖拽时每次 mousemove 消费者收到两次事件）。watch 同时覆盖设置抽屉
  // （`@update:sider-width="internalSiderWidth = $event"`）与 `setSiderWidth` 暴露方法两条路径。
  internalSiderWidth.value = width;
}

// 断点变化处理（来自 sidebar，仅在用户配置了 `breakpoint` prop 时触发）
//
// ⚠️ 与上面 watch(isMobileMode) 的自动发射是**两条独立通道**，语义不同：
//   ① watch(isMobileMode)：基于固定 md 阈值（768px），是组件内部的移动端判定
//   ② 本函数：基于用户配置的 `breakpoint` prop（可设 xs/sm/lg/xl/xxl）
// 二者可能同时变化并各自发事件 —— 这是**刻意保留**的：①反映组件行为，
// ②反映用户显式 opt-in 的断点。重复值由 emitBreakpointChange 去重。
function handleBreakpoint(broken: boolean) {
  emitBreakpointChange(broken);
}

// 路径变化处理
const breadcrumbItems = ref<Array<{ label: string; to?: string }>>([]);

function handlePathChange(path: string[]) {
  // 只有 showBreadcrumb 为 true 时才计算面包屑数据
  if (props.showBreadcrumb) {
    breadcrumbItems.value = path.map((label) => ({ label }));
  }
  emit("path-change", path);
}

// 路由状态同步：当 syncWithRouter 启用时，自动同步 Menu 和 Tabs 的激活状态
const { setupRouteSync, cleanupRouteSync } = useLayoutRouter({
  get syncWithRouter() {
    return props.syncWithRouter;
  },
  resolvedMenuItems,
  resolvedTabs,
  emit: emit as (event: string, ...args: unknown[]) => void,
});

// 提供上下文
const layoutContext = computed<LayoutContext>(() => ({
  collapsed: internalCollapsed.value,
  theme: internalTheme.value,
  toggleCollapsed: () => handleCollapse(!internalCollapsed.value),
  setCollapsed: (collapsed: boolean) => handleCollapse(collapsed),
}));

provide(LAYOUT_CONTEXT_KEY, layoutContext);

// 初始化
onMounted(() => {
  setupRouteSync();
});

// 清理事件监听器
onUnmounted(() => {
  cleanupRouteSync();
});

// 内部状态变化时 emit 事件（每个状态一行）
//
// ⚠️ 这里**刻意不抽公共 helper**（原先是 `watchAndEmit(ref, "theme", emitLoose)`）。
//   原因：helper 需要把 `emit` 断言成 `(event: string, ...args: unknown[]) => void`，
//   事件名退化成**裸字符串** —— 拼错 `"them"` 既不会被 `vue-tsc` 抓到，
//   也不会被 `audit-emits` 判为死事件（它只认「声明了却没人 emit」，
//   认不出「emit 了一个没人声明的名字」），于是静默发射一个无人监听的事件。
//   展开成 5 行后，每个事件名都受 `Emits` 接口约束，拼错即编译报错。
watch(internalTheme, (val) => emit("update:theme", val));
watch(internalSiderWidth, (val) => emit("update:siderWidth", val));
watch(internalHeaderHeight, (val) => emit("update:headerHeight", val));
watch(internalWaterfall, (val) => emit("update:waterfall", val));
watch(internalPopupAlign, (val) => emit("update:popupAlign", val));

// 桥接：布局本地主题变化时，反向同步到全局 ConfigProvider（全局联动）
watch(internalTheme, (val) => {
  if (val !== undefined) config.setTheme?.(val);
});

// 暴露方法给外部调用
defineExpose({
  // 折叠/展开侧边栏
  toggleCollapsed: () => handleCollapse(!internalCollapsed.value),
  // 设置折叠状态
  setCollapsed: (collapsed: boolean) => handleCollapse(collapsed),
  // 获取当前折叠状态
  getCollapsed: () => internalCollapsed.value,
  // 获取当前主题
  getTheme: () => internalTheme.value,
  // 设置主题（联动全局 ConfigProvider）
  setTheme: (theme: LayoutTheme) => {
    internalTheme.value = theme;
    config.setTheme?.(theme);
  },
  // 获取侧边栏宽度
  getSiderWidth: () => internalSiderWidth.value,
  // 设置侧边栏宽度
  setSiderWidth: (width: number) => {
    internalSiderWidth.value = width;
  },
  // 获取头部高度
  getHeaderHeight: () => internalHeaderHeight.value,
  // 打开设置抽屉
  openSettings: () => {
    settingsVisible.value = true;
  },
  // 关闭设置抽屉
  closeSettings: () => {
    settingsVisible.value = false;
  },
  // 全屏相关 API
  enterFullscreen,
  exitFullscreen,
  isFullscreen,
  fullscreenTabKey,
});
</script>
