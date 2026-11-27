<template>
  <div
    :class="
      cn(
        'yd-cascader',
        `yd-cascader--${resolvedSize}`,
        `yd-cascader--${variant === 'default' ? 'outlined' : variant}`,
        isDisabled && 'yd-cascader--disabled',
        props.clearable && hasValue && 'yd-cascader--clearable',
      )
    "
    ref="triggerRef"
    v-bind="restAttrs"
  >
    <input
      :id="mergedId"
      v-bind="formItemContext?.errorAriaAttrs?.value"
      :class="e('input')"
      :value="displayValue"
      :placeholder="placeholder || t('select.placeholder', { label: '' })"
      :disabled="isDisabled"
      :readonly="!filterable"
      role="combobox"
      :aria-expanded="visible"
      aria-haspopup="listbox"
      :aria-autocomplete="filterable ? 'list' : undefined"
      :aria-controls="visible ? listboxId : undefined"
      :aria-label="
        formItemContext?.labelId ? undefined : placeholder || t('select.placeholder', { label: '' })
      "
      :aria-activedescendant="activeDescendantId"
      @click="toggleDropdown"
      @input="handleSearch"
      @focus="handleFocus"
      @blur="handleBlur"
      @keydown="handleKeydown"
    />
    <span
      v-if="props.clearable && hasValue && !isDisabled"
      :class="e('clear')"
      role="button"
      tabindex="0"
      :aria-label="t('select.clear')"
      @click.stop="handleClear"
      @mousedown.prevent
      @keydown.stop="onClearKeydown"
      >×</span
    >
    <Teleport to="body">
      <div
        v-if="visible"
        ref="dropdownRef"
        :id="listboxId"
        :class="e('dropdown')"
        role="listbox"
        :aria-label="placeholder || t('select.placeholder', { label: '' })"
        :style="dropdownStyle"
        @click.stop
        @mousedown="handleDropdownMouseDown"
        @mouseenter="cancelBlur"
        @mouseleave="cancelBlur"
      >
        <!-- Search results -->
        <div v-if="filterable && searchQuery" :class="e('search-results')">
          <div
            v-for="(item, searchIndex) in searchResults"
            :id="searchOptionId(searchIndex)"
            :key="item.path.map((p) => p.value).join('-')"
            :class="[
              e('option'),
              { [e('option--active')]: isPathSelected(item.path) },
              { [e('option--highlight')]: searchHighlightIndex === searchIndex },
            ]"
            role="option"
            :aria-selected="isPathSelected(item.path)"
            @click="handleSearchResultClick(item)"
          >
            <span v-for="(p, i) in item.path" :key="p.value">
              <span v-if="i > 0" :class="e('separator')"> / </span>
              <span
                :class="{
                  [e('highlight')]: matchesSearchQuery(p.label),
                }"
                >{{ p.label }}</span
              >
            </span>
            <span v-if="multiple" :class="e('checkmark')">{{
              isPathSelected(item.path) ? "✓" : ""
            }}</span>
          </div>
          <div v-if="searchResults.length === 0" :class="e('empty')">
            <YdEmpty type="search" :description="t('select.noMatch')" size="small" />
          </div>
        </div>
        <!-- Normal panels -->
        <div v-else :class="e('panels')">
          <div :class="e('panel')">
            <div
              v-for="(option, index) in safeOptions"
              :id="panelOptionId(0, index)"
              :key="option.value"
              :class="[
                e('option'),
                { [e('option--active')]: activePath[0]?.value === option.value },
                {
                  [e('option--highlight')]:
                    visible && focusDepth === 0 && focusIndex === index && !option.disabled,
                },
              ]"
              role="option"
              :aria-selected="activePath[0]?.value === option.value"
              @click="handleSelect(option, 0)"
            >
              {{ option.label }}
              <span v-if="option.children?.length" :class="e('arrow')">›</span>
            </div>
          </div>
          <template v-for="level in activePath.length" :key="level">
            <div v-if="activeColumns[level - 1]?.length" :class="e('panel')">
              <div
                v-for="(option, childIndex) in activeColumns[level - 1] ?? []"
                :id="panelOptionId(level, childIndex)"
                :key="option.value"
                :class="[
                  e('option'),
                  { [e('option--active')]: activePath[level]?.value === option.value },
                  {
                    [e('option--highlight')]:
                      visible &&
                      focusDepth === level &&
                      focusIndex === childIndex &&
                      !option.disabled,
                  },
                ]"
                role="option"
                :aria-selected="activePath[level]?.value === option.value"
                @click="handleSelect(option, level)"
              >
                {{ option.label }}
                <span v-if="option.children?.length" :class="e('arrow')">›</span>
              </div>
            </div>
          </template>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import "./cascader.css";
