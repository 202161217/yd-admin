<script setup>
import YdLayout from '../../src/components/layout/layout/layout.vue'
import YdLayoutHeader from '../../src/components/layout/layout/layout-header.vue'
import YdLayoutContent from '../../src/components/layout/layout/layout-content.vue'
import YdLayoutFooter from '../../src/components/layout/layout/layout-footer.vue'
</script>

# LayoutFooter 底部布局

布局系统的底部区域组件，通常用于展示版权信息、版本号等页脚内容。

## 基本用法

:::demo

<div style="height: 200px; border: 1px solid var(--vp-c-divider); border-radius: 8px;">
  <YdLayout style="height: 100%;">
    <YdLayoutHeader style="background: var(--vp-c-bg-soft);">Header</YdLayoutHeader>
    <YdLayoutContent style="background: var(--vp-c-bg);">Content</YdLayoutContent>
    <YdLayoutFooter>Copyright © 2026 yd-admin</YdLayoutFooter>
  </YdLayout>
</div>
:::

## 自定义高度

通过 `height` 属性设置底部区域的高度。

:::demo

<div style="height: 250px; border: 1px solid var(--vp-c-divider); border-radius: 8px;">
  <YdLayout style="height: 100%;">
    <YdLayoutHeader style="background: var(--vp-c-bg-soft);">Header</YdLayoutHeader>
    <YdLayoutContent style="background: var(--vp-c-bg);">Content</YdLayoutContent>
    <YdLayoutFooter :height="80">高度为 80px 的底部</YdLayoutFooter>
  </YdLayout>
</div>
:::

## 属性

| 属性名 | 类型               | 默认值     | 说明                                   |
| ------ | ------------------ | ---------- | -------------------------------------- |
| height | `string \| number` | `60`       | 底部高度；数字非有限值 / 负数回落 `60` |
| tag    | `string`           | `'footer'` | 自定义 HTML 标签                       |

## 插槽

| 插槽名  | 说明         |
| ------- | ------------ |
| default | 底部内容区域 |
