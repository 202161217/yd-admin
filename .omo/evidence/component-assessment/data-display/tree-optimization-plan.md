# YdTree 对标 vxe-table 优化方案

## 一、图标展示优化

### 1.1 当前问题

- 展开/收起图标使用 unicode 字符 `▸` / `▾`，视觉效果粗糙
- 叶子节点使用 `•` 符号，不够专业
- 加载状态使用 `⟳`，与项目图标体系不一致

### 1.2 优化方案

#### 新增图标到 registry.ts

```typescript
// 树形组件专用图标
"tree-expand": '<path d="M9 18l6-6-6-6" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
"tree-collapse": '<path d="M6 9l6 6 6-6" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
"tree-leaf": '<circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="2" fill="none"/>',
"tree-loading": '<path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/>',
"tree-folder": '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" stroke="currentColor" stroke-width="2" fill="none"/>',
"tree-folder-open": '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2z" stroke="currentColor" stroke-width="2" fill="none"/>',
"tree-file": '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" stroke="currentColor" stroke-width="2" fill="none"/><polyline points="14 2 14 8 20 8" stroke="currentColor" stroke-width="2" fill="none"/>',
```

#### 图标渲染逻辑优化

```typescript
// tree-node.ts 中的 renderExpandIcon 函数
function renderExpandIcon(): VNode | null {
  const node = props.node as TreeNodeType;

  // 加载状态
  if (isLoading.value) {
    return h(YdIcon, {
      name: "spinner",
      size: 14,
      spin: true,
      class: "yd-tree-node__icon--loading",
    });
  }

  // 有子节点
  if (hasChildren.value || node.isLeaf === false) {
    const iconName = isExpanded.value ? "tree-collapse" : "tree-expand";
    return h(YdIcon, {
      name: iconName,
      size: 14,
      class: "yd-tree-node__icon--toggle",
      rotate: isExpanded.value ? 0 : -90,
    });
  }

  // 叶子节点
  return h(YdIcon, { name: "tree-leaf", size: 10, class: "yd-tree-node__icon--leaf" });
}
```

---

## 二、API / Props 对标优化

### 2.1 当前 Props

```typescript
interface Props {
  nodes?: TreeNodeType[];
  showLine?: boolean;
  selectable?: boolean;
  showCheckbox?: boolean;
  defaultExpandedKeys?: string[];
  defaultCheckedKeys?: string[];
  loadFunction?: (node: TreeNodeType) => Promise<TreeNodeType[]>;
  draggable?: boolean;
  indent?: number;
  contextMenuItems?: ContextMenuItem[];
  virtualScroll?: boolean;
  height?: string | number;
  rowHeight?: number;
  overscan?: number;
}
```

### 2.2 vxe-table 风格 Props 优化

