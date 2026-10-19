# YdGenerativeUi / YdToolUi

把 MCP 工具调用渲染为可交互子 UI 的原语。通过渲染器注册表解耦「工具调用」与「业务交互 UI」（复用 knowledge-graph 的 Map 注册模式）。

## 用法

```ts
import { registerToolRenderer } from "yd-admin";

registerToolRenderer("weather", (call) => h("div", `天气：${call.arguments.city}`));
```

```vue
<YdGenerativeUi :calls="toolCalls" />
```

## 注册表 API

| 方法                             | 说明           |
| -------------------------------- | -------------- |
| `registerToolRenderer(name, fn)` | 注册工具渲染器 |
| `unregisterToolRenderer(name)`   | 注销           |
| `getToolRenderer(name)`          | 获取           |
| `hasToolRenderer(name)`          | 是否存在       |

## YdGenerativeUi Props

| 属性            | 类型           | 默认值 | 说明                                    |
| --------------- | -------------- | ------ | --------------------------------------- |
| calls           | `AiToolCall[]` | `[]`   | 工具调用列表，逐条渲染                  |
| defaultExpanded | `boolean`      | `true` | 子 UI 是否默认展开（透传给 `YdToolUi`） |

## YdToolUi Props

| 属性            | 类型         | 说明            |
| --------------- | ------------ | --------------- |
| call            | `AiToolCall` | 工具调用        |
| defaultExpanded | `boolean`    | 默认展开交互 UI |

未注册渲染器时回退展示原始参数（JSON）。
