<template>
  <header :class="headerClasses" :style="headerStyle">
    <!-- 移动端菜单切换按钮 -->
    <div
      v-if="isMobileMode"
      :class="el('toggle')"
      role="button"
      tabindex="0"
      :aria-label="t('layout.header.toggleMenu')"
      @click="$emit('toggle-sider')"
      @keydown.enter="$emit('toggle-sider')"
      @keydown.space.prevent="$emit('toggle-sider')"
    >
      <YdIcon name="menu" :size="18" />
    </div>

    <!-- 左侧标签页 -->
    <div v-if="!isMobileMode" :class="el('tabs')">
      <slot name="breadcrumb" />
      <slot name="prefix" />
      <slot name="tabs">
        <YdTabs
          v-if="tabs.length > 0"
          :model-value="activeTab"
          :model-tabs="normalizedModelTabs"
          :items="normalizedTabs"
          :editable="tabsEditable"
          :type="tabType"
          no-content
          :theme="props.theme"
          :context-menu-items="props.contextMenuItems"
          @update:model-value="handleTabChange"
          @edit="handleTabEdit"
          @reorder="handleTabReorder"
          @update:model-tabs="handleModelTabsUpdate"
          @context-menu="handleContextMenu"
          @refresh="handleRefresh"
          @drag-start="handleDragStart"
          @drag-end="handleDragEnd"
        >
          <!-- 透传 context-menu 插槽 -->
          <template #context-menu="{ tab, actions }">
            <slot name="tab-context-menu" :tab="tab" :actions="actions" />
          </template>
        </YdTabs>
      </slot>
    </div>

    <!-- 右侧工具栏 -->
    <div v-if="!isMobileMode" :class="el('actions')">
      <!-- 自定义操作按钮区域 -->
      <slot name="actions" />
      <!-- 语言切换 -->
      <slot name="language">
        <YdDropdown
          v-if="showLanguage"
          :items="languageItems"
          placement="bottom"
          trigger="hover"
          @select="handleLanguageSelect"
        >
          <div :class="el('action-btn')" :title="currentLanguageLabel">
            <YdIcon name="globe" :size="14" />
          </div>
        </YdDropdown>
      </slot>

      <!-- 消息通知 -->
      <slot name="notification">
        <div
          v-if="showNotification"
          :class="el('action-btn')"
          role="button"
          tabindex="0"
          :aria-label="t('layout.header.notification')"
          @click="$emit('notification-click')"
          @keydown.enter="$emit('notification-click')"
          @keydown.space.prevent="$emit('notification-click')"
        >
          <slot name="notification-badge">
            <YdBadge
              :value="notificationCount"
              :max="99"
              :show="notificationMode === 'dot' ? true : notificationCount > 0"
              :dot="notificationMode === 'dot'"
            >
              <YdIcon name="bell" :size="14" />
            </YdBadge>
          </slot>
        </div>
      </slot>

      <!-- 用户中心 -->
      <slot name="user">
        <YdDropdown
          v-if="userInfo"
          :items="userMenuItems"
          placement="bottom"
          trigger="hover"
          @select="handleUserCommand"
        >
          <div :class="el('user')">
            <YdAvatar :src="resolvedUserInfo.avatar" :text="resolvedUserInfo.name" size="mini">
              {{ resolvedUserInfo.name?.charAt(0)?.toUpperCase() }}
            </YdAvatar>
            <span :class="el('username')">{{ resolvedUserInfo.name }}</span>
            <YdIcon name="chevronDown" :size="10" />
          </div>
        </YdDropdown>
      </slot>

      <!-- 设置 -->
      <slot v-if="showSettings" name="settings">
        <div
          :class="el('action-btn')"
          role="button"
          tabindex="0"
          :aria-label="t('layout.settings.title')"
          @click="$emit('settings-click')"
          @keydown.enter="$emit('settings-click')"
          @keydown.space.prevent="$emit('settings-click')"
        >
          <YdIcon name="settings" :size="14" />
        </div>
      </slot>
    </div>

    <!-- 移动端：仅头像 -->
    <div v-else :class="el('user')">
      <YdDropdown
        v-if="userInfo"
        :items="mobileUserMenuItems"
        placement="bottom-end"
        trigger="click"
        @select="handleMobileUserCommand"
      >
        <YdAvatar :src="resolvedUserInfo.avatar" :text="resolvedUserInfo.name" size="mini">
          {{ resolvedUserInfo.name?.charAt(0)?.toUpperCase() }}
        </YdAvatar>
      </YdDropdown>
    </div>
  </header>
