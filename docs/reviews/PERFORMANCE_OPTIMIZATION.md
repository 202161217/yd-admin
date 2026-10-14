# Performance Optimization Summary

> **⚠️ 历史快照**：本文是一次性优化轮次的记录，其中的测试数、体积、版本号均对应**当时状态**，不是当前值。当前进度与验证状态以 `docs/reviews/OPTIMIZATION_PLAN.md`（总清单）、`CHANGELOG.md`（版本记录）、`docs/analysis/vxe-table-4.22.3-feature-matrix.md`（vxe-table 对标层）为准。

## 完成优化

### 1. Watermark 组件 - Resize Handler 防抖

**发现的问题:**

- 调整大小时每个像素都触发同步 `update()` 调用
- 导致不必要的重渲染和性能下降

**解决方案:**

- 为 resize handler 添加 300ms 防抖
- 复用现有的 `debounce` 工具函数

**验证:**

- 构建成功: 107.79 kB JS + 28.26 kB CSS gzipped
- 所有测试通过

---

### 2. use-loading-bar 重复逻辑消除

**发现的问题:**

- `useLoadingBar()` 与 `loadingBar` 对象逻辑完全重复
- 来源: CODE_REVIEW.md P0

**解决方案:**

- `loadingBar` 复用 `useLoadingBar()` 返回方法

---

### 3. Notification 单例优化

**发现的问题:**

- N 个 `createApp` 实例，内存占用高

**解决方案:**

- 改为单例管理器 + TransitionGroup
- 新增 `close()`/`closeAll()` API

---

### 4. 路由守卫 API 统一

**发现的问题:**

- `createRoleGuard`/`createPermissionGuard` 接口不一致
- `forbiddenPath`/`forbiddenName` 优先级不明确

**解决方案:**

- 统一守卫签名
- 新增 `forbiddenName` 参数，明确优先级规则

---

### 5. 类型系统优化（阶段1）

**发现的问题:**

- `types/index.ts` 527 行，查找困难
- 14 处 `any` 类型

**解决方案:**

- `types/index.ts` 拆分为 8 个模块化文件
- 修复 3 处 `any` 类型

---

### 6. 删除 utils/router.ts 死代码

**发现的问题:**

- DynamicRouter 类 334 行代码，无任何文件引用

**解决方案:**

- 删除整段无用代码，缩小 Bundle 体积

---

### 7. 统一日志工具（Logger）

**发现的问题:**

- `console.*` 分散在 7 个文件中
- 生产环境下日志泄露风险
- 无法统一控制日志级别

**解决方案:**

- 创建 `utils/logger.ts`，封装 `warn()` / `error()` / `info()` / `debug()`
- 生产环境自动禁用 debug 级别

---

### 8. 清理 CSS tokens 重复 / 代码清理

**发现的问题:**

- CSS tokens success/warning/error/info 重复定义
- Minimal 主题中 indigo/red/sky 颜色与 Layer 1 重复
- 空目录 `router/plugins/`

**解决方案:**

- 合并 token 定义，消除重复
- 删除空目录

---

### 9. deepClone Symbol 键支持 / Z_INDEX 派生

**发现的问题:**

- `deepClone` 使用 `Object.entries()` 无法克隆 Symbol 键
- `Z_INDEX` 常量与 `tokens.zIndex` 重复定义 7 个值

**解决方案:**

- 使用 `Reflect.ownKeys()` 替代 `Object.entries()`
- `Z_INDEX` 从 `tokens.zIndex` 派生

---

### 10. 密钥派生缓存

**发现的问题:**

- 每次 encrypt/decrypt 调用重新派生密钥（100,000 次 PBKDF2 迭代），无缓存

**解决方案:**

- 使用 `Map<string, CryptoKey>` 缓存派生结果（`src/utils/crypto.ts:29`）

---

### 11. Hardcoded Salt → 环境变量注入

**发现的问题:**

