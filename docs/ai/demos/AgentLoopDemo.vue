<script setup>
import YdMermaid from "../../../src/components/base/mermaid/mermaid.vue";

const code = `sequenceDiagram
  participant U as 用户
  participant A as Agent
  participant T as 工具
  U->>A: 发起请求
  A->>T: 调用工具(参数)
  T-->>A: 工具结果
  A->>A: 触发 interrupt 挂起
  Note over A: 等待人工审批
  U->>A: resume(批准)
  A->>T: 继续执行
  A-->>U: 最终答复
`;
</script>

<template>
  <div class="ai-demo-box">
    <YdMermaid :code="code" />
  </div>
</template>

<style scoped>
.ai-demo-box {
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  padding: 16px;
}
</style>
