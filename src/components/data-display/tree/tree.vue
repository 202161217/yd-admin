<template>
  <div
    :class="cn('yd-tree', sizeClass, striped && 'yd-tree--striped', bordered && 'yd-tree--border')"
    :style="{
      height: virtualConfig?.enabled
        ? typeof virtualConfig.height === 'number'
          ? `${virtualConfig.height}px`
          : virtualConfig.height
        : undefined,
    }"
    role="tree"
    :tabindex="0"
    @keydown="handleKeydown"
  >
    <!-- Skeleton loading state -->
    <div v-if="skeleton" :class="cn('yd-tree__skeleton')">
      <div
        v-for="i in skeletonRows"
        :key="`skel-${i}`"
        :class="cn('yd-tree__skeleton-node')"
        :style="{ paddingLeft: `${(i % 4) * indent}px` }"
      >
        <div :class="cn('yd-tree__skeleton-icon')" />
        <div v-if="checkConfig?.showCheckbox" :class="cn('yd-tree__skeleton-checkbox')" />
        <div
          :class="cn('yd-tree__skeleton-title')"
          :style="{ width: `${30 + ((i * 13) % 50)}%` }"
        />
      </div>
    </div>

    <!-- Virtual scroll mode -->
    <div
      v-else-if="virtualConfig?.enabled"
      ref="scrollContainer"
      :class="cn('yd-tree__virtual-wrapper')"
      :style="{ height: `${virtualScrollContainerHeight}px` }"
      @scroll="handleScroll"
      @dragover="_handleContainerDragOver"
    >
      <div :class="cn('yd-tree__virtual-spacer')" :style="{ height: `${totalHeight}px` }">
        <div
          :class="cn('yd-tree__virtual-content')"
          :style="{ transform: `translateY(${startIndex * rowHeight}px)` }"
        >
          <template v-for="{ node, level, isLast } in displayNodes" :key="node.key">
            <yd-tree-node
              v-bind="commonNodeProps"
              :node="node"
              :level="level"
              :is-last-child="isLast"
              @select="handleSelect"
              @toggle="handleToggle"
              @check="handleCheck"
              @load-complete="handleLoadComplete"
              @drag-start="handleDragStart"
              @drag-over="handleDragOver"
              @drag-end="handleDragEnd"
              @drop="handleDrop"
              @node-contextmenu="handleNodeContextmenu"
            >
              <template v-if="$slots.default" #default="slotProps">
                <slot name="default" v-bind="slotProps" />
              </template>
              <template v-if="$slots['node-content']" #node-content="slotProps">
                <slot name="node-content" v-bind="slotProps" />
              </template>
              <template v-if="$slots.prefix" #prefix="slotProps">
                <slot name="prefix" v-bind="slotProps" />
              </template>
              <template v-if="$slots.suffix" #suffix="slotProps">
                <slot name="suffix" v-bind="slotProps" />
              </template>
              <template v-if="$slots.icon" #icon="slotProps">
                <slot name="icon" v-bind="slotProps" />
              </template>
              <template v-if="$slots.checkbox" #checkbox="slotProps">
                <slot name="checkbox" v-bind="slotProps" />
              </template>
              <template v-if="$slots['expand-icon']" #expand-icon="slotProps">
                <slot name="expand-icon" v-bind="slotProps" />
              </template>
            </yd-tree-node>
          </template>
        </div>
      </div>
    </div>

    <template v-else>
      <!-- Flat mode: iterate displayNodes (all visible nodes in a flat list) -->
      <template v-if="renderMode === 'flat'">
        <template v-for="{ node, level, isLast } in displayNodes" :key="node.key">
          <yd-tree-node
            v-bind="commonNodeProps"
            :node="node"
            :level="level"
            :is-last-child="isLast"
            @select="handleSelect"
            @toggle="handleToggle"
            @check="handleCheck"
            @load-complete="handleLoadComplete"
            @drag-start="handleDragStart"
            @drag-over="handleDragOver"
            @drag-end="handleDragEnd"
            @drop="handleDrop"
            @node-contextmenu="handleNodeContextmenu"
          >
            <template v-if="$slots.default" #default="slotProps">
              <slot name="default" v-bind="slotProps" />
            </template>
            <template v-if="$slots['node-content']" #node-content="slotProps">
              <slot name="node-content" v-bind="slotProps" />
            </template>
            <template v-if="$slots.prefix" #prefix="slotProps">
              <slot name="prefix" v-bind="slotProps" />
            </template>
            <template v-if="$slots.suffix" #suffix="slotProps">
              <slot name="suffix" v-bind="slotProps" />
            </template>
            <template v-if="$slots.icon" #icon="slotProps">
              <slot name="icon" v-bind="slotProps" />
            </template>
            <template v-if="$slots.checkbox" #checkbox="slotProps">
              <slot name="checkbox" v-bind="slotProps" />
            </template>
            <template v-if="$slots['expand-icon']" #expand-icon="slotProps">
              <slot name="expand-icon" v-bind="slotProps" />
            </template>
          </yd-tree-node>
        </template>
      </template>
      <!-- Recursive mode: only render root nodes; YdTreeNode recursively renders children -->
      <template v-else>
        <template v-for="(root, index) in normalizedData" :key="root.key">
          <yd-tree-node
            v-bind="commonNodeProps"
            :node="root"
            :level="0"
            :is-last-child="index === (normalizedData?.length ?? 0) - 1"
            @select="handleSelect"
            @toggle="handleToggle"
            @check="handleCheck"
            @load-complete="handleLoadComplete"
            @drag-start="handleDragStart"
            @drag-over="handleDragOver"
            @drag-end="handleDragEnd"
            @drop="handleDrop"
            @node-contextmenu="handleNodeContextmenu"
          >
            <template v-if="$slots.default" #default="slotProps">
              <slot name="default" v-bind="slotProps" />
            </template>
            <template v-if="$slots['node-content']" #node-content="slotProps">
              <slot name="node-content" v-bind="slotProps" />
            </template>
            <template v-if="$slots.prefix" #prefix="slotProps">
              <slot name="prefix" v-bind="slotProps" />
            </template>
            <template v-if="$slots.suffix" #suffix="slotProps">
              <slot name="suffix" v-bind="slotProps" />
            </template>
            <template v-if="$slots.icon" #icon="slotProps">
              <slot name="icon" v-bind="slotProps" />
            </template>
            <template v-if="$slots.checkbox" #checkbox="slotProps">
              <slot name="checkbox" v-bind="slotProps" />
            </template>
            <template v-if="$slots['expand-icon']" #expand-icon="slotProps">
              <slot name="expand-icon" v-bind="slotProps" />
            </template>
          </yd-tree-node>
        </template>
      </template>
    </template>

    <slot name="empty" v-if="!normalizedData || normalizedData.length === 0">
      <YdEmpty :description="emptyText || t('empty.description')" size="small" />
    </slot>

    <!-- Context Menu -->
    <YdContextMenu
      v-if="contextMenuItems && contextMenuItems.length > 0"
      :items="contextMenuItems"
      v-model:visible="contextMenuVisible"
      :x="contextMenuX"
      :y="contextMenuY"
      @select="handleContextMenuSelect"
    />
  </div>
