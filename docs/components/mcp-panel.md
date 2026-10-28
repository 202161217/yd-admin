# McpPanel MCP 工具面板

MCP（Model Context Protocol）工具的发现与启用面板。配合 `useMcp`（工具发现/调用）与 `useChatTools`（本地执行器 ↔ use-chat 审批回灌）构成完整的「工具发现 → 调用 → 审批 → 回灌」链路。

## 基本用法

```vue
<script setup>
import { useMcp, useChatTools } from "yd-admin";
import { YdMcpPanel } from "yd-admin";

const mcp = useMcp();
await mcp.connect(fetchTransport);

const chat = useChat({ request });
const tools = useChatTools({ chat });

// 把启用的 MCP 工具注册为本地执行器
watch(enabled, (names) => {
  names.forEach((name) => tools.registerTool(name, (args) => mcp.callTool(name, args)));
});
</script>

<template>
  <YdMcpPanel
    v-model="enabled"
    :tools="mcp.tools.value"
    :loading="mcp.status.value === 'connecting'"
    @refresh="mcp.connect()"
  />
</template>
```

## 属性

| 属性名      | 类型            | 默认值      | 说明                              |
| ----------- | --------------- | ----------- | --------------------------------- |
| tools       | `McpTool[]`     | `[]`        | 工具清单（来自 `useMcp().tools`） |
| loading     | `boolean`       | `false`     | `tools/list` 在途时的加载态       |
| modelValue  | `string[]`      | `[]`        | 已启用工具名（v-model）           |
| title       | `string`        | `''`        | 面板标题（缺省走 i18n）           |
| refreshable | `boolean`       | `true`      | 是否显示刷新按钮                  |
| size        | `ComponentSize` | config.size | 尺寸                              |

## 事件

| 事件名            | 参数                               | 说明             |
| ----------------- | ---------------------------------- | ---------------- |
| update:modelValue | `(enabled: string[])`              | 启用清单变化     |
| toggle            | `(name: string, enabled: boolean)` | 单个工具开关变化 |
| refresh           | `()`                               | 点击刷新按钮     |

## 插槽

| 插槽名 | 参数                | 说明                             |
| ------ | ------------------- | -------------------------------- |
| tool   | `{ tool, enabled }` | 自定义工具行内容（覆盖默认开关） |
| empty  | —                   | 空态内容                         |

## 无障碍

- 工具开关为原生 `button role="switch"` + `aria-checked`，`aria-label` 为工具名；
- 刷新按钮带 `aria-label`；面板整体有 `aria-label`；
- 开关与刷新按钮均有 `:focus-visible` 焦点环。