import { computed, inject, nextTick, onUnmounted, ref, useAttrs, useId, watch } from "vue";
import { cn } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
import { useDropdown } from "../../../composables/use-dropdown";
import { useEscapeLayer } from "../../../composables/use-escape-layer";
import { useDismissOnEscape } from "../../../composables/use-dismiss-on-escape";
import { useDropdownPosition } from "../../../composables/use-dropdown-position";
import { useConfig } from "../../../composables/use-config";
import { t } from "../../../locales";
import type { ComponentSize } from "../../../types";
import type { FormContext } from "../../form/types";
import type { FormItemContext } from "../../../constants/injection-keys";
import { YD_FORM_KEY, YD_FORM_ITEM_KEY } from "../../../constants/injection-keys";
import YdEmpty from "../../data-display/empty/empty.vue";
const { e } = useNamespace("yd-cascader");

defineOptions({ name: "YdCascader", inheritAttrs: false });

interface CascaderOption {
  label: string;
  value: string | number;
  children?: CascaderOption[];
  disabled?: boolean;
}

interface Props {
  modelValue?: (string | number)[] | (string | number)[][];
  options?: CascaderOption[];
  placeholder?: string;
  disabled?: boolean;
  filterable?: boolean;
  multiple?: boolean;
  size?: ComponentSize;
  variant?: "outlined" | "default" | "bordered" | "filled";
  clearable?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: () => [],
  options: () => [],
  placeholder: "",
  disabled: false,
  filterable: false,
  multiple: false,
  size: undefined,
  variant: "outlined",
  clearable: false,
});

interface Emits {
  (e: "update:modelValue", value: (string | number)[] | (string | number)[][]): void;
  (e: "change", value: (string | number)[] | (string | number)[][]): void;
  (e: "clear"): void;
}

const emit = defineEmits<Emits>();
const triggerRef = ref<HTMLElement>();
const dropdownRef = ref<HTMLElement>();
const formContext = inject<FormContext | null>(YD_FORM_KEY, null);
const formItemContext = inject<FormItemContext | null>(YD_FORM_ITEM_KEY, null);
const attrs = useAttrs();
const isDisabled = computed(() => props.disabled || formContext?.disabled?.value || false);
const mergedId = computed<string | undefined>(() => {
  if (attrs.id !== undefined && attrs.id !== null) return String(attrs.id);
  return formItemContext?.inputId;
});
/** 根元素属性：剔除 `id`（已由 `mergedId` 落到内部 `<input>`），否则同一 id 会在文档里出现两次 */
const restAttrs = computed(() => {
  const { id: _ignored, ...rest } = attrs;
  void _ignored;
  return rest;
});
const { size: configSize } = useConfig();
const resolvedSize = computed(() => props.size ?? formContext?.size?.value ?? configSize.value);
const activePath = ref<CascaderOption[]>([]);
const searchQuery = ref("");
const searchResults = ref<{ path: CascaderOption[] }[]>([]);
/** 搜索模式下的键盘高亮下标（与面板的 `focusIndex` 分开：两者描述的是不同列表） */
const searchHighlightIndex = ref(0);