</template>

<script setup lang="ts">
import "./tree.css";
import { computed, markRaw, nextTick, onBeforeUnmount, ref, shallowRef, watch } from "vue";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import { cn } from "../../../utils/core";
import { buildNodeMap, buildParentMap } from "../../../utils/tree-utils";
import YdContextMenu from "../../feedback/context-menu/context-menu.vue";
// ⚠️ 类型从 `./types` 取，不能从 `.vue` 取 —— `.vue` 里的重复声明已删除（会漂移）。
import type { ContextMenuItem } from "../../feedback/context-menu/types";
import type { ComponentSize } from "../../../types";
import YdEmpty from "../empty/empty.vue";
import { YdTreeNode, type TreeNodeType, type TreeContext } from "./tree-node";
import { useTreeVirtual } from "./use-tree-virtual";
import { useTreeCheck } from "./use-tree-check";
import { useTreeDrag } from "./use-tree-drag";

defineOptions({ name: "YdTree" });

const { t } = useI18nSafe();

// --- Interfaces ---

interface TreeConfig {
  rowField?: string;
  childrenField?: string;
  defaultExpandAll?: boolean;
  accordion?: boolean;
  showLine?: boolean;
  showIcon?: boolean;
  renderMode?: "flat" | "recursive";
}

interface SelectConfig {
  selectable?: boolean;
  selectMode?: "single" | "multiple";
  defaultSelectedKeys?: string[];
}