</template>

<script setup lang="ts">
import "./layout-header.css";
import { computed } from "vue";
import { cn } from "../../../utils/core";
import { t } from "../../../locales";
import YdIcon from "../../base/icon/icon.vue";
import YdTabs from "../../navigation/tabs/tabs.vue";
import YdDropdown from "../../navigation/dropdown/dropdown.vue";
import YdBadge from "../../base/badge/badge.vue";
import YdAvatar from "../../base/avatar/avatar.vue";
import { useBreakpoint } from "../../../composables/use-breakpoint";

import type { LayoutTheme, UserInfo, UserInfoFieldMapping } from "./types";
import { DEFAULT_USERINFO_MAPPING } from "./types";
import type { TabItem } from "../../../types";

defineOptions({ name: "YdLayoutHeader" });

interface Props {
  /** 主题 */
  theme?: LayoutTheme;
  /** 是否移动端模式（可选，不传则自动检测；与 YdLayout 的 isMobile 判定对齐） */
  isMobile?: boolean;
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
  /** 当前语言 */
  currentLanguage?: string;
  /** Header 是否固定定位 */
  fixed?: boolean;
  /** 头部高度 */
  headerHeight?: number;
  /** 是否显示设置按钮 */
  showSettings?: boolean;
  /** 是否显示语言切换 */
  showLanguage?: boolean;
  /** 是否显示通知按钮 */
  showNotification?: boolean;
  /** 标签页是否可编辑（显示加号按钮） */
  tabsEditable?: boolean;
  /** 通知模式：'count' 显示数字，'dot' 仅显示红点 */
  notificationMode?: "count" | "dot";
  /** 自定义语言选项 */
  languageItems?: Array<{ key: string; label: string }>;
  /** 自定义用户菜单项 */
  userMenuItems?: Array<{ key: string; label: string; icon?: string; type?: "item" | "divider" }>;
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
}

const props = withDefaults(defineProps<Props>(), {
  theme: "light",
  isMobile: undefined,
  tabs: () => [],
  modelTabs: () => [],
  activeTab: "",
  tabsEditable: true,
  notificationCount: 0,
  currentLanguage: "zh",
  fixed: false,
  headerHeight: 56,
  showSettings: true,
  showLanguage: true,
  showNotification: true,
  notificationMode: "count",
  tabType: "line",
  languageItems: () => [
    { key: "zh", label: t("layout.header.languageZh") },
    { key: "en", label: t("layout.header.languageEn") },
  ],
  userMenuItems: () => [
    { key: "profile", label: t("layout.header.menuProfile") },
    { key: "message", label: t("layout.header.menuMessage") },
    { key: "settings", label: t("layout.header.menuSettings") },
    { key: "divider", label: "", type: "divider" as const },
    { key: "logout", label: t("layout.header.menuLogout") },
  ],
  contextMenuItems: undefined,
});
// 消费者可能显式传 null（接口未就绪时是常态）：withDefaults 只兜 undefined，
// 统一在这里归一，下游按非空类型读取。
const tabs = computed<TabItem[]>(() => props.tabs ?? []);
const languageItems = computed<Array<{ key: string; label: string }>>(
  () => props.languageItems ?? [],
);

