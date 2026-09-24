# Tab 全屏功能使用指南

## 概述

YdLayout 的 Tab 右键菜单现在支持全屏功能，可以将当前 Tab 的内容占满整个视口，隐藏侧边栏和头部。

## 功能特性

- ✅ **右键菜单触发**：在任意 Tab 上右键点击，选择"全屏"
- ✅ **ESC 键退出**：按 ESC 键即可退出全屏模式
- ✅ **单 Tab 互斥**：同时只能有一个 Tab 处于全屏状态
- ✅ **平滑过渡**：300ms 过渡动画，避免突兀跳变
- ✅ **完全隐藏布局**：全屏时隐藏 Sidebar 和 Header
- ✅ **国际化支持**：中英文文案已内置

## 基本用法

### 1. 启用全屏菜单项

默认情况下，所有 Tab 都会显示全屏选项。如果需要自定义菜单项：

```vue
<template>
  <YdTabs
    v-model="activeTab"
    :items="tabs"
    :context-menu-items="['refresh', 'close', 'fullscreen']"
  />
</template>

<script setup lang="ts">
import { ref } from "vue";

const activeTab = ref("tab-1");
const tabs = [
  { key: "tab-1", label: "首页", path: "/home" },
  { key: "tab-2", label: "设置", path: "/settings" },
];
</script>
```

### 2. 为单个 Tab 配置菜单

```typescript
const tabs = [
  {
    key: "tab-1",
    label: "首页",
    // 自定义该 Tab 的右键菜单
    contextMenu: ["refresh", "close", "fullscreen"],
  },
  {
    key: "tab-2",
    label: "只读页面",
    // 禁用全屏功能
    contextMenu: ["refresh", "close"],
  },
];
```

### 3. 监听全屏事件

```vue
<template>
  <YdLayout @fullscreen-enter="handleFullscreenEnter" @fullscreen-exit="handleFullscreenExit">
    <!-- 内容 -->
  </YdLayout>
</template>

<script setup lang="ts">
function handleFullscreenEnter(tabKey: string) {
  console.log(`Tab ${tabKey} entered fullscreen`);
  // 可以在这里执行一些初始化操作
}

function handleFullscreenExit() {
  console.log("Exited fullscreen mode");
  // 清理操作
}
</script>
```

### 4. 通过 API 控制全屏

```vue
<template>
  <YdLayout ref="layoutRef">
    <!-- 内容 -->
  </YdLayout>

  <YdButton @click="toggleFullscreen">切换全屏</YdButton>
</template>

<script setup lang="ts">
import { ref } from "vue";
import type { LayoutInstance } from "yd-admin";

const layoutRef = ref<LayoutInstance>();

function toggleFullscreen() {
  const layout = layoutRef.value;
  if (!layout) return;

  if (layout.isFullscreen) {
    layout.exitFullscreen();
  } else {
    // 需要指定要全屏的 Tab key
    layout.enterFullscreen("current-tab-key");
  }
}
</script>
```

## 高级用法

### 快捷键扩展

默认只支持 ESC 退出。如需添加进入全屏的快捷键：

```vue
<script setup lang="ts">
import { onMounted, onUnmounted } from "vue";
import { useTabFullscreen } from "yd-admin";

const { enterFullscreen } = useTabFullscreen({
  exitKey: "Escape", // 可自定义退出键
});

// 添加 Ctrl+Shift+F 进入全屏
function handleKeydown(event: KeyboardEvent) {
  if (event.ctrlKey && event.shiftKey && event.key === "F") {
    event.preventDefault();
    enterFullscreen("target-tab-key");
  }
}

onMounted(() => {
  document.addEventListener("keydown", handleKeydown);
});

onUnmounted(() => {
  document.removeEventListener("keydown", handleKeydown);
});
</script>
```

### 条件禁用全屏

某些场景下可能需要禁用全屏功能：