/**
 * listbox / option 的 DOM id 前缀。
 *
 * WAI-ARIA combobox 模式要求 `aria-activedescendant` 指向**当前高亮 option**，
 * 而键盘高亮只改 CSS 类、不移动焦点 —— 没有 idref 时读屏对上下键完全不播报。
 * 用 `useId()` 而不是 `mergedId`：后者在无 FormItem 时为 undefined，
 * 且同页两个 Cascader 都不在表单里时会撞车。
 */
const a11yUid = useId();
const listboxId = computed(() => `yd-cascader-listbox-${a11yUid}`);
/** 分区索引 → 面板层级（0 = 根面板），使根级与子级 option 的 id 不冲突 */
function panelOptionId(level: number, index: number): string {
  return `yd-cascader-${a11yUid}-opt-${level}-${index}`;
}
/** 搜索模式的结果是扁平列表，与面板不在同一 DOM 分支，故单独一套编号 */
function searchOptionId(index: number): string {
  return `yd-cascader-${a11yUid}-search-${index}`;
}

// Use useDropdown composable for consistent click-outside behavior
const dropdown = useDropdown({
  targetRef: triggerRef,
  menuRef: dropdownRef,
  disabled: isDisabled,
});
const visible = dropdown.visible;
// 下拉独立成层：宿主弹层内按 Escape 只关下拉（五审 H）
const escapeLayer = useEscapeLayer(() => visible.value);

// Dropdown position (reused composable)
//
// ⚠️ 必须自己调 `updatePosition()`：composable 只在 scroll / resize 时重算，
// **打开时没有初始调用**。此前之所以看起来正常，是因为打开路径里的
// `scrollActivePathIntoView` 写了一次 `scrollTop`，恰好触发一次 scroll 事件
// 顺带算出样式 —— 只选一级（无子级）或选项全在首屏时不会滚动，面板就退化为
// `position: static` 按文档流排布。
// `fitWidth: false` 因为级联每列 180px、多列由内容撑开，跟随输入框会被压扁。
const { style: dropdownStyle, updatePosition: updateDropdownPosition } = useDropdownPosition({
  targetRef: triggerRef,
  visibleRef: visible,
  offset: 4,
  fitWidth: false,
  panelRef: dropdownRef,
});

// 首帧面板尚未挂载（`panelRef` 为空、测不到真实宽度），挂载后再算一次
watch(visible, (v) => {
  if (!v) return;
  updateDropdownPosition();
  nextTick(updateDropdownPosition);
});

// Keyboard navigation state
const focusDepth = ref(0); // 0=root panel, 1=first child panel, etc.
const focusIndex = ref(0); // index in current panel's options

/**
 * 面板走 Teleport，焦点落进面板 / 搜索结果后触发器收不到 keydown。
 * 兜底复刻 `handleKeydown` 的 Escape 语义（搜索模式与面板模式不同）。
 */
useDismissOnEscape(
  () => visible.value,
  (event) => {
    event.preventDefault();
    visible.value = false;
    if (props.filterable && searchQuery.value) {
      searchQuery.value = "";
      searchResults.value = [];
      searchHighlightIndex.value = 0;
    } else {
      focusDepth.value = 0;
      focusIndex.value = 0;
    }
  },
  escapeLayer.isTopmost,
);

function getCurrentOptions(): CascaderOption[] {
  if (focusDepth.value === 0) return safeOptions.value;
  return activeColumns.value[focusDepth.value - 1] || [];
}

/**
 * 当前键盘高亮项对应的 option id（`aria-activedescendant` 的值）。
 *
 * 三种情况必须返回 `undefined`：
 * - 下拉未展开：没有 option 可指向；
 * - 高亮项 disabled：它不可被选中，读屏不该把它播报为当前项。
 *
 * ⚠️ 搜索模式走**独立**的 `searchHighlightIndex`：那时 DOM 里渲染的是扁平
 * 搜索结果，面板的 `focusDepth/focusIndex` 描述的是另一份列表，用它算 id
 * 会指向错误的 option。
 */
