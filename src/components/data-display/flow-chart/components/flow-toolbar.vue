<template>
  <div :class="ns.e('toolbar')" role="toolbar" :aria-label="t('flowChart.toolbar')">
    <!-- Left: Edit tools -->
    <div :class="ns.e('toolbar-group')">
      <button
        type="button"
        :class="ns.e('toolbar-btn')"
        :title="canUndo ? t('flowChart.undo') : t('flowChart.noUndo')"
        :aria-label="canUndo ? t('flowChart.undo') : t('flowChart.noUndo')"
        :disabled="!canUndo"
        @click="$emit('undo')"
      >
        <YdIcon name="fc-undo" :size="16" />
      </button>
      <button
        type="button"
        :class="ns.e('toolbar-btn')"
        :title="canRedo ? t('flowChart.redo') : t('flowChart.noRedo')"
        :aria-label="canRedo ? t('flowChart.redo') : t('flowChart.noRedo')"
        :disabled="!canRedo"
        @click="$emit('redo')"
      >
        <YdIcon name="fc-redo" :size="16" />
      </button>
    </div>

    <div v-if="copyable" :class="ns.e('toolbar-separator')" />

    <!-- Clipboard tools -->
    <div v-if="copyable" :class="ns.e('toolbar-group')">
      <button
        type="button"
        :class="ns.e('toolbar-btn')"
        :title="t('flowChart.copy')"
        :aria-label="t('flowChart.copy')"
        @click="emit('copy')"
      >
        <YdIcon name="fc-copy" :size="16" />
      </button>
      <button
        type="button"
        :class="ns.e('toolbar-btn')"
        :title="t('flowChart.paste')"
        :aria-label="t('flowChart.paste')"
        @click="emit('paste')"
      >
        <YdIcon name="fc-paste" :size="16" />
      </button>
    </div>

    <div :class="ns.e('toolbar-separator')" />

    <!-- Center: View tools -->
    <div :class="ns.e('toolbar-group')">
      <button
        type="button"
        :class="ns.e('toolbar-btn')"
        :title="t('flowChart.fitView')"
        :aria-label="t('flowChart.fitView')"
        @click="$emit('fit-view')"
      >
        <YdIcon name="fc-fit-view" :size="16" />
      </button>
      <button
        type="button"
        :class="ns.e('toolbar-btn')"
        :title="t('flowChart.zoomIn')"
        :aria-label="t('flowChart.zoomIn')"
        @click="$emit('zoom-in')"
      >
        <YdIcon name="fc-zoom-in" :size="16" />
      </button>
      <span
        :class="ns.e('toolbar-zoom-value')"
        :title="t('flowChart.clickToEditZoom')"
        :aria-label="t('flowChart.clickToEditZoom')"
        @click="startEditZoom"
      >
        <template v-if="!isEditingZoom">{{ zoomPercent }}%</template>
        <input
          v-else
          ref="zoomInputRef"
          :class="ns.e('toolbar-zoom-input')"
          type="number"
          min="10"
          max="500"
          :value="zoomInputValue"
          @input="zoomInputValue = ($event.target as HTMLInputElement).value"
          @keydown.enter="confirmZoomEdit"
          @keydown.escape="cancelZoomEdit"
          @blur="confirmZoomEdit"
        />
      </span>
      <button
        type="button"
        :class="ns.e('toolbar-btn')"
        :title="t('flowChart.zoomOut')"
        :aria-label="t('flowChart.zoomOut')"
        @click="$emit('zoom-out')"
      >
        <YdIcon name="fc-zoom-out" :size="16" />
      </button>
    </div>

    <div :class="ns.e('toolbar-separator')" />

    <!-- Search -->
    <div :class="ns.e('toolbar-group')">
      <div
        :class="[ns.e('toolbar-search'), { [ns.e('toolbar-search--expanded')]: isSearchExpanded }]"
      >
        <button
          type="button"
          :class="[ns.e('toolbar-btn'), { [ns.e('toolbar-btn--active')]: isSearchExpanded }]"
          :title="`${t('flowChart.searchNodes')} (${t('flowChart.searchShortcut')})`"
          :aria-label="`${t('flowChart.searchNodes')} (${t('flowChart.searchShortcut')})`"
          @click="toggleSearch"
        >
          <YdIcon name="fc-search" :size="16" />
        </button>
        <input
          v-if="isSearchExpanded"
          ref="searchInputRef"
          :class="ns.e('toolbar-search-input')"
          type="text"
          :placeholder="t('flowChart.searchNodesPlaceholder')"
          :value="localSearchQuery"
          @input="
            localSearchQuery = ($event.target as HTMLInputElement).value;
            handleSearchInput();
          "
          @keydown="handleSearchKeydown"
        />
        <span v-if="isSearchExpanded && localSearchQuery" :class="ns.e('toolbar-search-count')">
          {{ searchMatchCount > 0 ? searchMatchCount : t("flowChart.noResults") }}
        </span>
        <button
          type="button"
          v-if="isSearchExpanded && searchMatchCount > 1"
          :class="ns.e('toolbar-search-nav')"
          :title="`${t('flowChart.prevMatch')} (${t('flowChart.prevShortcut')})`"
          :aria-label="`${t('flowChart.prevMatch')} (${t('flowChart.prevShortcut')})`"
          @click="emit('search-prev')"
        >
          <YdIcon name="fc-chevron-up" :size="10" />
        </button>
        <button
          type="button"
          v-if="isSearchExpanded && searchMatchCount > 1"
          :class="ns.e('toolbar-search-nav')"
          :title="`${t('flowChart.nextMatch')} (${t('flowChart.nextShortcut')})`"
          :aria-label="`${t('flowChart.nextMatch')} (${t('flowChart.nextShortcut')})`"
          @click="emit('search-next')"
        >
          <YdIcon name="fc-chevron-down" :size="10" />
        </button>
      </div>
    </div>

    <div :class="ns.e('toolbar-separator')" />

    <!-- Alignment tools (shown when 2+ nodes selected) -->
    <div v-if="selectedCount >= 2" :class="ns.e('toolbar-group')">
      <button
        type="button"
        :class="ns.e('toolbar-btn')"
        :title="t('flowChart.alignLeft')"
        :aria-label="t('flowChart.alignLeft')"
        @click="emit('align', 'left')"
      >
        <YdIcon name="fc-align-left" :size="16" />
      </button>
      <button
        type="button"
        :class="ns.e('toolbar-btn')"
        :title="t('flowChart.alignCenterH')"
        :aria-label="t('flowChart.alignCenterH')"
        @click="emit('align', 'centerH')"
      >
        <YdIcon name="fc-align-center-h" :size="16" />
      </button>
      <button
        type="button"
        :class="ns.e('toolbar-btn')"
        :title="t('flowChart.alignRight')"
        :aria-label="t('flowChart.alignRight')"
        @click="emit('align', 'right')"
      >
        <YdIcon name="fc-align-right" :size="16" />
      </button>
      <button
        type="button"
        :class="ns.e('toolbar-btn')"
        :title="t('flowChart.alignTop')"
        :aria-label="t('flowChart.alignTop')"
        @click="emit('align', 'top')"
      >
        <YdIcon name="fc-align-top" :size="16" />
      </button>
      <button
        type="button"
        :class="ns.e('toolbar-btn')"
        :title="t('flowChart.alignCenterV')"
        :aria-label="t('flowChart.alignCenterV')"
        @click="emit('align', 'centerV')"
      >
        <YdIcon name="fc-align-center-v" :size="16" />
      </button>
      <button
        type="button"
        :class="ns.e('toolbar-btn')"
        :title="t('flowChart.alignBottom')"
        :aria-label="t('flowChart.alignBottom')"
        @click="emit('align', 'bottom')"
      >
        <YdIcon name="fc-align-bottom" :size="16" />
      </button>
    </div>

    <div :class="ns.e('toolbar-separator')" />

    <!-- Toggle tools (grid snap / snapline) -->
    <div :class="ns.e('toolbar-group')">
      <button
        type="button"
        :class="[ns.e('toolbar-btn'), { [ns.e('toolbar-btn--active')]: gridSnap }]"
        :title="gridSnap ? t('flowChart.disableGridSnap') : t('flowChart.enableGridSnap')"
        :aria-label="gridSnap ? t('flowChart.disableGridSnap') : t('flowChart.enableGridSnap')"
        @click="emit('toggle-grid-snap')"
      >
        <YdIcon name="fc-grid-snap" :size="16" />
      </button>
      <button
        type="button"
        :class="[ns.e('toolbar-btn'), { [ns.e('toolbar-btn--active')]: showSnapline }]"
        :title="showSnapline ? t('flowChart.disableSnapline') : t('flowChart.enableSnapline')"
        :aria-label="showSnapline ? t('flowChart.disableSnapline') : t('flowChart.enableSnapline')"
        @click="emit('toggle-snapline')"
      >
        <YdIcon name="fc-snapline" :size="16" />
      </button>
      <button
        type="button"
        :class="[ns.e('toolbar-btn'), { [ns.e('toolbar-btn--active')]: showArrow }]"
        :title="showArrow ? t('flowChart.hideArrow') : t('flowChart.showArrow')"
        :aria-label="showArrow ? t('flowChart.hideArrow') : t('flowChart.showArrow')"
        @click="emit('toggle-arrow')"
      >
        <YdIcon name="fc-arrow-line" :size="16" />
      </button>
      <button
        type="button"
        :class="[ns.e('toolbar-btn'), { [ns.e('toolbar-btn--active')]: showMinimap }]"
        :title="showMinimap ? t('flowChart.hideMinimap') : t('flowChart.showMinimap')"
        :aria-label="showMinimap ? t('flowChart.hideMinimap') : t('flowChart.showMinimap')"
        @click="emit('toggle-minimap')"
      >
        <YdIcon name="fc-minimap" :size="16" />
      </button>
      <button
        type="button"
        v-if="selectedCount >= 1"
        :class="ns.e('toolbar-btn')"
        :title="t('flowChart.fitSelected')"
        :aria-label="t('flowChart.fitSelected')"
        @click="emit('fit-selected')"
      >
        <YdIcon name="fc-fit-selected" :size="16" />
      </button>
    </div>

    <div :class="ns.e('toolbar-separator')" />

    <!-- Routing style -->
    <div :class="ns.e('toolbar-group')">
      <button
        type="button"
        :class="[ns.e('toolbar-btn'), { [ns.e('toolbar-btn--active')]: routingStyle === 'bezier' }]"
        :title="t('flowChart.bezier')"
        :aria-label="t('flowChart.bezier')"
        @click="emit('routing-change', 'bezier')"
      >
        <YdIcon name="fc-route-bezier" :size="16" />
      </button>
      <button
        type="button"
        :class="[
          ns.e('toolbar-btn'),
          { [ns.e('toolbar-btn--active')]: routingStyle === 'orthogonal' },
        ]"
        :title="t('flowChart.orthogonal')"
        :aria-label="t('flowChart.orthogonal')"
        @click="emit('routing-change', 'orthogonal')"
      >
        <YdIcon name="fc-route-orthogonal" :size="16" />
      </button>
      <button
        type="button"
        :class="[
          ns.e('toolbar-btn'),
          { [ns.e('toolbar-btn--active')]: routingStyle === 'straight' },
        ]"
        :title="t('flowChart.straight')"
        :aria-label="t('flowChart.straight')"
        @click="emit('routing-change', 'straight')"
      >
        <YdIcon name="fc-route-straight" :size="16" />
      </button>
      <button
        type="button"
        :class="[
          ns.e('toolbar-btn'),
          { [ns.e('toolbar-btn--active')]: routingStyle === 'manhattan' },
        ]"
        :title="t('flowChart.manhattan')"
        :aria-label="t('flowChart.manhattan')"
        @click="emit('routing-change', 'manhattan')"
      >
        <YdIcon name="fc-route-manhattan" :size="16" />
      </button>
    </div>

    <div :class="ns.e('toolbar-separator')" />

    <!-- Delete (shown when 1+ nodes selected) -->
    <div v-if="selectedCount >= 1" :class="ns.e('toolbar-group')">
      <button
        type="button"
        :class="ns.e('toolbar-btn')"
        :title="t('flowChart.deleteSelected')"
        :aria-label="t('flowChart.deleteSelected')"
        @click="emit('delete-selected')"
      >
        <YdIcon name="fc-delete" :size="16" />
      </button>
    </div>

    <div :class="ns.e('toolbar-separator')" />

    <!-- Group / Ungroup (shown when 2+ nodes selected) -->
    <div v-if="selectedCount >= 2" :class="ns.e('toolbar-group')">
      <button
        type="button"
        :class="ns.e('toolbar-btn')"
        :title="t('flowChart.groupSelected')"
        :aria-label="t('flowChart.groupSelected')"
        @click="emit('group-selected')"
      >
        <YdIcon name="fc-group" :size="16" />
      </button>
      <button
        type="button"
        :class="ns.e('toolbar-btn')"
        :title="t('flowChart.ungroupSelected')"
        :aria-label="t('flowChart.ungroupSelected')"
        @click="emit('ungroup-selected')"
      >
        <YdIcon name="fc-ungroup" :size="16" />
      </button>
    </div>

    <div :class="ns.e('toolbar-separator')" />

    <!-- Fullscreen -->
    <div :class="ns.e('toolbar-group')">
      <button
        type="button"
        :class="ns.e('toolbar-btn')"
        :title="isFullscreen ? t('flowChart.exitFullscreen') : t('flowChart.fullscreen')"
        :aria-label="isFullscreen ? t('flowChart.exitFullscreen') : t('flowChart.fullscreen')"
        @click="emit('toggle-fullscreen')"
      >
        <YdIcon v-if="!isFullscreen" name="fc-fullscreen" :size="16" />
        <YdIcon v-else name="fc-fullscreen-exit" :size="16" />
      </button>
      <button
        type="button"
        :class="ns.e('toolbar-btn')"
        :title="t('flowChart.shortcuts')"
        :aria-label="t('flowChart.shortcuts')"
        @click="emit('show-shortcut-help')"
      >
        <YdIcon name="fc-keyboard" :size="16" />
      </button>
    </div>

    <div :class="ns.e('toolbar-separator')" />

    <!-- Right: Export tools -->
    <div :class="ns.e('toolbar-group')">
      <div :class="ns.e('toolbar-dropdown')" ref="dropdownRef">
        <YdButton
          variant="primary"
          size="small"
          :loading="isExporting"
          :disabled="isExporting"
          @click="toggleDropdown"
        >
          <YdIcon name="fc-export" :size="14" />
          <span>{{ t("flowChart.export") }}</span>
          <YdIcon :class="ns.e('toolbar-arrow')" name="fc-caret-down" :size="10" />
        </YdButton>
        <div v-if="showDropdown" :class="ns.e('toolbar-menu')">
          <button type="button" :class="ns.e('toolbar-menu-item')" @click="handleExport('png')">
            <YdIcon name="fc-image" :size="14" />
            {{ t("flowChart.exportPng") }}
          </button>
          <button type="button" :class="ns.e('toolbar-menu-item')" @click="handleExport('svg')">
            <YdIcon name="fc-vector" :size="14" />
            {{ t("flowChart.exportSvg") }}
          </button>
          <div v-if="showJsonExport" :class="ns.e('toolbar-menu-divider')" />
          <button
            type="button"
            v-if="showJsonExport"
            :class="ns.e('toolbar-menu-item')"
            @click="handleExport('json')"
          >
            <YdIcon name="fc-json" :size="14" />
            {{ t("flowChart.exportJson") }}
          </button>
          <button
            type="button"
            v-if="showJsonExport"
            :class="ns.e('toolbar-menu-item')"
            @click="handleImport"
          >
            <YdIcon name="fc-import" :size="14" />
            {{ t("flowChart.importJson") }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import "./flow-toolbar.css";
import YdIcon from "../../../base/icon/icon.vue";
import { ref, computed, onUnmounted, nextTick, watch } from "vue";
import { useNamespace } from "../../../../composables/use-namespace";
import { useI18nSafe } from "../../../../composables/use-i18n.js";
import { isClickOutside } from "../../../../utils/click-outside";
import { onEvent } from "../../../../utils/event-registry";
import YdButton from "../../../base/button/button.vue";

defineOptions({ name: "YdFlowToolbar" });

const ns = useNamespace("yd-flow-chart");
const { t } = useI18nSafe();

interface Props {
  zoom: number;
  canUndo?: boolean;
  canRedo?: boolean;
  isExporting?: boolean;
  selectedCount?: number;
  routingStyle?: "bezier" | "orthogonal" | "straight" | "manhattan";
  gridSnap?: boolean;
  showSnapline?: boolean;
  isFullscreen?: boolean;
  showArrow?: boolean;
  showMinimap?: boolean;
  searchQuery?: string;
  searchMatchCount?: number;
  showJsonExport?: boolean;
  copyable?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  canUndo: false,
  canRedo: false,
  isExporting: false,
  selectedCount: 0,
  routingStyle: "bezier",
  gridSnap: true,
  showSnapline: true,
  isFullscreen: false,
  showArrow: true,
  showMinimap: true,
  searchQuery: "",
  searchMatchCount: 0,
  showJsonExport: false,
  copyable: true,
});

