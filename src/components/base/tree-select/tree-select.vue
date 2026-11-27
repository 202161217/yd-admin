<template>
  <div ref="selectRef" :class="wrapperClasses" v-bind="$attrs" @click="toggleDropdown">
    <div v-if="label" :class="e('label')">
      <label :for="controlId">{{ label }}</label>
      <span v-if="required" :class="e('required')">*</span>
    </div>

    <div :class="e('control')">
      <input
        v-if="filterable"
        :id="controlId"
        :class="e('input')"
        :value="searchText"
        :placeholder="displayText"
        :disabled="isDisabled"
        tabindex="0"
        role="combobox"
        :aria-expanded="visible"
        aria-haspopup="tree"
        :aria-label="formItemContext?.labelId ? undefined : t('treeSelect.ariaLabel')"
        :aria-controls="visible ? treeId : undefined"
        aria-autocomplete="list"
        :aria-activedescendant="activeDescendantId"
        v-bind="errorAriaAttrs"
        @input="handleSearch"
        @focus="handleFocus"
        @blur="handleBlur"
        @keydown.stop="handleKeydown"
      />
      <div
        v-else
        :id="controlId"
        :class="[e('display'), { [e('display--placeholder')]: isPlaceholder }]"
        role="combobox"
        tabindex="0"
        :aria-expanded="visible"
        aria-haspopup="tree"
        :aria-label="formItemContext?.labelId ? undefined : t('treeSelect.ariaLabel')"
        :aria-labelledby="formItemContext?.labelId"
        :aria-controls="visible ? treeId : undefined"
        :aria-activedescendant="activeDescendantId"
        v-bind="errorAriaAttrs"
        @keydown.stop="handleKeydown"
      >
        {{ displayText }}
      </div>
      <span
        v-if="clearable && hasValue && !isDisabled"
        :class="e('clear')"
        role="button"
        tabindex="0"
        :aria-label="t('treeSelect.clear')"
        @click.stop="handleClear"
        @keydown.enter.prevent.stop="handleClear"
        @keydown.space.prevent.stop="handleClear"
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
              :id="treeId"
              :class="e('tree-container')"
              role="tree"
              :aria-label="t('treeSelect.ariaLabel')"
              :aria-multiselectable="multiple ? 'true' : undefined"
              :style="{ height: `${totalHeight}px` }"
              @scroll="handleScroll"
            >
              <template v-for="(node, index) in visibleNodes" :key="node.key">
                <div
                  :id="treeOptionId(node.key)"
                  :class="nodeClasses(node)"
                  role="treeitem"
                  :data-node-key="node.key"
                  tabindex="-1"
                  :aria-expanded="hasChildren(node) ? expandedKeySet.has(node.key) : undefined"
                  :aria-selected="isNodeSelected(node)"
                  :aria-level="(node.level ?? 0) + 1"
                  :aria-disabled="node.disabled ? 'true' : undefined"
                  :style="{
                    position: 'absolute',
                    top: `${(startIndex + index) * safeRowHeight}px`,
                    height: `${safeRowHeight}px`,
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
                      :aria-label="t('treeSelect.selectNode', { label: node.title })"
                    />
                  </span>
                  <span :class="e('node-title')">{{ node.title }}</span>
                </div>
              </template>
            </div>
          </div>
          <!-- Normal mode -->
          <div
            v-else
            :id="treeId"
            :class="e('tree-container')"
            role="tree"
            :aria-label="t('treeSelect.ariaLabel')"
            :aria-multiselectable="multiple ? 'true' : undefined"
          >
            <div
              v-for="node in visibleNodes"
              :key="node.key"
              :id="treeOptionId(node.key)"
              :class="nodeClasses(node)"
              role="treeitem"
              :data-node-key="node.key"
              tabindex="-1"
              :aria-expanded="hasChildren(node) ? expandedKeySet.has(node.key) : undefined"
              :aria-selected="isNodeSelected(node)"
              :aria-level="(node.level ?? 0) + 1"
              :aria-disabled="node.disabled ? 'true' : undefined"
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
                  :aria-label="t('treeSelect.selectNode', { label: node.title })"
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
import { computed, inject, nextTick, onUnmounted, ref, shallowRef, useId, watch } from "vue";
import { cn, debounce } from "../../../utils/core";
import { buildNodeMap, buildParentMap } from "../../../utils/tree-utils";
import YdEmpty from "../../data-display/empty/empty.vue";
import type { ComponentSize } from "../../../types";
import type { FormContext } from "../../form/types";
import type { TreeNode } from "../../../composables/use-tree-data";
import { useNamespace } from "../../../composables/use-namespace";
import { useEscapeLayer } from "../../../composables/use-escape-layer";
import { useDismissOnEscape } from "../../../composables/use-dismiss-on-escape";
import { restoreFocusFromPanel } from "../../../utils/restore-focus";
import { useTreeData } from "../../../composables/use-tree-data";
import { useDropdownPosition } from "../../../composables/use-dropdown-position";
import { useConfig } from "../../../composables/use-config";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import { onEvent } from "../../../utils/event-registry";
import { YD_FORM_KEY, YD_FORM_ITEM_KEY } from "../../../constants/injection-keys";
import type { FormItemContext } from "../../../constants/injection-keys";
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
  size: undefined,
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

