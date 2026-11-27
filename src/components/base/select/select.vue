<template>
  <div ref="selectRef" :class="wrapperClasses" v-bind="$attrs" @click="toggleDropdown">
    <div v-if="label" :class="e('label')">
      <!--
        `for` 只有指向 labelable 元素才生效：filterable 时是 <input>（关联成功），
        非 filterable 时是 div[role=combobox]（关联无效）——
        所以两种情况都额外挂了 aria-label，见 accessibleLabel。
      -->
      <label :for="controlId">{{ label }}</label>
      <span v-if="required" :class="e('required')">*</span>
    </div>

    <div :class="e('control')">
      <!--
        前缀插槽：ModelSelector 等组合组件用它放品牌圆点 / 图标。
        之前该插槽不存在，`<template #prefix>` 会被静默吞掉（不报错、不渲染）——
        「组件写了、屏幕上没有」是最难查的一类缺陷。
      -->
      <span v-if="$slots.prefix" :class="e('prefix')">
        <slot name="prefix" />
      </span>
      <input
        v-if="filterable || remote"
        :id="controlId"
        :class="e('input')"
        :value="searchText"
        :placeholder="displayPlaceholder"
        :disabled="isDisabled"
        tabindex="0"
        role="combobox"
        :aria-expanded="visible"
        aria-haspopup="listbox"
        :aria-label="accessibleLabel"
        :aria-controls="listboxOpen ? listboxId : undefined"
        aria-autocomplete="list"
        :aria-activedescendant="activeDescendantId"
        v-bind="errorAriaAttrs"
        @input="handleSearch"
        @focus="handleFocus"
        @blur="handleBlur"
        @keydown="handleKeydown"
      />
      <div
        v-else
        :id="controlId"
        :class="[e('display'), { [e('display--placeholder')]: !selectedLabel }]"
        role="combobox"
        tabindex="0"
        :aria-expanded="visible"
        aria-haspopup="listbox"
        :aria-label="accessibleLabel"
        :aria-labelledby="formItemContext?.labelId"
        :aria-controls="listboxOpen ? listboxId : undefined"
        :aria-activedescendant="activeDescendantId"
        v-bind="errorAriaAttrs"
        @keydown="handleKeydown"
      >
        {{ selectedLabel || resolvedPlaceholder }}
      </div>
      <!--
        ⚠️ 这是个 role="button" 的可点元素，之前没有 tabindex / 键盘处理 ——
        键盘用户根本 Tab 不到它，等于「清空」功能对键盘完全不可用。
      -->
      <span
        v-if="clearable && selectedLabel && !disabled"
        :class="e('clear')"
        role="button"
        tabindex="0"
        :aria-label="t('select.clear')"
        @click.stop="handleClear"
        @keydown.enter.stop.prevent="handleClear"
        @keydown.space.stop.prevent="handleClear"
      >
        <YdIcon name="close" :size="14" aria-hidden="true" />
      </span>
      <span :class="e('arrow')" aria-hidden="true">
        <YdIcon name="chevronDown" :size="12" aria-hidden="true" />
      </span>
    </div>

    <div v-if="error || hint" :class="[e('message'), { [e('message--error')]: error }]">
      {{ error || hint }}
    </div>

    <!-- Dropdown -->
    <Teleport to="body">
      <Transition name="yd-select-dropdown">
        <div
          ref="dropdownRef"
          v-if="visible"
          :class="e('dropdown')"
          :style="dropdownStyle"
          @click.stop
        >
          <div v-if="loading" :class="e('loading')">{{ t("select.loading") }}</div>
          <div v-else-if="filteredOptions.length === 0" :class="e('empty')">
            <button
              v-if="allowCreate && filterable && searchText.trim()"
              type="button"
              :class="e('create-option')"
              @click="createOption"
            >
              {{ t("select.createPrefix") }}「{{ searchText.trim() }}」
            </button>
            <!-- `empty` 插槽：文档承诺的「选项为空时」自定义内容；不传时回落 YdEmpty -->
            <slot v-else-if="$slots.empty" name="empty" />
            <YdEmpty
              v-else
              :description="remote && searchText ? t('select.noMatch') : t('select.noData')"
            />
          </div>
          <div
            v-else
            :id="listboxId"
            :class="e('list')"
            role="listbox"
            :aria-label="accessibleLabel"
            :aria-labelledby="formItemContext?.labelId"
            :aria-multiselectable="multiple"
            :style="{ maxHeight: `${safeDropdownHeight}px` }"
            ref="scrollContainerRef"
            @scroll="handleScroll"
          >
            <!-- Virtual scroll top spacer -->
            <div
              v-if="shouldUseVirtualScroll && startIndex > 0"
              :style="{ height: `${topSpacerHeight}px` }"
              aria-hidden="true"
            ></div>
            <template
              v-for="item in renderedItems"
              :key="'__isGroup' in item ? `group-${item.label}` : (item.value ?? item.__flatIndex)"
            >
              <!-- Group separator -->
              <div v-if="'__isGroup' in item" :class="e('group-title')">
                {{ item.label }}
              </div>
              <!-- Selectable option -->
              <div
                v-else
                :id="optionDomId(item.__flatIndex)"
                role="option"
                :aria-selected="isSelected(item.value)"
                :aria-disabled="item.disabled ? 'true' : undefined"
                :class="[
                  e('option'),
                  {
                    [e('option--active')]: isSelected(item.value),
                    [e('option--disabled')]: item.disabled,
                    [e('option--focused')]: focusedIndex === item.__flatIndex,
                  },
                ]"
                @mousedown.prevent
                @click="handleSelect(item)"
              >
                <!-- 默认插槽：自定义选项内容；不传时回落 `item.label`（历史渲染完全一致） -->
                <span>
                  <slot :option="item" :selected="isSelected(item.value)">{{ item.label }}</slot>
                </span>
                <span v-if="isSelected(item.value)" :class="e('check')">✓</span>
              </div>
            </template>
            <!-- Virtual scroll bottom spacer -->
            <div
              v-if="shouldUseVirtualScroll && endIndex < displayItems.length"
              :style="{ height: `${bottomSpacerHeight}px` }"
              aria-hidden="true"
            ></div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import "./select.css";
