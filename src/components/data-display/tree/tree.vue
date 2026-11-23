<template>
  <div
    ref="treeRoot"
    :class="cn('yd-tree', sizeClass, striped && 'yd-tree--striped', bordered && 'yd-tree--border')"
    :style="{
      height: virtualConfig?.enabled
        ? typeof virtualConfig.height === 'number'
          ? `${virtualConfig.height}px`
          : virtualConfig.height
        : undefined,
    }"
    role="tree"
    :aria-label="ariaLabel"
    :aria-multiselectable="selectConfig?.selectMode === 'multiple' ? 'true' : undefined"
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
              @load-error="handleLoadError"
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
            @load-error="handleLoadError"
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
            @load-error="handleLoadError"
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

export interface YdTreeConfig {
  rowField?: string;
  childrenField?: string;
  defaultExpandAll?: boolean;
  accordion?: boolean;
  showLine?: boolean;
  showIcon?: boolean;
  renderMode?: "flat" | "recursive";
}

export interface SelectConfig {
  selectable?: boolean;
  selectMode?: "single" | "multiple";
  defaultSelectedKeys?: string[];
}

export interface CheckConfig {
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

export interface DragConfig {
  draggable?: boolean;
}

export interface ExpandConfig {
  defaultExpandedKeys?: string[];
  animate?: boolean;
}

export interface LoadConfig {
  loadMethod?: (node: TreeNodeType) => Promise<TreeNodeType[]>;
  loadingText?: string;
}

export interface VirtualConfig {
  enabled?: boolean;
  height?: string | number;
  rowHeight?: number;
  overscan?: number;
  chunkSize?: number;
}

interface Props {
  data?: TreeNodeType[];
  treeConfig?: YdTreeConfig;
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
  /** 树的名称（`role="tree"` 要求可访问名），默认取 i18n `tree.ariaLabel` */
  ariaLabel?: string;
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
  (e: "context-menu-select", item: ContextMenuItem, node: TreeNodeType): void;
  (e: "load-error", key: string, error: unknown, node: TreeNodeType): void;
}

const emit = defineEmits<Emits>();

// --- Core state ---

const sizeClass = computed(() => `yd-tree--${props.size}`);
const ariaLabel = computed(() => props.ariaLabel || t("tree.ariaLabel"));

const renderMode = computed(() => {
  if (props.treeConfig?.renderMode) return props.treeConfig.renderMode;
  return props.virtualConfig?.enabled ? "flat" : "recursive";
});

const expandedKeys = shallowRef<string[]>(props.expandConfig?.defaultExpandedKeys ?? []);
const selectedKeys = shallowRef<string[]>(props.selectConfig?.defaultSelectedKeys ?? []);

// 用户已交互标记：一旦置位，default*Keys 的响应式变化不再覆盖运行期状态。
// 交互入口 = 点击（select/toggle/check）、键盘导航、expose setter。
let _userInteracted = false;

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

/**
 * 懒加载得到的子树，按节点 key 缓存。
 *
 * ⚠️ 不能写回 `props.data`：那是父组件持有的数组，`splice` + `push` 会静默改写
 * 父状态（父组件 data 快照凭空多出子节点，且 Vue 的 props 只读警告不触发）。
 * 内部覆盖层同时让组件保持响应式：缓存变化 → normalizedData 失效 → 正常重渲染。
 * 父组件替换 `props.data` 时清空缓存，避免旧 key 的新旧子树串味。
 */
const lazyChildren = ref(new Map<string, TreeNodeType[]>());

/**
 * 把懒加载缓存合并进归一化后的树。
 *
 * 缓存命中时用缓存子树替换节点 children，并**只重建命中路径上的对象**
 * （未命中的节点保持原引用，避免整棵树每次渲染都换身份、连带子树重渲染）。
 * 缓存为空时直接返回原数组 —— 不开懒加载的场景零额外开销。
 */
function applyLazyChildren(
  list: TreeNodeType[],
  cache: Map<string, TreeNodeType[]>,
  rowField: string | undefined,
  childrenField: string | undefined,
): TreeNodeType[] {
  if (cache.size === 0) return list;
  let changed = false;
  const next = list.map((node) => {
    const children = node.children as TreeNodeType[] | undefined;
    const patched = children?.length
      ? applyLazyChildren(children, cache, rowField, childrenField)
      : children;
    const cached = cache.get(node.key);
    if (cached) {
      changed = true;
      return {
        ...node,
        children: normalizeTreeData(cached, rowField, childrenField),
      };
    }
    if (patched !== children) {
      changed = true;
      return { ...node, children: patched };
    }
    return node;
  });
  return changed ? next : list;
}

const normalizedData = computed(() =>
  applyLazyChildren(
    normalizeTreeData(
      props.data ?? [],
      props.treeConfig?.rowField,
      props.treeConfig?.childrenField,
    ),
    lazyChildren.value,
    props.treeConfig?.rowField,
    props.treeConfig?.childrenField,
  ),
);

const nodeMap = computed(() => buildNodeMap(normalizedData.value));
const parentMap = computed(() => buildParentMap(normalizedData.value));

// --- Shared template ref ---
const scrollContainer = ref<HTMLElement>();
/** 组件根元素：非虚拟模式下 `scrollToNode` 没有专用滚动容器，用它作为查找作用域 */
const treeRoot = ref<HTMLElement>();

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

/**
 * 搜索结果缓存。
 *
 * ⚠️⚠️ 键必须含**数据身份**，不能只有 query（第九十三轮）。
 * 只看 query 时，树数据被替换（重新拉取 / 增删节点 / 切到另一棵树复用了同一实例）
 * 而搜索词未变，computed 会命中旧 Set → 高亮与祖先自动展开都按**旧树**的键判定：
 * 新数据里匹配的节点不高亮、旧数据里匹配的键又去展开已不存在的路径。
 * `normalizedData` 每次数据变化都会产生新数组引用，直接用它作为身份即可。
 */
const _searchCache = new WeakMap<TreeNodeType[], Map<string, Set<string>>>();
const searchMatchKeys = computed(() => {
  const query = props.searchValue?.trim().toLowerCase();
  if (!query) return new Set<string>();
  const data = normalizedData.value;
  let byQuery = _searchCache.get(data);
  if (!byQuery) {
    byQuery = new Map();
    _searchCache.set(data, byQuery);
  }
  const cached = byQuery.get(query);
  if (cached) return cached;
  const matches = new Set<string>();
  const stack = [...data];
  while (stack.length > 0) {
    const node = stack.pop()!;
    if (node.title?.toLowerCase().includes(query)) matches.add(node.key);
    if (node.children) {
      for (let i = node.children.length - 1; i >= 0; i--) stack.push(node.children[i]!);
    }
  }
  if (byQuery.size > 50) {
    const firstKey = byQuery.keys().next().value;
    if (firstKey !== undefined) byQuery.delete(firstKey);
  }
  byQuery.set(query, matches);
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

// ⚠️ 必须同时监听「匹配集合」而不只是 `searchValue`（第九十三轮）：数据被整体替换
//（重新拉取 / 切库）而搜索词未变时，新数据的匹配节点与旧数据毫无关系，只盯搜索词
// 就永远不会展开新树的祖先 —— 表现为「换了数据后搜索像是失效了」。
// `searchMatchKeys` 依赖 `normalizedData`，数据变化必然产生新 Set，可作触发源。
watch(
  [() => props.searchValue, searchMatchKeys],
  ([val, matched]) => {
    if (!val?.trim()) return;
    if (matched.size === 0) return;
    const ancestors = collectAncestorKeys([...matched]);
    if (ancestors.size > 0) {
      expandedKeys.value = [...new Set([...expandedKeys.value, ...ancestors])];
    }
  },
  // ⚠️ `immediate` 不可省（第九十三轮）：挂载时就带 `searchValue` 的场景
  //（深链接回放 / 搜索框状态被父组件持久化后恢复）此前**完全不会**展开祖先分支，
  // 树渲染成全部折叠 —— 高亮其实已由 `searchMatchKeys` 生效，只是全都看不见。
  { immediate: true },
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
  _userInteracted = true;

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
  // 只写内部缓存，绝不改 props.data —— 后者会静默污染父组件持有的数组。
  // 换一个新 Map 触发 ref 失效（对同一 Map set 不会让 computed 重算）。
  const next = new Map(lazyChildren.value);
  next.set(key, children);
  lazyChildren.value = next;
}

function handleLoadError(key: string, error: unknown, node: TreeNodeType) {
  emit("load-error", key, error, node);
}

function handleToggle(node: TreeNodeType) {
  _userInteracted = true;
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
  _userInteracted = true;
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

function handleContextMenuSelect(item: ContextMenuItem) {
  if (contextMenuNode.value) {
    emit("context-menu-select", item, contextMenuNode.value);
  }
  contextMenuVisible.value = false;
}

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
  _userInteracted = true;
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
    // ⚠️ `scrollContainer` 只在**虚拟滚动模式**下绑定（模板里是 `v-else-if`），
    // 非虚拟模式下恒为 undefined。旧写法直接 `if (!container) return` ——
    // 于是 `scrollToNode()` 这个公开方法在默认配置下**完全是 no-op**：
    // 不滚动、不报错，节点明明在 DOM 里（实测 `scrollIntoView` 零调用）。
    // 回落容器用组件根元素，两种模式共用同一段查找逻辑。
    const container = scrollContainer.value ?? treeRoot.value;
    if (!container) return;
    // `key` 是 `scrollToNode(key: string)` 的入参（消费者可控，key 本身也可能是任意字符串）。
    // 拼进属性选择器有两种坏结果：含 `"` 会提前闭合引号 → **选择器静默失效**（不滚动、无报错）；
    // 含 `[` / `>>` 等直接抛 `DOMException`。`CSS.escape` 只解决前者，且在
    // happy-dom（测试环境）的属性选择器解析器上仍会被判非法。
    // 用属性值**全等比较**彻底绕开选择器语法，任何 key 都安全。
    const nodeEl = Array.from(container.querySelectorAll<HTMLElement>("[data-node-key]")).find(
      (el) => el.dataset.nodeKey === key,
    );
    if (nodeEl) nodeEl.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
}

function setCheckedKeys(keys: string[]) {
  _userInteracted = true;
  check.setCheckedKeys(keys);
}

async function setSelectedKeys(
  keys: string[],
  options?: { expandParents?: boolean; scroll?: boolean },
) {
  _userInteracted = true;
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
  _userInteracted = true;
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
    // "default" 只表达初始值：用户已交互（或已通过 expose setter 设置）后，
    // 父组件重渲导致的数组引用变化不得把运行期状态整体重置。
    if (_userInteracted) return;
    if (expKeys) expandedKeys.value = [...expKeys];
    if (chkKeys) check.setCheckedKeysFromOutside(chkKeys);
    if (selKeys) selectedKeys.value = [...selKeys];
  },
);

// 父组件整体替换数据时丢弃懒加载缓存：旧 key 的子树对新数据无意义，
// 留着会让新数据树上同名 key 的节点凭空长出旧子节点。
watch(
  () => props.data,
  () => {
    if (lazyChildren.value.size) lazyChildren.value = new Map();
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