const emit = defineEmits<{
  undo: [];
  redo: [];
  "zoom-in": [];
  "zoom-out": [];
  "fit-view": [];
  export: [format: "png" | "svg" | "json"];
  import: [];
  align: [direction: "left" | "right" | "centerH" | "top" | "bottom" | "centerV"];
  "routing-change": [style: "bezier" | "orthogonal" | "straight" | "manhattan"];
  "toggle-grid-snap": [];
  "toggle-snapline": [];
  "fit-selected": [];
  "delete-selected": [];
  "group-selected": [];
  "ungroup-selected": [];
  "toggle-fullscreen": [];
  "toggle-arrow": [];
  "toggle-minimap": [];
  "update:searchQuery": [query: string];
  "search-next": [];
  "search-prev": [];
  "zoom-set": [zoom: number];
  copy: [];
  paste: [];
  "show-shortcut-help": [];
}>();

// Dropdown state
const showDropdown = ref(false);
const dropdownRef = ref<HTMLDivElement | null>(null);

/**
 * 缩放百分比显示。
 *
 * `zoom` 是必填 `number` prop，而本组件从 `data-display/flow-chart` 子入口
 * **公开导出** —— 消费者可以单独挂它，不受 `YdFlowChart` 内部那道
 * 「`zoom` computed setter 归一」的保护。`Math.round(NaN * 100)` 是 `NaN`、
 * `Math.round(Infinity * 100)` 是 `Infinity`，二者都直接渲染成 `"NaN%"` / `"Infinity%"`。
 * 非有限值回落到 100%（即 1x，与 `YdFlowChart` 的坏值回落一致）。
 */