import { computed, inject, nextTick, onUnmounted, ref, useId, watch } from "vue";
import { useI18nSafe } from "../../../composables/use-i18n";
import { useDropdownPosition } from "../../../composables/use-dropdown-position";
import { cn, debounce } from "../../../utils/core";
import YdEmpty from "../../data-display/empty/empty.vue";
import YdIcon from "../../base/icon/icon.vue";
import type { BaseComponentProps, SelectGroup, SelectOption } from "../../../types";
import type { FormContext } from "../../form/types";
import { useNamespace } from "../../../composables/use-namespace";
import { useDropdown } from "../../../composables/use-dropdown";
import { useEscapeLayer } from "../../../composables/use-escape-layer";
import { useDismissOnEscape } from "../../../composables/use-dismiss-on-escape";
import { useConfig } from "../../../composables/use-config";
import { YD_FORM_KEY, YD_FORM_ITEM_KEY } from "../../../constants/injection-keys";
import type { FormItemContext } from "../../../constants/injection-keys";
const { e } = useNamespace("yd-select");

defineOptions({ name: "YdSelect", inheritAttrs: false });

interface Props extends BaseComponentProps {
  modelValue?: string | number | (string | number)[] | undefined;
  placeholder?: string;
  multiple?: boolean;
  size?: BaseComponentProps["size"];
  variant?: "outlined" | "default" | "bordered" | "filled";
  label?: string;
  required?: boolean;
  error?: string;
  hint?: string;
  options?: (SelectOption | SelectGroup)[];
  filterable?: boolean;
  /** 允许创建临时选项：filterable 开启且搜索词无精确匹配时回车创建（对标 EP allow-create） */
  allowCreate?: boolean;
  remote?: boolean;
  /** 返回 Promise 时组件自动显示/清除加载态（settle 后按最新一次查询结算） */
  remoteMethod?: (query: string) => void | Promise<unknown>;
  clearable?: boolean;
  dropdownHeight?: number;
  virtualScroll?: boolean | null;
  /** Auto-enable virtual scroll when item count exceeds this value (default: 100) */
  virtualScrollThreshold?: number;
  /** Height in pixels of each option row (default: 36) */
  optionHeight?: number;
  /**
   * 控件（combobox）的可访问名，优先级高于可视 label / placeholder。
   *
   * 表单里若有多个选择器且都没传 label，读屏只会念出「组合框」，
   * 用户无法区分要选哪个字段 —— 此时必须显式传它。
   */
  ariaLabel?: string;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: undefined,
  placeholder: "",
  disabled: false,
  multiple: false,
  size: undefined,
  variant: "outlined",
  label: "",
  required: false,
  error: "",
  hint: "",
  options: () => [],
  filterable: false,
  allowCreate: false,
  remote: false,
  remoteMethod: undefined,
  clearable: false,
  dropdownHeight: 240,
  virtualScroll: null,
  virtualScrollThreshold: 100,
  optionHeight: 36,
  ariaLabel: "",
});
// 消费者可能显式传 null（接口未就绪时是常态）：withDefaults 只兜 undefined，
// 统一在这里归一，下游按非空类型读取。
const options = computed<(SelectOption | SelectGroup)[]>(() => {
  const list = props.options ?? [];
  // 数组项为 `null` 时，`displayItems` 的 `"options" in opt` 会抛
  // `Cannot use 'in' operator to search for 'options' in null` —— 下拉面板
  // （进而整个选择器）挂载即崩。无 null 项时保持原引用，避免多余的重渲染。
  return list.some((opt) => !opt) ? (list.filter(Boolean) as (SelectOption | SelectGroup)[]) : list;
});