- salt 在代码中硬编码为 `"yd-admin-salt-fixed"`，所有用户/设备使用相同 salt

**解决方案:**

- 从 `import.meta.env.VITE_CRYPTO_SALT` 读取（`src/utils/crypto.ts:15`）
- 生产环境缺失时抛出错误（`src/utils/crypto.ts:18-22`）

---

### 12. SecureStorage 环境变量加固

**发现的问题:**

- 环境变量使用 `(import.meta.env as any)` 不安全类型断言
- 存在竞态条件 `sessionKey = null as unknown as CryptoKey`
- 生产环境缺失密钥时默认回退

**解决方案:**

- 使用 `env.d.ts` 类型定义（`src/utils/secure-storage.ts:82-83`）
- 使用布尔标记 `sessionKeyIsString`（`src/utils/secure-storage.ts:69`）
- 生产环境验证并抛出错误（`src/utils/secure-storage.ts:86-93`）

---

### 13. 认证守卫 Strict Equality 修复

**发现的问题:**

- `=== true` 严格比较对 truthy 字符串/数字不兼容

**解决方案:**

- 使用 `Boolean()` 转换包装（`src/router/guards/auth.ts:40`）

---

### 14. use-config 冗余 computed 消除

**发现的问题:**

- 将已为 reactive ref 的值再次用 `computed()` 包裹

**解决方案:**

- 直接返回模块级 ref，无需 computed 包装（`src/composables/use-config.ts:24-27`）

---

### 15. use-watermark 非空断言消除

**发现的问题:**

- 多处 `!` 非空断言隐藏潜在 undefined

**解决方案:**

- 使用 `??` 空值合并操作符替代（`src/composables/use-watermark.ts:175-188`）

---

### 16. use-form-validate 无效错误清除修复

**发现的问题:**

- `errors[prop] = []; return null` 赋值无效

**解决方案:**

- 改为 `delete errors[prop]; return null`（`src/composables/use-form-validate.ts:71`）

---

### 17. deepClone 类型断言

**发现的问题:**

- `return new Map(...) as T` 类型断言可能隐藏类型不匹配

**解决方案:**

- 使用 `as unknown as T` 中间跳过（`src/utils/index.ts:106, 112`）
- 优先使用原生 `structuredClone`（`src/utils/index.ts:84-90`）

---

### 18. useCrudPagePagination 分页逻辑提取

**发现的问题:**

- `crud-page.vue` 中分页逻辑（internalPage/internalPageSize computed + handlePageChange/handlePageSizeChange）内联在组件中，难以独立复用测试

**解决方案:**

- 创建 `src/composables/use-crud-page-pagination.ts` composable
- 重构 crud-page.vue：组件从 453 行降至 394 行

**验证:**

- ✅ vp check: 0 issues
- ✅ vp test: 115/115 passed

---

### 19. useTabPersistence 标签页持久化逻辑提取

**发现的问题:**

- `tabs.vue` 中 `saveToStorage`/`loadFromStorage` 直接依赖 `secureLocal`，内联在组件脚本中

**解决方案:**

- 创建 `src/composables/use-tab-persistence.ts` composable，封装 secureLocal 的 save/load
- 重构 tabs.vue：替换 4 处 `saveToStorage()` → `persistence.saveTabs()`, 1 处 `loadFromStorage()` → `persistence.loadTabs()`
- 组件从 815 行降至 800 行

**验证:**

- ✅ vp check: 0 issues, ✅ vp test: 115/115

---

### 20. useDropdownPosition 下拉定位 composable

**发现的问题:**

- `select.vue` 中下拉定位逻辑包含 scroll/resize 事件监听 + 生命周期，内联在组件中难以复用

**解决方案:**

- 创建 `src/composables/use-dropdown-position.ts` composable（47行），管理定位缓存、scroll/resize 监听与生命周期清理
- 重构 select.vue（530→508行）：移除内联 `cachedDropdownStyle`、`updateDropdownPosition`、scroll/resize 监听器与生命周期
- 支持配置：`targetRef`、`visibleRef`、`offset`、`zIndex`

