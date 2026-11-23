<script setup>
import ButtonDemo from './demos/ButtonDemo.vue'
import ButtonSizeDemo from './demos/ButtonSizeDemo.vue'
import ButtonPlainDemo from './demos/ButtonPlainDemo.vue'
import ButtonRoundDemo from './demos/ButtonRoundDemo.vue'
import ButtonDisabledDemo from './demos/ButtonDisabledDemo.vue'
import ButtonGhostDemo from './demos/ButtonGhostDemo.vue'
</script>

# Button 按钮

按钮组件用于触发一个动作或事件。

## 基本用法

### 类型

<div class="demo-box">
  <ButtonDemo />
</div>

### 尺寸

<div class="demo-box">
  <ButtonSizeDemo />
</div>

### 朴素按钮

<div class="demo-box">
  <ButtonPlainDemo />
</div>

### 圆角按钮

<div class="demo-box">
  <ButtonRoundDemo />
</div>

### 幽灵按钮

<div class="demo-box">
  <ButtonGhostDemo />
</div>

### 禁用状态

<div class="demo-box">
  <ButtonDisabledDemo />
</div>

## UI 优化（对标 View UI Plus）

### Transition 过渡

按钮使用精确的属性过渡（`color`, `background-color`, `border-color`, `box-shadow`），而非 `all`，提升性能。

### Focus 焦点样式

使用 `box-shadow` 替代 `outline`，视觉更柔和，不影响布局：

```css
.yd-button:focus-visible {
  box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.2);
}
```

### Disabled 禁用状态

禁用按钮内所有子元素自动禁用交互（`pointer-events: none`），防止误触。

## 属性

| 属性名       | 类型                                                                                                                 | 默认值      | 说明                                               |
| ------------ | -------------------------------------------------------------------------------------------------------------------- | ----------- | -------------------------------------------------- |
| variant      | `'default' \| 'primary' \| 'success' \| 'warning' \| 'error' \| 'info' \| 'outline' \| 'dashed' \| 'text' \| 'link'` | `'default'` | 按钮类型                                           |
| size         | `'mini' \| 'small' \| 'medium' \| 'large'`                                                                           | `'medium'`  | 按钮尺寸                                           |
| plain        | `boolean`                                                                                                            | `false`     | 是否为朴素按钮                                     |
| round        | `boolean`                                                                                                            | `false`     | 是否为圆角按钮                                     |
| circle       | `boolean`                                                                                                            | `false`     | 是否为圆形按钮                                     |
| ghost        | `boolean`                                                                                                            | `false`     | 是否为幽灵按钮                                     |
| block        | `boolean`                                                                                                            | `false`     | 是否为全宽按钮                                     |
| disabled     | `boolean`                                                                                                            | `false`     | 是否禁用                                           |
| loading      | `boolean`                                                                                                            | `false`     | 是否加载中                                         |
| icon         | `string`                                                                                                             | -           | 前缀图标                                           |
| suffixIcon   | `string`                                                                                                             | -           | 后缀图标                                           |
| iconPosition | `'start' \| 'end'`                                                                                                   | `'start'`   | 图标位置（相对文字）                               |
| iconSize     | `number`                                                                                                             | `14`        | 图标尺寸（px）                                     |
| title        | `string`                                                                                                             | -           | 按钮提示文字（纯图标按钮建议设置，作为无障碍名称） |
| nativeType   | `'button' \| 'submit' \| 'reset'`                                                                                    | `'button'`  | 原生 type 属性                                     |

## 事件

| 事件名 | 参数                  | 说明     |
| ------ | --------------------- | -------- |
| click  | `(event: MouseEvent)` | 点击事件 |

## 示例代码

```vue
<template>
  <!-- 基础用法 -->
  <YdButton>默认按钮</YdButton>
  <YdButton variant="primary">主要按钮</YdButton>
  <YdButton variant="success">成功按钮</YdButton>

  <!-- 尺寸 -->
  <YdButton variant="primary" size="mini">迷你</YdButton>
  <YdButton variant="primary" size="small">小型</YdButton>
  <YdButton variant="primary" size="medium">中等</YdButton>
  <YdButton variant="primary" size="large">大型</YdButton>

  <!-- 朴素 + 圆角 -->
  <YdButton variant="primary" plain round>朴素圆角</YdButton>

  <!-- 幽灵按钮 -->
  <YdButton variant="primary" ghost>幽灵按钮</YdButton>

  <!-- 图标按钮 -->
  <YdButton icon="search" circle />
  <YdButton variant="primary" icon="edit">编辑</YdButton>

  <!-- 加载状态 -->
  <YdButton variant="primary" loading>加载中</YdButton>

  <!-- 禁用状态 -->
  <YdButton variant="primary" disabled>禁用</YdButton>
</template>

<script setup>
import { YdButton } from "yd-admin";
</script>
```

<style scoped>
.demo-box {
  padding: 20px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  margin: 16px 0;
  background: var(--vp-c-bg-soft);
}
</style>