const { t } = useI18nSafe();
const resolvedPlaceholder = computed(
  () => props.placeholder || t("select.placeholder", { label: "" }),
);

/** 本实例的唯一 id（Vue 3.5 useId），用于把可视 label 绑到控件上 */
const uid = useId();

const formItemContext = inject<FormItemContext | null>(YD_FORM_ITEM_KEY, null);

/**
 * 可视 label 与控件的关联 id（`label[for]` ↔ 控件 `id`）。
 * 在 `YdFormItem` 内优先用表单下发的 id —— 否则 `label for` 指向的是
 * `YdFormItem` 自己的 `<label>` 所需的目标，两边 id 各自生成，关联断裂。
 */
const controlId = computed(() => formItemContext?.inputId ?? `yd-select-control-${uid}`);

/** 校验错误态（aria-invalid / aria-describedby），由 FormItem 下发 */
const errorAriaAttrs = computed(() => formItemContext?.errorAriaAttrs?.value ?? {});

/**
 * 选项 id 前缀。
 * ⚠️ 必须带实例 uid：裸 `yd-select-option-${index}` 在同页两个 YdSelect 间**重复**
 * （每个实例的 `__flatIndex` 都从 0 起），而 `aria-activedescendant` 指向重复 id 时
 * 读屏会播报另一实例的选项或干脆不播报 —— 完全静默的无障碍失效。
 */
const optionIdPrefix = computed(() => `yd-select-option-${uid}`);
const optionDomId = (flatIndex: number) => `${optionIdPrefix.value}-${flatIndex}`;

/**
 * 控件可访问名。
 *
 * ⚠️ 之前写的是 `t('select.placeholder', { label: '' })`，会渲染成「请选择」——
 * 读屏念出来的和视觉提示一模一样，却完全没说「选什么」，等于没名字。
 * 正确的优先级是：显式 ariaLabel > 可视 label > placeholder > 通用兜底。
 */
