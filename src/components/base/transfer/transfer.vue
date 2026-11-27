<template>
  <div
    :class="cn('yd-transfer', e(`--${resolvedSize}`), isDisabled && 'yd-transfer--disabled')"
    role="group"
    :aria-labelledby="formItemContext?.labelId"
    v-bind="formItemContext?.errorAriaAttrs?.value"
  >
    <!-- Source Panel -->
    <div :class="e('panel')" :style="{ width: panelWidthStyle }">
      <div :class="e('panel-header')">
        <YdCheckbox
          :model-value="isAllSourceSelected"
          :indeterminate="sourceIndeterminate"
          :disabled="filteredSourceOptions.length === 0"
          @change="toggleSelectAll('source')"
        >
          {{ props.titles?.[0] || props.selectAllText || t("transfer.selectAll") }}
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
        :tabindex="isDisabled ? -1 : 0"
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
              :id="rowDomId('source', index)"
              role="option"
              :aria-selected="sourceSelectedSet.has(option.value)"
              :aria-disabled="option.disabled"
              :class="[e('item'), { [e('item--selected')]: sourceSelectedSet.has(option.value) }]"
              tabindex="-1"
              @click="toggleRowByEvent('source', option, $event)"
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
      <YdButton
        size="small"
        :disabled="sourceSelected.length === 0"
        :aria-label="t('transfer.moveToTarget')"
        :title="t('transfer.moveToTarget')"
        @click="moveToTarget"
      >
        <YdIcon name="arrowRight" :size="14" />
      </YdButton>
      <YdButton
        size="small"
        :disabled="targetSelected.length === 0"
        :aria-label="t('transfer.moveToSource')"
        :title="t('transfer.moveToSource')"
        @click="moveToSource"
      >
        <YdIcon name="arrowLeft" :size="14" />
      </YdButton>
      <YdButton
        size="small"
        :disabled="!hasEnabledSource"
        :aria-label="t('transfer.moveAllToTarget')"
        :title="t('transfer.moveAllToTarget')"
        @click="moveAllToTarget"
      >
        <YdIcon name="arrowRight" :size="14" />
        <YdIcon name="arrowRight" :size="14" />
      </YdButton>
      <YdButton
        size="small"
        :disabled="!hasEnabledTarget"
        :aria-label="t('transfer.moveAllToSource')"
        :title="t('transfer.moveAllToSource')"
        @click="moveAllToSource"
      >
        <YdIcon name="arrowLeft" :size="14" />
        <YdIcon name="arrowLeft" :size="14" />
      </YdButton>
    </div>

    <!-- Target Panel -->
    <div :class="e('panel')" :style="{ width: panelWidthStyle }">
      <div :class="e('panel-header')">
        <YdCheckbox
          :model-value="isAllTargetSelected"
          :indeterminate="targetIndeterminate"
          :disabled="filteredTargetOptions.length === 0"
          @change="toggleSelectAll('target')"
        >
          {{ props.titles?.[1] || props.selectAllText || t("transfer.selectAll") }}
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
        :tabindex="isDisabled ? -1 : 0"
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
              :id="rowDomId('target', index)"
              role="option"
              :aria-selected="targetSelectedSet.has(option.value)"
              :aria-disabled="option.disabled"
              :class="[e('item'), { [e('item--selected')]: targetSelectedSet.has(option.value) }]"
              tabindex="-1"
              @click="toggleRowByEvent('target', option, $event)"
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
import {
  computed,
  inject,
  nextTick,
  onUnmounted,
  provide,
  ref,
  useId,
  watch,
  watchEffect,
} from "vue";
import { useVirtualList } from "../../../composables/use-virtual-list";
import { cn, debounce } from "../../../utils/core";
import type { ComponentSize } from "../../../types";
import type { FormContext } from "../../form/types";
import type { FormItemContext } from "../../../constants/injection-keys";
import {
  YD_FORM_KEY,
  YD_FORM_ITEM_KEY,
  CHECKBOX_GROUP_KEY,
} from "../../../constants/injection-keys";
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
/**
 * 归一后的候选数据。
 * `withDefaults` 只兜 `undefined`：数组项为 `null`（后端稀疏结果、`any` 化的
 * 接口层）时下游读 `option.value` / `option.label` 会抛 TypeError，整块穿梭框挂载即崩。
 */
