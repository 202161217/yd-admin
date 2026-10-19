---
layout: home

hero:
  name: "YD Admin"
  text: "Vue 3 后台管理组件库"
  tagline: "轻量、高效、主题可定制"
  actions:
    - theme: brand
      text: "开始使用"
      link: "/components/button"
    - theme: alt
      text: "查看组件"
      link: "/components/button"

features:
  - title: "轻量高效"
    details: "基于 Vue 3 + TypeScript，体积小，性能卓越"
  - title: "主题可定制"
    details: "支持自定义主题变量，灵活适应不同设计需求"
  - title: "类型安全"
    details: "完整的 TypeScript 类型定义，编辑器友好"
---

# YD Admin

YD Admin 是一个基于 Vue 3 的后台管理框架通用组件库，旨在提供轻量、高效、主题可定制的 UI 解决方案。除通用后台管理组件外，还内置 **30+ AI / 智能对话组件**（Chat、Copilot、流式渲染、工具调用、推理链路、知识图谱、语音输入等），可快速搭建 AI 助手类应用。

## 特性

- 🚀 轻量级、高性能
- 🎨 强大的主题定制能力
- 📦 按需加载
- 🛡️ 完整的 TypeScript 类型
- 🌐 国际化支持（zh-CN / en-US / zh-Hant）
- 🤖 内置 AI 对话组件：Chat / Copilot / 流式渲染 / 工具调用 / 知识图谱等

## 更新日志

> 完整版本历史（含每次发版的详细修复与测试记录）见仓库根目录 `CHANGELOG.md`。以下为 **v0.2.2 → v0.4.7** 的重点变更摘要，按版本倒序排列。

### v0.4.7（2026-10-18）

- 🐛 **`YdTable` 三条「静默缺陷」修复**：列自定义隐藏只作用于表体（表头/表尾/汇总行/th-td 对不上）、编辑 `rowKey` 列后 `modified` 标记失效、交互侧（键盘导航/剪贴板/整行编辑）仍按全量列工作。
- 🐛 **组件审计「声明了但不生效」契约修复**：`YdLoginCentered` 的 `theme`→`type`、`YdFileManager.title`、`YdTimePicker.format`、`YdDatePicker type="year"`、`YdSchemaForm` 的 `GroupSchema.children` / `reset` 事件等。
- 📝 **属性表覆盖率 25 → 0 页补齐**；修正 20 处幻影 prop、8 页图表文档的 field-mapping API、`schema-form` / `icon` / `context-menu` / `tree` 等失真示例；新增 `tree-node.md`。
- 🛡️ 新增 `check-unused-props` 守卫（组件认了但从不读即阻断）+ `check-docs` 属性表行数软门禁。

### v0.4.6（2026-10-15）

- ♻️ **`YdTable` 装配层收口**：子组件 `TableHeaderProps` / `TableBodyProps` 上移到 `table/types.ts` 成为单一事实来源，修掉「可选 prop 名字漂移」完全静默失效的路径。

### v0.4.5（2026-10-09）

- 🐛 修掉两条「声明了但不生效」静默缺陷；`emits` 声明纳入门禁（`audit-emits`）。
- ✨ **`YdTable` 六轮能力补齐（对标 vxe-table）**：虚拟滚动、排序/筛选/选择、固定列、树形、日期筛选，以及声明式列 `<YdTableColumn>`（对标 `<vxe-column>`）。

### v0.4.4（2026-09-29）

- 🛡️ 新增 `validate:types:docs`、`guard:docs-sidebar` 门禁；修复一批 prop 名/值错误（`chat-page`、`result`、`tag`、`crud-page` 等）。
- ✨ 新增 `YdPinInput` 的 `autoFocus` prop。

### v0.4.3（2026-09-29）

- 🛡️ 新增 `validate:types:demo` + `guard:demo-tags`，修复 demo 长期「渲染成空壳」类缺陷（当场暴露 41 个类型错误）。

