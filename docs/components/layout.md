# Layout 布局

布局容器组件。

<script setup lang="ts">
</script>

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
        <p>当前选中菜单：<strong>{{ activeKey }}</strong></p>
        <p style="color: var(--yd-color-muted-fg); font-size: 14px; margin-top: 8px">
          侧边栏展示三层菜单结构：一级菜单 → 二级子菜单 → 三级子菜单。点击可展开折叠。
        </p>
      </div>
    </YdLayout>
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";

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

| 属性名                | 类型                                                                                                            | 默认值                                        | 说明                                                                            |
| --------------------- | --------------------------------------------------------------------------------------------------------------- | --------------------------------------------- | ------------------------------------------------------------------------------- |
| collapsed             | `boolean`                                                                                                       | `false`                                       | 是否折叠侧边栏（`v-model:collapsed`）                                           |
| siderWidth            | `number`                                                                                                        | `200`                                         | 侧边栏展开宽度（px）                                                            |
| siderCollapsedWidth   | `number`                                                                                                        | `48`                                          | 侧边栏折叠宽度（px）；非有限值 / 负数回落 `48`                                  |
| headerHeight          | `number`                                                                                                        | `40`                                          | 头部高度（px）；非有限值 / 负数回落 `40`                                        |
| theme                 | `'light' \| 'dark' \| 'corporate'`                                                                              | 跟随 `YdConfigProvider`（未配置时 `'light'`） | 主题（`v-model:theme`）                                                         |
| fontSize              | `ComponentSize`                                                                                                 | `'medium'`                                    | 基础字号（`v-model:font-size`）                                                 |
| logo                  | `string`                                                                                                        | `''`                                          | Logo URL（`logo` 插槽可覆盖）                                                   |
| title                 | `string`                                                                                                        | `'Admin'`                                     | 系统标题                                                                        |
| menuItems             | `MenuItem[]`                                                                                                    | `[]`                                          | 菜单数据（支持三层嵌套）                                                        |
| activeKey             | `string`                                                                                                        | `''`                                          | 当前激活菜单 key                                                                |
| tabs                  | `TabItem[]`                                                                                                     | `[]`                                          | 标签页数据                                                                      |
| modelTabs             | `TabItem[]`                                                                                                     | `[]`                                          | 标签页双向绑定（`v-model:model-tabs`，支持拖拽排序）                            |
| activeTab             | `string`                                                                                                        | `''`                                          | 当前激活标签                                                                    |
| userInfo              | `UserInfo`                                                                                                      | -                                             | 用户信息                                                                        |
| userInfoMapping       | `UserInfoFieldMapping`                                                                                          | -                                             | 用户信息字段映射（后端字段不是 `name` / `avatar` 时用）                         |
| notificationCount     | `number`                                                                                                        | `0`                                           | 通知数量                                                                        |
| notificationMode      | `'count' \| 'dot'`                                                                                              | `'count'`                                     | 通知展示形态                                                                    |
| contentPadding        | `number \| string`                                                                                              | `16`                                          | 内容区内边距                                                                    |
| contentClass          | `string`                                                                                                        | `''`                                          | 内容区附加类名                                                                  |
| hasSider              | `boolean`                                                                                                       | `true`                                        | 是否渲染侧边栏                                                                  |
| hasHeader             | `boolean`                                                                                                       | `true`                                        | 是否渲染头部                                                                    |
| hasContent            | `boolean`                                                                                                       | `true`                                        | 是否渲染内容区                                                                  |
| hasFooter             | `boolean`                                                                                                       | `false`                                       | 是否渲染底部                                                                    |
| isMobile              | `boolean`                                                                                                       | 自动检测                                      | 强制移动端模式                                                                  |
| waterfall             | `boolean`                                                                                                       | `true`                                        | 侧边栏菜单瀑布流模式                                                            |
| layout                | `'auto' \| 'classic' \| 'masonry'`                                                                              | `'auto'`                                      | 瀑布流布局算法（透传给侧边栏菜单）                                              |
| popupAlign            | `'trigger' \| 'container'`                                                                                      | `'container'`                                 | 菜单弹层对齐方式（`v-model:popup-align`）                                       |
| imageStyle            | `'default' \| 'category' \| 'elegant'`                                                                          | `'category'`                                  | 菜单图片风格                                                                    |
| footerText            | `string`                                                                                                        | `''`                                          | 底部文字                                                                        |
| headerFixed           | `boolean`                                                                                                       | `false`                                       | 头部是否固定定位（内容区自动补 `padding-top`）                                  |
| siderResizable        | `boolean`                                                                                                       | `true`                                        | 侧边栏是否可拖拽调宽                                                            |
| watermark             | `WatermarkConfig`                                                                                               | -                                             | 水印配置（传入即启用）                                                          |
| showSettings          | `boolean`                                                                                                       | `true`                                        | 是否显示设置入口                                                                |
| settings              | `SettingItem[]`                                                                                                 | 默认项                                        | 设置面板条目                                                                    |
| menuPreset            | `'default' \| 'minimal' \| 'full' \| 'none'`                                                                    | -                                             | 菜单预设（自定义 `menuItems` 时失效）                                           |
| tabsPreset            | `'default' \| 'minimal' \| 'full' \| 'none'`                                                                    | -                                             | 标签页预设（自定义 `tabs` / `modelTabs` 时失效）                                |
| settingsPreset        | `'default' \| 'minimal' \| 'full' \| 'none'`                                                                    | -                                             | 设置预设（自定义 `settings` 时失效）                                            |
| preset                | `'default' \| 'minimal' \| 'full' \| 'none'`                                                                    | -                                             | 综合预设，一次性设置上面三个                                                    |
| searchable            | `boolean`                                                                                                       | `false`                                       | 侧边栏是否显示菜单搜索框                                                        |
| roles                 | `string \| string[]`                                                                                            | `[]`                                          | 角色，用于菜单权限过滤                                                          |
| showCollapseTrigger   | `boolean`                                                                                                       | `false`                                       | 是否显示折叠触发器                                                              |
| showLanguage          | `boolean`                                                                                                       | `true`                                        | 是否显示语言切换                                                                |
| showNotification      | `boolean`                                                                                                       | `true`                                        | 是否显示通知按钮                                                                |
| languageItems         | `Array<{ key, label }>`                                                                                         | `[]`                                          | 自定义语言项                                                                    |
| userMenuItems         | `Array<{ key, label, icon?, type? }>`                                                                           | `[]`                                          | 自定义用户菜单项                                                                |
| reserveIconSpace      | `boolean`                                                                                                       | `true`                                        | 菜单是否预留图标槽位（保证文案对齐）                                            |
| breakpoint            | `Breakpoint`                                                                                                    | -                                             | 侧边栏响应式断点                                                                |
| simple                | `boolean`                                                                                                       | `false`                                       | 纯布局容器，不集成菜单 / 标签页 / 用户体系                                      |
| direction             | `'left' \| 'right'`                                                                                             | `'left'`                                      | 侧边栏位置                                                                      |
| tag                   | `string`                                                                                                        | `'div'`                                       | 根节点 HTML 标签                                                                |
| syncWithRouter        | `boolean`                                                                                                       | `false`                                       | 菜单 / 标签页激活态是否跟随路由（未安装 vue-router 时自动降级为不同步，不报错） |
| tabsEditable          | `boolean`                                                                                                       | `true`                                        | 标签页是否显示「新增」按钮                                                      |
| tabType               | `'line' \| 'glass' \| 'card' \| 'segment' \| 'border-card' \| 'chrome' \| 'rounded' \| 'minimal' \| 'envelope'` | -                                             | 标签页样式                                                                      |
| contextMenuItems      | `Array<'refresh' \| 'close' \| 'closeRight' \| 'closeOthers' \| 'closeAll' \| 'fullscreen'>`                    | 全部                                          | 标签页右键菜单项                                                                |
| popupOffsetX          | `number`                                                                                                        | `0`                                           | 弹层水平偏移（px）                                                              |
| popupOffsetY          | `number`                                                                                                        | `4`                                           | 弹层垂直偏移（px）                                                              |
| popupFixedTop         | `number`                                                                                                        | `headerHeight`                                | 弹层固定顶部位置；不传时对齐 Header 底部                                        |
| popupHeightOffset     | `number`                                                                                                        | `0`                                           | 弹层底部偏移（px，正值减小高度）                                                |
| dropdownPadding       | `number`                                                                                                        | `12`                                          | 弹层内边距（px）                                                                |
| dropdownGap           | `number`                                                                                                        | `12`                                          | 弹层列间距（px）                                                                |
| dropdownMinColWidth   | `number`                                                                                                        | `140`                                         | 弹层列最小宽度（px）                                                            |
| dropdownMinPopupWidth | `number`                                                                                                        | `200`                                         | 弹层最小宽度（px）                                                              |
| dropdownMaxWidth      | `number`                                                                                                        | `800`                                         | 弹层最大宽度（px）                                                              |
| dropdownCardBorder    | `number`                                                                                                        | `2`                                           | 弹层卡片边框宽度（px）                                                          |
| dropdownBreakpoints   | `Array<{ threshold, ratio }>`                                                                                   | 内置渐进式                                    | 自定义断点比例，覆盖默认值                                                      |
| showBreadcrumb        | `boolean`                                                                                                       | `true`                                        | 是否显示面包屑（需菜单项有 path 字段）                                          |
| breadcrumbSeparator   | `string`                                                                                                        | `'/'`                                         | 面包屑分隔符                                                                    |