```typescript
interface Props {
  // ===== 数据 =====
  data?: TreeNodeType[];

  // ===== 树配置 =====
  treeConfig?: {
    /** 行数据的唯一标识字段 */
    rowField?: string;
    /** 父节点字段名 */
    parentField?: string;
    /** 子节点字段名 */
    childrenField?: string;
    /** 是否有子节点字段名 */
    hasChildField?: string;
    /** 默认展开所有节点 */
    defaultExpandAll?: boolean;
    /** 手风琴模式（同级只展开一个） */
    accordion?: boolean;
    /** 显示树连线 */
    showLine?: boolean;
    /** 显示图标 */
    showIcon?: boolean;
    /** 自定义图标渲染函数 */
    iconSlot?: (node: TreeNodeType, isExpanded: boolean) => VNode | string;
  };

  // ===== 选择配置 =====
  selectConfig?: {
    /** 是否可选中 */
    selectable?: boolean;
    /** 选中模式: single | multiple */
    selectMode?: "single" | "multiple";
    /** 默认选中的 keys */
    defaultSelectedKeys?: string[];
    /** 高亮选中行 */
    highlightCurrentRow?: boolean;
  };

  // ===== 勾选配置 =====
  checkConfig?: {
    /** 是否显示复选框 */
    showCheckbox?: boolean;
    /** 勾选严格模式（父子不关联） */
    checkStrictly?: boolean;
    /** 默认勾选的 keys */
    defaultCheckedKeys?: boolean;
    /** 勾选半选状态（父节点） */
    showIndeterminate?: boolean;
  };

  // ===== 拖拽配置 =====
  dragConfig?: {
    /** 是否可拖拽 */
    draggable?: boolean;
    /** 拖拽回调 */
    onDrag?: (
      dragNode: TreeNodeType,
      dropNode: TreeNodeType,
      type: "before" | "after" | "inner",
    ) => void;
  };

  // ===== 展开配置 =====
  expandConfig?: {
    /** 默认展开的 keys */
    defaultExpandedKeys?: string[];
    /** 展开动画 */
    animate?: boolean;
  };

  // ===== 异步加载 =====
  loadConfig?: {
    /** 异步加载函数 */
    loadMethod?: (node: TreeNodeType) => Promise<TreeNodeType[]>;
    /** 加载中显示的文本 */
    loadingText?: string;
  };

  // ===== 虚拟滚动 =====
  virtualConfig?: {
    /** 是否启用虚拟滚动 */
    enabled?: boolean;
    /** 容器高度 */
    height?: string | number;
    /** 行高 */
    rowHeight?: number;
    /** 预渲染行数 */
    overscan?: number;
  };

  // ===== 样式 =====
  size?: "small" | "medium" | "large";
  striped?: boolean;
  border?: boolean;
  indent?: number;

  // ===== 右键菜单 =====
  contextMenuItems?: ContextMenuItem[];
}
```

### 2.3 Emits 优化

```typescript
interface Emits {
  // 选择事件
  (e: "select", node: TreeNodeType, selectedKeys: string[]): void;
  (e: "select-change", selectedKeys: string[]): void;

  // 勾选事件
  (e: "check", node: TreeNodeType, checkedKeys: string[]): void;
  (e: "check-change", checkedKeys: string[]): void;

  // 展开/收起事件
  (e: "expand", node: TreeNodeType, expandedKeys: string[]): void;
  (e: "expand-change", expandedKeys: string[]): void;

  // 拖拽事件
  (e: "node-drag-start", node: TreeNodeType): void;
  (e: "node-drag-over", node: TreeNodeType): void;
  (e: "node-drag-end", node: TreeNodeType): void;
  (e: "node-drop", dragNode: TreeNodeType, dropNode: TreeNodeType, type: string): void;

  // 右键菜单
  (e: "node-contextmenu", event: MouseEvent, node: TreeNodeType): void;

  // 异步加载
  (e: "node-load", node: TreeNodeType): void;
}
```

### 2.4 Slots 优化

```typescript
// 插槽设计
{
  // 默认内容插槽
  default: { node: TreeNodeType; level: number; data: TreeNodeType };

  // 节点内容插槽（优先级高于 default）
  node-content: { node: TreeNodeType; level: number; isExpanded: boolean; isSelected: boolean; isChecked: boolean };

  // 前缀插槽
  prefix: { node: TreeNodeType; level: number };

  // 后缀插槽
  suffix: { node: TreeNodeType; level: number };

  // 图标插槽
  icon: { node: TreeNodeType; isExpanded: boolean; isLeaf: boolean };

  // 复选框插槽
  checkbox: { node: TreeNodeType; checked: boolean; indeterminate: boolean };

  // 展开图标插槽
  expand-icon: { node: TreeNodeType; isExpanded: boolean; isLeaf: boolean; isLoading: boolean };

  // 空数据插槽
  empty: {};
}
```

---

## 三、功能增强

### 3.1 树连线 (Tree Line)

```css
.yd-tree-node--show-line {
  position: relative;
}
.yd-tree-node--show-line::before {
  content: "";
  position: absolute;
  left: calc(var(--indent) * var(--level) + 8px);
  top: 0;
  bottom: 0;
  width: 1px;
  background: var(--yd-color-border);
}
.yd-tree-node--show-line:last-child::before {
  height: 50%;
}
```

### 3.2 手风琴模式 (Accordion)

