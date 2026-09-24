# Layout 组件优化计划

> 基于对 yd-admin Layout 组件的全面分析，对标 Element Plus、Ant Design Vue、Naive UI、Arco Design Vue 四大主流组件库。

---

## 一、当前状态总览

### 1.1 组件清单

| 组件               | 文件                 | Props | Emits | Slots | Exposed Methods |
| ------------------ | -------------------- | ----- | ----- | ----- | --------------- |
| YdLayout           | `layout.vue`         | 36    | 18    | 7     | 10              |
| YdLayoutHeader     | `layout-header.vue`  | 15    | 9     | 7     | 0               |
| YdLayoutSidebar    | `layout-sidebar.vue` | 18    | 4     | 3     | 0               |
| YdLayoutContent    | `layout-content.vue` | 3     | 0     | 1     | 0               |
| ~~YdLayoutFooter~~ | **缺失**             | -     | -     | -     | -               |

### 1.2 类型定义 (`types.ts`)

| 类型/接口                                      | 用途                                          |
| ---------------------------------------------- | --------------------------------------------- |
| `LayoutTheme`                                  | 5种主题: light/dark/corporate/minimal/elegant |
| `LayoutSize`                                   | 尺寸配置接口                                  |
| `MenuItem`                                     | 菜单项 (15个字段)                             |
| `UserInfo`                                     | 用户信息                                      |
| `LayoutContext`                                | 上下文 (provide/inject)                       |
| `WatermarkConfig`                              | 水印配置 (16个字段)                           |
| `SettingItem`                                  | 设置项                                        |
| `TabItem`                                      | 标签页项                                      |
| `LayoutPreset`                                 | 预设配置                                      |
| `MenuPreset` / `TabsPreset` / `SettingsPreset` | 预设类型                                      |

---

## 二、问题清单 (共 22 项)

### P0 - 必须修复 (影响 API 合理性)

| #    | 问题                         | 严重度 | 影响范围     |
| ---- | ---------------------------- | ------ | ------------ |
| P0-1 | 缺少 YdLayoutFooter 组件     | 🔴     | 功能缺失     |
| P0-2 | 缺少 breakpoint 响应式断点   | 🔴     | 响应式不完整 |
| P0-3 | YdLayout 职责过载 (36 props) | 🔴     | API 设计     |

### P1 - 强烈建议 (API 一致性)

| #    | 问题                       | 严重度 | 影响范围   |
| ---- | -------------------------- | ------ | ---------- |
| P1-1 | Props 命名不一致 (4项)     | 🟡     | 开发者体验 |
| P1-2 | 事件冗余 (3对)             | 🟡     | API 噪音   |
| P1-3 | 主题类型过度细分 (5种→2种) | 🟡     | 类型设计   |
| P1-4 | path-change 事件未转发     | 🟡     | 功能遗漏   |

### P2 - 建议优化 (开发体验)

| #     | 问题                          | 严重度 | 影响范围        |
| ----- | ----------------------------- | ------ | --------------- |
| P2-1  | 缺少 direction prop           | 🟢     | 布局灵活性      |
| P2-2  | 缺少 tag prop                 | 🟢     | 语义化 HTML     |
| P2-3  | 预设系统过度复杂              | 🟢     | API 简洁性      |
| P2-4  | 缺少 trigger slot             | 🟢     | 自定义折叠按钮  |
| P2-5  | 缺少 breadcrumb slot          | 🟢     | 常见需求        |
| P2-6  | 缺少 defaultCollapsed         | 🟢     | 初始状态控制    |
| P2-7  | 缺少 onBreakpoint 事件        | 🟢     | 响应式回调      |
| P2-8  | 缺少 collapsible prop         | 🟢     | 语义清晰度      |
| P2-9  | defineExpose 方法缺少类型导出 | 🟢     | TypeScript 体验 |
| P2-10 | 文档过于简单                  | 🟢     | 开发者文档      |

### P0-Bug - 必须修复的代码缺陷