const activeDescendantId = computed<string | undefined>(() => {
  if (!visible.value) return undefined;
  if (props.filterable && searchQuery.value) {
    return searchResults.value[searchHighlightIndex.value]
      ? searchOptionId(searchHighlightIndex.value)
      : undefined;
  }
  const option = getCurrentOptions()[focusIndex.value];
  if (!option || option.disabled) return undefined;
  return panelOptionId(focusDepth.value, focusIndex.value);
});

/**
 * 把键盘高亮项滚进它所在列的视野。
 *
 * ⚠️ 列是 `max-height: 300px / 240px; overflow-y: auto` —— 200 个一级选项时
 * 连按 ArrowDown，`focusIndex` 与 `--highlight` 都正确，但列纹丝不动：高亮落在
 * 可视区外，用户看不到自己在选什么（与 `select` 非虚拟模式同源）。
 * 每个面板各滚各的：容器取高亮项最近的 `__panel`（搜索模式为 `__search-results`）。
 */
function scrollOptionIntoView(id: string) {
  const el = document.getElementById(id);
  const container = el?.closest<HTMLElement>(`.${e("panel")}, .${e("search-results")}`);
  if (!el || !container) return;
  const itemTop = el.offsetTop;
  const itemBottom = itemTop + el.offsetHeight;
  if (itemTop < container.scrollTop) {
    container.scrollTop = itemTop;
  } else if (itemBottom > container.scrollTop + container.clientHeight) {
    container.scrollTop = itemBottom - container.clientHeight;
  }
}

function scrollHighlightIntoView() {
  const id = activeDescendantId.value;
  if (id) scrollOptionIntoView(id);
}

function handleKeydown(e: KeyboardEvent) {
  if (isDisabled.value) return;
  // 输入法组合期间的回车/空格属于候选词确认，不能当选择指令
  if (e.isComposing || e.keyCode === 229) return;

  if (!visible.value) {
    if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
      e.preventDefault();
      visible.value = true;
      initActivePath();
      focusDepth.value = 0;
      focusIndex.value = 0;
      nextTick(scrollHighlightIntoView);
    }
    return;
  }

  // 搜索模式下 DOM 里只有扁平的 `searchResults`，面板并未渲染 ——
  // 上下键/回车必须操作搜索结果，否则键盘在这个模式下完全失效（只能鼠标点）。
  if (props.filterable && searchQuery.value) {
    const results = searchResults.value;
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        if (results.length > 0) {
          searchHighlightIndex.value = (searchHighlightIndex.value + 1) % results.length;
          nextTick(scrollHighlightIntoView);
        }
        return;
      case "ArrowUp":
        e.preventDefault();
        if (results.length > 0) {
          searchHighlightIndex.value =
            (searchHighlightIndex.value - 1 + results.length) % results.length;
          nextTick(scrollHighlightIntoView);
        }
        return;
      case "Enter":
      case " ":
        e.preventDefault();
        if (results[searchHighlightIndex.value]) {
          handleSearchResultClick(results[searchHighlightIndex.value]!);
        }
        return;
      case "Escape":
        if (!escapeLayer.claim(e)) return;
        e.preventDefault();
        visible.value = false;
        searchQuery.value = "";
        searchResults.value = [];
        searchHighlightIndex.value = 0;
        return;
      case "Tab":
        visible.value = false;
        searchHighlightIndex.value = 0;
        return;
    }
    return;
  }

  const options = getCurrentOptions();

  switch (e.key) {
    case "ArrowDown":
      e.preventDefault();
      if (options.length > 0) {
        focusIndex.value = (focusIndex.value + 1) % options.length;
        nextTick(scrollHighlightIntoView);
      }
      break;
    case "ArrowUp":
      e.preventDefault();
      if (options.length > 0) {
        focusIndex.value = (focusIndex.value - 1 + options.length) % options.length;
        nextTick(scrollHighlightIntoView);
      }
      break;
    case "ArrowRight":
      e.preventDefault();
      if (options.length > 0) {
        const option = options[focusIndex.value];
        if (option && option.children?.length) {
          handleSelect(option, focusDepth.value);
          if (visible.value) {
            focusDepth.value++;
            focusIndex.value = 0;
          }
        }
      }
      break;
    case "ArrowLeft":
      e.preventDefault();
      if (focusDepth.value > 0) {
        focusDepth.value--;
        focusIndex.value = 0;
      }
      break;
    case "Enter":
    case " ":
      e.preventDefault();
      if (options.length > 0) {
        const option = options[focusIndex.value];
        if (option) {
          handleSelect(option, focusDepth.value);
        }
      }
      break;
    case "Escape":
      if (!escapeLayer.claim(e)) break;
      e.preventDefault();
      visible.value = false;
      focusDepth.value = 0;
      focusIndex.value = 0;
      break;
    case "Tab":
      visible.value = false;
      focusDepth.value = 0;
      focusIndex.value = 0;
      break;
  }
}