interface CheckConfig {
  showCheckbox?: boolean;
  checkStrictly?: boolean;
  defaultCheckedKeys?: string[];
  /**
   * 是否渲染半选态。
   *
   * ⚠️ 默认 `true` —— 半选态历史上**恒开**，本开关是 0.5.0 补上的「关掉」入口。
   * 只影响渲染（DOM 的 `indeterminate` 与 checkbox 插槽的 `indeterminate` 字段），
   * 不影响 `checkedKeys` 的级联计算。
   */
  showIndeterminate?: boolean;
}

interface DragConfig {
  draggable?: boolean;
}

interface ExpandConfig {
  defaultExpandedKeys?: string[];
  animate?: boolean;
}

interface LoadConfig {
  loadMethod?: (node: TreeNodeType) => Promise<TreeNodeType[]>;
  loadingText?: string;
}

interface VirtualConfig {
  enabled?: boolean;
  height?: string | number;
  rowHeight?: number;
  overscan?: number;
  chunkSize?: number;
}

interface Props {
  data?: TreeNodeType[];
  treeConfig?: TreeConfig;
  selectConfig?: SelectConfig;
  checkConfig?: CheckConfig;
  dragConfig?: DragConfig;
  expandConfig?: ExpandConfig;
  loadConfig?: LoadConfig;
  virtualConfig?: VirtualConfig;
  size?: ComponentSize;
  striped?: boolean;
  bordered?: boolean;
  indent?: number;
  contextMenuItems?: ContextMenuItem[];
  emptyText?: string;
  skeleton?: boolean;
  skeletonRows?: number;
  searchValue?: string;
}

const props = withDefaults(defineProps<Props>(), {
  data: () => [],
  treeConfig: undefined,
  selectConfig: undefined,
  checkConfig: undefined,
  dragConfig: undefined,
  expandConfig: undefined,
  loadConfig: undefined,
  virtualConfig: undefined,
  size: "medium",
  striped: false,
  bordered: false,
  indent: 20,
  contextMenuItems: () => [],
  emptyText: "",
  skeleton: false,
  skeletonRows: 5,
  searchValue: "",
});

interface Emits {
  (e: "select", node: TreeNodeType, selectedKeys: string[]): void;
  (e: "select-change", selectedKeys: string[]): void;
  (e: "check", node: TreeNodeType, checkedKeys: string[]): void;
  (e: "check-change", checkedKeys: string[]): void;
  (e: "expand", node: TreeNodeType, expandedKeys: string[]): void;
  (e: "expand-change", expandedKeys: string[]): void;
  (e: "node-drag-start", node: TreeNodeType): void;
  (e: "node-drag-over", node: TreeNodeType): void;
  (e: "node-drag-end", node: TreeNodeType): void;
  (e: "node-drop", dragNode: TreeNodeType, dropNode: TreeNodeType, type: string): void;
  (e: "node-contextmenu", event: MouseEvent, node: TreeNodeType): void;
}

const emit = defineEmits<Emits>();

// --- Core state ---

const sizeClass = computed(() => `yd-tree--${props.size}`);

const renderMode = computed(() => {
  if (props.treeConfig?.renderMode) return props.treeConfig.renderMode;
  return props.virtualConfig?.enabled ? "flat" : "recursive";
});

const expandedKeys = shallowRef<string[]>(props.expandConfig?.defaultExpandedKeys ?? []);
const selectedKeys = shallowRef<string[]>(props.selectConfig?.defaultSelectedKeys ?? []);

const expandedKeySet = computed(() => new Set(expandedKeys.value));
const selectedKeySet = computed(() => new Set(selectedKeys.value));