### v0.4.2（2026-09-28）· AI 族收敛版

- 🔒 **`YdMermaid` SVG 消毒修复**（XSS：`img-onerror` / `animate-onbegin` 可被当成脚本执行）。
- 🧹 AI 族 i18n / 幻影 prop / 键盘可达性 / 类型收紧 / 令牌迁移 / emit 收敛；修复一批文档与 demo 的 prop 漂移（含 3 处破坏性变更）。

### v0.4.1（2026-09-27）

- ✨ **AI 交互实验场 `/ai/playground`** + 真机核验脚本 `browser-verify`（流式选区 / 审批续跑 / 版本切换 / 引用 hover / 语音转写逐项浏览器实测）。
- 🐛 **`YdMarkdown` 动态依赖缓存修复**：此前每个实例都重新加载 `highlight.js`（~8s），抽离 `markdown-deps.ts` 后单跑降 55%。

### v0.4.0（2026-09-25）· 破坏性版本

- 🧨 `Upload.action` 移除、假上传默认废止、`AiChatMessage.content` 类型扩展为 `string | AiMessagePart[]`。
- ✨ 体积门禁（总天花板 + 重依赖隔离）、AI 指南文档与 Showcase、流式 `live` region、token 启发式估算、`YdModelSelector` 参数编辑、`useVoiceChat` / `useChatStore` 会话持久化、多版本回答 `AiChatVersion`。

### v0.3.2（2026-09-09）

- ✨ **Tab 全屏功能**（Ctrl+Shift+F 切换、ESC 退出、单 Tab 互斥）；右键菜单自定义（`contextMenuItems`）。

### v0.3.1（2026-09-02）

- 🐛 `YdSpin` 旋转修复、`YdSelect` loading i18n 修正；✨ 主题定制实战指南、体积快照机制、动画时长 token。

### v0.3.0（2026-08-30）

- 🐛 **`YdFlowChart` 三大族整改**：坐标空间混用（`clientToWorld` / `worldToClient` 三空间换算）、响应式快照（`MaybeRefOrGetter` + `toValue()`）、图数据所有权（组件自有状态 + `v-model:nodes`），修复大量「改了没反应」静默缺陷。

### v0.2.2（2026-08-28）

- 🐛 **`YdButton` 变体归一化**：新增 `toButtonVariant()`，legacy `type`（含 `danger`）归一到标准 `variant`，消除样式静默丢失。
- 🐛 `YdDropdown` `onScroll` → `scrollBehavior`；`YdRadioGroup` `option.border` → `bordered`。
- ✨ `YdFlowChart` 虚拟渲染默认启用（对标 AntV X6）。

---

### v0.2.1

- 🆕 **新增 AI 组件**: `YdChatMessage`、`YdChatWelcome`、`YdFeedbackButtons`、`YdMessageActions`、`YdConversationSidebar`、`YdVoiceInput`、`YdAudioMessage`、`YdSourcePanel`、`YdKnowledgeChip`
- 🎨 **AI 组件视觉统一**: 主色收敛为蓝色、去除玻璃拟态、状态图标 outline 风格、`--yd-ai-*` 语义化 Token
- 💬 **Chat UI 重构**: `YdChatPage` 三栏布局、`#welcome`/`#header-right`/`#message` 插槽
- 🔒 **安全与性能加固**: DOMPurify XSS 防护、markdown 按需加载、流式渲染防抖
- 📖 **文档**: 新增 AI 组件文档并同步 VitePress 侧边栏

### v0.1.58

