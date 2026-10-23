# ImagePreviewGroup 图片预览组

把多张 `YdImage` 归为一组：点击任意一张时，预览浮层可以在**整组图片**之间左右切换。

## 基本用法

`YdImagePreviewGroup` 本身只是一个**上下文容器**（渲染一个包裹 `div` 并通过 `provide` 下发图片列表），必须把 `YdImage` 放在它的默认插槽里；`images` 传整组的图片地址。

<script setup lang="ts">
</script>

:::demo

```vue
<template>
  <div style="display: flex; gap: 12px;">
    <YdImagePreviewGroup :images="images">
      <YdImage v-for="url in images" :key="url" :src="url" :width="120" :height="90" fit="cover" />
    </YdImagePreviewGroup>
  </div>
</template>

<script setup>
const images = [
  "https://picsum.photos/400/300?random=1",
  "https://picsum.photos/400/300?random=2",
  "https://picsum.photos/400/300?random=3",
];
</script>
```

:::

## 属性

| 属性名 | 类型       | 默认值 | 说明                                      |
| ------ | ---------- | ------ | ----------------------------------------- |
| images | `string[]` | `[]`   | 整组图片地址，供组内 `YdImage` 的预览切换 |

## 插槽

| 插槽名  | 作用域参数 | 说明                  |
| ------- | ---------- | --------------------- |
| default | —          | 组内的 `YdImage` 列表 |

> 注意：单独使用 `YdImage`（不包在组里）时，预览只显示它自己。`YdImage` 自己的 `preview` 属性用于关闭该张图片的预览。
