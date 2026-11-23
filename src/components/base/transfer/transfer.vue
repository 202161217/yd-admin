<template>
  <div :class="cn('yd-transfer', e(`--${resolvedSize}`), isDisabled && 'yd-transfer--disabled')">
    <!-- Source Panel -->
    <div :class="e('panel')" :style="{ width: panelWidthStyle }">
      <div :class="e('panel-header')">
        <YdCheckbox
          :model-value="isAllSourceSelected"
          :disabled="filteredSourceOptions.length === 0"
          @change="toggleSelectAll('source')"
        >
          {{ props.titles?.[0] || props.selectAllText }}
        </YdCheckbox>
        <span :class="e('panel-count')"
          >{{ sourceSelected.length }}/{{ sourceOptions.length }}</span
        >
      </div>
      <div v-if="props.searchable" :class="e('panel-search')">
        <input
          :value="sourceSearch"
          :class="e('search-input')"
          type="text"
          :placeholder="props.searchPlaceholder || t('transfer.searchPlaceholder')"
          :aria-label="t('transfer.sourceTitle')"
          :disabled="isDisabled"
          @input="handleSourceSearch"
        />
        <button
          v-if="sourceSearch"
          :class="e('search-clear')"
          type="button"
          :aria-label="t('transfer.clearSearch') || 'Clear search'"
          @click="clearSourceSearch"
        >
          ×
        </button>
      </div>
      <div
        ref="sourceBodyRef"
        :class="e('panel-body')"
        :style="{ height: panelHeightStyle }"
        role="listbox"
        :aria-label="t('transfer.sourceTitle')"
        aria-multiselectable="true"
        @keydown="handleKeydown($event, 'source')"
        @scroll="sourceVirtual.onScroll()"
      >
        <!-- 虚拟滚动（2026-11-02）：大数据集只渲染视口内的条目。
             总高度撑开滚动条，可见区用 translateY 定位。
             `index` 是**原始索引** —— id 属性与键盘导航都依赖它。 -->
        <div
          :class="e('virtual-spacer')"
          :style="{ height: `${sourceVirtual.totalHeight.value}px`, position: 'relative' }"
        >
          <div :style="{ transform: `translateY(${sourceVirtual.offsetY.value}px)` }">
            <div
              v-for="{ item: option, index } in sourceVirtual.visibleItems.value"
              :key="option.value"
              :id="`yd-transfer-source-${index}`"
              role="option"
              :aria-selected="sourceSelectedSet.has(option.value)"
              :aria-disabled="option.disabled"
              :class="[e('item'), { [e('item--selected')]: sourceSelectedSet.has(option.value) }]"
              @click="!option.disabled && toggleSelect('source', option.value)"
            >
              <YdCheckbox
                :model-value="sourceSelectedSet.has(option.value)"
                :disabled="option.disabled"
                @change="toggleSelect('source', option.value)"
              >
                <slot name="item" :option="option" :selected="sourceSelectedSet.has(option.value)">
                  {{ option.label }}
                </slot>
              </YdCheckbox>
            </div>
          </div>
        </div>
        <div v-if="props.loading" :class="e('loading')">
          <YdIcon name="refresh" :size="16" spin />
          <span>{{ t("transfer.loading") || "Loading..." }}</span>
        </div>
        <YdEmpty
          v-else-if="filteredSourceOptions.length === 0"
          :description="props.noDataText || t('transfer.noData')"
        />
      </div>
    </div>

    <!-- Actions -->
    <div :class="e('actions')">
      <YdButton size="small" :disabled="sourceSelected.length === 0" @click="moveToTarget">
        <YdIcon name="arrowRight" :size="14" />
      </YdButton>
      <YdButton size="small" :disabled="targetSelected.length === 0" @click="moveToSource">
        <YdIcon name="arrowLeft" :size="14" />
      </YdButton>
      <YdButton size="small" :disabled="!hasEnabledSource" @click="moveAllToTarget">
        <YdIcon name="arrowRight" :size="14" />
        <YdIcon name="arrowRight" :size="14" />
      </YdButton>
      <YdButton size="small" :disabled="!hasEnabledTarget" @click="moveAllToSource">
        <YdIcon name="arrowLeft" :size="14" />
        <YdIcon name="arrowLeft" :size="14" />
      </YdButton>
    </div>

    <!-- Target Panel -->
    <div :class="e('panel')" :style="{ width: panelWidthStyle }">
      <div :class="e('panel-header')">
        <YdCheckbox
          :model-value="isAllTargetSelected"
          :disabled="filteredTargetOptions.length === 0"
          @change="toggleSelectAll('target')"
        >
          {{ props.titles?.[1] || props.selectAllText }}
        </YdCheckbox>
        <span :class="e('panel-count')"
          >{{ targetSelected.length }}/{{ targetOptions.length }}</span
        >
      </div>
      <div v-if="props.searchable" :class="e('panel-search')">
        <input
          :value="targetSearch"
          :class="e('search-input')"
          type="text"
          :placeholder="props.searchPlaceholder || t('transfer.searchPlaceholder')"
          :aria-label="t('transfer.targetTitle')"
          :disabled="isDisabled"
          @input="handleTargetSearch"
        />
        <button
          v-if="targetSearch"
          :class="e('search-clear')"
          type="button"
          :aria-label="t('transfer.clearSearch') || 'Clear search'"
          @click="clearTargetSearch"
        >
          ×
        </button>
      </div>
      <div
        ref="targetBodyRef"
        :class="e('panel-body')"
        :style="{ height: panelHeightStyle }"
        role="listbox"
        :aria-label="t('transfer.targetTitle')"
        aria-multiselectable="true"
        @keydown="handleKeydown($event, 'target')"
        @scroll="targetVirtual.onScroll()"
      >
        <div
          :class="e('virtual-spacer')"
          :style="{ height: `${targetVirtual.totalHeight.value}px`, position: 'relative' }"
        >
          <div :style="{ transform: `translateY(${targetVirtual.offsetY.value}px)` }">
            <div
              v-for="{ item: option, index } in targetVirtual.visibleItems.value"
              :key="option.value"
              :id="`yd-transfer-target-${index}`"
              role="option"
              :aria-selected="targetSelectedSet.has(option.value)"
              :aria-disabled="option.disabled"
              :class="[e('item'), { [e('item--selected')]: targetSelectedSet.has(option.value) }]"
              @click="!option.disabled && toggleSelect('target', option.value)"
            >
              <YdCheckbox
                :model-value="targetSelectedSet.has(option.value)"
                :disabled="option.disabled"
                @change="toggleSelect('target', option.value)"
              >
                <slot name="item" :option="option" :selected="targetSelectedSet.has(option.value)">
                  {{ option.label }}
                </slot>
              </YdCheckbox>
            </div>
          </div>
        </div>
        <div v-if="props.loading" :class="e('loading')">
          <YdIcon name="refresh" :size="16" spin />
          <span>{{ t("transfer.loading") || "Loading..." }}</span>
        </div>
        <YdEmpty
          v-else-if="filteredTargetOptions.length === 0"
          :description="props.noDataText || t('transfer.noData')"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import "./transfer.css";