- ♿ **全局无障碍修复（38+ 组件）**: data-display, layout, feedback, base, navigation — 添加 role, tabindex, aria-label, aria-expanded, 键盘事件
- 🌙 **暗色模式全面修复**: themes.css neutral/semantic palette 暗色覆盖，flow-chart.css `--fc-*` 暗色覆盖，menu.css Glass 暗色覆盖
- 📱 **响应式布局修复**: shortcut-help-overlay, date-range-picker, notification 等6个组件添加 max-width 约束
- 🔧 **CSS 质量修复**: --yd-transition-normal bug 修复，4处重复规则清理，7处冗余 box-sizing 移除
- ♻️ **Menu/Dropdown 优化**: box-sizing 重置，a11y roles，Classic 布局响应式，transition 清理，z-index token 统一

### v0.1.57

- 🐛 **LoadingBar 单例模式修复**: 修复 `instance.start is not a function` 错误，直接挂载组件替代包装组件
- 🐛 **LoadingBar Pinia 修复**: 修复 `getActivePinia() was called but there was no active Pinia` 错误
- 🐛 **LoadingBar 组件状态修复**: 添加 `internalSize`/`internalColor` 响应式变量，暴露 `size`/`color` getter/setter
- ♻️ **Message 组件优化**: 直接挂载组件，移除不必要的包装组件，更新 `MessageInstance` 接口
- ♻️ **Modal 组件优化**: 使用 `defineComponent` 创建 `TempWrapper`，新增 slots 生成函数，更新 `ModalInstance` 接口

### v0.1.55

- 📝 **版本号更新**: 版本号更新至 v0.1.55
- ✅ **构建验证**: vp check / vp build / vp pack / vp dev 全部验证通过
- 🔧 **代码质量**: 修复 use-login-form.ts 中未处理的 Promise 警告

### v0.1.54

- 🔧 **Menu 瀑布流布局增强**: 新增 `layout` prop，支持 auto/classic/masonry 三种瀑布流布局算法
- 🔧 **Login 组件方法暴露**: `YdLogin`/`YdLoginCentered` 新增 `refreshCaptcha()` 和 `resetForm()` 方法
- 📐 **LoginInstance 类型**: 新增 `LoginInstance` 类型定义，支持 TypeScript 类型推导
- ♻️ **Markdown 工具栏 UI 优化**: 按钮缩至 28px、单行布局、模式切换/全屏合并至顶部、修复 namespace CSS 未生效问题
- 🐛 **Dropdown 虚拟滚动修复**: 修复虚拟滚动使用未注册 `DropdownItem` 组件的警告
- 🐛 **useNamespace 方法补充**: 新增 `is()` 和 `em()` 方法，修复 Markdown 组件 TypeError

### v0.1.53

- 🐛 **Table 右键菜单选择器修复**: 修复 Teleport 后祖先选择器失效，context menu 尺寸样式正确匹配
- ♻️ **FlowChart CSS z-index 变量化**: 浮层 z-index 从硬编码改为 CSS 变量，支持主题定制
- ♻️ **Menu icon 尺寸定义统一化**: 移除重复定义，统一由 menu.css 按尺寸变体管理
- 📐 **Design Token 间距系统更新**: 新增 2xs/3xl 间距 token，调整基准值体系
- 📖 **Teleported 组件文档**: 新增 Menu/Table Teleport 后 CSS 变量覆盖注意事项

### v0.1.52

- 📝 **版本号更新**: 版本号更新至 v0.1.52
- ✅ **构建验证**: vp check / vp build / vp pack / vp dev 全部验证通过

### v0.1.51

- 🔧 **FlowChart 流程图组件增强**: 虚拟渲染 prop 控制激活、圆形布局根节点分布优化、Manhattan 全局路由算法实现
- 🔧 **Form 表单组件增强**: 新增表单标签布局支持、提交失败时滚动定位首个错误字段
- 🐛 **FlowChart 修复**: Toast 定时器清理、右键菜单 readonly 模式守卫、曼哈顿路由 A* 可达性修复
- ♻️ **FlowChart 优化**: 小地图节点缓存优化、提取共享 NodeBounds/computeExitEntry 至 utils
- ✅ **测试补充**: 新增 context-menu / circular-layout / virtual-render 测试