> ⚠️ 历史版本文档里有 9 个**并不存在**的属性：`header` / `sidebar` / `show-footer` /
> `show-fullscreen` / `show-user-dropdown` / `user-name` / `user-avatar` / `logo-text` /
> `collapsed-width` —— 请改用 `hasHeader` / `hasSider` / `hasFooter` / `userInfo` /
> `logo` / `siderCollapsedWidth`；`direction` 的取值是 `'left' \| 'right'`（不是 `column` / `row`）；
> 尺寸默认值是 **200 / 48 / 40**（不是 240 / 64 / 56）。

## 插槽

| 插槽名                       | 参数                                    | 说明                                                                   |
| ---------------------------- | --------------------------------------- | ---------------------------------------------------------------------- |
| default                      | `—`                                     | 主内容区（渲染在 `YdLayoutContent` 内）                                |
| sidebar                      | `{ collapsed, theme, toggleCollapsed }` | 整个侧边栏的整体替换；不传时渲染内置 `YdLayoutSidebar`                 |
| logo                         | `—`                                     | 侧边栏顶部 logo 区域（转发给 `YdLayoutSidebar` 的同名插槽）            |
| sider                        | `—`                                     | 侧边栏主体区域（转发给 `YdLayoutSidebar` 的同名插槽）                  |
| sidebar-footer               | `—`                                     | 侧边栏底部（转发给 `YdLayoutSidebar` 的 `footer` 插槽）                |
| between-sidebar-and-header   | `—`                                     | 侧边栏与头部之间的桥接区，可放一条纵向分隔线或全局横幅                 |
| header-wrapper               | `{ collapsed, theme, toggleCollapsed }` | 整个头部区域的整体替换；不传时渲染内置 `YdLayoutHeader`                |
| header-prefix                | `—`                                     | 头部左侧、面包屑之前（转发给 `YdLayoutHeader` 的 `prefix` 插槽）       |
| header-actions               | `—`                                     | 头部右侧操作区、主题/语言/通知按钮之前（转发给 `actions` 插槽）        |
| tab-context-menu             | `{ tab, actions }`                      | 标签页右键菜单内容（转发给 `YdLayoutHeader` 的同名插槽）               |
| footer                       | `—`                                     | 页脚内容（渲染在 `YdLayoutFooter` 内）                                 |
| `settings-list` 中自定义项名 | `—`                                     | `settings-list` 里 `type: "custom"` 的项，按其 `slot` 字段名转发到这里 |