const accessibleLabel = computed(() => {
  // 外层 FormItem 已有 <label>：`aria-label` 优先级高于 label 关联，会把字段名盖掉
  if (formItemContext?.labelId) return undefined;
  return (
    props.ariaLabel || props.label || props.placeholder || t("select.placeholder", { label: "" })
  );
});

interface Emits {
  (e: "update:modelValue", value: string | number | (string | number)[] | undefined): void;
  (e: "change", value: string | number | (string | number)[] | undefined): void;
  (e: "create", value: string): void;
  (e: "focus", event: FocusEvent): void;
  (e: "blur", event: FocusEvent): void;
  (e: "search", query: string): void;
}

const emit = defineEmits<Emits>();

const selectRef = ref<HTMLElement>();
const dropdownRef = ref<HTMLElement>();
const formContext = inject<FormContext | null>(YD_FORM_KEY, null);
// —— 消费 Form disabled ——
const isDisabled = computed(() => props.disabled || formContext?.disabled?.value || false);
const { size: configSize } = useConfig();
const resolvedSize = computed(() => props.size ?? formContext?.size?.value ?? configSize.value);
const dropdown = useDropdown({
  targetRef: selectRef,
  disabled: isDisabled,
});
const visible = dropdown.visible;
// 下拉是独立的一层：宿主弹窗内的下拉打开时，Escape 应只关下拉（五审 H）
const escapeLayer = useEscapeLayer(() => visible.value);
const searchText = ref("");
const loading = ref(false);
const focusedIndex = ref(-1); // For keyboard navigation

/** 下拉走 Teleport，焦点进入选项后触发器收不到 keydown —— document 级兜底 */
useDismissOnEscape(
  () => visible.value,
  (event) => {
    event.preventDefault();
    visible.value = false;
    focusedIndex.value = -1;
  },
  escapeLayer.isTopmost,
);

// Reset loading state when dropdown closes
watch(visible, (val) => {
  if (val) {
    // Reset scroll position when dropdown opens
    scrollTop.value = 0;
    nextTick(() => {
      if (scrollContainerRef.value) scrollContainerRef.value.scrollTop = 0;
    });
  }
  if (!val) loading.value = false;
});

// Dropdown position — auto-updates on scroll/resize (composable handles lifecycle)
const { style: dropdownStyle, updatePosition: updateDropdownPosition } = useDropdownPosition({
  targetRef: selectRef,
  visibleRef: visible,
  offset: 4,
});

const wrapperClasses = computed(() => {
  const resolvedVariant = props.variant === "default" ? "outlined" : props.variant;
  return cn(
    "yd-select-wrapper",
    `yd-select-wrapper--${resolvedSize.value}`,
    `yd-select-wrapper--${resolvedVariant}`,
    isDisabled.value && "yd-select-wrapper--disabled",
    props.error && "yd-select-wrapper--error",
  );
});

// ── Virtual scroll state ──
const scrollContainerRef = ref<HTMLElement>();
const scrollTop = ref(0);
const OVERSCAN = 5;

// 虚拟滚动的数值 prop 归一。实测（300 选项 + `virtualScroll`）：`optionHeight=0` / `NaN` / `null`
// 让**下拉渲染 0 个选项**（整片空白、零报错）；`-20` 反向渲染 298/300；`dropdownHeight=NaN`
// 还会把 `NaN` 写进内联样式；`virtualScrollThreshold=NaN` 让自动虚拟**静默不启用**（渲染全量）。
// ⚠️ 先判 `typeof`：`Number(null)` / `Number("")` 都是 **0**。
const safeOptionHeight = computed(() => {
  const v = props.optionHeight;
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 36;
});
const safeDropdownHeight = computed(() => {
  const v = props.dropdownHeight;
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 240;
});
const safeVirtualScrollThreshold = computed(() => {
  const v = props.virtualScrollThreshold;
  return typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 100;
});