import { computed, inject, nextTick, onUnmounted, ref, watchEffect } from "vue";
import { useVirtualList } from "../../../composables/use-virtual-list";
import { cn, debounce } from "../../../utils/core";
import type { ComponentSize } from "../../../types";
import type { FormContext } from "../../form/types";
import { YD_FORM_KEY } from "../../../constants/injection-keys";
import YdCheckbox from "../checkbox/checkbox.vue";
import YdButton from "../button/button.vue";
import YdIcon from "../icon/icon.vue";
import YdEmpty from "../../data-display/empty/empty.vue";
import { useNamespace } from "../../../composables/use-namespace";
import { useConfig } from "../../../composables/use-config";
import { t } from "../../../locales";
import type { TransferOption } from "./types";
export type { TransferOption } from "./types";

defineOptions({ name: "YdTransfer" });

interface Props {
  modelValue?: (string | number)[];
  data?: TransferOption[];
  titles?: [string, string];
  height?: string | number;
  selectAllText?: string;
  noDataText?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  size?: ComponentSize;
  /** Show loading state */
  loading?: boolean;
  /** Disable the entire component */
  disabled?: boolean;
  /** Custom filter function */
  filterMethod?: (query: string, option: TransferOption) => boolean;
  /** Panel width in px or CSS value */
  panelWidth?: number | string;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: () => [],
  data: () => [],
  titles: () => ["", ""],
  height: "240px",
  selectAllText: "",
  noDataText: "",
  searchable: true,
  searchPlaceholder: "",
  loading: false,
  disabled: false,
  filterMethod: undefined,
  panelWidth: 200,
});
// 消费者可能显式传 null（接口未就绪时是常态）：withDefaults 只兜 undefined，
// 统一在这里归一，下游按非空类型读取。
const data = computed<TransferOption[]>(() => props.data ?? []);
// `modelValue` 同上：`new Set(null)` 不抛，但四个迁移按钮都会 `[...null]` / `null.filter(...)`
// 抛 TypeError（实测「移入」按钮点击后 UI 完全不动，控制台只有一条 Vue 警告）。
const modelValue = computed<(string | number)[]>(() => props.modelValue ?? []);

