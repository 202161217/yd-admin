<template>
  <div
    ref="menuRef"
    :class="menuClasses"
    role="menubar"
    :aria-orientation="mode"
    :aria-label="ariaLabel || undefined"
    @keydown="handleKeydown"
  >
    <template v-for="item in computedItems" :key="item.key">
      <!-- Submenu -->
      <div
        v-if="hasChildren(item)"
        :class="e('submenu')"
        role="menuitem"
        :aria-haspopup="true"
        :aria-expanded="activeSubmenu === item.key"
        :data-submenu="item.key"
        :data-menu-key="item.key"
        @mouseenter="handleSubmenuEnter(item.key)"
        @mouseleave="handleSubmenuLeave(item.key)"
      >
        <div
          :class="[
            e('item'),
            e('submenu-title'),
            { [e('item--active')]: activeSubmenu === item.key },
          ]"
          role="button"
          :tabindex="0"
          @click="toggleSubmenu(item.key)"
          @keydown.enter="toggleSubmenu(item.key)"
          @keydown.space.prevent="toggleSubmenu(item.key)"
          @keydown.esc="handleSubmenuLeave(item.key)"
        >
          <YdMenuItemContent
            :item="item"
            :icon-fallback="iconFallback"
            :reserve-icon-space="reserveIconSpace"
            :collapsed="collapsed"
          />
          <span
            v-if="asyncChildrenLoading[item.key]"
            :class="e('loading')"
            :title="t('menu.loading')"
          >
            <YdIcon name="spinner" :size="iconSizes.spinner" spin />
          </span>
          <span
            :class="e('arrow')"
            :style="{
              transform:
                mode === 'horizontal' ? '' : activeSubmenu === item.key ? 'rotate(180deg)' : '',
            }"
          >
            <YdIcon name="chevronDown" :size="iconSizes.chevron" />
          </span>
        </div>

        <!-- Vertical: inline submenu OR waterfall popup -->
        <Teleport v-if="waterfall && mode !== 'horizontal'" to="body">
          <Transition name="yd-menu-dropdown">
            <div
              v-if="activeSubmenu === item.key"
              :class="[
                e('dropdown'),
                e(`dropdown--${dropdownTheme}`),
                waterfall &&
                  mode === 'vertical' &&
                  popupAlign === 'container' &&
                  e('dropdown--container-mode'),
              ]"
              role="menu"
              :style="[getDropdownStyle(item.key), dropdownCssVars]"
              @mouseenter="handleSubmenuEnter(item.key)"
              @mouseleave="handleSubmenuLeave(item.key)"
            >
              <div
                ref="dropdownContainerRef"
                :class="dropdownGridClasses"
                :style="dropdownGridStyle"
              >
                <template v-for="(child, childIndex) in getItemChildren(item)" :key="child.key">
                  <!-- Level 3 group -->
                  <div
                    v-if="hasChildren(child)"
                    :class="e('dropdown-group')"
                    :style="getMasonryItemStyle(childIndex)"
                  >
                    <div :class="e('dropdown-group-title')">
                      <YdMenuItemContent
                        :item="child"
                        :icon-fallback="iconFallback"
                        :reserve-icon-space="reserveIconSpace"
                        :show-submenu-icon="props.showSubmenuIcon"
                        :depth="2"
                      />
                    </div>
                    <div
                      :class="e('dropdown-group-items')"
                      :data-many="getItemChildren(child).length >= 6 ? 'true' : 'false'"
                    >
                      <div
                        v-for="sub in getItemChildren(child)"
                        :key="sub.key"
                        :class="[
                          e('dropdown-item'),
                          {
                            [e('dropdown-item--active')]: modelValue === sub.key,
                            [e('dropdown-item--disabled')]: sub.disabled,
                          },
                        ]"
                        role="menuitem"
                        :aria-disabled="sub.disabled"
                        tabindex="-1"
                        @click="handleSelect(sub)"
                      >
                        <YdMenuItemContent
                          :item="sub"
                          :icon-fallback="iconFallback"
                          :reserve-icon-space="reserveIconSpace"
                          :show-submenu-icon="props.showSubmenuIcon"
                          :depth="3"
                        />
                      </div>
                    </div>
                  </div>
                  <!-- Level 2 item (standalone) -->
                  <div
                    v-else
                    :class="e('dropdown-group')"
                    :style="getMasonryItemStyle(childIndex)"
                    @click="handleSelect(child)"
                  >
                    <div
                      :class="[
                        e('dropdown-item'),
                        {
                          [e('dropdown-item--active')]: modelValue === child.key,
                          [e('dropdown-item--disabled')]: child.disabled,
                        },
                      ]"
                      role="menuitem"
                      :aria-disabled="child.disabled"
                      tabindex="-1"
                    >
                      <YdMenuItemContent
                        :item="child"
                        :icon-fallback="iconFallback"
                        :reserve-icon-space="reserveIconSpace"
                        :show-submenu-icon="props.showSubmenuIcon"
                        :depth="2"
                      />
                    </div>
                  </div>
                </template>
              </div>
            </div>
          </Transition>
        </Teleport>
        <Transition v-else-if="mode !== 'horizontal'" name="yd-menu-expand">
          <div v-if="activeSubmenu === item.key" :class="e('submenu-list')">
            <template v-for="child in getItemChildren(item)" :key="child.key">
              <!-- Level 3 submenu -->
              <div v-if="hasChildren(child)" :class="e('sub-submenu')">
                <div :class="[e('item'), e('item--child'), e('sub-title')]">
                  <YdMenuItemContent
                    :item="child"
                    :icon-fallback="iconFallback"
                    :reserve-icon-space="reserveIconSpace"
                    :show-submenu-icon="props.showSubmenuIcon"
                    :depth="2"
                  />
                </div>
                <div :class="e('sub-items')">
                  <div
                    v-for="sub in getItemChildren(child)"
                    :key="sub.key"
                    :class="[
                      e('item'),
                      e('item--grandchild'),
                      {
                        [e('item--active')]: modelValue === sub.key,
                        [e('item--disabled')]: sub.disabled,
                      },
                    ]"
                    @click="handleSelect(sub)"
                  >
                    <YdMenuItemContent
                      :item="sub"
                      :icon-fallback="iconFallback"
                      :reserve-icon-space="reserveIconSpace"
                      :show-submenu-icon="props.showSubmenuIcon"
                      :depth="3"
                    />
                  </div>
                </div>
              </div>
              <!-- Level 2 item -->
              <div
                v-else
                :class="[
                  e('item'),
                  e('item--child'),
                  props.imageStyle !== 'default' && e('item--image'),
                  {
                    [e('item--active')]: modelValue === child.key,
                    [e('item--disabled')]: child.disabled,
                  },
                ]"
                @click="handleSelect(child)"
              >
                <div v-if="props.imageStyle !== 'default' && child.image" class="image-container">
                  <img :src="child.image" :alt="child.label" />
                </div>
                <span v-else-if="props.showSubmenuIcon" :class="e('icon')">
                  <template v-if="child.icon && !child._iconError">
                    <component :is="renderIcon(child.icon, child)" />
                  </template>
                  <template
                    v-else-if="child.icon && child._iconError && iconFallback"
                    v-html="safeIconFallback"
                  ></template>
                </span>
                <span :class="e('label')">{{ child.label }}</span>
                <span v-if="child.extra" :class="e('extra')"
                  ><component :is="() => child.extra"
                /></span>
              </div>
            </template>
          </div>
        </Transition>

        <!-- Horizontal: popup submenu with waterfall layout -->
        <Teleport v-else to="body">
          <Transition name="yd-menu-dropdown">
            <div
              v-if="activeSubmenu === item.key"
              :class="[e('dropdown'), e(`dropdown--${dropdownTheme}`)]"
              role="menu"
              :style="[getDropdownStyle(item.key), dropdownCssVars]"
              @mouseenter="handleSubmenuEnter(item.key)"
              @mouseleave="handleSubmenuLeave(item.key)"
            >
              <div
                ref="dropdownContainerRef"
                :class="dropdownGridClasses"
                :style="dropdownGridStyle"
              >
                <template v-for="(child, childIndex) in getItemChildren(item)" :key="child.key">
                  <!-- Level 3 group -->
                  <div
                    v-if="hasChildren(child)"
                    :class="e('dropdown-group')"
                    :style="getMasonryItemStyle(childIndex)"
                  >
                    <div :class="e('dropdown-group-title')">
                      <YdMenuItemContent
                        :item="child"
                        :icon-fallback="iconFallback"
                        :reserve-icon-space="reserveIconSpace"
                        :show-submenu-icon="props.showSubmenuIcon"
                        :depth="2"
                      />
                    </div>
                    <div
                      :class="e('dropdown-group-items')"
                      :data-many="getItemChildren(child).length >= 6 ? 'true' : 'false'"
                    >
                      <div
                        v-for="sub in getItemChildren(child)"
                        :key="sub.key"
                        :class="[
                          e('dropdown-item'),
                          {
                            [e('dropdown-item--active')]: modelValue === sub.key,
                            [e('dropdown-item--disabled')]: sub.disabled,
                          },
                        ]"
                        role="menuitem"
                        :aria-disabled="sub.disabled"
                        tabindex="-1"
                        @click="handleSelect(sub)"
                      >
                        <YdMenuItemContent
                          :item="sub"
                          :icon-fallback="iconFallback"
                          :reserve-icon-space="reserveIconSpace"
                          :show-submenu-icon="props.showSubmenuIcon"
                          :depth="3"
                        />
                      </div>
                    </div>
                  </div>
                  <!-- Level 2 item (standalone) -->
                  <div
                    v-else
                    :class="e('dropdown-group')"
                    :style="getMasonryItemStyle(childIndex)"
                    @click="handleSelect(child)"
                  >
                    <div
                      :class="[
                        e('dropdown-item'),
                        {
                          [e('dropdown-item--active')]: modelValue === child.key,
                          [e('dropdown-item--disabled')]: child.disabled,
                        },
                      ]"
                      role="menuitem"
                      :aria-disabled="child.disabled"
                      tabindex="-1"
                    >
                      <YdMenuItemContent
                        :item="child"
                        :icon-fallback="iconFallback"
                        :reserve-icon-space="reserveIconSpace"
                        :show-submenu-icon="props.showSubmenuIcon"
                        :depth="2"
                      />
                    </div>
                  </div>
                </template>
              </div>
            </div>
          </Transition>
        </Teleport>
      </div>

      <!-- Regular item -->
      <div
        v-else
        :class="[
          e('item'),
          { [e('item--active')]: modelValue === item.key, [e('item--disabled')]: item.disabled },
        ]"
        :data-menu-key="item.key"
        role="menuitem"
        :aria-disabled="item.disabled"
        :tabindex="props.keyboardNavigation ? (item.key === tabbableKey ? 0 : -1) : undefined"
        @click="handleSelect(item)"
      >
        <YdMenuItemContent
          :item="item"
          :icon-fallback="iconFallback"
          :reserve-icon-space="reserveIconSpace"
          :collapsed="collapsed"
        />
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import "./menu.css";
import { computed } from "vue";
import { useNamespace } from "../../../composables/use-namespace";
import { useConfig } from "../../../composables/use-config";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import { mapMenuItems } from "../../../composables/use-menu";
import { useMenuInteractive } from "../../../composables/use-menu-interactive";
import { useRenderIcon } from "./use-menu-renderer";
import type { MenuItem } from "./use-menu-renderer";
import type { MenuFieldMapping } from "../../layout/layout/types";
import type { ComponentSize } from "../../../types/base";
import YdMenuItemContent from "./menu-item-content.vue";
import YdIcon from "../../base/icon/icon.vue";
import { sanitizeHtml } from "../../../utils/sanitize-html.js";
const { e } = useNamespace("yd-menu");
const { t } = useI18nSafe();

