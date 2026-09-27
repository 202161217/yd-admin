<template>
  <div ref="selectRef" :class="wrapperClasses" @click="toggleDropdown">
    <div v-if="label" :class="e('label')">
      <label>{{ label }}</label>
      <span v-if="required" :class="e('required')">*</span>
    </div>

    <div :class="e('control')">
      <input
        v-if="filterable"
        :class="e('input')"
        :value="searchText"
        :placeholder="displayPlaceholder"
        :disabled="disabled"
        tabindex="0"
        role="combobox"
        :aria-expanded="visible"
        aria-haspopup="tree"
        :aria-label="t('treeSelect.ariaLabel')"
        @input="handleSearch"
        @focus="handleFocus"
        @blur="handleBlur"
        @keydown.stop="handleKeydown"
      />
      <div
        v-else
        :class="[e('display'), { [e('display--placeholder')]: !selectedTitle }]"
        role="combobox"
        tabindex="0"
        :aria-expanded="visible"
        aria-haspopup="tree"
      >
        {{ selectedTitle || placeholder }}
      </div>
      <span
        v-if="clearable && hasValue && !disabled"
        :class="e('clear')"
        role="button"
        :aria-label="t('treeSelect.clear')"
        @click.stop="handleClear"
      >
        <YdIcon name="close" :size="14" />
      </span>
      <span :class="e('arrow')">
        <YdIcon name="chevronDown" :size="12" />
      </span>
    </div>

    <div v-if="error || hint" :class="[e('message'), { [e('message--error')]: error }]">
      {{ error || hint }}
    </div>

    <!-- Dropdown -->
    <Teleport to="body">
      <Transition name="yd-tree-select-dropdown">
        <div
          ref="dropdownRef"
          v-if="visible"
          :class="e('dropdown')"
          :style="dropdownStyle"
          @click.stop
        >
          <!-- Virtual scroll wrapper -->
          <div
            v-if="virtualScroll"
            :class="e('virtual-wrapper')"
            :style="{ height: virtualHeight }"
          >
            <div
              :class="e('tree-container')"
              role="tree"
              :style="{ height: `${totalHeight}px` }"
              @scroll="handleScroll"
            >
              <template v-for="(node, index) in visibleNodes" :key="node.key">
                <div
                  :class="nodeClasses(node, index)"
                  role="treeitem"
                  :tabindex="node.disabled ? -1 : 0"
                  :aria-expanded="hasChildren(node) ? expandedKeySet.has(node.key) : undefined"
                  :style="{
                    position: 'absolute',
                    top: `${(startIndex + index) * rowHeight}px`,
                    height: `${rowHeight}px`,
                    paddingLeft: `${(node.level ?? 0) * 20 + 8}px`,
                  }"
                  @click.stop="handleNodeClick(node)"
                >
                  <span
                    v-if="hasChildren(node)"
                    :class="e('node-toggle')"
                    @click.stop="handleToggle(node)"
                  >
                    <YdIcon
                      :name="expandedKeySet.has(node.key) ? 'tree-collapse' : 'tree-expand'"
                      :size="14"
                    />
                  </span>
                  <span v-else :class="e('node-leaf')">
                    <YdIcon name="tree-leaf" :size="12" />
                  </span>
                  <span
                    v-if="checkable"
                    :class="e('node-checkbox')"
                    @click.stop="handleCheck(node)"
                  >
                    <input
                      type="checkbox"
                      :checked="checkedKeySet.has(node.key)"
                      :indeterminate="indeterminateKeySet.has(node.key)"
                      :disabled="node.disabled"
                      :aria-label="`Select ${node.title}`"
                    />
                  </span>
                  <span :class="e('node-title')">{{ node.title }}</span>
                </div>
              </template>
            </div>
          </div>
          <!-- Normal mode -->
          <div v-else :class="e('tree-container')" role="tree">
            <div
              v-for="(node, index) in visibleNodes"
              :key="node.key"
              :class="nodeClasses(node, index)"
              role="treeitem"
              :tabindex="node.disabled ? -1 : 0"
              :aria-expanded="hasChildren(node) ? expandedKeySet.has(node.key) : undefined"
              :style="{ paddingLeft: `${(node.level ?? 0) * 20 + 8}px` }"
              @click.stop="handleNodeClick(node)"
            >
              <span
                v-if="hasChildren(node)"
                :class="e('node-toggle')"
                @click.stop="handleToggle(node)"
              >
                <YdIcon
                  :name="expandedKeySet.has(node.key) ? 'tree-collapse' : 'tree-expand'"
                  :size="14"
                />
              </span>
              <span v-else :class="e('node-leaf')">
                <YdIcon name="tree-leaf" :size="12" />
              </span>
              <span v-if="checkable" :class="e('node-checkbox')" @click.stop="handleCheck(node)">
                <input
                  type="checkbox"
                  :checked="checkedKeySet.has(node.key)"
                  :indeterminate="indeterminateKeySet.has(node.key)"
                  :disabled="node.disabled"
                  :aria-label="`Select ${node.title}`"
                />
              </span>
              <span :class="e('node-title')">{{ node.title }}</span>
            </div>
            <YdEmpty v-if="visibleNodes.length === 0" />
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, inject, nextTick, onUnmounted, ref, shallowRef, watch } from "vue";
import { cn, debounce } from "../../../utils";
import { buildNodeMap, buildParentMap } from "../../../utils/tree-utils";
import YdEmpty from "../../data-display/empty/empty.vue";
import type { ComponentSize } from "../../../types";
import type { FormContext } from "../../form/types";
import type { TreeNode } from "../../../composables/use-tree-data";
import { useNamespace } from "../../../composables/use-namespace";
import { useTreeData } from "../../../composables/use-tree-data";
import { useDropdownPosition } from "../../../composables/use-dropdown-position";
import { useConfig } from "../../../composables/use-config";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import { onEvent } from "../../../utils/event-registry";
import { YD_FORM_KEY } from "../../../constants/injection-keys";
import YdIcon from "../icon/icon.vue";
const { b, e, m } = useNamespace("yd-tree-select");
const { t } = useI18nSafe();