/**
 * `modelValue` 的容错视图。`withDefaults` 只兜 `undefined`，**显式传 `null` 会原样进入组件**
 * （后端接口返回 `null` 是常态），而下面 8 处都直接读 `.length` / 迭代它。
 * 统一在这里收口，避免每个站点各写一遍守卫。
 */
const safeModel = computed<(string | number)[] | (string | number)[][]>(
  () => props.modelValue ?? [],
);

/**
 * 递归归一 `options`（与 `context-menu` / `timeline` 等同一形态，但必须**递归**）。
 *
 * `options` 的 null 项有四条独立通路：模板的两处 `v-for`（顶层列与后续列的
 * `children`）、`initActivePath` 的 `find`、`flattenOptions` 的递归展平
 * （搜索用）。只归一顶层挡不住子级 —— 实测 `children: [{...}, null]` 在
 * 挂载期就抛 `Cannot read properties of null (reading 'value')`。
 *
 * 无 null 时返回**原引用**：`activePath` 持有 `options` 里的对象引用，
 * 每次重算都重建对象会让「同一项」在两处比较时不再全等。
 */
function normalizeOptions(list: CascaderOption[]): CascaderOption[] {
  if (!Array.isArray(list)) return [];
  let changed = false;
  const result: CascaderOption[] = [];
  for (const option of list) {
    if (!option) {
      changed = true;
      continue;
    }
    if (Array.isArray(option.children)) {
      const children = normalizeOptions(option.children);
      if (children !== option.children) {
        result.push({ ...option, children });
        changed = true;
        continue;
      }
    }
    result.push(option);
  }
  return changed ? result : list;
}

const safeOptions = computed<CascaderOption[]>(() => normalizeOptions(props.options));

/**
 * 后续各列的选项，与 `safeOptions` 同源归一。
 * `activePath` 在 `options` 原地变更时可能短暂持有旧引用，子列的 `children`
 * 不能假定已经被归一过。
 */
const activeColumns = computed<CascaderOption[][]>(() =>
  activePath.value.map((parent) => normalizeOptions(parent.children ?? [])),
);

function initActivePath() {
  if (!safeModel.value.length) {
    activePath.value = [];
    return;
  }
  const values = props.multiple
    ? ((safeModel.value as (string | number)[][])[0] ?? [])
    : (safeModel.value as (string | number)[]);
  const path: CascaderOption[] = [];
  let current = safeOptions.value;
  for (const val of values) {
    // 按字符串比对：`modelValue` 可能来自上一次 emit 的原值，也可能是消费者自己写的
    // 同值异型（选项 `value: 33`、绑定 `"33"`）。严格 `===` 会让路径丢失、标签退化
    const found = current.find((o) => String(o.value) === String(val));
    if (found) {
      path.push(found);
      current = found.children || [];
    } else break;
  }
  activePath.value = path;
}

initActivePath();

/**
 * `activePath` 持有的是 `options` 里的**对象引用**，而模板用
 * `activePath[level - 1].children` 渲染后续列、`displayValue` 用它的 `label`。
 * 消费者替换 `options`（切换数据源 / 远程搜索回填）后这些引用全部过期：
 * 实测输入框仍显示旧标签，第二列继续渲染**已不存在于新 options 的**子项，
 * `aria-selected` 也落在旧值上。按 `modelValue` 重新解析一次即可。
 */