/** Whether virtual scrolling is active (auto or manual) */
const shouldUseVirtualScroll = computed(() => {
  if (props.virtualScroll != null) return props.virtualScroll;
  return displayItems.value.length > safeVirtualScrollThreshold.value;
});

/** Start index of visible slice in displayItems */
const startIndex = computed(() => {
  if (!shouldUseVirtualScroll.value) return 0;
  return Math.max(0, Math.floor(scrollTop.value / safeOptionHeight.value) - OVERSCAN);
});

/** End index (exclusive) of visible slice in displayItems */
const endIndex = computed(() => {
  if (!shouldUseVirtualScroll.value) return displayItems.value.length;
  const visibleCount = Math.ceil(safeDropdownHeight.value / safeOptionHeight.value);
  return Math.min(displayItems.value.length, startIndex.value + visibleCount + 2 * OVERSCAN);
});

const topSpacerHeight = computed(() => startIndex.value * safeOptionHeight.value);
const bottomSpacerHeight = computed(() =>
  Math.max(0, (displayItems.value.length - endIndex.value) * safeOptionHeight.value),
);

function handleScroll(e: Event) {
  scrollTop.value = (e.target as HTMLElement).scrollTop;
}

const displayPlaceholder = computed(() => {
  if (props.multiple)
    return selectedLabels.value.length > 0
      ? selectedLabels.value.join(", ")
      : resolvedPlaceholder.value;
  return selectedLabel.value || resolvedPlaceholder.value;
});

// Cached flattened options (avoids repeated iteration over grouped options)
const allFlatOptions = computed(() => {
  const result: SelectOption[] = [];
  for (const opt of options.value) {
    if ("options" in opt) result.push(...opt.options);
    else result.push(opt);
  }
  return result;
});

// value -> label 索引，避免多选时每个选中项都对全量选项线性查找（O(m×n) → O(m)）
const labelByValue = computed(() => {
  const map = new Map<string, string>();
  for (const o of allFlatOptions.value) map.set(String(o.value), o.label ?? String(o.value));
  return map;
});

const selectedLabel = computed(() => {
  if (props.multiple) return "";
  return labelByValue.value.get(String(props.modelValue)) ?? "";
});

const selectedLabels = computed(() => {
  if (!props.multiple || !Array.isArray(props.modelValue)) return [];
  const map = labelByValue.value;
  return props.modelValue.map((v) => map.get(String(v)) ?? String(v));
});

const filteredOptions = computed(() => {
  if (props.remote) return options.value;
  if (!searchText.value) return options.value;
  const query = searchText.value.toLowerCase();
  return filterOptions(options.value, query);
});

const visibleOptions = computed(() => {
  if (!props.filterable && !props.remote) return options.value;
  return filteredOptions.value;
});

function filterOptions(
  options: (SelectOption | SelectGroup)[],
  query: string,
): (SelectOption | SelectGroup)[] {
  // `label` 在类型上是必填 string，但 JS 消费者与后端回填的数据常常缺字段；
  // 裸 `.toLowerCase()` 抛 TypeError（Vue 吞进 errorHandler，表现为整块下拉空白）。
  // 与同文件 `labelByValue` 的 `o.label ?? String(o.value)` 保持同一口径。
  return options
    .map((opt) => {
      if ("options" in opt) {
        const filtered = opt.options.filter((o) =>
          String(o.label ?? o.value)
            .toLowerCase()
            .includes(query),
        );
        return filtered.length ? { label: opt.label, options: filtered } : null;
      }
      return String(opt.label ?? opt.value)
        .toLowerCase()
        .includes(query)
        ? opt
        : null;
    })
    .filter(Boolean) as (SelectOption | SelectGroup)[];
}