> `logo` / `sider` / `sidebar-footer` / `header-prefix` / `header-actions` / `tab-context-menu`
> 只有在传入时才转发 —— 未传时保持内置子组件的默认渲染。
> `settings-list` 的自定义项形如 `{ type: "custom", slot: "my-panel" }`，
> 对应 `<YdLayout>` 上的 `#my-panel` 插槽。

## 事件

| 事件                | 参数                                  | 说明                                     |
| ------------------- | ------------------------------------- | ---------------------------------------- |
| update:collapsed    | `(value: boolean)`                    | 侧边栏折叠态（v-model:collapsed 通道）   |
| collapse            | `(collapsed: boolean)`                | 侧边栏折叠/展开                          |
| menu-click          | `(key: string, item: MenuItem)`       | 点击菜单项                               |
| tab-change          | `(key: string)`                       | 当前标签页切换                           |
| tab-close           | `(key: string)`                       | 关闭标签页                               |
| tab-add             | `()`                                  | 新建标签页                               |
| tab-reorder         | `(payload: { from, to, tabs, tab })`  | 标签页拖拽排序                           |
| update:modelTabs    | `(value: TabItem[])`                  | 标签页列表变化（v-model:modelTabs 通道） |
| language-change     | `(lang: string)`                      | 切换语言                                 |
| user-command        | `(command: string)`                   | 用户下拉菜单指令                         |
| notification-click  | `()`                                  | 点击通知铃铛                             |
| settings-click      | `()`                                  | 点击设置按钮                             |
| update:theme        | `(value: LayoutTheme)`                | 主题变化（v-model:theme 通道）           |
| update:siderWidth   | `(value: number)`                     | 侧边栏宽度变化（拖拽调宽）               |
| update:headerHeight | `(value: number)`                     | 头部高度变化                             |
| update:waterfall    | `(value: boolean)`                    | 瀑布流开关（v-model:waterfall 通道）     |
| update:popupAlign   | `(value: "trigger" \| "container")`   | 弹层对齐方式（v-model:popupAlign 通道）  |
| breakpoint-change   | `(broken: boolean)`                   | 响应式断点跨越                           |
| path-change         | `(path: string[])`                    | 面包屑路径变化                           |
| route-change        | `(payload: { path, menuKey, tabId })` | 路由变化                                 |
| context-menu        | `(action: string, item: TabItem)`     | 标签页右键菜单指令                       |
| refresh             | `(item: TabItem)`                     | 刷新标签页                               |
| drag-start          | `(index: number, item: TabItem)`      | 标签页开始拖拽                           |
| drag-end            | `(payload: { from, to, success })`    | 标签页拖拽结束                           |
| fullscreen-enter    | `(tabKey: string)`                    | 进入标签页全屏                           |
| fullscreen-exit     | `()`                                  | 退出标签页全屏                           |