### v0.1.50

- 📝 **版本号更新**: 版本号更新至 v0.1.50
- ✅ **构建验证**: vp check / vp build / vp pack / vp dev 全部验证通过

### v0.1.49

- 📝 **版本号更新**: 版本号更新至 v0.1.49
- ✅ **构建验证**: vp check / vp build / vp pack / vp dev 全部验证通过

### v0.1.48

- 🔧 **组件尺寸系统扩展**：CheckboxGroup/DatePicker/DateRangePicker/TimePicker/PinInput 新增 `size` 属性，支持 mini/small/medium/large 四种尺寸
- 🔧 **Rate 评分组件**：图标大小改为根据尺寸自适应
- 🔧 **Table 行高控制**：新增 `headerHeight` 和 `cellHeight` 属性，支持数字或 CSS 字符串自定义表格行高
- ♻️ **输入框内边距 Token 优化**：调整 `--yd-input-padding-*` 系列变量优化视觉比例
- 📦 **依赖升级**：happy-dom/marked/vite-plus/vue-i18n/vue-tsc 版本更新

### v0.1.47

- 🔧 **Empty 空状态组件增强**：新增 `title` 标题、`imageUrl` 自定义图片、`icon` 自定义图标、`imageStyle` 图片样式，新增 `success`/`warning`/`error` 语义类型预设（带颜色）
- 🌐 **国际化增强**：新增 captcha.unavailable、empty.search/network/success/warning/error 翻译
- ♻️ **组件 i18n 优化**：Button/Captcha/Cascader/DatePicker/TimePicker/Transfer/List 硬编码文案改用 i18n
- 📝 **Empty 文档完善**：新增类型预设、尺寸、自定义图片/图标、标题、操作按钮等示例

### v0.1.46

- 🐛 **TreeSelect 缓存修复**：修复 `visibleNodesCache` 缓存问题，加入 `nodesRef` 追踪防止 stale slice
- 🐛 **Table 虚拟滚动修复**：虚拟模式使用固定 `height` 替代 `maxHeight`，修复虚拟滚动高度异常
- 🐛 **List 虚拟滚动修复**：虚拟模式使用固定 `height` 替代 `maxHeight`，修复虚拟滚动高度异常
- 🐛 **Tree 组件全面审计**：修复展开错乱、勾选传播、DFS 顺序、缓存失效、RAF 泄漏等 13 项问题

### v0.1.45

- ♻️ **Composables & Config Provider 优化**：新增 `usePopperPosition` 组合式函数统一 Popper 位置计算，新增 `BREAKPOINT_VALUES` 断点常量
- ♻️ **Table Composables 优化**：15 个表格相关组合式函数全面优化（clipboard/column-resize/context-menu/export/filter/fixed/import/keyboard/selection/sort/tooltip/tree/validation/virtual）
- ♻️ **反馈组件优化**：Popover / Tooltip / Popconfirm 统一重构使用 `usePopperPosition`

### v0.1.44

- 🔧 **Transfer 增强**：disabled/loading 状态、搜索清除、panelWidth/size 配置、ARIA 无障碍、item 插槽、批量移动
- 🔧 **List 增强**：虚拟滚动、骨架屏增强（头像/标题/多行）、选中/禁用状态、ARIA 无障碍
- ♻️ **Table 虚拟滚动优化**：cachedData 引用缓存避免不必要重渲染
- 🌐 **i18n 新增**：Transfer loading/clearSearch/moveAllToTarget/moveAllToSource 翻译
- 📝 **文档**: List 优化分析文档 + 文档内容扩展
- ✅ **测试**: List 组件测试用例

### v0.1.43