defineOptions({ name: "YdTreeSelect", inheritAttrs: false });

interface Props {
  modelValue?: string | number | string[] | number[];
  placeholder?: string;
  disabled?: boolean;
  multiple?: boolean;
  size?: ComponentSize;
  variant?: "outlined" | "default" | "bordered" | "filled";
  label?: string;
  required?: boolean;
  error?: string;
  hint?: string;
  treeData: TreeNode[];
  defaultExpandedKeys?: string[];
  defaultCheckedKeys?: string[];
  checkable?: boolean;
  filterable?: boolean;
  clearable?: boolean;
  dropdownHeight?: number;
  /** Enable virtual scroll for large trees */
  virtualScroll?: boolean;
  rowHeight?: number;
  overscan?: number;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: "",
  placeholder: "",
  disabled: false,
  multiple: false,
  size: "medium",
  variant: "outlined",
  label: "",
  required: false,
  error: "",
  hint: "",
  treeData: () => [],
  defaultExpandedKeys: () => [],
  defaultCheckedKeys: () => [],
  checkable: false,
  filterable: false,
  clearable: false,
  dropdownHeight: 240,
  virtualScroll: false,
  rowHeight: 32,
  overscan: 5,
});

interface Emits {
  (e: "update:modelValue", value: string | number | (string | number)[]): void;
  (e: "change", value: string | number | (string | number)[]): void;
  (e: "focus", event: FocusEvent): void;
  (e: "blur", event: FocusEvent): void;
  (e: "check", checkedKeys: string[]): void;
}

const emit = defineEmits<Emits>();

const selectRef = ref<HTMLElement>();
const dropdownRef = ref<HTMLElement>();
const visible = ref(false);
const searchText = ref("");
// Use shallowRef for key arrays — avoids deep reactivity overhead on large trees.
const expandedKeys = shallowRef<string[]>(props.defaultExpandedKeys);
const checkedKeys = shallowRef<string[]>([...props.defaultCheckedKeys]);
const indeterminateKeys = shallowRef<string[]>([]);
const focusedIndex = ref(-1); // For keyboard navigation

// Set-based lookups for O(1) performance
const expandedKeySet = computed(() => new Set(expandedKeys.value));
const checkedKeySet = computed(() => new Set(checkedKeys.value));
const indeterminateKeySet = computed(() => new Set(indeterminateKeys.value));

// Map-based lookups for O(1) node/parent access (replaces O(n) traversals)
const nodeMap = computed(() => buildNodeMap(props.treeData));
const parentMap = computed(() => buildParentMap(props.treeData));