interface Emits {
  (e: "update:modelValue", value: (string | number)[]): void;
  (e: "change", value: (string | number)[]): void;
  (e: "select-change", value: { panel: "source" | "target"; selected: (string | number)[] }): void;
}

const emit = defineEmits<Emits>();

const { e } = useNamespace("yd-transfer");
const formContext = inject<FormContext | null>(YD_FORM_KEY, null);
const isDisabled = computed(() => props.disabled || formContext?.disabled?.value || false);
const { size: configSize } = useConfig();
const resolvedSize = computed(() => props.size ?? formContext?.size?.value ?? configSize.value);

/**
 * 尺寸 prop 的口径是「数字 → px，字符串 → 原样 CSS 值」（文档 `panelWidth` / `height`）。
 * 数字分支此前不校验有限性：`NaN` 拼成 `"NaNpx"`、`Infinity` 拼成 `"Infinitypx"`，
 * 浏览器按规范**丢弃该声明**，面板回落到 `.yd-transfer__panel` 的 200px ——
 * 调用方传了宽度却不生效，控制台无任何提示。
 * 数字脏值归一为 `undefined`（不写内联，走 CSS 默认）；空字符串同理。
 */
function cssSizeOf(value: string | number | undefined): string | undefined {
  if (typeof value === "number") return Number.isFinite(value) ? `${value}px` : undefined;
  return value ? value : undefined;
}

const panelWidthStyle = computed(() => cssSizeOf(props.panelWidth));
const panelHeightStyle = computed(() => cssSizeOf(props.height));

const sourceSelected = ref<(string | number)[]>([]);
const targetSelected = ref<(string | number)[]>([]);
const sourceSearch = ref("");
const targetSearch = ref("");
const sourceSearchDebounced = ref("");
const targetSearchDebounced = ref("");

// Debounced search handlers (300ms delay)
const debouncedSourceSearch = debounce((value: string) => {
  sourceSearchDebounced.value = value;
}, 300);
const debouncedTargetSearch = debounce((value: string) => {
  targetSearchDebounced.value = value;
}, 300);

// Cleanup debounce on unmount
onUnmounted(() => {
  debouncedSourceSearch.cancel();
  debouncedTargetSearch.cancel();
});