- 🔧 **Tree 组件增强**：虚拟滚动、节点拖拽排序、右键菜单、展开/折叠动画、懒加载子节点
- 🔧 **TreeSelect 组件增强**：多选模式、搜索过滤、级联选择、下拉面板虚拟滚动
- 🔧 **Table 组件增强**：单元格内联编辑、数据管道、行展开、筛选处理器、键盘导航、多选管理、多列排序、表格内树形展开、行级校验
- ♻️ **Tree 数据管理重构**：逻辑迁移至 tree-utils 工具函数
- ♻️ **TreeSelect 重构**：全面重构组件内部逻辑

### v0.1.42

- 📝 **版本号更新**: 版本号更新至 v0.1.42
- ✅ **构建验证**: vp check / vp build / vp pack / vp staged 全部验证通过
- 🔍 **TypeScript 类型检查**: vue-tsc --noEmit 零错误通过

### v0.1.41

- 🆕 **BackTop 返回顶部组件** (`YdBackTop`)：平滑滚动、自定义触发高度/位置/容器，暴露 `back`/`scrollToTop`/`visible`
- 🏗️ **Popper 定位系统**：`use-popper` + `popper-position` 组合式函数，Tooltip / Popover / Popconfirm 统一重构
- 🌗 **系统级暗色模式**：跟随系统 `prefers-color-scheme: dark`（SSR 安全）
- 🔒 **Markdown 安全增强**：移除 `target` 属性防御标签页劫持，更新安全测试

### v0.1.39

- 🐛 **Menu 类型修复**: 修复 safeIconFallback vue-tsc TS6133 误报（template v-html 用法未跟踪）
- ♻️ **类型检查优化**: 全组件 vue-tsc 零错误，构建验证通过

### v0.1.38

- 📝 **版本号更新**: 版本号更新至 v0.1.38
- 📖 **文档**: CHANGELOG、README、VitePress 首页版本记录同步更新

### v0.1.37

- 🔧 **Calendar 增强**: 事件/待办支持、大日历模式、键盘导航、无障碍
- 🔧 **Upload 增强**: 多文件拖拽上传、进度追踪、文件预览
- 🔧 **Login 优化**: 表单验证、记住密码功能
- 🔧 **Layout 优化**: 侧边栏折叠动画、响应式适配
- 🔧 **i18n 增强**: 新增 use-i18n 组合式函数
- 🔧 **安全增强**: 图标 XSS 校验、Markdown 安全过滤
- ✅ **测试补充**: icon-security、markdown-security 测试用例

### v0.1.36

- 🐛 **Calendar 日历组件类型修复**: 将 CalendarEvent/CalendarDay 接口提取到 types.ts，修复 Vue SFC 类型导出问题 (TS2614)
- 🐛 **Table Pagination 测试修复**: 修复 i18n 导入错误，改用 getI18nInstance() 获取实例

### v0.1.34

- 🔧 **Markdown 懒加载**: highlight.js/marked 动态导入，初始包体积减少约 5MB
- 🔧 **LoadingBar 增强**: 新增 dispose() 方法，支持手动销毁清理资源
- 🔧 **Modal/Drawer**: 统一使用 useOverlay 管理遮罩层逻辑
- ✅ **测试补充**: Select 组件测试用例，use-table-filter 测试修复
- ♻️ **Table 筛选器**: use-table-filter 类型定义改进

### v0.1.33

- 🔧 **Table 表格拆分**: 7 个新 composable（数据管道/单元格编辑/展开行/筛选/行操作/选择/子组件 props）
- 🔧 **Anchor 增强**: href XSS 安全校验 + items 变更监听自动重建 Observer
- 🔧 **焦点陷阱**: useOverlay 新增 Focus Trap，Modal/Drawer 按 Tab 焦点循环
- 🔧 **SchemaForm**: 合并 internalModel 双 watcher 减少冗余
- ♻️ **代码质量**: 83 个文件代码优化（类型修复/未使用变量清理/SSR 安全检查）
- ♻️ **构建优化**: exports 简化、tsconfig 路径别名、oxlint 规则增强
- 🐛 **Bug 修复**: Table 响应式、Anchor XSS、SchemaForm watcher、Chart 类型错误