// 消费者可能显式传 null（接口未就绪时是常态）：withDefaults 只兜 undefined，
// 统一在这里归一，下游按非空类型读取。
const treeData = computed<TreeNode[]>(() => props.treeData ?? []);
const defaultCheckedKeys = computed<string[]>(() => props.defaultCheckedKeys ?? []);
// 虚拟滚动的三个数值 prop 直接参与**除法 / 乘法 / 切片**，脏值的后果比「非空」更重。
// 实测（200 节点 + `virtualScroll`）：`rowHeight=0` / `NaN` / `null`、`overscan=NaN` / `-5`、
// `dropdownHeight=NaN` 全部让**节点数变 0** —— 下拉整片空白、不抛任何错误；
// `rowHeight=-20` 反向失效：渲染 198/200 个节点，且行内联样式是 `height: -20px`（非法）。
// ⚠️ 先判 `typeof`：`Number(null)` / `Number("")` 都是 **0**，直接 `Number(v)` 会把
//    「显式 null」误当成合法的 0。
const safeRowHeight = computed(() => {
  const v = props.rowHeight;
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 32;
});
// `0` 是合法的「关闭预渲染」，故下界取 0。
const safeOverscan = computed(() => {
  const v = props.overscan;
  return typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 5;
});
const safeDropdownHeight = computed(() => {
  const v = props.dropdownHeight;
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 240;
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

/**
 * 关闭下拉并把焦点还给触发器 —— 仅当焦点正在面板内。
 * 树节点是可聚焦的 `div[role=treeitem]`，按 Escape 关闭后若不管，
 * 面板卸载会把 `activeElement` 复位成 `<body>`（实测 `div.yd-tree-select__node → body`）。
 * blur / 点击外部两条路径的焦点已移走，不经过这里。
 */
function closePanel() {
  restoreFocusFromPanel(
    dropdownRef.value,
    document.getElementById(controlId.value) as HTMLElement | null,
  );
  visible.value = false;
}
// 下拉独立成层：宿主弹层内按 Escape 只关下拉（五审 H）
const escapeLayer = useEscapeLayer(() => visible.value);
/** 下拉走 Teleport，焦点进入树节点后触发器收不到 keydown —— document 级兜底 */
useDismissOnEscape(
  () => visible.value,
  (event) => {
    event.preventDefault();
    closePanel();
  },
  escapeLayer.isTopmost,
);
const searchText = ref("");
// Use shallowRef for key arrays — avoids deep reactivity overhead on large trees.
// 拷贝 prop 数组：不能持有父组件数组的引用（运行期改写会污染调用方数据）。
const expandedKeys = shallowRef<string[]>([...(props.defaultExpandedKeys ?? [])]);
const checkedKeys = shallowRef<string[]>([]);
const indeterminateKeys = shallowRef<string[]>([]);
const focusedIndex = ref(-1); // For keyboard navigation

// Map-based lookups for O(1) node/parent access (replaces O(n) traversals)
// ⚠️ 必须声明在下方归一函数之前：其 `immediate: true` 的 watch 在 setup 阶段同步求值，
// 读到这里时 `const` 尚未初始化会直接抛 TDZ `ReferenceError`。
const nodeMap = computed(() => buildNodeMap(treeData.value));
const parentMap = computed(() => buildParentMap(treeData.value));

/**
 * 把一组 key 归一成树的勾选 / 半选状态。
 *
 * - `wanted` 里的叶子 → 勾选；
 * - **`wanted` 里的父节点 → 整棵子树勾选**（不只直接子节点 —— 三级树里孙辈会漏，
 *   且父勾子不勾是点击路径永远产生不了的状态）；
 * - 有后代被勾但未全勾 → 半选，并沿祖先链逐级向上传播（≠ 只推一层）。
 * - `wanted` 里数据中不存在的键（异步 / 动态树）原样勾选，不丢。
 */
function applyCheckedKeys(keys: string[]) {
  const wanted = new Set<string>(keys.map((v) => String(v)));
  const nm = nodeMap.value;
  const pm = parentMap.value;
  const nextChecked = new Set<string>();
  const nextIndeterminate = new Set<string>();

  const checkSubtree = (key: string): void => {
    if (nextChecked.has(key)) return;
    nextChecked.add(key);
    // 已被下探标为勾选的节点不得残留半选标记（`nm.keys()` 顺序可能先见过子节点）
    nextIndeterminate.delete(key);
    const node = nm.get(key);
    if (node?.children?.length) {
      for (const child of node.children) checkSubtree(child.key);
    }
  };

  for (const key of nm.keys()) {
    const node = nm.get(key);
    if (!node?.children?.length) {
      // 叶子：只由 wanted 决定（祖先是否勾选由下方的子树下探补齐）
      if (wanted.has(key)) nextChecked.add(key);
    } else if (wanted.has(key)) {
      checkSubtree(key);
    } else if (
      !nextChecked.has(key) &&
      node.children.some((c) => wanted.has(c.key) || nextChecked.has(c.key))
    ) {
      nextIndeterminate.add(key);
    }
  }
  // 半选节点的祖先也是半选。`""` 是合法 key，真值判据会在空串祖先处中断。
  for (const key of nextIndeterminate) {
    let parentKey = pm.get(key);
    while (parentKey != null && !nextChecked.has(parentKey) && !nextIndeterminate.has(parentKey)) {
      nextIndeterminate.add(parentKey);
      parentKey = pm.get(parentKey);
    }
  }
  // 兜底：wanted 里存在但树数据中没有的键（异步 / 动态树）原样勾选，不丢
  for (const key of wanted) {
    if (!nm.has(key)) nextChecked.add(key);
  }
  checkedKeys.value = Array.from(nextChecked);
  indeterminateKeys.value = Array.from(nextIndeterminate);
}

function toKeyArray(val: unknown): string[] {
  const raw: unknown[] = Array.isArray(val)
    ? val
    : val === "" || val === undefined || val === null
      ? []
      : [val];
  return raw.filter((v) => v !== null && v !== undefined).map((v) => String(v));
}

/**
 * 初始值来源优先级：`modelValue`（受控）> `defaultCheckedKeys`（非受控）。
 *
 * `modelValue` 的默认值是 `""` / `[]`，与「父组件显式清空」不可区分 —— 因此**只有
 * 首次同步时**才把空值让位给 `defaultCheckedKeys`；一旦 `modelValue` 给过非空值
 * （或后续任何一次变化），它就完全接管，后续清空照常生效。
 */
let modelValueOwnsChecked = false;

function syncCheckedFromModel(val: unknown) {
  if (!props.checkable) return;
  const keys = toKeyArray(val);
  if (keys.length === 0 && !modelValueOwnsChecked) {
    // 首次同步遇到空 modelValue：交给 defaultCheckedKeys
    if (defaultCheckedKeys.value.length > 0) {
      applyCheckedKeys(defaultCheckedKeys.value);
    }
    return;
  }
  modelValueOwnsChecked = true;
  applyCheckedKeys(keys);
}

// 受控回写：checkable 模式下勾选框 UI 读内部 checkedKeys，而回显文字读 props.modelValue ——
// 两个状态源。父组件程序化改 modelValue 时若不同步，勾选框不跟（回显跟），受控失灵。
// ⚠️ `immediate: true` 不可省：省掉时**初始 modelValue 完全不生效** —— 挂载即带
// `["1-1-1"]` 显示区仍是占位符、勾选框全空，只有父组件后续改值才第一次同步。
watch(() => props.modelValue, syncCheckedFromModel, { immediate: true });

// Set-based lookups for O(1) performance
const expandedKeySet = computed(() => new Set(expandedKeys.value));
const checkedKeySet = computed(() => new Set(checkedKeys.value));
const indeterminateKeySet = computed(() => new Set(indeterminateKeys.value));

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
  computed(() => treeData.value),
  expandedKeys,
  searchText,
  computed(() => props.filterable),
);

/**
 * 键盘打开下拉。
 *
 * ⚠️ 此前 `handleKeydown` 完全没有「未展开时先展开」的分支：触发器带
 * `tabindex="0"` 与 `role="combobox"`，却只有鼠标点击能打开 —— 键盘用户
 * Tab 进来后按 Enter / 空格 / 方向键**全部无反应**，整个控件不可用（实测四种
 * 按键 `aria-expanded` 恒 false）。`select` 与 `cascader` 都有这个分支，
 * 只有这里漏了（同族不一致即缺口位置）。
 */
function openFromKeyboard() {
  visible.value = true;
  focusedIndex.value = -1;
  nextTick(() => {
    updateDropdownPosition();
    document.getElementById(controlId.value)?.focus();
  });
}

/**
 * 沿 `step` 移动键盘游标，跳过禁用节点；到边界即停（不回绕）。
 *
 * 旧实现是 `Math.min(idx + 1, len - 1)` 的线性推进 —— 禁用节点同样被高亮，
 * 读屏会念出一个按 Enter / 空格毫无反应的选项。`YdTree` 的游标已改为跳过 disabled，
 * 同族同类控件的判定必须一致。
 */
function _moveFocus(step: 1 | -1) {
  const nodes = activeList.value;
  for (let i = focusedIndex.value + step; i >= 0 && i < nodes.length; i += step) {
    const candidate = nodes[i];
    if (candidate && !candidate.disabled) {
      focusedIndex.value = i;
      _scrollFocusedIntoView();
      return;
    }
  }
}

// Keyboard navigation handler
function handleKeydown(e: KeyboardEvent) {
  if (isDisabled.value) return;
  // 输入法组合期间的回车/空格属于候选词确认，不能当选择指令
  if (e.isComposing || e.keyCode === 229) return;

  // ⚠️ 打开分支必须在 `!nodes.length` 早退**之前**：数据为空时同样要能展开
  // （展开后由 `YdEmpty` 告知「无数据」），否则空树对键盘用户完全打不开。
  if (
    !visible.value &&
    (e.key === "Enter" || e.key === " " || e.key === "ArrowDown" || e.key === "ArrowUp")
  ) {
    e.preventDefault();
    openFromKeyboard();
    return;
  }

  // 与渲染/高亮同源：activeList 才是当前生效列表（过滤态 filteredNodes，否则 flatNodes）
  const nodes = activeList.value;
  if (!nodes.length) return;

  switch (e.key) {
    case "ArrowDown":
      e.preventDefault();
      _moveFocus(1);
      break;
    case "ArrowUp":
      e.preventDefault();
      _moveFocus(-1);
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
      if (!escapeLayer.claim(e)) break;
      e.preventDefault();
      closePanel();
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
      const nodeTop = focusedIndex.value * safeRowHeight.value;
      const nodeBottom = nodeTop + safeRowHeight.value;
      if (nodeTop < el.scrollTop) {
        el.scrollTop = nodeTop;
      } else if (nodeBottom > el.scrollTop + safeDropdownHeight.value) {
        el.scrollTop = nodeBottom - safeDropdownHeight.value;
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

// 滚动高度必须按「当前生效列表」算：过滤态渲染的是 filteredNodes，
// 若仍按全量 flatNodes 计算，命中少数节点时滚动区高度不收缩（下方大片空白）。
const activeList = computed(() => (searchText.value ? filteredNodes.value : flatNodes.value));

const totalHeight = computed(() => activeList.value.length * safeRowHeight.value);

const startIndex = computed(() => {
  if (!props.virtualScroll) return 0;
  return Math.max(0, Math.floor(scrollTop.value / safeRowHeight.value) - safeOverscan.value);
});

const visibleCount = computed(() => {
  if (!props.virtualScroll) return activeList.value.length;
  return Math.ceil(safeDropdownHeight.value / safeRowHeight.value) + safeOverscan.value * 2;
});

/**
 * Chunked rendering: progressively increase how many nodes are rendered
 * to avoid blocking the main thread on initial large dataset load.
 */
const CHUNK_SIZE = 80;
const chunkRenderLimit = ref(0);
let _chunkRafId: number | null = null;

const _hasIdleCallback = typeof requestIdleCallback !== "undefined";

const _requestIdleCallback: (cb: IdleRequestCallback, opts?: IdleRequestOptions) => number =
  _hasIdleCallback
    ? requestIdleCallback
    : (cb: IdleRequestCallback, opts?: IdleRequestOptions) =>
        setTimeout(() => {
          cb({ didTimeout: false, timeRemaining: () => 16 });
        }, opts?.timeout ?? 16) as unknown as number;

/**
 * ⚠️ `_requestIdleCallback` 的返回值是 **idle 回调 id**，与 rAF / setTimeout 的
 * ID 空间不同：真机上必须用 `cancelIdleCallback`，只有落到上面 polyfill 分支
 * （`setTimeout` id）时才该用 `clearTimeout`。此前 unmount 里直接 `clearTimeout`，
 * 在支持 `requestIdleCallback` 的浏览器（Chrome / Edge）上**取消不掉** ——
 * 组件销毁后回调仍会醒来并调用 `_scheduleChunkRender()` 继续自我调度。
 *
 * 与请求侧共用 `_hasIdleCallback` 一个常量，避免两侧探测结论不同导致配错。
 */
function _cancelIdleCallback(id: number): void {
  if (_hasIdleCallback) {
    cancelIdleCallback(id);
  } else {
    clearTimeout(id);
  }
}

function _scheduleChunkRender() {
  if (_chunkRafId !== null) return;
  const total = activeList.value.length;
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
    chunkRenderLimit.value = Math.min(CHUNK_SIZE, activeList.value.length);
    _scheduleChunkRender();
  }
});
watch(activeList, () => {
  if (!visible.value) return;
  // 与 select.vue / auto-complete.vue 同口径：游标是 activeList 的纯索引，
  // 列表被筛选/折叠/替换后必须清零，否则越界会让方向键与 Enter 全部失效
  focusedIndex.value = -1;
  chunkRenderLimit.value = Math.min(CHUNK_SIZE, activeList.value.length);
  _scheduleChunkRender();
});

const visibleNodes = computed(() => {
  const nodes = activeList.value;
  if (!props.virtualScroll) {
    // Chunked rendering: only render up to chunkRenderLimit nodes
    const limit = chunkRenderLimit.value;
    return limit > 0 ? nodes.slice(0, limit) : nodes;
  }
  // Vue 的 computed 已基于 startIndex / visibleCount / nodes 三个响应式依赖做记忆化，
  // 手动缓存与之等价且会引入 computed 副作用（写入外部对象），故直接返回切片。
  const si = startIndex.value;
  const cnt = visibleCount.value;
  return nodes.slice(si, si + cnt);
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

const virtualHeight = computed(() => `${safeDropdownHeight.value}px`);

const formContext = inject<FormContext | null>(YD_FORM_KEY, null);
const isDisabled = computed(() => props.disabled || formContext?.disabled?.value || false);
const { size: configSize } = useConfig();
const resolvedSize = computed(() => props.size ?? formContext?.size?.value ?? configSize.value);

const formItemContext = inject<FormItemContext | null>(YD_FORM_ITEM_KEY, null);
const uid = useId();
/** label[for] ↔ 控件 id：在 YdFormItem 内用表单下发的 id，否则 label 关联断裂 */
const controlId = computed(() => formItemContext?.inputId ?? `yd-tree-select-control-${uid}`);
/** 校验错误态（aria-invalid / aria-describedby），由 FormItem 下发 */
const errorAriaAttrs = computed(() => formItemContext?.errorAriaAttrs?.value ?? {});

// WAI-ARIA tree 模式：treeitem 的 id 供触发器的 aria-activedescendant 引用
const treeId = computed(() => `yd-tree-select-tree-${uid}`);
const treeOptionId = (key: string | number) => `yd-tree-select-node-${uid}-${key}`;
/** 键盘巡检项（高亮项）——读屏只能靠它得知当前焦点，CSS 类名对读屏不可见 */
const activeDescendantId = computed(() => {
  if (!visible.value) return undefined;
  const key = activeList.value[focusedIndex.value]?.key;
  return key === undefined ? undefined : treeOptionId(key);
});

// Wrapper classes
const wrapperClasses = computed(() => {
  const resolvedVariant = props.variant === "default" ? "outlined" : props.variant;
  return cn(
    b(),
    m(resolvedSize.value),
    m(resolvedVariant),
    isDisabled.value && m("disabled"),
    props.error && m("error"),
  );
});

// Display values

/**
 * `aria-selected` 判定 —— 必须**同时覆盖单选与多选**。
 * 单选的 `modelValue` 是标量、多选是数组，只按 Set 判定会在单选下恒为 false，
 * 读屏永远读不到当前项。
 */
function isNodeSelected(node: { key: string | number }): boolean {
  // 键统一按字符串比对：modelValue 允许 string | number，节点键是 string，
  // 直接用 Set.has 会在 `modelValue: [1]` 时漏标（同 selectedTitle 的 String() 口径）。
  const key = String(node.key);
  if (props.multiple && Array.isArray(props.modelValue)) {
    return props.modelValue.some((v) => String(v) === key);
  }
  return String(props.modelValue) === key;
}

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

/**
 * 显示区文本（含占位符）。
 *
 * ⚠️ 必须按 `multiple` 分流：`selectedTitle` 在多选下**恒为空串**，若显示区统一读它，
 * 多选模式选完也永远只显示占位文案、且 `display--placeholder` 类一直挂着（文字被压成
 * 占位色）。模板与 `display--placeholder` 判定都走这里，两处口径不会再分叉。
 */
const displayText = computed(() => {
  const titles = selectedTitles.value.filter((t) => t !== "");
  if (props.multiple) {
    return titles.length > 0 ? titles.join(", ") : props.placeholder || t("treeSelect.placeholder");
  }
  return selectedTitle.value || props.placeholder || t("treeSelect.placeholder");
});
const isPlaceholder = computed(() => {
  if (props.multiple) return selectedTitles.value.filter((t) => t !== "").length === 0;
  return selectedTitle.value === "";
});

/**
 * 高亮判定必须用**全局下标**：虚拟模式渲染的是 activeList 的切片，
 * 传给模板的 index 是切片内相对下标，与 focusedIndex 比对会让高亮错位/消失。
 */
function nodeClasses(node: TreeNode) {
  // 高亮按全局下标定位（虚拟模式的 index 是切片内相对值，直接比对会错位）
  const focusedKey = activeList.value[focusedIndex.value]?.key;
  return [
    e("node"),
    {
      [e("node--selected")]: isNodeSelected(node),
      [e("node--focused")]: focusedKey !== undefined && String(focusedKey) === String(node.key),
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
    closePanel();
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

  // `""` 是合法 key：真值判据会在空串祖先处中断整条上溯。
  while (currentKey !== null) {
    const parentKey = map.get(currentKey);
    if (parentKey == null) break;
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
  if (isDisabled.value) return;
  visible.value = !visible.value;
  if (visible.value) {
    searchText.value = "";
    focusedIndex.value = -1;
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
    _cancelIdleCallback(_chunkRafId);
    _chunkRafId = null;
  }
  debouncedFilter.cancel();
  unsubscribeClick();
});

/**
 * 程序化控制接口 —— 与 `YdSelect` 保持同一套方法名。
 *
 * 两者在文档里同属选择器，消费者替换组件时 `ref.value.focus()` / `getValue()` /
 * `open()` 是同一套预期；此前本组件一个都没暴露，调用点静默拿到 `undefined`。
 * `getLabel` 多选时返回拼接文案（与 `select` 的文档口径一致）。
 */
defineExpose({
  focus: () => {
    selectRef.value?.querySelector("input")?.focus();
  },
  blur: () => {
    selectRef.value?.querySelector("input")?.blur();
  },
  getValue: () => props.modelValue,
  getLabel: () => {
    if (props.multiple) return selectedTitles.value.join(", ");
    return selectedTitle.value;
  },
  open: () => {
    visible.value = true;
  },
  close: () => {
    visible.value = false;
  },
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
  margin-inline-start: 2px;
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
  inset-inline-end: var(--yd-spacing-xl);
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
  inset-inline-end: var(--yd-spacing-sm);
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
  max-height: v-bind(safeDropdownHeight + "px");
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: var(--yd-scrollbar-thumb) var(--yd-scrollbar-track);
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
  margin-inline-end: var(--yd-spacing-xs);
}
.yd-tree-select__node-checkbox input {
  cursor: pointer;
  accent-color: var(--yd-color-primary-500);
}
.yd-tree-select__node-title {
  flex: 1;
}
.yd-tree-select__node-children {
  padding-inline-start: var(--yd-spacing-lg);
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