const sourceSelectedSet = computed(() => new Set(sourceSelected.value));
const targetSelectedSet = computed(() => new Set(targetSelected.value));
const modelValueSet = computed(() => new Set(modelValue.value));

const sourceOptions = computed(() => data.value.filter((o) => !modelValueSet.value.has(o.value)));
const targetOptions = computed(() => data.value.filter((o) => modelValueSet.value.has(o.value)));

// 是否还有可用项可整体迁移（缓存计算，避免模板内每次渲染都全量 filter）
const hasEnabledSource = computed(() => sourceOptions.value.some((o) => !o.disabled));
const hasEnabledTarget = computed(() => targetOptions.value.some((o) => !o.disabled));

const filteredSourceOptions = computed(() => {
  if (!sourceSearchDebounced.value) return sourceOptions.value;
  const q = sourceSearchDebounced.value.toLowerCase();
  if (props.filterMethod) {
    return sourceOptions.value.filter((o) => props.filterMethod!(q, o));
  }
  return sourceOptions.value.filter((o) => o.label.toLowerCase().includes(q));
});
const filteredTargetOptions = computed(() => {
  if (!targetSearchDebounced.value) return targetOptions.value;
  const q = targetSearchDebounced.value.toLowerCase();
  if (props.filterMethod) {
    return targetOptions.value.filter((o) => props.filterMethod!(q, o));
  }
  return targetOptions.value.filter((o) => o.label.toLowerCase().includes(q));
});

// ─────────────────────────────────────────────────────────────────────────────
// 虚拟滚动（2026-11-02）
//
// 此前双栏直接 `v-for` 全量渲染：5k 选项 = 约 1 万个 DOM 节点，挂载与全选明显卡顿。
// select 早有虚拟滚动（默认超 100 条自动开启），transfer 没有 —— 这里补齐。
//
// 行高固定 32px（与 transfer.css 的 `.yd-transfer__item` 一致）。若改 CSS 行高，
// 必须同步改这里，否则可见区计算会漂移（`virtual-row-height` 守卫可兜底）。
// ─────────────────────────────────────────────────────────────────────────────
const VIRTUAL_ROW_HEIGHT = 32;
const sourceBodyRef = ref<HTMLElement | null>(null);
const targetBodyRef = ref<HTMLElement | null>(null);

const sourceVirtual = useVirtualList({
  items: filteredSourceOptions,
  itemHeight: VIRTUAL_ROW_HEIGHT,
  buffer: 4,
});
const targetVirtual = useVirtualList({
  items: filteredTargetOptions,
  itemHeight: VIRTUAL_ROW_HEIGHT,
  buffer: 4,
});

// 把内部 containerRef 接到模板的 DOM ref 上（composable 内部用它读 scrollTop/clientHeight）
watchEffect(() => {
  sourceVirtual.containerRef.value = sourceBodyRef.value;
  targetVirtual.containerRef.value = targetBodyRef.value;
});

const isAllSourceSelected = computed(
  () =>
    sourceOptions.value.length > 0 &&
    sourceOptions.value.every((o) => !o.disabled && sourceSelectedSet.value.has(o.value)),
);
const isAllTargetSelected = computed(
  () =>
    targetOptions.value.length > 0 &&
    targetOptions.value.every((o) => !o.disabled && targetSelectedSet.value.has(o.value)),
);

function handleSourceSearch(event: Event) {
  const value = (event.target as HTMLInputElement).value;
  sourceSearch.value = value;
  debouncedSourceSearch(value);
}

function handleTargetSearch(event: Event) {
  const value = (event.target as HTMLInputElement).value;
  targetSearch.value = value;
  debouncedTargetSearch(value);
}

function clearSourceSearch() {
  sourceSearch.value = "";
  sourceSearchDebounced.value = "";
}

function clearTargetSearch() {
  targetSearch.value = "";
  targetSearchDebounced.value = "";
}