### v0.1.32

- 🔧 **ContextMenu 增强**: 鼠标悬停自动展开子菜单，单子菜单同时只展开一个
- 🔧 **Watermark SSR 兼容**: Canvas 懒加载，zIndex 默认值改为 9999
- ♻️ **事件监听迁移**: DateRangePicker/DatePicker/TimePicker/Watermark 统一迁移至 onEvent 注册表
- ♻️ **Table 展开行修复**: expandedRows Set 每次变更创建新实例确保 Vue 响应式追踪
- ♻️ **构建优化**: vite manualChunks 路径修复、oxlint 规则增强、CI 新增 validate 步骤
- ♻️ **工具函数**: tree-utils mapTree 迭代式后序遍历、crypto HMAC 简化
- 🐛 **Bug 修复**: Tree expandedRows 响应式、Watermark SSR 报错、ContextMenu 交互、vite 路径

### v0.1.31

- 🔧 **Watermark 防篡改**: MutationObserver 监听防止水印被删除/修改，图片加载失败自动回退文本
- 🔧 **Tree 优化**: TreeNode 新增 level 属性，use-tree-data 递归改迭代
- ♻️ **TypeScript 类型修复**: Input/Radio/TreeSelect/Form/Layout/Menu/Chart 等全面类型修复
- ♻️ **事件监听优化**: DatePicker/TimePicker/DateRangePicker 统一使用 onEvent
- 🐛 **Bug 修复**: Watermark 图片回退、Form pattern 校验、TreeSelect level undefined、表格粘贴 NaN

### v0.1.30

- 🔧 **Popconfirm 重构**: 智能边界检测与自动翻转定位、箭头指示器、滚动自动关闭、`offset`/`hideIcon` props
- 🔧 **Table 列头对齐**: 修复 flex 布局下 text-align 无效问题（改用 justify-content）
- 🔧 **Layout 企业主题**: 新增 corporate 主题，侧边栏蓝色主题配色
- 🔧 **TabBar 优化**: 关闭 tab 时自动隐藏 tooltip
- 🐛 **Demo 修复**: YdContextMenu 自动导入引用修复

### v0.1.29

- 🔧 **组件优化**: Select 虚拟滚动、Markdown 独立实例、Icon XSS 安全验证、ConfigProvider 内存泄漏修复、Drawer/Modal/Notification i18n
- 🔧 **工具函数增强**: debounce 新增 cancel/flush、deepClone 循环引用检测、tree-utils 递归改迭代
- 🔧 **类型增强**: DeepPartial/DeepRequired/DeepReadonly/DeepFrozen 正确处理 Builtin 类型
- 🔧 **安全**: Resolver 对齐 unplugin-vue-components 标准接口，crypto 密钥缓存 SHA-256 哈希
- 🌐 **国际化**: 新增 drawer/notification/tabs 语言键
- 🎨 **样式**: 新增 Login 渐变主题 CSS 变量
- ⚙️ **配置**: sideEffects 新增 locales，oxlintrc 规则优化

### v0.1.28

- 🔧 **配置优化**: 修复 README 中 dist/index.mjs 引用，修复 VitePress 页脚版权年份
- ✅ **构建验证**: vp check / build / pack / staged 通过

### v0.1.27

- 🏗️ **组件库配置优化**: 新增 subpath exports 支持按模块独立引入（components/composables/utils/types/resolver），ESM+CJS 双格式输出，DTS 类型自动生成
- 🧪 **测试配置**: 新增 vitest 测试配置及 80% 覆盖率阈值
- 📝 **文档**: README 新增按模块引入示例，Bundle 信息更新
- ♻️ **依赖升级**: vite-plus 0.2.1, happy-dom 20.10.6, oxc-minify 0.137, vue 3.5.38