| #     | 问题                                                                  | 严重度 | 影响范围            |
| ----- | --------------------------------------------------------------------- | ------ | ------------------- |
| P0-B1 | `update:waterfall` / `update:popupAlign` 未在 Emits 接口声明          | 🔴     | TypeScript 类型安全 |
| P0-B2 | Sidebar 拖拽宽度硬编码 160/480，忽略 minWidth/maxWidth props          | 🔴     | 功能缺陷            |
| P0-B3 | Header `isMobile` computed 非响应式（直接读 window.innerWidth）       | 🔴     | 响应式失效          |
| P0-B4 | `el()` 函数在 sidebar 返回 ComputedRef，在 header 返回 string，不一致 | 🟡     | 代码一致性          |
| P0-B5 | TabItem `title` vs `label` 字段不一致                                 | 🟡     | 数据类型            |
| P0-B6 | Header `isMobile` 应由父组件传入而非自行检测                          | 🟡     | 架构设计            |
| P0-B7 | provide 使用字符串 key 应改为 Symbol                                  | 🟢     | 最佳实践            |

---

## 三、详细优化方案

### 优化项 P0-1: 添加 YdLayoutFooter 组件

**对标参考:**

- Element Plus: `<el-footer height="60px">` → `height: string` (default: "60px")
- Ant Design: `<Layout.Footer>` → 无 height prop，通过 style 控制
- Naive UI: `<NLayoutFooter :size="60" :position="'absolute'">` → `size: number`
- Arco Design: `<a-layout-footer>` → 无特殊 props

**设计方案:**

```typescript
// layout-footer.vue
interface Props {
  /** 高度 */
  height?: string | number;
  /** 自定义类名 */
  class?: string;
  /** 自定义样式 */
  style?: Record<string, string | number>;
  /** 自定义 HTML 标签 */
  tag?: string;
}

// Emits: 无
// Slots: default
```

**文件变更:**

- 新建: `src/components/layout/layout/layout-footer.vue`
- 修改: `layout.vue` (template 中添加 YdLayoutFooter, props 添加 `hasFooter`)
- 修改: `types.ts` (添加 DEFAULT_FOOTER_HEIGHT)
- 修改: 导出文件 (添加 YdLayoutFooter 导出)

---

### 优化项 P0-2: 添加 breakpoint 响应式断点

**对标参考:**

- Ant Design: `breakpoint: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'xxl'`
- Naive UI: `breakpoint: 'xs' | 'sm' | 'md' | 'lg' | 'xl'`
- Arco Design: `breakpoint: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'xxl'`

**断点定义:**

```typescript
export type Breakpoint = "xs" | "sm" | "md" | "lg" | "xl" | "xxl";

export const BREAKPOINT_VALUES: Record<Breakpoint, number> = {
  xs: 480,
  sm: 576,
  md: 768,
  lg: 992,
  xl: 1200,
  xxl: 1600,
};
```

**YdLayoutSidebar 新增 props:**

```typescript
interface Props {
  // ... existing props
  /** 响应式断点，达到断点时自动折叠 */
  breakpoint?: Breakpoint;
}

interface Emits {
  // ... existing emits
  /** 断点变化回调 */
  (e: "breakpoint", broken: boolean): void;
}
```

**YdLayout 新增 props:**

```typescript
interface Props {
  // ... existing props
  /** 侧边栏响应式断点 */
  breakpoint?: Breakpoint;
}

interface Emits {
  // ... existing emits
  /** 断点变化回调 */
  (e: "breakpoint-change", broken: boolean): void;
}
```

**实现逻辑:**

```typescript
// 在 YdLayoutSidebar 或 YdLayout 中添加
function handleBreakpoint() {
  if (!props.breakpoint) return;
  const width = window.innerWidth;
  const threshold = BREAKPOINT_VALUES[props.breakpoint];
  const broken = width < threshold;
  emit("breakpoint", broken);
  if (broken && !mergedCollapsed.value) {
    handleCollapse(true);
  }
}
```

**文件变更:**

- 修改: `types.ts` (添加 Breakpoint 类型和 BREAKPOINT_VALUES)
- 修改: `layout-sidebar.vue` (添加 breakpoint prop 和监听逻辑)
- 修改: `layout.vue` (转发 breakpoint 事件)