```typescript
const tabs = [
  {
    key: "dashboard",
    label: "仪表盘",
    // 根据权限动态配置
    contextMenu: hasPermission("view-fullscreen")
      ? ["refresh", "close", "fullscreen"]
      : ["refresh", "close"],
  },
];
```

### 移动端适配

虽然全屏功能在移动端也有效，但你可能希望在小屏幕上禁用：

```vue
<template>
  <YdLayout :context-menu-items="isMobile ? ['refresh', 'close'] : undefined">
    <!-- 内容 -->
  </YdLayout>
</template>

<script setup lang="ts">
import { useBreakpoint } from "yd-admin";

const { isMobile } = useBreakpoint();
</script>
```

## 样式定制

全屏模式的 CSS 类名为 `.yd-layout--fullscreen`，可以通过覆盖样式来自定义：

```css
/* 自定义全屏背景色 */
.yd-layout--fullscreen .yd-layout__main {
  background: #f5f5f5;
}

/* 修改过渡时长 */
.yd-layout--fullscreen .yd-layout__main {
  transition: all 500ms ease;
}
```

## 注意事项

### 路由切换

全屏状态下切换路由会自动退出全屏（由 `useTabFullscreen` composable 管理）。

### 刷新页面

刷新页面会清除全屏状态，不会持久化。

### 焦点管理

进入全屏后，焦点会保持在当前激活的元素上。如果需要特定焦点行为：

```typescript
function handleFullscreenEnter(tabKey: string) {
  nextTick(() => {
    // 聚焦到特定元素
    document.querySelector("#main-content")?.focus();
  });
}
```

### 性能考虑

全屏模式下会隐藏 Sidebar 和 Header，如果这些组件包含大量 DOM 节点，可能会有轻微的性能开销。建议：

- 避免在全屏 Tab 中嵌套过深的组件树
- 使用虚拟滚动处理大数据列表

## 故障排查

### 问题：右键菜单没有显示"全屏"选项

**原因**：Tab 的 `contextMenu` 属性未包含 `'fullscreen'`

**解决**：

```typescript
// 检查全局配置
const contextMenuItems = ["refresh", "close", "fullscreen"];

// 或检查单个 Tab 配置
const tab = {
  key: "tab-1",
  contextMenu: ["refresh", "close", "fullscreen"], // 确保包含 fullscreen
};
```

### 问题：按 ESC 无法退出全屏

**原因**：键盘事件可能被其他组件拦截

**解决**：

```typescript
// 手动调用退出方法
const layout = layoutRef.value;
layout?.exitFullscreen();
```

### 问题：全屏后内容被裁剪

**原因**：内容区域可能有固定的宽高限制

**解决**：

```css
/* 确保内容区可以自适应 */
.yd-layout--fullscreen .yd-layout__content {
  width: 100% !important;
  height: 100% !important;
}
```

## API 参考

### useTabFullscreen Composable

```typescript
interface UseTabFullscreenOptions {
  /** 自定义退出键，默认 'Escape' */
  exitKey?: string;
  /** 是否自动管理键盘监听，默认 true */
  autoManageKeyboard?: boolean;
  /** 进入全屏回调 */
  onEnter?: (tabKey: string) => void;
  /** 退出全屏回调 */
  onExit?: () => void;
}

function useTabFullscreen(options?: UseTabFullscreenOptions): {
  isFullscreen: ComputedRef<boolean>;
  fullscreenTabKey: Ref<string>;
  enterFullscreen: (tabKey: string) => void;
  exitFullscreen: () => void;
  toggleFullscreen: (tabKey?: string) => void;
};
```

### YdLayout Exposed API

```typescript
interface LayoutInstance {
  enterFullscreen: (tabKey: string) => void;
  exitFullscreen: () => void;
  isFullscreen: ComputedRef<boolean>;
  fullscreenTabKey: Ref<string>;
}
```

## 相关资源

- [YdTabs 组件文档](../components/tabs.md)
- [YdLayout 组件文档](../components/layout.md)
- 组合式函数源码：`src/composables/use-tab-fullscreen.ts`