## 方法（通过 ref 调用）

| 方法名           | 参数                  | 说明                                                        |
| ---------------- | --------------------- | ----------------------------------------------------------- |
| toggleCollapsed  | `—`                   | 切换侧边栏折叠态                                            |
| setCollapsed     | `collapsed: boolean`  | 设置侧边栏折叠态                                            |
| getCollapsed     | `—`                   | 返回当前折叠态                                              |
| getTheme         | `—`                   | 返回当前主题                                                |
| setTheme         | `theme: LayoutTheme`  | 设置主题，并同步到全局 `YdConfigProvider`（有 Provider 时） |
| getSiderWidth    | `—`                   | 返回侧边栏宽度                                              |
| setSiderWidth    | `width: number`       | 设置侧边栏宽度                                              |
| getHeaderHeight  | `—`                   | 返回头部高度                                                |
| openSettings     | `—`                   | 打开右侧设置抽屉                                            |
| closeSettings    | `—`                   | 关闭右侧设置抽屉                                            |
| enterFullscreen  | `tabKey: string`      | 进入指定标签页的全屏                                        |
| exitFullscreen   | `—`                   | 退出标签页全屏                                              |
| isFullscreen     | `Ref<boolean>`        | 当前是否处于标签页全屏（实例代理解包 `ref`，读到快照值）    |
| fullscreenTabKey | `Ref<string \| null>` | 当前全屏的标签页 key                                        |
