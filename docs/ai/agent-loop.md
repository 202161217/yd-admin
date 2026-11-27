# Agent 闭环接入

Agent 不是「发一句、回一句」。它会在中途**调用工具**、遇到高风险操作**挂起等人审批**、拿到结果后**继续**。这条 interrupt → resume 的闭环，是接 Agent 时最容易被忽略、也最容易写错的地方。

## 时序图

:::demo

<AgentLoopDemo />
:::

## interrupt / resume 的关键不变式

1. **interrupt 必须可恢复**：挂起时要把「做到哪一步、上下文是什么」一起保存，resume 时从断点继续，而不是从头重跑。
2. **审批状态要可观测**：挂起点要带 `interrupt` 标记（如 `msg.interrupt.toolCallId`），UI 才能把那条工具调用渲染成「待审批」而不是普通消息。
3. **resume 是显式动作**：批准 / 拒绝是用户事件，不是模型自动决定的。`YdChatPage` 内置了 `tool.status === "approval"` 的判定与批准 / 拒绝按钮，挂起点指向它且自身仍是 approval 态时才显示。
4. **拒绝也要收敛**：拒绝后 Agent 必须给出替代路径或明确结束，不能卡在「等你批准」的死循环里。

## 用 `YdAgentWorkflow` 展示步骤

多步骤任务用 `YdAgentWorkflow` 展示顶概览 + 串行 / 并行步骤 + 运行中停止 / 失败重试 / 待审批，避免自己用一堆 `YdChatBubble` 拼状态条。

## 接一条工具调用的最小骨架

```ts
// 1. 模型返回一个带 tool_calls 的消息
const toolCall = message.toolCalls[0];

// 2. 高风险操作：先 interrupt，不立即执行
if (isHighRisk(toolCall)) {
  await requestApproval({ toolCallId: toolCall.id, reason: summarize(toolCall) });
  // 此刻消息挂起，UI 显示「待审批」
}

// 3. 用户批准后 resume，才真正执行
onApproval(({ toolCallId, approved }) => {
  if (approved) runTool(toolCallId);
  else fallbackOrAbort(toolCallId);
});
```

> ⚠️ 不要把「轮询工具结果」和「等用户审批」混在同一个 await 里——前者是机器对机器（自动收敛），后者是人机交互（必须显式）。两者用不同的状态机，否则会出现「审批还没点、工具已经跑了」的竞态。

## 把 MCP 工具接进这条闭环（`useChatTools`）

`useMcp` 管「发现 + 调用」，`useChat` 管「挂起 + 决议」，两者此前要手工桥接。`useChatTools`
把桥接收成协议层：注册本地执行器后，`approve()` 先执行工具、再把结果回灌给模型
（执行失败回灌 `{ error }`，让模型看见工具错误而不是回合中断）；没有执行器时原样透传。

```ts
const chat = useChat({ request });
const tools = useChatTools({ chat });
const mcp = useMcp();

// 只把用户启用的工具注册为本地执行器（MCP 面板的 v-model 就是这份清单）
watch(enabled, (names) => {
  names.forEach((name) => tools.registerTool(name, (args) => mcp.callTool(name, args)));
});
```

配 `YdMcpPanel` 做开关面板即可得到完整链路：发现 → 调用 → 审批 → 回灌。

> ⚠️ 执行器的返回值就是**工具输出通道**，会原样进入下一轮上下文——别把内部异常对象整个塞进去，只回 `{ error: message }`。
>
> ⚠️ **审批按钮必须按 `pendingInterrupt` 置灰**。挂起项在执行器跑完之前一直是挂起的
> （只有 `chat.approve()` 才清它），执行期间按钮仍可点。`approve()` 内部已按
> `toolCallId` 去重（连点只会执行一次），但按钮自身的 `loading`/`disabled` 仍应由
> 你维护 —— 它同时也是「工具正在跑」的唯一可见反馈。

<script setup>
import AgentLoopDemo from "./demos/AgentLoopDemo.vue";
</script>