const data = computed<TransferOption[]>(() => {
  const list = props.data ?? [];
  return list.some((opt) => !opt) ? list.filter(Boolean) : list;
});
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
const formItemContext = inject<FormItemContext | null>(YD_FORM_ITEM_KEY, null);
/** 每行一个复选框：共享 FormItem 的 inputId 会产出重复 id，子项一律不下发 */
provide(CHECKBOX_GROUP_KEY, { inGroup: true });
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

/**
 * `sourceSelected` / `targetSelected` 是内部态，`modelValue` 是外部态。
 *
 * 消费者程序化移动条目（受控用法下 `v-model` 由自己改写）后，内部集合会留下
 * **已经不在该侧面板的幽灵项**：面板计数虚高（`1/2` 里那个 1 指向已移走的条目），
 * 点「移入」更会把同一个值 emit 两次 —— 实测 `["b", "b"]`，`v-for :key` 随之重复。
 * 裁剪到各自面板的现存取值；初始化时两侧集合都为空，天然是空操作。
 *
 * 不 emit `select-change`：这不是用户选择，且消费者通常会在回调里再改 `modelValue`
 * （回环）。
 */
watch([sourceOptions, targetOptions], ([srcOpts, tgtOpts]) => {
  const srcSet = new Set(srcOpts.map((o) => o.value));
  const tgtSet = new Set(tgtOpts.map((o) => o.value));
  if (sourceSelected.value.some((v) => !srcSet.has(v))) {
    sourceSelected.value = sourceSelected.value.filter((v) => srcSet.has(v));
  }
  if (targetSelected.value.some((v) => !tgtSet.has(v))) {
    targetSelected.value = targetSelected.value.filter((v) => tgtSet.has(v));
  }
});

// `label` 在类型上是必填 string，但 JS 消费者与后端回填的数据常常缺字段；
// 裸 `.toLowerCase()` 抛 TypeError（Vue 吞进 errorHandler），实测搜索后两栏**同时清空**。
const matchLabel = (option: TransferOption, q: string) =>
  String(option.label ?? option.value)
    .toLowerCase()
    .includes(q);

