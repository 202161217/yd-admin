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
    :aria-activedescendant="activeDescendantId"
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
import { computed, markRaw, nextTick, onBeforeUnmount, ref, shallowRef, useId, watch } from "vue";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import { cn } from "../../../utils/core";
import { buildNodeMap, buildParentMap } from "../../../utils/tree-utils";
import { scrollBehavior } from "../../../utils/prefers-reduced-motion";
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

/**
 * 键盘导航游标（与选中状态无关）。
 *
 * 根元素是 `tabindex="0"` 的焦点落点，方向键只移动这个游标并通过
 * `aria-activedescendant` 告知读屏，不改 `selectedKeys` —— APG tree 模式里
 * 「移动焦点」与「选中」是两个动作，混为一谈会让方向键顺带改写消费者的选中值。
 */
const focusedKey = ref<string | undefined>(undefined);
const treeIdPrefix = `yd-tree-${useId()}`;
const activeDescendantId = computed(() =>
  focusedKey.value === undefined ? undefined : `${treeIdPrefix}-node-${focusedKey.value}`,
);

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
/**
 * 递归剔除 `null` 数组项（**含所有层级**）。
 *
 * 顶层过滤挡不住子级：`tree-node.ts` 在递归渲染子节点时读 `child.key`，
 * 子级里的 `null` 直接抛 `Cannot read properties of null (reading 'key')`。
 * 实测默认用法（不配 `fieldMapping`）下 `children: [{...}, null]` 挂载即崩 ——
 * 原先的 `normalizeTreeData` 在「无 fieldMapping」时提前 `return items`，
 * 递归根本没执行。
 *
 * 无 null 时返回**原引用**：文档承诺不配置字段名时数据身份与历史行为一致。
 */
function pruneNullNodes(list: TreeNodeType[]): TreeNodeType[] {
  let changed = false;
  const result: TreeNodeType[] = [];
  for (const node of list) {
    if (!node) {
      changed = true;
      continue;
    }
    if (Array.isArray(node.children)) {
      const children = pruneNullNodes(node.children);
      if (children !== node.children) {
        result.push({ ...node, children });
        changed = true;
        continue;
      }
    }
    result.push(node);
  }
  return changed ? result : list;
}