### v0.1.26

- 🔧 **组件修复**: 修复 Captcha、Cascader、Icon、Markdown、Select、Upload、Image、Watermark、ContextMenu 等多个组件报错问题
- 🌐 **国际化**: 新增 en-US.json 和 zh-CN.json 语言包
- 🔧 **功能增强**: 保存 size 配置和 tabs 显示功能，size 格式化优化
- 📝 **文档**: CHANGELOG、README、VitePress 首页版本记录同步更新

### v0.1.25

- 📝 版本号更新至 v0.1.25
- 📖 **文档**: CHANGELOG、README、VitePress 首页版本记录同步更新

### v0.1.24

- 🔧 **Table 表格组件增强**
  - 新增列筛选功能（filter dropdown，支持包含/等于/开头是/结尾是）
  - 新增列拖拽排序、列宽度调整、单元格 tooltip、全选功能
  - 完善 i18n 国际化支持

- 🔧 **Tree 树形组件增强**
  - 重构配置结构，使用配置对象
  - 新增键盘导航、更多插槽、条纹/边框样式

- 🔧 **CrudPage 增删改查页面增强**
  - 重新设计操作按钮布局，新增筛选条件折叠/展开功能

- ♻️ Chart、Menu、Tabs、LoadingBar 等组件优化

### v0.1.23

- 📝 版本号更新至 v0.1.23
- 📖 **文档**: CHANGELOG、README、VitePress 首页版本记录同步更新

### v0.1.22

- 📝 版本号更新至 v0.1.22
- 📖 **文档**: CHANGELOG、README、VitePress 首页版本记录同步更新

### v0.1.21

- 📝 版本号更新至 v0.1.21
- 📖 **文档**: CHANGELOG、README、VitePress 首页版本记录同步更新

### v0.1.20

- 📝 版本号更新至 v0.1.20
- 📖 **文档**: CHANGELOG、README、VitePress 首页版本记录同步更新

### v0.1.19

- 📖 **文档**: 新增 Design Token 设计令牌使用指南
- 📖 **文档**: ConfigProvider 文档更新为新版语义化 Token 命名
- 📝 **CHANGELOG**: 格式优化 — 增加 Breaking Changes / Deprecations / Bug Fixes 分类
- 🎨 **样式**: themes.css 精简 — 消除 light/corporate 主题的 CSS 变量重复
- 🐛 **模板**: 新增 Issue 模板 (Bug / Feature / Integration)

### v0.1.18

- 版本号更新，文档同步

### v0.1.17

- 📖 **新文档**: FilterCriteria 筛选条件组件文档
- 📖 **VitePress**: sidebar 新增 FilterCriteria 入口
- 🔧 **修复**: Progress 组件分类修正 (导航→数据展示)
- 🔧 **修复**: 首页安装命令格式修正 (pnpm→vp)

### v0.1.16

- 📖 **新文档**: Popover 弹出框、LayoutFooter 底部布局
- 📖 **文档**: 各组件说明文档审查完善
- ✅ **构建验证**: vp check / build / pack / staged 通过

### v0.1.15

- 版本号更新，构建验证通过

### v0.1.14

- ♻️ **代码优化**: 组件代码符合企业级标准
- ✅ 代码审查通过，无冗余代码
- ✅ 构建验证通过

### v0.1.13

- 🏗️ **Layout 增强**: 新增 SettingItem 类型和设置预设配置
- 🔧 **修复**: vp check 警告清理

### v0.1.12

- 🏗️ 优化构建配置

### v0.0.1

- **release**: 版本号更新至 v0.0.1
- **enhancement**: 优化构建配置

## 安装

```bash
vp add yd-admin
```

## 快速开始

```vue
<script setup>
import { YdButton } from "yd-admin";
</script>

<template>
  <YdButton variant="primary">主要按钮</YdButton>
</template>
```