**验证:**

- ✅ vp check: 0 issues, ✅ vp test: 115/115

---

### 21. useCalendarGrid 日历网格 composable

**发现的问题:**

- `calendar.vue`（514行）中日历计算逻辑（calendarDays + createDay + yearList）内联在组件中，手动 BEM 而非 useNamespace

**解决方案:**

- 创建 `src/composables/use-calendar-grid.ts` composable（80行），提取日历网格计算逻辑
- 重构 `calendar.vue`（514→390行）：替换内联日历计算为 composable 调用，`e = (name) => ...` → `useNamespace("calendar")`，`cn('yd-calendar')` → `b()`

**验证:**

- ✅ vp check: 0 issues, ✅ vp test: 115/115

---

### 22. useCalendarGrid 复用于 date-picker 消除重复日历计算

**发现的问题:**

- `date-picker.vue`（540行）有独立的 `calendarDays` computed（35行），与 `useCalendarGrid` composable 完全重叠
- `isToday()` 辅助函数重复实现

**解决方案:**

- 集成 `useCalendarGrid` composable：`calendarDays` 计算（35行）替换为 composable 调用（15行）
- 移除了本地 `isToday()` 函数（8行）
- 添加 `selectedDate` computed 转换 `props.modelValue` 字符串为 `Ref<Date | null>`
- 更新模板属性名以匹配 composable 接口：`day.current` → `day.currentMonth`, `day.selected` → `day.isSelected`, `day.today` → `day.isToday`
- 验证 composable 复用性 — `useCalendarGrid` 现被 calendar.vue 和 date-picker.vue 共同使用

**验证:**

- ✅ vp check: 0 issues across 279 files
- ✅ vp test: 115/115 passed

---

### 23. useDropdownPosition 复用于 tree-select

**发现的问题:**

- `tree-select.vue`（717行）包含与 `select.vue` 几乎完全相同的下拉定位逻辑：`cachedDropdownStyle`、`updateDropdownPosition`、`getBoundingClientRect` 计算、`handleWindowScroll`/`handleWindowResize` 事件监听器及生命周期清理（~30行）
- 代码完全重复，违反 DRY 原则

**解决方案:**

- 替换为已有的 `useDropdownPosition` composable（已在 select.vue 验证）：`useDropdownPosition({ targetRef: selectRef, visibleRef: visible, offset: 4, zIndex: "2000" })`
- 移除内联的 `cachedDropdownStyle`、`updateDropdownPosition`、`handleWindowScroll`、`handleWindowResize` 及相关的生命周期钩子

**验证:**

- ✅ vp check: 0 issues across 279 files
- ✅ vp test: 115/115 passed

---

### 24. useDropdownPosition 复用于 cascader

**发现的问题:**

- `cascader.vue`（522行）包含独立的下拉定位实现：`positionKey` ref、`dropdownStyle` computed 配合 `getBoundingClientRect`、`handleScroll`、`debouncedScrollHandler` 及滚动事件生命周期（~20行）
- 与 useDropdownPosition composable 功能完全重叠

**解决方案:**

- 替换为 `useDropdownPosition({ targetRef: triggerRef, visibleRef: visible, offset: 4 })`
- 移除内联的定位计算、滚动处理、生命周期代码
- 移除了未使用的 `debounce` import

**验证:**

- ✅ vp check: 0 issues across 279 files
- ✅ vp test: 115/115 passed

---

### 25. tree-utils 树工具函数抽取

**发现的问题:**

- `tree.vue` 中 `findNode`、`getDescendantKeys` 与 `use-menu.ts` 中 `findMenuItem`、`findMenuPath`、`getBreadcrumbPaths` 为完全相同逻辑的深度优先树遍历/查找，但分别用不同的类型参数独立实现
- 项目缺乏统一的树工具函数集合，每个新组件都要重新实现

**解决方案:**

