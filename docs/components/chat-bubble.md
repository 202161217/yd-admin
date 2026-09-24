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
  <YdChatBubble
    role="user"
    name="我"
    :show-name="true"
    :show-timestamp="true"
    :timestamp="new Date()"
  >
    这是带发送者名称与时间戳的消息。
  </YdChatBubble>
</div>
:::

<script setup>
import YdChatBubble from '../../src/components/base/chat-bubble/chat-bubble.vue'
</script>

## 属性

| 属性名        | 类型                                | 默认值        | 说明                             |
| ------------- | ----------------------------------- | ------------- | -------------------------------- |
| role          | `'user' \| 'assistant' \| 'system'` | `'assistant'` | 消息角色                         |
| name          | `string`                            | `''`          | 显示名称                         |
| showAvatar    | `boolean`                           | `true`        | 是否显示头像图标                 |
| showName      | `boolean`                           | `false`       | 是否显示名称                     |
| showTimestamp | `boolean`                           | `false`       | 是否显示时间戳                   |
| timestamp     | `Date \| string \| number`          | `-`           | 时间戳（`showTimestamp` 时展示） |
| size          | `ComponentSize`                     | config        | 尺寸                             |

## 插槽

| 插槽名  | 说明     |
| ------- | -------- |
| default | 消息内容 |

## 说明

- 头像为内置图标（助手 `sparkles` / 用户 `user`），不提供自定义头像 prop；头像尺寸随 `size` 联动（`mini→mini`、`small→mini`、`medium→small`、`large→medium`）
- 不传 `name` 时按角色取 i18n 文案（助手「Assistant」/ 用户「You」）
