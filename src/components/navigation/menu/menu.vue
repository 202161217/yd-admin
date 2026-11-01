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
        :tabindex="props.keyboardNavigation ? -1 : undefined"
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
 * @description 瀵艰埅鑿滃崟缁勪欢
 */
interface Props {
  /** 褰撳墠閫変腑鐨勮彍鍗曢」 key */
  modelValue?: string;
  /** 鑿滃崟椤瑰垪琛紙棰勫鐞嗗悗鐨?MenuItem[]锛?*/
  items?: MenuItem[];
  /** 鍘熷鑿滃崟鏁版嵁锛堥厤鍚?fieldMapping 浣跨敤锛屼紭鍏堢骇楂樹簬 items锛?*/
  menus?: Record<string, unknown>[];
  /** 瀛楁鏄犲皠閰嶇疆锛堥厤鍚?menus 浣跨敤锛?*/
  fieldMapping?: MenuFieldMapping;
  /** i18n 缈昏瘧鍑芥暟锛堥厤鍚?menus 浣跨敤锛?*/
  i18n?: (key: string) => string;
  /** 杩囨护鍑芥暟锛堥厤鍚?menus 浣跨敤锛屽鏉冮檺杩囨护锛?*/
  filterFn?: (item: Record<string, unknown>) => boolean;
  /** 鑿滃崟妯″紡 */
  mode?: "vertical" | "horizontal";
  /** 鏄惁鎶樺彔 */
  collapsed?: boolean;
  /** 鏄惁浣跨敤鐎戝竷寮忎笅鎷?*/
  waterfall?: boolean;
  /** 鐎戝竷寮忕綉鏍煎竷灞€椋庢牸: auto-鑷姩鍒楁暟(鏂?, classic-鍒楀竷灞€(鏃? */
  /** 鐎戝竷寮忓竷灞€: auto-鑷姩鍒楁暟, classic-鍒楀竷灞€, masonry-鏅胯兘鍒嗗 */
  layout?: "auto" | "classic" | "masonry";
  /** 鍥剧墖椋庢牸: default-榛樿, category-鍒嗙VarInsn, elegant-闆呰 */
  imageStyle?: "default" | "category" | "elegant";
  /** 鏄惁鍚敤璺敱 */
  router?: boolean;
  /** 鐎戝竷寮忎笅鎷夊榻愭柟寮?*/
  popupAlign?: "trigger" | "container";
  /** 涓嬫媺涓婚 */
  dropdownTheme?: "default" | "glass" | "dark";
  /** 鏄惁棰勭暀鍥炬爣绌洪棿 - 褰撹彍鍗曢」娌℃湁鍥炬爣鏃舵覆鏌撳崰浣嶇锛屼繚璇佹枃瀛楀榻?*/
  reserveIconSpace?: boolean;
  /** 鍚敤閿洏瀵艰埅 */
  keyboardNavigation?: boolean;
  /** 鍥炬爣鍔犺浇澶辫触鏃剁殑鍥為€€鍥炬爣 */
  iconFallback?: string;
  /** ARIA 鏍囩 */
  ariaLabel?: string;
  /** 浜岀骇/涓夌骇鑿滃崟鏄惁鏄剧ず鍓嶇紑鍥炬爣锛堥粯璁?false锛屼笉鏄剧ず锛?*/
  showSubmenuIcon?: boolean;
  /** 寮圭獥姘村钩鍋忕Щ閲忥紙px锛夛紝榛樿 4 */
  popupOffsetX?: number;
  /** 寮圭獥鍨傜洿鍋忕Щ閲忥紙px锛夛紝榛樿 4 */
  popupOffsetY?: number;
  /** 寮瑰嚭灞傚浐瀹氶《閮ㄤ綅缃紙px锛夛紝璁剧疆鍚庢墍鏈夊脊鍑哄眰缁熶竴浣跨敤璇ュ€间綔涓?top锛屽父鐢ㄤ簬浠?Header 搴曢儴寮瑰嚭 */
  popupFixedTop?: number;
  /** 寮圭獥搴曢儴鍋忕Щ閲忥紙px锛夛紝姝ｅ€煎噺灏忓脊绐楅珮搴︼紝璐熷€煎澶у脊绐楅珮搴︼紝榛樿 0 */
  popupHeightOffset?: number;
  /** 鑿滃崟灏哄 */
  size?: ComponentSize;
  /** 寮圭獥鍐呰竟璺濓紙px锛夛紝榛樿 16 */
  dropdownPadding?: number;
  /** 鍒楅棿璺濓紙px锛夛紝榛樿 16 */
  dropdownGap?: number;
  /** 鍒楁渶灏忓搴︼紙px锛夛紝榛樿 140 */
  dropdownMinColWidth?: number;
  /** 寮圭獥鏈€灏忓搴︼紙px锛夛紝榛樿 200 */
  dropdownMinPopupWidth?: number;
  /** 寮圭獥鏈€澶у搴︼紙px锛夛紝榛樿 800 */
  dropdownMaxWidth?: number;
  /** Card 杈规瀹藉害锛坧x锛夛紝榛樿 2 */
  dropdownCardBorder?: number;
  /** 鑷畾涔夋柇鐐归厤缃紝瑕嗙洊榛樿娓愯繘寮忔瘮渚?*/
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

/** Sanitized iconFallback to prevent XSS via v-html 鈥?used in template via <template v-html="safeIconFallback"> */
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
 * 璁＄畻褰撳墠浣跨敤鐨勮彍鍗曢」鍒楄〃
 * - 濡傛灉鎻愪緵浜?menus锛堝師濮嬫暟鎹級锛岄€氳繃 mapMenuItems 鏄犲皠
 * - 鍚﹀垯鍥為€€鍒?items锛堥澶勭悊鍚庣殑 MenuItem[]锛? */
const computedItems = computed<MenuItem[]>(() => {
  if (props.menus && props.menus.length > 0) {
    return (mapMenuItems as Function)(
      props.menus,
      props.fieldMapping,
      props.i18n,
      props.filterFn,
    ) as MenuItem[];
  }
  return props.items || [];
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