function normalizeTreeData(
  list: TreeNodeType[],
  rowField: string | undefined,
  childrenField: string | undefined,
): TreeNodeType[] {
  // 数组项为 `null`（后端稀疏结果、`any` 化的接口层）时 `node[childKey]` 直接抛
  // TypeError，整棵树挂载即崩。必须在两条返回路径**之前**过滤，否则无 fieldMapping
  // 的默认用法（直接 `return list`）仍是裸数组。
  const items = Array.isArray(list) ? pruneNullNodes(list) : [];
  if (!rowField && !childrenField) return items;
  const keyField = rowField ?? "key";
  const childKey = childrenField ?? "children";
  return items.map((node) => {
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
 * 父组件正在加载的节点 key。
 *
 * 加载从 `tree-node` 上移到父组件，是因为除「点击展开图标」外还有几条程序化展开
 * 入口（键盘 Enter / ArrowRight、expose 的 `setExpandedKeys` / `expandAll`），它们
 * 全都汇合在 `handleToggle` 上 —— 加载留在子节点里，这些入口展开懒节点后永远是空的。
 *
 * 用 Set 兼作去重：请求在途时重复展开不会重复调用 `loadMethod`。每次变化都换新
 * Set —— 对同一 Set 增删不会让 `computed` / props 感知到变化。
 */
const loadingKeys = ref(new Set<string>());

/** 数据代次：整棵树被替换时递增，让替换前发出的请求全部失效（同代次内并发互不影响） */
let lazyDataGeneration = 0;

/**
 * 把懒加载缓存合并进归一化后的树。
 *
 * 缓存命中时用缓存子树替换节点 children，并**只重建命中路径上的对象**
 * （未命中的节点保持原引用，避免整棵树每次渲染都换身份、连带子树重渲染）。
 * 命中后仍继续下探合并结果，让多级懒加载的深层缓存同样生效。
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
      // ⚠️ 合并出的子树必须**再递归一次**：缓存里的子节点自身也可能有缓存条目
      // （三级以上懒加载）。只做一层「命中即替换」，深层懒节点加载完成后
      // normalizedData 仍是空的 —— 实测 c1 的 loadMethod 已 resolve、缓存里也有 c1，
      // 但渲染树上 c1 的子节点永远是空的。
      return {
        ...node,
        children: applyLazyChildren(
          normalizeTreeData(cached, rowField, childrenField),
          cache,
          rowField,
          childrenField,
        ),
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
  flatModeActive: () => renderMode.value === "flat",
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
    // `""` 是合法 key：真值判据会在空串祖先处停住，匹配节点之上的层级不再展开。
    let current = map.get(key);
    while (current !== undefined) {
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
    // 加载统一在父组件的 handleToggle / loadChildrenIfNeeded 里完成，
    // 让键盘、expose 等程序化展开入口与点击图标行为一致。
    loadingKeys: loadingKeys.value,
    parentHandlesLoad: true,
    draggable: props.dragConfig?.draggable ?? false,
    contextMenuItems: props.contextMenuItems,
    searchValue: props.searchValue,
    renderMode: renderMode.value,
    // 两者配合根节点的 aria-activedescendant：节点据此取 id 与键盘游标态
    focusedKey: focusedKey.value,
    idPrefix: treeIdPrefix,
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

/**
 * 展开一个懒节点前按需拉取子节点。
 *
 * 与 `tree-node` 的 `isLeaf` 判定保持一致：`isLeaf === true` 不加载；已有 children
 * 不加载；只有 `isLeaf === false`（或未声明但配了 `loadMethod`）才走加载。
 * 失败只派发 `load-error`，不向上抛 —— 调用方多在事件回调里，reject 会变成
 * unhandled rejection。
 */
async function loadChildrenIfNeeded(node: TreeNodeType): Promise<void> {
  const loadMethod = props.loadConfig?.loadMethod;
  if (!loadMethod) return;
  if (node.isLeaf === true) return;
  if (node.children && node.children.length > 0) return;
  if (loadingKeys.value.has(node.key)) return;
  // 已加载过的节点再次展开直接用缓存，不重复请求
  if (lazyChildren.value.has(node.key)) return;

  // 记录**数据代次**而非请求序号：并发请求（不同节点）之间不得互相作废。
  // 用请求序号会让「后发起的请求」取消「先发起的请求」，实测二级懒加载因此拿不到子节点。
  const generation = lazyDataGeneration;
  const next = new Set(loadingKeys.value);
  next.add(node.key);
  loadingKeys.value = next;
  try {
    const children = await loadMethod(node);
    // 整棵树已被替换：结果属于旧数据树，直接丢弃
    if (generation !== lazyDataGeneration) return;
    handleLoadComplete(node.key, children);
  } catch (error: unknown) {
    if (generation !== lazyDataGeneration) return;
    handleLoadError(node.key, error, node);
  } finally {
    // 无条件清理自己的 key：过期结果也要释放加载态，否则节点会永久卡住
    const done = new Set(loadingKeys.value);
    done.delete(node.key);
    loadingKeys.value = done;
  }
}

/**
 * 为一批**新展开**的 key 补触发懒加载。
 *
 * `setExpandedKeys` 是整体赋值，不经过 `handleToggle`，不会自然触达
 * `loadChildrenIfNeeded` —— 不补这一下，程序化展开的懒节点永远是空的。
 */
function loadForExpandedKeys(previous: readonly string[], next: readonly string[]) {
  const before = new Set(previous);
  for (const key of next) {
    if (before.has(key)) continue;
    const node = nodeMap.value.get(key);
    if (node) void loadChildrenIfNeeded(node);
  }
}

function handleToggle(node: TreeNodeType) {
  _userInteracted = true;
  const accordion = props.treeConfig?.accordion ?? false;
  const s = new Set(expandedKeys.value);
  const wasExpanded = s.has(node.key);

  if (accordion) {
    const parentKey = parentMap.value.get(node.key);
    // `""` 是合法 key：真值判据会把「父节点是空串」误判成根节点，
    // 于是手风琴收起的是一批根节点，而不是该节点的兄弟。
    if (parentKey != null) {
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

  const willExpand = !wasExpanded;
  expandedKeys.value = Array.from(s);
  emit("expand", node, expandedKeys.value);
  emit("expand-change", expandedKeys.value);
  // 只在「展开」时按需加载；折叠不发请求
  if (willExpand) void loadChildrenIfNeeded(node);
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

  /**
   * 游标起点：优先运行期的 `focusedKey`，其次已选中项，最后首项。
   *
   * 旧实现直接拿 `selectedKeys[0]` 当游标 —— 于是「移动焦点」与「改变选中」
   * 被绑成同一件事：方向键会 emit `select`/`select-change` 改写消费者的选中值，
   * 且在 `selectable: false` 时仍然如此（鼠标点击走 `handleSelect` 会被拦，
   * 键盘这条通道绕过了那条判据）。
   */
  const currentIdx = (() => {
    if (focusedKey.value !== undefined) {
      const at = virtual.flatNodeIndexMap.value.get(focusedKey.value);
      if (at !== undefined) return at;
    }
    if (selectedKeys.value.length > 0) {
      const at = virtual.flatNodeIndexMap.value.get(selectedKeys.value[0]!);
      if (at !== undefined) return at;
    }
    return -1;
  })();

  /** 把游标移到 `idx`；`idx` 越界或落在禁用节点上时返回 false */
  function _focusNode(idx: number): boolean {
    const node = flatList[idx];
    if (!node || node.disabled) return false;
    focusedKey.value = node.key;
    _scrollNodeIntoView(idx);
    return true;
  }

  /** 沿 `step` 找到下一个可聚焦节点（跳过 disabled，到边界即停） */
  function _focusNext(from: number, step: 1 | -1): boolean {
    for (let i = from + step; i >= 0 && i < flatList.length; i += step) {
      if (_focusNode(i)) return true;
    }
    return false;
  }

  switch (key) {
    case "ArrowDown": {
      event.preventDefault();
      _focusNext(currentIdx === -1 ? -1 : currentIdx, 1);
      break;
    }
    case "ArrowUp": {
      event.preventDefault();
      if (currentIdx === -1) {
        _focusNext(flatList.length, -1);
      } else {
        _focusNext(currentIdx, -1);
      }
      break;
    }
    case "ArrowRight": {
      event.preventDefault();
      if (currentIdx >= 0) {
        const node = flatList[currentIdx];
        // 懒节点没有 children，不能拿 `node.children` 当可展开判据 —— 否则键盘
        // 永远展不开一个懒节点（点击图标不受影响，是独立通道）。
        const expandable = !!node?.children?.length || node?.isLeaf === false;
        if (node && expandable && !expandedKeySet.value.has(node.key)) {
          handleToggle(node);
        } else if (node && expandedKeySet.value.has(node.key)) {
          // 已展开：进入第一个子节点（与 ARIA tree 的 Right 语义一致）
          _focusNext(currentIdx, 1);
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
        } else {
          // 叶子/已折叠：回到父节点
          const parentKey = node ? parentMap.value.get(node.key) : undefined;
          if (parentKey !== undefined) {
            const at = virtual.flatNodeIndexMap.value.get(parentKey);
            if (at !== undefined) _focusNode(at);
          }
        }
      }
      break;
    }
    case "Home": {
      event.preventDefault();
      _focusNext(-1, 1);
      break;
    }
    case "End": {
      event.preventDefault();
      _focusNext(flatList.length, -1);
      break;
    }
    case " ": {
      event.preventDefault();
      if (currentIdx < 0) break;
      const node = flatList[currentIdx];
      if (!node || node.disabled) break;
      // 有复选框时空格是「勾选」，否则是「选中」—— 与 `tree-select` 的既有形状一致。
      // 方向键改为只移动游标后，这里若不补选中，纯键盘用户将没有任何选中通道。
      if (props.checkConfig?.showCheckbox) {
        handleCheck(node.key, !checkedKeySet.value.has(node.key));
      } else {
        handleSelect(node);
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
    if (nodeEl) nodeEl.scrollIntoView({ block: "nearest", behavior: scrollBehavior() });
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
  const previous = expandedKeys.value;
  expandedKeys.value = [...keys];
  emit("expand-change", expandedKeys.value);
  loadForExpandedKeys(previous, expandedKeys.value);
}

// --- Initialization ---

/**
 * 收集所有**非叶子**节点的 key（迭代 DFS，避免递归爆栈）。
 *
 * ⚠️ 只收父节点：把叶子也塞进展开集会让 `getExpandedKeys()` 返回一堆语义上
 * 「不可展开」的 key，与 `YdTable` 的 `collectAllParentKeys` 口径不一致。
 * ⚠️ 懒加载下**未加载**的节点不在结果里 —— 只能展开已加载的节点。
 */
function collectExpandableKeys(): string[] {
  const keys: string[] = [];
  const stack: TreeNodeType[] = [...normalizedData.value];
  while (stack.length > 0) {
    const node = stack.pop()!;
    const children = node.children;
    if (children && children.length > 0) {
      keys.push(node.key);
      for (const child of children) stack.push(child);
    }
  }
  return keys;
}

/**
 * `defaultExpandAll` 落定（只应用一次）。
 *
 * ⚠️ 数据还空着时不落定：异步树的 `data` 在挂载时是 `[]`，展开全部会收集到空集合 →
 * 之后数据到达也不再展开（「声明了但不生效」）。异步加载才是树的常态。
 * ⚠️ 用户已交互（或已通过 expose setter 设置）时不落定：迟到的数据不得覆盖运行期状态。
 */
let expandAllInitialized = false;

function initDefaultExpandAll() {
  if (expandAllInitialized) return;
  if (!props.treeConfig?.defaultExpandAll) return;
  if (_userInteracted) {
    expandAllInitialized = true;
    return;
  }
  if (normalizedData.value.length === 0) return;
  const keys = collectExpandableKeys();
  if (keys.length === 0) {
    // 全是叶子：无需展开，但已完成落定，避免后续每次数据变化都重算。
    expandAllInitialized = true;
    return;
  }
  // ⚠️ 直接写状态而不走 `expandAll()`：初始化不是用户操作，不应派发 `expand-change`。
  expandedKeys.value = keys;
  expandAllInitialized = true;
}

initDefaultExpandAll();

// 数据首次非空时补落定；已落定后不再触发（`watch` 每轮只做一次早退）。
watch(
  () => normalizedData.value.length,
  () => {
    initDefaultExpandAll();
    loadForInitiallyExpandedKeys();
  },
);

/**
 * `defaultExpandedKeys` 里点名了懒节点时补一次加载。
 *
 * 构造期就直接写 `expandedKeys` 了，但那时 `nodeMap` 还是空的；数据到达后若不补
 * 这一下，被点名的懒节点展开后**永远**是空的 —— 与 `setExpandedKeys` 同一个缺口。
 * 只在数据刚就绪时跑一次，之后交给 `handleToggle` / `setExpandedKeys`。
 */
let initialExpandLoadDone = false;
function loadForInitiallyExpandedKeys() {
  if (initialExpandLoadDone) return;
  if (normalizedData.value.length === 0) return;
  initialExpandLoadDone = true;
  if (_userInteracted) return;
  const keys = props.expandConfig?.defaultExpandedKeys;
  if (!keys || keys.length === 0) return;
  loadForExpandedKeys([], keys);
}

loadForInitiallyExpandedKeys();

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
    // 在途请求作废：其结果属于旧数据树，写进新树会让同名 key 长出旧子节点。
    // 递增代次即让所有已发出的请求在 resolve 时校验失败。
    if (loadingKeys.value.size) {
      lazyDataGeneration++;
      loadingKeys.value = new Set();
    }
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
    // 只展开已加载节点：懒节点此时没有 children，不在 collectExpandableKeys 的结果里
    expandedKeys.value = collectExpandableKeys();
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
