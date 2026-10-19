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
        :disabled="disabled"
        tabindex="0"
        role="combobox"
        :aria-expanded="visible"
        aria-haspopup="listbox"
        :aria-label="accessibleLabel"
        :aria-activedescendant="focusedIndex >= 0 ? `yd-select-option-${focusedIndex}` : undefined"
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
            :class="e('list')"
            role="listbox"
            :aria-multiselectable="multiple"
            :style="{ maxHeight: `${dropdownHeight}px` }"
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
                :id="`yd-select-option-${item.__flatIndex}`"
                role="option"
                :aria-selected="isSelected(item.value)"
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
import { cn, debounce } from "../../../utils";
import YdEmpty from "../../data-display/empty/empty.vue";
import YdIcon from "../../base/icon/icon.vue";
import type { BaseComponentProps } from "../../../types";
import type { FormContext } from "../../form/types";
import { useNamespace } from "../../../composables/use-namespace";
import { useDropdown } from "../../../composables/use-dropdown";
import { useConfig } from "../../../composables/use-config";
import { YD_FORM_KEY } from "../../../constants/injection-keys";
const { e } = useNamespace("yd-select");

defineOptions({ name: "YdSelect", inheritAttrs: false });

interface SelectOption {
  label: string;
  value: string | number;
  disabled?: boolean;
}
interface SelectGroup {
  label: string;
  options: SelectOption[];
}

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
  remoteMethod?: (query: string) => void;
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
  size: "medium",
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

const { t } = useI18nSafe();
const resolvedPlaceholder = computed(
  () => props.placeholder || t("select.placeholder", { label: "" }),
);

/** 本实例的唯一 id（Vue 3.5 useId），用于把可视 label 绑到控件上 */
const uid = useId();

/** 可视 label 与控件的关联 id（`label[for]` ↔ 控件 `id`） */
const controlId = computed(() => `yd-select-control-${uid}`);

/**
 * 控件可访问名。
 *
 * ⚠️ 之前写的是 `t('select.placeholder', { label: '' })`，会渲染成「请选择」——
 * 读屏念出来的和视觉提示一模一样，却完全没说「选什么」，等于没名字。
 * 正确的优先级是：显式 ariaLabel > 可视 label > placeholder > 通用兜底。
 */
const accessibleLabel = computed(
  () =>
    props.ariaLabel || props.label || props.placeholder || t("select.placeholder", { label: "" }),
);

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
const { size: configSize } = useConfig();
const resolvedSize = computed(() => props.size ?? formContext?.size?.value ?? configSize.value);
const dropdown = useDropdown({
  targetRef: selectRef,
  disabled: computed(() => props.disabled),
});
const visible = dropdown.visible;
const searchText = ref("");
const loading = ref(false);
const focusedIndex = ref(-1); // For keyboard navigation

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
    props.disabled && "yd-select-wrapper--disabled",
    props.error && "yd-select-wrapper--error",
  );
});

// ── Virtual scroll state ──
const scrollContainerRef = ref<HTMLElement>();
const scrollTop = ref(0);
const OVERSCAN = 5;

/** Whether virtual scrolling is active (auto or manual) */
const shouldUseVirtualScroll = computed(() => {
  if (props.virtualScroll != null) return props.virtualScroll;
  return displayItems.value.length > props.virtualScrollThreshold;
});

/** Start index of visible slice in displayItems */
const startIndex = computed(() => {
  if (!shouldUseVirtualScroll.value) return 0;
  return Math.max(0, Math.floor(scrollTop.value / props.optionHeight) - OVERSCAN);
});

/** End index (exclusive) of visible slice in displayItems */
const endIndex = computed(() => {
  if (!shouldUseVirtualScroll.value) return displayItems.value.length;
  const visibleCount = Math.ceil(props.dropdownHeight / props.optionHeight);
  return Math.min(displayItems.value.length, startIndex.value + visibleCount + 2 * OVERSCAN);
});

const topSpacerHeight = computed(() => startIndex.value * props.optionHeight);
const bottomSpacerHeight = computed(() =>
  Math.max(0, (displayItems.value.length - endIndex.value) * props.optionHeight),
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
  for (const opt of props.options) {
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
  if (props.remote) return props.options;
  if (!searchText.value) return props.options;
  const query = searchText.value.toLowerCase();
  return filterOptions(props.options, query);
});

const visibleOptions = computed(() => {
  if (!props.filterable && !props.remote) return props.options;
  return filteredOptions.value;
});

function filterOptions(
  options: (SelectOption | SelectGroup)[],
  query: string,
): (SelectOption | SelectGroup)[] {
  return options
    .map((opt) => {
      if ("options" in opt) {
        const filtered = opt.options.filter((o) => o.label.toLowerCase().includes(query));
        return filtered.length ? { label: opt.label, options: filtered } : null;
      }
      return opt.label.toLowerCase().includes(query) ? opt : null;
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

// Keyboard navigation — operates on displayItems indices (skips group headers)
function handleKeydown(e: KeyboardEvent) {
  if (props.disabled) return;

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
        visible.value = true;
      } else {
        let next = focusedIndex.value + 1;
        // Skip group headers
        while (next < items.length) {
          const item = items[next];
          if (!item || !("__isGroup" in item)) break;
          next++;
        }
        if (next < items.length) {
          focusedIndex.value = next;
          scrollToIndex(next);
        }
      }
      break;
    case "ArrowUp":
      e.preventDefault();
      if (!visible.value) {
        visible.value = true;
      } else {
        let prev = focusedIndex.value - 1;
        // Skip group headers
        while (prev >= 0) {
          const item = items[prev];
          if (!item || !("__isGroup" in item)) break;
          prev--;
        }
        if (prev >= 0) {
          focusedIndex.value = prev;
          scrollToIndex(prev);
        }
      }
      break;
    case "Enter":
      e.preventDefault();
      if (focusedIndex.value >= 0 && focusedIndex.value < items.length) {
        const item = items[focusedIndex.value];
        if (item && !("__isGroup" in item)) handleSelect(item);
      } else if (props.allowCreate && searchText.value.trim() && !hasExactMatch()) {
        createOption();
      }
      break;
    case "Escape":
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

/** Scroll the virtual list so that the item at `index` is visible */
function scrollToIndex(index: number) {
  if (!shouldUseVirtualScroll.value || !scrollContainerRef.value) return;
  const itemTop = index * props.optionHeight;
  const itemBottom = itemTop + props.optionHeight;
  const container = scrollContainerRef.value;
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
  return (props.options as SelectOption[]).some(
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
const debouncedRemoteSearch = debounce((query: string) => {
  if (props.remoteMethod) {
    props.remoteMethod(query);
  }
}, 150);

onUnmounted(() => {
  debouncedRemoteSearch.cancel();
});

function handleSearch(event: Event) {
  const query = (event.target as HTMLInputElement).value;
  searchText.value = query;
  emit("search", query);
  debouncedRemoteSearch(query);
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
  getLabel: () => selectedLabel.value,
  open: () => {
    visible.value = true;
  },
  close: () => {
    visible.value = false;
  },
});
</script>
