<script setup>
import { ref } from 'vue'
import YdMenu from '../../src/components/navigation/menu/menu.vue'

const activeMenu = ref('home')
const activeMenu3 = ref('system-user-list')

const menuItems = [
  { key: 'home', label: '首页', icon: 'home' },
  { key: 'about', label: '关于', icon: 'user' },
  { key: 'contact', label: '联系', icon: 'message' },
]

const threeLevelMenuItems = [
  {
    key: 'dashboard',
    label: '工作台',
    icon: 'home',
  },
  {
    key: 'system',
    label: '系统管理',
    icon: 'setting',
    children: [
      {
        key: 'system-user',
        label: '用户管理',
        children: [
          { key: 'system-user-list', label: '用户列表' },
          { key: 'system-user-add', label: '新增用户' },
          { key: 'system-user-role', label: '角色分配' },
        ],
      },
      {
        key: 'system-menu',
        label: '菜单管理',
        children: [
          { key: 'system-menu-list', label: '菜单列表' },
          { key: 'system-menu-add', label: '新增菜单' },
        ],
      },
      { key: 'system-role', label: '角色管理' },
    ],
  },
  {
    key: 'content',
    label: '内容管理',
    icon: 'file-text',
    children: [
      {
        key: 'content-article',
        label: '文章管理',
        children: [
          { key: 'content-article-list', label: '文章列表' },
          { key: 'content-article-add', label: '发布文章' },
          { key: 'content-article-category', label: '分类管理' },
        ],
      },
      {
        key: 'content-comment',
        label: '评论管理',
        children: [
          { key: 'content-comment-list', label: '评论列表' },
          { key: 'content-comment-audit', label: '评论审核' },
        ],
      },
    ],
  },
]
</script>

# Menu 菜单

导航菜单组件。

## 基本用法

:::demo

<div style="width: 100%; max-width: 400px;">
  <YdMenu v-model="activeMenu" :items="menuItems" />
</div>
:::

## 三层菜单结构

:::demo

<div style="width: 100%; max-width: 280px; border: 1px solid var(--yd-color-border); border-radius: 4px;">
  <YdMenu v-model="activeMenu3" :items="threeLevelMenuItems" mode="vertical" />
</div>
:::

## 属性

