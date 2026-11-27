import {
  computed,
  defineComponent,
  h,
  markRaw,
  nextTick,
  ref,
  Transition,
  watch,
  type VNode,
} from "vue";
import { cn } from "../../../utils/core";
import type { ContextMenuItem } from "../../feedback/context-menu";
import YdIcon from "../../base/icon/icon.vue";

/** 拖拽放置位置：节点上方 / 节点下方 / 节点内部 */
export type DropPosition = "before" | "after" | "inner";

export interface TreeNodeType {
  key: string;
  title: string;
  children?: TreeNodeType[];
  disabled?: boolean;
  isLeaf?: boolean;
  loading?: boolean;
  /** Node icon */
  icon?: string;
  /** Expanded icon (overrides icon when expanded) */
  expandedIcon?: string;
  /** Collapsed icon (overrides icon when collapsed) */
  collapsedIcon?: string;
  /** Leaf node icon */
  leafIcon?: string;
  /** Prefix icon */
  prefixIcon?: string;
  /** Suffix icon */
  suffixIcon?: string;
  /** Prefix text */
  prefixText?: string;
  /** Suffix text */
  suffixText?: string;
  /** Custom data */
  [key: string]: unknown;
}

/**
 * Tree-level configuration bundled into a single object.
 * markRaw'd to prevent Vue from tracking it for reactivity —
 * these values never change during the tree's lifecycle.
 */
export interface TreeContext {
  indent: number;
  showCheckbox: boolean;
  checkStrictly: boolean;
  showIcon: boolean;
  showLine: boolean;
  animate: boolean;
  loadFunction: ((node: TreeNodeType) => Promise<TreeNodeType[]>) | undefined;
  /** 懒加载进行中显示的文案；为空则不渲染（节点左侧的 spinner 不受它影响） */
  loadingText: string;
  /**
   * 父组件正在加载的节点 key 集合。
   *
   * 由 `YdTree` 传入并随每次加载变化**替换成新 Set**（内容变化不触发渲染，
   * 只有对象身份变化才会）。独立使用 `YdTreeNode` 时不需要。
   */
  loadingKeys?: Set<string>;
  /**
   * 加载由父组件负责：为 `true` 时节点只派发 `toggle`，不再自行调用 `loadFunction`。
   *
   * 键盘 / expose 等程序化展开入口都汇合在父组件的 `handleToggle` 上，只有在父级
   * 统一加载才能让这些入口与点击图标产生同样的结果。独立使用时不传，节点自行加载。
   */
  parentHandlesLoad?: boolean;
  draggable: boolean;
  contextMenuItems: ContextMenuItem[];
  searchValue: string;
  /**
   * Rendering strategy:
   * - 'flat': Parent iterates flattened displayNodes; YdTreeNode must NOT recursively render children.
   * - 'recursive': Parent renders only root nodes; YdTreeNode recursively renders its own children.
   */
  renderMode: "flat" | "recursive";
  /**
   * 当前键盘焦点所在的节点 key（导航游标）。
   *
   * 与 `selectedKeys` 是两件事：方向键导航不改变选中状态（APG tree 模式），
   * 而根元素的 `aria-activedescendant` 必须指向这个游标对应的节点，
   * 否则读屏无法得知键盘停在哪一项。
   */
  focusedKey?: string;
  /**
   * treeitem 的 DOM id 前缀，由 `YdTree` 用 `useId()` 生成。
   *
   * 必须全局唯一（同页多棵树），否则 `aria-activedescendant` 会指到别的树的节点上。
   */
  idPrefix?: string;
}