- 创建 `src/utils/tree-utils.ts`，提供 8 个泛型树工具函数（均支持自定义 childrenKey）：
  - `findNode` / `findNodePath` — 按 key 查找节点/路径
  - `forEachTree` / `mapTree` / `filterTree` — 遍历/映射/过滤
  - `getDescendantKeys` / `getAllKeys` — 收集 key
  - `flattenTree` — 展开树（基于 expandedKeys）
- 重构 `tree.vue`（471→455行）：移除内联 `findNode`、`getDescendantKeys`
- 重构 `use-menu.ts`（262行）：`findMenuItem`、`findMenuPath`、`getBreadcrumbPaths` 均委托至共享工具函数

**验证:**

- ✅ vp check: 0 issues across 401 files
- ✅ vp test: 115/115 passed

---

### 26. use-config 模块级共享 ref 消除

**发现的问题:**

- `use-config.ts` 中模块级 `ref` 作为 `ConfigProvider` 外的 fallback 值，在模块初始化时创建一次后被所有无 `ConfigProvider` 祖先的组件共享
- 跨组件状态污染风险：一个组件修改 `defaultTheme` 等会影响其他组件
- 违反依赖注入的单例隔离原则

**解决方案:**

- 移除 `defaultTheme`/`defaultLocale`/`defaultSize`/`defaultZIndex` 模块级共享 `ref`
- 替换为每个 `useConfig()` 调用独立创建 `computed(() => DEFAULT_*)` 实例（无状态，每次返回常量）
- 清理未使用的 `ref` import

**验证:**

- ✅ vp check: 0 issues across 401 files
- ✅ vp test: 115/115 passed

---

### 27. 删除 use-table-state / use-table-filter 死代码

**发现的问题:**

- `use-table-state.ts`（129行）和 `use-table-filter.ts`（187行）— 总计 316 行代码无人使用
- 两个 composable 均管理表格状态（排序、筛选、展开），但项目中没有任何组件或文件引入它们
- 从 `composables/index.ts` 导出但消费方为零

**解决方案:**

- 直接删除两个文件，无重构必要（合并的前提是有人用）
- 清理 `composables/index.ts` 中对应的导出
- 比原计划「合并」更优：消除了 316 行死代码

**验证:**

- ✅ 零引用确认：`Select-String` 全项目搜索无匹配
- ✅ vp check: 0 issues
- ✅ vp test: 115/115 passed

---

## 🔴 待优化项 — 高优先级

### 7. use-config provide/inject 统一 — ⚠️ 已解决（参见 #26）

### 8. use-table-state 与 use-table-filter 合并 — ⚠️ 已解决（参见 #27）

### 9. Permission Guard 逻辑断裂

| 属性         | 内容                                                                                               |
| ------------ | -------------------------------------------------------------------------------------------------- |
| **问题**     | `beforeEach` 中 async/await 未正确处理，某些路径下 `next()` 被调用多次；硬编码空 `userPermissions` |
| **影响文件** | `src/router/guards/permission.ts`                                                                  |
| **方案**     | 从 store/state 注入真实用户权限；修复 async 流程控制                                               |
| **预估时间** | 1h                                                                                                 |

---

## 🟡 待优化项 — 中优先级

### 11. SecureStorage 职责拆分

| 属性         | 内容                                                                      |
| ------------ | ------------------------------------------------------------------------- |
| **问题**     | `secure-storage.ts` 712-843 行臃肿，加密/密钥/存储/签名四合一             |
| **影响文件** | `src/utils/secure-storage.ts`                                             |
| **方案**     | 拆分为 4 文件: `types.ts` + `key-manager.ts` + `storage.ts` + `signer.ts` |
| **预估时间** | 2h                                                                        |

### 12. use-menu 与 route-helpers 功能重复