// Reverse lookup: key → title for O(1) selectedTitles computation (avoids O(n) findNodeTitle per selected value)
const keyToTitleMap = computed(() => {
  const map = new Map<string, string>();
  for (const [key, node] of nodeMap.value) {
    map.set(key, node.title);
  }
  return map;
});

// Virtual scroll state
const scrollTop = ref(0);

// Tree data operations (flatten, filter, search)
const { flatNodes, filteredNodes, hasChildren } = useTreeData(
  computed(() => props.treeData),
  expandedKeys,
  searchText,
  computed(() => props.filterable),
);

// Keyboard navigation handler
function handleKeydown(e: KeyboardEvent) {
  if (props.disabled) return;

  const nodes = filteredNodes.value;
  if (!nodes.length) return;

  switch (e.key) {
    case "ArrowDown":
      e.preventDefault();
      focusedIndex.value = Math.min(focusedIndex.value + 1, nodes.length - 1);
      _scrollFocusedIntoView();
      break;
    case "ArrowUp":
      e.preventDefault();
      focusedIndex.value = Math.max(focusedIndex.value - 1, 0);
      _scrollFocusedIntoView();
      break;
    case "Enter":
      e.preventDefault();
      if (focusedIndex.value >= 0 && nodes[focusedIndex.value]) {
        handleNodeClick(nodes[focusedIndex.value]!);
      }
      break;
    case " ": {
      // Space: toggle check or select the focused node
      e.preventDefault();
      if (focusedIndex.value >= 0 && nodes[focusedIndex.value]) {
        const node = nodes[focusedIndex.value]!;
        if (props.checkable) {
          handleCheck(node);
        } else {
          handleNodeClick(node);
        }
      }
      break;
    }
    case "ArrowRight":
      e.preventDefault();
      if (focusedIndex.value >= 0 && nodes[focusedIndex.value]) {
        const node = nodes[focusedIndex.value]!;
        if (hasChildren(node) && !expandedKeySet.value.has(node.key)) {
          handleToggle(node);
        }
      }
      break;
    case "ArrowLeft":
      e.preventDefault();
      if (focusedIndex.value >= 0 && nodes[focusedIndex.value]) {
        const node = nodes[focusedIndex.value]!;
        if (expandedKeySet.value.has(node.key)) {
          handleToggle(node);
        }
      }
      break;
    case "Escape":
      e.preventDefault();
      visible.value = false;
      break;
    case "Tab":
      visible.value = false;
      break;
  }
}

/** Scroll the focused node into view (works for both virtual and normal mode) */
function _scrollFocusedIntoView() {
  if (focusedIndex.value < 0) return;
  nextTick(() => {
    const container = selectRef.value?.querySelector(".yd-tree-select__tree-container");
    if (!container) return;
    const el = container as HTMLElement;
    if (props.virtualScroll) {
      // Virtual mode: scroll by adjusting scrollTop to keep focused row visible
      const nodeTop = focusedIndex.value * props.rowHeight;
      const nodeBottom = nodeTop + props.rowHeight;
      if (nodeTop < el.scrollTop) {
        el.scrollTop = nodeTop;
      } else if (nodeBottom > el.scrollTop + props.dropdownHeight) {
        el.scrollTop = nodeBottom - props.dropdownHeight;
      }
    } else {
      // Normal mode: find the focused node DOM element and scroll into view
      const nodes = el.querySelectorAll(`.${e("node")}`);
      const focusedEl = nodes[focusedIndex.value] as HTMLElement | undefined;
      focusedEl?.scrollIntoView({ block: "nearest" });
    }
  });
}

// Dropdown position (reused composable)
const { style: dropdownStyle, updatePosition: updateDropdownPosition } = useDropdownPosition({
  targetRef: selectRef,
  visibleRef: visible,
  offset: 4,
  zIndex: "2000",
});

const totalHeight = computed(() => flatNodes.value.length * props.rowHeight);

const startIndex = computed(() => {
  if (!props.virtualScroll) return 0;
  return Math.max(0, Math.floor(scrollTop.value / props.rowHeight) - props.overscan);
});

const visibleCount = computed(() => {
  if (!props.virtualScroll) return flatNodes.value.length;
  return Math.ceil(props.dropdownHeight / props.rowHeight) + props.overscan * 2;
});