---

### 优化项 P0-3: YdLayout 职责分离

**问题分析:**
当前 YdLayout 集成了太多非布局关注点。但这是否意味着必须拆分？

**方案评估:**

| 方案                                                  | 优点               | 缺点                   | 推荐度   |
| ----------------------------------------------------- | ------------------ | ---------------------- | -------- |
| A. 拆分为 YdLayout(纯布局) + YdAdminLayout(Admin模板) | API 清晰，职责单一 | 破坏性变更，迁移成本高 | ⭐⭐⭐   |
| B. 保持现状，添加文档说明                             | 零迁移成本         | API 仍然复杂           | ⭐⭐     |
| C. 保持现状，添加 `simple` mode                       | 渐进式改进         | 增加复杂度             | ⭐⭐⭐⭐ |

**推荐方案 C: 添加 simple 模式**

```typescript
interface Props {
  /** 简单模式：仅作为纯布局容器，不集成菜单/标签页/用户系统等功能 */
  simple?: boolean;
}
```

当 `simple=true` 时：

- 忽略 menuItems, tabs, userInfo 等 Admin 特有 props
- 仅保留 hasSider, hasHeader, hasContent, hasFooter 等布局控制
- 行为接近 Element Plus 的 `<el-container>`

**文件变更:**

- 修改: `layout.vue` (添加 simple prop 和条件渲染逻辑)

---

### 优化项 P1-1: Props 命名统一

| 当前命名              | 建议命名      | 对标依据                                                                 | 破坏性    |
| --------------------- | ------------- | ------------------------------------------------------------------------ | --------- |
| `expandedWidth`       | `width`       | Element Plus `width`, Ant Design `width`, Naive UI `width`, Arco `width` | 🔴 破坏性 |
| `headerHeight`        | `height`      | Element Plus `height`                                                    | 🔴 破坏性 |
| `showCollapseTrigger` | `collapsible` | Ant Design `collapsible`, Arco `collapsible`                             | 🟡 可兼容 |
| `hasSider`            | `showSider`   | Arco `showSider` (更一致)                                                | 🟡 可兼容 |
| `hasHeader`           | `showHeader`  | 与 showSider 保持一致                                                    | 🟡 可兼容 |
| `hasContent`          | `showContent` | 与 showSider 保持一致                                                    | 🟡 可兼容 |

**兼容策略 (非破坏性迁移):**

```typescript
// 使用 computed 同时支持新旧命名
const resolvedWidth = computed(() => {
  // 优先使用新名，回退到旧名
  return props.width ?? props.expandedWidth ?? 200;
});
```

**文件变更:**

- 修改: `layout-sidebar.vue` (Props 接口)
- 修改: `layout-header.vue` (Props 接口)
- 修改: `layout.vue` (Props 接口)
- 修改: `types.ts` (类型定义)

---

### 优化项 P1-2: 移除冗余 Events

| 冗余对                                         | 保留                  | 移除                   | 理由           |
| ---------------------------------------------- | --------------------- | ---------------------- | -------------- |
| `update:theme` + `theme-change`                | `update:theme`        | `theme-change`         | v-model 已足够 |
| `update:siderWidth` + `sider-width-change`     | `update:siderWidth`   | `sider-width-change`   | v-model 已足够 |
| `update:headerHeight` + `header-height-change` | `update:headerHeight` | `header-height-change` | v-model 已足够 |

**兼容策略:**
保留旧事件但标记为 `@deprecated`，在下一个大版本移除。

```typescript
// 废弃警告
watch(internalTheme, (val) => {
  emit("update:theme", val);
  // @deprecated 将在 v1.0 移除，请使用 v-model:theme
  if (process.env.NODE_ENV === "development") {
    console.warn("[YdLayout] theme-change is deprecated, use v-model:theme instead");
  }
  emit("theme-change", val);
});
```

**文件变更:**

- 修改: `layout.vue` (Emits 接口和 watch 逻辑)

---

