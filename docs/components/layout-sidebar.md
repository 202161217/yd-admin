# LayoutSidebar 侧边栏

后台管理系统的侧边栏布局组件。

## 基本用法

:::demo

<div style="display: flex; height: 400px;">
  <YdLayoutSidebar style="width: 200px;" :items="sidebarItems" />
  <div style="flex: 1; padding: 20px;">
    主内容区域
  </div>
</div>
:::

<script setup>
import YdLayoutSidebar from '../../src/components/layout/layout/layout-sidebar.vue'

const sidebarItems = [
  { key: '1', title: '菜单 1' },
  { key: '2', title: '菜单 2' },
  { key: '3', title: '菜单 3' },
]
</script>

## 属性

| 属性名                   | 类型                                     | 默认值  | 说明                               |
| ------------------------ | ---------------------------------------- | ------- | ---------------------------------- |
| items                    | `MenuItem[]`                             | `[]`    | 菜单数据（支持三层嵌套结构）       |
| width                    | `string \| number`                       | `200`   | 宽度（px）                         |
| collapsed                | `boolean`                                | `false` | 是否折叠                           |
| searchable               | `boolean`                                | `false` | 是否启用菜单搜索                   |
| sider-width              | `number`                                 | `240`   | 侧边栏宽度（px）                   |
| collapsed-width          | `number`                                 | `64`    | 折叠后宽度（px）                   |
| show-title               | `boolean`                                | `true`  | 是否显示标题                       |
| title-text               | `string`                                 | `Admin` | 标题文字                           |
| resizable                | `boolean`                                | `true`  | 是否可拖拽调整宽度                 |
| popup-offset-x           | `number`                                 | `0`     | 弹窗水平偏移量（px）               |
| popup-offset-y           | `number`                                 | `4`     | 弹窗垂直偏移量（px）               |
| popup-fixed-top          | `number`                                 | -       | 弹出层固定顶部位置（px）           |
| popup-height-offset      | `number`                                 | `0`     | 弹窗底部偏移量（px）               |
| dropdown-padding         | `number`                                 | `16`    | 弹窗内边距（px）                   |
| dropdown-gap             | `number`                                 | `16`    | 列间距（px）                       |
| dropdown-min-col-width   | `number`                                 | `140`   | 列最小宽度（px）                   |
| dropdown-min-popup-width | `number`                                 | `200`   | 弹窗最小宽度（px）                 |
| dropdown-max-width       | `number`                                 | `800`   | 弹窗最大宽度（px）                 |
| dropdown-card-border     | `number`                                 | `2`     | Card 边框宽度（px）                |
| dropdown-breakpoints     | `{ threshold: number; ratio: number }[]` | -       | 自定义断点配置，覆盖默认渐进式比例 |

## 事件

| 事件名 | 参数            | 说明       |
| ------ | --------------- | ---------- |
| select | `(key: string)` | 选中菜单项 |