/**
 * 自定义字段名归一化（`treeConfig.rowField` / `treeConfig.childrenField`）。
 *
 * `TreeNodeType` 的公开形状固定是 `key` / `title` / `children`，而内部所有实现
 * （`nodeMap` / `parentMap` / 扁平化 / 拖拽 / 搜索）都直接读这几个字段名。
 * 与其把两个配置贯穿到十几处读取点（每处都要再判一次、极易漏），不如在**数据入口**
 * 归一化一次，下游完全不用改。
 *
 * ⚠️ 配置了自定义字段名时，事件回传的是归一化后的**浅拷贝**（原有字段全部保留，
 * 但对象身份与原数据不同）；**不配置时直接返回原数组**，身份与历史行为完全一致。
 */
function normalizeTreeData(
  list: TreeNodeType[],
  rowField: string | undefined,
  childrenField: string | undefined,
): TreeNodeType[] {
  if (!rowField && !childrenField) return list;
  const keyField = rowField ?? "key";
  const childKey = childrenField ?? "children";
  return list.map((node) => {
    const rawChildren = node[childKey] as TreeNodeType[] | undefined;
    return {
      ...node,
      key: (node[keyField] as string | undefined) ?? node.key,
      children: Array.isArray(rawChildren)
        ? normalizeTreeData(rawChildren, rowField, childrenField)
        : node.children,
    };
  });
}

const normalizedData = computed(() =>
  normalizeTreeData(props.data ?? [], props.treeConfig?.rowField, props.treeConfig?.childrenField),
);

const nodeMap = computed(() => buildNodeMap(normalizedData.value));
const parentMap = computed(() => buildParentMap(normalizedData.value));

// --- Shared template ref ---
const scrollContainer = ref<HTMLElement>();

// --- Composables ---

const virtual = useTreeVirtual({
  data: () => normalizedData.value,
  expandedKeySet: () => expandedKeySet.value,
  virtualConfig: () => props.virtualConfig,
  nodeMap: () => nodeMap.value,
  scrollContainer,
});

const check = useTreeCheck({
  nodeMap: () => nodeMap.value,
  parentMap: () => parentMap.value,
  checkStrictly: () => props.checkConfig?.checkStrictly ?? false,
  onCheckChange: (keys) => emit("check-change", keys),
});

// Sync default checked keys
if (props.checkConfig?.defaultCheckedKeys) {
  check.setCheckedKeysFromOutside(props.checkConfig.defaultCheckedKeys);
}

const drag = useTreeDrag({
  virtualEnabled: () => props.virtualConfig?.enabled ?? false,
  onDragStart: (node) => emit("node-drag-start", node),
  onDragOver: (node) => emit("node-drag-over", node),
  onDragEnd: (node) => emit("node-drag-end", node),
  onDrop: (dNode, tNode, type) => emit("node-drop", dNode, tNode, type),
  scrollContainer,
});

// --- Template-facing aliases (composable outputs are accessed via these) ---
const virtualScrollContainerHeight = virtual.virtualScrollContainerHeight;
const totalHeight = virtual.totalHeight;
const startIndex = virtual.startIndex;
const rowHeight = virtual.rowHeight;
const handleScroll = virtual.handleScroll;
const _handleContainerDragOver = drag.handleContainerDragOver;
const handleDragStart = drag.handleDragStart;
const handleDragOver = drag.handleDragOver;
const handleDragEnd = drag.handleDragEnd;
const handleDrop = drag.handleDrop;

// --- Context menu ---

const contextMenuVisible = shallowRef(false);
const contextMenuX = shallowRef(0);
const contextMenuY = shallowRef(0);
const contextMenuNode = shallowRef<TreeNodeType | null>(null);

// --- Search ---

const _searchCache = new Map<string, Set<string>>();
const searchMatchKeys = computed(() => {
  const query = props.searchValue?.trim().toLowerCase();
  if (!query) return new Set<string>();
  const cached = _searchCache.get(query);
  if (cached) return cached;
  const matches = new Set<string>();
  const stack = [...normalizedData.value];
  while (stack.length > 0) {
    const node = stack.pop()!;
    if (node.title?.toLowerCase().includes(query)) matches.add(node.key);
    if (node.children) {
      for (let i = node.children.length - 1; i >= 0; i--) stack.push(node.children[i]!);
    }
  }
  if (_searchCache.size > 50) {
    const firstKey = _searchCache.keys().next().value;
    if (firstKey !== undefined) _searchCache.delete(firstKey);
  }
  _searchCache.set(query, matches);
  return matches;
});

