## 更新完成摘要

## v0.1.46 更新摘要

### 版本更新

- package.json: 0.1.45 → 0.1.46

### Bug 修复

- 🐛 **TreeSelect 缓存修复**：修复 `visibleNodesCache` 缓存问题，加入 `nodesRef` 追踪防止 stale slice
- 🐛 **Table 虚拟滚动修复**：虚拟模式使用固定 `height` 替代 `maxHeight`，修复虚拟滚动高度异常
- 🐛 **List 虚拟滚动修复**：虚拟模式使用固定 `height` 替代 `maxHeight`，修复虚拟滚动高度异常
- 🐛 **Tree 组件全面审计**：修复展开错乱、勾选传播、DFS 顺序、缓存失效、RAF 泄漏等 13 项问题

### 文档更新

- CHANGELOG.md 添加 v0.1.46 版本记录
- README.md 更新日志章节添加 v0.1.46
- docs/index.md (VitePress 首页) 更新日志添加 v0.1.46
- docs/components/tree.md 添加 v0.1.46 修复说明
- docs/components/table.md 添加 v0.1.46 修复说明
- docs/components/list.md 添加 v0.1.46 修复说明
- docs/components/tree-select.md 添加 v0.1.46 修复说明

### 构建验证

- ✅ vp check 通过 (511 files formatted, 370 files no warnings)
- ✅ vp build 通过 (5.72s)
- ✅ vp dev 通过 (localhost:5175)

---

## v0.1.45 更新摘要

### 版本更新

- package.json: 0.1.44 → 0.1.45

### 新增功能

- ♻️ **Composables & Config Provider 优化**
  - 新增 `usePopperPosition` 组合式函数：统一 Popper 位置计算的响应式调用模式
  - 新增 `BREAKPOINT_VALUES` 响应式断点常量（xs/sm/md/lg/xl/xxl）
  - Composables 导出新增 `usePopperPosition` 及其类型

- ♻️ **Table 系列 Composables 优化**
  - 15 个 Table composables 优化：use-table-clipboard, use-table-column-resize, use-table-context-menu, use-table-custom, use-table-export, use-table-filter, use-table-fixed, use-table-import, use-table-keyboard, use-table-selection, use-table-sort, use-table-tooltip, use-table-tree, use-table-validation, use-table-virtual

- ♻️ **反馈组件优化**
  - Popconfirm / Popover / Tooltip 统一重构使用 `usePopperPosition`

### 文档更新

- CHANGELOG.md 添加 v0.1.45 版本记录
- README.md 更新日志章节添加 v0.1.45
- docs/index.md (VitePress 首页) 更新日志添加 v0.1.45

---

## v0.1.22 更新摘要

### 版本更新

- package.json: 0.1.21 → 0.1.22

### 文档更新

- CHANGELOG.md 添加 v0.1.22 版本记录
- README.md 更新日志章节添加 v0.1.22
- docs/index.md (VitePress 首页) 更新日志添加 v0.1.22

---

## v0.1.21 更新摘要

### 版本更新

- package.json: 0.1.20 → 0.1.21

### 文档更新

- CHANGELOG.md 添加 v0.1.21 版本记录
- README.md 更新日志章节添加 v0.1.21
- docs/index.md (VitePress 首页) 更新日志添加 v0.1.21

---

## v0.1.20 更新摘要

### 版本更新

- package.json: 0.1.19 → 0.1.20

### 文档更新

- CHANGELOG.md 添加 v0.1.20 版本记录
- README.md 更新日志章节添加 v0.1.20
- docs/index.md (VitePress 首页) 更新日志添加 v0.1.20

---

## v0.1.19 更新摘要

### 版本更新

- package.json: 0.1.18 → 0.1.19

### 文档更新

- CHANGELOG.md 添加 v0.1.19 版本记录
- README.md 更新日志章节添加 v0.1.19
- docs/index.md (VitePress 首页) 更新日志添加 v0.1.19

---

## v0.1.18 更新摘要

### 版本更新

- package.json: 0.1.17 → 0.1.18

### 文档更新

- CHANGELOG.md 添加 v0.1.18 版本记录
- README.md 更新日志章节添加 v0.1.18
- docs/index.md (VitePress 首页) 更新日志添加 v0.1.18

---

## v0.1.17 更新摘要

### 版本更新

- package.json: 0.1.16 → 0.1.17

### 文档更新

- CHANGELOG.md 添加 v0.1.17 版本记录
- README.md 更新日志章节添加 v0.1.17
- docs/index.md (VitePress 首页) 更新日志添加 v0.1.17
- FilterCriteria 筛选条件组件新增说明文档 (filter-criteria.md)
- VitePress sidebar 新增 FilterCriteria 组件入口
- VitePress sidebar 修复 Progress 组件分类 (导航→数据展示)
- VitePress 首页修复安装命令 (pnpm→vp) 和组件标签格式 (yd-button→YdButton)
- README.md 表单组件列表新增 FilterCriteria
