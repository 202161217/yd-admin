# ButtonGroup 按钮组

按钮组组件，用于将多个按钮组合在一起。

## 基本用法

按钮组会自动处理按钮之间的间距和圆角。

<div class="demo-box">
  <div style="display: flex; gap: 16px; flex-wrap: wrap;">
    <div style="display: inline-flex; gap: 0;">
      <span style="padding: 8px 16px; border: 1px solid #d9d9d9; border-right: none; border-radius: 6px 0 0 6px; background: #fff;">左</span>
      <span style="padding: 8px 16px; border: 1px solid #d9d9d9; border-right: none; background: #fff;">中</span>
      <span style="padding: 8px 16px; border: 1px solid #d9d9d9; border-radius: 0 6px 6px 0; background: #fff;">右</span>
    </div>
  </div>
</div>

```vue
<template>
  <YdButtonGroup>
    <YdButton>左</YdButton>
    <YdButton>中</YdButton>
    <YdButton>右</YdButton>
  </YdButtonGroup>
</template>
```

## 尺寸

通过 `size` 属性控制按钮组的尺寸。

<div class="demo-box">
  <div style="display: flex; gap: 16px; align-items: center; flex-wrap: wrap;">
    <div style="display: inline-flex; gap: 0;">
      <span style="padding: 4px 8px; border: 1px solid #d9d9d9; border-right: none; border-radius: 4px 0 0 4px; background: #fff; font-size: 12px;">小</span>
      <span style="padding: 4px 8px; border: 1px solid #d9d9d9; border-radius: 0 4px 4px 0; background: #fff; font-size: 12px;">小</span>
    </div>
    <div style="display: inline-flex; gap: 0;">
      <span style="padding: 8px 16px; border: 1px solid #d9d9d9; border-right: none; border-radius: 6px 0 0 6px; background: #fff;">中</span>
      <span style="padding: 8px 16px; border: 1px solid #d9d9d9; border-radius: 0 6px 6px 0; background: #fff;">中</span>
    </div>
    <div style="display: inline-flex; gap: 0;">
      <span style="padding: 12px 24px; border: 1px solid #d9d9d9; border-right: none; border-radius: 8px 0 0 8px; background: #fff; font-size: 16px;">大</span>
      <span style="padding: 12px 24px; border: 1px solid #d9d9d9; border-radius: 0 8px 8px 0; background: #fff; font-size: 16px;">大</span>
    </div>
  </div>
</div>

```vue
<template>
  <!-- 小尺寸 -->
  <YdButtonGroup size="sm">
    <YdButton>小</YdButton>
    <YdButton>小</YdButton>
  </YdButtonGroup>

  <!-- 中尺寸（默认） -->
  <YdButtonGroup size="md">
    <YdButton>中</YdButton>
    <YdButton>中</YdButton>
  </YdButtonGroup>

  <!-- 大尺寸 -->
  <YdButtonGroup size="lg">
    <YdButton>大</YdButton>
    <YdButton>大</YdButton>
  </YdButtonGroup>
</template>
```

## 垂直排列

通过 `vertical` 属性实现垂直排列的按钮组。

```vue
<template>
  <YdButtonGroup vertical>
    <YdButton>上</YdButton>
    <YdButton>中</YdButton>
    <YdButton>下</YdButton>
  </YdButtonGroup>
</template>
```

## 属性

| 属性名   | 类型                                   | 默认值  | 说明         |
| -------- | -------------------------------------- | ------- | ------------ |
| size     | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'`  | 按钮组尺寸   |
| vertical | `boolean`                              | `false` | 是否垂直排列 |

## 插槽

| 插槽名  | 说明                                 |
| ------- | ------------------------------------ |
| default | 按钮组内容，通常放置 `YdButton` 组件 |

## 设计令牌

| 令牌名             | 说明             | 默认值 |
| ------------------ | ---------------- | ------ |
| `--yd-radius-base` | 按钮组圆角       | `6px`  |
| `--yd-radius-sm`   | 小尺寸按钮组圆角 | `4px`  |
| `--yd-radius-md`   | 大尺寸按钮组圆角 | `8px`  |

## 常见用法

### 工具栏按钮组

```vue
<template>
  <YdButtonGroup>
    <YdButton variant="outline">
      <template #icon><IconBold /></template>
    </YdButton>
    <YdButton variant="outline">
      <template #icon><IconItalic /></template>
    </YdButton>
    <YdButton variant="outline">
      <template #icon><IconUnderline /></template>
    </YdButton>
  </YdButtonGroup>
</template>
```

### 分段控制器

```vue
<template>
  <YdButtonGroup>
    <YdButton :variant="active === 'day' ? 'primary' : 'outline'" @click="active = 'day'">
      日
    </YdButton>
    <YdButton :variant="active === 'week' ? 'primary' : 'outline'" @click="active = 'week'">
      周
    </YdButton>
    <YdButton :variant="active === 'month' ? 'primary' : 'outline'" @click="active = 'month'">
      月
    </YdButton>
  </YdButtonGroup>
</template>

<script setup>
import { ref } from "vue";
const active = ref("day");
</script>
```