watch(
  () => props.options,
  () => initActivePath(),
);

const displayValue = computed(() => {
  if (props.multiple) {
    const paths = safeModel.value as (string | number)[][];
    if (!paths.length) return props.placeholder;
    return t("cascader.selectedCount", { count: paths.length });
  }
  const path = safeModel.value as (string | number)[];
  if (!path.length) return props.placeholder;
  return (
    path
      .map((v) => {
        for (const p of activePath.value) {
          if (String(p.value) === String(v)) return p.label;
        }
        return String(v);
      })
      .join(" / ") || props.placeholder
  );
});

const hasValue = computed(() => {
  if (props.multiple) return (safeModel.value as (string | number)[][]).length > 0;
  return (safeModel.value as (string | number)[]).length > 0;
});

// dropdownStyle provided by useDropdownPosition

// Flatten all paths for search
function flattenOptions(
  options: CascaderOption[],
  path: CascaderOption[] = [],
): { path: CascaderOption[] }[] {
  const results: { path: CascaderOption[] }[] = [];
  for (const opt of options) {
    const newPath = [...path, opt];
    if (opt.children?.length) {
      results.push(...flattenOptions(opt.children, newPath));
    } else {
      results.push({ path: newPath });
    }
  }
  return results;
}

// Cache flattened options for search (only recomputes when options change)
const allFlattenedPaths = computed(() => flattenOptions(safeOptions.value));

// 预小写化每条叶子路径标签，避免每次按键对每节点重复 toLowerCase
const searchableLabels = computed(() =>
  allFlattenedPaths.value.map(({ path }) => path.map((p) => String(p.label ?? "").toLowerCase())),
);

/**
 * 搜索结果里的高亮判据。
 *
 * `label` 在类型上是必填 string，但 JS 消费者与后端回填的数据常常缺字段 ——
 * 与同文件 `searchableLabels` 的 `String(p.label ?? "")` 必须同一口径，
 * 否则匹配能通过（那里带了兜底）而**渲染时高亮判据抛 TypeError**，
 * Vue 吞进 errorHandler 后整个搜索结果区空白。
 */
function matchesSearchQuery(label: unknown): boolean {
  const query = searchQuery.value.toLowerCase();
  if (!query) return false;
  return String(label ?? "")
    .toLowerCase()
    .includes(query);
}

function handleSearch(event: Event) {
  const query = (event.target as HTMLInputElement).value;
  searchQuery.value = query;
  // 结果集变了，旧高亮下标可能越界 → 每次输入回到第一条
  searchHighlightIndex.value = 0;
  if (query && props.filterable) {
    const lowerQuery = query.toLowerCase();
    const labels = searchableLabels.value;
    searchResults.value = allFlattenedPaths.value.filter((_, i) =>
      labels[i]?.some((l) => l.includes(lowerQuery)),
    );
  } else {
    searchResults.value = [];
  }
  if (!visible.value) dropdown.open();
}

function isPathSelected(path: CascaderOption[]): boolean {
  if (!props.multiple) return false;
  const paths = safeModel.value as (string | number)[][];
  const values = pathValues(path);
  return paths.some((p) => stringsEqualPath(values, p));
}

/**
 * emit 的值保留 `options[].value` 的原始类型（`string | number`）。
 *
 * `CascaderOption.value` 既然声明了两者，`v-model` 就必须回写原值：
 * 统一 `String()` 化会让 `value: 33` 的选项回写成 `"33"`，与组件自己声明的
 * `modelValue` 类型、以及消费者拿到的 `options` 都不一致。
 * 内部比对一律用 `String()` 归一（见 `stringsEqualPath` 的各调用点）。
 */
function pathValues(path: CascaderOption[]): (string | number)[] {
  return path.map((p) => p.value);
}

function stringsEqualPath(a: (string | number)[], b: (string | number)[]): boolean {
  return a.length === b.length && a.every((v, i) => String(v) === String(b[i]));
}