interface Emits {
  (e: "tab-change", key: string): void;
  (e: "tab-close", key: string): void;
  (e: "tab-add"): void;
  (e: "tab-reorder", payload: { from: number; to: number; tabs: TabItem[]; tab: TabItem }): void;
  (e: "update:modelTabs", value: TabItem[]): void;
  (e: "language-change", lang: string): void;
  (e: "user-command", command: string): void;
  (e: "notification-click"): void;
  (e: "settings-click"): void;
  (e: "toggle-sider"): void;
  (e: "context-menu", action: string, item: TabItem): void;
  (e: "refresh", item: TabItem): void;
  (e: "drag-start", index: number, item: TabItem): void;
  (e: "drag-end", payload: { from: number; to: number; success: boolean }): void;
}

const emit = defineEmits<Emits>();

// 是否移动端（响应式断点 — useBreakpoint composable，自动 resize 监听）。
// ⚠️ isMobile prop 优先：YdLayout 会把自己的移动端判定（含用户的 isMobile 覆盖）
// 传下来；此前该 prop 未声明，:is-mobile 只能落成 <header> 上的 fallthrough
// 属性，且 layout 侧的覆盖对本组件完全不生效。
const { isMobile: autoIsMobile } = useBreakpoint();
const isMobileMode = computed(() => props.isMobile ?? autoIsMobile.value);

// 获取用户信息字段映射（合并默认值和自定义值）
const userMapping = computed<Required<UserInfoFieldMapping>>(() => ({
  ...DEFAULT_USERINFO_MAPPING,
  ...props.userInfoMapping,
}));

// 解析后的用户信息（应用字段映射）
const resolvedUserInfo = computed<UserInfo>(() => {
  if (!props.userInfo) return { name: "" };
  const mapping = userMapping.value;
  return {
    name: String(props.userInfo[mapping.name as keyof typeof props.userInfo] ?? ""),
    avatar: props.userInfo[mapping.avatar as keyof typeof props.userInfo] as string | undefined,
    role: props.userInfo.role as string | undefined,
  };
});

// Language items are accessed via languageItems.value
// User menu items are accessed via props.userMenuItems

// 移动端用户菜单项（包含所有功能）
const mobileUserMenuItems = computed(() => [
  {
    key: "language",
    label:
      props.currentLanguage === "zh"
        ? t("layout.header.languageEn")
        : t("layout.header.languageZh"),
    icon: "language",
  },
  {
    key: "notification",
    label: t("layout.header.notification"),
    icon: "notification",
    badge: props.notificationCount,
  },
  { key: "profile", label: t("layout.header.menuProfile"), icon: "user" },
  { key: "message", label: t("layout.header.menuMessage"), icon: "message" },
  { key: "settings", label: t("layout.header.menuSettings"), icon: "settings" },
  { key: "divider", label: "", type: "divider" as const },
  { key: "logout", label: t("layout.header.menuLogout"), icon: "logout" },
]);

// 标准化标签数据
const normalizedTabs = computed(() => {
  return tabs.value.map((tab) => ({
    ...tab,
    key: tab.key,
    label: tab.label,
    icon: tab.icon,
    description: tab.description,
    disabled: false,
  }));
});

// 标准化 modelTabs 数据
const normalizedModelTabs = computed(() => {
  if (props.modelTabs.length > 0) {
    return props.modelTabs.map((tab) => ({
      ...tab,
      key: tab.key,
      label: tab.label,
      icon: tab.icon,
      description: tab.description,
      disabled: tab.disabled || false,
    }));
  }
  return [];
});

// 当前语言标签
const currentLanguageLabel = computed(() => {
  const lang = languageItems.value.find((item) => item.key === props.currentLanguage);
  return lang?.label || t("layout.header.languageZh");
});

// 类名
const headerClasses = computed(() => cn("yd-layout-header", `yd-layout-header--${props.theme}`));