defineOptions({ name: "YdMenu" });

const { renderIcon } = useRenderIcon();

/**
 * YdMenu Props
 * @description 导航菜单组件
 */
interface Props {
  /** 当前选中的菜单项 key */
  modelValue?: string;
  /** 菜单项列表（预处理后的 MenuItem[]） */
  items?: MenuItem[];
  /** 原始菜单数据（配合 fieldMapping 使用，优先级高于 items） */
  menus?: Record<string, unknown>[];
  /** 字段映射配置（配合 menus 使用） */
  fieldMapping?: MenuFieldMapping;
  /** i18n 翻译函数（配合 menus 使用） */
  i18n?: (key: string) => string;
  /** 过滤函数（配合 menus 使用，如权限过滤） */
  filterFn?: (item: Record<string, unknown>) => boolean;
  /** 菜单模式 */
  mode?: "vertical" | "horizontal";
  /** 是否折叠 */
  collapsed?: boolean;
  /** 是否使用瀑布式下拉 */
  waterfall?: boolean;
  /** 菜单瀑布流模式 - 子菜单横向展开为网格 */
  layout?: "auto" | "classic" | "masonry";
  /** 菜单图片风格: default-传统, category-紧凑(瀑布流), elegant-优雅 */
  imageStyle?: "default" | "category" | "elegant";
  /** 是否启用路由 */
  router?: boolean;
  /** 弹窗对齐方式: 'trigger' 对齐触发项, 'container' 对齐整个菜单容器 */
  popupAlign?: "trigger" | "container";
  /** 下拉主题 */
  dropdownTheme?: "default" | "glass" | "dark";
  /** 是否预留图标空间 - 当菜单项没有图标时渲染占位符，保证文字对齐 */
  reserveIconSpace?: boolean;
  /** 启用键盘导航 */
  keyboardNavigation?: boolean;
  /** 图标加载失败时的回退图标 */
  iconFallback?: string;
  /** ARIA 标签 */
  ariaLabel?: string;
  /** 二级/三级菜单是否显示前缀图标（默认 false，不显示） */
  showSubmenuIcon?: boolean;
  /** 弹窗水平偏移量（px），默认 4 */
  popupOffsetX?: number;
  /** 弹窗垂直偏移量（px），默认 4 */
  popupOffsetY?: number;
  /** 弹出层固定顶部位置（px），设置后所有弹出层统一使用该值作为 top，常用于从 Header 底部弹出 */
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
  modelValue: "",
  items: () => [],
  mode: "vertical",
  collapsed: false,
  waterfall: false,
  router: false,
  popupAlign: "trigger",
  dropdownTheme: "default",
  layout: "auto",
  imageStyle: "category",
  reserveIconSpace: true,
  keyboardNavigation: false,
  iconFallback: "",
  ariaLabel: "",
  showSubmenuIcon: false,
  popupOffsetX: 0,
  popupOffsetY: 4,
  popupHeightOffset: 0,
});