function handleSearchResultClick(item: { path: CascaderOption[] }) {
  const values = pathValues(item.path);
  if (props.multiple) {
    const current = [...(safeModel.value as (string | number)[][])];
    const idx = current.findIndex((p) => stringsEqualPath(values, p));
    if (idx > -1) current.splice(idx, 1);
    else current.push(values);
    emit("update:modelValue", current);
    emit("change", current);
  } else {
    emit("update:modelValue", values);
    emit("change", values);
    dropdown.close();
    searchQuery.value = "";
  }
}

function toggleDropdown() {
  if (isDisabled.value) return;
  // When filterable, don't toggle on click - let focus/blur handle it
  if (props.filterable) {
    if (!visible.value) {
      dropdown.open();
      initActivePath();
      searchQuery.value = "";
      searchResults.value = [];
      // 已选路径要滚到可见处：`initActivePath` 只回填高亮，列仍停在顶部时
      // 当前值可能在第 50 项之后
      nextTick(scrollActivePathIntoView);
    }
    return;
  }
  // When not filterable, toggle on click
  dropdown.toggle();
  if (visible.value) {
    initActivePath();
    searchQuery.value = "";
    searchResults.value = [];
    nextTick(scrollActivePathIntoView);
  }
}

/**
 * 打开面板时把已选路径的**每一级**都滚进对应列的视野。
 *
 * `initActivePath` 只回填 `activePath`（高亮类挂对），列位置不动 —— 已选
 * `["省-市-区"][第 50 项]` 的实例打开后看不到自己选了什么。
 */
function scrollActivePathIntoView() {
  for (const [level, option] of activePath.value.entries()) {
    const index = (level === 0 ? safeOptions.value : activeColumns.value[level - 1])?.findIndex(
      (o) => o.value === option.value,
    );
    if (index === undefined || index < 0) continue;
    scrollOptionIntoView(panelOptionId(level, index));
  }
}

function handleFocus() {
  if (props.filterable && !visible.value) {
    dropdown.open();
    initActivePath();
    searchQuery.value = "";
    searchResults.value = [];
  }
}

let blurTimer: ReturnType<typeof setTimeout> | null = null;

function handleBlur(event: FocusEvent) {
  // Check if focus moved to somewhere inside the dropdown
  const relatedTarget = event.relatedTarget as Node | null;
  if (dropdownRef.value && dropdownRef.value.contains(relatedTarget)) {
    return;
  }
  blurTimer = setTimeout(() => {
    dropdown.close();
    searchQuery.value = "";
    searchResults.value = [];
  }, 200);
}

function cancelBlur() {
  if (blurTimer) {
    clearTimeout(blurTimer);
    blurTimer = null;
  }
}

function handleDropdownMouseDown() {
  // Prevent blur from closing dropdown when clicking inside it
  cancelBlur();
}

function handleSelect(option: CascaderOption, level: number) {
  if (option.disabled) return;
  activePath.value = [...activePath.value.slice(0, level), option];
  if (!option.children?.length) {
    const values = pathValues(activePath.value);
    if (props.multiple) {
      const current = [...(safeModel.value as (string | number)[][])];
      const idx = current.findIndex((p) => stringsEqualPath(values, p));
      if (idx > -1) current.splice(idx, 1);
      else current.push(values);
      emit("update:modelValue", current);
      emit("change", current);
      // Keep dropdown open in multiple mode
    } else {
      emit("update:modelValue", values);
      emit("change", values);
      dropdown.close();
    }
  }
}

onUnmounted(() => {
  if (blurTimer) {
    clearTimeout(blurTimer);
    blurTimer = null;
  }
});

function handleClear() {
  if (isDisabled.value) return;
  emit("update:modelValue", []);
  emit("change", []);
  emit("clear");
  searchQuery.value = "";
  searchResults.value = [];
  activePath.value = [];
  dropdown.close();
}

function onClearKeydown(event: KeyboardEvent) {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    handleClear();
  }
}
</script>