// 生成子元素类名
function el(name: string) {
  return `yd-layout-header__${name}`;
}

// 样式 - 支持固定定位
const headerStyle = computed(() => {
  const style: Record<string, string> = {
    /**
     * ⚠️ 必须归一（第九十一轮）：该变量被 `.yd-layout-header` 高度与下方 `padding-top`
     * 的 `calc()` 共同消费，`NaN` 让**两处一起失效** ⇒ header 塌成内容高度、
     * 内容区顶部被固定 header 遮住。非法值回落默认 56；`0` 保留。
     */
    "--yd-layout-header-height": `${
      typeof props.headerHeight === "number" &&
      Number.isFinite(props.headerHeight) &&
      props.headerHeight >= 0
        ? props.headerHeight
        : 56
    }px`,
  };

  // 使用 absolute 定位以保持在容器内。
  // ⚠️ Header 渲染在 .yd-layout__main 内部，而 main 已通过
  // --yd-layout-sidebar-width CSS var 避开侧边栏 —— absolute 的包含块是 main，
  // 若再按 siderWidth 偏移 left / 收窄 width 会双重偏移（左缘 2×sider、宽度少一截）。
  if (props.fixed) {
    style.position = "absolute";
    style.top = "0";
    // z-index 50 是**局部堆叠序号**（main 内只需盖住无 z-index 的内容区），
    // 不是全局层级 —— 全局 token 家族（dropdown 1000 / sticky 1020 / ...）
    // 都远高于此，映射过去会让 header 盖住下拉菜单。与 sidebar 的 10 也不同层
    // （sidebar 在 main 之外）。check-z-index 只扫 CSS 文件，此处保留字面量是刻意的。
    style.zIndex = "50";
    style.width = "100%";
  }

  return style;
});

// 处理标签切换
function handleTabChange(key: string) {
  emit("tab-change", key);
}

// 处理标签编辑
function handleTabEdit(action: "add" | "remove", item?: { key: string }) {
  if (action === "remove" && item) {
    emit("tab-close", item.key);
  } else if (action === "add") {
    emit("tab-add");
  }
}

// 处理标签拖拽重排
function handleTabReorder(payload: { from: number; to: number; tabs: TabItem[]; tab: TabItem }) {
  emit("tab-reorder", payload);
}

// 处理拖拽开始
function handleDragStart(index: number, item: TabItem) {
  emit("drag-start", index, item);
}

// 处理拖拽结束
function handleDragEnd(payload: { from: number; to: number; success: boolean }) {
  emit("drag-end", payload);
}

// 处理 modelTabs 更新（双向绑定）
// ⚠️ 必须原样透传（浅拷贝即可），不能按字段白名单重建 ——
// TabItem 上的 path / closable / reload / contextMenu / tooltip* 等字段
// 一旦在重建时被剥掉，消费者 v-model:modelTabs 一次拖拽重排后就全部丢失。
function handleModelTabsUpdate(tabs: TabItem[]) {
  emit(
    "update:modelTabs",
    tabs.map((tab) => ({ ...tab })),
  );
}

// 处理右键菜单事件
function handleContextMenu(action: string, item: TabItem) {
  emit("context-menu", action, item);
}

// 处理刷新事件
function handleRefresh(item: TabItem) {
  emit("refresh", item);
}

// 处理语言切换
function handleLanguageSelect(item: { key: string }) {
  emit("language-change", item.key);
}

// 处理用户操作
function handleUserCommand(item: { key: string }) {
  emit("user-command", item.key);
}

// 处理移动端用户菜单命令
function handleMobileUserCommand(item: { key: string }) {
  switch (item.key) {
    case "language":
      emit("language-change", props.currentLanguage === "zh" ? "en" : "zh");
      break;
    case "notification":
      emit("notification-click");
      break;
    case "settings":
      emit("settings-click");
      break;
    default:
      emit("user-command", item.key);
  }
}
</script>