/** Sanitized iconFallback to prevent XSS via v-html — used in template via <template v-html="safeIconFallback"> */
// @ts-expect-error vue-tsc false positive: template v-html usage not tracked
const safeIconFallback = computed(() =>
  props.iconFallback ? sanitizeHtml(props.iconFallback) : "",
);

const { size: configSize } = useConfig();
const resolvedSize = computed(() => props.size ?? configSize.value);

const iconSizes = computed(() => {
  const map: Record<ComponentSize, { spinner: number; chevron: number }> = {
    mini: { spinner: 10, chevron: 10 },
    small: { spinner: 11, chevron: 11 },
    medium: { spinner: 12, chevron: 12 },
    large: { spinner: 14, chevron: 14 },
  };
  // 对未知/非法 size 回退到 medium，避免 map 取值 undefined 导致模板崩溃
  const size = resolvedSize.value;
  return map[(size as ComponentSize) in map ? (size as ComponentSize) : "medium"];
});

/**
 * 计算当前使用的菜单项列表
 * - 如果提供了 menus（原始数据），通过 mapMenuItems 映射
 * - 否则回退到 items（预处理后的 MenuItem[]）
 */
const computedItems = computed<MenuItem[]>(() => {
  if (props.menus && props.menus.length > 0) {
    return (mapMenuItems as Function)(
      props.menus,
      props.fieldMapping,
      props.i18n,
      props.filterFn,
    ) as MenuItem[];
  }
  // 数组项为 `null` 时（后端稀疏结果、`any` 化的接口层），模板读 `item.key`
  // 会让整块菜单挂载即崩。无 null 项时保持原引用。
  const list = props.items || [];
  return list.some((item) => !item) ? list.filter(Boolean) : list;
});

