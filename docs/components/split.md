# Split 分割面板

用于将页面划分为可拖拽调整大小的区域。

<script setup lang="ts">
</script>

## 基本用法

:::demo

```vue
<template>
  <div
    style="border: 1px solid var(--yd-border-color, #d9d9d9); border-radius: 8px; overflow: hidden; height: 300px"
  >
    <YdSplit>
      <template #first>
        <div style="padding: 20px; background: var(--yd-bg-color, #fafafa); height: 100%">
          <h4>左侧面板</h4>
          <p>拖拽分割条调整大小</p>
        </div>
      </template>
      <template #second>
        <div style="padding: 20px; height: 100%">
          <h4>右侧面板</h4>
          <p>双击分割条重置位置</p>
        </div>
      </template>
    </YdSplit>
  </div>
</template>
```

:::

## 垂直分割

:::demo

```vue
<template>
  <div
    style="border: 1px solid var(--yd-border-color, #d9d9d9); border-radius: 8px; overflow: hidden; height: 400px"
  >
    <YdSplit direction="vertical">
      <template #first>
        <div style="padding: 20px; background: var(--yd-bg-color, #fafafa); height: 100%">
          <h4>上方面板</h4>
        </div>
      </template>
      <template #second>
        <div style="padding: 20px; height: 100%">
          <h4>下方面板</h4>
        </div>
      </template>
    </YdSplit>
  </div>
</template>
```

:::

## 可折叠面板

:::demo

```vue
<template>
  <div
    style="border: 1px solid var(--yd-border-color, #d9d9d9); border-radius: 8px; overflow: hidden; height: 300px"
  >
    <YdSplit :collapsible="true">
      <template #first>
        <div style="padding: 20px; background: var(--yd-bg-color, #fafafa); height: 100%">
          <h4>左侧面板</h4>
          <p>点击分割条上的折叠按钮</p>
        </div>
      </template>
      <template #second>
        <div style="padding: 20px; height: 100%">
          <h4>右侧面板</h4>
        </div>
      </template>
    </YdSplit>
  </div>
</template>
```

:::

## 指定像素阈值

:::demo

```vue
<template>
  <div
    style="border: 1px solid var(--yd-border-color, #d9d9d9); border-radius: 8px; overflow: hidden; height: 300px"
  >
    <YdSplit :min-size="'100px'" :max-size="'400px'" :default-split="250">
      <template #first>
        <div style="padding: 20px; background: var(--yd-bg-color, #fafafa); height: 100%">
          <h4>左侧面板</h4>
          <p>最小 100px，最大 400px</p>
        </div>
      </template>
      <template #second>
        <div style="padding: 20px; height: 100%">
          <h4>右侧面板</h4>
        </div>
      </template>
    </YdSplit>
  </div>
</template>
```

:::

## 属性

| 属性名           | 类型                                          | 默认值         | 说明                                                                                                           |
| ---------------- | --------------------------------------------- | -------------- | -------------------------------------------------------------------------------------------------------------- |
| direction        | `'horizontal' \| 'vertical'`                  | `'horizontal'` | 分割方向                                                                                                       |
| defaultSplit     | `number \| string`                            | `50`           | 默认分割位置（百分比 0-100 或像素值如 `'250px'`）                                                              |
| modelValue       | `number \| string`                            | `—`            | 绑定分割位置（v-model），支持百分比或像素值                                                                    |
| minSize          | `number \| string`                            | `10`           | 最小面板尺寸（百分比或像素如 `'100px'`）；非有限值回落到 `10`，结果夹紧到 0-100                                |
| maxSize          | `number \| string`                            | `90`           | 最大面板尺寸（百分比或像素如 `'400px'`）；非有限值回落到 `90`，结果夹紧到 0-100，小于 `minSize` 时回落到 `100` |
| collapsible      | `boolean`                                     | `false`        | 是否可折叠                                                                                                     |
| collapsedSize    | `number \| string`                            | `0`            | 折叠后的面板尺寸（百分比或像素）；非有限值 / 无法解析的字符串回落到 `0`（见下）                                |
| disabled         | `boolean`                                     | `false`        | 禁用拖拽调整                                                                                                   |
| dividerThickness | `number`                                      | `6`            | 分割条厚度（像素）                                                                                             |
| step             | `number`                                      | `5`            | 键盘方向键步进值（百分比）；非有限值 / 非正数回落到 `5`（见下）                                                |
| paneOverflow     | `'auto' \| 'hidden' \| 'scroll' \| 'visible'` | `'auto'`       | 面板内容溢出行为                                                                                               |

## 事件

| 事件名            | 参数                                                               | 说明                                                                                    |
| ----------------- | ------------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| drag-start        | `—`                                                                | 开始拖拽分割条                                                                          |
| move-start        | `—`                                                                | 开始拖拽（同 drag-start，View UI Plus 兼容别名）                                        |
| moving            | `{ value: number, atMin: boolean, atMax: boolean, event?: Event }` | 拖拽中，包含当前值、边界状态和原始事件；键盘 / Home / End 路径下 `event` 为 `undefined` |
| drag-end          | `—`                                                                | 结束拖拽分割条                                                                          |
| move-end          | `—`                                                                | 结束拖拽（同 drag-end，View UI Plus 兼容别名）                                          |
| collapse          | `pane: 'first' \| 'second'`                                        | 面板折叠                                                                                |
| expand            | `pane: 'first' \| 'second'`                                        | 面板展开                                                                                |
| update:modelValue | `(value: number)`                                                  | 分割位置变化（`v-model`）                                                               |

## 插槽

| 插槽名          | 说明                                |
| --------------- | ----------------------------------- |
| first           | 第一个面板内容                      |
| second          | 第二个面板内容                      |
| divider         | 自定义分割条内容                    |
| trigger         | 同 divider（View UI Plus 兼容别名） |
| collapse-first  | 折叠第一个面板的按钮                |
| collapse-second | 折叠第二个面板的按钮                |

## 方法（通过 ref 调用）

| 方法名             | 参数            | 说明                                   |
| ------------------ | --------------- | -------------------------------------- |
| setSplit           | `value: number` | 设置分割位置                           |
| collapseFirst      | `—`             | 折叠/展开第一个面板                    |
| collapseSecond     | `—`             | 折叠/展开第二个面板                    |
| getCollapsedFirst  | `—`             | 返回第一个面板当前是否折叠（只读查询） |
| getCollapsedSecond | `—`             | 返回第二个面板当前是否折叠（只读查询） |

## 键盘操作

当分割条获得焦点时，支持以下键盘操作：

| 按键         | 说明         |
| ------------ | ------------ |
| ← / → (水平) | 调整分割位置 |
| ↑ / ↓ (垂直) | 调整分割位置 |
| Home         | 跳到最小值   |
| End          | 跳到最大值   |

## 无障碍

分割条组件支持以下无障碍特性：

- `role="separator"` 语义角色
- `aria-orientation` 方向指示
- `aria-valuenow/min/max` 当前值范围
- 键盘焦点管理
- 触摸设备支持
