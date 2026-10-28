<script setup>
import { ref } from "vue";
import YdMarkdown from "../../../src/components/base/markdown/markdown.vue";

const content = ref(`YdMarkdown 的代码高亮默认走按需懒加载的 shiki 引擎（无需额外开关）：

\`\`\`ts
async function loadUser(id: string): Promise<User> {
  const res = await fetch(\`/api/users/\${id}\`);
  if (!res.ok) throw new Error("user not found");
  return res.json() as Promise<User>;
}
\`\`\`

行内代码如 \`Promise<User>\` 也会被一并着色。
`);
</script>

<template>
  <div class="ai-demo-box">
    <YdMarkdown :model-value="content" />
  </div>
</template>

<style scoped>
.ai-demo-box {
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  padding: 16px;
}
</style>