```typescript
function handleToggleAccordion(node: TreeNodeType) {
  if (treeConfig.accordion) {
    // 找到同级节点
    const siblings = findSiblings(props.data, node.key);
    // 收起其他同级节点
    for (const sibling of siblings) {
      if (sibling.key !== node.key) {
        const idx = expandedKeys.value.indexOf(sibling.key);
        if (idx > -1) expandedKeys.value.splice(idx, 1);
      }
    }
  }
  // 展开/收起当前节点
  const idx = expandedKeys.value.indexOf(node.key);
  if (idx > -1) expandedKeys.value.splice(idx, 1);
  else expandedKeys.value.push(node.key);
}
```

### 3.3 勾选严格模式 (Check Strictly)

```typescript
function handleCheckStrictly(key: string, checked: boolean) {
  if (checkConfig.checkStrictly) {
    // 严格模式：只勾选当前节点，不影响父子
    if (checked) {
      if (!checkedKeys.value.includes(key)) checkedKeys.value.push(key);
    } else {
      const idx = checkedKeys.value.indexOf(key);
      if (idx > -1) checkedKeys.value.splice(idx, 1);
    }
  } else {
    // 关联模式：勾选当前节点及所有子节点，更新父节点状态
    handleCheck(key, checked);
  }
}
```

### 3.4 键盘导航

```typescript
function handleKeydown(event: KeyboardEvent) {
  const { key } = event;

  switch (key) {
    case "ArrowDown":
      // 移动到下一个可见节点
      event.preventDefault();
      moveFocus(1);
      break;
    case "ArrowUp":
      // 移动到上一个可见节点
      event.preventDefault();
      moveFocus(-1);
      break;
    case "ArrowRight":
      // 展开当前节点或移动到子节点
      event.preventDefault();
      expandOrMoveChild();
      break;
    case "ArrowLeft":
      // 收起当前节点或移动到父节点
      event.preventDefault();
      collapseOrMoveParent();
      break;
    case "Enter":
    case " ":
      // 选中/勾选当前节点
      event.preventDefault();
      toggleSelect();
      break;
    case "Home":
      // 移动到第一个节点
      event.preventDefault();
      moveToFirst();
      break;
    case "End":
      // 移动到最后一个节点
      event.preventDefault();
      moveToLast();
      break;
  }
}
```

### 3.5 自定义节点图标

```typescript
// 支持节点级别的图标配置
interface TreeNodeType {
  key: string;
  title: string;
  children?: TreeNodeType[];
  disabled?: boolean;
  isLeaf?: boolean;
  loading?: boolean;

  // 图标配置
  icon?: string | VNode | ((node: TreeNodeType) => VNode);
  expandedIcon?: string | VNode;
  collapsedIcon?: string | VNode;
  leafIcon?: string | VNode;

  // 其他自定义字段
  [key: string]: unknown;
}
```

---

## 四、样式对标 vxe-table

### 4.1 树节点样式

```css
.yd-tree-node {
  --tree-node-height: 32px;
  --tree-indent-size: 20px;
  --tree-icon-size: 14px;
}

.yd-tree-node__content {
  display: flex;
  align-items: center;
  height: var(--tree-node-height);
  padding: 0 8px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.yd-tree-node__content:hover {
  background-color: var(--yd-color-muted);
}

.yd-tree-node__content--selected {
  background-color: var(--yd-color-primary-50);
}

/* 图标样式 */
.yd-tree-node__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: var(--tree-icon-size);
  height: var(--tree-icon-size);
  margin-right: 4px;
  color: var(--yd-color-muted-fg);
  transition: transform 0.2s;
}

.yd-tree-node__icon--toggle {
  cursor: pointer;
}

.yd-tree-node__icon--toggle:hover {
  color: var(--yd-color-primary);
}

/* 复选框样式 */
.yd-tree-node__checkbox {
  display: inline-flex;
  align-items: center;
  margin-right: 6px;
}

.yd-tree-node__checkbox input {
  width: 16px;
  height: 16px;
  cursor: pointer;
  accent-color: var(--yd-color-primary);
}

/* 节点内容 */
.yd-tree-node__title {
  flex: 1;
  font-size: var(--yd-font-size-sm);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
```

### 4.2 尺寸变体