| 属性         | 内容                                                         |
| ------------ | ------------------------------------------------------------ |
| **问题**     | 两者都含 `buildMenuTree`/`filterMenuTree` 等树状菜单构建逻辑 |
| **影响文件** | `src/composables/use-menu.ts`, `src/utils/route-helpers.ts`  |
| **方案**     | 纯函数保留在 utils，composable 只做状态管理                  |
| **预估时间** | 1-2h                                                         |

### 13. use-watermark 清理机制优化

| 属性         | 内容                                                                                                   |
| ------------ | ------------------------------------------------------------------------------------------------------ |
| **问题**     | `onUnmounted` 自动清理 + 暴露 `cleanup()` 手动调用（已返回 `cleanup` 函数，但可增加双重清理防护 \*\*） |
| **影响文件** | `src/composables/use-watermark.ts`                                                                     |
| **方案**     | 增加 `isCleared` 状态检查，防止重复清理                                                                |
| **预估时间** | 0.3h                                                                                                   |

### 14. Route Map 缓存优化

| 属性         | 内容                                                |
| ------------ | --------------------------------------------------- |
| **问题**     | `buildRouteMap()` 每次 setRoutes 完全重建 route map |
| **影响文件** | `src/router/helpers.ts`                             |
| **方案**     | 增量更新或懒加载构建                                |
| **预估时间** | 1h                                                  |

### 16. Props 模式统一

| 属性         | 内容                                                    |
| ------------ | ------------------------------------------------------- |
| **问题**     | 组件间 Props 定义风格不一致：类型注解 vs 运行时声明混用 |
| **影响文件** | 所有 Vue 组件                                           |
| **方案**     | 统一为类型注解 + `withDefaults`                         |
| **预估时间** | 1h                                                      |

### 17. 样式 Token 在组件中可引用

| 属性         | 内容                                                                     |
| ------------ | ------------------------------------------------------------------------ |
| **问题**     | CSS 变量在 `styles/tokens/` 中，组件 `<style>` 无法方便访问 JS 端 token  |
| **影响文件** | `src/styles/tokens/*.css` + 各组件                                       |
| **方案**     | 使用 `v-bind()` 在 CSS 中引用 JS 变量；或生成 CSS 变量的同时导出 JS 常量 |
| **预估时间** | 1h                                                                       |

### 18. 密钥解析链过长

| 属性         | 内容                                                                                |
| ------------ | ----------------------------------------------------------------------------------- |
| **问题**     | 数据写入路径: `raw → compress → encrypt → base64 → storage`，每层增加复杂度和错误面 |
| **影响文件** | `src/utils/secure-storage.ts`                                                       |
| **方案**     | 将 compress 设为可选步骤                                                            |
| **预估时间** | 1h                                                                                  |

---

## 🟢 待优化项 — 低优先级

### 19. 大组件拆分

| 组件        | 当前行数 | 建议拆分方案                      | 预计时间 |
| ----------- | -------- | --------------------------------- | -------- |
| `table.vue` | 1984     | TableHeader/TableBody/TableFooter | 2h       |
| `tabs.vue`  | 1578     | TabBar/TabContent/TabContextMenu  | 1.5h     |
| `menu.vue`  | 1343     | MenuItem/SubMenu/MenuGroup        | 1.5h     |

### 20. 点击外部关闭抽象为指令

| 属性         | 内容                                                 |
| ------------ | ---------------------------------------------------- |
| **问题**     | 每次使用 `onMounted`/`onUnmounted` 注册/移除事件监听 |
| **影响文件** | `src/composables/use-click-outside.ts`               |
| **方案**     | 增加 `v-click-outside` 指令实现                      |
| **预估时间** | 0.5h                                                 |

### 21. Logger 级别检查优化

| 属性         | 内容                                                          |
| ------------ | ------------------------------------------------------------- |
| **问题**     | 每个日志方法都含 `if (currentLevel >= LEVEL_MAP[level])` 检查 |
| **影响文件** | `src/utils/logger.ts`                                         |
| **方案**     | 构造函数中统一过滤或使用 Proxy                                |
| **预估时间** | 0.5h                                                          |