| 属性名                   | 类型                                     | 默认值     | 说明                                                                                                |
| ------------------------ | ---------------------------------------- | ---------- | --------------------------------------------------------------------------------------------------- |
| model-value              | `string`                                 | `''`       | 当前选中的菜单项 key                                                                                |
| items                    | `MenuItem[]`                             | `[]`       | 菜单项列表（支持三层嵌套）                                                                          |
| menus                    | `Record<string, unknown>[]`              | -          | 原始菜单数据（配合 fieldMapping 使用）                                                              |
| field-mapping            | `MenuFieldMapping`                       | -          | 字段映射配置（配合 menus 使用）                                                                     |
| i18n                     | `(key: string) => string`                | -          | i18n 翻译函数（配合 menus 使用）                                                                    |
| filter-fn                | `(item) => boolean`                      | -          | 过滤函数（配合 menus 使用，如权限过滤）                                                             |
| mode                     | `'vertical' \| 'horizontal'`             | `vertical` | 菜单方向                                                                                            |
| collapsed                | `boolean`                                | `false`    | 是否折叠                                                                                            |
| waterfall                | `boolean`                                | `false`    | 是否使用瀑布式下拉                                                                                  |
| layout                   | `'auto' \| 'classic' \| 'masonry'`       | `auto`     | 瀑布流布局算法                                                                                      |
| image-style              | `'default' \| 'category' \| 'elegant'`   | `category` | 图片风格瀑布式布局                                                                                  |
| router                   | `boolean`                                | `false`    | 是否启用路由                                                                                        |
| popup-align              | `'trigger' \| 'container'`               | `trigger`  | 瀑布式下拉对齐方式                                                                                  |
| dropdown-theme           | `'default' \| 'glass' \| 'dark'`         | `default`  | 下拉主题                                                                                            |
| reserve-icon-space       | `boolean`                                | `true`     | 是否预留图标空间                                                                                    |
| keyboard-navigation      | `boolean`                                | `false`    | 启用键盘导航（↑/↓ 移动、Enter 或空格激活、Esc 关闭子菜单；未启用时子菜单标题仍可用 Enter/空格展开） |
| icon-fallback            | `string`                                 | `''`       | 图标加载失败时的回退图标                                                                            |
| aria-label               | `string`                                 | `''`       | ARIA 标签                                                                                           |
| show-submenu-icon        | `boolean`                                | `false`    | 二级/三级菜单是否显示前缀图标                                                                       |
| size                     | `ComponentSize`                          | -          | 菜单尺寸                                                                                            |
| popup-offset-x           | `number`                                 | `0`        | 弹窗水平偏移量（px）                                                                                |
| popup-offset-y           | `number`                                 | `4`        | 弹窗垂直偏移量（px）                                                                                |
| popup-fixed-top          | `number`                                 | -          | 弹出层固定顶部位置（px）                                                                            |
| popup-height-offset      | `number`                                 | `0`        | 弹窗底部偏移量（px）                                                                                |
| dropdown-padding         | `number`                                 | `12`       | 弹窗内边距（px），与 CSS 默认值一致                                                                 |
| dropdown-gap             | `number`                                 | `12`       | 列间距（px），与 CSS 默认值一致                                                                     |
| dropdown-min-col-width   | `number`                                 | `140`      | 列最小宽度（px）                                                                                    |
| dropdown-min-popup-width | `number`                                 | `200`      | 弹窗最小宽度（px）                                                                                  |
| dropdown-max-width       | `number`                                 | `800`      | 弹窗最大宽度（px）                                                                                  |
| dropdown-card-border     | `number`                                 | `2`        | Card 边框宽度（px）                                                                                 |
| dropdown-breakpoints     | `{ threshold: number; ratio: number }[]` | -          | 自定义断点配置，覆盖默认渐进式比例                                                                  |

::: tip image-category 变体与 CSS 变量覆盖
`image-style="category"` 变体的 dropdown 使用固定值（hardcoded）定义间距和内边距，而非 `var(--yd-spacing-*)` 变量。这是为了确保在 `<Teleport to="body">` 渲染后，dropdown 的尺寸不受全局 CSS 变量覆盖的影响。

如果你覆盖了 `--yd-spacing-xs`、`--yd-spacing-sm` 等变量，image-category dropdown 的间距不会随之变化。如需调整，请通过组件的 `dropdown-padding` 和 `dropdown-gap` 属性配置。
:::

::: tip layout 布局算法选择
`layout` 属性控制瀑布流弹窗的布局算法：

- `auto`（默认）：CSS Grid 自适应列数，响应式布局。适合大多数场景。注意 `image-style="category"`（默认）下 auto 实际渲染为 CSS 多栏平衡布局：多栏列宽固定（column-width: 160px）不随容器拉伸，组高差异大时末列、组数少于列数时右侧都可能出现留白——此类场景建议改用 `masonry`。
- `classic`：CSS Multi-column 固定 4 列布局，性能优先。适合传统瀑布流。
- `masonry`：JS 智能分配布局，每个组放入最矮的列，列间高度更均匀。适合组数量多（>6）或组高差异大的场景。

```vue
<!-- 自适应网格布局（默认） -->
<YdMenu waterfall layout="auto" />

<!-- 经典多列布局（性能优先） -->
<YdMenu waterfall layout="classic" />

<!-- Masonry 智能分配（视觉优先） -->
<YdMenu waterfall layout="masonry" />
```

:::

## 事件

| 事件              | 参数                             | 说明                           |
| ----------------- | -------------------------------- | ------------------------------ |
| update:modelValue | `(value: string)`                | 激活菜单项变化（v-model 通道） |
| select            | `(item: MenuItem)`               | 点击菜单项                     |
| icon-error        | `(item: MenuItem, error: Event)` | 菜单图标加载失败               |