function collectAncestorKeys(targetKeys: string[]): Set<string> {
  const ancestors = new Set<string>();
  const map = parentMap.value;
  for (const key of targetKeys) {
    let current = map.get(key);
    while (current) {
      if (!expandedKeySet.value.has(current)) ancestors.add(current);
      current = map.get(current);
    }
  }
  return ancestors;
}

watch(
  () => props.searchValue,
  (val) => {
    if (!val?.trim()) return;
    const matchedKeys = [...searchMatchKeys.value];
    if (matchedKeys.length === 0) return;
    const ancestors = collectAncestorKeys(matchedKeys);
    if (ancestors.size > 0) {
      expandedKeys.value = [...new Set([...expandedKeys.value, ...ancestors])];
    }
  },
);

// --- Display nodes ---

const _lastChildKeySet = computed(() => {
  const keys = new Set<string>();
  for (const [, node] of nodeMap.value) {
    if (node.children && node.children.length > 0) {
      const lastChild = node.children[node.children.length - 1];
      if (lastChild) keys.add(lastChild.key);
    }
  }
  const data = normalizedData.value;
  if (data && data.length > 0) keys.add(data[data.length - 1]!.key);
  return keys;
});

const displayNodes = computed(() => {
  const list = virtual.visibleNodes.value;
  const lastChildKeys = _lastChildKeySet.value;
  return list.map((n) => ({ node: n, level: n.level, isLast: lastChildKeys.has(n.key) }));
});

// --- Tree context ---

const _treeContext = computed(() =>
  markRaw<TreeContext>({
    indent: props.indent,
    showCheckbox: props.checkConfig?.showCheckbox ?? false,
    checkStrictly: props.checkConfig?.checkStrictly ?? false,
    showIcon: props.treeConfig?.showIcon ?? false,
    showLine: props.treeConfig?.showLine ?? false,
    animate: props.expandConfig?.animate ?? true,
    loadFunction: props.loadConfig?.loadMethod,
    loadingText: props.loadConfig?.loadingText ?? "",
    draggable: props.dragConfig?.draggable ?? false,
    contextMenuItems: props.contextMenuItems,
    searchValue: props.searchValue,
    renderMode: renderMode.value,
  }),
);

// checked / indeterminate 的 Set 与 expandedKeySet / selectedKeySet 同样做成
// computed —— commonNodeProps 每次重算都在 new Set，节点多时是 O(n) 重复开销
const checkedKeySet = computed(() => new Set(check.checkedKeys.value));
const indeterminateKeySet = computed(() => new Set(check.indeterminateKeys.value));

const commonNodeProps = computed(() => ({
  treeContext: _treeContext.value,
  expandedKeys: expandedKeys.value,
  selectedKeys: selectedKeys.value,
  checkedKeys: check.checkedKeys.value,
  indeterminateKeys: check.indeterminateKeys.value,
  expandedKeySet: expandedKeySet.value,
  selectedKeySet: selectedKeySet.value,
  checkedKeySet: checkedKeySet.value,
  indeterminateKeySet: indeterminateKeySet.value,
  // 默认开：只有显式写 false 才关（历史行为恒渲染半选态）
  showIndeterminate: props.checkConfig?.showIndeterminate !== false,
  searchMatchKeys: searchMatchKeys.value,
}));

// --- Event handlers ---

function handleSelect(node: TreeNodeType) {
  const selectable = props.selectConfig?.selectable ?? true;
  if (!selectable || node.disabled) return;

  // `selectMode` 此前只声明、从未读取（恒按单选覆盖）⇒ 多选配置静默无效。
  const mode = props.selectConfig?.selectMode ?? "single";
  if (mode === "multiple") {
    const next = new Set(selectedKeys.value);
    if (next.has(node.key)) next.delete(node.key);
    else next.add(node.key);
    selectedKeys.value = Array.from(next);
  } else {
    selectedKeys.value = [node.key];
  }

  emit("select", node, selectedKeys.value);
  emit("select-change", selectedKeys.value);
}

