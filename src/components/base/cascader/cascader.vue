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
  >
    <input
      :id="mergedId"
      :class="e('input')"
      :value="displayValue"
      :placeholder="placeholder || t('select.placeholder', { label: '' })"
      :disabled="isDisabled"
      :readonly="!filterable"
      role="combobox"
      :aria-expanded="visible"
      aria-haspopup="listbox"
      :aria-label="placeholder || t('select.placeholder', { label: '' })"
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
        :class="e('dropdown')"
        :style="dropdownStyle"
        @click.stop
        @mousedown="handleDropdownMouseDown"
        @mouseenter="cancelBlur"
        @mouseleave="cancelBlur"
      >
        <!-- Search results -->
        <div v-if="filterable && searchQuery" :class="e('search-results')">
          <div
            v-for="item in searchResults"
            :key="item.path.map((p) => p.value).join('-')"
            :class="[e('option'), { [e('option--active')]: isPathSelected(item.path) }]"
            role="option"
            :aria-selected="isPathSelected(item.path)"
            @click="handleSearchResultClick(item)"
          >
            <span v-for="(p, i) in item.path" :key="p.value">
              <span v-if="i > 0" :class="e('separator')"> / </span>
              <span
                :class="{
                  [e('highlight')]: p.label.toLowerCase().includes(searchQuery.toLowerCase()),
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
              v-for="(option, index) in props.options"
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
            <div v-if="activePath[level - 1]?.children?.length" :class="e('panel')">
              <div
                v-for="(option, childIndex) in activePath[level - 1]?.children ?? []"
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
import { computed, inject, onUnmounted, ref, useAttrs } from "vue";
import { cn } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
import { useDropdown } from "../../../composables/use-dropdown";
import { useDropdownPosition } from "../../../composables/use-dropdown-position";
import { useConfig } from "../../../composables/use-config";
import { t } from "../../../locales";
import type { ComponentSize } from "../../../types";
import type { FormContext } from "../../form/types";
import type { FormItemContext } from "../../../constants/injection-keys";
import { YD_FORM_KEY, YD_FORM_ITEM_KEY } from "../../../constants/injection-keys";
import YdEmpty from "../../data-display/empty/empty.vue";
const { e } = useNamespace("yd-cascader");

defineOptions({ name: "YdCascader" });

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
  size: "medium",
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
const { size: configSize } = useConfig();
const resolvedSize = computed(() => props.size ?? formContext?.size?.value ?? configSize.value);
const activePath = ref<CascaderOption[]>([]);
const searchQuery = ref("");
const searchResults = ref<{ path: CascaderOption[] }[]>([]);

// Use useDropdown composable for consistent click-outside behavior
const dropdown = useDropdown({
  targetRef: triggerRef,
  menuRef: dropdownRef,
  disabled: isDisabled,
});
const visible = dropdown.visible;

// Dropdown position (reused composable)
const { style: dropdownStyle } = useDropdownPosition({
  targetRef: triggerRef,
  visibleRef: visible,
  offset: 4,
});

// Keyboard navigation state
const focusDepth = ref(0); // 0=root panel, 1=first child panel, etc.
const focusIndex = ref(0); // index in current panel's options

function getCurrentOptions(): CascaderOption[] {
  if (focusDepth.value === 0) return props.options;
  return activePath.value[focusDepth.value - 1]?.children || [];
}

function handleKeydown(e: KeyboardEvent) {
  if (isDisabled.value) return;

  if (!visible.value) {
    if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
      e.preventDefault();
      visible.value = true;
      initActivePath();
      focusDepth.value = 0;
      focusIndex.value = 0;
    }
    return;
  }

  const options = getCurrentOptions();

  switch (e.key) {
    case "ArrowDown":
      e.preventDefault();
      if (options.length > 0) {
        focusIndex.value = (focusIndex.value + 1) % options.length;
      }
      break;
    case "ArrowUp":
      e.preventDefault();
      if (options.length > 0) {
        focusIndex.value = (focusIndex.value - 1 + options.length) % options.length;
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

function initActivePath() {
  if (!props.modelValue.length) {
    activePath.value = [];
    return;
  }
  const values = props.multiple
    ? (props.modelValue as string[][])[0] || []
    : (props.modelValue as string[]);
  const path: CascaderOption[] = [];
  let current = props.options;
  for (const val of values) {
    const found = current.find((o) => o.value === val);
    if (found) {
      path.push(found);
      current = found.children || [];
    } else break;
  }
  activePath.value = path;
}

initActivePath();

const displayValue = computed(() => {
  if (props.multiple) {
    const paths = props.modelValue as string[][];
    if (!paths.length) return props.placeholder;
    return t("cascader.selectedCount", { count: paths.length });
  }
  const path = props.modelValue as string[];
  if (!path.length) return props.placeholder;
  return (
    path
      .map((v) => {
        for (const p of activePath.value) {
          if (p.value === v) return p.label;
        }
        return v;
      })
      .join(" / ") || props.placeholder
  );
});

const hasValue = computed(() => {
  if (props.multiple) return (props.modelValue as string[][]).length > 0;
  return (props.modelValue as string[]).length > 0;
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
const allFlattenedPaths = computed(() => flattenOptions(props.options));

// 预小写化每条叶子路径标签，避免每次按键对每节点重复 toLowerCase
const searchableLabels = computed(() =>
  allFlattenedPaths.value.map(({ path }) => path.map((p) => String(p.label ?? "").toLowerCase())),
);

function handleSearch(event: Event) {
  const query = (event.target as HTMLInputElement).value;
  searchQuery.value = query;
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
  const paths = props.modelValue as string[][];
  const values = path.map((p) => String(p.value));
  return paths.some((p) => p.length === values.length && p.every((v, i) => v === values[i]));
}

function handleSearchResultClick(item: { path: CascaderOption[] }) {
  const values = item.path.map((p) => String(p.value));
  if (props.multiple) {
    const current = [...(props.modelValue as string[][])];
    const idx = current.findIndex(
      (p) => p.length === values.length && p.every((v, i) => v === values[i]),
    );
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
    }
    return;
  }
  // When not filterable, toggle on click
  dropdown.toggle();
  if (visible.value) {
    initActivePath();
    searchQuery.value = "";
    searchResults.value = [];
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
    const values = activePath.value.map((o) => String(o.value));
    if (props.multiple) {
      const current = [...(props.modelValue as string[][])];
      const idx = current.findIndex(
        (p) => p.length === values.length && p.every((v, i) => v === values[i]),
      );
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