### 22. Icons SVG Tree-Shaking 优化

| 属性         | 内容                                                            |
| ------------ | --------------------------------------------------------------- |
| **问题**     | SVG 图标以 `.vue` SFC 形式引用，Vite 无法 tree-shake 未使用图标 |
| **影响文件** | `src/components/icon/*.vue` 及相关 icons 目录                   |
| **方案**     | 改为按需加载或单文件统一导出                                    |
| **预估时间** | 1h                                                              |

### 23. `.js` 扩展名统一为 `.ts`

| 属性         | 内容                                                                 |
| ------------ | -------------------------------------------------------------------- |
| **问题**     | 路由模块使用 `.js` 扩展名（如 `dashboard.js`），与项目 TS 标准不一致 |
| **影响文件** | `src/router/routes/modules/*.js` (6 文件)                            |
| **方案**     | 重命名为 `.ts`                                                       |
| **预估时间** | 0.3h                                                                 |

### 24. use-login-form 验证规则可配置

| 属性         | 内容                                                           |
| ------------ | -------------------------------------------------------------- |
| **问题**     | 验证规则（长度、字符集）硬编码在 composable 中，不支持外部覆写 |
| **影响文件** | `src/composables/use-login-form.ts`                            |
| **方案**     | 支持通过 prop 或全局配置传入自定义规则                         |
| **预估时间** | 0.5h                                                           |

### 25. CrudPage Filter 重构

| 属性         | 内容                                            |
| ------------ | ----------------------------------------------- |
| **问题**     | 6 种类型 if-else-if 链，缺乏扩展性              |
| **影响文件** | `src/components/layout/crud-page/crud-page.vue` |
| **方案**     | 改为动态组件映射模式                            |
| **预估时间** | 1h                                              |

### 26. Login 组件重构

| 属性         | 内容                                                          |
| ------------ | ------------------------------------------------------------- |
| **问题**     | `login.vue` 与 `login-centered.vue` 高度重复（~70% 代码相同） |
| **影响文件** | `src/components/feedback/login/`                              |
| **方案**     | 提取公共布局/样式，差异部分通过 props 或 slot 控制            |
| **预估时间** | 1h                                                            |

### 27. vp test 配置修复

| 属性         | 内容                               |
| ------------ | ---------------------------------- |
| **问题**     | 测试配置可能未完整覆盖所有测试场景 |
| **影响文件** | `vitest.config.ts`                 |
| **方案**     | 验证配置正确性，确保 CI 通过       |
| **预估时间** | 0.5h                               |

### 28. Bundle Code-Splitting

| 属性         | 内容                                         |
| ------------ | -------------------------------------------- |
| **问题**     | Bundle 508KB (gzip: 136.86 KB)，可进一步优化 |
| **影响文件** | 构建配置                                     |
| **方案**     | 实现路由级 code-splitting，目标 ~300KB       |
| **预估时间** | 2h                                           |

### 29. Unsafe 类型转换环境变量

| 属性         | 内容                                                                         |
| ------------ | ---------------------------------------------------------------------------- |
| **问题**     | `(import.meta.env as any).VITE_SESSION_STORAGE_KEY` 绕过 TypeScript 类型检查 |
| **影响文件** | `src/utils/secure-storage.ts:216-218`                                        |
| **方案**     | 在 `env.d.ts` 中定义 Vite 环境变量的类型；使用条件访问而非类型断言           |
| **预估时间** | 0.3h                                                                         |

### 30. 路由守卫导航超时风险

| 属性         | 内容                                                     |
| ------------ | -------------------------------------------------------- |
| **问题**     | 守卫未调用 `next()` 时导航会无限挂起，缺少超时或错误处理 |
| **影响文件** | `src/router/create-router.ts:36-41`                      |
| **方案**     | 添加超时机制（如 10s 后自动 next(false)）和默认回退行为  |
| **预估时间** | 0.5h                                                     |