/**
 * Chunked rendering: progressively increase how many nodes are rendered
 * to avoid blocking the main thread on initial large dataset load.
 */
const CHUNK_SIZE = 80;
const chunkRenderLimit = ref(0);
let _chunkRafId: number | null = null;

const _requestIdleCallback =
  typeof requestIdleCallback !== "undefined"
    ? requestIdleCallback
    : (cb: IdleRequestCallback, opts?: IdleRequestOptions) =>
        setTimeout(() => {
          cb({ didTimeout: false, timeRemaining: () => 16 });
        }, opts?.timeout ?? 16) as unknown as number;

function _scheduleChunkRender() {
  if (_chunkRafId !== null) return;
  const total = flatNodes.value.length;
  if (chunkRenderLimit.value >= total) return;

  _chunkRafId = _requestIdleCallback(
    () => {
      _chunkRafId = null;
      const next = Math.min(chunkRenderLimit.value + CHUNK_SIZE, total);
      chunkRenderLimit.value = next;
      if (next < total) _scheduleChunkRender();
    },
    { timeout: 16 },
  );
}

// Initialize/reset chunk rendering when dropdown opens or data changes
watch(visible, (v) => {
  if (v) {
    chunkRenderLimit.value = Math.min(CHUNK_SIZE, flatNodes.value.length);
    _scheduleChunkRender();
  }
});

const _visibleNodesCache = {
  startIndex: -1,
  count: -1,
  nodesRef: null as TreeNode[] | null,
  result: null as TreeNode[] | null,
};
const visibleNodes = computed(() => {
  const nodes = searchText.value ? filteredNodes.value : flatNodes.value;
  if (!props.virtualScroll) {
    // Chunked rendering: only render up to chunkRenderLimit nodes
    const limit = chunkRenderLimit.value;
    return limit > 0 ? nodes.slice(0, limit) : nodes;
  }
  // Cache virtual slice result when startIndex, count, AND nodes reference are unchanged
  const si = startIndex.value;
  const cnt = visibleCount.value;
  if (
    _visibleNodesCache.startIndex === si &&
    _visibleNodesCache.count === cnt &&
    _visibleNodesCache.nodesRef === nodes &&
    _visibleNodesCache.result
  ) {
    return _visibleNodesCache.result;
  }
  const sliced = nodes.slice(si, si + cnt);
  _visibleNodesCache.startIndex = si;
  _visibleNodesCache.count = cnt;
  _visibleNodesCache.nodesRef = nodes;
  _visibleNodesCache.result = sliced;
  return sliced;
});

let scrollRafId: number | null = null;
function handleScroll(e: Event) {
  // Throttle scroll updates with requestAnimationFrame to avoid layout thrashing
  if (scrollRafId !== null) return;
  scrollRafId = requestAnimationFrame(() => {
    scrollRafId = null;
    const target = e.target as HTMLElement;
    scrollTop.value = target.scrollTop;
  });
}

const virtualHeight = computed(() => `${props.dropdownHeight}px`);

const formContext = inject<FormContext | null>(YD_FORM_KEY, null);
const { size: configSize } = useConfig();
const resolvedSize = computed(() => props.size ?? formContext?.size?.value ?? configSize.value);

// Wrapper classes
const wrapperClasses = computed(() => {
  const resolvedVariant = props.variant === "default" ? "outlined" : props.variant;
  return cn(
    b(),
    m(resolvedSize.value),
    m(resolvedVariant),
    props.disabled && m("disabled"),
    props.error && m("error"),
  );
});

// Display values
const selectedKeySet = computed(() => {
  if (props.multiple && Array.isArray(props.modelValue)) {
    return new Set<string | number>(props.modelValue);
  }
  return null;
});

const displayPlaceholder = computed(() => {
  const placeholder = props.placeholder || t("treeSelect.placeholder");
  if (props.multiple) {
    return selectedTitles.value.length > 0 ? selectedTitles.value.join(", ") : placeholder;
  }
  return selectedTitle.value || placeholder;
});

const hasValue = computed(() => {
  if (props.multiple) {
    return Array.isArray(props.modelValue) && props.modelValue.length > 0;
  }
  return props.modelValue !== "" && props.modelValue !== undefined;
});

const selectedTitle = computed(() => {
  if (props.multiple) return "";
  return keyToTitleMap.value.get(String(props.modelValue)) ?? "";
});

