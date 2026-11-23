# ChatBubble 聊天消息气泡

用于展示 AI 聊天消息的组件，支持用户 / 助手 / 系统三种角色。

## 基本用法

:::demo

<div style="max-width: 400px;">
  <YdChatBubble role="user">
    你好，请问如何使用这个组件？
  </YdChatBubble>
  <YdChatBubble role="assistant">
    这是一个用于展示聊天消息的组件，支持用户和助手两种角色。
  </YdChatBubble>
</div>
:::

## 带名称与时间戳

:::demo

<div style="max-width: 400px;">
  <ClientOnly>
    <YdChatBubble
      role="user"
      name="我"
      :show-name="true"
      :show-timestamp="true"
      :timestamp="new Date()"
    >
      这是带发送者名称与时间戳的消息。
    </YdChatBubble>
  </ClientOnly>
</div>
:::

<script setup>
import YdChatBubble from '../../src/components/base/chat-bubble/chat-bubble.vue'
</script>

## 属性

| 属性名        | 类型                                | 默认值        | 说明                                                                                                             |
| ------------- | ----------------------------------- | ------------- | ---------------------------------------------------------------------------------------------------------------- |
| role          | `'user' \| 'assistant' \| 'system'` | `'assistant'` | 消息角色                                                                                                         |
| name          | `string`                            | `''`          | 显示名称                                                                                                         |
| showAvatar    | `boolean`                           | `true`        | 是否显示头像图标                                                                                                 |
| showName      | `boolean`                           | `false`       | 是否显示名称                                                                                                     |
| showTimestamp | `boolean`                           | `false`       | 是否显示时间戳                                                                                                   |
| timestamp     | `Date \| string \| number`          | `-`           | 时间戳（`showTimestamp` 时展示）                                                                                 |
| size          | `ComponentSize`                     | config        | 尺寸                                                                                                             |
| variant       | `'default' \| 'compact'`            | `'default'`   | 视觉变体：`default` 独立气泡；`compact` 会话流专用（收紧内边距 + 描边 + 宽度约束，与 `YdChatPage` 消息区同视觉） |
| bordered      | `boolean`                           | `false`       | 是否显示描边（`compact` 变体默认带描边）                                                                         |
| avatarSize    | `number`                            | -             | 头像尺寸覆盖（像素）；不传则按 `size` 映射                                                                       |

## 插槽

| 插槽名  | 说明                                 |
| ------- | ------------------------------------ |
| default | 消息内容                             |
| actions | 气泡下方的操作区（复制、重试等按钮） |

## 说明

- 头像为内置图标（助手 `sparkles` / 用户 `user`），不提供自定义头像 prop；头像尺寸随 `size` 联动（`mini→mini`、`small→mini`、`medium→small`、`large→medium`）
- 不传 `name` 时按角色取 i18n 文案（助手「Assistant」/ 用户「You」）

## 无障碍

根节点是 `role="article"` + `aria-label`（取 `name`，未传时按角色取 i18n 文案）。头像容器带 `aria-hidden="true"`。

⚠️ **不要改回 `role="listitem"`**：气泡挂在 `YdConversation` 里，而它的根节点是 `role="log"`、**不是** `role="list"`。孤立的 `listitem` 没有 `list` 祖先属于无效 ARIA，辅助技术会直接忽略它，既拿不到列表语义也拿不到可访问名。会话气泡更贴切的语义是「文章」：有作者（角色）、有正文、可被单独引用。

⚠️ 可访问名必须挂在根节点上：`aria-label` 挂在无语义的 `div`（如 `__bubble`）上会被忽略，等于没写。

⚠️ 说明性注释要写在 `<script>` 里，**不要放在 `<template>` 顶层** —— 模板顶层的注释会让组件变成多根 fragment，后果是 `$attrs` 不再透传到根元素，且 `@vue/test-utils` 的 `attributes()` 直接读不到根节点属性。
