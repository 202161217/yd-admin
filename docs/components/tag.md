<script setup>
import { ref } from 'vue'

const checked1 = ref(false)
const checked2 = ref(true)
const checked3 = ref(false)
</script>

# Tag 标签

用于标记和分类。

## 基本用法

### 颜色类型

<YdTag>默认</YdTag>
<YdTag variant="primary">Primary</YdTag>
<YdTag variant="success">Success</YdTag>
<YdTag variant="warning">Warning</YdTag>
<YdTag variant="error">Error</YdTag>
<YdTag variant="info">Info</YdTag>

```vue
<YdTag>默认</YdTag>
<YdTag variant="primary">Primary</YdTag>
<YdTag variant="success">Success</YdTag>
<YdTag variant="warning">Warning</YdTag>
<YdTag variant="error">Error</YdTag>
<YdTag variant="info">Info</YdTag>
```

## 尺寸

<YdTag variant="primary" size="mini">Mini</YdTag>
<YdTag variant="primary" size="small">Small</YdTag>
<YdTag variant="primary" size="medium">Medium</YdTag>
<YdTag variant="primary" size="large">Large</YdTag>

```vue
<YdTag variant="primary" size="mini">Mini</YdTag>
<YdTag variant="primary" size="small">Small</YdTag>
<YdTag variant="primary" size="medium">Medium</YdTag>
<YdTag variant="primary" size="large">Large</YdTag>
```

## 朴素模式

镂空样式，背景透明，border 保留颜色。

<YdTag variant="primary" plain>Primary</YdTag>
<YdTag variant="success" plain>Success</YdTag>
<YdTag variant="warning" plain>Warning</YdTag>
<YdTag variant="error" plain>Error</YdTag>
<YdTag variant="info" plain>Info</YdTag>

```vue
<YdTag variant="primary" plain>Primary</YdTag>
<YdTag variant="success" plain>Success</YdTag>
```

## 可关闭

<YdTag variant="primary" closable>可关闭</YdTag>
<YdTag variant="success" closable>Success</YdTag>

```vue
<YdTag variant="primary" closable>可关闭</YdTag>
```

## 圆角

<YdTag variant="primary" round>Primary</YdTag>
<YdTag variant="success" round>Success</YdTag>
<YdTag variant="warning" round>Warning</YdTag>

```vue
<YdTag variant="primary" round>Primary</YdTag>
```

## 状态指示器（Dot）

带圆点的颜色指示器样式。

<YdTag variant="default" dot>默认</YdTag>
<YdTag variant="primary" dot>Primary</YdTag>
<YdTag variant="success" dot>Success</YdTag>
<YdTag variant="warning" dot>Warning</YdTag>
<YdTag variant="error" dot>Error</YdTag>
<YdTag variant="info" dot>Info</YdTag>

```vue
<YdTag variant="primary" dot>Primary</YdTag>
<YdTag variant="success" dot>Success</YdTag>
```

## 描边标签（Border）

仅有边框的标签样式。

<YdTag variant="default" bordered>默认</YdTag>
<YdTag variant="primary" bordered>Primary</YdTag>
<YdTag variant="success" bordered>Success</YdTag>
<YdTag variant="warning" bordered>Warning</YdTag>
<YdTag variant="error" bordered>Error</YdTag>
<YdTag variant="info" bordered>Info</YdTag>

```vue
<YdTag variant="primary" bordered>Primary</YdTag>
<YdTag variant="success" bordered>Success</YdTag>
```

## 可勾选（Checkable）

支持点击切换选中状态，通过 `v-model:checked` 绑定。

<div style="display: flex; gap: 8px; margin: 16px 0;">
  <YdTag v-model:checked="checked1" checkable variant="primary">{{ checked1 ? '已选中' : '点击选中' }}</YdTag>
  <YdTag v-model:checked="checked2" checkable variant="success">Success</YdTag>
  <YdTag v-model:checked="checked3" checkable variant="warning" round>Warning</YdTag>
</div>

```vue
<template>
  <YdTag v-model:checked="checked" checkable variant="primary">
    {{ checked ? "已选中" : "点击选中" }}
  </YdTag>
</template>

<script setup>
import { ref } from "vue";
const checked = ref(false);
</script>
```

## UI 优化（对标 View UI Plus）

- **默认 border**: 所有 Tag 带有 1px 边框，视觉更精致
- **关闭按钮垂直对齐**: 使用 `top: -1px` 修正与文字的垂直偏移
- **Plain border 颜色**: 镂空模式保留对应色系的 border 颜色
- **暗色模式适配**: 所有变体在暗色主题下有完整的 border 色值

## 属性

| 属性名    | 类型                                                                    | 默认值      | 说明                |
| --------- | ----------------------------------------------------------------------- | ----------- | ------------------- |
| variant   | `'default' \| 'primary' \| 'success' \| 'warning' \| 'error' \| 'info'` | `'default'` | 颜色变体            |
| size      | `'mini' \| 'small' \| 'medium' \| 'large'`                              | `'small'`   | 尺寸                |
| plain     | `boolean`                                                               | `false`     | 镂空模式            |
| round     | `boolean`                                                               | `false`     | 圆角                |
| closable  | `boolean`                                                               | `false`     | 可关闭              |
| dot       | `boolean`                                                               | `false`     | 状态指示器样式      |
| bordered  | `boolean`                                                               | `false`     | 描边标签样式        |
| checkable | `boolean`                                                               | `false`     | 可勾选模式          |
| checked   | `boolean`                                                               | `false`     | 勾选状态（v-model） |

## 事件

| 事件名         | 参数      | 说明               |
| -------------- | --------- | ------------------ |
| close          | -         | 关闭时触发         |
| update:checked | `boolean` | 勾选状态变化时触发 |
| change         | `boolean` | 勾选状态变化时触发 |

## 插槽

| 插槽名  | 说明     |
| ------- | -------- |
| default | 标签内容 |