const selectedTitles = computed(() => {
  if (!props.multiple || !Array.isArray(props.modelValue)) return [];
  // O(m) via Map lookup instead of O(n×m) via findNodeTitle per value
  return props.modelValue.map((v) => keyToTitleMap.value.get(String(v)) ?? "");
});

function nodeClasses(node: TreeNode, index: number) {
  const isSelected = selectedKeySet.value
    ? selectedKeySet.value.has(node.key)
    : props.modelValue === node.key;
  return [
    e("node"),
    {
      [e("node--selected")]: isSelected,
      [e("node--focused")]: focusedIndex.value === index,
      [e("node--disabled")]: node.disabled,
    },
  ];
}

function handleNodeClick(node: TreeNode) {
  if (node.disabled) return;
  if (props.checkable) {
    handleCheck(node);
    return;
  }
  if (props.multiple) {
    const current: (string | number)[] = Array.isArray(props.modelValue)
      ? [...props.modelValue]
      : [];
    const idx = current.indexOf(node.key);
    if (idx > -1) current.splice(idx, 1);
    else current.push(node.key);
    emit("update:modelValue", current);
    emit("change", current);
  } else {
    emit("update:modelValue", node.key);
    emit("change", node.key);
    visible.value = false;
    searchText.value = "";
  }
}

function handleToggle(node: TreeNode) {
  const s = new Set(expandedKeys.value);
  if (s.has(node.key)) s.delete(node.key);
  else s.add(node.key);
  expandedKeys.value = Array.from(s);
}

function handleCheck(node: TreeNode) {
  if (node.disabled) return;

  // Single Set pair for all mutations — child descendants + parent chain
  const newChecked = new Set<string>(checkedKeys.value);
  const newIndeterminate = new Set<string>(indeterminateKeys.value);
  const isChecked = newChecked.has(node.key);

  if (isChecked) {
    newChecked.delete(node.key);
    _mutateDescendants(node, newChecked, newIndeterminate, false);
  } else {
    newChecked.add(node.key);
    _mutateDescendants(node, newChecked, newIndeterminate, true);
  }

  // Walk parents and mutate the SAME Sets (no second Set/Array creation)
  _updateParentCheckMutated(node.key, newChecked, newIndeterminate);

  // Single assignment per reactive trigger
  checkedKeys.value = Array.from(newChecked);
  indeterminateKeys.value = Array.from(newIndeterminate);

  emit("update:modelValue", props.multiple ? [...checkedKeys.value] : checkedKeys.value[0] || "");
  emit("change", props.multiple ? [...checkedKeys.value] : checkedKeys.value[0] || "");
  emit("check", [...checkedKeys.value]);
}

/**
 * Mutate checked + indeterminate Sets in-place for all descendants of a node.
 * Avoids building an intermediate key array — directly mutates the Sets during traversal.
 */
function _mutateDescendants(
  node: TreeNode,
  newChecked: Set<string>,
  newIndeterminate: Set<string>,
  add: boolean,
): void {
  const stack: TreeNode[] = node.children ? [...node.children] : [];
  while (stack.length > 0) {
    const current = stack.pop()!;
    if (add) {
      newChecked.add(current.key);
      newIndeterminate.delete(current.key);
    } else {
      newChecked.delete(current.key);
      newIndeterminate.delete(current.key);
    }
    if (current.children && current.children.length > 0) {
      for (let i = current.children.length - 1; i >= 0; i--) {
        stack.push(current.children[i]!);
      }
    }
  }
}

/**
 * Walk up parent chain and update check states on the same Sets.
 * Mutates newChecked/newIndeterminate in-place (no new Set/Array creation).
 */
function _updateParentCheckMutated(
  key: string,
  newChecked: Set<string>,
  newIndeterminate: Set<string>,
): void {
  const map = parentMap.value;
  const nm = nodeMap.value;
  let currentKey: string | null = key;

  while (currentKey) {
    const parentKey = map.get(currentKey);
    if (!parentKey) break;
    const parent = nm.get(parentKey);
    if (!parent?.children) break;

    const allChecked = parent.children.every((c) => newChecked.has(c.key));
    const someChecked = parent.children.some(
      (c) => newChecked.has(c.key) || newIndeterminate.has(c.key),
    );

    if (allChecked) {
      newChecked.add(parentKey);
      newIndeterminate.delete(parentKey);
    } else if (someChecked) {
      newChecked.delete(parentKey);
      newIndeterminate.add(parentKey);
    } else {
      newChecked.delete(parentKey);
      newIndeterminate.delete(parentKey);
    }
    currentKey = parentKey;
  }
}