const zoomPercent = computed(() =>
  Number.isFinite(props.zoom) ? Math.round(props.zoom * 100) : 100,
);

// Zoom editing state
const isEditingZoom = ref(false);
const zoomInputValue = ref("");
const zoomInputRef = ref<HTMLInputElement | null>(null);

// Search state
const isSearchExpanded = ref(false);
const localSearchQuery = ref(props.searchQuery);
const searchInputRef = ref<HTMLInputElement | null>(null);
/**
 * `searchQuery` 是受控 prop（配套 `update:searchQuery`），本地 ref 只是输入框的即时真源。
 * 没有这条 watch 时，父组件在外部改写搜索词（如快捷键打开并预填、或恢复历史查询）
 * 永远不会反映到输入框 —— 受控 prop 变成只读初值。
 */
watch(
  () => props.searchQuery,
  (v) => {
    if (v !== localSearchQuery.value) localSearchQuery.value = v;
  },
);

// Toggle dropdown
function toggleDropdown() {
  showDropdown.value = !showDropdown.value;
}

// Handle export
function handleExport(format: "png" | "svg" | "json") {
  emit("export", format);
  showDropdown.value = false;
}

// Handle import
function handleImport() {
  emit("import");
  showDropdown.value = false;
}

// Close dropdown on outside click
function handleClickOutside(e: MouseEvent) {
  if (isClickOutside(e, dropdownRef.value)) {
    showDropdown.value = false;
  }
}