function handleLoadComplete(key: string, children: TreeNodeType[]) {
  // 不写 nodeMap 缓存对象：nodeMap 是 props.data 的 computed 投影，直接改
  // 缓存内的节点不会让 displayNodes 依赖链失效（vue ≥3.5.46 下子树不渲染）。
  // 重建数据数组，走 normalizedData → nodeMap → displayNodes 的正常失效路径。
  const attach = (nodes: TreeNodeType[]): TreeNodeType[] =>
    nodes.map((node) => {
      if (node.key === key) return { ...node, children };
      return node.children?.length ? { ...node, children: attach(node.children) } : node;
    });
  props.data.splice(0, props.data.length, ...attach(props.data));
}

function handleToggle(node: TreeNodeType) {
  const accordion = props.treeConfig?.accordion ?? false;
  const s = new Set(expandedKeys.value);
  const wasExpanded = s.has(node.key);

  if (accordion) {
    const parentKey = parentMap.value.get(node.key);
    if (parentKey) {
      const parent = nodeMap.value.get(parentKey);
      if (parent?.children) {
        for (const child of parent.children) {
          if (child.key !== node.key) s.delete(child.key);
        }
      }
    } else if (normalizedData.value.length > 0) {
      for (const root of normalizedData.value) {
        if (root.key !== node.key) s.delete(root.key);
      }
    }
  }

  if (wasExpanded) s.delete(node.key);
  else s.add(node.key);

  if (wasExpanded === s.has(node.key) && !accordion) return;

  expandedKeys.value = Array.from(s);
  emit("expand", node, expandedKeys.value);
  emit("expand-change", expandedKeys.value);
}

function handleCheck(key: string, checked: boolean) {
  check.handleCheck(key, checked);
  const node = nodeMap.value.get(key);
  if (node) emit("check", node, check.checkedKeys.value);
}

function handleNodeContextmenu(event: MouseEvent, node: TreeNodeType) {
  contextMenuNode.value = node;
  if (props.contextMenuItems && props.contextMenuItems.length > 0) {
    event.preventDefault();
    contextMenuX.value = event.clientX;
    contextMenuY.value = event.clientY;
    contextMenuVisible.value = true;
  }
  emit("node-contextmenu", event, node);
}

function handleContextMenuSelect(_item: ContextMenuItem) {}

// --- Keyboard navigation ---

function _scrollNodeIntoView(index: number) {
  if (!props.virtualConfig?.enabled || !scrollContainer.value) return;
  const nodeTop = index * virtual.rowHeight.value;
  const nodeBottom = nodeTop + virtual.rowHeight.value;
  const viewTop = scrollContainer.value.scrollTop;
  const viewBottom = viewTop + scrollContainer.value.clientHeight;
  if (nodeTop < viewTop) {
    scrollContainer.value.scrollTop = nodeTop;
  } else if (nodeBottom > viewBottom) {
    scrollContainer.value.scrollTop = nodeBottom - scrollContainer.value.clientHeight;
  }
}

function handleKeydown(event: KeyboardEvent) {
  const { key } = event;
  const flatList = virtual.flatNodes.value;
  if (!flatList.length) return;

  const currentIdx =
    selectedKeys.value.length > 0
      ? (virtual.flatNodeIndexMap.value.get(selectedKeys.value[0]!) ?? -1)
      : -1;

  function _selectNode(idx: number) {
    const node = flatList[idx];
    if (!node) return;
    selectedKeys.value = [node.key];
    emit("select", node, selectedKeys.value);
    emit("select-change", selectedKeys.value);
    _scrollNodeIntoView(idx);
  }

  switch (key) {
    case "ArrowDown": {
      event.preventDefault();
      _selectNode(Math.min(currentIdx + 1, flatList.length - 1));
      break;
    }
    case "ArrowUp": {
      event.preventDefault();
      _selectNode(Math.max(currentIdx - 1, 0));
      break;
    }
    case "ArrowRight": {
      event.preventDefault();
      if (currentIdx >= 0) {
        const node = flatList[currentIdx];
        if (node && node.children && !expandedKeySet.value.has(node.key)) {
          handleToggle(node);
        }
      }
      break;
    }
    case "ArrowLeft": {
      event.preventDefault();
      if (currentIdx >= 0) {
        const node = flatList[currentIdx];
        if (node && expandedKeySet.value.has(node.key)) {
          handleToggle(node);
        }
      }
      break;
    }
    case "Home": {
      event.preventDefault();
      _selectNode(0);
      break;
    }
    case "End": {
      event.preventDefault();
      _selectNode(flatList.length - 1);
      break;
    }
    case " ": {
      event.preventDefault();
      if (currentIdx >= 0 && props.checkConfig?.showCheckbox) {
        const node = flatList[currentIdx];
        if (node && !node.disabled) {
          handleCheck(node.key, !checkedKeySet.value.has(node.key));
        }
      }
      break;
    }
    case "Enter": {
      event.preventDefault();
      if (currentIdx >= 0) {
        const node = flatList[currentIdx];
        if (node) handleToggle(node);
      }
      break;
    }
  }
}