function handleClear() {
  if (props.multiple) {
    emit("update:modelValue", []);
    emit("change", []);
  } else {
    emit("update:modelValue", "");
    emit("change", "");
  }
  checkedKeys.value = [];
  indeterminateKeys.value = [];
  searchText.value = "";
}

function toggleDropdown() {
  if (props.disabled) return;
  visible.value = !visible.value;
  if (visible.value) {
    searchText.value = "";
    // Expand root nodes only in single mode on first open
    if (!props.multiple && expandedKeys.value.length === 0) {
      // Root nodes = all nodes minus those that appear as children in parentMap
      const rootKeys: string[] = [];
      for (const key of nodeMap.value.keys()) {
        if (!parentMap.value.has(key)) {
          rootKeys.push(key);
        }
      }
      expandedKeys.value = rootKeys;
    }
    nextTick(() => {
      updateDropdownPosition();
      selectRef.value?.querySelector("input")?.focus();
    });
  }
}

// Debounced search — filters reactively via filteredNodes computed
const debouncedFilter = debounce((query: string) => {
  searchText.value = query;
}, 150);

function handleSearch(event: Event) {
  const query = (event.target as HTMLInputElement).value;
  debouncedFilter(query);
  if (!visible.value) visible.value = true;
}

function handleFocus(event: FocusEvent) {
  emit("focus", event);
}
function handleBlur(event: FocusEvent) {
  if (props.multiple) return;

  const relatedTarget = event.relatedTarget as Node | null;

  // 如果relatedTarget为null（如点击浏览器地址栏），直接关闭
  if (!relatedTarget) {
    blurTimer = setTimeout(() => {
      visible.value = false;
    }, 200) as unknown as number;
    emit("blur", event);
    return;
  }

  // 检查焦点是否移动到了下拉框内部（如展开/折叠箭头、节点标题、复选框）
  if (dropdownRef.value && dropdownRef.value.contains(relatedTarget)) {
    return; // 焦点在下拉框内部，不关闭
  }

  // 检查焦点是否移动到了主容器内部（如清除按钮）
  if (selectRef.value && selectRef.value.contains(relatedTarget)) {
    return; // 焦点在主容器内部，不关闭
  }

  // 焦点移动到了其他地方，关闭弹窗
  blurTimer = setTimeout(() => {
    visible.value = false;
  }, 200) as unknown as number;
  emit("blur", event);
}

function handleClickOutside(event: MouseEvent) {
  if (selectRef.value && !selectRef.value.contains(event.target as Node)) visible.value = false;
}

let blurTimer: number | null = null;

const unsubscribeClick = onEvent("click", (e) => handleClickOutside(e as MouseEvent));

onUnmounted(() => {
  if (blurTimer) {
    clearTimeout(blurTimer);
    blurTimer = null;
  }
  if (scrollRafId !== null) {
    cancelAnimationFrame(scrollRafId);
    scrollRafId = null;
  }
  if (_chunkRafId !== null) {
    clearTimeout(_chunkRafId);
    _chunkRafId = null;
  }
  debouncedFilter.cancel();
  unsubscribeClick();
});
</script>

<style scoped>
.yd-tree-select {
  position: relative;
  display: inline-flex;
  flex-direction: column;
  width: 100%;
  gap: var(--yd-spacing-sm);
}
.yd-tree-select__label {
  font-size: var(--yd-font-size-sm);
  font-weight: var(--yd-font-weight-medium);
  color: var(--yd-color-fg);
}
.yd-tree-select__required {
  color: var(--yd-color-error);
  margin-left: 2px;
}
.yd-tree-select__control {
  position: relative;
  display: flex;
  align-items: center;
  cursor: pointer;
}
.yd-tree-select__input,
.yd-tree-select__display {
  width: 100%;
  padding: var(--yd-spacing-sm) var(--yd-spacing-xl) var(--yd-spacing-sm) var(--yd-spacing-base);
  border: none;
  outline: none;
  background: transparent;
  font-family: var(--yd-font-sans);
  font-size: var(--yd-font-size-base);
  color: var(--yd-color-fg);
}
.yd-tree-select__display--placeholder {
  color: var(--yd-color-muted-fg);
}
.yd-tree-select__clear {
  position: absolute;
  right: var(--yd-spacing-xl);
  cursor: pointer;
  color: var(--yd-color-muted-fg);
  display: flex;
  align-items: center;
  transition: color var(--yd-transition-fast);
}
.yd-tree-select__clear:hover {
  color: var(--yd-color-fg);
}
.yd-tree-select__arrow {
  position: absolute;
  right: var(--yd-spacing-sm);
  pointer-events: none;
  color: var(--yd-color-muted-fg);
  display: flex;
  align-items: center;
}
.yd-tree-select__message {
  font-size: var(--yd-font-size-xs);
  color: var(--yd-color-muted-fg);
}
.yd-tree-select__message--error {
  color: var(--yd-color-error);
}