/** Normalized display item — either a group separator or a selectable option */
interface DisplayGroup {
  __isGroup: true;
  label: string;
}
type DisplayItem = DisplayGroup | SelectOption;

/** Normalize visible options into a flat display list with group markers */
const displayItems = computed<DisplayItem[]>(() => {
  const items: DisplayItem[] = [];
  for (const opt of visibleOptions.value) {
    if ("options" in opt) {
      items.push({ __isGroup: true, label: opt.label });
      items.push(...opt.options);
    } else {
      items.push(opt);
    }
  }
  return items;
});

/**
 * 当前高亮项对应的 option id（`aria-activedescendant` 的值）。
 *
 * ⚠️ 必须与选项列表的 `v-if="visible"` 同源：下拉关闭时选项节点已卸载，
 * 若仍挂着引用就是悬空 idref，读屏会跳向一个空目标。
 * `focusedIndex` 只在 Escape / Tab 两条路径被清零，`handleSelect` /
 * `handleBlur` / 点击外部 / `close()` 都会保留旧值 —— 不能只靠它判断。
 */
const activeDescendantId = computed<string | undefined>(() => {
  if (!visible.value || focusedIndex.value < 0) return undefined;
  const item = displayItems.value[focusedIndex.value];
  if (!item || "__isGroup" in item) return undefined;
  return optionDomId(focusedIndex.value);
});

/**
 * 选项列表的 DOM id（`aria-controls` 的目标）。
 *
 * ⚠️ `listboxOpen` 必须与 listbox 的渲染条件同源：加载中与空结果时面板渲染的是
 * `.yd-select__loading` / `.yd-select__empty`，`role="listbox"` 节点不存在 ——
 * 此时仍绑 `aria-controls` 就是悬空 idref（与 `activeDescendantId` 同一个坑）。
 * 同族 `auto-complete` 的 `listboxOpen` 正是这个口径。
 */
const listboxId = computed(() => `yd-select-listbox-${uid}`);
const listboxOpen = computed(
  () => visible.value && !loading.value && filteredOptions.value.length > 0,
);

/** Items to actually render — includes __flatIndex for virtual scroll positioning */
const renderedItems = computed(() => {
  if (!shouldUseVirtualScroll.value) {
    return displayItems.value.map((item, idx) => ({ ...item, __flatIndex: idx }));
  }
  return displayItems.value.slice(startIndex.value, endIndex.value).map((item, idx) => ({
    ...item,
    __flatIndex: startIndex.value + idx,
  }));
});

// Reset focusedIndex and scroll when display items change (e.g. search query)
watch(displayItems, () => {
  focusedIndex.value = -1;
  scrollTop.value = 0;
  if (scrollContainerRef.value) scrollContainerRef.value.scrollTop = 0;
});

/**
 * 把键盘游标朝 `step` 方向移动一格，跳过组标题与 `disabled` 选项。
 *
 * ⚠️ 此前只跳 `__isGroup`，`disabled` 项照样成为落点 —— `aria-activedescendant`
 * 指向它、读屏念得出，但 `handleSelect` 首行 `if (option.disabled) return` 静默
 * 拒绝，Enter 毫无反馈。同族 `tree-select._moveFocus` / `mention` 早就是「跳过
 * disabled」，这里是唯一漏掉的一处。
 */
function moveFocus(step: 1 | -1) {
  const items = displayItems.value;
  for (let next = focusedIndex.value + step; next >= 0 && next < items.length; next += step) {
    const item = items[next];
    if (item && !("__isGroup" in item) && !item.disabled) {
      focusedIndex.value = next;
      nextTick(() => scrollToIndex(next));
      return;
    }
  }
}