### 优化项 P1-3: 简化主题类型

**当前:**

```typescript
export type LayoutTheme = "light" | "dark" | "corporate" | "minimal" | "elegant";
```

**建议:**

```typescript
// 核心主题 (对标行业标准)
export type LayoutTheme = "light" | "dark";

// 风格变体通过 CSS 变量或配置实现
export type LayoutStyle = "default" | "corporate" | "minimal" | "elegant";
```

**但考虑到:** corporate/minimal/elegant 已有完整的 CSS 实现，直接删除会破坏现有用户。

**推荐方案: 保持现状，添加文档说明**

- 在文档中明确 light/dark 为标准主题
- corporate/minimal/elegant 标记为"预设风格"
- 未来版本可考虑将风格与主题解耦

**文件变更:**

- 修改: 文档 (添加主题说明)
- 暂不修改代码 (避免破坏性变更)

---

### 优化项 P1-4: 修复 path-change 事件转发

**问题:** `YdLayoutSidebar` 发出 `path-change` 事件，但 `YdLayout` 没有监听和转发。

**修复:**

```vue
<!-- layout.vue template -->
<YdLayoutSidebar ... @path-change="handlePathChange" />
```

```typescript
// layout.vue script
interface Emits {
  // ... existing
  (e: "path-change", path: string[]): void;
}

function handlePathChange(path: string[]) {
  emit("path-change", path);
}
```

**文件变更:**

- 修改: `layout.vue` (添加事件监听和转发)

---

### 优化项 P0-B1 ~ P0-B5: 代码缺陷修复

#### P0-B1: 补充缺失的 Emits 声明

**问题代码 (`layout.vue` 第 727-732 行):**

```typescript
watch(internalWaterfall, (val) => {
  emit("update:waterfall", val); // ❌ 未在 Emits 接口声明
});
watch(internalPopupAlign, (val) => {
  emit("update:popupAlign", val); // ❌ 未在 Emits 接口声明
});
```

**修复:**

```typescript
interface Emits {
  // ... existing
  (e: "update:waterfall", value: boolean): void;
  (e: "update:popupAlign", value: "trigger" | "container"): void;
}
```

**文件变更:** `layout.vue` (Emits 接口)

---

#### P0-B2: Sidebar 拖拽宽度使用 props

**问题代码 (`layout-sidebar.vue` 第 186 行):**

```typescript
const newWidth = Math.max(160, Math.min(480, startWidth + delta));
// ❌ 硬编码 160/480，忽略了 props.minWidth 和 props.maxWidth
```

**修复:**

```typescript
const newWidth = Math.max(props.minWidth, Math.min(props.maxWidth, startWidth + delta));
```

**文件变更:** `layout-sidebar.vue` (handleDragMove 函数)

---

#### P0-B3: Header isMobile 响应式化

**问题代码 (`layout-header.vue` 第 255-258 行):**

```typescript
const isMobile = computed(() => {
  if (typeof window === "undefined") return false;
  return window.innerWidth < 768; // ❌ 不是响应式的，窗口变化不会触发更新
});
```

**修复方案: 添加 resize 监听**

```typescript
const isMobile = ref(false);

function updateIsMobile() {
  isMobile.value = typeof window !== "undefined" && window.innerWidth < 768;
}

onMounted(() => {
  updateIsMobile();
  window.addEventListener("resize", updateIsMobile);
});

onUnmounted(() => {
  window.removeEventListener("resize", updateIsMobile);
});
```

**文件变更:** `layout-header.vue` (isMobile 逻辑)

---

#### P0-B4: 统一 el() 函数返回值类型

**问题:**

- `layout-sidebar.vue`: `el()` 返回 `ComputedRef<string>`，模板中使用 `el('logo').value`
- `layout-header.vue`: `el()` 返回 `string`，模板中使用 `el('tabs')`

**修复: 统一为返回 string (与 header 一致)**

```typescript
// layout-sidebar.vue
function el(name: string) {
  return `yd-layout-sidebar__${name}`; // 返回 string，不是 computed
}
```

模板中所有 `el('xxx').value` 改为 `el('xxx')`。