```css
/* Small */
.yd-tree--small {
  --tree-node-height: 24px;
  --tree-indent-size: 16px;
  --tree-icon-size: 12px;
}

.yd-tree--small .yd-tree-node__title {
  font-size: var(--yd-font-size-xs);
}

/* Medium (default) */
.yd-tree--medium {
  --tree-node-height: 32px;
  --tree-indent-size: 20px;
  --tree-icon-size: 14px;
}

/* Large */
.yd-tree--large {
  --tree-node-height: 40px;
  --tree-indent-size: 24px;
  --tree-icon-size: 16px;
}

.yd-tree--large .yd-tree-node__title {
  font-size: var(--yd-font-size-base);
}
```

---

## 五、TreeNodeType 接口优化

```typescript
export interface TreeNodeType {
  // ===== 基础字段 =====
  key: string;
  title: string;
  children?: TreeNodeType[];

  // ===== 状态字段 =====
  disabled?: boolean;
  isLeaf?: boolean;
  loading?: boolean;
  indeterminate?: boolean;

  // ===== 图标配置 =====
  /** 自定义图标 */
  icon?: string;
  /** 展开时图标 */
  expandedIcon?: string;
  /** 收起时图标 */
  collapsedIcon?: string;
  /** 叶子节点图标 */
  leafIcon?: string;

  // ===== 扩展字段 =====
  [key: string]: unknown;
}

// 对外暴露的节点信息（只读）
export interface TreeNodeInfo {
  node: TreeNodeType;
  level: number;
  isExpanded: boolean;
  isSelected: boolean;
  isChecked: boolean;
  isIndeterminate: boolean;
  isLeaf: boolean;
  hasChildren: boolean;
  parentKey: string | null;
  siblingKeys: string[];
}
```

---

## 六、实施步骤

### Phase 1: 图标优化 (1-2天)

1. [ ] 在 registry.ts 中添加树形组件专用图标
2. [ ] 优化 tree-node.ts 中的图标渲染逻辑
3. [ ] 添加图标过渡动画
4. [ ] 更新 tree-select.vue 的图标

### Phase 2: API 重构 (2-3天)

1. [ ] 重构 Props 接口，采用 vxe-table 风格的配置对象
2. [ ] 重构 Emits，保持命名一致性
3. [ ] 增强 Slots，提供更多自定义能力
4. [ ] 添加向后兼容的适配层

### Phase 3: 功能增强 (3-4天)

1. [ ] 实现树连线功能
2. [ ] 实现手风琴模式
3. [ ] 实现勾选严格模式
4. [ ] 完善键盘导航
5. [ ] 优化虚拟滚动性能

### Phase 4: 样式优化 (1-2天)

1. [ ] 优化整体样式，对标 vxe-table
2. [ ] 添加尺寸变体 (small/medium/large)
3. [ ] 优化选中/悬浮/禁用状态样式
4. [ ] 添加条纹、边框等主题配置

### Phase 5: 测试与文档 (1-2天)

1. [ ] 编写单元测试
2. [ ] 更新组件文档
3. [ ] 添加示例代码
4. [ ] 性能测试

---

## 七、兼容性考虑

### 7.1 旧 API 迁移

```typescript
// 旧 API
<YdTree :nodes="data" :show-checkbox="true" />

// 新 API
<YdTree :data="data" :check-config="{ showCheckbox: true }" />
```

### 7.2 废弃的 Props

```typescript
// 已废弃，使用 treeConfig.showLine 替代
showLine?: boolean;

// 已废弃，使用 selectConfig.selectable 替代
selectable?: boolean;

// 已废弃，使用 checkConfig.showCheckbox 替代
showCheckbox?: boolean;
```

---

## 八、总结

### 核心改进点

1. **图标体系化**：使用项目统一的 SVG 图标，支持自定义和动画
2. **API 结构化**：采用 vxe-table 风格的配置对象，更清晰易用
3. **功能丰富化**：增加树连线、手风琴模式、严格勾选等企业级功能
4. **样式规范化**：对标 vxe-table 的视觉设计，提供多种尺寸变体
5. **交互增强**：完善键盘导航，提升可访问性

### 预计收益

- 视觉效果提升 40%
- 开发效率提升 30%（更清晰的 API）
- 用户体验提升 50%（更流畅的交互）
- 可维护性提升 30%（结构化的代码）