// Keyboard navigation — operates on displayItems indices (skips group headers & disabled)
function handleKeydown(e: KeyboardEvent) {
  if (isDisabled.value) return;
  // 输入法组合期间的回车/空格属于候选词确认，不能当选择指令；
  // isComposing 是标准判定，keyCode 229 兜底于部分旧版 IME/Safari。
  if (e.isComposing || e.keyCode === 229) return;

  const items = displayItems.value;
  if (!items.length) {
    // allowCreate：下拉为空但搜索词非空时，回车创建新选项
    if (props.allowCreate && props.filterable && e.key === "Enter" && searchText.value.trim()) {
      createOption();
    }
    return;
  }

  switch (e.key) {
    case "ArrowDown":
      e.preventDefault();
      if (!visible.value) {
        openFromKeyboard();
      } else {
        moveFocus(1);
      }
      break;
    case "ArrowUp":
      e.preventDefault();
      if (!visible.value) {
        openFromKeyboard();
      } else {
        moveFocus(-1);
      }
      break;
    case "Enter":
      e.preventDefault();
      if (focusedIndex.value >= 0 && focusedIndex.value < items.length) {
        const item = items[focusedIndex.value];
        if (item && !("__isGroup" in item)) handleSelect(item);
      } else if (props.allowCreate && searchText.value.trim() && !hasExactMatch()) {
        createOption();
      } else if (!props.filterable && !props.remote) {
        toggleDropdown();
      }
      break;
    case " ":
      // 非过滤模式：空格开合下拉（过滤模式的空格属于输入内容，不拦）
      if (!props.filterable && !props.remote) {
        e.preventDefault();
        toggleDropdown();
      }
      break;
    case "Escape":
      // 内嵌在 Modal 等弹层里时，只有本层是栈顶才消费这次按键
      if (!escapeLayer.claim(e)) break;
      e.preventDefault();
      visible.value = false;
      focusedIndex.value = -1;
      break;
    case "Tab":
      visible.value = false;
      focusedIndex.value = -1;
      break;
  }
}

/** 键盘路径打开下拉：与 toggleDropdown 相同的定位/聚焦副作用 */
function openFromKeyboard() {
  visible.value = true;
  searchText.value = "";
  nextTick(() => {
    updateDropdownPosition();
    selectRef.value?.querySelector("input")?.focus();
  });
}

/**
 * Scroll the list so that the item at `index` is visible.
 *
 * 两条分支必须都滚：虚拟模式按 `optionHeight` 估算位置（元素可能尚未渲染），
 * 非虚拟模式读真实 DOM（默认阈值 100 项以下走这条）。此前非虚拟模式直接
 * `return` —— 30 项的下拉连按 20 次 ArrowDown，`focusedIndex` 走到 19、高亮正确，
 * 但 `scrollTop` 恒 0，用户完全看不到焦点在哪。
 */
function scrollToIndex(index: number) {
  const container = scrollContainerRef.value;
  if (!container) return;

  if (!shouldUseVirtualScroll.value) {
    const target = container.querySelector<HTMLElement>(`#${CSS.escape(optionDomId(index))}`);
    if (!target) return;
    const itemTop = target.offsetTop;
    const itemBottom = itemTop + target.offsetHeight;
    if (itemTop < container.scrollTop) {
      container.scrollTop = itemTop;
    } else if (itemBottom > container.scrollTop + container.clientHeight) {
      container.scrollTop = itemBottom - container.clientHeight;
    }
    return;
  }

  const itemTop = index * safeOptionHeight.value;
  const itemBottom = itemTop + safeOptionHeight.value;
  if (itemTop < container.scrollTop) {
    container.scrollTop = itemTop;
  } else if (itemBottom > container.scrollTop + container.clientHeight) {
    container.scrollTop = itemBottom - container.clientHeight;
  }
}

const selectedKeySet = computed(() => {
  if (props.multiple && Array.isArray(props.modelValue)) {
    return new Set(props.modelValue);
  }
  return null;
});

function isSelected(value: string | number): boolean {
  return selectedKeySet.value ? selectedKeySet.value.has(value) : props.modelValue === value;
}

