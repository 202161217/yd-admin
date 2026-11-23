# LayoutSidebar 侧边栏

后台管理系统的侧边栏布局组件。菜单数据由 `menuItems` 传入（`MenuItem` 用 `label` 作标题）。

## 基本用法

:::demo

<div style="display: flex; height: 400px;">
  <YdLayoutSidebar style="width: 200px;" :menu-items="sidebarItems" />
  <div style="flex: 1; padding: 20px;">
    主内容区域
  </div>
</div>
:::

<script setup>
import YdLayoutSidebar from '../../src/components/layout/layout/layout-sidebar.vue'

const sidebarItems = [
  { key: '1', label: '菜单 1' },
  { key: '2', label: '菜单 2' },
  { key: '3', label: '菜单 3' },
]
</script>

## 属性

| 属性名                | 类型                                     | 默认值       | 说明                                       |
| --------------------- | ---------------------------------------- | ------------ | ------------------------------------------ |
| menuItems             | `MenuItem[]`                             | `[]`         | 菜单数据（支持多层嵌套结构）               |
| title                 | `string`                                 | `"Admin"`    | 标题文字                                   |
| logo                  | `string`                                 | `""`         | Logo 图片地址                              |
| collapsed             | `boolean`                                | `false`      | 是否折叠                                   |
| theme                 | `LayoutTheme`                            | `"light"`    | 主题                                       |
| activeKey             | `string`                                 | `""`         | 当前激活菜单                               |
| collapsedWidth        | `number`                                 | `48`         | 折叠时宽度（px）                           |
| expandedWidth         | `number`                                 | `200`        | 展开时宽度（px）                           |
| minWidth              | `number`                                 | `160`        | 拖拽最小宽度（px）                         |
| maxWidth              | `number`                                 | `480`        | 拖拽最大宽度（px）                         |
| resizable             | `boolean`                                | `true`       | 是否允许拖拽调整宽度                       |
| isMobile              | `boolean`                                | -            | 是否移动端模式                             |
| searchable            | `boolean`                                | `false`      | 是否显示菜单搜索框                         |
| roles                 | `string \| string[]`                     | `[]`         | 当前用户角色，用于权限过滤                 |
| showCollapseTrigger   | `boolean`                                | `false`      | 点击 Logo 是否触发折叠                     |
| reserveIconSpace      | `boolean`                                | `true`       | 是否预留图标空间（保证文字对齐）           |
| showSubmenuIcon       | `boolean`                                | `false`      | 二/三级菜单是否显示前缀图标                |
| breakpoint            | `Breakpoint`                             | -            | 响应式断点，达到断点自动折叠               |
| loading               | `boolean`                                | `false`      | 是否显示加载骨架屏                         |
| footerText            | `string`                                 | `""`         | 底部支持文字                               |
| size                  | `ComponentSize`                          | 全局配置     | 菜单尺寸                                   |
| waterfall             | `boolean`                                | `false`      | 瀑布流模式（子菜单横向展开为网格）         |
| layout                | `'auto' \| 'classic' \| 'masonry'`       | `'auto'`     | 瀑布流布局算法（组高差异大推荐 `masonry`） |
| popupAlign            | `"trigger" \| "container"`               | `"trigger"`  | 弹窗对齐方式                               |
| imageStyle            | `"default" \| "category" \| "elegant"`   | `"category"` | 菜单图片风格                               |
| popupOffsetX          | `number`                                 | `0`          | 弹窗水平偏移量（px）                       |
| popupOffsetY          | `number`                                 | `4`          | 弹窗垂直偏移量（px）                       |
| popupFixedTop         | `number`                                 | -            | 弹出层固定顶部位置（px）                   |
| popupHeightOffset     | `number`                                 | `0`          | 弹窗底部偏移量（px）                       |
| dropdownPadding       | `number`                                 | `12`         | 弹窗内边距（px）                           |
| dropdownGap           | `number`                                 | `12`         | 列间距（px）                               |
| dropdownMinColWidth   | `number`                                 | `140`        | 列最小宽度（px）                           |
| dropdownMinPopupWidth | `number`                                 | `200`        | 弹窗最小宽度（px）                         |
| dropdownMaxWidth      | `number`                                 | `800`        | 弹窗最大宽度（px）                         |
| dropdownCardBorder    | `number`                                 | `2`          | Card 边框宽度（px）                        |
| dropdownBreakpoints   | `{ threshold: number; ratio: number }[]` | -            | 自定义断点配置，覆盖默认渐进式比例         |

## 插槽

| 插槽名  | 说明                                                               |
| ------- | ------------------------------------------------------------------ |
| logo    | Logo 区域内容；不传时按 `logo` / `title` prop 渲染图片或内置图标   |
| trigger | 折叠触发器；不传时按 `showCollapseTrigger` 渲染默认箭头            |
| sider   | 菜单区域；不传时按 `items` 渲染 `YdMenu`（`loading` 时渲染骨架屏） |
| footer  | 底部支持信息；仅在未折叠且有内容时渲染                             |

## 事件

| 事件名       | 回调参数                        | 说明           |
| ------------ | ------------------------------- | -------------- |
| menu-click   | `(key: string, item: MenuItem)` | 点击菜单项     |
| path-change  | `(path: string[])`              | 激活路径变化   |
| collapse     | `(collapsed: boolean)`          | 折叠状态变化   |
| width-change | `(width: number)`               | 拖拽调整宽度   |
| breakpoint   | `(broken: boolean)`             | 响应式断点触发 |