// --- Setter methods ---

async function scrollToNode(key: string) {
  let nodeIndex = virtual.flatNodeIndexMap.value.get(key) ?? -1;
  if (nodeIndex === -1) {
    const ancestors = collectAncestorKeys([key]);
    if (ancestors.size > 0) {
      expandedKeys.value = [...expandedKeys.value, ...ancestors];
    }
    await nextTick();
    nodeIndex = virtual.flatNodeIndexMap.value.get(key) ?? -1;
  }
  if (nodeIndex === -1) return;
  if (props.virtualConfig?.enabled && scrollContainer.value) {
    scrollContainer.value.scrollTop = nodeIndex * virtual.rowHeight.value;
  } else {
    await nextTick();
    const container = scrollContainer.value;
    if (!container) return;
    const nodeEl = container.querySelector(`[data-node-key="${key}"]`) as HTMLElement | null;
    if (nodeEl) nodeEl.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
}

function setCheckedKeys(keys: string[]) {
  check.setCheckedKeys(keys);
}

async function setSelectedKeys(
  keys: string[],
  options?: { expandParents?: boolean; scroll?: boolean },
) {
  const { expandParents = false, scroll = false } = options ?? {};
  if (expandParents && keys.length > 0) {
    const ancestors = collectAncestorKeys(keys);
    if (ancestors.size > 0) {
      expandedKeys.value = [...expandedKeys.value, ...ancestors];
    }
  }
  selectedKeys.value = [...keys];
  emit("select-change", selectedKeys.value);
  if (scroll && keys.length > 0) {
    await nextTick();
    await scrollToNode(keys[0]!);
  }
}

function setExpandedKeys(keys: string[]) {
  expandedKeys.value = [...keys];
  emit("expand-change", expandedKeys.value);
}

// --- Initialization ---

if (props.treeConfig?.defaultExpandAll) {
  expandedKeys.value = Array.from(nodeMap.value.keys());
}

watch(
  [
    () => props.expandConfig?.defaultExpandedKeys,
    () => props.checkConfig?.defaultCheckedKeys,
    () => props.selectConfig?.defaultSelectedKeys,
  ],
  ([expKeys, chkKeys, selKeys]) => {
    if (expKeys) expandedKeys.value = [...expKeys];
    if (chkKeys) check.setCheckedKeysFromOutside(chkKeys);
    if (selKeys) selectedKeys.value = [...selKeys];
  },
);

// --- Cleanup ---

onBeforeUnmount(() => {
  virtual.cleanup();
  drag.cleanup();
});

// --- Expose ---

defineExpose({
  expandAll: () => {
    expandedKeys.value = Array.from(nodeMap.value.keys());
  },
  collapseAll: () => {
    expandedKeys.value = [];
  },
  getSelectedKeys: () => [...selectedKeys.value],
  getCheckedKeys: () => [...check.checkedKeys.value],
  getExpandedKeys: () => [...expandedKeys.value],
  getIndeterminateKeys: () => [...check.indeterminateKeys.value],
  scrollToNode,
  setCheckedKeys,
  setSelectedKeys,
  setExpandedKeys,
});
</script>