// Zoom editing
function startEditZoom() {
  isEditingZoom.value = true;
  zoomInputValue.value = String(zoomPercent.value);
  nextTick(() => {
    zoomInputRef.value?.focus();
    zoomInputRef.value?.select();
  });
}

function confirmZoomEdit() {
  const val = parseInt(zoomInputValue.value, 10);
  if (!Number.isNaN(val) && val >= 10 && val <= 500) {
    emit("zoom-set", val / 100);
  }
  isEditingZoom.value = false;
}

function cancelZoomEdit() {
  isEditingZoom.value = false;
}

// Search
function toggleSearch() {
  isSearchExpanded.value = !isSearchExpanded.value;
  if (isSearchExpanded.value) {
    nextTick(() => searchInputRef.value?.focus());
  } else {
    localSearchQuery.value = "";
    emit("update:searchQuery", "");
  }
}

function handleSearchInput() {
  emit("update:searchQuery", localSearchQuery.value);
}

function handleSearchKeydown(e: KeyboardEvent) {
  // ⚠️ 搜索框是 `<input>`：中文输入法用 Enter 确认候选词时 keydown 依然带
  // `key === "Enter"`，旧写法会当场「跳到下一个匹配」并吞掉候选词上屏。
  if (e.isComposing || e.keyCode === 229) return;
  if (e.key === "Enter") {
    if (e.shiftKey) {
      emit("search-prev");
    } else {
      emit("search-next");
    }
  } else if (e.key === "Escape") {
    toggleSearch();
  }
}

const unsubscribeClick = onEvent("click", handleClickOutside as (e: Event) => void);

onUnmounted(() => {
  unsubscribeClick();
});
</script>