const filteredSourceOptions = computed(() => {
  if (!sourceSearchDebounced.value) return sourceOptions.value;
  const q = sourceSearchDebounced.value.toLowerCase();
  if (props.filterMethod) {
    return sourceOptions.value.filter((o) => props.filterMethod!(q, o));
  }
  return sourceOptions.value.filter((o) => matchLabel(o, q));
});
const filteredTargetOptions = computed(() => {
  if (!targetSearchDebounced.value) return targetOptions.value;
  const q = targetSearchDebounced.value.toLowerCase();
  if (props.filterMethod) {
    return targetOptions.value.filter((o) => props.filterMethod!(q, o));
  }
  return targetOptions.value.filter((o) => matchLabel(o, q));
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
/**
 * 本实例的唯一 id 前缀。
 *
 * 行的 id 形如 `yd-transfer-{panel}-{index}`，前缀本身不带实例区分 —— 页面上
 * 放两个 `YdTransfer` 时 id 会**逐条重复**（HTML 要求 id 全局唯一），任何
 * `label for` / `aria-*` / 全局 `getElementById` 都会命中去往第一个实例。
 */
const uid = useId();
const rowDomId = (panel: "source" | "target", index: number) =>
  `yd-transfer-${uid}-${panel}-${index}`;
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

// 基准与 toggleSelectAll 的可操作集合一致：禁用项不在计数内（every 谓词含 !disabled 却遍历全量时，
// 存在禁用项会让「全选」恒不成立）。部分选中（含零选）时全选框呈半选态。
const movableSourceOptions = computed(() => sourceOptions.value.filter((o) => !o.disabled));
const movableTargetOptions = computed(() => targetOptions.value.filter((o) => !o.disabled));
const isAllSourceSelected = computed(
  () =>
    movableSourceOptions.value.length > 0 &&
    movableSourceOptions.value.every((o) => sourceSelectedSet.value.has(o.value)),
);
const isAllTargetSelected = computed(
  () =>
    movableTargetOptions.value.length > 0 &&
    movableTargetOptions.value.every((o) => targetSelectedSet.value.has(o.value)),
);
const sourceIndeterminate = computed(
  () =>
    !isAllSourceSelected.value &&
    movableSourceOptions.value.some((o) => sourceSelectedSet.value.has(o.value)),
);
const targetIndeterminate = computed(
  () =>
    !isAllTargetSelected.value &&
    movableTargetOptions.value.some((o) => targetSelectedSet.value.has(o.value)),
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

/**
 * 游标是「索引」而不是「某一条目」，列表重建后同一索引可能换人。
 *
 * 两栏列表会在搜索下划线、`data` / `modelValue` 变化时整体重建。实测两种静默失效：
 * ① 列表缩短到游标之外 —— `ArrowDown` 的 `currentIndex < length - 1` 与 Enter 的
 *    `currentIndex < length` 同时为假，键盘完全没有反应；
 * ② 列表换了一批条目 —— 游标停在 Beta（索引 1），过滤后按 Enter 切换的是 Delta。
 * 复位到哨兵 `-1`，与 `select.vue` 的 `watch(displayItems)` 同口径。
 */
watch(filteredSourceOptions, () => {
  focusedIndex.value.source = -1;
});
watch(filteredTargetOptions, () => {
  focusedIndex.value.target = -1;
});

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
  // 在**本实例的面板容器内**查找，不走 `document.getElementById`：行 id 是
  // `yd-transfer-{panel}-{index}` 这种实例间重复的静态前缀，页面上有两个
  // `YdTransfer` 时全局查找恒返回第一个实例的元素，焦点会被搬进另一个组件。
  const container = panel === "source" ? sourceBodyRef.value : targetBodyRef.value;
  const element = container?.querySelector<HTMLElement>(
    `#${CSS.escape(rowDomId(panel, nextIndex))}`,
  );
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

/**
 * 行级点击：**唯一入口**是「点在复选框以外的区域」。
 *
 * `YdCheckbox` 的根是 `<label>`，点它内部的方框/文字时浏览器会**转发**一次 click
 * 给原生 input（label 的激活行为），加上 input 自身的 change，一次点击产生三条切换路径：
 *   ① 原始 click 冒泡到行
 *   ② 转发出去的 click 再冒泡到行（在 DOM 树里从 label 重新出发）
 *   ③ input 的原生 `change`
 * 真机实测发出 **3 次** `select-change`（选中 → 取消 → 选中），净效果看似正确、
 * 实际每次都多派发两轮。
 *
 * ⚠️ 用 `@click.stop` 在 label 上截断**不可靠**：`.stop` 只作用于当前派发链，
 * 转发出来的第二条 click 从 label 自身出发、换了一条链 —— 真机侥幸挡住，
 * happy-dom 里则原样穿过（实测两次 `label.click`）。判据必须落在**事件源**上：
 * 来自 checkbox 子树（`closest(".yd-checkbox-wrapper")` 落在本行内）的 click 一律
 * 视为「复选框自己的事」，由 `@change` 单独完成切换。
 */
function toggleRowByEvent(panel: "source" | "target", option: TransferOption, event: MouseEvent) {
  if (option.disabled || isDisabled.value) return;
  const target = event.target as HTMLElement | null;
  if (target?.closest(".yd-checkbox-wrapper")) return;
  toggleSelect(panel, option.value);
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