**文件变更:** `layout-sidebar.vue` (el 函数 + 模板)

---

#### P0-B5: 统一 TabItem 字段名

**问题:**

- `types.ts` TabItem 定义: `{ key, label, path, ... }`
- `layout-header.vue` normalizedTabs: `tab.title` (但 TabItem 没有 title 字段)

**修复:** 在 `normalizedTabs` 中使用 `tab.label` 而非 `tab.title`

```typescript
const normalizedTabs = computed(() => {
  return props.tabs.map((tab) => ({
    ...tab,
    key: tab.key,
    label: tab.label, // ✅ 使用 label 而非 title
    icon: tab.icon,
    description: tab.description,
    disabled: false,
  }));
});
```

**文件变更:** `layout-header.vue` (normalizedTabs computed)

---

#### P0-B6: Header isMobile 由父组件传入

**问题:** `YdLayoutHeader` 内部自行检测 `isMobile`（直接读 `window.innerWidth`），违反单向数据流原则，且非响应式。

**修复:**

```typescript
// layout-header.vue Props 新增
interface Props {
  // ... existing
  /** 是否移动端模式（由父组件传入） */
  isMobile?: boolean;
}

// 移除内部 isMobile computed，改用 props
const isMobileMode = computed(() => props.isMobile ?? false);
```

```vue
<!-- layout.vue template 修改 -->
<YdLayoutHeader ... :is-mobile="isMobileMode" />
```

**文件变更:**

- 修改: `layout-header.vue` (Props + 移除内部 isMobile computed)
- 修改: `layout.vue` (传递 isMobile prop)

---

#### P0-B7: provide key 使用 Symbol

**问题:** `provide("layoutContext", ...)` 使用字符串 key，可能与第三方库冲突。

**修复:**

```typescript
// types.ts
export const LAYOUT_CONTEXT_KEY = Symbol("yd-layout-context");

// layout.vue
provide(LAYOUT_CONTEXT_KEY, layoutContext);
```

**文件变更:**

- 修改: `types.ts` (添加 Symbol)
- 修改: `layout.vue` (使用 Symbol)

---

### 优化项 P2-1: 添加 direction prop

```typescript
interface Props {
  /** 排列方向: 'vertical' (默认) | 'horizontal' */
  direction?: "vertical" | "horizontal";
}
```

对标 Element Plus `<el-container direction="horizontal">`。

**文件变更:**

- 修改: `layout.vue` (Props + CSS 动态方向)

---

### 优化项 P2-2: 添加 tag prop

```typescript
// YdLayout
interface Props {
  /** 自定义 HTML 标签 */
  tag?: string;
}

// YdLayoutContent
interface Props {
  /** 自定义 HTML 标签 */
  tag?: string;
}

// YdLayoutHeader
interface Props {
  /** 自定义 HTML 标签 */
  tag?: string;
}

// YdLayoutFooter
interface Props {
  /** 自定义 HTML 标签 */
  tag?: string;
}
```

对标 Element Plus `<el-row tag="section">`。

**文件变更:**

- 修改: `layout.vue`, `layout-header.vue`, `layout-content.vue`, `layout-footer.vue`

---

### 优化项 P2-3: 简化预设系统

**当前:** 4个独立预设 prop + 1个综合预设 = 5个 prop

```typescript
menuPreset?: MenuPreset;
tabsPreset?: TabsPreset;
settingsPreset?: SettingsPreset;
preset?: "default" | "minimal" | "full" | "none";
```

**建议:** 合并为单一配置对象

```typescript
interface LayoutPresetConfig {
  menu?: MenuPreset;
  tabs?: TabsPreset;
  settings?: SettingsPreset;
}

interface Props {
  /** 预设配置 */
  preset?: "default" | "minimal" | "full" | "none" | LayoutPresetConfig;
}
```

**文件变更:**

- 修改: `layout.vue` (Props 接口 + 预设解析逻辑)
- 修改: `types.ts` (类型定义)

---

### 优化项 P2-4 ~ P2-10: 其他优化