export const YdTreeNode: ReturnType<typeof defineComponent> = defineComponent({
  name: "YdTreeNode",
  props: {
    node: { type: Object as () => TreeNodeType, required: true },
    level: { type: Number, default: 0 },
    treeContext: { type: Object as () => TreeContext, required: true },
    expandedKeys: { type: Array as () => string[], default: () => [] },
    selectedKeys: { type: Array as () => string[], default: () => [] },
    checkedKeys: { type: Array as () => string[], default: () => [] },
    indeterminateKeys: { type: Array as () => string[], default: () => [] },
    expandedKeySet: { type: Object as () => Set<string>, default: undefined },
    selectedKeySet: { type: Object as () => Set<string>, default: undefined },
    checkedKeySet: { type: Object as () => Set<string>, default: undefined },
    indeterminateKeySet: { type: Object as () => Set<string>, default: undefined },
    /**
     * 是否渲染半选态。
     *
     * 默认 `true`（历史行为恒开）—— 由 `CheckConfig.showIndeterminate !== false` 传入。
     * 关掉只影响**渲染**（DOM 的 `indeterminate` 与 checkbox 插槽的 `indeterminate` 字段），
     * 不影响 `checkedKeys` 的计算。
     */
    showIndeterminate: { type: Boolean, default: true },
    isLastChild: { type: Boolean, default: false },
    /** Set of keys whose title matches the search query */
    searchMatchKeys: {
      type: Object as () => Set<string>,
      default: undefined,
    },
  },
  emits: [
    "select",
    "toggle",
    "check",
    "load-complete",
    "load-error",
    "drag-start",
    "drag-over",
    "drag-end",
    "drop",
    "node-contextmenu",
  ],
  setup(props, { emit, slots }) {
    /**
     * ⚠️⚠️ 不能写 `const ctx = props.treeContext;`（第九十三轮）。
     *
     * 父组件 `tree.vue` 的 `_treeContext` 是 `computed(markRaw({...}))`：每次依赖
     * 变化都造一个**新对象**，旧对象永远不变。在 setup 执行期取一次快照，之后所有
     * 读到的都是**首次渲染那一刻**的值 —— 用户可见后果是「搜索框输入后高亮永不出
     * 现」（`searchValue` 恒为 `""`），而祖先自动展开却正常（那段在父组件里读
     * `props.searchValue`），看起来像搜索坏了。
     *
     * `markRaw` 让 `computed(() => props.treeContext)` 也救不了：外层 computed 会
     * 正确重算，但对象内部字段不是响应式的。必须**每次**读 `props.treeContext`。
     */
    const ctx = () => props.treeContext;
    const hasChildren = computed(() => !!props.node.children && props.node.children.length > 0);
    const isExpanded = computed(() => {
      const key = props.node.key;
      return props.expandedKeySet
        ? props.expandedKeySet.has(key)
        : (props.expandedKeys || []).includes(key);
    });
    const isSelected = computed(() => {
      const key = props.node.key;
      return props.selectedKeySet
        ? props.selectedKeySet.has(key)
        : (props.selectedKeys || []).includes(key);
    });
    const isChecked = computed(() => {
      const key = props.node.key;
      return props.checkedKeySet
        ? props.checkedKeySet.has(key)
        : (props.checkedKeys || []).includes(key);
    });
    const isIndeterminate = computed(() => {
      const key = props.node.key;
      return props.indeterminateKeySet
        ? props.indeterminateKeySet.has(key)
        : (props.indeterminateKeys || []).includes(key);
    });
    /** 键盘游标是否停在本节点（与选中无关，见 `TreeContext.focusedKey`） */
    const isFocused = computed(() => ctx().focusedKey === props.node.key);
    /** 对外可见的半选态 —— 受 `showIndeterminate` 开关控制（默认开） */
    const visibleIndeterminate = computed(() => props.showIndeterminate && isIndeterminate.value);
    const localLoading = ref(false);
    /**
     * 三处加载态合并：本地（独立使用时的自加载）、父组件集合（`YdTree`）、
     * 以及节点数据自带的 `loading` 字段（文档已公开该字段，此前无人读取）。
     */
    const isLoading = computed(
      () =>
        localLoading.value ||
        props.node.loading === true ||
        (props.treeContext.loadingKeys?.has(props.node.key) ?? false),
    );
    const isDragOver = ref(false);
    /** Drop position: "before" | "after" | "inner" — determines visual indicator */
    const dropPosition = ref<DropPosition>("inner");
    const isLeaf = computed(() => {
      const node = props.node;
      if (node.isLeaf === true) return true;
      if (hasChildren.value) return false;
      if (ctx().loadFunction && node.isLeaf === false) return false;
      return !hasChildren.value;
    });
    const checkboxRef = ref<HTMLInputElement | null>(null);

    const updateCheckboxState = () => {
      if (checkboxRef.value) {
        checkboxRef.value.indeterminate = visibleIndeterminate.value;
      }
    };

    watch(visibleIndeterminate, updateCheckboxState);
    void nextTick(updateCheckboxState);

    async function handleExpand() {
      const node = props.node;
      if (isLeaf.value) return;
      // 父组件接管时只派发 toggle：加载统一在 YdTree.handleToggle 里做，
      // 键盘 / expose 等程序化入口因此与点击图标得到同样的结果。
      if (!hasChildren.value && ctx().loadFunction && !ctx().parentHandlesLoad) {
        localLoading.value = true;
        try {
          const children = await ctx().loadFunction!(node);
          emit("load-complete", node.key, children);
        } catch (error: unknown) {
          // 不向外抛：这里是 async 事件回调，reject 会变成 unhandled rejection
          emit("load-error", node.key, error, node);
        } finally {
          localLoading.value = false;
        }
      }
      emit("toggle", node);
    }

    function handleCheckChange() {
      emit("check", props.node.key, !isChecked.value);
    }

    function handleContextmenu(e: MouseEvent) {
      e.preventDefault();
      emit("node-contextmenu", e, props.node);
    }

    // Hoisted event forwarding closures — created once, reused for every child.
    const forwardSelect = (n: TreeNodeType) => emit("select", n);
    const forwardToggle = (n: TreeNodeType) => emit("toggle", n);
    const forwardCheck = (k: string, c: boolean) => emit("check", k, c);
    const forwardDragStart = (n: TreeNodeType) => emit("drag-start", n);
    const forwardDragOver = (n: TreeNodeType) => emit("drag-over", n);
    const forwardDragEnd = () => emit("drag-end");
    const forwardDrop = (n: TreeNodeType) => emit("drop", n);
    const forwardNodeContextmenu = (e: MouseEvent, n: TreeNodeType) =>
      emit("node-contextmenu", e, n);

    // Hoisted drag event handlers — stable references reused across renders.
    function handleDragstart(e: DragEvent) {
      const n = props.node;
      if (e.dataTransfer) {
        e.dataTransfer.setData("text/plain", n.key);
        e.dataTransfer.effectAllowed = "move";
      }
      emit("drag-start", n);
    }
    function handleDragover(e: DragEvent) {
      e.preventDefault();
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = "move";
      }
      const target = e.currentTarget as HTMLElement;
      const rect = target.getBoundingClientRect();
      const y = e.clientY - rect.top;
      const zone = rect.height / 3;
      if (y < zone) {
        dropPosition.value = "before";
      } else if (y > rect.height - zone) {
        dropPosition.value = "after";
      } else {
        dropPosition.value = "inner";
      }
      isDragOver.value = true;
      emit("drag-over", props.node);
    }
    function handleDragleave() {
      isDragOver.value = false;
      dropPosition.value = "inner";
    }
    function handleDrop(e: DragEvent) {
      e.preventDefault();
      isDragOver.value = false;
      emit("drop", props.node, dropPosition.value);
      dropPosition.value = "inner";
    }
    function handleDragend() {
      isDragOver.value = false;
      dropPosition.value = "inner";
      emit("drag-end");
    }

    // Hoisted expand icon click handler — stable reference, avoids 3 inline closures per render
    function _handleExpandClick(e: Event) {
      e.stopPropagation();
      void handleExpand();
    }

    // Hoisted content click handler — avoids per-render closure allocation
    function _handleContentClick() {
      if (!props.node.disabled) emit("select", props.node);
    }

    // Hoisted checkbox click handler — avoids per-render closure allocation in renderCheckbox
    function _handleCheckboxClick(e: Event) {
      e.stopPropagation();
      handleCheckChange();
    }

    function getExpandIconName(): string {
      const node = props.node;
      if (node.icon) return node.icon;
      if (isExpanded.value && node.expandedIcon) return node.expandedIcon;
      if (!isExpanded.value && node.collapsedIcon) return node.collapsedIcon;
      return "tree-expand";
    }

    function getLeafIconName(): string {
      const node = props.node;
      return node.leafIcon || node.icon || "tree-leaf";
    }

    // Memoized icon name computations — avoid recomputing per render
    const expandIconName = computed(() => getExpandIconName());
    const leafIconName = computed(() => getLeafIconName());

    // Memoized search highlight — only recomputes when query or node title changes.
    // Avoids O(titleLength) string splitting on every render for every visible node.
    const searchHighlightParts = computed(() => {
      const query = ctx().searchValue?.trim().toLowerCase();
      const node = props.node;
      if (!query || !node.title) return null;
      const title = node.title;
      const lowerTitle = title.toLowerCase();
      const parts: (string | { text: string; match: true })[] = [];
      let lastIndex = 0;
      let idx = lowerTitle.indexOf(query);
      while (idx !== -1) {
        if (idx > lastIndex) parts.push(title.slice(lastIndex, idx));
        parts.push({ text: title.slice(idx, idx + query.length), match: true });
        lastIndex = idx + query.length;
        idx = lowerTitle.indexOf(query, lastIndex);
      }
      if (lastIndex < title.length) parts.push(title.slice(lastIndex));
      return parts;
    });

    function renderExpandIcon(): VNode {
      const node = props.node;

      if (isLoading.value) {
        return h("span", { class: "yd-tree-node__icon yd-tree-node__icon--loading" }, [
          h(YdIcon, { name: "spinner", size: 14, spin: true }),
        ]);
      }

      if (isLeaf.value) {
        if (slots.icon) {
          return h(
            "span",
            { class: "yd-tree-node__icon yd-tree-node__icon--leaf" },
            slots.icon({ node, isExpanded: false, isLeaf: true }),
          );
        }
        const leafName = leafIconName.value;
        if (slots["expand-icon"]) {
          return h(
            "span",
            { class: "yd-tree-node__icon yd-tree-node__icon--leaf" },
            slots["expand-icon"]({ node, isExpanded: false, isLeaf: true, isLoading: false }),
          );
        }
        return h("span", { class: "yd-tree-node__icon yd-tree-node__icon--leaf" }, [
          h(YdIcon, { name: leafName, size: 14 }),
        ]);
      }

      if (slots["expand-icon"]) {
        return h(
          "span",
          { class: "yd-tree-node__icon yd-tree-node__icon--toggle", onClick: _handleExpandClick },
          slots["expand-icon"]({
            node,
            isExpanded: isExpanded.value,
            isLeaf: false,
            isLoading: false,
          }),
        );
      }

      if (slots.icon) {
        return h(
          "span",
          { class: "yd-tree-node__icon yd-tree-node__icon--toggle", onClick: _handleExpandClick },
          slots.icon({ node, isExpanded: isExpanded.value, isLeaf: false }),
        );
      }

      const iconName = expandIconName.value;
      const rotate = iconName === "tree-expand" ? (isExpanded.value ? 90 : 0) : 0;
      return h(
        "span",
        { class: "yd-tree-node__icon yd-tree-node__icon--toggle", onClick: _handleExpandClick },
        [h(YdIcon, { name: iconName, size: 14, rotate })],
      );
    }

    function renderCheckbox(): VNode | null {
      if (!ctx().showCheckbox) return null;
      const node = props.node;

      if (slots.checkbox) {
        return h(
          "span",
          { class: "yd-tree-node__checkbox-wrapper" },
          slots.checkbox({
            node,
            checked: isChecked.value,
            indeterminate: visibleIndeterminate.value,
          }),
        );
      }

      return h("span", { class: "yd-tree-node__checkbox-wrapper" }, [
        h("input", {
          ref: checkboxRef,
          type: "checkbox",
          checked: isChecked.value,
          disabled: node.disabled,
          onClick: _handleCheckboxClick,
          class: "yd-tree-node__checkbox",
        }),
      ]);
    }

    function renderPrefix(): VNode | null {
      const node = props.node;
      if (slots.prefix) {
        return h(
          "span",
          { class: "yd-tree-node__prefix" },
          slots.prefix({ node, level: props.level }),
        );
      }
      const parts: VNode[] = [];
      if (node.prefixIcon) {
        parts.push(
          h("span", { class: "yd-tree-node__prefix-icon" }, [
            h(YdIcon, { name: node.prefixIcon, size: 14 }),
          ]),
        );
      }
      if (node.prefixText) {
        parts.push(h("span", { class: "yd-tree-node__prefix-text" }, node.prefixText));
      }
      return parts.length > 0 ? h("span", { class: "yd-tree-node__prefix" }, parts) : null;
    }

    function renderTitle(): VNode {
      const node = props.node;
      if (slots.default) {
        return h(
          "span",
          { class: "yd-tree-node__title" },
          slots.default({ node, level: props.level }),
        );
      }

      // Use memoized search highlight — only recomputes when query or title changes
      const highlightParts = searchHighlightParts.value;
      if (highlightParts) {
        const vnodes: (string | VNode)[] = highlightParts.map((part) =>
          typeof part === "string"
            ? part
            : h("mark", { class: "yd-tree-node__title-highlight" }, part.text),
        );
        return h("span", { class: "yd-tree-node__title" }, vnodes);
      }

      return h("span", { class: "yd-tree-node__title" }, node.title);
    }

    /**
     * 懒加载进行中的文案。
     *
     * 只在「确实在加载」且配置了 `loadingText` 时渲染；spinner 由 `renderExpandIcon`
     * 独立负责，所以不配文案时行为与历史完全一致。
     */
    function renderLoadingText(): VNode | null {
      if (!isLoading.value || !ctx().loadingText) return null;
      return h("span", { class: "yd-tree-node__loading-text" }, ctx().loadingText);
    }

    function renderSuffix(): VNode | null {
      const node = props.node;
      if (slots.suffix) {
        return h(
          "span",
          { class: "yd-tree-node__suffix" },
          slots.suffix({ node, level: props.level }),
        );
      }
      const parts: VNode[] = [];
      if (node.suffixIcon) {
        parts.push(
          h("span", { class: "yd-tree-node__suffix-icon" }, [
            h(YdIcon, { name: node.suffixIcon, size: 14 }),
          ]),
        );
      }
      if (node.suffixText) {
        parts.push(h("span", { class: "yd-tree-node__suffix-text" }, node.suffixText));
      }
      return parts.length > 0 ? h("span", { class: "yd-tree-node__suffix" }, parts) : null;
    }

    // Cache slots reference wrapped with markRaw — prevents Vue from tracking
    // slot changes as reactive dependencies, avoiding unnecessary child re-renders.
    const _cachedSlots = markRaw(slots);

    return (): VNode | null => {
      const node = props.node;
      const indentPadding = props.level * ctx().indent;

      // Only compute childNodes in recursive mode — flat mode skips this entirely
      // because the parent tree.vue iterates displayNodes instead.
      const childNodes: (VNode | null)[] =
        ctx().renderMode === "recursive"
          ? (node.children?.map((child: TreeNodeType, index: number) => {
              const isLast = index === (node.children?.length ?? 0) - 1;
              return h(
                YdTreeNode,
                {
                  node: child,
                  level: props.level + 1,
                  treeContext: ctx(),
                  expandedKeys: props.expandedKeys,
                  selectedKeys: props.selectedKeys,
                  checkedKeys: props.checkedKeys,
                  indeterminateKeys: props.indeterminateKeys,
                  expandedKeySet: props.expandedKeySet,
                  selectedKeySet: props.selectedKeySet,
                  checkedKeySet: props.checkedKeySet,
                  indeterminateKeySet: props.indeterminateKeySet,
                  isLastChild: isLast,
                  searchMatchKeys: props.searchMatchKeys,
                  key: child.key,
                  onSelect: forwardSelect,
                  onToggle: forwardToggle,
                  onCheck: forwardCheck,
                  onDragStart: forwardDragStart,
                  onDragOver: forwardDragOver,
                  onDragEnd: forwardDragEnd,
                  onDrop: forwardDrop,
                  onNodeContextmenu: forwardNodeContextmenu,
                },
                _cachedSlots,
              );
            }) ?? [])
          : [];

      return h(
        "div",
        {
          class: cn(
            "yd-tree-node",
            `yd-tree-node--level-${props.level}`,
            isDragOver.value && `yd-tree-node--drag-over yd-tree-node--drag-${dropPosition.value}`,
            ctx().showLine && "yd-tree-node--show-line",
            isFocused.value && "yd-tree-node--focused",
          ),
          // WAI-ARIA tree 模式：每个节点必须是 tree 的后代 treeitem。
          // 缺它时读屏把整棵树读成「0 个条目」，方向键导航也失去语义。
          role: "treeitem",
          // 根节点用 aria-activedescendant 指向它，缺 id 时那条属性只能是悬空 idref
          id: ctx().idPrefix ? `${ctx().idPrefix}-node-${props.node.key}` : undefined,
          // 可折叠节点的展开态；叶子节点不写（ARIA 规定 leaf 不带 aria-expanded）
          "aria-expanded": hasChildren.value ? String(isExpanded.value) : undefined,
          "aria-selected": String(isSelected.value),
          "aria-level": props.level + 1,
          "aria-disabled": node.disabled ? "true" : undefined,
          "data-node-key": node.key,
          draggable: ctx().draggable ? "true" : undefined,
          onDragstart: handleDragstart,
          onDragover: handleDragover,
          onDragleave: handleDragleave,
          onDrop: handleDrop,
          onDragend: handleDragend,
          onContextmenu: handleContextmenu,
        },
        [
          h(
            "div",
            {
              class: cn(
                "yd-tree-node__content",
                isSelected.value && "yd-tree-node__content--selected",
                node.disabled && "yd-tree-node__content--disabled",
              ),
              style: { paddingLeft: `${indentPadding}px` },
              onClick: _handleContentClick,
            },
            [
              renderExpandIcon(),
              renderCheckbox(),
              renderPrefix(),
              renderTitle(),
              renderLoadingText(),
              renderSuffix(),
            ],
          ),
          // In flat mode, the parent tree.vue iterates displayNodes — do NOT recursively render children here.
          // In recursive mode, each YdTreeNode renders its own expanded children.
          // 子节点容器是 `role="group"`：ARIA tree 模式下,展开的 treeitem 的子项必须包在 group 里，
          // 否则读屏无法把「这些是它的子项」与层级挂上钩。
          hasChildren.value && isExpanded.value && ctx().renderMode === "recursive"
            ? ctx().animate
              ? h(
                  Transition,
                  { name: "yd-tree-expand" },
                  {
                    default: () =>
                      h("div", { class: "yd-tree-node__children", role: "group" }, childNodes),
                  },
                )
              : h("div", { class: "yd-tree-node__children", role: "group" }, childNodes)
            : null,
        ],
      );
    };
  },
});
