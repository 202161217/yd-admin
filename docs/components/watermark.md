# Watermark 水印

用于在页面上显示水印的组件，常用于文档保护、版权标识等场景。

<script setup lang="ts">
</script>

## 基本用法

:::demo

```vue
<template>
  <YdWatermark content="YD Admin">
    <div style="width: 400px; height: 200px; padding: 20px; background: #f5f5f5;">
      这是一段带水印的示例文本。水印会平铺显示在整个区域上。
    </div>
  </YdWatermark>
</template>
```

:::

## 自定义样式

:::demo

```vue
<template>
  <YdWatermark
    content="版权保护"
    :fontSize="20"
    fontColor="rgba(255, 0, 0, 0.3)"
    :rotate="-45"
    :gapX="150"
    :gapY="100"
  >
    <div style="width: 400px; height: 200px; padding: 20px; background: #f5f5f5;">
      自定义水印样式 - 红色、倾斜、调整间距
    </div>
  </YdWatermark>
</template>
```

:::

## 图片水印

:::demo

```vue
<template>
  <YdWatermark
    image="https://via.placeholder.com/120x64/1890ff/ffffff?text=LOGO"
    :imageWidth="100"
    :imageHeight="50"
    :gapX="150"
    :gapY="100"
  >
    <div style="width: 400px; height: 200px; padding: 20px; background: #f5f5f5;">
      使用图片作为水印
    </div>
  </YdWatermark>
</template>
```

:::

## 居中/靠右显示

:::demo

```vue
<template>
  <div style="display: flex; gap: 20px;">
    <YdWatermark content="居中水印" position="center" :tiled="false">
      <div style="width: 200px; height: 150px; padding: 20px; background: #e6f7ff;">居中位置</div>
    </YdWatermark>
    <YdWatermark content="靠右水印" position="right" :tiled="false">
      <div style="width: 200px; height: 150px; padding: 20px; background: #f6ffed;">靠右位置</div>
    </YdWatermark>
  </div>
</template>
```

:::

> `position` 只在 `:tiled="false"` 时生效 —— 平铺模式会铺满整块区域，单点对齐没有意义。

## 关闭水印

:::demo

```vue
<template>
  <YdWatermark content="水印已关闭" :visible="false">
    <div style="width: 400px; height: 150px; padding: 20px; background: #f5f5f5;">
      水印已隐藏 - visible 属性设置为 false
    </div>
  </YdWatermark>
</template>
```

:::

## 禁用状态

:::demo

```vue
<template>
  <YdWatermark content="已禁用" disabled>
    <div style="width: 400px; height: 150px; padding: 20px; background: #f5f5f5;">
      水印已禁用 - disabled 属性设置为 true
    </div>
  </YdWatermark>
</template>
```

:::

## 配合其他组件使用

:::demo

```vue
<template>
  <YdWatermark content="YD Admin" :fontSize="16" fontColor="rgba(0, 0, 0, 0.1)">
    <YdCard title="卡片标题" style="width: 400px;">
      <div>卡片内容区域，带有水印保护</div>
    </YdCard>
  </YdWatermark>
</template>
```

:::

## 属性

| 属性名      | 类型                            | 默认值                | 说明                                                                          |
| ----------- | ------------------------------- | --------------------- | ----------------------------------------------------------------------------- |
| content     | `string`                        | `''`（回落 i18n）     | 水印文本；不传时用 i18n `watermark.content`（中文「水印」/ 英文 "Watermark"） |
| image       | `string`                        | -                     | 图片水印地址                                                                  |
| imageWidth  | `number`                        | `120`                 | 图片宽度                                                                      |
| imageHeight | `number`                        | `64`                  | 图片高度                                                                      |
| fontSize    | `number`                        | `14`                  | 文字大小                                                                      |
| fontColor   | `string`                        | `rgba(0, 0, 0, 0.15)` | 文字颜色                                                                      |
| fontFamily  | `string`                        | `sans-serif`          | 文字字体                                                                      |
| fontWeight  | `number \| string`              | `"normal"`            | 文字粗细                                                                      |
| rotate      | `number`                        | `-30`                 | 旋转角度                                                                      |
| opacity     | `number`                        | `1`                   | 透明度                                                                        |
| gapX        | `number`                        | `100`                 | 水平间距                                                                      |
| gapY        | `number`                        | `80`                  | 垂直间距                                                                      |
| offsetX     | `number`                        | `0`                   | 水平偏移                                                                      |
| offsetY     | `number`                        | `0`                   | 垂直偏移                                                                      |
| position    | `"left" \| "center" \| "right"` | `"left"`              | 非平铺（`tiled: false`）时的位置；平铺模式下无效                              |
| tiled       | `boolean`                       | `true`                | 是否平铺；`false` 只铺一份                                                    |
| zIndex      | `number`                        | `9999`                | 层级                                                                          |
| visible     | `boolean`                       | `true`                | 是否可见                                                                      |
| disabled    | `boolean`                       | `false`               | 是否禁用                                                                      |