/** 搜索词是否精确命中某个选项 */
function hasExactMatch(): boolean {
  const q = searchText.value.trim();
  return (options.value as SelectOption[]).some(
    (o) => !("__isGroup" in o) && String(o.value) === q,
  );
}

/** allowCreate：把当前搜索词作为新值提交 */
function createOption() {
  const value = searchText.value.trim();
  if (props.multiple) {
    const current = Array.isArray(props.modelValue) ? [...props.modelValue] : [];
    if (!current.includes(value)) current.push(value);
    emit("update:modelValue", current);
    emit("change", current);
  } else {
    emit("update:modelValue", value);
    emit("change", value);
    visible.value = false;
  }
  emit("create", value);
  searchText.value = "";
  focusedIndex.value = -1;
}

function handleSelect(option: SelectOption) {
  if (option.disabled) return;
  if (props.multiple) {
    const current = Array.isArray(props.modelValue) ? [...props.modelValue] : [];
    const idx = current.indexOf(option.value);
    if (idx > -1) current.splice(idx, 1);
    else current.push(option.value);
    emit("update:modelValue", current);
    emit("change", current);
  } else {
    emit("update:modelValue", option.value);
    emit("change", option.value);
    visible.value = false;
    searchText.value = "";
  }
}

function handleClear() {
  if (props.multiple) {
    emit("update:modelValue", []);
    emit("change", []);
  } else {
    emit("update:modelValue", undefined);
    emit("change", undefined);
  }
  searchText.value = "";
}

function toggleDropdown() {
  dropdown.toggle();
  if (visible.value) {
    searchText.value = "";
    nextTick(() => {
      updateDropdownPosition();
      selectRef.value?.querySelector("input")?.focus();
    });
  }
}

// Debounced search - reduces remote calls and filtering overhead
const debouncedRemoteSearch = debounce((query: string, ticket: number) => {
  if (props.remoteMethod) {
    const result = props.remoteMethod(query);
    // remoteMethod 返回 Promise 时自动接管 loading；同步用法由消费者自行控制
    if (result && typeof result.finally === "function") {
      loading.value = true;
      // finally 语义：settle（含拒绝）都清 loading；拒绝本身由消费者的 remoteMethod 处理
      result
        .catch(() => {})
        .finally(() => {
          // 过期请求 settle 不许把新请求的 loading 关掉
          if (ticket === queryTicket) loading.value = false;
        });
    }
  }
}, 150);

/** 搜索序列号：只有最新一次查询的 settle 才能清 loading */
let queryTicket = 0;

onUnmounted(() => {
  debouncedRemoteSearch.cancel();
});

function handleSearch(event: Event) {
  const query = (event.target as HTMLInputElement).value;
  searchText.value = query;
  emit("search", query);
  if (props.remote) {
    queryTicket++;
    debouncedRemoteSearch(query, queryTicket);
  }
  if (!visible.value) visible.value = true;
}

function handleFocus(event: FocusEvent) {
  emit("focus", event);
}
function handleBlur(event: FocusEvent) {
  // In multiple mode, don't close on blur - let handleClickOutside handle it
  if (props.multiple) return;

  const relatedTarget = event.relatedTarget as Node | null;

  // 焦点移动到下拉框内部（如选项、空白区域），不关闭
  if (relatedTarget && dropdownRef.value && dropdownRef.value.contains(relatedTarget)) {
    return;
  }

  visible.value = false;
  emit("blur", event);
}

defineExpose({
  focus: () => {
    const input = selectRef.value?.querySelector("input");
    input?.focus();
  },
  blur: () => {
    const input = selectRef.value?.querySelector("input");
    input?.blur();
  },
  getValue: () => props.modelValue,
  getLabel: () => {
    if (props.multiple) return selectedLabels.value.join(", ");
    return selectedLabel.value;
  },
  open: () => {
    visible.value = true;
  },
  close: () => {
    visible.value = false;
  },
});
</script>