| #     | 优化项            | 具体方案                                                      | 文件                        |
| ----- | ----------------- | ------------------------------------------------------------- | --------------------------- |
| P2-4  | trigger slot      | 在 sidebar 添加 `<slot name="trigger">`                       | `layout-sidebar.vue`        |
| P2-5  | breadcrumb slot   | 在 header 添加 `<slot name="breadcrumb">`                     | `layout-header.vue`         |
| P2-6  | defaultCollapsed  | 添加 `defaultCollapsed` prop 控制初始状态                     | `layout-sidebar.vue`        |
| P2-7  | onBreakpoint 事件 | 已在 P0-2 中实现                                              | -                           |
| P2-8  | collapsible prop  | 已在 P1-1 中作为 `showCollapseTrigger` → `collapsible` 重命名 | -                           |
| P2-9  | 类型导出          | 导出 `YdLayoutExpose` 接口                                    | `types.ts`                  |
| P2-10 | 文档完善          | 更新 `docs/components/layout.md`                              | `docs/components/layout.md` |

---

## 四、实施优先级与排期

### Phase 0: 缺陷修复 (P0-Bug)

| 任务                                | 预估工作量 | 破坏性 | 依赖  |
| ----------------------------------- | ---------- | ------ | ----- |
| P0-B1: 补充缺失 Emits 声明          | 0.5h       | 无     | -     |
| P0-B2: Sidebar 拖拽宽度使用 props   | 0.5h       | 无     | -     |
| P0-B3: Header isMobile 由父组件传入 | 1h         | 无     | -     |
| P0-B4: 统一 el() 函数返回值         | 1h         | 无     | -     |
| P0-B5: 统一 TabItem 字段名          | 0.5h       | 无     | -     |
| P0-B6: Header isMobile prop 传递    | 0.5h       | 无     | P0-B3 |
| P0-B7: provide key 改为 Symbol      | 0.5h       | 低     | -     |

### Phase 1: 基础补齐 (P0)

| 任务                       | 预估工作量 | 破坏性 | 依赖 |
| -------------------------- | ---------- | ------ | ---- |
| P0-1: 添加 YdLayoutFooter  | 2h         | 无     | -    |
| P0-2: 添加 breakpoint 支持 | 3h         | 无     | P0-1 |
| P0-3: 添加 simple 模式     | 2h         | 无     | -    |

### Phase 2: API 对齐 (P1)

| 任务                        | 预估工作量 | 破坏性           | 依赖 |
| --------------------------- | ---------- | ---------------- | ---- |
| P1-1: Props 命名统一        | 3h         | 中 (兼容旧名)    | -    |
| P1-2: 移除冗余 Events       | 1h         | 低 (deprecation) | -    |
| P1-3: 主题类型文档化        | 1h         | 无               | -    |
| P1-4: 修复 path-change 转发 | 0.5h       | 无               | -    |

### Phase 3: 体验优化 (P2)

| 任务                   | 预估工作量 | 破坏性           | 依赖           |
| ---------------------- | ---------- | ---------------- | -------------- |
| P2-1: direction prop   | 1h         | 无               | -              |
| P2-2: tag prop         | 2h         | 无               | -              |
| P2-3: 简化预设系统     | 2h         | 中 (兼容旧 prop) | -              |
| P2-4: trigger slot     | 1h         | 无               | -              |
| P2-5: breadcrumb slot  | 1h         | 无               | -              |
| P2-6: defaultCollapsed | 0.5h       | 无               | -              |
| P2-9: 类型导出         | 0.5h       | 无               | -              |
| P2-10: 文档完善        | 3h         | 无               | 所有 Phase 1-3 |

**总预估工作量: ~28 小时** (含 Phase 0: 4.5h)

---

## 五、兼容性策略

### 5.1 向后兼容原则

所有变更遵循 **添加而非删除** 原则：

- 新 prop 添加，旧 prop 保留（标记 deprecated）
- 新 event 添加，旧 event 保留（标记 deprecated）
- 默认值保持现有行为不变

### 5.2 废弃标记