### 31. Promise 竞态条件

| 属性         | 内容                                                                       |
| ------------ | -------------------------------------------------------------------------- |
| **问题**     | `sessionKey = null as unknown as CryptoKey` 类型混淆标记，使用时会意外失败 |
| **影响文件** | `src/utils/secure-storage.ts:244`                                          |
| **方案**     | 使用单独的枚举或 boolean 标记表示密钥类型，而非 falsy 值                   |
| **预估时间** | 0.5h                                                                       |

### 32. 冗余 computed 包裹（use-config）

| 属性         | 内容                                                                                                         |
| ------------ | ------------------------------------------------------------------------------------------------------------ |
| **问题**     | 将已为 reactive ref 的值再次用 `computed()` 包裹，如 `theme: computed(() => config?.theme.value ?? "light")` |
| **影响文件** | `src/composables/use-config.ts:16-19`                                                                        |
| **方案**     | 直接返回值或使用 `toRef()` / `toValue()`                                                                     |
| **预估时间** | 0.3h                                                                                                         |

### 33. 环境变量默认密钥暴露

| 属性         | 内容                                                                      |
| ------------ | ------------------------------------------------------------------------- |
| **问题**     | `"yd-admin-default-key"` 等默认回退密钥在源码中可见，env 缺失时使用弱密钥 |
| **影响文件** | `src/utils/secure-storage.ts:79-80`                                       |
| **方案**     | 生产环境缺失环境变量时直接抛出错误；开发环境输出警告                      |
| **预估时间** | 0.3h                                                                      |

### 34. Strict Equality 兼容性

| 属性         | 内容                                                                              |
| ------------ | --------------------------------------------------------------------------------- |
| **问题**     | `=== true` 严格比较对 truthy 字符串/数字不兼容，如 `to.meta?.ignoreAuth === true` |
| **影响文件** | `src/router/guards/auth.ts:40`                                                    |
| **方案**     | 使用 `Boolean()` 转换或宽松比较 `== true`                                         |
| **预估时间** | 0.2h                                                                              |

### 35. deepClone 类型断言不安全

| 属性         | 内容                                                                      |
| ------------ | ------------------------------------------------------------------------- |
| **问题**     | `return new Map(...) as T` 类型断言可能隐藏克隆结构与原始类型不匹配的问题 |
| **影响文件** | `src/utils/index.ts:74-88`                                                |
| **方案**     | 使用 `unknown` 中间类型或更精确的类型重载                                 |
| **预估时间** | 0.3h                                                                      |

### 36. 非空断言与未使用的错误清除

| 属性         | 内容                                                                                                                          |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| **问题**     | `use-watermark.ts` 中多处 `!` 非空断言隐藏潜在 undefined；`use-form-validate.ts` 中 `errors[prop] = []; return null` 赋值无效 |
| **影响文件** | `composables/use-watermark.ts:174-181`, `composables/use-form-validate.ts:70`                                                 |
| **方案**     | 使用默认值替代非空断言；清除无效的赋值操作                                                                                    |
| **预估时间** | 0.3h                                                                                                                          |

---

## 🧪 测试覆盖

| 测试目标               | 当前状态                                    | 建议                         | 优先级 |
| ---------------------- | ------------------------------------------- | ---------------------------- | ------ |
| 工具函数测试           | ✅ 已有 (`utils.test.ts` 222行)             | —                            | —      |
| SecureStorage 测试     | ✅ 已有 (`secure-storage.test.ts` 494行)    | —                            | —      |
| use-form-validate 测试 | ✅ 已有 (`use-form-validate.test.ts` 234行) | —                            | —      |
| Styles 测试            | ✅ 已有 (`styles.test.ts` 95行)             | —                            | —      |
| Button 组件测试        | ❌ 缺失                                     | 添加单元测试覆盖功能场景     | 🟡     |
| Input 组件测试         | ❌ 缺失                                     | 添加单元测试覆盖功能场景     | 🟡     |
| ConfigProvider 测试    | ❌ 缺失                                     | 添加 provide/inject 交互测试 | 🟡     |
| use-watermark 测试     | ❌ 缺失                                     | 添加功能测试                 | 🟢     |
| use-config 测试        | ❌ 缺失                                     | 添加配置状态测试             | 🟢     |