// Keyboard navigation
const focusedIndex = ref<{ source: number; target: number }>({ source: -1, target: -1 });

async function handleKeydown(e: KeyboardEvent, panel: "source" | "target") {
  if (isDisabled.value) return;

  const options = panel === "source" ? filteredSourceOptions.value : filteredTargetOptions.value;
  if (!options.length) return;

  const currentIndex = focusedIndex.value[panel];
  let nextIndex = currentIndex;

  switch (e.key) {
    case "ArrowDown":
      e.preventDefault();
      nextIndex = currentIndex < options.length - 1 ? currentIndex + 1 : currentIndex;
      break;
    case "ArrowUp":
      e.preventDefault();
      nextIndex = currentIndex > 0 ? currentIndex - 1 : 0;
      break;
    case "Enter":
    case " ":
      e.preventDefault();
      if (currentIndex >= 0 && currentIndex < options.length) {
        const option = options[currentIndex]!;
        if (!option.disabled) {
          toggleSelect(panel, option.value);
        }
      }
      return;
    case "Home":
      e.preventDefault();
      nextIndex = 0;
      break;
    case "End":
      e.preventDefault();
      nextIndex = options.length - 1;
      break;
    default:
      return;
  }

  focusedIndex.value[panel] = nextIndex;

  // 滚动到目标项（2026-11-02 虚拟滚动改造）。
  //
  // ⚠️ 顺序很重要：虚拟滚动下**视口外的条目根本不在 DOM 里**，直接
  // `getElementById` 会拿到 null。必须先让虚拟列表把该索引滚进视野，
  // 等下一帧渲染出来再取元素。
  const virt = panel === "source" ? sourceVirtual : targetVirtual;
  virt.scrollToIndex(nextIndex);

  await nextTick();
  const element = document.getElementById(`yd-transfer-${panel}-${nextIndex}`);
  if (element) {
    element.focus();
  }
}

function toggleSelect(panel: "source" | "target", value: string | number) {
  if (isDisabled.value) return;
  const selected = panel === "source" ? sourceSelected : targetSelected;
  const idx = selected.value.indexOf(value);
  if (idx > -1) selected.value.splice(idx, 1);
  else selected.value.push(value);
  emit("select-change", { panel, selected: [...selected.value] });
}

function toggleSelectAll(panel: "source" | "target") {
  if (isDisabled.value) return;
  const options = panel === "source" ? sourceOptions.value : targetOptions.value;
  const selected = panel === "source" ? sourceSelected : targetSelected;
  const isAll = panel === "source" ? isAllSourceSelected.value : isAllTargetSelected.value;
  selected.value = isAll ? [] : options.filter((o) => !o.disabled).map((o) => o.value);
}

function moveToTarget() {
  if (isDisabled.value) return;
  const newTarget = [...modelValue.value, ...sourceSelected.value];
  emit("update:modelValue", newTarget);
  emit("change", newTarget);
  sourceSelected.value = [];
}

function moveToSource() {
  if (isDisabled.value) return;
  const newTarget = modelValue.value.filter((v) => !targetSelectedSet.value.has(v));
  emit("update:modelValue", newTarget);
  emit("change", newTarget);
  targetSelected.value = [];
}

function moveAllToTarget() {
  if (isDisabled.value) return;
  const movableValues = sourceOptions.value.filter((o) => !o.disabled).map((o) => o.value);
  const newTarget = [...modelValue.value, ...movableValues];
  emit("update:modelValue", newTarget);
  emit("change", newTarget);
  sourceSelected.value = [];
}

function moveAllToSource() {
  if (isDisabled.value) return;
  const removableValues = new Set(
    targetOptions.value.filter((o) => !o.disabled).map((o) => o.value),
  );
  const newTarget = modelValue.value.filter((v) => !removableValues.has(v));
  emit("update:modelValue", newTarget);
  emit("change", newTarget);
  targetSelected.value = [];
}
</script>