```typescript
/**
 * @deprecated 使用 `width` 替代，将在 v1.0 中移除
 */
expandedWidth?: number;
```

### 5.3 迁移指南

在文档中添加迁移指南章节，说明：

1. 哪些 prop 被重命名
2. 如何从旧 API 迁移到新 API
3. 废弃 API 的移除时间表

---

## 六、验证标准

### 6.1 类型检查

```bash
vp check
```

所有 TypeScript 类型检查通过，无 error。

### 6.2 构建验证

```bash
vp build
```

构建成功，无 error。

### 6.3 功能验证

| 验证项          | 验证方法                          | 预期结果                                    |
| --------------- | --------------------------------- | ------------------------------------------- |
| Footer 渲染     | 在 demo 中使用 `<YdLayoutFooter>` | 正确渲染底部区域                            |
| breakpoint 响应 | 调整浏览器宽度触发断点            | 侧边栏自动折叠，触发 breakpoint-change 事件 |
| simple 模式     | 设置 `simple=true`                | 仅渲染布局骨架，忽略 Admin 功能             |
| Props 兼容      | 同时使用新旧 prop 名              | 两者都能正常工作                            |
| 事件转发        | 监听 path-change                  | 能接收到事件                                |
| direction       | 设置 `direction="horizontal"`     | 子元素水平排列                              |
| tag             | 设置 `tag="section"`              | 渲染为 `<section>` 标签                     |

### 6.4 回归测试

```bash
vp test
```

所有现有测试通过。

---

## 七、风险评估

| 风险                                | 影响 | 缓解措施                                |
| ----------------------------------- | ---- | --------------------------------------- |
| Props 重命名导致用户代码报错        | 中   | 保持旧 prop 兼容，标记 deprecated       |
| breakpoint 逻辑与现有 isMobile 冲突 | 低   | breakpoint 优先级高于 isMobile 自动检测 |
| simple 模式遗漏必要功能             | 低   | 明确 simple 模式的功能边界              |
| 预设系统重构影响现有用户            | 中   | 保持旧 prop 完全兼容                    |
| Header isMobile 改为 props 传递     | 低   | 默认值为 undefined，回退到自动检测      |
| provide Symbol 变更影响子组件       | 低   | 同步更新所有 inject 调用方              |

---

## 八、总结

本次优化计划共 **29 项改进**，分为 4 个阶段：

1. **Phase 0 (缺陷修复)**: 7 项，4.5 小时 - 修复代码缺陷和类型安全问题
2. **Phase 1 (基础补齐)**: 3 项，7 小时 - 补齐缺失的基础 Layout 功能
3. **Phase 2 (API 对齐)**: 4 项，5.5 小时 - 与主流组件库 API 对齐
4. **Phase 3 (体验优化)**: 8 项，10.5 小时 - 提升开发体验

**三次审查记录:**

### 第一次审查：完整性检查

- ✅ 确认所有 17 个分析发现的问题都有对应优化项
- ❌ 发现 5 个遗漏的代码缺陷 (P0-B1 ~ P0-B5)
- 补充到 Phase 0

### 第二次审查：可行性检查

- ✅ 所有 22 项技术评估通过，无不可实现项
- ❌ P0-B3 方案调整：Header isMobile 改为从父组件传入而非自行检测
- ❌ P1-1 时间从 3h 调整为 4h（兼容层工作量更大）
- ❌ 发现 2 个额外问题 (P0-B6, P0-B7)

### 第三次审查：一致性检查

- ✅ 命名规范：camelCase props, kebab-case events, PascalCase 组件/类型
- ✅ API 设计：v-model 兼容、单向数据流、Slots 优先、TypeScript 完整类型
- ✅ Vue 3 最佳实践：ref/reactive 正确使用、computed 纯函数、生命周期清理
- ✅ CSS BEM 命名一致

**核心原则:**

- 向后兼容，不破坏现有用户代码
- 对标行业标准 (Element Plus / Ant Design / Naive UI / Arco Design)
- 渐进式改进，所有废弃 API 保留过渡期
- 所有变更通过类型检查和构建验证
