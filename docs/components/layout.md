# Layout 布局

布局容器组件。

## 基本用法（三层菜单结构）

下面的示例展示了 YdLayout 组件配合三层菜单结构的使用方式。

:::demo

```vue
<template>
  <div
    style="
      height: 480px;
      border: 1px solid var(--yd-color-border);
      border-radius: 4px;
      overflow: hidden;
    "
  >
    <YdLayout
      :menu-items="menuItems"
      :active-key="activeKey"
      title="Admin 管理系统"
      :show-settings="false"
      :show-language="false"
      :show-notification="false"
      style="height: 100%"
      @menu-click="activeKey = $event"
    >
      <template #header-actions>
        <span style="padding: 0 16px; font-size: 14px; color: var(--yd-color-muted-fg)"
          >欢迎使用管理系统</span
        >
      </template>
      <div style="padding: 24px">
        <h3>内容区域</h3>
        <p>
          当前选中菜单：<strong>{{ activeKey }}</strong>
        </p>
        <p style="color: var(--yd-color-muted-fg); font-size: 14px; margin-top: 8px">
          侧边栏展示三层菜单结构：一级菜单 → 二级子菜单 → 三级子菜单。点击可展开折叠。
        </p>
      </div>
    </YdLayout>
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";
import YdLayout from "../../src/components/layout/layout/layout.vue";

const activeKey = ref("dashboard");

const menuItems = [
  {
    key: "dashboard",
    label: "工作台",
    icon: "home",
    path: "/dashboard",
  },
  {
    key: "system",
    label: "系统管理",
    icon: "setting",
    children: [
      {
        key: "system-user",
        label: "用户管理",
        path: "/system/user",
        children: [
          { key: "system-user-list", label: "用户列表", path: "/system/user/list" },
          { key: "system-user-add", label: "新增用户", path: "/system/user/add" },
          { key: "system-user-role", label: "角色分配", path: "/system/user/role" },
        ],
      },
      {
        key: "system-menu",
        label: "菜单管理",
        path: "/system/menu",
        children: [
          { key: "system-menu-list", label: "菜单列表", path: "/system/menu/list" },
          { key: "system-menu-add", label: "新增菜单", path: "/system/menu/add" },
        ],
      },
      {
        key: "system-role",
        label: "角色管理",
        path: "/system/role",
      },
    ],
  },
  {
    key: "content",
    label: "内容管理",
    icon: "file-text",
    children: [
      {
        key: "content-article",
        label: "文章管理",
        path: "/content/article",
        children: [
          { key: "content-article-list", label: "文章列表", path: "/content/article/list" },
          { key: "content-article-add", label: "发布文章", path: "/content/article/add" },
          { key: "content-article-category", label: "分类管理", path: "/content/article/category" },
        ],
      },
      {
        key: "content-comment",
        label: "评论管理",
        path: "/content/comment",
        children: [
          { key: "content-comment-list", label: "评论列表", path: "/content/comment/list" },
          { key: "content-comment-audit", label: "评论审核", path: "/content/comment/audit" },
        ],
      },
    ],
  },
  {
    key: "order",
    label: "订单管理",
    icon: "order",
    children: [
      { key: "order-list", label: "订单列表", path: "/order/list" },
      { key: "order-refund", label: "退款管理", path: "/order/refund" },
    ],
  },
];
</script>
```

:::

## 属性

| 属性名                   | 类型                                     | 默认值     | 说明                               |
| ------------------------ | ---------------------------------------- | ---------- | ---------------------------------- |
| direction                | `string`                                 | `column`   | 方向: column, row                  |
| header                   | `boolean`                                | `true`     | 是否显示头部                       |
| sidebar                  | `boolean`                                | `true`     | 是否显示侧边栏                     |
| menu-items               | `MenuItem[]`                             | `[]`       | 菜单数据（支持三层嵌套结构）       |
| active-key               | `string`                                 | `-`        | 当前激活的菜单 key                 |
| title                    | `string`                                 | `Admin`    | 系统标题                           |
| simple                   | `boolean`                                | `false`    | 简洁模式                           |
| show-footer              | `boolean`                                | `true`     | 是否显示底部                       |
| footer-text              | `string`                                 | `YD Admin` | 底部文字                           |
| sider-resizable          | `boolean`                                | `true`     | 侧边栏是否可拖拽调整宽度           |
| searchable               | `boolean`                                | `false`    | 是否启用菜单搜索                   |
| show-settings            | `boolean`                                | `true`     | 是否显示设置按钮                   |
| show-language            | `boolean`                                | `true`     | 是否显示语言切换                   |
| show-notification        | `boolean`                                | `true`     | 是否显示通知                       |
| show-fullscreen          | `boolean`                                | `true`     | 是否显示全屏按钮                   |
| show-user-dropdown       | `boolean`                                | `true`     | 是否显示用户下拉菜单               |
| user-name                | `string`                                 | `Admin`    | 用户名                             |
| user-avatar              | `string`                                 | -          | 用户头像 URL                       |
| header-height            | `number`                                 | `56`       | 头部高度（px）                     |
| sider-width              | `number`                                 | `240`      | 侧边栏宽度（px）                   |
| collapsed-width          | `number`                                 | `64`       | 侧边栏折叠后宽度（px）             |
| collapsed                | `boolean`                                | `false`    | 是否折叠侧边栏                     |
| logo                     | `string`                                 | -          | Logo URL                           |
| logo-text                | `string`                                 | -          | Logo 文字                          |
| watermark                | `WatermarkOptions`                       | -          | 水印配置                           |
| popup-offset-x           | `number`                                 | `0`        | 弹窗水平偏移量（px）               |
| popup-offset-y           | `number`                                 | `4`        | 弹窗垂直偏移量（px）               |
| popup-fixed-top          | `number`                                 | -          | 弹出层固定顶部位置（px）           |
| popup-height-offset      | `number`                                 | `0`        | 弹窗底部偏移量（px）               |
| dropdown-padding         | `number`                                 | `16`       | 弹窗内边距（px）                   |
| dropdown-gap             | `number`                                 | `16`       | 列间距（px）                       |
| dropdown-min-col-width   | `number`                                 | `140`      | 列最小宽度（px）                   |
| dropdown-min-popup-width | `number`                                 | `200`      | 弹窗最小宽度（px）                 |
| dropdown-max-width       | `number`                                 | `800`      | 弹窗最大宽度（px）                 |
| dropdown-card-border     | `number`                                 | `2`        | Card 边框宽度（px）                |
| dropdown-breakpoints     | `{ threshold: number; ratio: number }[]` | -          | 自定义断点配置，覆盖默认渐进式比例 |