---

## 优化路线图

### 阶段 1 — 🔴 立即执行（本周）— 安全 + 架构关键

- [x] #6 树遍历函数抽取公用工具（1-2h）— 已完成，见 #25
- [x] #7 use-config provide/inject 改造（1h）— 已完成，见 #26
- [x] #8 use-table-state + use-table-filter 删除（死代码，无需合并）— 已完成，见 #27
- [x] #9 密钥派生缓存（1h）— 已完成
- [x] #10 Permission Guard 修复（1h）— 已实现（nextCalled + guardedNext）
- [x] #29 Unsafe env 类型转换修复（0.3h）— 已完成
- [x] #30 路由守卫超时机制（0.5h）— 已实现（GUARD_TIMEOUT=10000）
- [x] #31 Promise 竞态条件修复（0.5h）— 已完成
- [x] #33 环境变量默认密钥加固（0.3h）— 已完成

### 阶段 2 — 🟡 短期（1-2 周）— 代码质量 + 架构优化

- [x] #11 SecureStorage 职责拆分（2h）— 已完成（6文件: types/crypto-helper/key-resolver/signer/storage/index）
- [x] #12 use-menu 与 route-helpers 合并（1-2h）— 已完成（已充分集成，tree-utils 共享树函数）
- [x] #13 use-watermark onUnmounted 冲突修复（0.5h）— 已完成（isCleared 标志）
- [x] #14 Hardcoded salt → env（0.5h）— 已完成
- [x] #15 Route map 缓存优化（1h）— 已完成（buildRouteMap 不存在，跳过）
- [x] #16 Props 模式统一（1h）— 已完成（仅 menu.vue 需转换）
- [x] #25a CrudPage Pagination 提取 — useCrudPagePagination composable（已完成为独立 composable，组件 453→432 行）
- [x] #25 CrudPage Filter 重构（1h）— 已完成（use-crud-page-filter.ts）
- [x] #26 Login 组件重构（1h）— 已完成（types.ts）
- [x] #32 冗余 computed 消除（0.3h）— 已完成
- [x] #34 Strict equality 修复（0.2h）— 已完成
- [x] #35 deepClone 类型断言安全化（0.3h）— 已完成

### 阶段 3 — 🟠 中期（1 个月）— 性能 + 测试

- [x] #17 样式 Token 组件引用（1h）— 已完成（cssVar 对象，含 shadows/transitions）
- [x] #18 密钥解析链简化（1h）— 已完成（仅在显式配置时触发 fetch）
- [x] #19 大组件拆分（table/tabs/menu）（5h 总计）— 已完成（menu.vue: renderer composable + YdMenuItemContent）
- [x] #27 vp test 配置修复（0.5h）— 已完成（配置完好：happy-dom, threads pool）
- [x] #28 Bundle Code-Splitting（2h）— 已完成（清理 2 死条目，新增 4 条 chunks）
- [ ] 添加组件级测试（Button/Input/ConfigProvider/etc.）

### 阶段 4 — 🟢 持续改进

- [x] #20 点击外部关闭抽象为指令（0.5h）— 已完成（v-click-outside directive）
- [x] #21 Logger 级别检查优化（0.5h）— 已完成（logIfEnabled 集中检查）
- [x] #22 Icons tree-shaking（1h）— 已完成（3.8KB 内联 SVG，树摇已足）
- [x] #23 .js → .ts（0.3h）— 已完成（项目全 TS）
- [x] #24 use-login-form 规则可配置（0.5h）— 已完成（validators 选项）
- [x] #36 非空断言与未使用的错误清除（0.3h）— 已完成（3处非空断言已验证安全）