/* Variants */
.yd-tree-select--outlined .yd-tree-select__input,
.yd-tree-select--outlined .yd-tree-select__display {
  border: 1px solid var(--yd-color-border);
  border-radius: var(--yd-radius-base);
}
.yd-tree-select--bordered .yd-tree-select__input,
.yd-tree-select--bordered .yd-tree-select__display {
  border: 1px solid var(--yd-color-border);
  border-radius: var(--yd-radius-base);
}
.yd-tree-select--filled .yd-tree-select__input,
.yd-tree-select--filled .yd-tree-select__display {
  background: var(--yd-color-muted);
  border-radius: var(--yd-radius-base);
}
.yd-tree-select--disabled {
  opacity: 0.6;
  pointer-events: none;
}
.yd-tree-select--disabled.yd-tree-select--filled .yd-tree-select__input,
.yd-tree-select--disabled.yd-tree-select--filled .yd-tree-select__display {
  background: var(--yd-color-muted);
  opacity: 0.5;
}
.yd-tree-select--error.yd-tree-select--bordered .yd-tree-select__input,
.yd-tree-select--error.yd-tree-select--bordered .yd-tree-select__display {
  border-color: var(--yd-color-error);
}
.yd-tree-select--error.yd-tree-select--outlined .yd-tree-select__input,
.yd-tree-select--error.yd-tree-select--outlined .yd-tree-select__display {
  border-color: var(--yd-color-error);
}
.yd-tree-select--error.yd-tree-select--filled .yd-tree-select__input,
.yd-tree-select--error.yd-tree-select--filled .yd-tree-select__display {
  background: var(--yd-color-error-50);
}

/* Focus variants */
.yd-tree-select--outlined .yd-tree-select__input:focus,
.yd-tree-select--outlined .yd-tree-select__display:focus {
  border-color: var(--yd-color-primary-500);
  box-shadow: 0 0 0 2px var(--yd-color-primary-100);
}
.yd-tree-select--bordered .yd-tree-select__input:focus,
.yd-tree-select--bordered .yd-tree-select__display:focus {
  border-color: var(--yd-color-primary-500);
  box-shadow: 0 0 0 2px var(--yd-color-primary-100);
}
.yd-tree-select--filled .yd-tree-select__input:focus,
.yd-tree-select--filled .yd-tree-select__display:focus {
  background: var(--yd-color-bg);
  box-shadow: 0 0 0 2px var(--yd-color-primary-100);
}

/* Dark mode focus */
:global([data-theme="dark"]) .yd-tree-select--outlined .yd-tree-select__input:focus,
:global([data-theme="dark"]) .yd-tree-select--outlined .yd-tree-select__display:focus {
  box-shadow: 0 0 0 2px var(--yd-color-primary-900);
}
:global([data-theme="dark"]) .yd-tree-select--bordered .yd-tree-select__input:focus,
:global([data-theme="dark"]) .yd-tree-select--bordered .yd-tree-select__display:focus {
  box-shadow: 0 0 0 2px var(--yd-color-primary-900);
}
:global([data-theme="dark"]) .yd-tree-select--filled .yd-tree-select__input:focus,
:global([data-theme="dark"]) .yd-tree-select--filled .yd-tree-select__display:focus {
  box-shadow: 0 0 0 2px var(--yd-color-primary-900);
}