/**
 * roving tabindex 的落点键。`keyboardNavigation` 的方向键处理挂在根元素上，
 * 而根元素本身不可聚焦 —— 必须有一个叶子项承载 tabindex=0，键盘才进得来。
 * 选中项优先，否则回落首个未禁用的顶层项（未传 modelValue 是默认用法）。
 */
const tabbableKey = computed(() => {
  const list = computedItems.value;
  const active = list.find((item) => item.key === props.modelValue);
  if (active && !active.disabled && !hasChildren(active)) return active.key;
  return list.find((item) => !item.disabled && !hasChildren(item))?.key;
});

interface Emits {
  (e: "update:modelValue", value: string): void;
  (e: "select", item: MenuItem): void;
  (e: "icon-error", item: MenuItem, error: Event): void;
}

const emit = defineEmits<Emits>();

const {
  activeSubmenu,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- used via template string ref="menuRef"
  menuRef,
  asyncChildrenLoading,
  handleKeydown,
  hasChildren,
  getItemChildren,
  handleSelect,
  toggleSubmenu,
  handleSubmenuEnter,
  handleSubmenuLeave,
  getDropdownStyle,
  menuClasses,
  dropdownGridClasses,
  dropdownGridStyle,
  // Masonry layout
  dropdownContainerRef,
  getMasonryItemStyle,
} = useMenuInteractive(props, emit, e, () => computedItems.value);
void menuRef.value;
void dropdownContainerRef.value;

/**
 * 弹窗布局参数透传为 CSS 变量：auto 网格的列宽/gap 与 JS 宽度公式共用同一口径。
 * 此前 dropdown-gap / dropdown-min-col-width 只进 JS 宽度公式，CSS 端是硬编码值，
 * 用户按文档传 prop 不生效；默认值与 CSS 原值一致（12px / 140px）——不传 prop 视觉零变化。
 */
const dropdownCssVars = computed(() => ({
  "--yd-menu-dropdown-gap": `${props.dropdownGap ?? 12}px`,
  "--yd-menu-dropdown-col-min": `${props.dropdownMinColWidth ?? 140}px`,
  "--yd-menu-dropdown-padding": `${props.dropdownPadding ?? 12}px`,
}));
</script>