/* Dropdown */
.yd-tree-select__dropdown {
  position: absolute;
  z-index: var(--yd-z-index-dropdown);
  background: var(--yd-color-bg);
  border-radius: var(--yd-radius-md);
  box-shadow: var(--yd-shadow-lg);
  overflow: hidden;
  will-change: opacity, transform;
}
.yd-tree-select__virtual-wrapper {
  overflow: hidden;
}
.yd-tree-select__tree-container {
  padding: var(--yd-spacing-xs) 0;
  max-height: v-bind(dropdownHeight + "px");
  overflow-y: auto;
}
.yd-tree-select__node {
  display: flex;
  align-items: center;
  gap: var(--yd-spacing-xs);
  padding: var(--yd-spacing-xs) var(--yd-spacing-sm);
  cursor: pointer;
  font-size: var(--yd-font-size-sm);
  color: var(--yd-color-fg);
  transition: background var(--yd-transition-fast);
}
.yd-tree-select__node:hover {
  background: var(--yd-color-muted);
}
.yd-tree-select__node--selected {
  color: var(--yd-color-primary-600);
  font-weight: var(--yd-weight-medium);
  background: var(--yd-color-primary-50);
}
.yd-tree-select__node--focused {
  outline: 2px solid var(--yd-color-primary-300);
  outline-offset: -2px;
}
.yd-tree-select__node--disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.yd-tree-select__node-toggle {
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  color: var(--yd-color-muted-fg);
  flex-shrink: 0;
  transition: color var(--yd-transition-fast);
}
.yd-tree-select__node-toggle:hover {
  color: var(--yd-color-primary);
}
.yd-tree-select__node-leaf {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  color: var(--yd-color-border);
  flex-shrink: 0;
}
.yd-tree-select__node-checkbox {
  display: flex;
  align-items: center;
  margin-right: var(--yd-spacing-xs);
}
.yd-tree-select__node-checkbox input {
  cursor: pointer;
  accent-color: var(--yd-color-primary-500);
}
.yd-tree-select__node-title {
  flex: 1;
}
.yd-tree-select__node-children {
  padding-left: var(--yd-spacing-lg);
}

/* ---- Size variants ---- */
.yd-tree-select--mini .yd-tree-select__input,
.yd-tree-select--mini .yd-tree-select__display {
  padding: var(--yd-spacing-2xs) var(--yd-spacing-xl) var(--yd-spacing-2xs) var(--yd-spacing-xs);
  font-size: var(--yd-font-size-xs);
}
.yd-tree-select--mini .yd-tree-select__node {
  padding: var(--yd-spacing-2xs) var(--yd-spacing-xs);
  font-size: var(--yd-font-size-xs);
  gap: var(--yd-spacing-2xs);
}
.yd-tree-select--mini .yd-tree-select__node-toggle,
.yd-tree-select--mini .yd-tree-select__node-leaf {
  width: 14px;
  height: 14px;
}

.yd-tree-select--small .yd-tree-select__input,
.yd-tree-select--small .yd-tree-select__display {
  padding: var(--yd-spacing-xs) var(--yd-spacing-xl) var(--yd-spacing-xs) var(--yd-spacing-sm);
  font-size: var(--yd-font-size-sm);
}
.yd-tree-select--small .yd-tree-select__node {
  padding: var(--yd-spacing-xs) var(--yd-spacing-sm);
  font-size: var(--yd-font-size-sm);
}

/* medium is the default */

.yd-tree-select--large .yd-tree-select__input,
.yd-tree-select--large .yd-tree-select__display {
  padding: var(--yd-spacing-base) var(--yd-spacing-xl) var(--yd-spacing-base) var(--yd-spacing-lg);
  font-size: var(--yd-font-size-base);
}
.yd-tree-select--large .yd-tree-select__node {
  padding: var(--yd-spacing-sm) var(--yd-spacing-base);
  font-size: var(--yd-font-size-base);
  gap: var(--yd-spacing-sm);
}
.yd-tree-select--large .yd-tree-select__node-toggle,
.yd-tree-select--large .yd-tree-select__node-leaf {
  width: 20px;
  height: 20px;
}

.yd-tree-select-dropdown-enter-active,
.yd-tree-select-dropdown-leave-active {
  will-change: opacity;
  transition: opacity var(--yd-transition-base);
}
.yd-tree-select-dropdown-enter-from,
.yd-tree-select-dropdown-leave-to {
  opacity: 0;
}
</style>
